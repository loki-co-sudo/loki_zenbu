import { describe, expect, it } from 'vitest';
import { isShakeMagnitude } from './shakeDetector';

describe('isShakeMagnitude', () => {
  it('静止時(重力のみ ~9.8)はシェイクとみなさない', () => {
    expect(isShakeMagnitude({ x: 0, y: 0, z: 9.8 })).toBe(false);
  });

  it('閾値を超える加速度はシェイクとみなす', () => {
    expect(isShakeMagnitude({ x: 15, y: 15, z: 15 })).toBe(true);
  });

  it('ちょうど閾値ならシェイクとみなす(境界値)', () => {
    expect(isShakeMagnitude({ x: 20, y: 0, z: 0 }, 20)).toBe(true);
    expect(isShakeMagnitude({ x: 19.9, y: 0, z: 0 }, 20)).toBe(false);
  });

  it('null を含む座標(未対応センサー)はシェイクとみなさない', () => {
    expect(isShakeMagnitude({ x: null, y: null, z: null })).toBe(false);
  });
});
