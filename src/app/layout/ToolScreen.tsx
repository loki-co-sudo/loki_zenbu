import { useNavigate } from 'react-router-dom';
import type { ReactNode } from 'react';
import styles from './ToolScreen.module.css';

type Props = {
  title: string;
  /** ヘッダー右端に置く操作（履歴クリアなど）。 */
  action?: ReactNode;
  children: ReactNode;
};

/**
 * 各ツール画面の共通ガワ（戻るボタン + タイトル + 本文）。
 *
 * これは ToolRoute が registry の情報をもとに自動で被せる。
 * 個々のツールコンポーネントは中身だけを返し、ヘッダーやタイトルを自分で書かないこと。
 */
export function ToolScreen({ title, action, children }: Props) {
  const navigate = useNavigate();

  return (
    <div className={styles.wrap}>
      <header className={styles.header}>
        <button
          type="button"
          className={styles.back}
          onClick={() => navigate(-1)}
          aria-label="戻る"
        >
          ‹
        </button>
        <h1 className={styles.title}>{title}</h1>
        <div className={styles.action}>{action}</div>
      </header>
      <div className={styles.body}>{children}</div>
    </div>
  );
}
