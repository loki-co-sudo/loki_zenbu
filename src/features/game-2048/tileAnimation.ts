import type { Board, Direction } from './game2048Store';

/**
 * 盤面の「見た目」だけを担当するレイヤー。
 *
 * ゲームのロジック(スコア・出現・ゲームオーバー)は game2048Store.ts の
 * 値だけの Board(number[][])が唯一の正とする(そちらのテストは変更しない)。
 * ここではタイルに一時的な id を振って React のキーを安定させ、
 * CSS の transform 遷移でスライドして見えるようにするためだけの補助を行う。
 * アニメーションの見た目そのものはユニットテストの対象にしない(他のCSSアニメーション
 * と同様、目視で確認する)。
 */

export type PositionedTile = {
  id: string;
  row: number;
  col: number;
  value: number;
  /** 合体で消える側(生き残った側に吸収される)。表示上は少し遅れて取り除く。 */
  willRemove?: boolean;
  /** 直前に合体して確定した側。ポップさせる。 */
  justMerged?: boolean;
  /** 出現したばかり。ポップインさせる。 */
  isNew?: boolean;
};

let tileSeq = 0;
function newTileId(): string {
  tileSeq += 1;
  return `t${tileSeq}`;
}

export function boardToFreshTiles(board: Board): PositionedTile[] {
  const tiles: PositionedTile[] = [];
  board.forEach((row, r) => {
    row.forEach((value, c) => {
      if (value !== 0) tiles.push({ id: newTileId(), row: r, col: c, value });
    });
  });
  return tiles;
}

export function tilesToBoard(tiles: PositionedTile[], size = 4): Board {
  const board: Board = Array.from({ length: size }, () => Array(size).fill(0));
  for (const t of tiles) {
    if (t.willRemove) continue;
    board[t.row]![t.col] = t.value;
  }
  return board;
}

function lineIndexOf(t: { row: number; col: number }, direction: Direction): number {
  return direction === 'left' || direction === 'right' ? t.row : t.col;
}

function posIndexOf(t: { row: number; col: number }, direction: Direction): number {
  return direction === 'left' || direction === 'right' ? t.col : t.row;
}

function withPos(lineIndex: number, posIndex: number, direction: Direction): { row: number; col: number } {
  return direction === 'left' || direction === 'right'
    ? { row: lineIndex, col: posIndex }
    : { row: posIndex, col: lineIndex };
}

/**
 * タイルの id を保ったまま1方向にスライドさせる。合体は1回だけ(engine と同じ規則)。
 * 合体した側は `willRemove` を立てて、勝った側と同じマスに重ねて置く
 * (先に一緒にスライドさせ、その後 UI 側で少し遅らせて取り除くと自然に見える)。
 */
export function slideTilesInDirection(
  tiles: PositionedTile[],
  direction: Direction,
  size = 4,
): { tiles: PositionedTile[]; moved: boolean } {
  const ascending = direction === 'left' || direction === 'up';
  const lines = new Map<number, PositionedTile[]>();

  for (const t of tiles) {
    const li = lineIndexOf(t, direction);
    const arr = lines.get(li) ?? [];
    arr.push(t);
    lines.set(li, arr);
  }

  const result: PositionedTile[] = [];

  for (const [lineIndex, lineTiles] of lines) {
    const sorted = [...lineTiles].sort((a, b) =>
      ascending ? posIndexOf(a, direction) - posIndexOf(b, direction) : posIndexOf(b, direction) - posIndexOf(a, direction),
    );
    let pos = ascending ? 0 : size - 1;
    let i = 0;
    while (i < sorted.length) {
      const current = sorted[i]!;
      const next = sorted[i + 1];
      if (next && current.value === next.value) {
        const target = withPos(lineIndex, pos, direction);
        result.push({ ...current, ...target, value: current.value * 2, justMerged: true });
        result.push({ ...next, ...target, willRemove: true });
        pos += ascending ? 1 : -1;
        i += 2;
      } else {
        result.push({ ...current, ...withPos(lineIndex, pos, direction) });
        pos += ascending ? 1 : -1;
        i += 1;
      }
    }
  }

  const moved = !boardsEqual(tilesToBoard(tiles, size), tilesToBoard(result, size));
  return { tiles: result, moved };
}

function boardsEqual(a: Board, b: Board): boolean {
  return a.every((row, r) => row.every((v, c) => v === b[r]![c]));
}

/** 出現直後のタイルを1枚見つける(2つの盤面の差はちょうど1マスのはず)。 */
export function findSpawnedCell(before: Board, after: Board): { row: number; col: number; value: number } | null {
  for (let r = 0; r < after.length; r++) {
    for (let c = 0; c < after[r]!.length; c++) {
      if (before[r]![c] === 0 && after[r]![c] !== 0) {
        return { row: r, col: c, value: after[r]![c]! };
      }
    }
  }
  return null;
}
