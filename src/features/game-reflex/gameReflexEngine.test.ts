import { describe, expect, it } from 'vitest';
import {
  DEFAULT_FREE_ROUNDS,
  FREE_ROUND_OPTIONS,
  ROUNDS,
  averageReactionMs,
  judgeTap,
  waitMsFor,
} from './gameReflexEngine';

describe('waitMsFor: 待ち時間', () => {
  it('同じ (seed, attemptIndex) なら同じ待ち時間になる', () => {
    expect(waitMsFor(20260815, 0)).toBe(waitMsFor(20260815, 0));
  });

  it('attemptIndex が違えば待ち時間も変わる', () => {
    expect(waitMsFor(20260815, 0)).not.toBe(waitMsFor(20260815, 1));
  });

  it('seed が違えば待ち時間も変わる', () => {
    expect(waitMsFor(1, 0)).not.toBe(waitMsFor(2, 0));
  });

  it('1.5〜5秒の範囲に収まる', () => {
    for (let i = 0; i < 50; i++) {
      const ms = waitMsFor(42, i);
      expect(ms).toBeGreaterThanOrEqual(1500);
      expect(ms).toBeLessThanOrEqual(5000);
    }
  });
});

describe('judgeTap: フライング判定', () => {
  it('まだ光っていない(flashAtPerf が null)ならフライング', () => {
    expect(judgeTap(null, 1000)).toEqual({ type: 'falseStart' });
  });

  it('光った後のタップは反応時間(ms)を返す', () => {
    expect(judgeTap(1000, 1230)).toEqual({ type: 'hit', reactionMs: 230 });
  });

  it('反応時間は四捨五入される', () => {
    expect(judgeTap(1000, 1230.6)).toEqual({ type: 'hit', reactionMs: 231 });
  });
});

describe('FREE_ROUND_OPTIONS / DEFAULT_FREE_ROUNDS: フリープレイの計測回数選択肢', () => {
  it('既定値は選択肢に含まれ、デイリーのROUNDSと同じ', () => {
    expect(FREE_ROUND_OPTIONS).toContain(DEFAULT_FREE_ROUNDS);
    expect(DEFAULT_FREE_ROUNDS).toBe(ROUNDS);
  });
});

describe('averageReactionMs: 平均の計算', () => {
  it('ROUNDS(5回)ぶんの平均を計算する', () => {
    const times = [100, 200, 300, 400, 500];
    expect(times).toHaveLength(ROUNDS);
    expect(averageReactionMs(times)).toBe(300);
  });

  it('割り切れない場合は四捨五入する', () => {
    expect(averageReactionMs([100, 101, 102])).toBe(101);
    expect(averageReactionMs([100, 100, 101])).toBe(100); // 100.33 → 100
  });
});
