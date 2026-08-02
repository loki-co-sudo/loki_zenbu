import { create } from 'zustand';
import { persisted } from '@/shared/storage/persist';

/**
 * 筋トレの「運動→休憩」を自動で繰り返すインターバルタイマー(HIIT方式)。
 *
 * ADR-0004 の考え方を踏襲: 動作中は `endAt`(現在フェーズが終わる絶対時刻)だけが真実で、
 * 一時停止中は退避した `remainingMs` を参照する(`timer` / `pomodoro` と同じ形)。
 *
 * **開始だけ手動、以後は運動⇄休憩を完全自動で切り替える。**
 * (「開始は手動、終了は自動」だったポモドーロ/旧筋トレタイマーと違い、フェーズ間の
 * 手動操作は無い。ユーザー要望により、レストだけでなく運動時間も計測対象にした。)
 *
 * バックグラウンドで長く放置された場合、`advance` は目が覚めた時点の `now` まで
 * フェーズ境界を跳び越して計算し直す(`resolveAdvance`)。1境界だけ進めて
 * 新しいフェーズを丸々1本分与え直すと、実際には経過していない時間が
 * 復活してしまうため。
 */

export type Phase = 'exercise' | 'rest';

export type WorkoutTimerState = {
  exerciseName: string;
  totalRounds: number;
  exerciseSec: number;
  restSec: number;
  /** 0 = 未開始(セットアップ中)。1始まりで今こなしているラウンド。 */
  currentRound: number;
  phase: Phase;
  /** 動作中の現在フェーズの終了予定時刻。一時停止/未開始は null。 */
  endAt: number | null;
  /** 停止中に参照する残り時間。動作中は参照しない。 */
  remainingMs: number;
  finished: boolean;

  start: (input: {
    exerciseName: string;
    totalRounds: number;
    exerciseSec: number;
    restSec: number;
  }) => void;
  pause: () => void;
  resume: () => void;
  /** フェーズの時間が来たときに呼ぶ。動作中でなければ何もしない(二重呼び出しに安全)。 */
  advance: (now?: number) => void;
  /** 現在のフェーズを手動で1つ分だけ早送りする(次のフェーズへ即切り替え)。 */
  skip: () => void;
  reset: () => void;
};

// ---- 純関数(画面も IndexedDB も無しでテストできる形にしておく) ----

export function phaseDurationMs(phase: Phase, exerciseSec: number, restSec: number): number {
  return (phase === 'exercise' ? exerciseSec : restSec) * 1000;
}

/**
 * 現在のフェーズが終わった後、次のフェーズ・ラウンド・完了判定はどうなるか。
 * - 運動が終わる → 最終ラウンドなら休憩を挟まず完了。そうでなければ休憩へ(ラウンド番号は据え置き)。
 * - 休憩が終わる → 次のラウンドの運動へ。
 */
export function nextPhaseAfter(
  phase: Phase,
  currentRound: number,
  totalRounds: number,
): { phase: Phase; currentRound: number; finished: boolean } {
  if (phase === 'exercise') {
    if (currentRound >= totalRounds) return { phase, currentRound, finished: true };
    return { phase: 'rest', currentRound, finished: false };
  }
  return { phase: 'exercise', currentRound: currentRound + 1, finished: false };
}

/**
 * `now` までにまたいだフェーズ境界をすべて消化し、最終的なフェーズ/ラウンドを返す。
 * バックグラウンド復帰などで複数フェーズ分の時間が経っていても、1フェーズだけ
 * 進めて残り時間を丸ごと与え直す(=経っていない時間を復活させる)ことがないようにする。
 */
export function resolveAdvance(
  state: {
    phase: Phase;
    currentRound: number;
    totalRounds: number;
    exerciseSec: number;
    restSec: number;
    endAt: number;
  },
  now: number,
): { phase: Phase; currentRound: number; finished: boolean; endAt: number | null; remainingMs: number } {
  let { phase, currentRound, endAt } = state;
  const { totalRounds, exerciseSec, restSec } = state;

  while (now >= endAt) {
    const next = nextPhaseAfter(phase, currentRound, totalRounds);
    if (next.finished) return { phase, currentRound, finished: true, endAt: null, remainingMs: 0 };
    phase = next.phase;
    currentRound = next.currentRound;
    endAt += phaseDurationMs(phase, exerciseSec, restSec);
  }

  return { phase, currentRound, finished: false, endAt, remainingMs: 0 };
}

