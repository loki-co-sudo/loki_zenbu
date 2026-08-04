import { createRng, randomInt } from '@/shared/game/rng';

/**
 * 反応速度。画面が緑に光った瞬間にタップし、5回の平均ミリ秒を競う。
 * 光る前にタップした回(フライング)は無効になり、同じラウンドをやり直す。
 */

export const ROUNDS = 5;
const MIN_WAIT_MS = 1500;
const MAX_WAIT_MS = 5000;

/**
 * フリープレイでの計測回数の選択肢。デイリー(`ROUNDS`固定、全員同じ条件で競う)
 * とは違い、フリープレイは自分のペースで試せる場なので回数を選べるようにする。
 */
export const FREE_ROUND_OPTIONS = [1, 3, 5, 10, 20] as const;
export const DEFAULT_FREE_ROUNDS: number = ROUNDS;

/**
 * 各回の待ち時間(ms)。`(seed, attemptIndex)` だけで決まる純関数。
 * フライングでやり直した回は `attemptIndex` が進むので待ち時間も変わる
 * (`game-2048` の出現マスと同じ理由: セッションをまたいだ乱数ストリーム位置の
 * 持ち回しは `persisted()` の水和のタイミングでズレて壊れる)。
 * フライングせずに進めた場合、`attemptIndex` はそのままラウンド番号(0始まり)になるので、
 * デイリーは全員同じ待ち時間の列になる。
 */
export function waitMsFor(seed: number, attemptIndex: number): number {
  const rng = createRng(seed * 1_000_000 + attemptIndex);
  return randomInt(rng, MIN_WAIT_MS, MAX_WAIT_MS);
}

export type TapJudgement = { type: 'falseStart' } | { type: 'hit'; reactionMs: number };

/** `flashAtPerf` が無ければ(まだ光っていなければ)フライング。 */
export function judgeTap(flashAtPerf: number | null, tapAtPerf: number): TapJudgement {
  if (flashAtPerf === null) return { type: 'falseStart' };
  return { type: 'hit', reactionMs: Math.round(tapAtPerf - flashAtPerf) };
}

/** 反応時間の平均(ms、四捨五入)。フライングは呼び出し側で既に除外済みの前提。 */
export function averageReactionMs(reactionTimes: number[]): number {
  const sum = reactionTimes.reduce((a, b) => a + b, 0);
  return Math.round(sum / reactionTimes.length);
}

/**
 * T-715(ユーザー提案): 自己ベスト更新時だけ添える一言。ウートガルザ・ロキ訪問譚で
 * ロキが大食い競争を挑み、炎そのものの化身「ロギ」に手も足も出ず負けた逸話にちなむ。
 */
export const LOGI_BEST_LINE = 'その速さ、大食いのロギも一目置くだろう。';
