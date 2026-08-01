/**
 * T-710「満月の日の悪戯」。新しい依存パッケージを追加せず(ユーザー決定、2026-08-02)、
 * 既知の新月基準日からの経過日数を朔望月(29.530588853日)で割った近似式で自前実装する。
 * 近似式のため実際の満月時刻とは1日程度ずれることがあるが、許容する。
 */
const SYNODIC_MONTH_DAYS = 29.530588853;

/** 2000-01-06 18:14 UTC の新月を基準にする(よく使われる基準日)。 */
const REFERENCE_NEW_MOON_MS = Date.UTC(2000, 0, 6, 18, 14);

/** 基準の新月からの経過日数を朔望月で割った余り(0=新月、約14.77=満月)。 */
export function moonAgeDays(date: Date): number {
  const diffDays = (date.getTime() - REFERENCE_NEW_MOON_MS) / 86_400_000;
  return ((diffDays % SYNODIC_MONTH_DAYS) + SYNODIC_MONTH_DAYS) % SYNODIC_MONTH_DAYS;
}

/** 月齢が満月(約14.8)に最も近い1日だけ true。 */
export function isFullMoon(date: Date = new Date()): boolean {
  return Math.round(moonAgeDays(date)) === 15;
}
