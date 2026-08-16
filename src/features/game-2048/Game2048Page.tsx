import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
import { dailyDateKey, dailySeed } from '@/shared/game/dailySeed';
import { GameShell, type GameMode } from '@/shared/game/GameShell';
import { dailyResultOf, useScores } from '@/shared/game/scores';
import { buildShareText, shareResult } from '@/shared/game/share';
import { HydrationPending } from '@/shared/ui/HydrationPending';
import { useHydrated } from '@/shared/storage/persist';
import { useGame2048, type Board, type Direction } from './game2048Store';
import {
  boardToFreshTiles,
  findSpawnedCell,
  slideTilesInDirection,
  tilesToBoard,
  type PositionedTile,
} from './tileAnimation';
import styles from './Game2048Page.module.css';

const GAME_ID = 'game-2048';
const SWIPE_THRESHOLD_PX = 30;
/** タイルのスライド遷移(CSS側)と合わせる。ここで合体後の掃除・出現タイルの追加を行う。 */
const SLIDE_MS = 160;
const CELL_INSET_PX = 4;

/** 値ごとに別の色にする(既存のトークンだけを使い、生の #hex は使わない)。 */
const TILE_COLORS: Record<number, string> = {
  2: 'var(--surface-3)',
  4: 'var(--cat-note)',
  8: 'var(--cat-time)',
  16: 'var(--cat-calc)',
  32: 'var(--cat-device)',
  64: 'var(--cat-game)',
  128: 'var(--ok)',
  256: 'var(--warn)',
  512: 'var(--danger)',
  1024: 'var(--accent)',
  2048: 'var(--accent-strong)',
};

function tileColorVar(value: number): string {
  return TILE_COLORS[value] ?? 'var(--accent-strong)';
}

function tilePosition(row: number, col: number): CSSProperties {
  return {
    left: `calc(${col} * 25% + ${CELL_INSET_PX}px)`,
    top: `calc(${row} * 25% + ${CELL_INSET_PX}px)`,
    width: `calc(25% - ${CELL_INSET_PX * 2}px)`,
    height: `calc(25% - ${CELL_INSET_PX * 2}px)`,
  };
}

