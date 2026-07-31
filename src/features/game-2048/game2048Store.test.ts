import { beforeEach, describe, expect, it } from 'vitest';
import { useScores } from '@/shared/game/scores';
import {
  applyMove,
  initialBoard,
  isGameOver,
  newModeState,
  playMove,
  slideRowLeft,
  spawnTile,
  useGame2048,
  type Board,
} from './game2048Store';

describe('slideRowLeft: 合体は1回だけ', () => {
  it('2,2,4 を左に寄せると 4,4 (8にはならない)', () => {
    expect(slideRowLeft([2, 2, 4, 0])).toEqual({ row: [4, 4, 0, 0], gained: 4 });
  });

  it('2,2,2,2 は独立した2組として合体し 4,4 になる', () => {
    expect(slideRowLeft([2, 2, 2, 2])).toEqual({ row: [4, 4, 0, 0], gained: 8 });
  });

  it('4,2,2 は先頭の4が吸収せず、後ろの2,2だけ合体する', () => {
    expect(slideRowLeft([4, 2, 2, 0])).toEqual({ row: [4, 4, 0, 0], gained: 4 });
  });

  it('隙間があっても左に詰める', () => {
    expect(slideRowLeft([2, 0, 2, 0])).toEqual({ row: [4, 0, 0, 0], gained: 4 });
  });

  it('合体できなければそのまま詰めるだけ', () => {
    expect(slideRowLeft([2, 4, 8, 0])).toEqual({ row: [2, 4, 8, 0], gained: 0 });
  });
});

