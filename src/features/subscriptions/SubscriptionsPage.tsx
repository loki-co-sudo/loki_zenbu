import { useMemo, useState } from 'react';
import { useTicker } from '@/shared/time/useTicker';
import { Button } from '@/shared/ui/Button';
import { EmptyState } from '@/shared/ui/EmptyState';
import { HydrationPending } from '@/shared/ui/HydrationPending';
import { useHydrated } from '@/shared/storage/persist';
import { SubscriptionSheet } from './SubscriptionSheet';
import {
  daysUntilRenewal,
  formatDaysUntilRenewal,
  formatMoney,
  monthlyAmount,
  sortSubs,
  totalsByCurrency,
  useSubscriptions,
  type SubInput,
} from './subscriptionsStore';
import styles from './SubscriptionsPage.module.css';

export default function SubscriptionsPage() {
  const { items, add, update, remove } = useSubscriptions();
  const [sheet, setSheet] = useState<'none' | 'new' | string>('none');

  // 日数の表示なので秒単位の追随は不要。日付が変わった瞬間だけ拾えれば十分。
  const now = useTicker(60_000, items.length > 0);
  const today = useMemo(() => new Date(now), [now]);

  const sorted = useMemo(() => sortSubs(items, today), [items, today]);
  const totals = useMemo(() => totalsByCurrency(items), [items]);
  const editing =
    sheet !== 'none' && sheet !== 'new' ? items.find((i) => i.id === sheet) : undefined;

  const handleSave = (input: SubInput) => {
    if (editing) update(editing.id, input);
    else add(input);
    setSheet('none');
  };

  const hydrated = useHydrated(useSubscriptions);
  if (!hydrated) return <HydrationPending />;

  return (
    <div className={styles.page}>
      {totals.length > 0 ? (
        <div className={styles.totals} data-testid="subscriptions-totals">
          {totals.map((t) => (
            <div key={t.currency} className={styles.totalRow}>
              <span className={styles.totalMonthly}>{formatMoney(t.monthly, t.currency)}</span>
              <span className={styles.totalUnit}>/ 月</span>
              <span className={styles.totalSub}>
                年 {formatMoney(t.yearly, t.currency)}・{t.count}件
              </span>
            </div>
          ))}
        </div>
      ) : null}

      {sorted.length === 0 ? (
        <EmptyState
          icon="💳"
          title="登録中のサブスクはありません"
          hint="下のボタンから追加してください。"
        />
      ) : (
        <ul className={styles.list} data-testid="subscriptions-list">
          {sorted.map((i) => {
            const days = daysUntilRenewal(i, today);
            return (
              <li key={i.id}>
                <button
                  type="button"
                  className={styles.card}
                  onClick={() => setSheet(i.id)}
                  data-testid="subscription-card"
                >
                  <span className={styles.emoji} aria-hidden="true">
                    {i.emoji}
                  </span>
                  <span className={styles.info}>
                    <span className={styles.name}>{i.name}</span>
                    <span className={styles.meta}>
                      {formatMoney(i.amount, i.currency)} / {i.cycle === 'yearly' ? '年' : '月'}
                      {days != null ? ` ・ 更新 ${formatDaysUntilRenewal(days)}` : ''}
                    </span>
                  </span>
                  <span className={styles.monthly} data-testid="subscription-monthly">
                    {formatMoney(monthlyAmount(i), i.currency)}
                    <span className={styles.monthlyUnit}>/月</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <Button
        variant="primary"
        block
        onClick={() => setSheet('new')}
        data-testid="subscription-add"
      >
        ＋ サブスクを追加
      </Button>

      {sheet !== 'none' ? (
        <SubscriptionSheet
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
