import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { parseForecast, useWeather } from './weatherStore';

const here = dirname(fileURLToPath(import.meta.url));
const fixture: unknown = JSON.parse(
  readFileSync(join(here, '..', '..', '..', 'e2e', 'fixtures', 'jma-forecast-130000.json'), 'utf-8'),
);

describe('parseForecast (実際の気象庁レスポンスのfixtureで検証)', () => {
  it('短期予報(今日/明日/明後日)を取り出す', () => {
    const forecast = parseForecast(fixture, '130000');
    expect(forecast).not.toBeNull();
    expect(forecast!.officeCode).toBe('130000');
    expect(forecast!.areaName).toBe('東京地方');
    expect(forecast!.reportDatetime).toBe('2026-08-02T11:00:00+09:00');
    expect(forecast!.shortTerm).toHaveLength(3);
    expect(forecast!.shortTerm[0]!.dateKey).toBe('2026-08-02');
    expect(forecast!.shortTerm[0]!.weatherCode).toBe('114');
    expect(forecast!.shortTerm[0]!.weatherText).toContain('晴れ');
  });

  it('週間予報(7日ぶん)を天気コード・降水確率・気温で取り出す', () => {
    const forecast = parseForecast(fixture, '130000');
    expect(forecast!.weekly).toHaveLength(7);
    // 週間予報の初日は気象庁側で気温が欠測(空文字)になっているため null になる。
    expect(forecast!.weekly[0]!.tempMin).toBeNull();
    expect(forecast!.weekly[0]!.tempMax).toBeNull();
    // 2日目以降は実際の値が入っている。
    expect(forecast!.weekly[1]!.tempMin).toBe('21');
    expect(forecast!.weekly[1]!.tempMax).toBe('29');
    expect(forecast!.weekly[1]!.weatherCode).not.toBe('');
  });

  it('降水確率(6時間ごと)を取り出す', () => {
    const forecast = parseForecast(fixture, '130000');
    expect(forecast!.pops.length).toBeGreaterThan(0);
    expect(forecast!.pops[0]!.pop).toMatch(/^\d+$/);
  });

  it('配列でなければ null', () => {
    expect(parseForecast({ not: 'an array' }, '130000')).toBeNull();
  });

  it('要素数が1つしか無ければ null', () => {
    expect(parseForecast([fixture as unknown[]], '130000')).toBeNull();
  });

  it('timeSeriesが無ければ null', () => {
    expect(parseForecast([{ reportDatetime: 'x' }, {}], '130000')).toBeNull();
  });

  it('必須の配列が空でも例外を投げず null', () => {
    const broken = [
      { reportDatetime: 'x', timeSeries: [{ timeDefines: [], areas: [] }, { timeDefines: [], areas: [] }] },
      { timeSeries: [{ timeDefines: [], areas: [] }, { timeDefines: [], areas: [] }] },
    ];
    expect(parseForecast(broken, '130000')).toBeNull();
  });
});

describe('useWeather.setOfficeCode', () => {
  it('地域を変えたら、前の地域のforecast/hourlyを両方とも消す', () => {
    useWeather.setState({
      officeCode: '130000',
      forecast: parseForecast(fixture, '130000'),
      fetchedAt: 1,
      hourly: [{ time: '2026-08-02T00:00', feelsLike: 20, pop: 10, weatherCode: '1' }],
    });

    useWeather.getState().setOfficeCode('270000');

    const s = useWeather.getState();
    expect(s.officeCode).toBe('270000');
    expect(s.forecast).toBeNull();
    expect(s.fetchedAt).toBeNull();
    expect(s.hourly).toBeNull();
  });
});
