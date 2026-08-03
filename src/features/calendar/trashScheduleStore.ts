import { create } from 'zustand';
import { persisted } from '@/shared/storage/persist';

/**
 * ゴミ出し日管理(カレンダー機能の一部。独立したツールとしては登録しない、
 * ユーザー要望2026-08-04)。曜日ごとに区分(燃える/資源/粗大など)を登録しておき、
 * 今日・明日が何の日かを一目で分かるようにする。
 *
 * 「第n◯曜日」のような複雑なルールは対象外(要望どおり、曜日ベースの
 * シンプルな仕組みだけを作る)。祝日ロジック(`calendarStore.ts`)と同じ
 * 「計算+テーブル」だけで完結する設計。
 */

export type TrashCategory = {
  id: string;
  label: string;
  /** 0=日曜〜6=土曜。重複なく昇順。 */
  weekdays: number[];
};

export type TrashScheduleState = {
  categories: TrashCategory[];
  add: (label: string, weekdays: number[]) => void;
  remove: (id: string) => void;
};

function newId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function normalizeWeekdays(weekdays: number[]): number[] {
  return [...new Set(weekdays)].filter((d) => d >= 0 && d <= 6).sort((a, b) => a - b);
}

/** 指定した曜日(0=日曜〜6=土曜)に該当する区分。同じ曜日に複数あってもよい。 */
export function categoriesForWeekday(categories: TrashCategory[], weekday: number): TrashCategory[] {
  return categories.filter((c) => c.weekdays.includes(weekday));
}

/** `YYYY-MM-DD` の日付が何曜日かを求めて、その日の区分を返す。 */
export function categoriesForDate(categories: TrashCategory[], dateKeyStr: string): TrashCategory[] {
  const [y, m, d] = dateKeyStr.split('-').map(Number) as [number, number, number];
  const weekday = new Date(y, m - 1, d).getDay();
  return categoriesForWeekday(categories, weekday);
}

export const useTrashSchedule = create<TrashScheduleState>()(
  persisted<TrashScheduleState>(
    (set, get) => ({
      categories: [],

      add: (label, weekdays) => {
        const trimmed = label.trim();
        if (trimmed === '') return;
        set({
          categories: [
            ...get().categories,
            { id: newId(), label: trimmed, weekdays: normalizeWeekdays(weekdays) },
          ],
        });
      },

      remove: (id) => set({ categories: get().categories.filter((c) => c.id !== id) }),
    }),
    {
      featureId: 'calendar-trash',
      version: 1,
      partialize: (s) => ({ categories: s.categories }),
    },
  ),
);
