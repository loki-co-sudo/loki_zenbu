import { create } from 'zustand';
import { persisted } from '@/shared/storage/persist';

export type TodoItem = {
  id: string;
  title: string;
  done: boolean;
  dueDate?: string;
  order: number;
};

export type TodoInput = {
  title: string;
  dueDate?: string;
};

export function sortedByOrder(items: TodoItem[]): TodoItem[] {
  return [...items].sort((a, b) => a.order - b.order);
}

export function pendingOf(items: TodoItem[]): TodoItem[] {
  return sortedByOrder(items.filter((i) => !i.done));
}

export function doneOf(items: TodoItem[]): TodoItem[] {
  return sortedByOrder(items.filter((i) => i.done));
}

/** 全件の order を 0..n-1 の連番に振り直す(並び順は保つ)。 */
export function renumber(items: TodoItem[]): TodoItem[] {
  return sortedByOrder(items).map((item, index) => ({ ...item, order: index }));
}

/**
 * 未完了リストの新しい並び順(id の配列)を受け取り、全件の order を振り直す。
 * 完了リストは既存の相対順を保ったまま、未完了の後ろに続ける。
 */
export function reorderPendingItems(items: TodoItem[], newPendingIdOrder: string[]): TodoItem[] {
  const byId = new Map(items.map((i) => [i.id, i]));
  const reordered: TodoItem[] = [];

  newPendingIdOrder.forEach((id) => {
    const item = byId.get(id);
    if (item) reordered.push(item);
  });
  reordered.push(...doneOf(items));

  // ★ renumber() は order でソートし直すので使わない。ここでは配列の並び自体が
  // 望みの順序そのものなので、その位置をそのまま order にする。
  return reordered.map((item, index) => ({ ...item, order: index }));
}

function newId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export type TodoState = {
  items: TodoItem[];
  add: (input: TodoInput) => void;
  toggle: (id: string) => void;
  clearDone: () => void;
  reorderPending: (newPendingIdOrder: string[]) => void;
};

export const useTodo = create<TodoState>()(
  persisted<TodoState>(
    (set, get) => ({
      items: [],

      add: ({ title, dueDate }) => {
        const trimmed = title.trim();
        if (trimmed === '') return;
        const items = get().items;
        const order = items.length === 0 ? 0 : Math.max(...items.map((i) => i.order)) + 1;
        const item: TodoItem = {
          id: newId(),
          title: trimmed,
          done: false,
          order,
          ...(dueDate ? { dueDate } : {}),
        };
        set({ items: [...items, item] });
      },

      toggle: (id) =>
        set({ items: get().items.map((i) => (i.id === id ? { ...i, done: !i.done } : i)) }),

      // ★ order に穴を残さない。「並べ替え後の order の整合」を常に保つため。
      clearDone: () => set({ items: renumber(get().items.filter((i) => !i.done)) }),

      reorderPending: (newPendingIdOrder) =>
        set({ items: reorderPendingItems(get().items, newPendingIdOrder) }),
    }),
    {
      featureId: 'todo',
      version: 1,
      partialize: (s) => ({ items: s.items }),
    },
  ),
);
