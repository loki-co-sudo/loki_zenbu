import type { ReactNode } from 'react';
import { Button } from '@/shared/ui/Button';
import styles from './GameShell.module.css';

export type GameMode = 'daily' | 'free';
export type GamePhase = 'playing' | 'result';

type Props = {
  mode: GameMode;
  onModeChange: (mode: GameMode) => void;
  phase: GamePhase;
  /** phase === 'playing' のときに出す内容(盤面など。ゲームごとに全く違う)。 */
  children: ReactNode;
  /** phase === 'result' のときに出すスコア要約(ゲームごとに全く違う)。 */
  resultSummary: ReactNode;
  onRetry: () => void;
  /** デイリーは1日1回のため、結果画面に「もう一度」を出さない。 */
  canRetry: boolean;
  onShare: () => void;
  shareStatus?: 'shared' | 'copied' | 'failed';
};

/**
 * ゲーム画面の共通ガワ。**T-401 の時点では作らず、最初の利用者(2048)を
 * 作りながら形を決めた**(FEATURES.md 参照)。今のところ 2048 が必要とする分だけ:
 * デイリー/フリー切替、プレイ中/結果の2状態、結果画面の再挑戦・共有ボタン。
 * 「開始前」の状態は今は無い(2048に不要なため)。次のゲームで必要になったら足す。
 */
export function GameShell({
  mode,
  onModeChange,
  phase,
  children,
  resultSummary,
  onRetry,
  canRetry,
  onShare,
  shareStatus,
}: Props) {
  return (
    <div className={styles.shell}>
      <div className={styles.modeTabs} role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'daily'}
          className={styles.modeTab}
          onClick={() => onModeChange('daily')}
          data-testid="game-mode-daily"
        >
          デイリー
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'free'}
          className={styles.modeTab}
          onClick={() => onModeChange('free')}
          data-testid="game-mode-free"
        >
          フリープレイ
        </button>
      </div>

      {phase === 'playing' ? (
        children
      ) : (
        <div className={styles.result} data-testid="game-result">
          {resultSummary}
          <div className={styles.resultActions}>
            {canRetry ? (
              <Button onClick={onRetry} data-testid="game-retry">
                もう一度
              </Button>
            ) : null}
            <Button variant="primary" block={!canRetry} onClick={onShare} data-testid="game-share">
              共有
            </Button>
          </div>
          {shareStatus === 'copied' ? <p className={styles.shareNote}>コピーしました</p> : null}
          {shareStatus === 'shared' ? <p className={styles.shareNote}>共有しました</p> : null}
          {shareStatus === 'failed' ? <p className={styles.shareNote}>共有できませんでした</p> : null}
        </div>
      )}
    </div>
  );
}
