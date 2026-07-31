import { beforeEach, describe, expect, it } from 'vitest';
import {
  daysUntil,
  formatDaysUntil,
  nextOccurrence,
  sortCountdowns,
  useCountdowns,
  type CountdownItem,
} from './countdownStore';

const item = (over: Partial<CountdownItem> = {}): CountdownItem => ({
  id: 'x',
  title: 'テスト',
  date: '2026-08-15',
  emoji: '🎉',
  repeatYearly: false,
  ...over,
});

describe('nextOccurrence / daysUntil (1回だけ)', () => {
  it('当日の境界: 今日と同じ日は0日', () => {
    const today = new Date(2026, 7, 15);
    expect(daysUntil(item({ date: '2026-08-15' }), today)).toBe(0);
  });

  it('前日/翌日の境界', () => {
    const today = new Date(2026, 7, 15);
    expect(daysUntil(item({ date: '2026-08-14' }), today)).toBe(-1);
    expect(daysUntil(item({ date: '2026-08-16' }), today)).toBe(1);
  });

  it('過ぎていても翌年へは繰り越さない(1回だけなので負のまま)', () => {
    const today = new Date(2026, 8, 1);
    expect(daysUntil(item({ date: '2026-08-15' }), today)).toBe(-17);
  });
});

describe('nextOccurrence / daysUntil (毎年くり返し)', () => {
  it('今年の月日がまだなら今年', () => {
    const today = new Date(2026, 0, 1);
    expect(nextOccurrence(item({ date: '2020-08-15', repeatYearly: true }), today)).toEqual(
      new Date(2026, 7, 15),
    );
  });

  it('今年の月日を過ぎていたら来年へ繰り越す', () => {
    const today = new Date(2026, 8, 1);
    expect(nextOccurrence(item({ date: '2020-08-15', repeatYearly: true }), today)).toEqual(
      new Date(2027, 7, 15),
    );
    expect(daysUntil(item({ date: '2020-08-15', repeatYearly: true }), today)).toBeGreaterThan(0);
  });

  it('毎年くり返しは残り日数が負にならない(必ず繰り越し済み)', () => {
    const today = new Date(2026, 7, 15); // ちょうど当日
    expect(daysUntil(item({ date: '2020-08-15', repeatYearly: true }), today)).toBe(0);
  });

  it('うるう年の2/29: 平年では3/1になる(JSのDate仕様どおり、特別扱いしない)', () => {
    const today = new Date(2027, 0, 1); // 2027年は平年
    const result = nextOccurrence(item({ date: '2024-02-29', repeatYearly: true }), today);
    expect(result).toEqual(new Date(2027, 2, 1)); // 3月1日
  });

  it('うるう年の2/29: うるう年ならそのまま2/29', () => {
    const today = new Date(2028, 0, 1); // 2028年はうるう年
    const result = nextOccurrence(item({ date: '2024-02-29', repeatYearly: true }), today);
    expect(result).toEqual(new Date(2028, 1, 29));
  });
});

describe('formatDaysUntil', () => {
  it('0は「今日！」、正は「あとN日」、負は「N日前」', () => {
    expect(formatDaysUntil(0)).toBe('今日！');
    expect(formatDaysUntil(5)).toBe('あと5日');
    expect(formatDaysUntil(-3)).toBe('3日前');
  });
});

describe('sortCountdowns', () => {
  it('近い順に並び、過ぎた1回きりのものは下に送られる', () => {
    const today = new Date(2026, 7, 15);
    const soon = item({ id: 'soon', date: '2026-08-20' }); // あと5日
    const today0 = item({ id: 'today', date: '2026-08-15' }); // 今日
    const pastRecent = item({ id: 'pastRecent', date: '2026-08-10' }); // 5日前
    const pastOld = item({ id: 'pastOld', date: '2026-01-01' }); // だいぶ前

    const sorted = sortCountdowns([pastOld, soon, pastRecent, today0], today).map((i) => i.id);
    expect(sorted).toEqual(['today', 'soon', 'pastRecent', 'pastOld']);
  });

  it('毎年くり返しは過去扱いされない(常に上に来る)', () => {
    const today = new Date(2026, 7, 15);
    const yearlyPastMonthDay = item({ id: 'yearly', date: '2020-01-01', repeatYearly: true }); // 来年1/1まで
    const oneShotPast = item({ id: 'oneshot', date: '2026-01-01' }); // 過ぎている

    const sorted = sortCountdowns([oneShotPast, yearlyPastMonthDay], today).map((i) => i.id);
    expect(sorted).toEqual(['yearly', 'oneshot']);
  });
});

describe('useCountdowns', () => {
  beforeEach(() => {
    useCountdowns.setState({ items: [] });
  });

  it('追加すると既定の絵文字・タイトルで登録される', () => {
    useCountdowns.getState().add({ title: '  ', date: '2026-12-25', emoji: '  ', repeatYearly: false });
    const [i] = useCountdowns.getState().items;
    expect(i?.title).toBe('記念日');
    expect(i?.emoji).toBe('🎉');
  });

  it('日付が空なら追加しない', () => {
    useCountdowns.getState().add({ title: 'テスト', date: '', emoji: '🎂', repeatYearly: false });
    expect(useCountdowns.getState().items).toHaveLength(0);
  });

  it('編集できる', () => {
    useCountdowns.getState().add({ title: '元', date: '2026-12-25', emoji: '🎂', repeatYearly: false });
    const id = useCountdowns.getState().items[0]!.id;
    useCountdowns.getState().update(id, { title: '新', date: '2026-12-31', emoji: '🎉', repeatYearly: true });

    const i = useCountdowns.getState().items[0]!;
    expect(i.title).toBe('新');
    expect(i.date).toBe('2026-12-31');
    expect(i.repeatYearly).toBe(true);
  });

  it('削除できる', () => {
    useCountdowns.getState().add({ title: 'a', date: '2026-01-01', emoji: '🎂', repeatYearly: false });
    useCountdowns.getState().add({ title: 'b', date: '2026-02-02', emoji: '🎉', repeatYearly: false });
    const id = useCountdowns.getState().items[0]!.id;
    useCountdowns.getState().remove(id);
    expect(useCountdowns.getState().items).toHaveLength(1);
    expect(useCountdowns.getState().items[0]?.title).toBe('b');
  });
});
