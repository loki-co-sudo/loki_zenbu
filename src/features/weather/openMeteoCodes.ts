/**
 * Open-Meteo の `weather_code`(WMO Weather interpretation codes)→日本語の短い表現。
 *
 * 気象庁の`weatherTelops.ts`とはコード体系が別物(WMO標準のコード表)。
 * 参照: https://open-meteo.com/en/docs (2026-08-02取得、`weather_code`のunitsは"wmo code")。
 */

const WMO_LABELS: Record<string, { label: string; emoji: string }> = {
  '0': { label: '快晴', emoji: '☀️' },
  '1': { label: 'ほぼ晴れ', emoji: '🌤️' },
  '2': { label: '薄曇り', emoji: '⛅' },
  '3': { label: '曇り', emoji: '☁️' },
  '45': { label: '霧', emoji: '🌫️' },
  '48': { label: '霧氷', emoji: '🌫️' },
  '51': { label: '霧雨(弱)', emoji: '🌦️' },
  '53': { label: '霧雨', emoji: '🌦️' },
  '55': { label: '霧雨(強)', emoji: '🌦️' },
  '56': { label: '着氷性の霧雨(弱)', emoji: '🌦️' },
  '57': { label: '着氷性の霧雨', emoji: '🌦️' },
  '61': { label: '雨(弱)', emoji: '🌧️' },
  '63': { label: '雨', emoji: '🌧️' },
  '65': { label: '雨(強)', emoji: '🌧️' },
  '66': { label: '着氷性の雨(弱)', emoji: '🌧️' },
  '67': { label: '着氷性の雨', emoji: '🌧️' },
  '71': { label: '雪(弱)', emoji: '🌨️' },
  '73': { label: '雪', emoji: '❄️' },
  '75': { label: '雪(強)', emoji: '❄️' },
  '77': { label: '霧雪', emoji: '❄️' },
  '80': { label: 'にわか雨(弱)', emoji: '🌦️' },
  '81': { label: 'にわか雨', emoji: '🌧️' },
  '82': { label: 'にわか雨(激しい)', emoji: '🌧️' },
  '85': { label: 'にわか雪(弱)', emoji: '🌨️' },
  '86': { label: 'にわか雪(強)', emoji: '❄️' },
  '95': { label: '雷雨', emoji: '⛈️' },
  '96': { label: '雷雨(ひょうを伴う)', emoji: '⛈️' },
  '99': { label: '雷雨(激しいひょうを伴う)', emoji: '⛈️' },
};

const FALLBACK = { label: '', emoji: '🌤️' };

/** 未知のコードでも例外を投げず、絵文字だけフォールバックして表示を継続する。 */
export function wmoWeatherLabel(code: string): { label: string; emoji: string } {
  return WMO_LABELS[code] ?? FALLBACK;
}
