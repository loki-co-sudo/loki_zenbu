import { create } from 'zustand';
import { persisted } from '@/shared/storage/persist';

/**
 * ゲーム共通のスコア保存。ゲームごとに自己ベスト / 直近10回 / デイリーの日別記録を持つ。
 *
 * スコアの「良い方向」はゲームによって違う(2048・タップアタックは大きいほど良い、
 * 反応速度は小さい〈速い〉ほど良い)。呼び出し側が毎回向きを渡す方式だと
 * 呼び出し忘れで逆判定になりかねないので、**ゲームごとに1回だけ記録し、以後はそれを使う**。
 */

export type ScoreDirection = 'high' | 'low';

export type ScoreEntry = {
  value: number;
  at: number;
  /** デイリーで遊んだ結果ならその日のローカル日付キー。フリープレイなら無い。 */
  dateKey?: string;
};

export type GameScoreLog = {
  direction: ScoreDirection;
  entries: ScoreEntry[];
};

function isBetter(direction: ScoreDirection, a: number, b: number): boolean {
  return direction === 'high' ? a > b : a < b;
}

/** 自己ベスト。記録が無ければ null。 */
export function bestOf(log: GameScoreLog | undefined): number | null {
  if (!log || log.entries.length === 0) return null;
  return log.entries.reduce(
    (best, e) => (isBetter(log.direction, e.value, best) ? e.value : best),
    log.entries[0]!.value,
  );
}

/**
 * この値を記録したら、記録前の自己ベストを更新するか(T-715で使用)。
 * まだ記録が無い(初回)場合は「更新」ではなく「初回」なので false 扱いにする。
 */
export function isNewBest(log: GameScoreLog | undefined, value: number): boolean {
  if (!log) return false;
  const prev = bestOf(log);
  return prev !== null && isBetter(log.direction, value, prev);
}

/** 直近 n 件を新しい順で返す。 */
export function recentOf(log: GameScoreLog | undefined, n = 10): ScoreEntry[] {
  if (!log) return [];
  return [...log.entries].slice(-n).reverse();
}

/** 指定した日のデイリー記録。無ければ null。 */
export function dailyResultOf(log: GameScoreLog | undefined, dateKey: string): ScoreEntry | null {
  if (!log) return null;
  return log.entries.find((e) => e.dateKey === dateKey) ?? null;
}

export type ScoresState = {
  games: Record<string, GameScoreLog>;
  /**
   * スコアを記録する。`dateKey` を渡す(デイリー)場合、その日にすでに記録が
   * あれば何もしない(「デイリーは1日1回。遊んだら結果を保存し、
   * 再訪時は同じ結果を見せる」)。フリープレイ(`dateKey` 省略)は毎回記録する。
   */
  record: (gameId: string, direction: ScoreDirection, value: number, dateKey?: string) => void;
};

export const useScores = create<ScoresState>()(
  persisted<ScoresState>(
    (set, get) => ({
      games: {},

      record: (gameId, direction, value, dateKey) => {
        const current = get().games[gameId] ?? { direction, entries: [] };
        if (dateKey && dailyResultOf(current, dateKey)) return;

        const entry: ScoreEntry = { value, at: Date.now(), ...(dateKey ? { dateKey } : {}) };
        set({
          games: {
            ...get().games,
            [gameId]: { direction, entries: [...current.entries, entry] },
          },
        });
      },
    }),
    {
      featureId: 'game-scores',
      version: 1,
      partialize: (s) => ({ games: s.games }),
    },
  ),
);
