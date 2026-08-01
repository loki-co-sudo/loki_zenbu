import { describe, expect, it } from 'vitest';
import { buildSecretEntries, isCollectionComplete, type SecretDefinition } from './secrets';

const FIXTURES: SecretDefinition[] = [
  { id: 'a', name: 'ロキA', description: '説明A' },
  { id: 'b', name: 'ロキB', description: '説明B' },
];

const FIXTURES_WITH_SELF: SecretDefinition[] = [
  ...FIXTURES,
  { id: 'complete', name: 'コンプリート', description: '締めの一言' },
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

describe('isCollectionComplete: 図鑑コンプリート判定(T-717)', () => {
  it('自分自身を除く全てを発見済みなら true', () => {
    expect(isCollectionComplete(FIXTURES_WITH_SELF, ['a', 'b'], 'complete')).toBe(true);
  });

  it('自分自身(まだ未発見)がdiscoveredIdsに無くても true になる(自己矛盾を避けるため対象外)', () => {
    expect(isCollectionComplete(FIXTURES_WITH_SELF, ['a', 'b'], 'complete')).toBe(true);
  });

  it('1つでも未発見があれば false', () => {
    expect(isCollectionComplete(FIXTURES_WITH_SELF, ['a'], 'complete')).toBe(false);
  });

  it('何も発見していなければ false', () => {
    expect(isCollectionComplete(FIXTURES_WITH_SELF, [], 'complete')).toBe(false);
  });

  it('自分自身しか無い(他が0件)場合は false(空集合の every は true になるのを避ける)', () => {
    expect(isCollectionComplete([{ id: 'complete', name: 'X', description: 'Y' }], [], 'complete')).toBe(false);
  });
});
