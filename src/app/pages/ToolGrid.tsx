import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Link } from 'react-router-dom';
import { CATEGORY_VAR, toolPath, type ToolDefinition } from '@/features/registry';
import { rollTricksterIcon, TRICKSTER_ICON_DURATION_MS } from '@/shared/secrets/tricksterIcon';
import { useShakeShuffle, shuffledColorFor } from '@/shared/secrets/shakeShuffle';
import { useSecrets } from '@/shared/secrets/secretsStore';
import { reorderByNearest, type TileRect } from '@/app/toolOrder';
import styles from './ToolGrid.module.css';

const CATEGORY_COLORS = Object.values(CATEGORY_VAR);

/** T-602: 並べ替えの長押し判定時間(ms)。`todo` の並べ替えと同じ値。 */
const LONG_PRESS_MS = 400;

type Props = {
  tools: ToolDefinition[];
  /** planned のツールを押せない灰色タイルとして出す。 */
  dimmed?: boolean;
  /**
   * 渡すと各タイルに並べ替え用のドラッグハンドルが付く(T-602)。
   * ドラッグ完了時、新しい並び順(ツールIDの配列)を渡して呼ばれる。
   */
  onReorder?: (newOrder: string[]) => void;
};

/** ホーム・お気に入り・検索結果で共通のツールタイル一覧。 */
export function ToolGrid({ tools, dimmed = false, onReorder }: Props) {
  const rectRefs = useRef(new Map<string, HTMLElement>());
  const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [dragOrder, setDragOrder] = useState<string[] | null>(null);

  const byId = new Map(tools.map((t) => [t.id, t]));
  const displayOrder = dragOrder ?? tools.map((t) => t.id);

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
      setDragOrder(tools.map((t) => t.id));
    }, LONG_PRESS_MS);
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (!dragId || !dragOrder) return;
    const rects = new Map<string, TileRect>();
    for (const [id, el] of rectRefs.current) {
      rects.set(id, el.getBoundingClientRect());
    }
    const next = reorderByNearest(dragOrder, dragId, { x: e.clientX, y: e.clientY }, rects);
    if (next.join() !== dragOrder.join()) setDragOrder(next);
  };

  const endDrag = () => {
    clearLongPress();
    if (dragId && dragOrder) onReorder?.(dragOrder);
    setDragId(null);
    setDragOrder(null);
  };

  return (
    <ul className={styles.grid} data-testid="tool-grid">
      {displayOrder.map((id) => {
        const tool = byId.get(id);
        if (!tool) return null;
        return (
          <li
            key={id}
            ref={(el) => {
              if (el) rectRefs.current.set(id, el);
              else rectRefs.current.delete(id);
            }}
          >
            <ToolTile
              tool={tool}
              dimmed={dimmed}
              dragEnabled={!!onReorder}
              dragging={dragId === id}
              onDragPointerDown={(e) => handlePointerDown(id, e)}
              onDragPointerMove={handlePointerMove}
              onDragPointerUp={endDrag}
            />
          </li>
        );
      })}
    </ul>
  );
}

type ToolTileProps = {
  tool: ToolDefinition;
  dimmed: boolean;
  dragEnabled: boolean;
  dragging: boolean;
  onDragPointerDown: (e: ReactPointerEvent<HTMLButtonElement>) => void;
  onDragPointerMove: (e: ReactPointerEvent<HTMLButtonElement>) => void;
  onDragPointerUp: () => void;
};

/**
 * タイル1枚ぶん。表示された瞬間、ごくまれに絵文字が一瞬だけ化ける(T-702「化けの皮」)。
 * 確率・有効/無効は裏メニューから調整できる(`useSecrets`)。
 */
function ToolTile({ tool, dimmed, dragEnabled, dragging, onDragPointerDown, onDragPointerMove, onDragPointerUp }: ToolTileProps) {
  const enabled = useSecrets((s) => s.isSecretEnabled('trickster-icon'));
  const chancePercent = useSecrets((s) => s.tricksterIconChancePercent);
  const discoverSecret = useSecrets((s) => s.discoverSecret);
  const [tricksterIcon, setTricksterIcon] = useState<string | null>(null);
  const shuffleActive = useShakeShuffle((s) => s.active);
  const shuffleSeed = useShakeShuffle((s) => s.seed);

  useEffect(() => {
    // タイルが表示された瞬間に1回だけ判定する(表示中に確率やON/OFF設定が
    // 変わっても、そのタイルは化けない/化けたままにする)。
    if (!enabled) return;
    const alt = rollTricksterIcon(chancePercent);
    if (!alt) return;
    setTricksterIcon(alt);
    discoverSecret('trickster-icon');
    const timer = setTimeout(() => setTricksterIcon(null), TRICKSTER_ICON_DURATION_MS);
    return () => clearTimeout(timer);
  }, []);

  const inner = (
    <>
      <span className={styles.icon} aria-hidden="true">
        {tricksterIcon ?? tool.icon}
      </span>
      <span className={styles.name}>{tool.name}</span>
      <span className={styles.desc}>{tool.description}</span>
    </>
  );

  if (dimmed) {
    return (
      <div className={`${styles.tile} ${styles.disabled}`} data-tool={tool.id} aria-disabled="true">
        {inner}
        <span className={styles.badge}>準備中</span>
      </div>
    );
  }

  const accent = shuffleActive
    ? shuffledColorFor(tool.id, shuffleSeed, CATEGORY_COLORS)
    : CATEGORY_VAR[tool.category];

  const link = (
    <Link
      to={toolPath(tool.id)}
      className={`${styles.tile} ${dragging ? styles.dragging : ''}`}
      data-tool={tool.id}
      data-shake-shuffle={shuffleActive || undefined}
      style={{ '--tile-accent': accent } as React.CSSProperties}
    >
      {inner}
    </Link>
  );

  if (!dragEnabled) return link;

  return (
    <div className={styles.tileWrapper}>
      {link}
      <button
        type="button"
        className={styles.dragHandle}
        aria-label={`${tool.name}を並べ替え(長押しでドラッグ)`}
        data-testid="tool-drag-handle"
        onPointerDown={onDragPointerDown}
        onPointerMove={onDragPointerMove}
        onPointerUp={onDragPointerUp}
        onPointerCancel={onDragPointerUp}
      >
        ⠿
      </button>
    </div>
  );
}
