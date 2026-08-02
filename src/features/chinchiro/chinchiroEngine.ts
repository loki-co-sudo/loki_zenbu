/**
 * チンチロ。対面で端末を回して遊ぶ実時間の対戦なので、`shared/game/` の
 * シード付き乱数は**使わない**（`Math.random()` を使ってよい対象。CLAUDE.md 守ることリスト 8）。
 * サイコロの出目そのものはこのモジュールの外(画面側)で `Math.random()` から作り、
 * ここでは出目を受け取って判定・精算する純関数だけを持つ。
 */

export type DiceRoll = readonly [number, number, number];

/** サイコロを3つ振る。ここだけ `Math.random()` を使ってよい(`features/dice` と同じ理由)。 */
export function rollThreeDice(): DiceRoll {
  const roll = () => Math.floor(Math.random() * 6) + 1;
  return [roll(), roll(), roll()];
}

/**
 * ユーザー提案の隠し要素(T-712、「ロキの加護」): 名前が「ロキ」のプレイヤーの
 * 3投目に必ず出す強い役(ピンゾロ)。`rollThreeDice()` 自体は変えず、
 * 画面側(`ChinchiroPage.tsx`)がこの値と差し替えて使う。
 */
export const LOKI_BLESSING_ROLL: DiceRoll = [1, 1, 1];

/**
 * 名前を正規化して「ロキ」と一致するか判定する純関数。
 * trim・`normalize('NFKC')`(全角/半角の表記ゆれを吸収)・小文字化(念のため)を行う。
 */
export function isLokiPlayerName(name: string): boolean {
  return name.trim().normalize('NFKC').toLowerCase() === 'ロキ'.toLowerCase();
}

export type Hand =
  | { kind: 'pinzoro' }
  | { kind: 'arashi'; number: number }
  | { kind: 'shigoro' }
  | { kind: 'me'; number: number }
  | { kind: 'hifumi' }
  | { kind: 'menashi' };

export const MAX_ROLLS = 3;

/** 1回ぶんの出目を判定する。役が無ければ `null`(振り直し)。 */
export function judgeDiceRoll(dice: DiceRoll): Hand | null {
  const [a, b, c] = [...dice].sort((x, y) => x - y) as [number, number, number];

  if (a === b && b === c) {
    return a === 1 ? { kind: 'pinzoro' } : { kind: 'arashi', number: a };
  }
  if (a === 4 && b === 5 && c === 6) return { kind: 'shigoro' };
  if (a === 1 && b === 2 && c === 3) return { kind: 'hifumi' };
  if (a === b) return { kind: 'me', number: c };
  if (b === c) return { kind: 'me', number: a };
  return null;
}

/**
 * 1手番ぶん(最大 `MAX_ROLLS` 回)のロール結果から、最終的な役を決める。
 * 役が出た時点で以降のロールは無視する(打ち切り)。
 * 最後まで役が出なければ「目なし」。
 */
export function resolveTurn(rolls: readonly DiceRoll[]): Hand {
  for (const dice of rolls.slice(0, MAX_ROLLS)) {
    const hand = judgeDiceRoll(dice);
    if (hand) return hand;
  }
  return { kind: 'menashi' };
}

/** 役の強さの順序を数値化する(大きいほど強い)。ピンゾロ最強、ヒフミ最弱。 */
export function handRank(hand: Hand): number {
  switch (hand.kind) {
    case 'pinzoro':
      return 1000;
    case 'arashi':
      return 800 + hand.number;
    case 'shigoro':
      return 700;
    case 'me':
      return 500 + hand.number;
    case 'menashi':
      return 200;
    case 'hifumi':
      return 100;
  }
}

/**
 * フリープレイの隠し要素(「指先の悪戯」): 2本指タップで振ると、1回ではなく
 * 2回ぶん出目を振って役の強い方(役無しの出目同士なら比べず、役があれば
 * `handRank` が高い方)を採用する("アドバンテージ")。ピンゾロを強制する
 * わけではなく期待値を底上げするだけなので、毎回強い役になるとは限らず、
 * 見た目にはただ運が良かっただけに見える。対戦相手のいないフリープレイ
 * 専用(対戦相手がいる対局でこれをやると相手を欺くことになるため使わない)。
 */
