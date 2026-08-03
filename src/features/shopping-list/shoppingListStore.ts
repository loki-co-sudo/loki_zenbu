import { create } from 'zustand';
import { persisted } from '@/shared/storage/persist';

/**
 * 買い物リスト。ToDoと似て非なるもの:
 * - 数量を持つ。
 * - チェックしても ToDo の完了リストのようには分けない。**買い物中に何度も見返す**ため、
 *   チェック済みも同じ一覧の同じ位置に残り続ける(取り消しやすいように)。
 * - 並び順(`order`)は「店の売り場順」の意味で使う。ドラッグで並べ替えられる。
 */

export type ShoppingItem = {
  id: string;
  name: string;
  quantity: number;
  checked: boolean;
  order: number;
};

const MIN_QUANTITY = 1;

export function sortedByOrder(items: ShoppingItem[]): ShoppingItem[] {
  return [...items].sort((a, b) => a.order - b.order);
}

/** 全件の order を 0..n-1 の連番に振り直す(並び順は保つ)。 */
export function renumber(items: ShoppingItem[]): ShoppingItem[] {
  return sortedByOrder(items).map((item, index) => ({ ...item, order: index }));
}

/** 並べ替え後の id 順を受け取り、その並びどおりに order を振り直す。 */
export function reorderItems(items: ShoppingItem[], newIdOrder: string[]): ShoppingItem[] {
  const byId = new Map(items.map((i) => [i.id, i]));
  const reordered = newIdOrder.map((id) => byId.get(id)).filter((i): i is ShoppingItem => i !== undefined);
  return reordered.map((item, index) => ({ ...item, order: index }));
}

export function clampQuantity(n: number): number {
  return Number.isFinite(n) && n >= MIN_QUANTITY ? Math.floor(n) : MIN_QUANTITY;
}

function newId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export type ShoppingListState = {
  items: ShoppingItem[];
  add: (name: string, quantity?: number) => void;
  toggle: (id: string) => void;
  remove: (id: string) => void;
  setQuantity: (id: string, quantity: number) => void;
  reorder: (newIdOrder: string[]) => void;
  clearChecked: () => void;
};

export const useShoppingList = create<ShoppingListState>()(
  persisted<ShoppingListState>(
    (set, get) => ({
      items: [],

      add: (name, quantity = 1) => {
        const trimmed = name.trim();
        if (trimmed === '') return;
        const items = get().items;
        const order = items.length === 0 ? 0 : Math.max(...items.map((i) => i.order)) + 1;
        set({
          items: [
            ...items,
            { id: newId(), name: trimmed, quantity: clampQuantity(quantity), checked: false, order },
          ],
        });
      },

      toggle: (id) =>
        set({ items: get().items.map((i) => (i.id === id ? { ...i, checked: !i.checked } : i)) }),

      remove: (id) => set({ items: renumber(get().items.filter((i) => i.id !== id)) }),

      setQuantity: (id, quantity) =>
        set({
          items: get().items.map((i) => (i.id === id ? { ...i, quantity: clampQuantity(quantity) } : i)),
        }),

      reorder: (newIdOrder) => set({ items: reorderItems(get().items, newIdOrder) }),

      clearChecked: () => set({ items: renumber(get().items.filter((i) => !i.checked)) }),
    }),
    {
      featureId: 'shopping-list',
      version: 1,
      partialize: (s) => ({ items: s.items }),
    },
  ),
);
