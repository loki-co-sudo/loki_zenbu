import { Suspense } from 'react';
import { useParams } from 'react-router-dom';
import { getTool } from '@/features/registry';
import { useFavorites } from '@/app/favorites';
import { ToolScreen } from '@/app/layout/ToolScreen';
import { EmptyState } from '@/shared/ui/EmptyState';
import styles from './ToolRoute.module.css';

/**
 * `/t/:toolId` の受け口。registry を引いてガワとお気に入りボタンを付け、
 * 中身だけを遅延読み込みする。ツールを増やすときここを編集する必要はない。
 */
export function ToolRoute() {
  const { toolId } = useParams();
  const tool = getTool(toolId);
  const isFav = useFavorites((s) => s.ids.includes(toolId ?? ''));
  const toggle = useFavorites((s) => s.toggle);

  if (!tool || tool.status !== 'ready' || !tool.component) {
    return (
      <ToolScreen title="見つかりません">
        <EmptyState
          icon="🔍"
          title="このツールはまだありません"
          hint="ホームから使えるツールを選んでください。"
        />
      </ToolScreen>
    );
  }

  const Body = tool.component;

  return (
    <ToolScreen
      title={tool.name}
      action={
        <button
          type="button"
          className={styles.star}
          aria-pressed={isFav}
          aria-label={isFav ? 'お気に入りから外す' : 'お気に入りに追加'}
          onClick={() => toggle(tool.id)}
        >
          {isFav ? '★' : '☆'}
        </button>
      }
    >
      <Suspense fallback={<div className={styles.loading}>読み込み中…</div>}>
        <Body />
      </Suspense>
    </ToolScreen>
  );
}