export function rollThreeDiceWithLuckBoost(): DiceRoll {
  const rankOf = (dice: DiceRoll): number => {
    const hand = judgeDiceRoll(dice);
    return hand ? handRank(hand) : -1;
  };
  const a = rollThreeDice();
  const b = rollThreeDice();
  return rankOf(b) > rankOf(a) ? b : a;
}

/** 正なら a が強い、負なら b が強い、0 なら同じ強さ。 */
export function compareHands(a: Hand, b: Hand): number {
  return handRank(a) - handRank(b);
}

function isSameHand(a: Hand, b: Hand): boolean {
  if (a.kind !== b.kind) return false;
  if (a.kind === 'arashi' && b.kind === 'arashi') return a.number === b.number;
  if (a.kind === 'me' && b.kind === 'me') return a.number === b.number;
  return true;
}

/**
 * 役ごとの倍率。ヒフミは「勝敗に関わらず自分の役の倍率(×2)を払う」ための値。
 * `menashi` は勝った側の倍率として使われることが無い(目なしが勝てる相手はヒフミだけで、
 * その場合はヒフミ側の×2が優先される。`settleHands` 参照)ため値は実質使われないが、
 * 型を網羅するために定義する。
 */
function multiplierOf(hand: Hand): number {
  switch (hand.kind) {
    case 'pinzoro':
      return 5;
    case 'arashi':
      return 3;
    case 'shigoro':
      return 2;
    case 'me':
      return 1;
    case 'hifumi':
      return 2;
    case 'menashi':
      return 1;
  }
}

/**
 * 親と子1人ぶんの精算。戻り値は**子の**点の増減(正なら子が受け取る、負なら子が払う)。
 * 親は必ずこの符号反転ぶんを受け取る/払う(ゼロサム)。
 * - 同じ役(同じ出目・アラシの数字も一致)なら引き分け(0)。
 * - **ヒフミは勝敗に関わらず自分の倍率(×2)で払う**(最弱のため、通常は負ける側になる)。
 * - それ以外は勝った側の役の倍率で決まる。
 */
export function settleHands(parentHand: Hand, childHand: Hand, bet: number): number {
  if (isSameHand(parentHand, childHand)) return 0;

  const parentWins = compareHands(parentHand, childHand) > 0;
  const loser = parentWins ? childHand : parentHand;
  const winner = parentWins ? parentHand : childHand;
  const payout = loser.kind === 'hifumi' ? bet * multiplierOf(loser) : bet * multiplierOf(winner);

  return parentWins ? -payout : payout;
}

export type ChildOutcome = { childId: string; hand: Hand };
export type ChildSettlement = { childId: string; delta: number };

/** 1ラウンドぶんの精算。親の点の増減は「子への支払いの合計」の符号反転で必ず0になる。 */
export function settleRound(
  parentHand: Hand,
  children: readonly ChildOutcome[],
  bet: number,
): { childSettlements: ChildSettlement[]; parentDelta: number } {
  const childSettlements = children.map((c) => ({
    childId: c.childId,
    delta: settleHands(parentHand, c.hand, bet),
  }));
  const parentDelta = -childSettlements.reduce((sum, s) => sum + s.delta, 0);
  return { childSettlements, parentDelta };
}

export type Player = { id: string; name: string; score: number };

/** 精算結果を持ち点に反映する。 */
export function applySettlement(
  players: readonly Player[],
  parentId: string,
  childSettlements: readonly ChildSettlement[],
  parentDelta: number,
): Player[] {
  return players.map((p) => {
    if (p.id === parentId) return { ...p, score: p.score + parentDelta };
    const found = childSettlements.find((s) => s.childId === p.id);
    return found ? { ...p, score: p.score + found.delta } : p;
  });
}

/** 持ち点が0以下になったら脱落。 */
export function isEliminated(player: Player): boolean {
  return player.score <= 0;
}

export function activePlayers(players: readonly Player[]): Player[] {
  return players.filter((p) => !isEliminated(p));
}

/** 生存者が1人以下になったら終了。 */
export function isGameOver(players: readonly Player[]): boolean {
  return activePlayers(players).length <= 1;
}

/** 現在の親から見て、次に生存している人へ親を回す。 */
export function nextParentIndex(players: readonly Player[], currentParentIndex: number): number {
  const n = players.length;
  for (let step = 1; step <= n; step++) {
    const idx = (currentParentIndex + step) % n;
    if (!isEliminated(players[idx]!)) return idx;
  }
  return currentParentIndex;
}
