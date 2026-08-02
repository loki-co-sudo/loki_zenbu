import { create } from 'zustand';
import { persisted } from '@/shared/storage/persist';
import { officeAreaOf } from './officeAreas';
import { hourlyForecastUrl, parseHourly, type HourlyEntry } from './openMeteo';

/**
 * 天気予報(T-weather)。気象庁(JMA)の公開JSONと Open-Meteo の公開JSON(いずれも
 * 認証キー不要・CORS許可)を取得する、このアプリで唯一「外部ネットワークへ通信する」
 * 機能(ADR-0026, ADR-0027参照)。
 *
 * 取得したJSONは一度 `parseForecast()` / `parseHourly()` で自前の狭い型に変換してから
 * 保存する。外部データをそのまま信用しない(構造が変わっても例外を投げず null を返す)。
 */

export type ShortTermPeriod = {
  /** YYYY-MM-DD。 */
  dateKey: string;
  /** 気象庁の天気コード(`weatherTelops.ts`参照)。アイコン表示用。 */
  weatherCode: string;
  /** 気象庁の文章そのまま(例:「晴れ　後　くもり」)。 */
  weatherText: string;
  wind: string;
  wave: string;
};

export type PopEntry = {
  /** ISO日時。 */
  time: string;
  /** 降水確率(%)。空文字なら不明。 */
  pop: string;
};

export type DayWeather = {
  dateKey: string;
  weatherCode: string;
  /** 空文字は「データ無し」(週間予報の初日は気象庁側で欠測)。 */
  pop: string | null;
  reliability: string;
  tempMin: string | null;
  tempMax: string | null;
};

export type Forecast = {
  officeCode: string;
  areaName: string;
  /** ISO日時(発表時刻)。 */
  reportDatetime: string;
  shortTerm: ShortTermPeriod[];
  pops: PopEntry[];
  weekly: DayWeather[];
};

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null;
}

function str(v: unknown): string {
  return typeof v === 'string' ? v : '';
}

function strArr(v: unknown): string[] {
  return Array.isArray(v) ? v.map((x) => (typeof x === 'string' ? x : '')) : [];
}

/**
 * 気象庁の予報JSON(`GET /bosai/forecast/data/forecast/{officeCode}.json`)を
 * 狭い自前の型に変換する。構造が想定と違えば例外を投げず null を返す
 * (このAPIは「非公式」で過去に一度URLごと変わっているため、壊れ方に備える)。
 *
 * 予報エリアが複数ある官署(例: 東京都→東京地方/伊豆諸島/小笠原諸島)は、
 * 先頭(その官署の主要地域)だけを使う。
 */
export function parseForecast(json: unknown, officeCode: string): Forecast | null {
  if (!Array.isArray(json) || json.length < 2) return null;
  const [short, weekly] = json;
  if (!isRecord(short) || !isRecord(weekly)) return null;

  const reportDatetime = str(short.reportDatetime);
  const shortTS = short.timeSeries;
  if (!Array.isArray(shortTS) || shortTS.length < 2) return null;
  const [weatherBlock, popBlock] = shortTS;
  if (!isRecord(weatherBlock) || !isRecord(popBlock)) return null;

  const weatherAreas = weatherBlock.areas;
  const weatherTimeDefines = strArr(weatherBlock.timeDefines);
  if (!Array.isArray(weatherAreas) || weatherAreas.length === 0) return null;
  const area0 = weatherAreas[0];
  if (!isRecord(area0)) return null;
  const areaName = isRecord(area0.area) ? str(area0.area.name) : '';
  const shortWeatherCodes = strArr(area0.weatherCodes);
  const weathers = strArr(area0.weathers);
  const winds = strArr(area0.winds);
  const waves = strArr(area0.waves);

  const shortTerm: ShortTermPeriod[] = weatherTimeDefines.map((td, i) => ({
    dateKey: td.slice(0, 10),
    weatherCode: shortWeatherCodes[i] ?? '',
    weatherText: weathers[i] ?? '',
    wind: winds[i] ?? '',
    wave: waves[i] ?? '',
  }));
  if (shortTerm.length === 0) return null;

  const popTimeDefines = strArr(popBlock.timeDefines);
  const popAreas = popBlock.areas;
  const popArea0 = Array.isArray(popAreas) ? popAreas[0] : undefined;
  const popsRaw = isRecord(popArea0) ? strArr(popArea0.pops) : [];
  const pops: PopEntry[] = popTimeDefines.map((td, i) => ({ time: td, pop: popsRaw[i] ?? '' }));

  const weeklyTS = weekly.timeSeries;
  if (!Array.isArray(weeklyTS) || weeklyTS.length < 2) return null;
  const [weeklyWeatherBlock, weeklyTempBlock] = weeklyTS;
  if (!isRecord(weeklyWeatherBlock) || !isRecord(weeklyTempBlock)) return null;

  const weeklyDates = strArr(weeklyWeatherBlock.timeDefines);
  const weeklyWeatherAreas = weeklyWeatherBlock.areas;
  const weeklyWeatherArea0 = Array.isArray(weeklyWeatherAreas) ? weeklyWeatherAreas[0] : undefined;
  const weatherCodes = isRecord(weeklyWeatherArea0) ? strArr(weeklyWeatherArea0.weatherCodes) : [];
  const weeklyPops = isRecord(weeklyWeatherArea0) ? strArr(weeklyWeatherArea0.pops) : [];
  const reliabilities = isRecord(weeklyWeatherArea0) ? strArr(weeklyWeatherArea0.reliabilities) : [];

  const weeklyTempAreas = weeklyTempBlock.areas;
  const weeklyTempArea0 = Array.isArray(weeklyTempAreas) ? weeklyTempAreas[0] : undefined;
  const tempsMin = isRecord(weeklyTempArea0) ? strArr(weeklyTempArea0.tempsMin) : [];
  const tempsMax = isRecord(weeklyTempArea0) ? strArr(weeklyTempArea0.tempsMax) : [];

  const weeklyDays: DayWeather[] = weeklyDates.map((td, i) => ({
    dateKey: td.slice(0, 10),
    weatherCode: weatherCodes[i] ?? '',
    pop: weeklyPops[i] || null,
    reliability: reliabilities[i] ?? '',
    tempMin: tempsMin[i] || null,
    tempMax: tempsMax[i] || null,
  }));
  if (weeklyDays.length === 0) return null;

  return { officeCode, areaName, reportDatetime, shortTerm, pops, weekly: weeklyDays };
}

