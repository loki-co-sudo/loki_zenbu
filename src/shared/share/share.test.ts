import { describe, expect, it } from 'vitest';
import { pickShareMethod } from './share';

describe('pickShareMethod', () => {
  it('navigator.share があれば share を選ぶ', () => {
    expect(pickShareMethod(true)).toBe('share');
  });

  it('無ければ clipboard を選ぶ', () => {
    expect(pickShareMethod(false)).toBe('clipboard');
  });
});
