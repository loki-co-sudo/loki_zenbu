/**
 * シード付き乱数。`mulberry32`。
 *
 * ハイスコア系ゲーム(`game-2048` / `game-tap` / `game-reflex`)は必ずこれを使い、
 * `Math.random()` を使わないこと(CLAUDE.md 守ることリスト 8)。
 * 使うと再現性が壊れ、「同じ日に遊んだ人は全員同じ盤面・同じ出現順」という
 * デイリーの前提が成立しなくなる。
 *
 * 対象外: `dice` と `chinchiro`。こちらは再現性があるとむしろ困る
 * (その場の対戦なので、毎回本当にランダムであるべき)。
 */

/**
 * シードを 32bit にアバランチハッシュしてから使う。
 * `dailySeed()` が返す隣接した日付のシード(例: 20260815 と 20260816)を
 * そのまま mulberry32 に渡すと、初期状態が近いせいで最初の出力も近くなりやすい。
 * 一度ハッシュを挟むことでその相関を崩す。
 */
function hashSeed(seed: number): number {
  let h = seed >>> 0;
  h = Math.imul(h ^ (h >>> 16), 2654435761);
  h = Math.imul(h ^ (h >>> 13), 2246822519);
  h ^= h >>> 16;
  return h >>> 0;
}

/** [0, 1) の浮動小数を返す関数を作る。同じ seed からは常に同じ数列が出る。 */
export function createRng(seed: number): () => number {
  let a = hashSeed(seed);
  return function rng(): number {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** min〜max(両端含む)の整数を1つ引く。 */
export function randomInt(rng: () => number, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1));
}

/** 配列から要素を1つ引く。 */
export function randomChoice<T>(rng: () => number, items: readonly T[]): T {
  const index = Math.floor(rng() * items.length);
  return items[index] as T;
}
