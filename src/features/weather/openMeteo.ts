/**
 * Open-Meteo(https://open-meteo.com/)の時間ごと予報(認証キー不要・CORS許可)を取得する。
 * 気象庁の予報JSON(`weatherStore.ts`)は降水確率が6時間おきまでしか無いため、
 * 「1時間ごと」の表示だけこちらを使う(T-810、ADR-0027参照)。
 *
 * 送信するのは選択済み地域(`officeAreas.ts`)の代表地点の緯度経度のみ。
 * 端末の位置情報(Geolocation API)は使わない。
 */

/** Open-Meteoへのリクエスト(`timezone`)・`currentHourIso`の両方で使う固定値。 */
export const JAPAN_TIME_ZONE = 'Asia/Tokyo';

export type HourlyEntry = {
  /** ローカル時刻の裸ISO文字列("YYYY-MM-DDTHH:mm"、UTCオフセット無し)。 */
  time: string;
  /**
   * 体感温度(℃、`apparent_temperature`)。欠測は null。
   * 実測の気温(`temperature_2m`)ではなくこちらを使う。日本の夏は湿度で
   * 体感がかなり上がるため、実測気温だけ出すと利用者の実感と大きくずれる
   * (2026-08-02、東京で実測29.1℃/体感33.8℃の開きを実データで確認。ADR-0027追記)。
   */
  feelsLike: number | null;
  /** 降水確率(%)。欠測は null。 */
  pop: number | null;
  /** WMO天気コード(`openMeteoCodes.ts`参照)。未取得は空文字。 */
  weatherCode: string;
};

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null;
}

function strArr(v: unknown): string[] {
  return Array.isArray(v) ? v.map((x) => (typeof x === 'string' ? x : '')) : [];
}

function numOrNull(v: unknown): number | null {
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

export function hourlyForecastUrl(lat: number, lon: number): string {
  const params = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lon),
    hourly: 'apparent_temperature,precipitation_probability,weather_code',
    timezone: JAPAN_TIME_ZONE,
    forecast_days: '2',
  });
  return `https://api.open-meteo.com/v1/forecast?${params.toString()}`;
}

/**
 * Open-Meteoのレスポンスを狭い自前の型に変換する。構造が想定と違えば
 * 例外を投げず null を返す(`parseForecast`と同じ方針)。
 */
export function parseHourly(json: unknown): HourlyEntry[] | null {
  if (!isRecord(json)) return null;
  const hourly = json.hourly;
  if (!isRecord(hourly)) return null;

  const times = strArr(hourly.time);
  if (times.length === 0) return null;

  const feelsLikes = Array.isArray(hourly.apparent_temperature) ? hourly.apparent_temperature : [];
  const pops = Array.isArray(hourly.precipitation_probability) ? hourly.precipitation_probability : [];
  const codes = Array.isArray(hourly.weather_code) ? hourly.weather_code : [];

  return times.map((time, i) => ({
    time,
    feelsLike: numOrNull(feelsLikes[i]),
    pop: numOrNull(pops[i]),
    weatherCode: typeof codes[i] === 'number' ? String(codes[i]) : '',
  }));
}

/**
 * タイムゾーンの「今の時刻」を、Open-Meteoの`time`と同じ書式(裸ISO、時単位)で返す。
 * `Date`同士の比較にせず文字列のまま扱うのは、Open-Meteoの`time`にUTCオフセットが
 * 無く(`timezone=Asia/Tokyo`指定時の仕様)、`new Date(iso)`が端末側のタイムゾーンで
 * 誤って再解釈してしまうため(端末が日本国外だとズレる)。
 */
export function currentHourIso(timeZone: string, now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '00';
  return `${get('year')}-${get('month')}-${get('day')}T${get('hour')}:00`;
}

/**
 * 「今の時刻」以降ぶんだけ取り出す。全件が過去(キャッシュの日付が古い、
 * 端末の時計がおかしい等)なら、空配列にはせず全件を返す
 * (何も表示されないより、古くても表示される方がまし)。
 */
export function sliceHourlyFromNow(hourly: HourlyEntry[], nowHourIso: string): HourlyEntry[] {
  const upcoming = hourly.filter((h) => h.time >= nowHourIso);
  return upcoming.length > 0 ? upcoming : hourly;
}
