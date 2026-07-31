import { addDays, addMonths, addWeeks, addYears, differenceInCalendarDays, differenceInYears, parseISO } from 'date-fns';

/**
 * 日数計算。永続化するデータが無いので純関数のみ(ストアは持たない)。
 *
 * **`86400000` を掛けて自前で日数を数えない。** 夏時間のある地域や閏秒でズレるため、
 * date-fns の暦ベースの関数(`differenceInCalendarDays` など)を必ず経由する。
 * 日付は `YYYY-MM-DD` の文字列(date-key)で受け取り、`parseISO` でローカル時刻の
 * 0時として解釈する(`new Date('YYYY-MM-DD')` は UTC 解釈になり日本時間では前日にズレる)。
 */

export type DateUnit = 'day' | 'week' | 'month' | 'year';

const WEEKDAY_LABELS = ['日', '月', '火', '水', '木', '金', '土'];

/** from から to までの日数(暦日の差。to が過去なら負になる)。 */
export function daysBetween(fromKey: string, toKey: string): number {
  return differenceInCalendarDays(parseISO(toKey), parseISO(fromKey));
}

/**
 * base から amount 単位ぶんずらした日付。amount は負数で「前」を表す。
 * 月末を超える月/年の加減算は date-fns がその月の末日にクランプする
 * (例: 1/31 + 1ヶ月 → うるう年でなければ 2/28)。
 */
export function shiftDate(baseKey: string, amount: number, unit: DateUnit): Date {
  const base = parseISO(baseKey);
  if (unit === 'day') return addDays(base, amount);
  if (unit === 'week') return addWeeks(base, amount);
  if (unit === 'month') return addMonths(base, amount);
  return addYears(base, amount);
}

/** 誕生日を迎えた回数としての年齢。誕生日当日にちょうど1つ増える。 */
export function ageOn(birthKey: string, referenceKey: string): number {
  return differenceInYears(parseISO(referenceKey), parseISO(birthKey));
}

export function formatDateJa(d: Date): string {
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日(${WEEKDAY_LABELS[d.getDay()]})`;
}
