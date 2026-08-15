import type { ReactNode } from 'react';
import { Button } from '@/shared/ui/Button';
import styles from './GameShell.module.css';

export type GameMode = 'daily' | 'free';
export type GamePhase = 'idle' | 'playing' | 'result';

type Props = {
  mode: GameMode;
  onModeChange: (mode: GameMode) => void;
  phase: GamePhase;
  /**
   * phase === 'idle' のときに出す内容(「スタート」ボタンなど)。
   * 2048のようにアイドル画面が要らないゲームは `null` を渡す。
   */
  idleContent: ReactNode;
  /** phase === 'playing' のときに出す内容(盤面など。ゲームごとに全く違う)。 */
  children: ReactNode;
  /** phase === 'result' のときに出すスコア要約(ゲームごとに全く違う)。 */
  resultSummary: ReactNode;
  onRetry: () => void;
  /** デイリーは1日1回のため、結果画面に「もう一度」を出さない。 */
  canRetry: boolean;
  onShare: () => void;
  shareStatus?: 'shared' | 'copied' | 'failed';
  /**
   * デイリー/フリープレイの切替タブを出すかどうか(既定 true)。
   * プレイ中に誤って切り替えて集中を切らさないよう、呼び出し側が
   * `phase === 'playing'` の間だけ `false` を渡す、という使い方を想定する
   * (貿易ゲームの要望、T-848)。他のゲームは既定のまま常に表示。
   */
  showModeTabs?: boolean;
};

/**
 * ゲーム画面の共通ガワ。**T-401 の時点では作らず、最初の利用者(2048)を
 * 作りながら形を決めた**(FEATURES.md 参照)。2048には「開始前」が要らなかったので
 * 最初は プレイ中/結果 の2状態だけだったが、T-403(タップアタック)で
 * 「スタートを押すまで30秒の計測を始めない」ために `idle` を追加した。
 */
export function GameShell({
  mode,
  onModeChange,
  phase,
  idleContent,
  children,
  resultSummary,
  onRetry,
  canRetry,
  onShare,
  shareStatus,
  showModeTabs = true,
}: Props) {
  return (
    <div className={styles.shell}>
      {showModeTabs ? (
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
      ) : null}

      {phase === 'idle' ? idleContent : null}
      {phase === 'playing' ? children : null}
      {phase === 'result' ? (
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
      ) : null}
    </div>
  );
}
