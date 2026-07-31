/**
 * 時間の表示整形。すべての機能でここを使い、機能ごとに書き直さないこと。
 * 入力はすべてミリ秒。負値は 0 に丸める（カウントダウンが -1 を出さないため）。
 */

const clamp = (ms: number): number => (Number.isFinite(ms) && ms > 0 ? Math.floor(ms) : 0);
const pad = (n: number, len = 2): string => String(n).padStart(len, '0');

export type DurationParts = {
  hours: number;
  minutes: number;
  seconds: number;
  /** 1/100 秒 (0-99) */
  centis: number;
  millis: number;
};

export function splitDuration(ms: number): DurationParts {
  const total = clamp(ms);
  return {
    hours: Math.floor(total / 3_600_000),
    minutes: Math.floor(total / 60_000) % 60,
    seconds: Math.floor(total / 1000) % 60,
    centis: Math.floor(total / 10) % 100,
    millis: total % 1000,
  };
}

/** ストップウォッチ表示: `mm:ss.cc` / 1時間以上で `h:mm:ss.cc` */
export function formatStopwatch(ms: number): string {
  const { hours, minutes, seconds, centis } = splitDuration(ms);
  const base = `${pad(minutes)}:${pad(seconds)}.${pad(centis)}`;
  return hours > 0 ? `${hours}:${base}` : base;
}

/** タイマー表示: `mm:ss` / 1時間以上で `h:mm:ss`。残り時間は切り上げる。 */
export function formatCountdown(ms: number): string {
  const total = Math.ceil(clamp(ms) / 1000) * 1000;
  const { hours, minutes, seconds } = splitDuration(total);
  const base = `${pad(minutes)}:${pad(seconds)}`;
  return hours > 0 ? `${hours}:${base}` : base;
}

/** `1時間23分` のような日本語の粗い表現。ラップ差分や履歴の要約向け。 */
export function formatDurationJa(ms: number): string {
  const { hours, minutes, seconds } = splitDuration(ms);
  if (hours > 0) return minutes > 0 ? `${hours}時間${minutes}分` : `${hours}時間`;
  if (minutes > 0) return seconds > 0 ? `${minutes}分${seconds}秒` : `${minutes}分`;
  return `${seconds}秒`;
}
