import { beforeEach, describe, expect, it } from 'vitest';
import { bestOf, dailyResultOf, isNewBest, recentOf, useScores } from './scores';

describe('useScores: 記録と自己ベスト', () => {
  beforeEach(() => {
    useScores.setState({ games: {} });
  });

  it('高いほど良いゲームの自己ベストは最大値', () => {
    useScores.getState().record('game-2048', 'high', 100);
    useScores.getState().record('game-2048', 'high', 300);
    useScores.getState().record('game-2048', 'high', 200);
    expect(bestOf(useScores.getState().games['game-2048'])).toBe(300);
  });

  it('低いほど良いゲーム(反応速度)の自己ベストは最小値', () => {
    useScores.getState().record('game-reflex', 'low', 350);
    useScores.getState().record('game-reflex', 'low', 210);
    useScores.getState().record('game-reflex', 'low', 280);
    expect(bestOf(useScores.getState().games['game-reflex'])).toBe(210);
  });

  it('記録が無ければ自己ベストは null', () => {
    expect(bestOf(useScores.getState().games['game-2048'])).toBeNull();
  });

  it('isNewBest: 記録が無い(初回)は自己ベスト更新とはみなさない(T-715)', () => {
    expect(isNewBest(useScores.getState().games['game-reflex'], 300)).toBe(false);
  });

  it('isNewBest: 低いほど良いゲームで、前より速い(小さい)値は自己ベスト更新', () => {
    useScores.getState().record('game-reflex', 'low', 300);
    expect(isNewBest(useScores.getState().games['game-reflex'], 250)).toBe(true);
    expect(isNewBest(useScores.getState().games['game-reflex'], 350)).toBe(false);
    expect(isNewBest(useScores.getState().games['game-reflex'], 300)).toBe(false); // 同値は更新ではない
  });

  it('isNewBest: 高いほど良いゲームで、前より大きい値は自己ベスト更新', () => {
    useScores.getState().record('game-2048', 'high', 300);
    expect(isNewBest(useScores.getState().games['game-2048'], 400)).toBe(true);
    expect(isNewBest(useScores.getState().games['game-2048'], 200)).toBe(false);
  });

  it('recentOf は新しい順に直近n件', () => {
    for (const v of [1, 2, 3, 4, 5]) {
      useScores.getState().record('game-tap', 'high', v);
    }
    const recent = recentOf(useScores.getState().games['game-tap'], 3);
    expect(recent.map((e) => e.value)).toEqual([5, 4, 3]);
  });
});

describe('useScores: デイリーは1日1回', () => {
  beforeEach(() => {
    useScores.setState({ games: {} });
  });

  it('同じ日にもう一度記録しようとしても無視され、最初の結果が残る', () => {
    useScores.getState().record('game-2048', 'high', 500, '2026-08-15');
    useScores.getState().record('game-2048', 'high', 999, '2026-08-15');

    const log = useScores.getState().games['game-2048'];
    const result = dailyResultOf(log, '2026-08-15');
    expect(result?.value).toBe(500);
    expect(log?.entries).toHaveLength(1);
  });

  it('違う日なら別々に記録される', () => {
    useScores.getState().record('game-2048', 'high', 500, '2026-08-15');
    useScores.getState().record('game-2048', 'high', 700, '2026-08-16');

    const log = useScores.getState().games['game-2048'];
    expect(dailyResultOf(log, '2026-08-15')?.value).toBe(500);
    expect(dailyResultOf(log, '2026-08-16')?.value).toBe(700);
  });

  it('記録の無い日は null', () => {
    expect(dailyResultOf(useScores.getState().games['game-2048'], '2026-08-15')).toBeNull();
  });

  it('フリープレイ(dateKey省略)は毎回記録される', () => {
    useScores.getState().record('game-2048', 'high', 100);
    useScores.getState().record('game-2048', 'high', 200);
    expect(useScores.getState().games['game-2048']?.entries).toHaveLength(2);
  });
});
