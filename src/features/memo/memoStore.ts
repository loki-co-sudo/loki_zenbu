import { create } from 'zustand';
import { persisted } from '@/shared/storage/persist';

export type MemoItem = {
  id: string;
  body: string;
  createdAt: number;
  updatedAt: number;
};

/** 1行目をタイトル扱いにする。空メモは分かるように印を付ける。 */
export function titleOf(body: string): string {
  const firstLine = (body.split('\n')[0] ?? '').trim();
  return firstLine === '' ? '(空のメモ)' : firstLine;
}

/** 本文に query を含むものだけ残す。空クエリはそのまま全件。 */
export function searchMemos(items: MemoItem[], query: string): MemoItem[] {
  const q = query.trim();
  if (q === '') return items;
  return items.filter((m) => m.body.includes(q));
}

/** 更新が新しい順。 */
export function sortByUpdated(items: MemoItem[]): MemoItem[] {
  return [...items].sort((a, b) => b.updatedAt - a.updatedAt);
}

export type MemoState = {
  items: MemoItem[];
  /** 空メモを1件作り、その id を返す(すぐ編集画面を開くため)。 */
  create: () => string;
  update: (id: string, body: string) => void;
  remove: (id: string) => void;
};

function newId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

// ★ フックの名前は `useMemo` にしない。React 標準の useMemo と衝突するため。
export const useMemos = create<MemoState>()(
  persisted<MemoState>(
    (set, get) => ({
      items: [],

      create: () => {
        const now = Date.now();
        const id = newId();
        set({ items: [...get().items, { id, body: '', createdAt: now, updatedAt: now }] });
        return id;
      },

      update: (id, body) => {
        set({
          items: get().items.map((m) => (m.id === id ? { ...m, body, updatedAt: Date.now() } : m)),
        });
      },

      remove: (id) => set({ items: get().items.filter((m) => m.id !== id) }),
    }),
    {
      featureId: 'memo',
      version: 1,
      partialize: (s) => ({ items: s.items }),
    },
  ),
);
