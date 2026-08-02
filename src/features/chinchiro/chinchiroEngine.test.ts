import { afterEach, describe, expect, it } from 'vitest';
import {
  activePlayers,
  applySettlement,
  compareHands,
  isEliminated,
  isGameOver,
  isLokiPlayerName,
  judgeDiceRoll,
  LOKI_BLESSING_ROLL,
  nextParentIndex,
  resolveTurn,
  rollThreeDice,
  rollThreeDiceWithLuckBoost,
  settleHands,
  settleRound,
  type DiceRoll,
  type Hand,
  type Player,
} from './chinchiroEngine';

describe('rollThreeDice: 出目の範囲', () => {
  it('3個の出目を返し、1000回振っても常に1〜6の範囲に収まる', () => {
    for (let i = 0; i < 1000; i++) {
      const dice = rollThreeDice();
      expect(dice).toHaveLength(3);
      for (const d of dice) {
        expect(d).toBeGreaterThanOrEqual(1);
        expect(d).toBeLessThanOrEqual(6);
      }
    }
  });
});

describe('rollThreeDiceWithLuckBoost: フリープレイの隠し要素「指先の悪戯」', () => {
  const originalRandom = Math.random;
  afterEach(() => {
    Math.random = originalRandom;
  });

  it('2回分のうち役が強い方(2回目)を採用する', () => {
    // 1回目: [1,2,4](役なし) → 2回目: [1,1,1](ピンゾロ)
    const seq = [0, 0.2, 0.55, 0, 0, 0];
    let i = 0;
    Math.random = () => seq[i++] ?? 0;
    expect(rollThreeDiceWithLuckBoost()).toEqual([1, 1, 1]);
  });

  it('1回目の方が強ければ1回目を採用する', () => {
    // 1回目: [1,1,1](ピンゾロ) → 2回目: [1,2,4](役なし)
    const seq = [0, 0, 0, 0, 0.2, 0.55];
    let i = 0;
    Math.random = () => seq[i++] ?? 0;
    expect(rollThreeDiceWithLuckBoost()).toEqual([1, 1, 1]);
  });

  it('1000回試しても常に1〜6の範囲の出目を返す(必ず強い役になるわけではない)', () => {
    for (let n = 0; n < 1000; n++) {
      const dice = rollThreeDiceWithLuckBoost();
      expect(dice).toHaveLength(3);
      for (const d of dice) {
        expect(d).toBeGreaterThanOrEqual(1);
        expect(d).toBeLessThanOrEqual(6);
      }
    }
  });
});

describe('judgeDiceRoll: 役判定の全パターン', () => {
  it('1・1・1 はピンゾロ', () => {
    expect(judgeDiceRoll([1, 1, 1])).toEqual({ kind: 'pinzoro' });
  });

  it.each([2, 3, 4, 5, 6])('%i・%i・%i はアラシ', (n) => {
    expect(judgeDiceRoll([n, n, n] as DiceRoll)).toEqual({ kind: 'arashi', number: n });
  });

  it('4・5・6 はシゴロ(並び順によらない)', () => {
    expect(judgeDiceRoll([4, 5, 6])).toEqual({ kind: 'shigoro' });
    expect(judgeDiceRoll([6, 4, 5])).toEqual({ kind: 'shigoro' });
  });

  it('1・2・3 はヒフミ(並び順によらない)', () => {
    expect(judgeDiceRoll([1, 2, 3])).toEqual({ kind: 'hifumi' });
    expect(judgeDiceRoll([3, 1, 2])).toEqual({ kind: 'hifumi' });
  });

  it.each([1, 2, 3, 4, 5, 6])('2つ同じ+違う目%iは出目%i(並び順によらない)', (n) => {
    const other = n === 6 ? 1 : n + 1;
    expect(judgeDiceRoll([n, other, other] as DiceRoll)).toEqual({ kind: 'me', number: n });
    expect(judgeDiceRoll([other, n, other] as DiceRoll)).toEqual({ kind: 'me', number: n });
  });

  it('3つとも違い、シゴロでもヒフミでもなければ役なし(null、振り直し)', () => {
    expect(judgeDiceRoll([1, 2, 4])).toBeNull();
    expect(judgeDiceRoll([2, 4, 6])).toBeNull();
  });
});