function formatDateLabel(d: Date): string {
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

const BG_CELLS = Array.from({ length: 16 }, (_, i) => ({ row: Math.floor(i / 4), col: i % 4 }));

export default function Game2048Page() {
  const { daily, free, ensureDaily, ensureFree, move, retryFree } = useGame2048();
  const [mode, setMode] = useState<GameMode>('daily');
  const [shareStatus, setShareStatus] = useState<'shared' | 'copied' | 'failed' | undefined>(undefined);
  const [tiles, setTiles] = useState<PositionedTile[]>([]);

  const todayKey = dailyDateKey();
  const todaySeed = dailySeed();
  const dailyLocked = useScores((s) => dailyResultOf(s.games[GAME_ID], todayKey));

  // ハイドレーション前は daily/free が初期値(null)に見えるため、ensureDaily/ensureFree が
  // 「セーブが無い」と誤認して空盤面を書き込みかねない。両ストアの読み込みが終わるまで待つ
  // (ADR-0011)。
  const gameHydrated = useHydrated(useGame2048);
  const scoresHydrated = useHydrated(useScores);
  const hydrated = gameHydrated && scoresHydrated;

  useEffect(() => {
    if (!hydrated) return;
    if (mode === 'daily' && !dailyLocked) ensureDaily(todayKey, todaySeed);
    if (mode === 'free') ensureFree();
  }, [hydrated, mode, dailyLocked, todayKey, todaySeed, ensureDaily, ensureFree]);

  const state = mode === 'daily' ? daily : free;
  const showLockedResult = mode === 'daily' && dailyLocked !== null;
  const phase = showLockedResult || state?.over ? 'result' : 'playing';
  const score = showLockedResult ? (dailyLocked?.value ?? 0) : (state?.score ?? 0);

  /**
   * 自分の move() 呼び出しに続くタイル反映は handlePointerUp が個別に処理するので、
   * ここで拾うのは「自分のスワイプ以外の理由で board が変わったとき」
   * (初回表示・モード切替・retry・リロード)だけにする。
   */
  const syncedBoardRef = useRef<Board | null>(null);
  useEffect(() => {
    if (!state) {
      setTiles([]);
      syncedBoardRef.current = null;
      return;
    }
    if (state.board !== syncedBoardRef.current) {
      setTiles(boardToFreshTiles(state.board));
      syncedBoardRef.current = state.board;
    }
  }, [state]);

  const mergeTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    return () => {
      if (mergeTimeout.current) clearTimeout(mergeTimeout.current);
    };
  }, []);

  const pointerStart = useRef<{ x: number; y: number } | null>(null);
  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    pointerStart.current = { x: e.clientX, y: e.clientY };
    // ポインタをこの要素に明示的に紐付ける。無いと、連続してスワイプしたときに
    // ブラウザ側のジェスチャー認識(ダブルタップ判定等)が2回目以降の入力を
    // pointercancel として横取りしてしまうことがある(スワイプが無視される)。
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const handlePointerCancel = () => {
    pointerStart.current = null;
  };
  const handlePointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const start = pointerStart.current;
    pointerStart.current = null;
    if (!start || !state || phase !== 'playing') return;

    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);
    if (Math.max(absX, absY) < SWIPE_THRESHOLD_PX) return;

    const direction: Direction = absX > absY ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';

    // 1. まず見た目だけ先にスライドさせる(合体で消える側は勝った側に重ねて置く)。
    const { tiles: slid, moved } = slideTilesInDirection(tiles, direction);
    if (!moved) return;
    setTiles(slid);

    // 2. スコア・出現・ゲームオーバーの正はストア(zustandのsetは同期的)。
    move(mode, direction);
    const fresh = mode === 'daily' ? useGame2048.getState().daily : useGame2048.getState().free;
    if (fresh) syncedBoardRef.current = fresh.board;

    // 3. スライドの遷移が終わった頃に、重なっていた側を消して出現タイルを足す。
    if (mergeTimeout.current) clearTimeout(mergeTimeout.current);
    mergeTimeout.current = setTimeout(() => {
      const survivors = slid.filter((t) => !t.willRemove).map((t) => ({ ...t, justMerged: false }));
      const spawned = fresh ? findSpawnedCell(tilesToBoard(survivors), fresh.board) : null;
      setTiles(
        spawned
          ? [...survivors, { id: `spawn-${spawned.row}-${spawned.col}-${Date.now()}`, ...spawned, isNew: true }]
          : survivors,
      );
    }, SLIDE_MS);
  };

  if (!hydrated) return <HydrationPending />;

  const handleRetry = () => {
    setShareStatus(undefined);
    retryFree();
  };

  const handleShare = async () => {
    const text = buildShareText({
      gameLabel: '🧩2048',
      dateLabel: formatDateLabel(new Date()),
      statsLine: `スコア ${score.toLocaleString('ja-JP')}`,
      isDaily: mode === 'daily',
    });
    const result = await shareResult(text);
    setShareStatus(result);
  };

  return (
    <GameShell
      mode={mode}
      onModeChange={(m) => {
        setShareStatus(undefined);
        setMode(m);
      }}
      phase={phase}
      idleContent={null}
      canRetry={mode === 'free'}
      onRetry={handleRetry}
      onShare={handleShare}
      {...(shareStatus ? { shareStatus } : {})}
      resultSummary={
        <p className={styles.resultScore} data-testid="game2048-result-score">
          スコア {score.toLocaleString('ja-JP')}
        </p>
      }
    >
      {state ? (
        <>
          <p className={styles.score} data-testid="game2048-score">
            スコア {state.score.toLocaleString('ja-JP')}
          </p>
          <div
            className={styles.board}
            onPointerDown={handlePointerDown}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerCancel}
            data-testid="game2048-board"
          >
            {BG_CELLS.map((cell) => (
              <div key={`bg-${cell.row}-${cell.col}`} className={styles.cellBg} style={tilePosition(cell.row, cell.col)} />
            ))}
            {tiles.map((t) => (
              <div
                key={t.id}
                className={[
                  styles.tile,
                  t.isNew ? styles.tileNew : '',
                  t.justMerged ? styles.tileMerged : '',
                  t.willRemove ? styles.tileRemoving : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                style={{ ...tilePosition(t.row, t.col), background: tileColorVar(t.value) }}
                data-testid="game2048-tile"
                data-value={t.value}
              >
                {t.value}
              </div>
            ))}
          </div>
        </>
      ) : null}
    </GameShell>
  );
}
