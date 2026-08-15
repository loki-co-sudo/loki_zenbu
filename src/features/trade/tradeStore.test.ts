import { beforeEach, describe, expect, it } from 'vitest';
import { STARTING_BALANCE, TURN_MS, turnAt } from './tradeEngine';
import { useTrade } from './tradeStore';

describe('useTrade: デイリーとフリーの分離', () => {
  beforeEach(() => {
    useTrade.setState({ daily: null, free: null });
  });

  it('ensureDailyは同じ日付なら作り直さない(取引状態が保たれる)', () => {
    useTrade.getState().ensureDaily('2026-08-15', 20260815);
    const first = useTrade.getState().daily;
    useTrade.getState().trade('daily', 'buy', 'wheat', 100, 1, 5, 100);
    const afterTrade = useTrade.getState().daily;

    useTrade.getState().ensureDaily('2026-08-15', 20260815);
    expect(useTrade.getState().daily).toBe(afterTrade);
    expect(useTrade.getState().daily).not.toBe(first);
  });

  it('日付が変わるとstartedAt/lastSeenTurnは作り直すが、残高・在庫・船は持ち越す', () => {
    useTrade.getState().ensureDaily('2026-08-15', 20260815);
    useTrade.getState().trade('daily', 'buy', 'wheat', 100, 1, 5, 100);
    useTrade.getState().upgradeShip('daily'); // 残高不足なら何も起きないが呼んでおく
    const before = useTrade.getState().daily!;

    useTrade.getState().ensureDaily('2026-08-16', 20260816);
    const after = useTrade.getState().daily!;

    expect(after.dateKey).toBe('2026-08-16');
    expect(after.balance).toBe(before.balance);
    expect(after.inventory).toEqual(before.inventory);
    expect(after.shipTier).toBe(before.shipTier);
    expect(after.history).toEqual(before.history);
    expect(after.lastSeenTurn).toBe(0);
    expect(after.lastResolvedTurn).toBe(0);
  });

  it('デイリーとフリーは完全に別の財布(取引しても互いに影響しない)', () => {
    useTrade.getState().ensureDaily('2026-08-15', 20260815);
    useTrade.getState().ensureFree(999);
    useTrade.getState().trade('free', 'buy', 'gem', 5000, 1, 1, 100);

    expect(useTrade.getState().daily).not.toBe(useTrade.getState().free);
    expect(useTrade.getState().daily?.balance).toBe(STARTING_BALANCE);
    expect(useTrade.getState().free?.balance).toBe(STARTING_BALANCE - 5000);
  });

  it('retryFreeはフリーの財布だけをリセットし、デイリーには影響しない', () => {
    useTrade.getState().ensureDaily('2026-08-15', 20260815);
    useTrade.getState().ensureFree(999);
    useTrade.getState().trade('daily', 'buy', 'wheat', 100, 1, 3, 100);
    useTrade.getState().trade('free', 'buy', 'wheat', 100, 1, 3, 100);
    const dailyBefore = useTrade.getState().daily;

    useTrade.getState().retryFree(888);

    expect(useTrade.getState().free?.balance).toBe(STARTING_BALANCE);
    expect(useTrade.getState().free?.history).toEqual([]);
    expect(useTrade.getState().daily).toBe(dailyBefore);
  });
});

describe('useTrade: 取引の記録', () => {
  beforeEach(() => {
    useTrade.setState({ daily: null, free: null });
    useTrade.getState().ensureDaily('2026-08-15', 20260815);
  });

  it('買うと残高が減り在庫が増え、履歴に1件残る', () => {
    useTrade.getState().trade('daily', 'buy', 'wheat', 100, 1, 5, 100);
    const s = useTrade.getState().daily!;
    expect(s.balance).toBe(STARTING_BALANCE - 500);
    expect(s.inventory.wheat).toBe(5);
    expect(s.history).toHaveLength(1);
    expect(s.history[0]).toMatchObject({ kind: 'buy', commodityId: 'wheat', units: 5, price: 100, turn: 1 });
  });

  it('売ると残高が増え在庫が減る', () => {
    useTrade.getState().trade('daily', 'buy', 'wheat', 100, 1, 5, 100);
    useTrade.getState().trade('daily', 'sell', 'wheat', 200, 2, 5, 100);
    const s = useTrade.getState().daily!;
    expect(s.inventory.wheat).toBe(0);
    expect(s.history).toHaveLength(2);
  });

  it('0個確定の取引(残高不足・容量不足・手持ちなし)は履歴に残らない', () => {
    useTrade.getState().trade('daily', 'sell', 'wheat', 100, 1, 5, 100); // 何も持っていない
    expect(useTrade.getState().daily?.history).toHaveLength(0);
  });

  it('セッションが無いモードへの取引は何もしない(落ちない)', () => {
    expect(() => useTrade.getState().trade('free', 'buy', 'wheat', 100, 1, 5, 100)).not.toThrow();
    expect(useTrade.getState().free).toBeNull();
  });
});

