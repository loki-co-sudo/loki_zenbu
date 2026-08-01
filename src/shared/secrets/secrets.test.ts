import { describe, expect, it } from 'vitest';
import { buildSecretEntries, type SecretDefinition } from './secrets';

const FIXTURES: SecretDefinition[] = [
  { id: 'a', name: 'ロキA', description: '説明A' },
  { id: 'b', name: 'ロキB', description: '説明B' },
];

describe('buildSecretEntries', () => {
  it('発見済みidには discovered: true が付く', () => {
    const entries = buildSecretEntries(FIXTURES, ['a']);
    expect(entries).toEqual([
      { id: 'a', name: 'ロキA', description: '説明A', discovered: true },
      { id: 'b', name: 'ロキB', description: '説明B', discovered: false },
    ]);
  });

  it('発見済みidが無ければ全部 discovered: false', () => {
    const entries = buildSecretEntries(FIXTURES, []);
    expect(entries.every((e) => !e.discovered)).toBe(true);
  });

  it('カタログの並び順を保つ', () => {
    const entries = buildSecretEntries(FIXTURES, ['b', 'a']);
    expect(entries.map((e) => e.id)).toEqual(['a', 'b']);
  });
});
