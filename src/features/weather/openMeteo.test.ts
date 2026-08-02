import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { currentHourIso, hourlyForecastUrl, parseHourly, sliceHourlyFromNow, type HourlyEntry } from './openMeteo';

const here = dirname(fileURLToPath(import.meta.url));
const fixture: unknown = JSON.parse(
  readFileSync(join(here, '..', '..', '..', 'e2e', 'fixtures', 'open-meteo-tokyo.json'), 'utf-8'),
);

describe('hourlyForecastUrl', () => {
  it('緯度経度とtimezoneをクエリに含める', () => {
    const url = hourlyForecastUrl(35.69, 139.75);
    expect(url).toContain('latitude=35.69');
    expect(url).toContain('longitude=139.75');
    expect(url).toContain('timezone=Asia%2FTokyo');
    expect(url).toContain('apparent_temperature');
    expect(url).toContain('weather_code');
  });
});

describe('parseHourly (実際のOpen-Meteoレスポンスのfixtureで検証)', () => {
  it('体感温度・降水確率・天気コードを時刻ごとに取り出す', () => {
    const hourly = parseHourly(fixture);
    expect(hourly).not.toBeNull();
    expect(hourly!.length).toBeGreaterThan(24);
    expect(hourly![0]!.time).toBe('2026-08-02T00:00');
    expect(typeof hourly![0]!.feelsLike).toBe('number');
    expect(typeof hourly![0]!.pop).toBe('number');
    expect(hourly![0]!.weatherCode).toMatch(/^\d+$/);
  });

  it('hourlyが無ければ null', () => {
    expect(parseHourly({ not: 'expected' })).toBeNull();
  });

  it('timeが空配列でも例外を投げず null', () => {
    expect(parseHourly({ hourly: { time: [] } })).toBeNull();
  });

  it('配列でなければ null', () => {
    expect(parseHourly(null)).toBeNull();
    expect(parseHourly('string')).toBeNull();
  });
});

describe('currentHourIso', () => {
  it('分・秒を切り捨てた「YYYY-MM-DDTHH:00」を返す', () => {
    // 2026-08-02T15:34 UTC = 2026-08-03T00:34 Asia/Tokyo(+9)。
    const iso = currentHourIso('Asia/Tokyo', new Date('2026-08-02T15:34:00Z'));
    expect(iso).toBe('2026-08-03T00:00');
  });
});

describe('sliceHourlyFromNow', () => {
  const hourly: HourlyEntry[] = [
    { time: '2026-08-02T09:00', feelsLike: 20, pop: 10, weatherCode: '1' },
    { time: '2026-08-02T10:00', feelsLike: 21, pop: 10, weatherCode: '1' },
    { time: '2026-08-02T11:00', feelsLike: 22, pop: 20, weatherCode: '2' },
  ];

  it('指定時刻以降だけを返す', () => {
    expect(sliceHourlyFromNow(hourly, '2026-08-02T10:00')).toEqual(hourly.slice(1));
  });

  it('全件が過去(fixtureが古い等)なら、空にはせず全件を返す', () => {
    expect(sliceHourlyFromNow(hourly, '2099-01-01T00:00')).toEqual(hourly);
  });
});
