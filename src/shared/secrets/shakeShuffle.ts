import { create } from 'zustand';

/**
 * シェイク検知(T-711)でホームのツールカードが一斉に色替えする、その一時状態。
 * `persisted()` は使わない。リロード後もシャッフルされっぱなしでは意味がないため。
 */
type ShakeShuffleState = {
  /** シェイクのたびに増える。この値が変わるたびに新しいシャッフル結果を作り直す。 */
  seed: number;
  active: boolean;
};

export const useShakeShuffle = create<ShakeShuffleState>(() => ({ seed: 0, active: false }));

export const SHAKE_SHUFFLE_DURATION_MS = 3000;

let revertTimer: ReturnType<typeof setTimeout> | undefined;

/** シェイク検知時に呼ぶ。既にシャッフル中でも、タイマーを延長して再シャッフルする。 */
export function triggerShakeShuffle(durationMs = SHAKE_SHUFFLE_DURATION_MS): void {
  useShakeShuffle.setState((s) => ({ seed: s.seed + 1, active: true }));
  if (revertTimer) clearTimeout(revertTimer);
  revertTimer = setTimeout(() => useShakeShuffle.setState({ active: false }), durationMs);
}

/**
 * `toolId` × `seed` の組み合わせで決まる、疑似ランダムだが再現可能な色を1つ選ぶ。
 * 同じシャッフル中(=同じ seed)は再レンダーしても結果がぶれない。
 */
export function shuffledColorFor(toolId: string, seed: number, colors: readonly string[]): string {
  if (colors.length === 0) return '';
  let hash = seed;
  for (let i = 0; i < toolId.length; i++) {
    hash = (hash * 31 + toolId.charCodeAt(i)) >>> 0;
  }
  return colors[hash % colors.length] ?? colors[0] ?? '';
}
