import { beforeEach, describe, expect, it } from 'vitest';
import {
  clampQuantity,
  reorderItems,
  renumber,
  sortedByOrder,
  useShoppingList,
  type ShoppingItem,
} from './shoppingListStore';

describe('clampQuantity', () => {
  it('1未満は1にする', () => {
    expect(clampQuantity(0)).toBe(1);
    expect(clampQuantity(-5)).toBe(1);
  });

  it('小数は切り捨てる', () => {
    expect(clampQuantity(2.9)).toBe(2);
  });

  it('数値でなければ1にする', () => {
    expect(clampQuantity(NaN)).toBe(1);
  });
});

describe('sortedByOrder / renumber', () => {
  it('order の昇順に並べる', () => {
    const items: ShoppingItem[] = [
      { id: 'b', name: 'B', quantity: 1, checked: false, order: 2 },
      { id: 'a', name: 'A', quantity: 1, checked: false, order: 0 },
    ];
    expect(sortedByOrder(items).map((i) => i.id)).toEqual(['a', 'b']);
  });

  it('renumber は並び順を保ったまま0..n-1に振り直す', () => {
    const items: ShoppingItem[] = [
      { id: 'a', name: 'A', quantity: 1, checked: false, order: 5 },
      { id: 'b', name: 'B', quantity: 1, checked: false, order: 9 },
    ];
    const result = renumber(items);
    expect(result.map((i) => i.order)).toEqual([0, 1]);
    expect(result.map((i) => i.id)).toEqual(['a', 'b']);
  });
});

describe('reorderItems', () => {
  it('渡したid順にorderを振り直す', () => {
    const items: ShoppingItem[] = [
      { id: 'a', name: 'A', quantity: 1, checked: false, order: 0 },
      { id: 'b', name: 'B', quantity: 1, checked: false, order: 1 },
      { id: 'c', name: 'C', quantity: 1, checked: false, order: 2 },
    ];
    const result = reorderItems(items, ['c', 'a', 'b']);
    expect(result.map((i) => i.id)).toEqual(['c', 'a', 'b']);
    expect(result.map((i) => i.order)).toEqual([0, 1, 2]);
  });
});

describe('useShoppingList', () => {
  beforeEach(() => {
    useShoppingList.setState({ items: [] });
  });

  it('add すると末尾に積まれ、数量の既定は1', () => {
    useShoppingList.getState().add('牛乳');
    const items = useShoppingList.getState().items;
    expect(items).toHaveLength(1);
    expect(items[0]?.name).toBe('牛乳');
    expect(items[0]?.quantity).toBe(1);
    expect(items[0]?.checked).toBe(false);
  });

  it('数量を指定して追加できる', () => {
    useShoppingList.getState().add('卵', 2);
    expect(useShoppingList.getState().items[0]?.quantity).toBe(2);
  });

  it('空文字は追加しない', () => {
    useShoppingList.getState().add('   ');
    expect(useShoppingList.getState().items).toHaveLength(0);
  });

  it('toggle してもリストの位置は変わらない(完了リストに移らない)', () => {
    useShoppingList.getState().add('牛乳');
    useShoppingList.getState().add('卵');
    const id = useShoppingList.getState().items[0]!.id;

    useShoppingList.getState().toggle(id);

    const items = useShoppingList.getState().items;
    expect(items.map((i) => i.name)).toEqual(['牛乳', '卵']);
    expect(items[0]?.checked).toBe(true);

    useShoppingList.getState().toggle(id);
    expect(useShoppingList.getState().items[0]?.checked).toBe(false);
  });

  it('setQuantity で数量を変えられ、1未満にはならない', () => {
    useShoppingList.getState().add('牛乳');
    const id = useShoppingList.getState().items[0]!.id;

    useShoppingList.getState().setQuantity(id, 5);
    expect(useShoppingList.getState().items[0]?.quantity).toBe(5);

    useShoppingList.getState().setQuantity(id, 0);
    expect(useShoppingList.getState().items[0]?.quantity).toBe(1);
  });

  it('remove で削除される', () => {
    useShoppingList.getState().add('牛乳');
    const id = useShoppingList.getState().items[0]!.id;
    useShoppingList.getState().remove(id);
    expect(useShoppingList.getState().items).toHaveLength(0);
  });

  it('clearChecked はチェック済みだけ消し、order を詰め直す', () => {
    useShoppingList.getState().add('牛乳');
    useShoppingList.getState().add('卵');
    useShoppingList.getState().add('パン');
    const [milk, , bread] = useShoppingList.getState().items;
    useShoppingList.getState().toggle(milk!.id);

    useShoppingList.getState().clearChecked();

    const items = useShoppingList.getState().items;
    expect(items.map((i) => i.name)).toEqual(['卵', 'パン']);
    expect(items.map((i) => i.order)).toEqual([0, 1]);
    expect(items.find((i) => i.id === bread!.id)?.name).toBe('パン');
  });

  it('reorder で並び順を変えられる', () => {
    useShoppingList.getState().add('牛乳');
    useShoppingList.getState().add('卵');
    useShoppingList.getState().add('パン');
    const ids = useShoppingList.getState().items.map((i) => i.id);

    useShoppingList.getState().reorder([ids[2]!, ids[0]!, ids[1]!]);

    expect(useShoppingList.getState().items.map((i) => i.name)).toEqual(['パン', '牛乳', '卵']);
  });
});
