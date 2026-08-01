import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Button } from '@/shared/ui/Button';
import { EmptyState } from '@/shared/ui/EmptyState';
import { doneOf, pendingOf, useTodo } from './todoStore';
import { HydrationPending } from '@/shared/ui/HydrationPending';
import { useHydrated } from '@/shared/storage/persist';
import styles from './TodoPage.module.css';

const LONG_PRESS_MS = 400;

export default function TodoPage() {
  const { items, add, toggle, clearDone, reorderPending } = useTodo();
  const [title, setTitle] = useState('');
  const [dueDate, setDueDate] = useState('');

  const pending = pendingOf(items);
  const done = doneOf(items);

  const rowRefs = useRef(new Map<string, HTMLLIElement>());
  const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [dragOrder, setDragOrder] = useState<string[] | null>(null);

  const displayOrder = dragOrder ?? pending.map((i) => i.id);
  const byId = new Map(pending.map((i) => [i.id, i]));

  const hydrated = useHydrated(useTodo);
  if (!hydrated) return <HydrationPending />;

  const handleAdd = () => {
    if (title.trim() === '') return;
    add({ title, ...(dueDate ? { dueDate } : {}) });
    setTitle('');
    setDueDate('');
  };

  const clearLongPress = () => {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  };

  const handlePointerDown = (id: string, e: ReactPointerEvent<HTMLButtonElement>) => {
    const pointerId = e.pointerId;
    const target = e.currentTarget;
    clearLongPress();
    longPressTimer.current = setTimeout(() => {
      target.setPointerCapture(pointerId);
      setDragId(id);
      setDragOrder(pending.map((i) => i.id));
    }, LONG_PRESS_MS);
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (!dragId || !dragOrder) return;
    const y = e.clientY;
    const idx = dragOrder.indexOf(dragId);

    for (let i = 0; i < dragOrder.length; i++) {
      const otherId = dragOrder[i];
      if (!otherId || otherId === dragId) continue;
      const el = rowRefs.current.get(otherId);
      if (!el) continue;
      const rect = el.getBoundingClientRect();
      const mid = rect.top + rect.height / 2;

      if ((i < idx && y < mid) || (i > idx && y > mid)) {
        const next = dragOrder.filter((x) => x !== dragId);
        next.splice(i, 0, dragId);
        setDragOrder(next);
        return;
      }
    }
  };

  const endDrag = () => {
    clearLongPress();
    if (dragId && dragOrder) reorderPending(dragOrder);
    setDragId(null);
    setDragOrder(null);
  };

  const isEmpty = pending.length === 0 && done.length === 0;

  return (
    <div className={styles.page}>
      <div className={styles.addRow}>
        <input
          type="text"
          className={styles.titleInput}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') handleAdd();
          }}
          placeholder="やることを入力"
          aria-label="やること"
          data-testid="todo-title-input"
        />
        <input
          type="date"
          className={styles.dueInput}
          value={dueDate}
          onChange={(e) => setDueDate(e.target.value)}
          aria-label="期限(任意)"
          data-testid="todo-due-input"
        />
        <Button variant="primary" onClick={handleAdd} data-testid="todo-add">
          追加
        </Button>
      </div>

      {isEmpty ? (
        <EmptyState icon="✅" title="やることはありません" hint="上の欄から追加できます。" />
      ) : (
        <ul className={styles.list} data-testid="todo-pending-list">
          {displayOrder.map((id) => {
            const item = byId.get(id);
            if (!item) return null;
            return (
              <li
                key={id}
                ref={(el) => {
                  if (el) rowRefs.current.set(id, el);
                  else rowRefs.current.delete(id);
                }}
                className={`${styles.row} ${dragId === id ? styles.dragging : ''}`}
                data-testid="todo-row"
              >
                <button
                  type="button"
                  className={styles.checkbox}
                  onClick={() => toggle(id)}
                  aria-label={`${item.title}を完了にする`}
                  data-testid="todo-toggle"
                />
                <div className={styles.rowBody}>
                  <span className={styles.rowTitle}>{item.title}</span>
                  {item.dueDate ? (
                    <span className={styles.dueDate} data-testid="todo-due-date">
                      {item.dueDate}
                    </span>
                  ) : null}
                </div>
                <button
                  type="button"
                  className={styles.handle}
                  aria-label="並べ替え(長押しでドラッグ)"
                  data-testid="todo-drag-handle"
                  onPointerDown={(e) => handlePointerDown(id, e)}
                  onPointerMove={handlePointerMove}
                  onPointerUp={endDrag}
                  onPointerCancel={endDrag}
                >
                  ⠿
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {done.length > 0 ? (
        <details className={styles.doneSection}>
          <summary className={styles.doneSummary} data-testid="todo-done-summary">
            完了 ({done.length})
          </summary>
          <ul className={styles.list}>
            {done.map((item) => (
              <li key={item.id} className={styles.row} data-testid="todo-done-row">
                <button
                  type="button"
                  className={`${styles.checkbox} ${styles.checked}`}
                  onClick={() => toggle(item.id)}
                  aria-label={`${item.title}を未完了に戻す`}
                >
                  ✓
                </button>
                <div className={styles.rowBody}>
                  <span className={`${styles.rowTitle} ${styles.doneTitle}`}>{item.title}</span>
                </div>
              </li>
            ))}
          </ul>
          <Button variant="danger" block onClick={clearDone} data-testid="todo-clear-done">
            完了分を削除
          </Button>
        </details>
      ) : null}
    </div>
  );
}
