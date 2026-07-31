import { describe, expect, it } from 'vitest';
import { ROUND_MS, buildSchedule, missCombo, scoreBadHit, scoreGoodHit } from './gameTapEngine';

describe('buildSchedule: 同じシードで同じ出現順', () => {
  it('同じシードなら完全に同じスケジュールになる', () => {
    expect(buildSchedule(20260815)).toEqual(buildSchedule(20260815));
  });

  it('違うシードなら出現順が変わる', () => {
    const a = buildSchedule(1);
    const b = buildSchedule(2);
    expect(a).not.toEqual(b);
  });

  it('30秒(ROUND_MS)を超える的は出現しない', () => {
    const schedule = buildSchedule(1);
    for (const target of schedule) {
      expect(target.spawnAtMs).toBeLessThan(ROUND_MS);
    }
  });

  it('位置は8〜92%の範囲に収まる(端に寄りすぎない)', () => {
    const schedule = buildSchedule(42);
    for (const target of schedule) {
      expect(target.x).toBeGreaterThanOrEqual(8);
      expect(target.x).toBeLessThanOrEqual(92);
      expect(target.y).toBeGreaterThanOrEqual(8);
      expect(target.y).toBeLessThanOrEqual(92);
    }
  });

  it('id は重複なく順番に振られる', () => {
    const schedule = buildSchedule(7);
    expect(schedule.map((t) => t.id)).toEqual(schedule.map((_, i) => i));
  });
});

describe('scoreGoodHit: コンボ倍率', () => {
  it('コンボ0から当てると1(→倍率1.1)になり10点台になる', () => {
    const { scoreDelta, combo } = scoreGoodHit(0);
    expect(combo).toBe(1);
    expect(scoreDelta).toBe(11); // 10 * 1.1 = 11
  });

  it('コンボが乗るほど得点が増える', () => {
    expect(scoreGoodHit(4).scoreDelta).toBeGreaterThan(scoreGoodHit(0).scoreDelta);
  });

  it('コンボは10で頭打ちになる(10のときの倍率は2.0倍で20点)', () => {
    expect(scoreGoodHit(10).combo).toBe(10);
    expect(scoreGoodHit(10).scoreDelta).toBe(20); // 10 * (1 + 10*0.1) = 20
    expect(scoreGoodHit(20).combo).toBe(10);
  });
});

describe('scoreBadHit: 減点とコンボ切れ', () => {
  it('マイナス得点になり、コンボは0に戻る', () => {
    const { scoreDelta, combo } = scoreBadHit();
    expect(scoreDelta).toBeLessThan(0);
    expect(combo).toBe(0);
  });
});

describe('missCombo: 取り逃すとコンボが切れる', () => {
  it('常に0を返す', () => {
    expect(missCombo()).toBe(0);
  });
});
