import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { officeAreaOf } from './officeAreas';
import { hourlyForecastUrl } from './openMeteo';
import { forecastUrl, parseForecast, useWeather } from './weatherStore';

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

/** parseForecast()が非nullを返す最小限のJMAレスポンス形。 */
function minimalForecastJson(areaName: string): unknown {
  return [
    {
      reportDatetime: '2026-08-02T11:00:00+09:00',
      timeSeries: [
        {
          timeDefines: ['2026-08-02T11:00:00+09:00'],
          areas: [{ area: { name: areaName }, weatherCodes: ['100'], weathers: ['晴れ'], winds: [''], waves: [''] }],
        },
        { timeDefines: ['2026-08-02T12:00:00+09:00'], areas: [{ pops: ['10'] }] },
      ],
    },
    {
      timeSeries: [
        {
          timeDefines: ['2026-08-03T00:00:00+09:00'],
          areas: [{ weatherCodes: ['100'], pops: ['10'], reliabilities: [''] }],
        },
        { areas: [{ tempsMin: ['20'], tempsMax: ['28'] }] },
      ],
    },
  ];
}

/** parseHourly()が非nullを返す最小限のOpen-Meteoレスポンス形。 */
function minimalHourlyJson(): unknown {
  return {
    hourly: {
      time: ['2026-08-02T12:00'],
      apparent_temperature: [25],
      precipitation_probability: [10],
      weather_code: [0],
    },
  };
}

function okResponse(body: unknown): Response {
  return { ok: true, status: 200, json: async () => body } as Response;
}

function deferredResponse(): { promise: Promise<Response>; resolve: (body: unknown) => void } {
  let resolveFn!: (body: unknown) => void;
  const promise = new Promise<Response>((resolve) => {
    resolveFn = (body: unknown) => resolve(okResponse(body));
  });
  return { promise, resolve: resolveFn };
}

describe('useWeather.refresh (地域を素早く切り替えたときのレース)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('切り替え前の地域から後で届いた古いレスポンスは、切り替え後の表示を上書きしない', async () => {
    const tokyoArea = officeAreaOf('130000')!;
    const osakaArea = officeAreaOf('270000')!;

    const tokyoJma = deferredResponse();
    const tokyoHourly = deferredResponse();
    const osakaJma = deferredResponse();
    const osakaHourly = deferredResponse();

    const responses = new Map<string, Promise<Response>>([
      [forecastUrl('130000'), tokyoJma.promise],
      [hourlyForecastUrl(tokyoArea.lat, tokyoArea.lon), tokyoHourly.promise],
      [forecastUrl('270000'), osakaJma.promise],
      [hourlyForecastUrl(osakaArea.lat, osakaArea.lon), osakaHourly.promise],
    ]);

    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) => {
        const res = responses.get(url);
        if (!res) throw new Error(`unexpected URL in test: ${url}`);
        return res;
      }),
    );

    useWeather.setState({ officeCode: '130000', forecast: null, hourly: null });
    const staleRefresh = useWeather.getState().refresh();

    // 東京のレスポンスがまだ届く前に、大阪へ切り替える(ユーザーが素早く選び直した想定)。
    useWeather.getState().setOfficeCode('270000');
    const freshRefresh = useWeather.getState().refresh();

    // 大阪(新しい選択)のレスポンスを先に届ける。
    osakaJma.resolve(minimalForecastJson('大阪府'));
    osakaHourly.resolve(minimalHourlyJson());
    await freshRefresh;
    expect(useWeather.getState().forecast?.areaName).toBe('大阪府');

    // 東京(古い選択)のレスポンスが遅れて届いても、大阪の表示を上書きしてはいけない。
    tokyoJma.resolve(minimalForecastJson('東京地方'));
    tokyoHourly.resolve(minimalHourlyJson());
    await staleRefresh;
    expect(useWeather.getState().forecast?.areaName).toBe('大阪府');
    expect(useWeather.getState().officeCode).toBe('270000');
  });
});
