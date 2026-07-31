import { READY_TOOLS } from '@/features/registry';
import { useFavorites } from '@/app/favorites';
import { EmptyState } from '@/shared/ui/EmptyState';
import { ToolGrid } from './ToolGrid';
import styles from './HomePage.module.css';

export function FavoritesPage() {
  const ids = useFavorites((s) => s.ids);
  const tools = READY_TOOLS.filter((t) => ids.includes(t.id));

  return (
    <div className={styles.page}>
      <h1 className={styles.logo}>お気に入り</h1>
      {tools.length === 0 ? (
        <EmptyState
          icon="⭐"
          title="まだお気に入りがありません"
          hint="各ツールの画面右上の ☆ を押すと、ここに並びます。"
        />
      ) : (
        <ToolGrid tools={tools} />
      )}
    </div>
  );
}
