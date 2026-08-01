import { useMemo, useState } from 'react';
import { useTicker } from '@/shared/time/useTicker';
import { Button } from '@/shared/ui/Button';
import { EmptyState } from '@/shared/ui/EmptyState';
import { HydrationPending } from '@/shared/ui/HydrationPending';
import { useHydrated } from '@/shared/storage/persist';
import { CountdownSheet } from './CountdownSheet';
import {
  daysUntil,
  formatDaysUntil,
  sortCountdowns,
  useCountdowns,
  type CountdownInput,
} from './countdownStore';
import styles from './CountdownPage.module.css';

function formatDateJa(dateStr: string): string {
  const [, m, d] = dateStr.split('-').map(Number);
  return `${m}月${d}日`;
}

export default function CountdownPage() {
  const { items, add, update, remove } = useCountdowns();
  const [sheet, setSheet] = useState<'none' | 'new' | string>('none');

  // 日数の表示なので秒単位の追随は要らない。日付が変わった瞬間だけ拾えれば十分。
  const now = useTicker(60_000, items.length > 0);
  const today = useMemo(() => new Date(now), [now]);

  const sorted = useMemo(() => sortCountdowns(items, today), [items, today]);
  const editing = sheet !== 'none' && sheet !== 'new' ? items.find((i) => i.id === sheet) : undefined;

  const handleSave = (input: CountdownInput) => {
    if (editing) update(editing.id, input);
    else add(input);
    setSheet('none');
  };

  const hydrated = useHydrated(useCountdowns);
  if (!hydrated) return <HydrationPending />;

  return (
    <div className={styles.page}>
      {sorted.length === 0 ? (
        <EmptyState icon="🎉" title="記念日はまだありません" hint="下から追加してください。" />
      ) : (
        <ul className={styles.list} data-testid="countdown-list">
          {sorted.map((i) => {
            const days = daysUntil(i, today);
            const isPast = days < 0;
            const isToday = days === 0;
            return (
              <li key={i.id}>
                <button
                  type="button"
                  className={`${styles.card} ${isPast ? styles.past : ''} ${isToday ? styles.today : ''}`}
                  onClick={() => setSheet(i.id)}
                  data-testid="countdown-card"
                >
                  <span className={styles.emoji} aria-hidden="true">
                    {i.emoji}
                  </span>
                  <span className={styles.info}>
                    <span className={styles.itemTitle}>{i.title}</span>
                    <span className={styles.date}>
                      {formatDateJa(i.date)}
                      {i.repeatYearly ? '(毎年)' : ''}
                    </span>
                  </span>
                  <span className={styles.remaining} data-testid="countdown-remaining">
                    {formatDaysUntil(days)}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <Button variant="primary" block onClick={() => setSheet('new')} data-testid="countdown-add">
        + 記念日を追加
      </Button>

      {sheet !== 'none' ? (
        <CountdownSheet
          {...(editing ? { initial: editing } : {})}
          onSave={handleSave}
          {...(editing
            ? {
                onDelete: () => {
                  remove(editing.id);
                  setSheet('none');
                },
              }
            : {})}
          onClose={() => setSheet('none')}
        />
      ) : null}
    </div>
  );
}
