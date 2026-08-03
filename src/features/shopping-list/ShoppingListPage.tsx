import { useEffect, useRef, useState } from 'react';
import { Button } from '@/shared/ui/Button';
import { EmptyState } from '@/shared/ui/EmptyState';
import { sortedByOrder, useShoppingList } from './shoppingListStore';
import { HydrationPending } from '@/shared/ui/HydrationPending';
import { useHydrated } from '@/shared/storage/persist';
import styles from './ShoppingListPage.module.css';

const LONG_PRESS_MS = 400;

export default function ShoppingListPage() {
  const { items, add, toggle, remove, setQuantity, reorder, clearChecked } = useShoppingList();
  const [name, setName] = useState('');

  const sorted = sortedByOrder(items);
  const checkedCount = items.filter((i) => i.checked).length;

  const rowRefs = useRef(new Map<string, HTMLLIElement>());
  const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [dragOrder, setDragOrder] = useState<string[] | null>(null);

  const displayOrder = dragOrder ?? sorted.map((i) => i.id);
  const byId = new Map(sorted.map((i) => [i.id, i]));

  /**
   * ドラッグ中の移動・終了は、ハンドル要素ではなく document に付ける。
   * 各行は「チェック行+数量行」の2段構成で縦に長く、並べ替えのたびに対象の
   * 行(と、その中のハンドル)がドキュメント内で大きく位置を変える。
   * ハンドル自身に `setPointerCapture` する方式だと、ブラウザによっては
   * その移動の際にキャプチャが外れ、以後 `pointermove` がハンドルの真上に
   * 来たときしか届かなくなり、複数回の並べ替えが必要な操作(先頭を末尾まで
   * 動かす、等)がしばしば止まってしまっていた(2026-08-04、E2Eで発覚)。
   * document に付ければ、要素がどこに動いても指の位置がそのまま届く。
   */
  useEffect(() => {
    if (!dragId) return;

    const handleMove = (e: PointerEvent) => {
      const y = e.clientY;
      setDragOrder((current) => {
        if (!current) return current;
        const idx = current.indexOf(dragId);
        for (let i = 0; i < current.length; i++) {
          const otherId = current[i];
          if (!otherId || otherId === dragId) continue;
          const el = rowRefs.current.get(otherId);
          if (!el) continue;
          const rect = el.getBoundingClientRect();
          const mid = rect.top + rect.height / 2;

          if ((i < idx && y < mid) || (i > idx && y > mid)) {
            const next = current.filter((x) => x !== dragId);
            next.splice(i, 0, dragId);
            return next;
          }
        }
        return current;
      });
    };

    const finishDrag = () => {
      setDragId(null);
      setDragOrder((current) => {
        if (current) reorder(current);
        return null;
      });
    };

    document.addEventListener('pointermove', handleMove);
    document.addEventListener('pointerup', finishDrag);
    document.addEventListener('pointercancel', finishDrag);
    return () => {
      document.removeEventListener('pointermove', handleMove);
      document.removeEventListener('pointerup', finishDrag);
      document.removeEventListener('pointercancel', finishDrag);
    };
  }, [dragId, reorder]);

  const hydrated = useHydrated(useShoppingList);
  if (!hydrated) return <HydrationPending />;

  const handleAdd = () => {
    if (name.trim() === '') return;
    add(name);
    setName('');
  };

  const clearLongPress = () => {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  };

  const handlePointerDown = (id: string) => {
    clearLongPress();
    longPressTimer.current = setTimeout(() => {
      setDragId(id);
      setDragOrder(sorted.map((i) => i.id));
    }, LONG_PRESS_MS);
  };

  return (
    <div className={styles.page}>
      <div className={styles.addRow}>
        <input
          type="text"
          className={styles.nameInput}
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') handleAdd();
          }}
          placeholder="買うものを入力"
          aria-label="買うもの"
          data-testid="shopping-name-input"
        />
        <Button variant="primary" onClick={handleAdd} data-testid="shopping-add">
          追加
        </Button>
      </div>

      {sorted.length === 0 ? (
        <EmptyState icon="🛒" title="買うものはまだありません" hint="上の欄から追加できます。" />
      ) : (
        <ul className={styles.list} data-testid="shopping-list">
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
                className={`${styles.row} ${dragId === id ? styles.dragging : ''} ${
                  item.checked ? styles.checkedRow : ''
                }`}
                data-testid="shopping-row"
              >
                <div className={styles.rowTop}>
                  <button
                    type="button"
                    className={`${styles.checkbox} ${item.checked ? styles.checked : ''}`}
                    onClick={() => toggle(id)}
                    aria-label={item.checked ? `${item.name}を未購入に戻す` : `${item.name}を購入済みにする`}
                    data-testid="shopping-toggle"
                  >
                    ✓
                  </button>
                  <span className={`${styles.rowName} ${item.checked ? styles.checkedName : ''}`}>
                    {item.name}
                  </span>
                  <button
                    type="button"
                    className={styles.removeButton}
                    onClick={() => remove(id)}
                    aria-label={`${item.name}を削除`}
                    data-testid="shopping-remove"
                  >
                    ✕
                  </button>
                  <button
                    type="button"
                    className={styles.handle}
                    aria-label="並べ替え(長押しでドラッグ、売り場順に)"
                    data-testid="shopping-drag-handle"
                    onPointerDown={() => handlePointerDown(id)}
                    onPointerUp={clearLongPress}
                    onPointerCancel={clearLongPress}
                  >
                    ⠿
                  </button>
                </div>
                <div className={styles.qtyRow}>
                  <button
                    type="button"
                    className={styles.qtyButton}
                    onClick={() => setQuantity(id, item.quantity - 1)}
                    aria-label={`${item.name}の数量を減らす`}
                    data-testid="shopping-qty-down"
                  >
                    −
                  </button>
                  <span className={styles.qtyValue} data-testid="shopping-qty">
                    {item.quantity}
                  </span>
                  <button
                    type="button"
                    className={styles.qtyButton}
                    onClick={() => setQuantity(id, item.quantity + 1)}
                    aria-label={`${item.name}の数量を増やす`}
                    data-testid="shopping-qty-up"
                  >
                    ＋
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {checkedCount > 0 ? (
        <Button variant="danger" block onClick={clearChecked} data-testid="shopping-clear-checked">
          購入済みを削除({checkedCount})
        </Button>
      ) : null}
    </div>
  );
}
