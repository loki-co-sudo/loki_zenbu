import { create } from 'zustand';
import { persisted } from '@/shared/storage/persist';

/**
 * 筋トレのセット間レスト(休憩)タイマー。
 *
 * ADR-0004 の考え方を踏襲: レスト中は `endAt`(鳴る絶対時刻)だけが真実で、
 * 停止中は退避した `remainingMs` を参照する(`timer` / `pomodoro` と同じ形)。
 * 「レスト終了は自動で次のセットへ、レスト開始は手動」(タイマー・ポモドーロと同じ)。
 */

export type WorkoutTimerState = {
  exerciseName: string;
  totalSets: number;
  restSec: number;
  /** 0 = 未開始(セットアップ中)。1始まりで今こなしているセット。 */
  currentSet: number;
  resting: boolean;
  endAt: number | null;
  remainingMs: number;
  finished: boolean;

  start: (input: { exerciseName: string; totalSets: number; restSec: number }) => void;
  beginRest: () => void;
  finishRest: () => void;
  reset: () => void;
};

// ---- 純関数（画面も IndexedDB も無しでテストできる形にしておく） ----

/** 残り時間(ms)。レスト中は `endAt` との差、停止中は退避した `remainingMs`。 */
export function remainingOf(
  state: Pick<WorkoutTimerState, 'resting' | 'endAt' | 'remainingMs'>,
  now: number = Date.now(),
): number {
  if (state.resting && state.endAt !== null) return Math.max(0, state.endAt - now);
  return Math.max(0, state.remainingMs);
}

/** レストの終了時刻を過ぎたか。 */
export function isRestDue(
  state: Pick<WorkoutTimerState, 'resting' | 'endAt'>,
  now: number = Date.now(),
): boolean {
  return state.resting && state.endAt !== null && now >= state.endAt;
}

/** レストが終わった後、次のセット番号と完了判定を返す。 */
export function nextSetAfterRest(
  currentSet: number,
  totalSets: number,
): { currentSet: number; finished: boolean } {
  const next = currentSet + 1;
  return next > totalSets ? { currentSet, finished: true } : { currentSet: next, finished: false };
}

export const useWorkoutTimer = create<WorkoutTimerState>()(
  persisted<WorkoutTimerState>(
    (set, get) => ({
      exerciseName: '',
      totalSets: 3,
      restSec: 60,
      currentSet: 0,
      resting: false,
      endAt: null,
      remainingMs: 0,
      finished: false,

      start: ({ exerciseName, totalSets, restSec }) => {
        if (totalSets <= 0 || restSec <= 0) return;
        set({
          exerciseName,
          totalSets,
          restSec,
          currentSet: 1,
          resting: false,
          endAt: null,
          remainingMs: restSec * 1000,
          finished: false,
        });
      },

      beginRest: () => {
        const s = get();
        if (s.currentSet === 0 || s.resting || s.finished) return;
        set({ resting: true, endAt: Date.now() + s.restSec * 1000 });
      },

      finishRest: () => {
        const s = get();
        if (!s.resting) return;
        const { currentSet, finished } = nextSetAfterRest(s.currentSet, s.totalSets);
        set({
          resting: false,
          endAt: null,
          remainingMs: s.restSec * 1000,
          currentSet,
          finished,
        });
      },

      reset: () =>
        set({
          currentSet: 0,
          resting: false,
          endAt: null,
          remainingMs: 0,
          finished: false,
        }),
    }),
    {
      featureId: 'workout-timer',
      version: 1,
      partialize: (s) => ({
        exerciseName: s.exerciseName,
        totalSets: s.totalSets,
        restSec: s.restSec,
        currentSet: s.currentSet,
        resting: s.resting,
        endAt: s.endAt,
        remainingMs: s.remainingMs,
        finished: s.finished,
      }),
    },
  ),
);
