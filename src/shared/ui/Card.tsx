import type { HTMLAttributes } from 'react';
import styles from './Card.module.css';

/** 面を1段持ち上げる箱。リストや設定項目のグループ化に使う。 */
export function Card({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={[styles.card, className ?? ''].filter(Boolean).join(' ')} {...rest} />;
}
