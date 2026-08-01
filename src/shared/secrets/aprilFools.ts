/**
 * T-709「4月1日限定演出」。日付判定は端末のローカル日付を計算するだけにし、
 * `features/calendar` の祝日判定(固定日・計算式・テーブル)と同じ「テーブルを
 * 増やさず計算で済ませる」方針に合わせる(この判定にテーブルは要らない)。
 */
export function isAprilFirst(date: Date = new Date()): boolean {
  return date.getMonth() === 3 && date.getDate() === 1;
}
