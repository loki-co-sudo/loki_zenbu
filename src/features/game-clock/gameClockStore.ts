import { create } from 'zustand';
import { persisted } from '@/shared/storage/persist';
import {
  applyTap,
  isFlagged,
  pauseSnapshot,
  resumeSnapshot,
  type ClockSnapshot,
  type GameClockRule,
} from './gameClockEngine';

export type GameClockState = ClockSnapshot & {
  started: boolean;
  initialMs: number;
  /** 時間切れになった側。無ければ null。 */
  timedOutIndex: 0 | 1 | null;

  setup: (input: { initialMs: number; rule: GameClockRule }) => void;
  tap: (index: 0 | 1) => void;
  pause: () => void;
  resume: () => void;
  /** 時間切れを検知したときに画面側から呼ぶ(タイマー/ポモドーロと同じ「終了検知は呼び出し側」の形)。 */
  markFlagged: () => void;
  reset: () => void;
};

const DEFAULT_INITIAL_MS = 5 * 60_000;
const DEFAULT_RULE: GameClockRule = { kind: 'simple' };

export const useGameClock = create<GameClockState>()(
  persisted<GameClockState>(
    (set, get) => ({
      started: false,
      rule: DEFAULT_RULE,
      initialMs: DEFAULT_INITIAL_MS,
      remainingMs: [DEFAULT_INITIAL_MS, DEFAULT_INITIAL_MS],
      activeIndex: 0,
      running: false,
      endAt: null,
      timedOutIndex: null,

      setup: ({ initialMs, rule }) => {
        if (initialMs <= 0) return;
        set({
          started: true,
          rule,
          initialMs,
          remainingMs: [initialMs, initialMs],
          activeIndex: 0,
          running: false,
          endAt: null,
          timedOutIndex: null,
        });
      },

      tap: (index) => {
        const s = get();
        if (s.timedOutIndex !== null) return;
        set(applyTap(s, index));
      },

      pause: () => set(pauseSnapshot(get())),
      resume: () => {
        const s = get();
        if (s.timedOutIndex !== null) return;
        set(resumeSnapshot(s));
      },

      markFlagged: () => {
        const s = get();
        if (!isFlagged(s)) return;
        const remaining: [number, number] = [s.remainingMs[0], s.remainingMs[1]];
        remaining[s.activeIndex] = 0;
        set({ remainingMs: remaining, running: false, endAt: null, timedOutIndex: s.activeIndex });
      },

      reset: () => {
        const s = get();
        set({
          started: false,
          remainingMs: [s.initialMs, s.initialMs],
          activeIndex: 0,
          running: false,
          endAt: null,
          timedOutIndex: null,
        });
      },
    }),
    {
      featureId: 'game-clock',
      version: 1,
      partialize: (s) => ({
        started: s.started,
        rule: s.rule,
        initialMs: s.initialMs,
        remainingMs: s.remainingMs,
        activeIndex: s.activeIndex,
        running: s.running,
        endAt: s.endAt,
        timedOutIndex: s.timedOutIndex,
      }),
    },
  ),
);
