import { isRouteErrorResponse, useRouteError } from 'react-router-dom';
import { Button } from '@/shared/ui/Button';
import { isChunkLoadError } from './routeErrorClassify';
import styles from './RouteErrorPage.module.css';

/**
 * ルート内で起きた予期しないエラーの受け皿。`AppShell` の各子ルートに
 * `errorElement` として設定しているので、タブバーは残ったままコンテンツ領域だけが
 * これに差し替わる（ADR-0014）。
 */
export function RouteErrorPage() {
  const error = useRouteError();
  const chunkLoadError = !isRouteErrorResponse(error) && isChunkLoadError(error);

  return (
    <div className={styles.page}>
      <div className={styles.card}>
        <p className={styles.icon} aria-hidden="true">
          {chunkLoadError ? '🔄' : '⚡'}
        </p>
        <p className={styles.title}>
          {chunkLoadError ? 'アプリが新しくなりました' : '予期しないエラーが発生しました'}
        </p>
        <p className={styles.hint}>
          {chunkLoadError
            ? '再読み込みすると直ります。'
            : '再読み込みしても直らない場合は、しばらくしてからもう一度お試しください。'}
        </p>
        <Button variant="primary" block onClick={() => window.location.reload()}>
          再読み込み
        </Button>
      </div>
    </div>
  );
}
