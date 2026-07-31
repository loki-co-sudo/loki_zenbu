import { create } from 'zustand';
import { persisted } from '@/shared/storage/persist';

/**
 * カウントダウンタイマー。**複数本を同時に走らせられる**（ゆで卵とパスタ）。
 *
 * 設計の肝（ADR-0004）: 残り時間そのものを保存しない。
 * 動作中は「鳴る時刻 `endAt`（絶対時刻）」だけを持ち、残りは Date.now() との差で出す。
 * こうするとタブが裏に回っても、リロードしても、アプリを閉じて開き直してもズレない。
 *
 * 一時停止は `endAt: null` で表す。`paused` のような真偽値を別に持たない
 * （同じ事実を2箇所に持つと必ず食い違う）。
 */

export type TimerItem = {
  id: string;
  label: string;
  /** 設定された長さ。「もう一度」で使う。 */
  durationMs: number;
  /** 動作中の鳴る時刻(epoch ms)。一時停止中は null。 */
  endAt: number | null;
  /** 一時停止中の残り時間。動作中は参照しない。 */
  remainingMs: number;
};

export type TimerState = {
  timers: TimerItem[];
  add: (durationMs: number, label?: string) => void;
  pause: (id: string) => void;
  resume: (id: string) => void;
  restart: (id: string) => void;
  remove: (id: string) => void;
};

// ---- 純関数（画面も IndexedDB も無しでテストできる形にしておく） ----

/** 残り時間(ms)。負にはならない。 */
export function remainingOf(timer: TimerItem, now: number = Date.now()): number {
  if (timer.endAt === null) return Math.max(0, timer.remainingMs);
  return Math.max(0, timer.endAt - now);
}

/** 動作中か（一時停止していないか）。終了済みでも endAt があれば true。 */
export function isRunning(timer: TimerItem): boolean {
  return timer.endAt !== null;
}

/** 鳴るべき時刻を過ぎたか。 */
export function isFinished(timer: TimerItem, now: number = Date.now()): boolean {
  return timer.endAt !== null && now >= timer.endAt;
}

/** 一覧の並び順: 終了したものを先頭に、次に残り時間が短い順。 */
export function sortTimers(timers: TimerItem[], now: number = Date.now()): TimerItem[] {
  return [...timers].sort((a, b) => {
    const aDone = isFinished(a, now) ? 0 : 1;
    const bDone = isFinished(b, now) ? 0 : 1;
    if (aDone !== bDone) return aDone - bDone;
    return remainingOf(a, now) - remainingOf(b, now);
  });
}

/** 設定時間から既定のラベルを作る（「3分」など）。 */
export function defaultLabel(durationMs: number): string {
  const total = Math.round(durationMs / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor(total / 60) % 60;
  const s = total % 60;
  return [h > 0 ? `${h}時間` : '', m > 0 ? `${m}分` : '', s > 0 ? `${s}秒` : '']
    .filter(Boolean)
    .join('');
}

function newId(): string {
  // 古い WebView には crypto.randomUUID が無い。
  return globalThis.crypto?.randomUUID?.() ?? `t${Date.now()}${Math.random().toString(36).slice(2)}`;
}

export const useTimers = create<TimerState>()(
  persisted<TimerState>(
    (set, get) => ({
      timers: [],

      add: (durationMs, label) => {
        if (durationMs <= 0) return;
        const item: TimerItem = {
          id: newId(),
          label: label?.trim() || defaultLabel(durationMs),
          durationMs,
          endAt: Date.now() + durationMs,
          remainingMs: durationMs,
        };
        set({ timers: [...get().timers, item] });
      },

      pause: (id) =>
        set({
          timers: get().timers.map((t) =>
            t.id === id && t.endAt !== null
              ? { ...t, endAt: null, remainingMs: remainingOf(t) }
              : t,
          ),
        }),

      resume: (id) =>
        set({
          timers: get().timers.map((t) =>
            t.id === id && t.endAt === null && t.remainingMs > 0
              ? { ...t, endAt: Date.now() + t.remainingMs }
              : t,
          ),
        }),

      restart: (id) =>
        set({
          timers: get().timers.map((t) =>
            t.id === id
              ? { ...t, endAt: Date.now() + t.durationMs, remainingMs: t.durationMs }
              : t,
          ),
        }),

      remove: (id) => set({ timers: get().timers.filter((t) => t.id !== id) }),
    }),
    {
      featureId: 'timer',
      version: 1,
      partialize: (s) => ({ timers: s.timers }),
    },
  ),
);
