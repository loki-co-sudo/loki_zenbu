import { describe, expect, it } from 'vitest';
import { createRng, randomChoice, randomInt } from './rng';

describe('createRng: 決定性', () => {
  it('同じシードからは同じ数列が出る', () => {
    const r1 = createRng(20260815);
    const r2 = createRng(20260815);
    const seq1 = Array.from({ length: 10 }, () => r1());
    const seq2 = Array.from({ length: 10 }, () => r2());
    expect(seq1).toEqual(seq2);
  });

  it('違うシードからは違う数列が出る', () => {
    const r1 = createRng(20260815);
    const r2 = createRng(20260816);
    const seq1 = Array.from({ length: 5 }, () => r1());
    const seq2 = Array.from({ length: 5 }, () => r2());
    expect(seq1).not.toEqual(seq2);
  });

  it('隣接する日付のシードでも最初の出力から十分ばらける(相関しない)', () => {
    // 連続する整数シードをそのまま mulberry32 に渡すと最初の値が近くなりがちなので、
    // ハッシュを挟んで崩していることを確認する。
    const first = (seed: number) => createRng(seed)();
    const a = first(20260815);
    const b = first(20260816);
    expect(Math.abs(a - b)).toBeGreaterThan(0.05);
  });

  it('常に[0, 1)の範囲', () => {
    const rng = createRng(1);
    for (let i = 0; i < 1000; i++) {
      const v = rng();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
});

describe('randomInt', () => {
  it('min〜maxの範囲に収まる', () => {
    const rng = createRng(1);
    for (let i = 0; i < 1000; i++) {
      const n = randomInt(rng, 3, 8);
      expect(n).toBeGreaterThanOrEqual(3);
      expect(n).toBeLessThanOrEqual(8);
    }
  });

  it('同じシードなら同じ整数列', () => {
    const rngA = createRng(42);
    const a = Array.from({ length: 20 }, () => randomInt(rngA, 1, 6));
    const rngB = createRng(42);
    const b = Array.from({ length: 20 }, () => randomInt(rngB, 1, 6));
    expect(a).toEqual(b);
  });
});

describe('randomChoice', () => {
  it('配列の要素のどれかを返す', () => {
    const rng = createRng(7);
    const items = ['a', 'b', 'c'] as const;
    for (let i = 0; i < 100; i++) {
      expect(items).toContain(randomChoice(rng, items));
    }
  });
});
