import { describe, expect, it } from 'vitest';
import { dailyDateKey, dailySeed } from './dailySeed';

describe('dailySeed', () => {
  it('日付が変わるとシードが変わる', () => {
    const day1 = dailySeed(new Date(2026, 7, 15, 12, 0));
    const day2 = dailySeed(new Date(2026, 7, 16, 12, 0));
    expect(day1).not.toBe(day2);
  });

  it('同じ日なら時刻が違っても同じシード(23:59 と 00:01 の日跨ぎ境界)', () => {
    const late = dailySeed(new Date(2026, 7, 15, 23, 59));
    const early = dailySeed(new Date(2026, 7, 15, 0, 1));
    expect(late).toBe(early);
  });

  it('日をまたぐ23:59→翌0:01ではシードが変わる', () => {
    const beforeMidnight = dailySeed(new Date(2026, 7, 15, 23, 59));
    const afterMidnight = dailySeed(new Date(2026, 7, 16, 0, 1));
    expect(beforeMidnight).not.toBe(afterMidnight);
  });

  it('UTCではなくローカル時刻の日付を使う(日本時間の夜でも前日にズレない)', () => {
    // ローカルの 2026-08-15 23:00 は UTC だと 2026-08-15 14:00 (JST-9h) のような
    // ケースを想定。toISOString 経由の実装ならここでズレが出る。
    const local = new Date(2026, 7, 15, 23, 0);
    expect(dailySeed(local)).toBe(dailySeed(new Date(2026, 7, 15, 0, 0)));
  });
});

describe('dailyDateKey', () => {
  it('YYYY-MM-DD 形式でローカル日付を返す', () => {
    expect(dailyDateKey(new Date(2026, 7, 1))).toBe('2026-08-01');
  });

  it('月・日が1桁でも0埋めする', () => {
    expect(dailyDateKey(new Date(2026, 0, 5))).toBe('2026-01-05');
  });
});
