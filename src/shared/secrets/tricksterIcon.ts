/**
 * 「化けの皮」(T-702)。ロキが牝馬・鮭・ハエ・老婆に化けた神話にちなみ、
 * ツールカードの絵文字がごくまれに一瞬だけ別の姿にすり替わる。
 */
export const TRICKSTER_ICON_CANDIDATES = ['🐴', '🐟', '🪰', '👵'] as const;

/** すり替わって見えている時間(ms)。 */
export const TRICKSTER_ICON_DURATION_MS = 400;

/**
 * 低確率で化けた絵文字を返す。化けなければ null。
 * `rand` を注入できるようにし、確率判定そのものを決定的にテストできるようにする。
 */
export function rollTricksterIcon(
  chancePercent: number,
  candidates: readonly string[] = TRICKSTER_ICON_CANDIDATES,
  rand: () => number = Math.random,
): string | null {
  if (chancePercent <= 0) return null;
  if (rand() >= chancePercent / 100) return null;
  const index = Math.floor(rand() * candidates.length);
  return candidates[index] ?? candidates[0] ?? null;
}
