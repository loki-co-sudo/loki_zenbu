/**
 * サイコロ・コイン・数の範囲・くじ引きの乱数ロジック。
 *
 * **ここだけ `Math.random()` を使ってよい**(CLAUDE.md 守ることリスト 8)。
 * ハイスコア系ゲーム(`game-2048`/`game-tap`/`game-reflex`)はシード付き乱数が必須だが、
 * ここは「その場にいる人と本当にランダムに決める」ための道具なので、
 * 再現性があるとむしろ困る。
 */

/** count 個のサイコロを振り、それぞれ 1〜sides の出目を返す。 */
export function rollDice(count: number, sides: number): number[] {
  return Array.from({ length: count }, () => Math.floor(Math.random() * sides) + 1);
}

export type CoinFace = 'heads' | 'tails';

export function flipCoin(): CoinFace {
  return Math.random() < 0.5 ? 'heads' : 'tails';
}

/** min〜max(両端含む)の整数をランダムに1つ返す。min>max でも入れ替えて扱う。 */
export function randomInRange(min: number, max: number): number {
  const lo = Math.min(min, max);
  const hi = Math.max(min, max);
  return lo + Math.floor(Math.random() * (hi - lo + 1));
}

/** choices からランダムに1つ選ぶ。0件なら落とさず null を返す。 */
export function drawLottery(choices: string[]): string | null {
  if (choices.length === 0) return null;
  const index = Math.floor(Math.random() * choices.length);
  return choices[index] ?? null;
}

/**
 * T-707「スレイプニル」: サイコロ(1個振り)で同じ目が連続何回出ているかの追跡。
 * `dice` モード以外(複数個・コイン等)に切り替えたら呼ばずにリセットすること。
 */
export type DiceStreak = { value: number | null; count: number };

export const INITIAL_DICE_STREAK: DiceStreak = { value: null, count: 0 };

/** 8連続で同じ目が出たとみなす閾値。 */
export const SLEIPNIR_STREAK_THRESHOLD = 8;

export function updateDiceStreak(streak: DiceStreak, newValue: number): DiceStreak {
  return streak.value === newValue ? { value: newValue, count: streak.count + 1 } : { value: newValue, count: 1 };
}

export function hasSleipnirStreak(streak: DiceStreak): boolean {
  return streak.count >= SLEIPNIR_STREAK_THRESHOLD;
}