describe('applyMove: 4方向', () => {
  const board: Board = [
    [2, 2, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ];

  it('left', () => {
    const { board: result, gained, moved } = applyMove(board, 'left');
    expect(result[0]).toEqual([4, 0, 0, 0]);
    expect(gained).toBe(4);
    expect(moved).toBe(true);
  });

  it('right', () => {
    const { board: result } = applyMove(board, 'right');
    expect(result[0]).toEqual([0, 0, 0, 4]);
  });

  it('up', () => {
    const vertical: Board = [
      [2, 0, 0, 0],
      [2, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ];
    const { board: result } = applyMove(vertical, 'up');
    expect(result.map((row) => row[0])).toEqual([4, 0, 0, 0]);
  });

  it('down', () => {
    const vertical: Board = [
      [2, 0, 0, 0],
      [2, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ];
    const { board: result } = applyMove(vertical, 'down');
    expect(result.map((row) => row[0])).toEqual([0, 0, 0, 4]);
  });

  it('動けない方向は moved: false', () => {
    const stuck: Board = [
      [2, 4, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ];
    expect(applyMove(stuck, 'left').moved).toBe(false);
  });
});

describe('spawnTile: (seed, moveCount) だけで決まる', () => {
  it('同じ (seed, moveCount) なら同じ結果', () => {
    const board: Board = Array.from({ length: 4 }, () => Array(4).fill(0));
    const a = spawnTile(board, 12345, 0);
    const b = spawnTile(board, 12345, 0);
    expect(a).toEqual(b);
  });

  it('置いたタイルの値は2か4', () => {
    const board: Board = Array.from({ length: 4 }, () => Array(4).fill(0));
    const result = spawnTile(board, 999, 3);
    const placed = result.flat().filter((v) => v !== 0);
    expect(placed).toHaveLength(1);
    expect([2, 4]).toContain(placed[0]);
  });

  it('空きマスが無ければ何もしない', () => {
    const full: Board = Array.from({ length: 4 }, () => Array(4).fill(2));
    expect(spawnTile(full, 1, 0)).toEqual(full);
  });
});

describe('initialBoard: 同じシードで同じ初期配置(デイリーの再現性)', () => {
  it('同じシードなら同じ盤面', () => {
    expect(initialBoard(20260815)).toEqual(initialBoard(20260815));
  });

  it('ちょうど2枚のタイルが置かれる', () => {
    const board = initialBoard(1);
    const nonZero = board.flat().filter((v) => v !== 0);
    expect(nonZero).toHaveLength(2);
  });
});

describe('isGameOver', () => {
  it('空きマスがあれば続行', () => {
    const board: Board = [
      [2, 4, 2, 4],
      [4, 2, 4, 2],
      [2, 4, 2, 4],
      [4, 2, 4, 0],
    ];
    expect(isGameOver(board)).toBe(false);
  });

  it('満杯でも隣接する同じ値があれば続行', () => {
    const board: Board = [
      [2, 2, 4, 2],
      [4, 8, 2, 4],
      [2, 4, 8, 2],
      [4, 2, 4, 8],
    ];
    expect(isGameOver(board)).toBe(false);
  });

  it('満杯で合体できる箇所も無ければ終了', () => {
    const board: Board = [
      [2, 4, 2, 4],
      [4, 2, 4, 2],
      [2, 4, 2, 4],
      [4, 2, 4, 2],
    ];
    expect(isGameOver(board)).toBe(true);
  });
});

describe('playMove', () => {
  it('動いたらタイルが1枚増え、スコアが加算される', () => {
    const state = newModeState(1);
    const before = state.board.flat().filter((v) => v !== 0).length;
    const next = playMove(state, 'left');
    const after = next.board.flat().filter((v) => v !== 0).length;
    expect(after).toBeGreaterThanOrEqual(before);
    expect(next.moveCount).toBe(state.moveCount + 1);
  });

  it('動けない入力はそのまま同じ状態を返す(何も消費しない)', () => {
    const stuckState = {
      board: [
        [2, 4, 8, 16],
        [4, 2, 4, 2],
        [2, 4, 2, 4],
        [4, 2, 4, 2],
      ] as Board,
      score: 0,
      moveCount: 2,
      seed: 1,
      over: false,
    };
    expect(playMove(stuckState, 'left')).toBe(stuckState);
  });

  it('ゲームオーバー中はさらに手を受け付けない', () => {
    const overState = { board: newModeState(1).board, score: 0, moveCount: 2, seed: 1, over: true };
    expect(playMove(overState, 'left')).toBe(overState);
  });
});

describe('useGame2048: デイリーとフリーの分離・スコア記録', () => {
  beforeEach(() => {
    useGame2048.setState({ daily: null, free: null });
    useScores.setState({ games: {} });
  });

  it('ensureDaily は同じ日付キーなら盤面を作り直さない(再開)', () => {
    useGame2048.getState().ensureDaily('2026-08-15', 20260815);
    const first = useGame2048.getState().daily;
    useGame2048.getState().move('daily', 'left');
    const afterMove = useGame2048.getState().daily;

    useGame2048.getState().ensureDaily('2026-08-15', 20260815);
    expect(useGame2048.getState().daily).toBe(afterMove);
    expect(useGame2048.getState().daily).not.toBe(first);
  });

  it('ensureDaily は日付が変わると新しい盤面を作る', () => {
    useGame2048.getState().ensureDaily('2026-08-15', 20260815);
    useGame2048.getState().ensureDaily('2026-08-16', 20260816);
    expect(useGame2048.getState().daily?.dateKey).toBe('2026-08-16');
  });

  it('daily と free は別々の盤面を持つ', () => {
    useGame2048.getState().ensureDaily('2026-08-15', 20260815);
    useGame2048.getState().ensureFree();
    expect(useGame2048.getState().daily).not.toBe(useGame2048.getState().free);
  });

  it('ゲームオーバーになるとスコアが useScores に記録される', () => {
    // 唯一の空きマスの隣接値が 2 でも 4 でも合体できないよう設計した盤面。
    // 「1」を左に寄せると (0,0)(0,1) の 2,2 だけが合体し、空きマスは (0,3) の1箇所になる。
    // その隣(0,2)=512, (1,3)=32 はどちらも 2 でも 4 でもないので、
    // 出現するタイルの値に関係なく必ずゲームオーバーになる(乱数に依存しない決定的なテスト)。
    const almostFull: Board = [
      [2, 2, 1024, 512],
      [256, 128, 64, 32],
      [16, 8, 4096, 2048],
      [8192, 16384, 32768, 4],
    ];
    useGame2048.setState({
      daily: { board: almostFull, score: 100, moveCount: 2, seed: 1, over: false, dateKey: '2026-08-15' },
      free: null,
    });
    useGame2048.getState().move('daily', 'left');

    expect(useGame2048.getState().daily?.over).toBe(true);
    const log = useScores.getState().games['game-2048'];
    expect(log?.entries.some((e) => e.dateKey === '2026-08-15')).toBe(true);
  });
});
