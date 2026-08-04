import { beforeEach, describe, expect, it } from 'vitest';
import { currentStreak, dateKeyOf, monthDays, useHabit } from './habitStore';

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

describe('monthDays', () => {
  it('42マス(6週間ぶん)を返す', () => {
    expect(monthDays(2026, 8, [])).toHaveLength(42);
  });

  it('月初の曜日ぶん、先頭に date: null の空マスが入る(2026年8月1日は土曜)', () => {
    const days = monthDays(2026, 8, []);
    expect(days[0]?.date).toBeNull();
    expect(days[5]?.date).toBeNull();
    expect(days[6]?.date).toBe('2026-08-01');
  });

  it('末尾の月をまたぐマスは date: null', () => {
    const days = monthDays(2026, 8, []);
    // 2026年8月は31日ぶん、先頭6マスが空 → 6+31=37マス目までが日付、残り5マスは空。
    expect(days[36]?.date).toBe('2026-08-31');
    expect(days[37]?.date).toBeNull();
    expect(days[41]?.date).toBeNull();
  });

  it('チェック済みの日は checked: true になる', () => {
    const days = monthDays(2026, 8, ['2026-08-01', '2026-08-15']);
    expect(days.find((d) => d.date === '2026-08-01')?.checked).toBe(true);
    expect(days.find((d) => d.date === '2026-08-15')?.checked).toBe(true);
    expect(days.find((d) => d.date === '2026-08-02')?.checked).toBe(false);
  });

  it('月が違えばチェック済みでも含まれない', () => {
    const days = monthDays(2026, 8, ['2026-07-15', '2026-09-01']);
    expect(days.every((d) => d.checked === false)).toBe(true);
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
