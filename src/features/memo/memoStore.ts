import { create } from 'zustand';
import { persisted } from '@/shared/storage/persist';

export type MemoItem = {
  id: string;
  body: string;
  tags: string[];
  createdAt: number;
  updatedAt: number;
};

/** 1行目をタイトル扱いにする。空メモは分かるように印を付ける。 */
export function titleOf(body: string): string {
  const firstLine = (body.split('\n')[0] ?? '').trim();
  return firstLine === '' ? '(空のメモ)' : firstLine;
}

/** 本文またはタグに query を含むものだけ残す。空クエリはそのまま全件。 */
export function searchMemos(items: MemoItem[], query: string): MemoItem[] {
  const q = query.trim();
  if (q === '') return items;
  return items.filter((m) => m.body.includes(q) || m.tags.some((t) => t.includes(q)));
}

/** 先頭の `#` は見た目のための飾りなので、保存前に取り除いて正規化する。 */
export function normalizeTag(raw: string): string {
  return raw.trim().replace(/^#+/, '').trim();
}

/** タグ入力欄の生テキスト(カンマ・空白区切り)を正規化したタグの配列にする。重複は除く。 */
export function parseTagsInput(raw: string): string[] {
  const tags: string[] = [];
  for (const part of raw.split(/[,\s、]+/)) {
    const tag = normalizeTag(part);
    if (tag !== '' && !tags.includes(tag)) tags.push(tag);
  }
  return tags;
}

/** 全メモに登場するタグの一覧(重複無し、五十音/アルファベット順)。 */
export function allTags(items: MemoItem[]): string[] {
  const set = new Set<string>();
  for (const m of items) for (const t of m.tags) set.add(t);
  return [...set].sort((a, b) => a.localeCompare(b, 'ja'));
}

/** 選択中のタグを**すべて**持つメモだけ残す。選択が無ければ全件。 */
export function filterByTags(items: MemoItem[], selectedTags: string[]): MemoItem[] {
  if (selectedTags.length === 0) return items;
  return items.filter((m) => selectedTags.every((t) => m.tags.includes(t)));
}

/** 更新が新しい順。 */
export function sortByUpdated(items: MemoItem[]): MemoItem[] {
  return [...items].sort((a, b) => b.updatedAt - a.updatedAt);
}

export type MemoState = {
  items: MemoItem[];
  /** 空メモを1件作り、その id を返す(すぐ編集画面を開くため)。 */
  create: () => string;
  update: (id: string, body: string, tags: string[]) => void;
  remove: (id: string) => void;
};

function newId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

/** version 1(タグ無し)のメモに `tags: []` を補う。以後は常にこの形。 */
export function migrateToTagged(state: { items?: Array<Partial<MemoItem>> }): Pick<MemoState, 'items'> {
  const items: MemoItem[] = (state.items ?? []).map((m) => ({
    id: m.id ?? newId(),
    body: m.body ?? '',
    tags: m.tags ?? [],
    createdAt: m.createdAt ?? Date.now(),
    updatedAt: m.updatedAt ?? Date.now(),
  }));
  return { items };
}

// ★ フックの名前は `useMemo` にしない。React 標準の useMemo と衝突するため。
export const useMemos = create<MemoState>()(
  persisted<MemoState>(
    (set, get) => ({
      items: [],

      create: () => {
        const now = Date.now();
        const id = newId();
        set({ items: [...get().items, { id, body: '', tags: [], createdAt: now, updatedAt: now }] });
        return id;
      },

      update: (id, body, tags) => {
        set({
          items: get().items.map((m) => (m.id === id ? { ...m, body, tags, updatedAt: Date.now() } : m)),
        });
      },

      remove: (id) => set({ items: get().items.filter((m) => m.id !== id) }),
    }),
    {
      featureId: 'memo',
      version: 2,
      partialize: (s) => ({ items: s.items }),
      migrate: (persistedState) =>
        migrateToTagged(persistedState as { items?: Array<Partial<MemoItem>> }) as MemoState,
    },
  ),
);
