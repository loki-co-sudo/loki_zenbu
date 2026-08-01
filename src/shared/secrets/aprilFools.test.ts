import { describe, expect, it } from 'vitest';
import { isAprilFirst } from './aprilFools';

describe('isAprilFirst', () => {
  it('4月1日なら true', () => {
    expect(isAprilFirst(new Date(2026, 3, 1))).toBe(true);
    expect(isAprilFirst(new Date(2000, 3, 1))).toBe(true);
  });

  it('4月1日以外は false', () => {
    expect(isAprilFirst(new Date(2026, 3, 2))).toBe(false);
    expect(isAprilFirst(new Date(2026, 2, 1))).toBe(false);
    expect(isAprilFirst(new Date(2026, 4, 1))).toBe(false);
  });
});
