import type { ReactNode } from 'react';
import styles from './EmptyState.module.css';

type Props = {
  icon?: string;
  title: string;
  hint?: string;
  action?: ReactNode;
};

/** データが空のときの表示。無言の空白を画面に出さないこと。 */
export function EmptyState({ icon = '📭', title, hint, action }: Props) {
  return (
    <div className={styles.wrap}>
      <div className={styles.icon} aria-hidden="true">
        {icon}
      </div>
      <p className={styles.title}>{title}</p>
      {hint ? <p className={styles.hint}>{hint}</p> : null}
      {action}
    </div>
  );
}