describe('resolveTurn: 3回打ち切り', () => {
  it('1回目で役が出たら残りのロールは無視する', () => {
    const rolls: DiceRoll[] = [
      [1, 1, 1], // ピンゾロ
      [2, 2, 2], // 本来なら無視されるべき
    ];
    expect(resolveTurn(rolls)).toEqual({ kind: 'pinzoro' });
  });

  it('2回目で役が出たらそれを採用する', () => {
    const rolls: DiceRoll[] = [
      [1, 2, 4], // 役なし
      [4, 5, 6], // シゴロ
    ];
    expect(resolveTurn(rolls)).toEqual({ kind: 'shigoro' });
  });

  it('3回とも役が出なければ目なし', () => {
    const rolls: DiceRoll[] = [
      [1, 2, 4],
      [2, 4, 6],
      [1, 4, 6],
    ];
    expect(resolveTurn(rolls)).toEqual({ kind: 'menashi' });
  });

  it('4回目以降があっても無視する(MAX_ROLLSまでしか見ない)', () => {
    const rolls: DiceRoll[] = [
      [1, 2, 4],
      [2, 4, 6],
      [1, 4, 6],
      [1, 1, 1], // 3回で打ち切りのため無視されるべき
    ];
    expect(resolveTurn(rolls)).toEqual({ kind: 'menashi' });
  });
});

describe('compareHands: 強さの全順序', () => {
  const order: Hand[] = [
    { kind: 'pinzoro' },
    { kind: 'arashi', number: 6 },
    { kind: 'arashi', number: 2 },
    { kind: 'shigoro' },
    { kind: 'me', number: 6 },
    { kind: 'me', number: 1 },
    { kind: 'menashi' },
    { kind: 'hifumi' },
  ];

  it('この順に強さが単調減少する', () => {
    for (let i = 0; i < order.length - 1; i++) {
      expect(compareHands(order[i]!, order[i + 1]!)).toBeGreaterThan(0);
    }
  });

  it('同じ役・同じ数字は引き分け(0)', () => {
    expect(compareHands({ kind: 'shigoro' }, { kind: 'shigoro' })).toBe(0);
    expect(compareHands({ kind: 'arashi', number: 3 }, { kind: 'arashi', number: 3 })).toBe(0);
    expect(compareHands({ kind: 'me', number: 5 }, { kind: 'me', number: 5 })).toBe(0);
  });
});

describe('settleHands: 精算', () => {
  const bet = 10;

  it('子がピンゾロで勝つと親から5倍を受け取る', () => {
    expect(settleHands({ kind: 'me', number: 3 }, { kind: 'pinzoro' }, bet)).toBe(50);
  });

  it('親がアラシで勝つと子は3倍を払う(負の値)', () => {
    expect(settleHands({ kind: 'arashi', number: 4 }, { kind: 'me', number: 6 }, bet)).toBe(-30);
  });

  it('シゴロで勝つと2倍、出目で勝つと1倍', () => {
    expect(settleHands({ kind: 'shigoro' }, { kind: 'me', number: 2 }, bet)).toBe(-20);
    expect(settleHands({ kind: 'me', number: 2 }, { kind: 'me', number: 5 }, bet)).toBe(10);
  });

  it('同じ役なら点は動かない', () => {
    expect(settleHands({ kind: 'shigoro' }, { kind: 'shigoro' }, bet)).toBe(0);
    expect(settleHands({ kind: 'menashi' }, { kind: 'menashi' }, bet)).toBe(0);
  });

  it('ヒフミは勝敗に関わらず自分の倍率(×2)で払う', () => {
    // ヒフミ(子) vs ピンゾロ(親): 通常なら5倍のはずだが、ヒフミは自分の倍率×2で払う
    expect(settleHands({ kind: 'pinzoro' }, { kind: 'hifumi' }, bet)).toBe(-20);
    // ヒフミ(親) vs 出目(子): 出目が勝つが、ヒフミ側の倍率×2が使われる
    expect(settleHands({ kind: 'hifumi' }, { kind: 'me', number: 4 }, bet)).toBe(20);
    // ヒフミ vs 目なし: 目なしが勝つ(ランクが上)。ヒフミの倍率×2で払う
    expect(settleHands({ kind: 'menashi' }, { kind: 'hifumi' }, bet)).toBe(-20);
  });
});

