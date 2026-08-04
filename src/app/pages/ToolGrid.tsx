import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CATEGORY_VAR, toolPath, type ToolDefinition } from '@/features/registry';
import { rollTricksterIcon, TRICKSTER_ICON_DURATION_MS } from '@/shared/secrets/tricksterIcon';
import { useShakeShuffle, shuffledColorFor } from '@/shared/secrets/shakeShuffle';
import { useSecrets } from '@/shared/secrets/secretsStore';
import styles from './ToolGrid.module.css';

const CATEGORY_COLORS = Object.values(CATEGORY_VAR);

type Props = {
  tools: ToolDefinition[];
  /** planned のツールを押せない灰色タイルとして出す。 */
  dimmed?: boolean;
};

/** ホーム・お気に入り・検索結果で共通のツールタイル一覧。 */
export function ToolGrid({ tools, dimmed = false }: Props) {
  return (
    <ul className={styles.grid} data-testid="tool-grid">
      {tools.map((tool) => (
        <li key={tool.id}>
          <ToolTile tool={tool} dimmed={dimmed} />
        </li>
      ))}
    </ul>
  );
}

type ToolTileProps = {
  tool: ToolDefinition;
  dimmed: boolean;
};

/**
 * タイル1枚ぶん。表示された瞬間、ごくまれに絵文字が一瞬だけ化ける(T-702「化けの皮」)。
 * 確率・有効/無効は裏メニューから調整できる(`useSecrets`)。
 */
function ToolTile({ tool, dimmed }: ToolTileProps) {
  const enabled = useSecrets((s) => s.isSecretEnabled('trickster-icon'));
  const chancePercent = useSecrets((s) => s.tricksterIconChancePercent);
  const discoverSecret = useSecrets((s) => s.discoverSecret);
  const [tricksterIcon, setTricksterIcon] = useState<string | null>(null);
  const shuffleActive = useShakeShuffle((s) => s.active);
  const shuffleSeed = useShakeShuffle((s) => s.seed);

  useEffect(() => {
    // タイルが表示された瞬間に1回だけ判定する(表示中に確率やON/OFF設定が
    // 変わっても、そのタイルは化けない/化けたままにする)。
    if (!enabled) return;
    const alt = rollTricksterIcon(chancePercent);
    if (!alt) return;
    setTricksterIcon(alt);
    discoverSecret('trickster-icon');
    const timer = setTimeout(() => setTricksterIcon(null), TRICKSTER_ICON_DURATION_MS);
    return () => clearTimeout(timer);
  }, []);

  const inner = (
    <>
      <span className={styles.icon} aria-hidden="true">
        {tricksterIcon ?? tool.icon}
      </span>
      <span className={styles.name}>{tool.name}</span>
      <span className={styles.desc}>{tool.description}</span>
    </>
  );

  if (dimmed) {
    return (
      <div className={`${styles.tile} ${styles.disabled}`} data-tool={tool.id} aria-disabled="true">
        {inner}
        <span className={styles.badge}>準備中</span>
      </div>
    );
  }

  const accent = shuffleActive
    ? shuffledColorFor(tool.id, shuffleSeed, CATEGORY_COLORS)
    : CATEGORY_VAR[tool.category];

  return (
    <Link
      to={toolPath(tool.id)}
      className={styles.tile}
      data-tool={tool.id}
      data-shake-shuffle={shuffleActive || undefined}
      style={{ '--tile-accent': accent } as React.CSSProperties}
    >
      {inner}
    </Link>
  );
}
