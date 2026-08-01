import { useRegisterSW } from 'virtual:pwa-register/react';
import { Button } from '@/shared/ui/Button';
import styles from './UpdateToast.module.css';

/**
 * 新しい Service Worker(= 新しいビルド)を検知したら知らせるトースト。
 *
 * `vite.config.ts` で `registerType: 'prompt'` にしているため、検知しても
 * 自動では切り替わらない。ここでユーザーが「更新する」を押すまで、開いている
 * タブは古いビルドのまま動き続ける(新しいチャンクのハッシュが噛み合わず
 * 読み込みに失敗する事故を防ぐ、ADR-0014)。
 */
export function UpdateToast() {
  const {
    needRefresh: [needRefresh],
    offlineReady: [offlineReady, setOfflineReady],
    updateServiceWorker,
  } = useRegisterSW();

  if (needRefresh) {
    return (
      <div className={styles.toast} role="status" data-testid="update-toast">
        <p className={styles.text}>新しいバージョンがあります</p>
        <Button variant="primary" onClick={() => void updateServiceWorker(true)} data-testid="update-toast-reload">
          更新する
        </Button>
      </div>
    );
  }

  if (offlineReady) {
    return (
      <div className={styles.toast} role="status" data-testid="offline-ready-toast">
        <p className={styles.text}>オフラインでも使えるようになりました</p>
        <Button onClick={() => setOfflineReady(false)} aria-label="閉じる">
          閉じる
        </Button>
      </div>
    );
  }

  return null;
}
