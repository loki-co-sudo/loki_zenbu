/**
 * 「一定時間内にN回連続タップ」を判定する純関数。ロゴ連打で裏メニューを開く(T-701)。
 * 時間切れで古いタップは数えない。
 */
export type RapidTapState = { timestamps: number[] };

export const INITIAL_RAPID_TAP_STATE: RapidTapState = { timestamps: [] };

export function recordRapidTap(
  state: RapidTapState,
  now: number,
  requiredTaps: number,
  windowMs: number,
): { state: RapidTapState; triggered: boolean } {
  const recent = state.timestamps.filter((t) => now - t < windowMs);
  const updated = [...recent, now];
  if (updated.length >= requiredTaps) {
    return { state: INITIAL_RAPID_TAP_STATE, triggered: true };
  }
  return { state: { timestamps: updated }, triggered: false };
}
