import { create } from 'zustand';
import { persisted } from '@/shared/storage/persist';
import type { ToolDefinition } from '@/features/registry';

type ToolOrderState = {
  /** 並べ替えたツールIDの並び順。まだ触っていないIDは含まれない(registryの既定順を使う)。 */
  order: string[];
  reorder: (newOrder: string[]) => void;
};

/**
 * ホーム画面のツール並べ替え(T-602)。カテゴリごとのグリッド内での並び順だけを
 * 上書きする(カテゴリ分けそのものは変えない)。
 */
export const useToolOrder = create<ToolOrderState>()(
  persisted<ToolOrderState>(
    (set) => ({
      order: [],
      reorder: (newOrder) => set({ order: newOrder }),
    }),
    {
      featureId: 'tool-order',
      version: 1,
      partialize: (s) => ({ order: s.order }),
    },
  ),
);

/**
 * `order` に含まれるIDはその並び順を優先し、含まれないツールは元の並びのまま
 * (安定ソートにより)その後ろに残る。`order` が空(未カスタマイズ)なら
 * 何も変えない。
 */
export function applyCustomOrder<T extends Pick<ToolDefinition, 'id'>>(
  tools: readonly T[],
  order: readonly string[],
): T[] {
  const indexOf = new Map(order.map((id, i) => [id, i]));
  return [...tools].sort((a, b) => {
    const ai = indexOf.get(a.id) ?? Number.MAX_SAFE_INTEGER;
    const bi = indexOf.get(b.id) ?? Number.MAX_SAFE_INTEGER;
    return ai - bi;
  });
}

export type TileRect = { left: number; top: number; width: number; height: number };

/**
 * グリッド内のドラッグ並べ替え。ポインター座標に一番近い(中心点の距離が最小の)
 * タイルの位置へ、ドラッグ中のIDを差し込む。`todo` の1次元リストと違い、
 * グリッドは複数列あるので「上下の中間点」ではなく「一番近いタイルの中心」で判定する。
 */
export function reorderByNearest(
  order: readonly string[],
  draggedId: string,
  pointer: { x: number; y: number },
  rects: ReadonlyMap<string, TileRect>,
): string[] {
  let nearestId: string | null = null;
  let nearestDistSq = Infinity;
  for (const id of order) {
    if (id === draggedId) continue;
    const rect = rects.get(id);
    if (!rect) continue;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const distSq = (pointer.x - cx) ** 2 + (pointer.y - cy) ** 2;
    if (distSq < nearestDistSq) {
      nearestDistSq = distSq;
      nearestId = id;
    }
  }
  if (!nearestId) return [...order];

  const targetIdx = order.indexOf(nearestId);
  const next = order.filter((id) => id !== draggedId);
  next.splice(targetIdx, 0, draggedId);
  return next;
}
