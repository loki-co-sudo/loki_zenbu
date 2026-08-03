import { beforeEach, describe, expect, it } from 'vitest';
import {
  allTags,
  filterByTags,
  migrateToTagged,
  normalizeTag,
  parseTagsInput,
  searchMemos,
  sortByUpdated,
  titleOf,
  useMemos,
  type MemoItem,
} from './memoStore';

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
    { id: '1', body: '買い物リスト\n牛乳', tags: [], createdAt: 0, updatedAt: 0 },
    { id: '2', body: '会議メモ\n議題', tags: [], createdAt: 0, updatedAt: 0 },
  ];

  it('本文に含まれるものだけ残す', () => {
    expect(searchMemos(items, '牛乳').map((m) => m.id)).toEqual(['1']);
  });

  it('タイトル以外の本文でも検索できる', () => {
    expect(searchMemos(items, '議題').map((m) => m.id)).toEqual(['2']);
  });

  it('タグにも一致する(設定したタグでの検索)', () => {
    const tagged: MemoItem[] = [
      { id: '1', body: '牛乳と卵', tags: ['買い物'], createdAt: 0, updatedAt: 0 },
      { id: '2', body: '会議メモ', tags: ['仕事'], createdAt: 0, updatedAt: 0 },
    ];
    expect(searchMemos(tagged, '買い物').map((m) => m.id)).toEqual(['1']);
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
      { id: 'old', body: '', tags: [], createdAt: 0, updatedAt: 100 },
      { id: 'new', body: '', tags: [], createdAt: 0, updatedAt: 300 },
      { id: 'mid', body: '', tags: [], createdAt: 0, updatedAt: 200 },
    ];
    expect(sortByUpdated(items).map((m) => m.id)).toEqual(['new', 'mid', 'old']);
  });
});

describe('normalizeTag', () => {
  it('前後の空白と先頭の#を取り除く', () => {
    expect(normalizeTag('  買い物  ')).toBe('買い物');
    expect(normalizeTag('#仕事')).toBe('仕事');
    expect(normalizeTag('##仕事')).toBe('仕事');
  });
});

describe('parseTagsInput', () => {
  it('カンマ・空白・読点区切りで複数タグに分ける', () => {
    expect(parseTagsInput('仕事, 買い物  家族')).toEqual(['仕事', '買い物', '家族']);
    expect(parseTagsInput('仕事、買い物')).toEqual(['仕事', '買い物']);
  });

  it('#付きや前後の空白を正規化し、重複と空要素を除く', () => {
    expect(parseTagsInput('#仕事, 仕事,  ,')).toEqual(['仕事']);
  });

  it('空入力は空配列', () => {
    expect(parseTagsInput('   ')).toEqual([]);
  });
});

describe('allTags', () => {
  it('全メモのタグを重複無く五十音順で返す', () => {
    const items: MemoItem[] = [
      { id: '1', body: '', tags: ['仕事', '買い物'], createdAt: 0, updatedAt: 0 },
      { id: '2', body: '', tags: ['買い物', '家族'], createdAt: 0, updatedAt: 0 },
    ];
    expect(allTags(items)).toEqual(['家族', '仕事', '買い物']);
  });

  it('タグが無ければ空配列', () => {
    expect(allTags([{ id: '1', body: '', tags: [], createdAt: 0, updatedAt: 0 }])).toEqual([]);
  });
});

describe('filterByTags', () => {
  const items: MemoItem[] = [
    { id: '1', body: '', tags: ['仕事', '買い物'], createdAt: 0, updatedAt: 0 },
    { id: '2', body: '', tags: ['買い物'], createdAt: 0, updatedAt: 0 },
    { id: '3', body: '', tags: [], createdAt: 0, updatedAt: 0 },
  ];

  it('選択タグが無ければ全件', () => {
    expect(filterByTags(items, []).map((m) => m.id)).toEqual(['1', '2', '3']);
  });

  it('選択タグを1つでも持たないメモは除く(AND)', () => {
    expect(filterByTags(items, ['買い物']).map((m) => m.id)).toEqual(['1', '2']);
    expect(filterByTags(items, ['仕事', '買い物']).map((m) => m.id)).toEqual(['1']);
  });
});

describe('migrateToTagged: version 1 → 2 の移行', () => {
  it('タグ無しのv1データに tags: [] を補う', () => {
    const migrated = migrateToTagged({
      items: [{ id: '1', body: '本文', createdAt: 100, updatedAt: 200 }],
    });
    expect(migrated.items).toEqual([{ id: '1', body: '本文', tags: [], createdAt: 100, updatedAt: 200 }]);
  });

  it('items が無ければ空配列にする(データを消さず安全側に倒す)', () => {
    expect(migrateToTagged({})).toEqual({ items: [] });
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
    expect(items[0]?.tags).toEqual([]);
  });

  it('update すると本文・タグ・更新日時が変わる', () => {
    const id = useMemos.getState().create();
    const before = useMemos.getState().items[0]!.updatedAt;

    useMemos.getState().update(id, '新しい本文', ['買い物']);

    const after = useMemos.getState().items[0]!;
    expect(after.body).toBe('新しい本文');
    expect(after.tags).toEqual(['買い物']);
    expect(after.updatedAt).toBeGreaterThanOrEqual(before);
  });

  it('remove すると消える', () => {
    const id = useMemos.getState().create();
    useMemos.getState().remove(id);
    expect(useMemos.getState().items).toHaveLength(0);
  });
});
