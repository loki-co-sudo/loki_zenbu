import { beforeEach, describe, expect, it } from 'vitest';
import { searchMemos, sortByUpdated, titleOf, useMemos, type MemoItem } from './memoStore';

describe('titleOf', () => {
  it('1行目をタイトルにする', () => {
    expect(titleOf('買い物リスト\n牛乳\n卵')).toBe('買い物リスト');
  });

  it('前後の空白を取り除く', () => {
    expect(titleOf('  こんにちは  \n本文')).toBe('こんにちは');
  });

  it('空メモは印を付ける', () => {
    expect(titleOf('')).toBe('(空のメモ)');
    expect(titleOf('   \n本文')).toBe('(空のメモ)');
  });
});

describe('searchMemos', () => {
  const items: MemoItem[] = [
    { id: '1', body: '買い物リスト\n牛乳', createdAt: 0, updatedAt: 0 },
    { id: '2', body: '会議メモ\n議題', createdAt: 0, updatedAt: 0 },
  ];

  it('本文に含まれるものだけ残す', () => {
    expect(searchMemos(items, '牛乳').map((m) => m.id)).toEqual(['1']);
  });

  it('タイトル以外の本文でも検索できる', () => {
    expect(searchMemos(items, '議題').map((m) => m.id)).toEqual(['2']);
  });

  it('空クエリは全件返す', () => {
    expect(searchMemos(items, '')).toHaveLength(2);
  });

  it('一致しなければ0件', () => {
    expect(searchMemos(items, '存在しない')).toHaveLength(0);
  });
});

describe('sortByUpdated', () => {
  it('更新が新しい順に並べる', () => {
    const items: MemoItem[] = [
      { id: 'old', body: '', createdAt: 0, updatedAt: 100 },
      { id: 'new', body: '', createdAt: 0, updatedAt: 300 },
      { id: 'mid', body: '', createdAt: 0, updatedAt: 200 },
    ];
    expect(sortByUpdated(items).map((m) => m.id)).toEqual(['new', 'mid', 'old']);
  });
});

describe('useMemos: CRUD', () => {
  beforeEach(() => {
    useMemos.setState({ items: [] });
  });

  it('create すると空メモが1件増え、idが返る', () => {
    const id = useMemos.getState().create();
    const items = useMemos.getState().items;
    expect(items).toHaveLength(1);
    expect(items[0]?.id).toBe(id);
    expect(items[0]?.body).toBe('');
  });

  it('update すると本文と更新日時が変わる', () => {
    const id = useMemos.getState().create();
    const before = useMemos.getState().items[0]!.updatedAt;

    useMemos.getState().update(id, '新しい本文');

    const after = useMemos.getState().items[0]!;
    expect(after.body).toBe('新しい本文');
    expect(after.updatedAt).toBeGreaterThanOrEqual(before);
  });

  it('remove すると消える', () => {
    const id = useMemos.getState().create();
    useMemos.getState().remove(id);
    expect(useMemos.getState().items).toHaveLength(0);
  });
});