describe('settleRound: 親と子全員の増減の合計は必ず0になる', () => {
  it('複数の子がいても合計が0になる', () => {
    const parentHand: Hand = { kind: 'shigoro' };
    const children = [
      { childId: 'a', hand: { kind: 'pinzoro' } as Hand },
      { childId: 'b', hand: { kind: 'me', number: 2 } as Hand },
      { childId: 'c', hand: { kind: 'hifumi' } as Hand },
      { childId: 'd', hand: { kind: 'shigoro' } as Hand },
    ];
    const { childSettlements, parentDelta } = settleRound(parentHand, children, 10);
    const total = parentDelta + childSettlements.reduce((sum, s) => sum + s.delta, 0);
    expect(total).toBe(0);
  });
});

describe('applySettlement: 精算を持ち点に反映する', () => {
  it('親と子それぞれの増減が正しく反映される', () => {
    const players: Player[] = [
      { id: 'parent', name: '親', score: 100 },
      { id: 'a', name: 'a', score: 100 },
      { id: 'b', name: 'b', score: 100 },
    ];
    const next = applySettlement(players, 'parent', [
      { childId: 'a', delta: -20 },
      { childId: 'b', delta: 10 },
    ], 10);
    expect(next.find((p) => p.id === 'parent')?.score).toBe(110);
    expect(next.find((p) => p.id === 'a')?.score).toBe(80);
    expect(next.find((p) => p.id === 'b')?.score).toBe(110);
  });
});

describe('脱落と終了判定', () => {
  const mk = (id: string, score: number): Player => ({ id, name: id, score });

  it('持ち点が0以下なら脱落', () => {
    expect(isEliminated(mk('a', 0))).toBe(true);
    expect(isEliminated(mk('a', -10))).toBe(true);
    expect(isEliminated(mk('a', 1))).toBe(false);
  });

  it('生存者が1人になったら終了', () => {
    const players = [mk('a', 0), mk('b', 50), mk('c', 0)];
    expect(activePlayers(players)).toEqual([mk('b', 50)]);
    expect(isGameOver(players)).toBe(true);
  });

  it('生存者が2人以上なら続行', () => {
    const players = [mk('a', 10), mk('b', 50), mk('c', 0)];
    expect(isGameOver(players)).toBe(false);
  });

  it('親は次の生存者へ回る(脱落者は飛ばす)', () => {
    const players = [mk('a', 10), mk('b', 0), mk('c', 10), mk('d', 10)];
    expect(nextParentIndex(players, 0)).toBe(2); // b(index1)は脱落なので飛ばす
  });

  it('1周しても生存者が現在の親しかいなければ同じ位置を返す', () => {
    const players = [mk('a', 10), mk('b', 0), mk('c', 0)];
    expect(nextParentIndex(players, 0)).toBe(0);
  });
});

describe('isLokiPlayerName: 「ロキ」の名前判定(T-712)', () => {
  it('完全一致すれば true', () => {
    expect(isLokiPlayerName('ロキ')).toBe(true);
  });

  it('前後の空白は無視する', () => {
    expect(isLokiPlayerName('  ロキ  ')).toBe(true);
  });

  it('半角カナは全角に正規化して一致させる', () => {
    expect(isLokiPlayerName('ﾛｷ')).toBe(true);
  });

  it('別の名前は false', () => {
    expect(isLokiPlayerName('プレイヤー1')).toBe(false);
    expect(isLokiPlayerName('ろき')).toBe(false); // ひらがなは対象外
    expect(isLokiPlayerName('')).toBe(false);
  });
});

describe('LOKI_BLESSING_ROLL: 「ロキの加護」の強制ロール(T-712)', () => {
  it('必ずピンゾロになる出目である', () => {
    expect(judgeDiceRoll(LOKI_BLESSING_ROLL)).toEqual({ kind: 'pinzoro' });
  });
});