/** 残り時間(ms)。動作中は `endAt` との差、停止中は退避した `remainingMs`。 */
export function remainingOf(
  state: Pick<WorkoutTimerState, 'endAt' | 'remainingMs'>,
  now: number = Date.now(),
): number {
  if (state.endAt !== null) return Math.max(0, state.endAt - now);
  return Math.max(0, state.remainingMs);
}

/** 現在のフェーズの終了予定時刻を過ぎたか。 */
export function isPhaseDue(
  state: Pick<WorkoutTimerState, 'endAt'>,
  now: number = Date.now(),
): boolean {
  return state.endAt !== null && now >= state.endAt;
}

export function isRunning(state: Pick<WorkoutTimerState, 'endAt'>): boolean {
  return state.endAt !== null;
}

export const useWorkoutTimer = create<WorkoutTimerState>()(
  persisted<WorkoutTimerState>(
    (set, get) => ({
      exerciseName: '',
      totalRounds: 5,
      exerciseSec: 60,
      restSec: 15,
      currentRound: 0,
      phase: 'exercise',
      endAt: null,
      remainingMs: 0,
      finished: false,

      start: ({ exerciseName, totalRounds, exerciseSec, restSec }) => {
        if (totalRounds <= 0 || exerciseSec <= 0 || restSec <= 0) return;
        set({
          exerciseName,
          totalRounds,
          exerciseSec,
          restSec,
          currentRound: 1,
          phase: 'exercise',
          endAt: Date.now() + exerciseSec * 1000,
          remainingMs: 0,
          finished: false,
        });
      },

      pause: () => {
        const s = get();
        if (s.endAt === null) return;
        set({ endAt: null, remainingMs: remainingOf(s) });
      },

      resume: () => {
        const s = get();
        if (s.endAt !== null || s.currentRound === 0 || s.finished) return;
        set({ endAt: Date.now() + s.remainingMs, remainingMs: 0 });
      },

      advance: (now = Date.now()) => {
        const s = get();
        if (s.endAt === null) return;
        set(
          resolveAdvance(
            {
              phase: s.phase,
              currentRound: s.currentRound,
              totalRounds: s.totalRounds,
              exerciseSec: s.exerciseSec,
              restSec: s.restSec,
              endAt: s.endAt,
            },
            now,
          ),
        );
      },

      skip: () => {
        const s = get();
        if (s.currentRound === 0 || s.finished) return;
        const next = nextPhaseAfter(s.phase, s.currentRound, s.totalRounds);
        if (next.finished) {
          set({ finished: true, endAt: null, remainingMs: 0 });
          return;
        }
        set({
          phase: next.phase,
          currentRound: next.currentRound,
          endAt: Date.now() + phaseDurationMs(next.phase, s.exerciseSec, s.restSec),
          remainingMs: 0,
        });
      },

      reset: () =>
        set({
          currentRound: 0,
          phase: 'exercise',
          endAt: null,
          remainingMs: 0,
          finished: false,
        }),
    }),
    {
      featureId: 'workout-timer',
      version: 2,
      // v1は「レストだけ自動計測、運動は手動」の別モデル(resting/totalSets/currentSet)
      // だったため、フィールドをそのまま引き継げない。種目名だけ残し、進行中だった
      // セッションはセットアップからやり直してもらう(黙ってデータを消さず、
      // 何を引き継いだかを明示する)。
      migrate: (persistedState) => {
        const old = persistedState as { exerciseName?: unknown; restSec?: unknown } | undefined;
        return {
          exerciseName: typeof old?.exerciseName === 'string' ? old.exerciseName : '',
          totalRounds: 5,
          exerciseSec: 60,
          restSec: typeof old?.restSec === 'number' ? old.restSec : 15,
          currentRound: 0,
          phase: 'exercise' as const,
          endAt: null,
          remainingMs: 0,
          finished: false,
        };
      },
      partialize: (s) => ({
        exerciseName: s.exerciseName,
        totalRounds: s.totalRounds,
        exerciseSec: s.exerciseSec,
        restSec: s.restSec,
        currentRound: s.currentRound,
        phase: s.phase,
        endAt: s.endAt,
        remainingMs: s.remainingMs,
        finished: s.finished,
      }),
    },
  ),
);
