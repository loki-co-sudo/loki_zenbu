import { create } from 'zustand';
import { persisted } from '@/shared/storage/persist';

/**
 * ストップウォッチの状態。
 *
 * 設計の肝: 経過時間そのものを保存しない。
 * 「動き出した時刻(startedAt)」と「それ以前に貯めた分(accumulatedMs)」だけを持ち、
 * 表示のたびに Date.now() から計算する。こうすると
 * タブが裏に回っても、リロードしても、アプリを閉じて開き直しても値がズレない。
 * setInterval のカウント回数で時間を数えるのは禁止。
 */

export type StopwatchState = {
  /** 走り出した時刻(epoch ms)。停止中は null。 */
  startedAt: number | null;
  /** 停止時点までに貯まった経過時間。 */
  accumulatedMs: number;
  /** ラップを取った時点の累計経過時間の配列（古い順）。 */
  laps: number[];
  start: () => void;
  pause: () => void;
  reset: () => void;
  lap: () => void;
};

/** 現在の累計経過時間(ms)を求める。表示はすべてこれを通すこと。 */
export function elapsedOf(
  state: Pick<StopwatchState, 'startedAt' | 'accumulatedMs'>,
  now: number = Date.now(),
): number {
  return state.startedAt === null
    ? state.accumulatedMs
    : state.accumulatedMs + Math.max(0, now - state.startedAt);
}

/** ラップの区間タイム（前のラップとの差）を古い順に返す。 */
export function lapSplits(laps: number[]): number[] {
  return laps.map((lap, i) => lap - (i === 0 ? 0 : (laps[i - 1] ?? 0)));
}

export const useStopwatch = create<StopwatchState>()(
  persisted<StopwatchState>(
    (set, get) => ({
      startedAt: null,
      accumulatedMs: 0,
      laps: [],

      start: () => {
        if (get().startedAt !== null) return;
        set({ startedAt: Date.now() });
      },

      pause: () => {
        const s = get();
        if (s.startedAt === null) return;
        set({ startedAt: null, accumulatedMs: elapsedOf(s) });
      },

      reset: () => set({ startedAt: null, accumulatedMs: 0, laps: [] }),

      lap: () => {
        const s = get();
        if (s.startedAt === null) return;
        set({ laps: [...s.laps, elapsedOf(s)] });
      },
    }),
    {
      featureId: 'stopwatch',
      version: 1,
      partialize: (s) => ({
        startedAt: s.startedAt,
        accumulatedMs: s.accumulatedMs,
        laps: s.laps,
      }),
    },
  ),
);