describe('useTrade: 船のアップグレード', () => {
  beforeEach(() => {
    useTrade.setState({ daily: null, free: null });
    useTrade.getState().ensureDaily('2026-08-15', 20260815);
  });

  it('残高が足りればアップグレードでき、残高が減る', () => {
    useTrade.setState({ daily: { ...useTrade.getState().daily!, balance: 1_000_000 } });
    useTrade.getState().upgradeShip('daily');
    expect(useTrade.getState().daily?.shipTier).toBe(1);
    expect(useTrade.getState().daily?.balance).toBeLessThan(1_000_000);
  });

  it('残高が足りなければ何も変わらない', () => {
    const before = useTrade.getState().daily;
    useTrade.getState().upgradeShip('daily');
    expect(useTrade.getState().daily).toBe(before);
  });
});

describe('useTrade: ニュースの既読管理', () => {
  beforeEach(() => {
    useTrade.setState({ daily: null, free: null });
    useTrade.getState().ensureDaily('2026-08-15', 20260815);
  });

  it('markNewsSeenで既読ターンが進む', () => {
    useTrade.getState().markNewsSeen('daily', 3);
    expect(useTrade.getState().daily?.lastSeenTurn).toBe(3);
  });

  it('後ろ向き(すでに読んだターンより前)には戻らない', () => {
    useTrade.getState().markNewsSeen('daily', 5);
    const before = useTrade.getState().daily;
    useTrade.getState().markNewsSeen('daily', 2);
    expect(useTrade.getState().daily).toBe(before);
  });
});

describe('useTrade: 到着イベントの解決(嵐・海賊)', () => {
  beforeEach(() => {
    useTrade.setState({ daily: null, free: null });
    useTrade.getState().ensureDaily('2026-08-15', 1);
  });

  it('RISK_EVENTS_ENABLEDがOFFの間は、何ターン解決しても残高・在庫が変わらない(T-843)', () => {
    useTrade.getState().trade('daily', 'buy', 'wheat', 10, 1, 50, 100);
    const before = useTrade.getState().daily!;
    useTrade.getState().resolveArrivals('daily', 100);
    const after = useTrade.getState().daily!;
    expect(after.balance).toBe(before.balance);
    expect(after.inventory).toEqual(before.inventory);
    expect(after.lastResolvedTurn).toBe(100);
  });

  it('resolveArrivalsはlastResolvedTurnを進める', () => {
    useTrade.getState().resolveArrivals('daily', 5);
    expect(useTrade.getState().daily?.lastResolvedTurn).toBe(5);
  });

  it('同じターンまでの解決を2回呼んでも二重に適用されない(冪等)', () => {
    useTrade.getState().resolveArrivals('daily', 5);
    const once = useTrade.getState().daily;
    useTrade.getState().resolveArrivals('daily', 5);
    expect(useTrade.getState().daily).toBe(once);
  });

  it('後ろ向きには戻らない(すでに解決済みのターンを指定しても変わらない)', () => {
    useTrade.getState().resolveArrivals('daily', 5);
    const before = useTrade.getState().daily;
    useTrade.getState().resolveArrivals('daily', 3);
    expect(useTrade.getState().daily).toBe(before);
  });

  it('複数ターンぶんまとめて解決しても、1ターンずつ解決した場合と結果が一致する(追いつきの正しさ)', () => {
    useTrade.getState().ensureDaily('2026-08-16', 777);
    useTrade.getState().trade('daily', 'buy', 'wheat', 10, 1, 50, 100);

    useTrade.getState().resolveArrivals('daily', 10);
    const bulk = useTrade.getState().daily!;

    useTrade.setState({ daily: null, free: null });
    useTrade.getState().ensureDaily('2026-08-16', 777);
    useTrade.getState().trade('daily', 'buy', 'wheat', 10, 1, 50, 100);
    for (let t = 1; t <= 10; t++) {
      useTrade.getState().resolveArrivals('daily', t);
    }
    const stepwise = useTrade.getState().daily!;

    expect(stepwise.balance).toBe(bulk.balance);
    expect(stepwise.inventory).toEqual(bulk.inventory);
  });

  it('セッションが無いモードへの解決は何もしない(落ちない)', () => {
    expect(() => useTrade.getState().resolveArrivals('free', 5)).not.toThrow();
    expect(useTrade.getState().free).toBeNull();
  });
});