export function forecastUrl(officeCode: string): string {
  return `https://www.jma.go.jp/bosai/forecast/data/forecast/${officeCode}.json`;
}

export type WeatherState = {
  officeCode: string | null;
  forecast: Forecast | null;
  fetchedAt: number | null;
  /** 直近の取得に失敗したか(キャッシュは消さず、失敗した事実だけ持つ)。 */
  lastFetchFailed: boolean;
  /** Open-Meteo(時間ごとの予報、T-810)。JMAとは別の取得元なので成否も別に持つ。 */
  hourly: HourlyEntry[] | null;
  loading: boolean;
  setOfficeCode: (code: string) => void;
  refresh: () => Promise<void>;
};

export const useWeather = create<WeatherState>()(
  persisted<WeatherState>(
    (set, get) => ({
      officeCode: null,
      forecast: null,
      fetchedAt: null,
      lastFetchFailed: false,
      hourly: null,
      loading: false,

      // 取得自体は WeatherPage の useEffect(officeCode の変化を見る)に任せる。
      // ここでも refresh() を呼ぶと選択のたびに2回取得してしまうため。
      setOfficeCode: (code) => {
        set({
          officeCode: code,
          forecast: null,
          fetchedAt: null,
          lastFetchFailed: false,
          hourly: null,
        });
      },

      refresh: async () => {
        const officeCode = get().officeCode;
        if (!officeCode) return;
        set({ loading: true });

        const jmaFetch = (async () => {
          const res = await fetch(forecastUrl(officeCode));
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const json: unknown = await res.json();
          const forecast = parseForecast(json, officeCode);
          if (!forecast) throw new Error('unexpected response shape');
          return forecast;
        })();

        const area = officeAreaOf(officeCode);
        const hourlyFetch = (async () => {
          if (!area) throw new Error('unknown office code');
          const res = await fetch(hourlyForecastUrl(area.lat, area.lon));
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const json: unknown = await res.json();
          const hourly = parseHourly(json);
          if (!hourly) throw new Error('unexpected response shape');
          return hourly;
        })();

        const [jmaResult, hourlyResult] = await Promise.allSettled([jmaFetch, hourlyFetch]);

        // 待っている間に別の地域へ切り替えられていたら、この結果はもう捨てる。
        // 捨てずに反映すると、後から届いた「前の地域」の古いレスポンスが
        // 新しく選んだ地域の表示を上書きしてしまう(地域を素早く切り替えたときに
        // 再現。ユーザー報告で発覚、2026-08-02)。新しい地域向けの refresh() は
        // officeCode の変化を見ている WeatherPage の useEffect からすでに別途
        // 呼ばれているので、ここで何もしなくてよい。
        if (get().officeCode !== officeCode) {
          set({ loading: false });
          return;
        }

        if (jmaResult.status === 'fulfilled') {
          set({ forecast: jmaResult.value, fetchedAt: Date.now(), lastFetchFailed: false });
        } else {
          set({ lastFetchFailed: true });
        }

        // Open-Meteo が失敗しても JMA 側の表示は止めない。前回のキャッシュ(あれば)を
        // そのまま残す(JMA の「取得失敗時はキャッシュ表示」と同じ方針)。
        if (hourlyResult.status === 'fulfilled') {
          set({ hourly: hourlyResult.value });
        }

        set({ loading: false });
      },
    }),
    {
      featureId: 'weather',
      version: 1,
      partialize: (s) => ({
        officeCode: s.officeCode,
        forecast: s.forecast,
        fetchedAt: s.fetchedAt,
        hourly: s.hourly,
      }),
    },
  ),
);
