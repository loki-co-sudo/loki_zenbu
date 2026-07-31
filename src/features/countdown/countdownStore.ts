import { create } from 'zustand';
import { persisted } from '@/shared/storage/persist';

/**
 * 記念日カウントダウン。残り日数は**日付の差**で数える(時刻を含めない)。
 *
 * DST(夏時間)のある地域でもズレないよう、日数の差は Date.UTC で作った
 * 「その日の通し番号」同士の引き算で求める(ミリ秒の差をそのまま24時間で
 * 割ると、夏時間の切り替わる日だけ23/25時間になってズレる)。
 */

export type CountdownItem = {
  id: string;
  title: string;
  /** YYYY-MM-DD。repeatYearly なら月日だけを使う(年は無視)。 */
  date: string;
  emoji: string;
  /** true: 毎年くり返す(誕生日など)。false: 1回だけ(試験日など)。 */
  repeatYearly: boolean;
};

export type CountdownInput = {
  title: string;
  date: string;
  emoji: string;
  repeatYearly: boolean;
};

export type CountdownState = {
  items: CountdownItem[];
  add: (input: CountdownInput) => void;
  update: (id: string, input: CountdownInput) => void;
  remove: (id: string) => void;
};

// ---- 純関数 ----

function parseDateKey(dateStr: string): { y: number; m: number; d: number } {
  const [y, m, d] = dateStr.split('-').map(Number);
  return { y: y ?? 1970, m: m ?? 1, d: d ?? 1 };
}

function toUTCDayNumber(date: Date): number {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000;
}

/** ローカル日付だけの日数差(時刻は見ない)。DST の23/25時間日でもズレない。 */
function daysBetween(a: Date, b: Date): number {
  return toUTCDayNumber(a) - toUTCDayNumber(b);
}

/**
 * 次に来る日付。1回だけならその日そのまま(過去でも変えない)。
 * 毎年くり返しなら、今年の月日が過ぎていれば来年に繰り越す。
 *
 * **2/29 のくり返しで、その年がうるう年でなければ 3/1 になる。**
 * `new Date(year, 1, 29)` は JS の仕様どおり2月の日数を超えた分だけ
 * 3月へ繰り上がる。特別扱いはせず、この自然な挙動をそのまま使う
 * (「2/28 に前倒しする」という別の正解もあるが、決め打ちしない)。
 */
export function nextOccurrence(
  item: Pick<CountdownItem, 'date' | 'repeatYearly'>,
  today: Date,
): Date {
  const { y, m, d } = parseDateKey(item.date);
  if (!item.repeatYearly) {
    return new Date(y, m - 1, d);
  }

  const todayMidnight = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const thisYear = new Date(today.getFullYear(), m - 1, d);
  if (thisYear.getTime() < todayMidnight.getTime()) {
    return new Date(today.getFullYear() + 1, m - 1, d);
  }
  return thisYear;
}

/** 残り日数(負なら過ぎている。1回だけの記念日でのみ負になり得る)。 */
export function daysUntil(
  item: Pick<CountdownItem, 'date' | 'repeatYearly'>,
  today: Date = new Date(),
): number {
  return daysBetween(nextOccurrence(item, today), today);
}

export function formatDaysUntil(days: number): string {
  if (days === 0) return '今日！';
  if (days > 0) return `あと${days}日`;
  return `${Math.abs(days)}日前`;
}

/**
 * 近い順に並べる。ただし**過ぎた1回きりの記念日は消さずに下へ送る**
 * (過去のものどうしは、最近過ぎたものを先に)。
 */
export function sortCountdowns(items: CountdownItem[], today: Date = new Date()): CountdownItem[] {
  return [...items].sort((a, b) => {
    const da = daysUntil(a, today);
    const db = daysUntil(b, today);
    const aPast = da < 0;
    const bPast = db < 0;
    if (aPast !== bPast) return aPast ? 1 : -1;
    return aPast && bPast ? db - da : da - db;
  });
}

function newId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `c${Date.now()}${Math.random().toString(36).slice(2)}`;
}

function normalizeTitle(title: string): string {
  return title.trim() || '記念日';
}

function normalizeEmoji(emoji: string): string {
  return emoji.trim() || '🎉';
}

export const useCountdowns = create<CountdownState>()(
  persisted<CountdownState>(
    (set, get) => ({
      items: [],

      add: ({ title, date, emoji, repeatYearly }) => {
        if (date.trim() === '') return;
        const item: CountdownItem = {
          id: newId(),
          title: normalizeTitle(title),
          date,
          emoji: normalizeEmoji(emoji),
          repeatYearly,
        };
        set({ items: [...get().items, item] });
      },

      update: (id, { title, date, emoji, repeatYearly }) => {
        if (date.trim() === '') return;
        set({
          items: get().items.map((i) =>
            i.id === id
              ? { ...i, title: normalizeTitle(title), date, emoji: normalizeEmoji(emoji), repeatYearly }
              : i,
          ),
        });
      },

      remove: (id) => set({ items: get().items.filter((i) => i.id !== id) }),
    }),
    {
      featureId: 'countdown',
      version: 1,
      partialize: (s) => ({ items: s.items }),
    },
  ),
);
