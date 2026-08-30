import { useMemo, useState } from 'react';
import { useTicker } from '@/shared/time/useTicker';
import { Button } from '@/shared/ui/Button';
import { EmptyState } from '@/shared/ui/EmptyState';
import { HydrationPending } from '@/shared/ui/HydrationPending';
import { useHydrated } from '@/shared/storage/persist';
import { SubscriptionSheet } from './SubscriptionSheet';
import {
  approxMonthlyTotalJpy,
  CURRENCIES,
  CURRENCY_LABEL,
  daysUntilRenewal,
  formatDaysUntilRenewal,
  formatMoney,
  hasForeignCurrency,
  monthlyAmount,
  sortSubs,
  totalsByCurrency,
  useSubscriptions,
  type Currency,
  type SubInput,
} from './subscriptionsStore';
import styles from './SubscriptionsPage.module.css';

export default function SubscriptionsPage() {
  const { items, rates, add, update, remove, setRate } = useSubscriptions();
  const [sheet, setSheet] = useState<'none' | 'new' | string>('none');
  const [rateOpen, setRateOpen] = useState(false);
  const [rateDraft, setRateDraft] = useState<Partial<Record<Currency, string>>>({});

  // 日数の表示なので秒単位の追随は不要。日付が変わった瞬間だけ拾えれば十分。
  const now = useTicker(60_000, items.length > 0);
  const today = useMemo(() => new Date(now), [now]);

  const sorted = useMemo(() => sortSubs(items, today), [items, today]);
  const totals = useMemo(() => totalsByCurrency(items), [items]);
  const showApprox = useMemo(() => hasForeignCurrency(items), [items]);
  const approx = useMemo(() => approxMonthlyTotalJpy(items, rates), [items, rates]);
  const foreignInUse = useMemo(
    () => CURRENCIES.filter((c) => c !== 'JPY' && items.some((i) => i.currency === c)),
    [items],
  );

  const editing =
    sheet !== 'none' && sheet !== 'new' ? items.find((i) => i.id === sheet) : undefined;

  const handleSave = (input: SubInput) => {
    if (editing) update(editing.id, input);
    else add(input);
    setSheet('none');
  };

  const handleRateChange = (currency: Currency, raw: string) => {
    setRateDraft((d) => ({ ...d, [currency]: raw }));
    const n = Number(raw);
    if (Number.isFinite(n) && n > 0) setRate(currency, n);
  };

  // 空欄や 0 のまま離れたら、実際に使われているレートの表示へ戻す
  // （概算合計の隣に「0」が残る＝静かな嘘、を防ぐ。NumberField の blur コミットと同じ考え方）。
  const handleRateBlur = (currency: Currency) => {
    const n = Number(rateDraft[currency]);
    if (!Number.isFinite(n) || n <= 0) {
      setRateDraft((d) => {
        const next = { ...d };
        delete next[currency];
        return next;
      });
    }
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

          {showApprox ? (
            <>
              <div className={styles.approxRow}>
                <span className={styles.approxLabel}>概算合計</span>
                <span className={styles.approxValue} data-testid="subscriptions-approx">
                  ≈ {formatMoney(approx, 'JPY')} / 月
                </span>
              </div>
              <button
                type="button"
                className={styles.rateToggle}
                aria-expanded={rateOpen}
                onClick={() => setRateOpen((v) => !v)}
                data-testid="subscriptions-rate-toggle"
              >
                {rateOpen ? '▲ 為替レートを閉じる' : '▼ 為替レートを調整'}
              </button>
              {rateOpen ? (
                <div className={styles.rateEditor}>
                  <p className={styles.rateHint}>
                    1 通貨あたりの円。為替は取得しないので、自分の感覚で調整してください。
                  </p>
                  {foreignInUse.map((c) => (
                    <label key={c} className={styles.rateField}>
                      <span className={styles.rateLabel}>
                        1 {c}（{CURRENCY_LABEL[c]}）= ¥
                      </span>
                      <input
                        type="text"
                        inputMode="decimal"
                        className={styles.rateInput}
                        value={rateDraft[c] ?? String(rates[c])}
                        onChange={(e) => handleRateChange(c, e.target.value)}
                        onBlur={() => handleRateBlur(c)}
                        aria-label={`1 ${c} あたりの円`}
                        data-testid={`subscription-rate-${c}`}
                      />
                    </label>
                  ))}
                </div>
              ) : null}
            </>
          ) : null}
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
