/**
 * 日替わりのお題のシード。ローカル時刻の `YYYY-MM-DD` から決定的に作る。
 * `toISOString()`(UTC基準)は使わない。日本時間の夜〜深夜に前日/翌日にズレるため。
 */
export function dailySeed(date: Date = new Date()): number {
  const year = date.getFullYear();
  const month = date.getMonth() + 1;
  const day = date.getDate();
  return year * 10000 + month * 100 + day;
}

/** スコアの保存キーに使うローカル日付キー(`YYYY-MM-DD`)。 */
export function dailyDateKey(date: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
