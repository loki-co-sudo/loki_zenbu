import { create } from 'zustand';
import { persisted } from '@/shared/storage/persist';

/**
 * ポモドーロ（25分作業 / 5分休憩のサイクル）。
 *
 * ADR-0004 の考え方を踏襲: 動作中は `endAt`（鳴る絶対時刻）だけが真実で、
 * 一時停止は `endAt: null` + 退避した `remainingMs` で表す(タイマーと同じ形)。
 *
 * **開始は手動、フェーズ終了は自動で次へ進む。** フェーズの時間が来たら
 * `advance()` が次のフェーズ(作業→休憩→作業…)に切り替えるが、次のフェーズの
 * カウントダウンはユーザーが「開始」を押すまで動かない。
 */

export type Phase = 'focus' | 'shortBreak' | 'longBreak';

export type PomodoroSettings = {
  focusMin: number;
  shortBreakMin: number;
  longBreakMin: number;
  /** これだけ作業セットをこなしたら長休憩にする。 */
  setsUntilLongBreak: number;
};

export const DEFAULT_SETTINGS: PomodoroSettings = {
  focusMin: 25,
  shortBreakMin: 5,
  longBreakMin: 15,
  setsUntilLongBreak: 4,
};

export const PHASE_LABEL: Record<Phase, string> = {
  focus: '作業',
  shortBreak: '小休憩',
  longBreak: '長休憩',
};

export type PomodoroState = {
  phase: Phase;
  /** 動作中の終了予定時刻。一時停止/未開始は null。 */
  endAt: number | null;
  /** 停止中に参照する残り時間。動作中は参照しない。 */
  remainingMs: number;
  /** 長休憩までに完了した作業セット数(長休憩後に0へ戻る)。 */
  completedSets: number;
  completedToday: number;
  /** `completedToday` が対象にしている日付(YYYY-MM-DD, ローカル)。 */
  lastDate: string;
  settings: PomodoroSettings;
  start: () => void;
  pause: () => void;
  /** フェーズの時間が来たときに呼ぶ。動作中でなければ何もしない(二重呼び出しに安全)。 */
  advance: (now?: number) => void;
  updateSettings: (patch: Partial<PomodoroSettings>) => void;
};

// ---- 純関数（画面も IndexedDB も無しでテストできる形にしておく） ----

function todayKey(now: number): string {
  const d = new Date(now);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function phaseDurationMs(phase: Phase, settings: PomodoroSettings): number {
  switch (phase) {
    case 'focus':
      return settings.focusMin * 60_000;
    case 'shortBreak':
      return settings.shortBreakMin * 60_000;
    case 'longBreak':
      return settings.longBreakMin * 60_000;
  }
}

/**
 * 現在のフェーズが終わった後、次のフェーズと完了セット数はどうなるか。
 * - 作業が終わる → セット数を+1。それが長休憩の基準に達していれば長休憩、
 *   まだなら小休憩。
 * - 長休憩が終わる → 作業に戻り、セット数は0にリセット(次のサイクルへ)。
 * - 小休憩が終わる → 作業に戻る。セット数はそのまま(長休憩まで積み上げ中)。
 */
export function nextPhase(
  current: Phase,
  completedSets: number,
  setsUntilLongBreak: number,
): { phase: Phase; completedSets: number } {
  if (current === 'focus') {
    const sets = completedSets + 1;
    return sets >= setsUntilLongBreak
      ? { phase: 'longBreak', completedSets: sets }
      : { phase: 'shortBreak', completedSets: sets };
  }
  if (current === 'longBreak') return { phase: 'focus', completedSets: 0 };
  return { phase: 'focus', completedSets };
}

export function isRunning(state: Pick<PomodoroState, 'endAt'>): boolean {
  return state.endAt !== null;
}

export function isFinished(state: Pick<PomodoroState, 'endAt'>, now: number = Date.now()): boolean {
  return state.endAt !== null && now >= state.endAt;
}

/**
 * 残り時間(ms)。動作中は `endAt` との差、停止中は退避した `remainingMs`。
 * ただし停止中の値がそのフェーズの満タンを超えていたら切り詰める
 * (設定変更やスキーマ復元のズレで実際の時間より多く表示しない防御)。
 */
export function remainingOf(
  state: Pick<PomodoroState, 'phase' | 'endAt' | 'remainingMs'>,
  settings: PomodoroSettings,
  now: number = Date.now(),
): number {
  if (state.endAt !== null) return Math.max(0, state.endAt - now);
  return Math.max(0, Math.min(state.remainingMs, phaseDurationMs(state.phase, settings)));
}

/** 今日の完了セット数(表示専用)。日付が変わっていれば書き込みを待たず0として扱う。 */
export function completedTodayCount(
  state: Pick<PomodoroState, 'completedToday' | 'lastDate'>,
  now: number = Date.now(),
): number {
  return state.lastDate === todayKey(now) ? state.completedToday : 0;
}

export const usePomodoro = create<PomodoroState>()(
  persisted<PomodoroState>(
    (set, get) => ({
      phase: 'focus',
      endAt: null,
      remainingMs: phaseDurationMs('focus', DEFAULT_SETTINGS),
      completedSets: 0,
      completedToday: 0,
      lastDate: '',
      settings: DEFAULT_SETTINGS,

      start: () => {
        const s = get();
        if (s.endAt !== null) return;
        set({ endAt: Date.now() + remainingOf(s, s.settings) });
      },

      pause: () => {
        const s = get();
        if (s.endAt === null) return;
        set({ endAt: null, remainingMs: remainingOf(s, s.settings) });
      },

      advance: (now = Date.now()) => {
        const s = get();
        // 動作中でなければ何もしない。呼び出し側が同じ完了を2回検知しても
        // (React の副作用が重複実行されても)ここで吸収して2重加算にしない。
        if (s.endAt === null) return;

        const { phase: next, completedSets } = nextPhase(
          s.phase,
          s.completedSets,
          s.settings.setsUntilLongBreak,
        );

        const today = todayKey(now);
        const baseToday = s.lastDate === today ? s.completedToday : 0;
        const completedToday = s.phase === 'focus' ? baseToday + 1 : baseToday;

        set({
          phase: next,
          completedSets,
          completedToday,
          lastDate: today,
          endAt: null,
          remainingMs: phaseDurationMs(next, s.settings),
        });
      },

      updateSettings: (patch) => {
        const s = get();
        const settings = { ...s.settings, ...patch };
        set({
          settings,
          // 動作中はそのまま(残り時間を勝手に変えない)。止まっているときだけ、
          // 今のフェーズの残りを新しい設定に合わせ直す。
          ...(s.endAt === null ? { remainingMs: phaseDurationMs(s.phase, settings) } : {}),
        });
      },
    }),
    {
      featureId: 'pomodoro',
      version: 1,
      partialize: (s) => ({
        phase: s.phase,
        endAt: s.endAt,
        remainingMs: s.remainingMs,
        completedSets: s.completedSets,
        completedToday: s.completedToday,
        lastDate: s.lastDate,
        settings: s.settings,
      }),
    },
  ),
);
