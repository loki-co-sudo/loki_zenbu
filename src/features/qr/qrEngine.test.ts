import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildQrMatrix, hasBarcodeDetector } from './qrEngine';

describe('buildQrMatrix', () => {
  it('空文字は null', () => {
    expect(buildQrMatrix('')).toBeNull();
    expect(buildQrMatrix('   ')).toBeNull();
  });

  it('正方形の配列を返す', () => {
    const matrix = buildQrMatrix('https://example.com');
    expect(matrix).not.toBeNull();
    expect(matrix!.length).toBeGreaterThan(0);
    for (const row of matrix!) {
      expect(row).toHaveLength(matrix!.length);
    }
  });

  it('暗/明のマスが両方含まれる(全部同じ色は明らかな不具合)', () => {
    const matrix = buildQrMatrix('hello world')!;
    const flat = matrix.flat();
    expect(flat.some((v) => v)).toBe(true);
    expect(flat.some((v) => !v)).toBe(true);
  });

  it('同じテキストなら同じ結果(決定的)', () => {
    expect(buildQrMatrix('same text')).toEqual(buildQrMatrix('same text'));
  });

  it('内容が違えばサイズか中身が変わる', () => {
    const a = buildQrMatrix('a');
    const b = buildQrMatrix('a much much longer piece of text that differs');
    expect(a).not.toEqual(b);
  });

  it('符号化できないほど長い文字列は null(例外を投げない)', () => {
    const huge = 'x'.repeat(20000);
    expect(buildQrMatrix(huge)).toBeNull();
  });
});

describe('hasBarcodeDetector', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('window.BarcodeDetector が無ければ false(既定のテスト環境)', () => {
    expect(hasBarcodeDetector()).toBe(false);
  });

  it('window.BarcodeDetector があれば true', () => {
    vi.stubGlobal('BarcodeDetector', class {});
    expect(hasBarcodeDetector()).toBe(true);
  });
});
