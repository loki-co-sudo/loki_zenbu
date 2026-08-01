import { describe, expect, it } from 'vitest';
import { shuffledColorFor } from './shakeShuffle';

describe('shuffledColorFor', () => {
  const colors = ['a', 'b', 'c', 'd', 'e'];

  it('同じ toolId・seed なら常に同じ色を返す(再レンダーでぶれない)', () => {
    const first = shuffledColorFor('stopwatch', 3, colors);
    const second = shuffledColorFor('stopwatch', 3, colors);
    expect(first).toBe(second);
  });

  it('seed が変われば結果が変わりうる', () => {
    const results = new Set<string>();
    for (let seed = 0; seed < 20; seed++) {
      results.add(shuffledColorFor('stopwatch', seed, colors));
    }
    expect(results.size).toBeGreaterThan(1);
  });

  it('色一覧の中から必ず1つを返す', () => {
    const result = shuffledColorFor('memo', 7, colors);
    expect(colors).toContain(result);
  });

  it('色一覧が空なら空文字を返す', () => {
    expect(shuffledColorFor('memo', 7, [])).toBe('');
  });
});
