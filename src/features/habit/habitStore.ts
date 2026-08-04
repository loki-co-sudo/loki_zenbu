import { create } from 'zustand';
import { persisted } from '@/shared/storage/persist';
import { CATEGORY_ORDER, type ToolCategory } from '@/features/registry';

/**
 * 習慣トラッカー。日付は `YYYY-MM-DD`(ローカル日付)の配列で持つ。
 * `toISOString()` は使わない(UTC 基準なので夜間に前日扱いになりズレる)。
 */

/** 色は自由指定にせず、既存のカテゴリ色(`--cat-*`)から選ばせる。 */
export type HabitColor = ToolCategory;

export const HABIT_COLORS: HabitColor[] = CATEGORY_ORDER;

export type Habit = {
  id: string;
  name: string;
  /** `--cat-*` トークンから選ばせる。自由な色指定にしない(テーマと喧嘩するため)。 */
  color: HabitColor;
  checkedDates: string[];
};

export function dateKeyOf(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function addDays(d: Date, days: number): Date {
  const next = new Date(d);
  next.setDate(next.getDate() + days);
  return next;
}

/**
 * 連続日数。**今日または昨日を起点に遡って数える。**
 * 今日まだチェックしていなくても、昨日まで続いていれば連続は途切れていない扱いにする
 * (夜に記録する人のため)。今日も昨日もチェックが無ければ 0。
 */
export function currentStreak(checkedDates: string[], today: Date = new Date()): number {
  const checked = new Set(checkedDates);
  const todayKey = dateKeyOf(today);
  const yesterdayKey = dateKeyOf(addDays(today, -1));

  let cursor: Date;
  if (checked.has(todayKey)) {
    cursor = today;
  } else if (checked.has(yesterdayKey)) {
    cursor = addDays(today, -1);
  } else {
    return 0;
  }

  let streak = 0;
  while (checked.has(dateKeyOf(cursor))) {
    streak++;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

export type MonthDayCell = { date: string | null; checked: boolean };

/**
 * `year`年`month`月のカレンダー形式(6週=42マス、日曜始まり)でのチェック状況。
 * 月をまたぐ空マスは `date: null`。「いつチェックしたか年月日で分かるように」
 * というユーザー要望(2026-08-04)を受け、直近N日のヒートマップから
 * 月めくりのカレンダー表示に変更した際に追加した。
 */
export function monthDays(year: number, month: number, checkedDates: string[]): MonthDayCell[] {
  const checked = new Set(checkedDates);
  const firstWeekday = new Date(year, month - 1, 1).getDay();
  const daysInMonth = new Date(year, month, 0).getDate();

  const cells: MonthDayCell[] = [];
  for (let i = 0; i < firstWeekday; i++) cells.push({ date: null, checked: false });
  for (let d = 1; d <= daysInMonth; d++) {
    const key = dateKeyOf(new Date(year, month - 1, d));
    cells.push({ date: key, checked: checked.has(key) });
  }
  while (cells.length < 42) cells.push({ date: null, checked: false });
  return cells;
}

export type HabitState = {
  habits: Habit[];
  add: (name: string, color: HabitColor) => void;
  remove: (id: string) => void;
  /** 誤削除の取り消し用。`habit` をそのまま(id・checkedDates 込みで) `index` の位置に戻す。 */
  restore: (habit: Habit, index: number) => void;
  toggleToday: (id: string) => void;
};

function newId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export const useHabit = create<HabitState>()(
  persisted<HabitState>(
    (set, get) => ({
      habits: [],

      add: (name, color) => {
        const trimmed = name.trim();
        if (trimmed === '') return;
        set({
          habits: [...get().habits, { id: newId(), name: trimmed, color, checkedDates: [] }],
        });
      },

      remove: (id) => set({ habits: get().habits.filter((h) => h.id !== id) }),

      restore: (habit, index) => {
        const habits = [...get().habits];
        const at = Math.min(Math.max(index, 0), habits.length);
        habits.splice(at, 0, habit);
        set({ habits });
      },

      toggleToday: (id) => {
        const key = dateKeyOf(new Date());
        set({
          habits: get().habits.map((h) => {
            if (h.id !== id) return h;
            const has = h.checkedDates.includes(key);
            return {
              ...h,
              checkedDates: has ? h.checkedDates.filter((d) => d !== key) : [...h.checkedDates, key],
            };
          }),
        });
      },
    }),
    {
      featureId: 'habit',
      version: 1,
      partialize: (s) => ({ habits: s.habits }),
    },
  ),
);
