import styles from './HydrationPending.module.css';

/**
 * IndexedDB の読み込みが終わるまでの表示。
 * マウント直後のボタン操作が、後から届く永続化データで上書きされて消える競合を防ぐため、
 * `useHydrated` で false の間は各ツールの画面がこれを代わりに返すこと（ADR-0011）。
 *
 * @example
 * const hydrated = useHydrated(useMyStore);
 * if (!hydrated) return <HydrationPending />;
 */
export function HydrationPending() {
  return <div className={styles.loading}>読み込み中…</div>;
}
