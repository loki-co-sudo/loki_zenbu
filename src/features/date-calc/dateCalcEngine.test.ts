import { describe, expect, it } from 'vitest';
import { ageOn, daysBetween, formatDateJa, shiftDate } from './dateCalcEngine';

describe('daysBetween', () => {
  it('通常の日数差', () => {
    expect(daysBetween('2026-01-01', '2026-01-11')).toBe(10);
  });

  it('to が過去なら負になる', () => {
    expect(daysBetween('2026-01-11', '2026-01-01')).toBe(-10);
  });

  it('同じ日は0', () => {
    expect(daysBetween('2026-05-01', '2026-05-01')).toBe(0);
  });

  it('うるう年の2/29をまたぐ日数', () => {
    // 2024年はうるう年。2/28→3/1 は2日(2/29を挟む)。
    expect(daysBetween('2024-02-28', '2024-03-01')).toBe(2);
    // 2025年はうるう年でないので 2/28→3/1 は1日。
    expect(daysBetween('2025-02-28', '2025-03-01')).toBe(1);
  });
});

describe('shiftDate: 日数の加減算(月末をまたぐ境界)', () => {
  it('月末をまたいで日を足す', () => {
    expect(shiftDate('2026-01-31', 1, 'day')).toEqual(new Date(2026, 1, 1));
  });

  it('1週間後', () => {
    expect(shiftDate('2026-01-01', 1, 'week')).toEqual(new Date(2026, 0, 8));
  });

  it('1/31 + 1ヶ月 はうるう年でなければ2/28にクランプされる', () => {
    expect(shiftDate('2026-01-31', 1, 'month')).toEqual(new Date(2026, 1, 28));
  });

  it('1/31 + 1ヶ月 はうるう年なら2/29になる', () => {
    expect(shiftDate('2024-01-31', 1, 'month')).toEqual(new Date(2024, 1, 29));
  });

  it('うるう年の2/29 + 1年 はうるう年でなければ2/28にクランプされる', () => {
    expect(shiftDate('2024-02-29', 1, 'year')).toEqual(new Date(2025, 1, 28));
  });

  it('負の量は「前」になる', () => {
    expect(shiftDate('2026-03-01', -1, 'day')).toEqual(new Date(2026, 1, 28));
  });
});

describe('ageOn: 誕生日当日の境界', () => {
  it('誕生日の前日はまだ歳を取っていない', () => {
    expect(ageOn('2000-08-01', '2026-07-31')).toBe(25);
  });

  it('誕生日当日にちょうど1つ増える', () => {
    expect(ageOn('2000-08-01', '2026-08-01')).toBe(26);
  });

  it('うるう年生まれ(2/29)も通常通り計算できる', () => {
    expect(ageOn('2000-02-29', '2025-02-28')).toBe(24);
    expect(ageOn('2000-02-29', '2025-03-01')).toBe(25);
  });
});

describe('formatDateJa', () => {
  it('年月日と曜日を表示する', () => {
    // 2026-08-01 は土曜日
    expect(formatDateJa(new Date(2026, 7, 1))).toBe('2026年8月1日(土)');
  });
});
