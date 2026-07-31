import { createRng, randomInt } from '@/shared/game/rng';

/**
 * タップアタック。30秒間、次々に現れる的をタップする。
 * 出現位置・時刻・種類はすべてシード付き乱数から引く(デイリーは全員同じ出現順)。
 */

export const ROUND_MS = 30_000;
const SPAWN_INTERVAL_MS = 700;
const TARGET_TTL_MS = 900;
const BAD_TARGET_CHANCE = 0.25;
const BASE_POINTS = 10;
const BAD_PENALTY = 20;
const MAX_COMBO = 10;

export type TargetType = 'good' | 'bad';

export type TargetSpec = {
  id: number;
  /** ラウンド開始からの経過時間(ms)。この時刻に出現する。 */
  spawnAtMs: number;
  /** 盤面に対する % 位置。 */
  x: number;
  y: number;
  type: TargetType;
  /** 出現してから消えるまでの時間(ms)。 */
  ttlMs: number;
};

/** ラウンドぶんの的の出現スケジュールを作る。同じシードなら同じ出現順になる。 */
export function buildSchedule(seed: number): TargetSpec[] {
  const rng = createRng(seed);
  const targets: TargetSpec[] = [];
  let id = 0;
  for (let t = 0; t < ROUND_MS; t += SPAWN_INTERVAL_MS) {
    const isBad = rng() < BAD_TARGET_CHANCE;
    targets.push({
      id: id++,
      spawnAtMs: t,
      x: randomInt(rng, 8, 92),
      y: randomInt(rng, 8, 92),
      type: isBad ? 'bad' : 'good',
      ttlMs: TARGET_TTL_MS,
    });
  }
  return targets;
}

export type HitOutcome = { scoreDelta: number; combo: number };

/**
 * 良い的に当てたときの得点。コンボ(連続で当てた回数、最大10)が乗るほど倍率が上がる。
 * `決めごと`: 倍率は `1 + コンボ数 * 0.1`(コンボ10で1.1倍→2.0倍)。
 */
export function scoreGoodHit(combo: number): HitOutcome {
  const nextCombo = Math.min(combo + 1, MAX_COMBO);
  const multiplier = 1 + nextCombo * 0.1;
  return { scoreDelta: Math.round(BASE_POINTS * multiplier), combo: nextCombo };
}

/** たたいてはいけない的に当てたときの減点。コンボは切れる。 */
export function scoreBadHit(): HitOutcome {
  return { scoreDelta: -BAD_PENALTY, combo: 0 };
}

/** 良い的を取り逃す(消えるまで放置する)とコンボが切れる。減点は無い。 */
export function missCombo(): number {
  return 0;
}
