import { Outlet } from 'react-router-dom';
import { TabBar } from './TabBar';
import styles from './AppShell.module.css';

/**
 * 全画面共通の器。上下のセーフエリアとタブバーの高さ確保はここが全責任を持つ。
 * 個別ページで padding-bottom を足してタブバーを避けようとしないこと。
 */
export function AppShell() {
  return (
    <div className={styles.shell}>
      <main className={styles.main}>
        <Outlet />
      </main>
      <TabBar />
    </div>
  );
}
