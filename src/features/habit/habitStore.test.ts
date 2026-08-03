import { beforeEach, describe, expect, it } from 'vitest';
import { currentStreak, dateKeyOf, heatmapDays, useHabit } from './habitStore';

function daysAgoKey(today: Date, n: number): string {
  const d = new Date(today);
  d.setDate(d.getDate() - n);
  return dateKeyOf(d);
}

describe('currentStreak', () => {
  const today = new Date(2026, 7, 15); // 2026-08-15

  it('今日まで連続していればその日数', () => {
    const dates = [0, 1, 2, 3].map((n) => daysAgoKey(today, n));
    expect(currentStreak(dates, today)).toBe(4);
  });

  it('今日まだチェックしていなくても、昨日まで続いていれば途切れていない扱い', () => {
    const dates = [1, 2, 3].map((n) => daysAgoKey(today, n)); // 今日(0)は無い
    expect(currentStreak(dates, today)).toBe(3);
  });

  it('今日も昨日もチェックが無ければ0(途切れている)', () => {
    const dates = [2, 3, 4].map((n) => daysAgoKey(today, n)); // 一昨日以前だけ
    expect(currentStreak(dates, today)).toBe(0);
  });

  it('飛び石(歯抜け)は連続とみなさない', () => {
    const dates = [0, 2, 4].map((n) => daysAgoKey(today, n)); // 今日・一昨日・4日前
    expect(currentStreak(dates, today)).toBe(1);
  });

  it('チェックが1件も無ければ0', () => {
    expect(currentStreak([], today)).toBe(0);
  });

  it('全部連続していれば配列の長さと一致する', () => {
    const dates = Array.from({ length: 10 }, (_, i) => daysAgoKey(today, i));
    expect(currentStreak(dates, today)).toBe(10);
  });
});

describe('heatmapDays', () => {
  const today = new Date(2026, 7, 15);

  it('既定は5週間ぶん(35日)を古い順に返す', () => {
    const days = heatmapDays([], today);
    expect(days).toHaveLength(35);
    expect(days[0]?.date).toBe(daysAgoKey(today, 34));
    expect(days[34]?.date).toBe(daysAgoKey(today, 0));
  });

  it('チェック済みの日は checked: true になる', () => {
    const days = heatmapDays([daysAgoKey(today, 0), daysAgoKey(today, 3)], today);
    expect(days[34]?.checked).toBe(true);
    expect(days[31]?.checked).toBe(true);
    expect(days[33]?.checked).toBe(false);
  });
});

describe('useHabit', () => {
  beforeEach(() => {
    useHabit.setState({ habits: [] });
  });

  it('習慣を追加する', () => {
    useHabit.getState().add('筋トレ', 'time');
    const habits = useHabit.getState().habits;
    expect(habits).toHaveLength(1);
    expect(habits[0]?.name).toBe('筋トレ');
    expect(habits[0]?.color).toBe('time');
    expect(habits[0]?.checkedDates).toEqual([]);
  });

  it('空文字は追加しない', () => {
    useHabit.getState().add('   ', 'time');
    expect(useHabit.getState().habits).toHaveLength(0);
  });

  it('toggleToday で今日の日付が追加/削除される', () => {
    useHabit.getState().add('筋トレ', 'time');
    const id = useHabit.getState().habits[0]!.id;
    const todayKey = dateKeyOf(new Date());

    useHabit.getState().toggleToday(id);
    expect(useHabit.getState().habits[0]?.checkedDates).toContain(todayKey);

    useHabit.getState().toggleToday(id);
    expect(useHabit.getState().habits[0]?.checkedDates).not.toContain(todayKey);
  });

  it('remove で削除される', () => {
    useHabit.getState().add('筋トレ', 'time');
    const id = useHabit.getState().habits[0]!.id;
    useHabit.getState().remove(id);
    expect(useHabit.getState().habits).toHaveLength(0);
  });

  it('restore で削除した習慣を id・checkedDatesを保ったまま元の位置に戻せる', () => {
    useHabit.getState().add('筋トレ', 'time');
    useHabit.getState().add('読書', 'calc');
    useHabit.getState().toggleToday(useHabit.getState().habits[0]!.id);

    const removed = useHabit.getState().habits[0]!;
    useHabit.getState().remove(removed.id);
    expect(useHabit.getState().habits.map((h) => h.name)).toEqual(['読書']);

    useHabit.getState().restore(removed, 0);
    const habits = useHabit.getState().habits;
    expect(habits.map((h) => h.name)).toEqual(['筋トレ', '読書']);
    expect(habits[0]?.id).toBe(removed.id);
    expect(habits[0]?.checkedDates).toEqual(removed.checkedDates);
  });
});