describe('useTrade: endSession(フリープレイの無制限ターンを自分の意思で終える、T-842)', () => {
  beforeEach(() => {
    useTrade.setState({ daily: null, free: null });
  });

  it('新しいセッションはendedAtがnull(まだ終えていない)', () => {
    useTrade.getState().ensureFree(1);
    expect(useTrade.getState().free?.endedAt).toBeNull();
  });

  it('endSessionを呼ぶとendedAtが設定される', () => {
    useTrade.getState().ensureFree(1);
    useTrade.getState().endSession('free');
    expect(useTrade.getState().free?.endedAt).not.toBeNull();
  });

  it('すでに終えたセッションに再度endSessionを呼んでも変わらない(冪等)', () => {
    useTrade.getState().ensureFree(1);
    useTrade.getState().endSession('free');
    const before = useTrade.getState().free;
    useTrade.getState().endSession('free');
    expect(useTrade.getState().free).toBe(before);
  });

  it('retryFreeで新しいセッションを始めるとendedAtはnullに戻る', () => {
    useTrade.getState().ensureFree(1);
    useTrade.getState().endSession('free');
    useTrade.getState().retryFree(2);
    expect(useTrade.getState().free?.endedAt).toBeNull();
  });

  it('セッションが無いモードへのendSessionは何もしない(落ちない)', () => {
    expect(() => useTrade.getState().endSession('daily')).not.toThrow();
    expect(useTrade.getState().daily).toBeNull();
  });
});

describe('useTrade: abandonFree(フリープレイの中断、T-846)', () => {
  beforeEach(() => {
    useTrade.setState({ daily: null, free: null });
  });

  it('中断するとフリーのセッションが無くなる(アイドルに戻る)', () => {
    useTrade.getState().ensureFree(1);
    useTrade.getState().trade('free', 'buy', 'wheat', 100, 1, 5, 100);
    useTrade.getState().abandonFree();
    expect(useTrade.getState().free).toBeNull();
  });

  it('デイリーには一切影響しない', () => {
    useTrade.getState().ensureDaily('2026-08-15', 1);
    useTrade.getState().ensureFree(2);
    const dailyBefore = useTrade.getState().daily;
    useTrade.getState().abandonFree();
    expect(useTrade.getState().daily).toBe(dailyBefore);
  });

  it('中断してからensureFreeを呼べば新しいセッションを作れる', () => {
    useTrade.getState().ensureFree(1);
    useTrade.getState().abandonFree();
    useTrade.getState().ensureFree(2);
    expect(useTrade.getState().free?.balance).toBe(STARTING_BALANCE);
  });

  it('セッションが無い状態で呼んでも落ちない', () => {
    expect(() => useTrade.getState().abandonFree()).not.toThrow();
    expect(useTrade.getState().free).toBeNull();
  });
});

describe('useTrade: skipTurn(制限時間を待たずに次の港へ進む、T-849)', () => {
  beforeEach(() => {
    useTrade.setState({ daily: null, free: null });
  });

  it('startedAtをちょうど1ターンぶん過去にずらす(ターン数を導出するturnAtで1つ進んだと分かる)', () => {
    useTrade.getState().ensureFree(1);
    const before = useTrade.getState().free!.startedAt;
    const turnBefore = turnAt(Date.now(), before);

    useTrade.getState().skipTurn('free');

    const after = useTrade.getState().free!.startedAt;
    expect(before - after).toBe(TURN_MS);
    expect(turnAt(Date.now(), after)).toBe(turnBefore + 1);
  });

  it('連続で呼べば、そのぶんターンが進む', () => {
    useTrade.getState().ensureFree(1);
    const start = useTrade.getState().free!.startedAt;
    useTrade.getState().skipTurn('free');
    useTrade.getState().skipTurn('free');
    useTrade.getState().skipTurn('free');
    expect(start - useTrade.getState().free!.startedAt).toBe(TURN_MS * 3);
  });

  it('デイリー・フリーそれぞれ独立に動く', () => {
    useTrade.getState().ensureDaily('2026-08-15', 1);
    useTrade.getState().ensureFree(2);
    const dailyBefore = useTrade.getState().daily!.startedAt;
    const freeBefore = useTrade.getState().free!.startedAt;

    useTrade.getState().skipTurn('free');

    expect(useTrade.getState().daily!.startedAt).toBe(dailyBefore);
    expect(useTrade.getState().free!.startedAt).toBe(freeBefore - TURN_MS);
  });

  it('セッションが無いモードへの呼び出しは何もしない(落ちない)', () => {
    expect(() => useTrade.getState().skipTurn('daily')).not.toThrow();
    expect(useTrade.getState().daily).toBeNull();
  });

  it('すでに終えたセッション(endedAt設定済み)には効かない', () => {
    useTrade.getState().ensureFree(1);
    useTrade.getState().endSession('free');
    const before = useTrade.getState().free;
    useTrade.getState().skipTurn('free');
    expect(useTrade.getState().free).toBe(before);
  });
});
