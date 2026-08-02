import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CATEGORY_LABEL,
  CATEGORY_ORDER,
  PLANNED_TOOLS,
  READY_TOOLS,
  searchTools,
  type ToolCategory,
} from '@/features/registry';
import { applyCustomOrder, useToolOrder } from '@/app/toolOrder';
import { INITIAL_RAPID_TAP_STATE, recordRapidTap, type RapidTapState } from '@/shared/secrets/rapidTaps';
import { useSecrets } from '@/shared/secrets/secretsStore';
import { useTransformMode } from '@/shared/secrets/transformMode';
import { isAprilFirst } from '@/shared/secrets/aprilFools';
import { HiddenMenu } from '@/app/HiddenMenu';
import { StatusCards } from '@/app/StatusCards';
import { ToolGrid } from './ToolGrid';
import styles from './HomePage.module.css';

/** ロゴ連打で裏メニューを開く判定(T-701)。5回・2秒以内。 */
const HIDDEN_MENU_REQUIRED_TAPS = 5;
const HIDDEN_MENU_WINDOW_MS = 2000;

/** T-703「変身」中・T-709(4月1日)に出す別バージョンのロゴ名。 */
const TRANSFORMED_LOGO = 'ウトガルザ・ロキぜんぶ';

export function HomePage() {
  const [query, setQuery] = useState('');
  const [hiddenMenuOpen, setHiddenMenuOpen] = useState(false);
  const tapStateRef = useRef<RapidTapState>(INITIAL_RAPID_TAP_STATE);
  const discoverSecret = useSecrets((s) => s.discoverSecret);
  const transformModeActive = useTransformMode((s) => s.active);
  const aprilFoolsEnabled = useSecrets((s) => s.isSecretEnabled('april-fools'));
  const transformActive = transformModeActive || isAprilFirst();

  useEffect(() => {
    if (aprilFoolsEnabled && isAprilFirst()) discoverSecret('april-fools');
  }, [aprilFoolsEnabled, discoverSecret]);

  const ready = useMemo(() => searchTools(query, READY_TOOLS), [query]);
  const planned = useMemo(() => searchTools(query, PLANNED_TOOLS), [query]);

  const toolOrder = useToolOrder((s) => s.order);
  const reorderTools = useToolOrder((s) => s.reorder);
  // 検索中は一覧がカテゴリ横断でフィルタされた部分集合になるため、並べ替えは
  // 検索していないとき(通常のカテゴリ別グリッド)だけ有効にする。
  const reorderingAllowed = query === '';

  const handleReorderCategory = (category: ToolCategory, newIdsForCategory: string[]) => {
    const effectiveOrder = applyCustomOrder(READY_TOOLS, toolOrder);
    let i = 0;
    const nextOrder = effectiveOrder.map((tool) => {
      if (tool.category !== category) return tool.id;
      const id = newIdsForCategory[i]!;
      i++;
      return id;
    });
    reorderTools(nextOrder);
  };

  const handleLogoTap = () => {
    const result = recordRapidTap(tapStateRef.current, Date.now(), HIDDEN_MENU_REQUIRED_TAPS, HIDDEN_MENU_WINDOW_MS);
    tapStateRef.current = result.state;
    if (result.triggered) {
      setHiddenMenuOpen(true);
      discoverSecret('hidden-menu');
    }
  };

  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <h1 className={styles.logo} onClick={handleLogoTap} data-testid="home-logo">
          {transformActive ? TRANSFORMED_LOGO : 'ぜんぶ'}
        </h1>
        <input
          className={styles.search}
          type="search"
          inputMode="search"
          placeholder="ツールを探す"
          aria-label="ツールを探す"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </header>

      <StatusCards />

      {CATEGORY_ORDER.map((cat) => {
        const categoryTools = ready.filter((t) => t.category === cat);
        if (categoryTools.length === 0) return null;
        const tools = reorderingAllowed ? applyCustomOrder(categoryTools, toolOrder) : categoryTools;
        return (
          <section key={cat} className={styles.section}>
            <h2 className={styles.sectionTitle}>{CATEGORY_LABEL[cat]}</h2>
            <ToolGrid
              tools={tools}
              {...(reorderingAllowed ? { onReorder: (ids: string[]) => handleReorderCategory(cat, ids) } : {})}
            />
          </section>
        );
      })}

      {ready.length === 0 ? (
        <p className={styles.noHit}>「{query}」に一致するツールはありません。</p>
      ) : null}

      {planned.length > 0 ? (
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>準備中</h2>
          <ToolGrid tools={planned} dimmed />
        </section>
      ) : null}

      {hiddenMenuOpen ? <HiddenMenu onClose={() => setHiddenMenuOpen(false)} /> : null}
    </div>
  );
}
