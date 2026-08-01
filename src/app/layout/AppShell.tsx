import { Outlet } from 'react-router-dom';
import { TabBar } from './TabBar';
import { UpdateToast } from '@/app/UpdateToast';
import styles from './AppShell.module.css';

/**
 * 全画面共通の器。上下のセーフエリアとタブバーの高さ確保はここが全責任を持つ。
 * 個別ページで padding-bottom を足してタブバーを避けようとしないこと。
 *
 * `UpdateToast` はここ(`main` と `TabBar` の間)に置く。`position: fixed` の
 * オーバーレイにすると、ページ側の短いコンテンツ(設定画面のバージョン表記など)と
 * 重なってタップを奪うことがあるため、通常のレイアウトの一部として置き、
 * 表示中は `main` の実効高さを押し縮める形にしている。
 */
export function AppShell() {
  return (
    <div className={styles.shell}>
      <main className={styles.main}>
        <Outlet />
      </main>
      <UpdateToast />
      <TabBar />
    </div>
  );
}
