import { useMemo, useState } from 'react';
import {
  CATEGORY_LABEL,
  CATEGORY_ORDER,
  PLANNED_TOOLS,
  READY_TOOLS,
  searchTools,
} from '@/features/registry';
import { ToolGrid } from './ToolGrid';
import styles from './HomePage.module.css';

export function HomePage() {
  const [query, setQuery] = useState('');

  const ready = useMemo(() => searchTools(query, READY_TOOLS), [query]);
  const planned = useMemo(() => searchTools(query, PLANNED_TOOLS), [query]);

  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <h1 className={styles.logo}>ぜんぶ</h1>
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

      {CATEGORY_ORDER.map((cat) => {
        const tools = ready.filter((t) => t.category === cat);
        if (tools.length === 0) return null;
        return (
          <section key={cat} className={styles.section}>
            <h2 className={styles.sectionTitle}>{CATEGORY_LABEL[cat]}</h2>
            <ToolGrid tools={tools} />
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
    </div>
  );
}
