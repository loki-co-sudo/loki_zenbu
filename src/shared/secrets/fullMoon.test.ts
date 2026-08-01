import { describe, expect, it } from 'vitest';
import { isFullMoon, moonAgeDays } from './fullMoon';

const REFERENCE_NEW_MOON_MS = Date.UTC(2000, 0, 6, 18, 14);
const DAY_MS = 86_400_000;

describe('moonAgeDays', () => {
  it('基準の新月ちょうどでは月齢0', () => {
    expect(moonAgeDays(new Date(REFERENCE_NEW_MOON_MS))).toBeCloseTo(0, 1);
  });

  it('基準の新月から約14.77日後は満月(月齢のピーク)', () => {
    const date = new Date(REFERENCE_NEW_MOON_MS + 14.765 * DAY_MS);
    expect(moonAgeDays(date)).toBeCloseTo(14.765, 1);
  });
});

describe('isFullMoon', () => {
  it('満月に最も近い日は true', () => {
    expect(isFullMoon(new Date(REFERENCE_NEW_MOON_MS + 14.765 * DAY_MS))).toBe(true);
  });

  it('新月・上弦・下弦の頃は false', () => {
    expect(isFullMoon(new Date(REFERENCE_NEW_MOON_MS))).toBe(false);
    expect(isFullMoon(new Date(REFERENCE_NEW_MOON_MS + 7 * DAY_MS))).toBe(false);
    expect(isFullMoon(new Date(REFERENCE_NEW_MOON_MS + 22 * DAY_MS))).toBe(false);
  });

  it('1周期(29.530588853日)後も同じ月齢に戻る', () => {
    const fullMoon = REFERENCE_NEW_MOON_MS + 14.765 * DAY_MS;
    const oneCycleLater = fullMoon + 29.530588853 * DAY_MS;
    expect(isFullMoon(new Date(oneCycleLater))).toBe(true);
  });
});
