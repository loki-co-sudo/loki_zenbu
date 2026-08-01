import { describe, expect, it } from 'vitest';
import { LOKASENNA_LINES, randomLokasennaLine } from './lokasenna';

describe('randomLokasennaLine', () => {
  it('文言集の中から1つを返す', () => {
    for (let i = 0; i < 20; i++) {
      expect(LOKASENNA_LINES).toContain(randomLokasennaLine());
    }
  });
});
