import { describe, expect, it } from 'vitest';
import { clampBrightness, hasTorchCapability } from './flashlightEngine';

describe('clampBrightness: 明るさの範囲', () => {
  it('範囲内はそのまま(四捨五入)', () => {
    expect(clampBrightness(80)).toBe(80);
    expect(clampBrightness(50.4)).toBe(50);
  });

  it('下限20%を下回らない', () => {
    expect(clampBrightness(0)).toBe(20);
    expect(clampBrightness(-10)).toBe(20);
  });

  it('上限100%を超えない', () => {
    expect(clampBrightness(150)).toBe(100);
  });
});

describe('hasTorchCapability: トーチ対応判定', () => {
  it('capabilities に torch キーがあれば true', () => {
    expect(hasTorchCapability({ torch: true })).toBe(true);
  });

  it('capabilities が無い/torch キーが無ければ false', () => {
    expect(hasTorchCapability(undefined)).toBe(false);
    expect(hasTorchCapability(null)).toBe(false);
    expect(hasTorchCapability({})).toBe(false);
  });
});
