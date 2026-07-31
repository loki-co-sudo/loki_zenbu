import { beforeEach, describe, expect, it } from 'vitest';
import {
  doneOf,
  pendingOf,
  reorderPendingItems,
  useTodo,
  type TodoItem,
} from './todoStore';

/** order が重複なく、隙間なく 0..n-1 になっていることを確認する。 */
function expectOrdersConsistent(items: TodoItem[]): void {
  const orders = [...items.map((i) => i.order)].sort((a, b) => a - b);
  expect(orders).toEqual(items.map((_, i) => i));
}

describe('pendingOf / doneOf', () => {
  const items: TodoItem[] = [
    { id: 'a', title: 'A', done: false, order: 2 },
    { id: 'b', title: 'B', done: true, order: 0 },
    { id: 'c', title: 'C', done: false, order: 1 },
  ];

  it('未完了だけを order 順に返す', () => {
    expect(pendingOf(items).map((i) => i.id)).toEqual(['c', 'a']);
  });

  it('完了だけを order 順に返す', () => {
    expect(doneOf(items).map((i) => i.id)).toEqual(['b']);
  });
});

describe('reorderPendingItems: 並べ替え後の order の整合', () => {
  it('指定した順に未完了の order を振り直す', () => {
    const items: TodoItem[] = [
      { id: 'a', title: 'A', done: false, order: 0 },
      { id: 'b', title: 'B', done: false, order: 1 },
      { id: 'c', title: 'C', done: false, order: 2 },
    ];
    const result = reorderPendingItems(items, ['c', 'a', 'b']);
    expect(pendingOf(result).map((i) => i.id)).toEqual(['c', 'a', 'b']);
    expectOrdersConsistent(result);
  });

  it('完了リストは既存の相対順のまま、未完了の後ろに続く', () => {
    const items: TodoItem[] = [
      { id: 'a', title: 'A', done: false, order: 0 },
      { id: 'done1', title: 'D1', done: true, order: 1 },
      { id: 'b', title: 'B', done: false, order: 2 },
      { id: 'done2', title: 'D2', done: true, order: 3 },
    ];
    const result = reorderPendingItems(items, ['b', 'a']);
    expect(doneOf(result).map((i) => i.id)).toEqual(['done1', 'done2']);
    expectOrdersConsistent(result);
  });
});

describe('useTodo', () => {
  beforeEach(() => {
    useTodo.setState({ items: [] });
  });

  it('追加すると未完了リストの末尾に order が連番で入る', () => {
    useTodo.getState().add({ title: '牛乳を買う' });
    useTodo.getState().add({ title: 'ゴミ出し' });
    const items = useTodo.getState().items;
    expect(items.map((i) => i.title)).toEqual(['牛乳を買う', 'ゴミ出し']);
    expectOrdersConsistent(items);
  });

  it('空文字は追加しない', () => {
    useTodo.getState().add({ title: '   ' });
    expect(useTodo.getState().items).toHaveLength(0);
  });

  it('期限を指定できる', () => {
    useTodo.getState().add({ title: '提出', dueDate: '2026-08-15' });
    expect(useTodo.getState().items[0]?.dueDate).toBe('2026-08-15');
  });

  it('期限を指定しなければ dueDate は無い', () => {
    useTodo.getState().add({ title: '提出' });
    expect(useTodo.getState().items[0]).not.toHaveProperty('dueDate');
  });

  it('toggle で完了/未完了を切り替える(状態遷移)', () => {
    useTodo.getState().add({ title: 'A' });
    const id = useTodo.getState().items[0]!.id;

    useTodo.getState().toggle(id);
    expect(useTodo.getState().items[0]?.done).toBe(true);

    useTodo.getState().toggle(id);
    expect(useTodo.getState().items[0]?.done).toBe(false);
  });

  it('clearDone は完了分だけ削除し、order の整合を保つ', () => {
    useTodo.getState().add({ title: 'A' });
    useTodo.getState().add({ title: 'B' });
    useTodo.getState().add({ title: 'C' });
    const [a, , c] = useTodo.getState().items;
    useTodo.getState().toggle(a!.id);
    useTodo.getState().toggle(c!.id);

    useTodo.getState().clearDone();

    const items = useTodo.getState().items;
    expect(items.map((i) => i.title)).toEqual(['B']);
    expectOrdersConsistent(items);
  });

  it('reorderPending でストアの並びが変わる', () => {
    useTodo.getState().add({ title: 'A' });
    useTodo.getState().add({ title: 'B' });
    const [a, b] = useTodo.getState().items;

    useTodo.getState().reorderPending([b!.id, a!.id]);

    expect(pendingOf(useTodo.getState().items).map((i) => i.title)).toEqual(['B', 'A']);
    expectOrdersConsistent(useTodo.getState().items);
  });
});
