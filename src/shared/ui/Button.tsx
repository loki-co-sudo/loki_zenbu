import type { ButtonHTMLAttributes, ReactNode } from 'react';
import styles from './Button.module.css';

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  /** 横幅いっぱいに広げる。 */
  block?: boolean;
  children: ReactNode;
};

/**
 * 全画面共通のボタン。生の <button> でスタイルを書き直さないこと。
 * 高さは --tap-min を必ず満たす。
 */
export function Button({ variant = 'secondary', block = false, className, ...rest }: Props) {
  const cls = [styles.btn, styles[variant], block ? styles.block : '', className ?? '']
    .filter(Boolean)
    .join(' ');
  return <button type="button" className={cls} {...rest} />;
}
