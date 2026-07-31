import { create } from 'zustand';
import { persisted } from '@/shared/storage/persist';
import { createRng, randomChoice } from '@/shared/game/rng';
import { dailyResultOf, useScores } from '@/shared/game/scores';

/**
 * 2048。
 *
 * **タイルの出現は「(seed, moveCount) から毎回そのまま計算する」純関数にする。**
 * rng をセッションをまたいで持ち回してその場で進める方式(内部状態を1個ずつ消費する方式)は
 * `persisted()` の水和(hydration)が非同期なため、再読み込み直後に rng の位置と
 * 実際の消費済み回数がズレて壊れる。(1) にする代わりに、
 * 「何手目の出現か」を moveCount としてそのまま保存し、出現のたびに
 * `createRng(seed, moveCount)` 相当のシードから引き直すことで、
 * リロードしても・巻き戻しても常に同じ結果になる。
 */

export type Board = number[][];
export type Direction = 'left' | 'right' | 'up' | 'down';
export type Mode = 'daily' | 'free';

export type ModeState = {
  board: Board;
  score: number;
  /** これまでにタイルを出現させた回数(初期配置の2枚も含む)。出現のシード計算に使う。 */
  moveCount: number;
  seed: number;
  over: boolean;
  /** daily のときだけ、この盤面がどの日のものかを持つ。日付が変われば作り直す。 */
  dateKey?: string;
};

const SIZE = 4;
const GAME_ID = 'game-2048';

function emptyBoard(): Board {
  return Array.from({ length: SIZE }, () => Array<number>(SIZE).fill(0));
}

/** (seed, moveCount) だけから決まる、その出現専用の乱数。 */
function spawnRng(seed: number, moveCount: number): () => number {
  return createRng(seed * 1_000_000 + moveCount);
}

/** board に1枚だけタイルを置く。空きマスが無ければ何もしない。 */
export function spawnTile(board: Board, seed: number, moveCount: number): Board {
  const empties: [number, number][] = [];
  board.forEach((row, r) => row.forEach((v, c) => {
    if (v === 0) empties.push([r, c]);
  }));
  if (empties.length === 0) return board;

  const rng = spawnRng(seed, moveCount);
  const [r, c] = randomChoice(rng, empties);
  const value = rng() < 0.9 ? 2 : 4;
  const next = board.map((row) => [...row]);
  next[r]![c] = value;
  return next;
}

export function initialBoard(seed: number): Board {
  let board = spawnTile(emptyBoard(), seed, 0);
  board = spawnTile(board, seed, 1);
  return board;
}

/**
 * 1行を左に寄せる。同じ値が連続していたら1回だけ合体する
 * (`2,2,2,2` → `4,4`。`4,2,2` → 先頭の4は吸収せず `4,4`)。
 */
export function slideRowLeft(row: number[]): { row: number[]; gained: number } {
  const nonZero = row.filter((v) => v !== 0);
  const result: number[] = [];
  let gained = 0;
  let i = 0;
  while (i < nonZero.length) {
    const current = nonZero[i]!;
    const next = nonZero[i + 1];
    if (next !== undefined && current === next) {
      const merged = current * 2;
      result.push(merged);
      gained += merged;
      i += 2;
    } else {
      result.push(current);
      i += 1;
    }
  }
  while (result.length < row.length) result.push(0);
  return { row: result, gained };
}

function transpose(board: Board): Board {
  return board[0]!.map((_, c) => board.map((row) => row[c]!));
}

function reverseRow(row: number[]): number[] {
  return [...row].reverse();
}

function boardsEqual(a: Board, b: Board): boolean {
  return a.every((row, r) => row.every((v, c) => v === b[r]![c]));
}

/** 1方向に盤面を動かす。タイルの出現はしない(呼び出し側が別途行う)。 */
export function applyMove(board: Board, direction: Direction): { board: Board; gained: number; moved: boolean } {
  let working = board.map((row) => [...row]);
  if (direction === 'up' || direction === 'down') working = transpose(working);
  if (direction === 'right' || direction === 'down') working = working.map(reverseRow);

  let gained = 0;
  let result = working.map((row) => {
    const slid = slideRowLeft(row);
    gained += slid.gained;
    return slid.row;
  });

  if (direction === 'right' || direction === 'down') result = result.map(reverseRow);
  if (direction === 'up' || direction === 'down') result = transpose(result);

  return { board: result, gained, moved: !boardsEqual(result, board) };
}

/** 空きマスが無く、隣接するどの2マスも合体できなければ終了。 */
export function isGameOver(board: Board): boolean {
  for (let r = 0; r < board.length; r++) {
    for (let c = 0; c < board[r]!.length; c++) {
      const v = board[r]![c];
      if (v === 0) return false;
      if (c + 1 < board[r]!.length && board[r]![c + 1] === v) return false;
      if (r + 1 < board.length && board[r + 1]![c] === v) return false;
    }
  }
  return true;
}

export function newModeState(seed: number, dateKey?: string): ModeState {
  return {
    board: initialBoard(seed),
    score: 0,
    moveCount: 2,
    seed,
    over: false,
    ...(dateKey ? { dateKey } : {}),
  };
}

/**
 * 1手進める。動けない方向への入力は無視する(タイルも出現させない)。
 * **ゲームオーバー判定はタイルを出現させた後の盤面に対して行う。**
 * (出現前に判定すると、最後の空きマスが埋まる手を誤って「まだ続く」と判定してしまう)
 */
export function playMove(state: ModeState, direction: Direction): ModeState {
  if (state.over) return state;
  const { board: moved, gained, moved: didMove } = applyMove(state.board, direction);
  if (!didMove) return state;

  const moveCount = state.moveCount + 1;
  const spawned = spawnTile(moved, state.seed, moveCount);
  return {
    ...state,
    board: spawned,
    score: state.score + gained,
    moveCount,
    over: isGameOver(spawned),
  };
}

export type Game2048State = {
  daily: ModeState | null;
  free: ModeState | null;
  /** 今日の日付でなければ(または無ければ)作り直す。今日のものならそのまま(再開)。 */
  ensureDaily: (dateKey: string, seed: number) => void;
  ensureFree: () => void;
  move: (mode: Mode, direction: Direction) => void;
  retryFree: () => void;
};

export const useGame2048 = create<Game2048State>()(
  persisted<Game2048State>(
    (set, get) => ({
      daily: null,
      free: null,

      ensureDaily: (dateKey, seed) => {
        const current = get().daily;
        if (current && current.dateKey === dateKey) return;
        set({ daily: newModeState(seed, dateKey) });
      },

      ensureFree: () => {
        if (get().free) return;
        set({ free: newModeState(Date.now()) });
      },

      move: (mode, direction) => {
        const prev = mode === 'daily' ? get().daily : get().free;
        if (!prev) return;
        const next = playMove(prev, direction);
        if (next === prev) return;

        set(mode === 'daily' ? { daily: next } : { free: next });

        if (next.over && !prev.over) {
          useScores.getState().record(GAME_ID, 'high', next.score, mode === 'daily' ? next.dateKey : undefined);
        }
      },

      retryFree: () => set({ free: newModeState(Date.now()) }),
    }),
    {
      featureId: 'game-2048',
      version: 1,
      partialize: (s) => ({ daily: s.daily, free: s.free }),
    },
  ),
);

/** 今日すでにデイリーの結果が確定しているか(1日1回のロック)。 */
export function todaysDailyResult(dateKey: string): ReturnType<typeof dailyResultOf> {
  return dailyResultOf(useScores.getState().games[GAME_ID], dateKey);
}
