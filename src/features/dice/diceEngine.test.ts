import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  INITIAL_DICE_STREAK,
  drawLottery,
  flipCoin,
  hasSleipnirStreak,
  randomInRange,
  rollDice,
  updateDiceStreak,
} from './diceEngine';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('rollDice: 出目の範囲', () => {
  it('個数ぶんの結果を返す', () => {
    expect(rollDice(3, 6)).toHaveLength(3);
  });

  it('1000回振っても常に1〜面数の範囲に収まる', () => {
    for (let i = 0; i < 1000; i++) {
      const [result] = rollDice(1, 6);
      expect(result).toBeGreaterThanOrEqual(1);
      expect(result).toBeLessThanOrEqual(6);
    }
  });

  it('Math.random()が0に近いときは最小値1になる(0にはならない)', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    expect(rollDice(1, 6)).toEqual([1]);
  });

  it('Math.random()が1に近いときは最大値(面数)になる(面数+1にはならない)', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.999999);
    expect(rollDice(1, 6)).toEqual([6]);
  });
});

describe('flipCoin', () => {
  it('表・裏のどちらかしか返さない', () => {
    for (let i = 0; i < 200; i++) {
      expect(['heads', 'tails']).toContain(flipCoin());
    }
  });
});

describe('randomInRange', () => {
  it('min〜maxの範囲に収まる', () => {
    for (let i = 0; i < 1000; i++) {
      const n = randomInRange(10, 20);
      expect(n).toBeGreaterThanOrEqual(10);
      expect(n).toBeLessThanOrEqual(20);
    }
  });

  it('min > max でも入れ替えて扱う', () => {
    for (let i = 0; i < 100; i++) {
      const n = randomInRange(20, 10);
      expect(n).toBeGreaterThanOrEqual(10);
      expect(n).toBeLessThanOrEqual(20);
    }
  });

  it('min === max なら常にその値', () => {
    expect(randomInRange(5, 5)).toBe(5);
  });

  it('境界値ぴったりも出る(Math.random()が0/1に近いとき)', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    expect(randomInRange(10, 20)).toBe(10);
    vi.spyOn(Math, 'random').mockReturnValue(0.999999);
    expect(randomInRange(10, 20)).toBe(20);
  });
});

describe('drawLottery: 選択肢0件で落ちない', () => {
  it('選択肢が0件なら null を返す', () => {
    expect(drawLottery([])).toBeNull();
  });

  it('選択肢が1件ならそれが返る', () => {
    expect(drawLottery(['太郎'])).toBe('太郎');
  });

  it('複数の選択肢のどれかが返る', () => {
    const choices = ['太郎', '花子', '次郎'];
    for (let i = 0; i < 100; i++) {
      expect(choices).toContain(drawLottery(choices));
    }
  });
});

describe('updateDiceStreak / hasSleipnirStreak(T-707)', () => {
  it('同じ目が続く限り連続回数が積み上がる', () => {
    let streak = INITIAL_DICE_STREAK;
    for (let i = 0; i < 8; i++) streak = updateDiceStreak(streak, 6);
    expect(streak).toEqual({ value: 6, count: 8 });
  });

  it('違う目が出ると1にリセットされる', () => {
    let streak = updateDiceStreak(INITIAL_DICE_STREAK, 3);
    streak = updateDiceStreak(streak, 3);
    streak = updateDiceStreak(streak, 5);
    expect(streak).toEqual({ value: 5, count: 1 });
  });

  it('8回未満なら発見条件を満たさない', () => {
    let streak = INITIAL_DICE_STREAK;
    for (let i = 0; i < 7; i++) streak = updateDiceStreak(streak, 1);
    expect(hasSleipnirStreak(streak)).toBe(false);
  });

  it('8回に達すると発見条件を満たす', () => {
    let streak = INITIAL_DICE_STREAK;
    for (let i = 0; i < 8; i++) streak = updateDiceStreak(streak, 1);
    expect(hasSleipnirStreak(streak)).toBe(true);
  });
});
