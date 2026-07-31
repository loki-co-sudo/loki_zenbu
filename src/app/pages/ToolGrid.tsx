import { Link } from 'react-router-dom';
import { CATEGORY_VAR, toolPath, type ToolDefinition } from '@/features/registry';
import styles from './ToolGrid.module.css';

type Props = {
  tools: ToolDefinition[];
  /** planned のツールを押せない灰色タイルとして出す。 */
  dimmed?: boolean;
};

/** ホーム・お気に入り・検索結果で共通のツールタイル一覧。 */
export function ToolGrid({ tools, dimmed = false }: Props) {
  return (
    <ul className={styles.grid} data-testid="tool-grid">
      {tools.map((tool) => {
        const inner = (
          <>
            <span className={styles.icon} aria-hidden="true">
              {tool.icon}
            </span>
            <span className={styles.name}>{tool.name}</span>
            <span className={styles.desc}>{tool.description}</span>
          </>
        );
        return (
          <li key={tool.id}>
            {dimmed ? (
              <div
                className={`${styles.tile} ${styles.disabled}`}
                data-tool={tool.id}
                aria-disabled="true"
              >
                {inner}
                <span className={styles.badge}>準備中</span>
              </div>
            ) : (
              <Link
                to={toolPath(tool.id)}
                className={styles.tile}
                data-tool={tool.id}
                style={{ '--tile-accent': CATEGORY_VAR[tool.category] } as React.CSSProperties}
              >
                {inner}
              </Link>
            )}
          </li>
        );
      })}
    </ul>
  );
}
