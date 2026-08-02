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
 *
 * タブバー避けの `padding-bottom` は `main` 単体ではなく `.scrollArea`
 * (`main` + `UpdateToast` をまとめた箱)に付けること。`main` だけに付けると、
 * その余白は「`main` の直後に何も無い」前提の広さしか無く、`UpdateToast` が
 * 間に挟まった瞬間、確保していたはずの余白の中にトースト自体が描画されて
 * 固定タブバーの裏に隠れてしまう(2026-08-02、ユーザー報告で発覚)。
 */
export function AppShell() {
  return (
    <div className={styles.shell}>
      <div className={styles.scrollArea}>
        <main className={styles.main}>
          <Outlet />
        </main>
        <UpdateToast />
      </div>
      <TabBar />
    </div>
  );
}
