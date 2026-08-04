import styles from './BackgroundAudioNotice.module.css';

/**
 * アプリを閉じた/画面をロックした/他のアプリに切り替えた状態では、
 * `setTimeout` ベースの音・バイブは鳴らない(バックエンド・Service Workerの
 * 通知スケジューリングを持たないため)。該当するツール(ポモドーロ・
 * 筋トレタイマー・対局タイマーなど)の画面に一言添える注意書き。
 */
export function BackgroundAudioNotice() {
  return (
    <p className={styles.notice} data-testid="background-audio-notice">
      画面を閉じたり他のアプリに切り替えたりすると鳴りません。動作中はこの画面を開いたままにしてください。
    </p>
  );
}
