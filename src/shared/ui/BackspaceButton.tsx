import styles from './BackspaceButton.module.css';

type Props = {
  onClick: () => void;
  'aria-label'?: string | undefined;
  'data-testid'?: string | undefined;
};

/**
 * 数字入力の横に置く、1文字消すボタン。スマホの純正キーボードのバックスペースは
 * 画面最右端にあり片手では届きにくい、というユーザー指摘(2026-08-04)を受けて、
 * 入力欄のすぐ左に置ける専用ボタンとして用意した(チンチロ・単位変換で使用)。
 */
export function BackspaceButton({ onClick, ...rest }: Props) {
  return (
    <button
      type="button"
      className={styles.btn}
      onClick={onClick}
      aria-label="1文字消す"
      tabIndex={-1}
      {...rest}
    >
      ⌫
    </button>
  );
}
