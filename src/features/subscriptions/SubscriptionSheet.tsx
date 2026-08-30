import { useMemo, useState } from 'react';
import { Button } from '@/shared/ui/Button';
import {
  PRESET_CATEGORY_LABEL,
  PRESET_CATEGORY_ORDER,
  searchPresets,
  type PresetCategory,
  type SubscriptionPreset,
} from './subscriptionPresets';
import {
  CURRENCIES,
  CURRENCY_LABEL,
  formatMoney,
  type BillingCycle,
  type Currency,
  type SubInput,
  type SubItem,
} from './subscriptionsStore';
import styles from './SubscriptionSheet.module.css';

type Props = {
  /** 未指定なら追加モード。指定すると編集モードで初期値を出す。 */
  initial?: SubItem;
  onSave: (input: SubInput) => void;
  onDelete?: () => void;
  onClose: () => void;
};

const DAYS = Array.from({ length: 31 }, (_, i) => i + 1);
const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);

/** サブスクの追加・編集シート。 */
export function SubscriptionSheet({ initial, onSave, onDelete, onClose }: Props) {
  const [emoji, setEmoji] = useState(initial?.emoji ?? '💳');
  const [name, setName] = useState(initial?.name ?? '');
  const [amount, setAmount] = useState(initial ? String(initial.amount) : '');
  const [currency, setCurrency] = useState<Currency>(initial?.currency ?? 'JPY');
  const [cycle, setCycle] = useState<BillingCycle>(initial?.cycle ?? 'monthly');
  const [billingDay, setBillingDay] = useState(
    initial?.billingDay != null ? String(initial.billingDay) : '',
  );
  const [billingMonth, setBillingMonth] = useState(
    initial?.billingMonth != null ? String(initial.billingMonth) : '',
  );
  const [cancelUrl, setCancelUrl] = useState(initial?.cancelUrl ?? '');
  // プリセット由来の URL のときだけ確認年月が付く。手入力すると外れる。
  const [verifiedOn, setVerifiedOn] = useState<string | null>(initial?.verifiedOn ?? null);
  const [note, setNote] = useState(initial?.note ?? '');

  const [pickerOpen, setPickerOpen] = useState(false);
  const [presetQuery, setPresetQuery] = useState('');
  const [presetCat, setPresetCat] = useState<PresetCategory | 'all'>('all');

  const presetHits = useMemo(
    () => searchPresets(presetQuery, presetCat === 'all' ? undefined : presetCat),
    [presetQuery, presetCat],
  );

  const amountNum = Number(amount);
  const canSave = name.trim() !== '' && Number.isFinite(amountNum) && amountNum > 0;

  const applyPreset = (p: SubscriptionPreset) => {
    setEmoji(p.emoji);
    setName(p.name);
    setAmount(String(p.defaultPrice));
    setCurrency(p.defaultCurrency);
    setCycle(p.defaultCycle);
    setCancelUrl(p.cancelUrl ?? '');
    setVerifiedOn(p.verifiedOn);
    setPickerOpen(false);
  };

  const handleUrlChange = (value: string) => {
    setCancelUrl(value);
    setVerifiedOn(null); // 手で触った URL は「確認済み」ではなくなる。
  };

  const handleSave = () => {
    onSave({
      name,
      emoji,
      amount: amountNum,
      currency,
      cycle,
      billingDay: billingDay === '' ? null : Number(billingDay),
      billingMonth: billingMonth === '' ? null : Number(billingMonth),
      cancelUrl: cancelUrl.trim() === '' ? null : cancelUrl,
      verifiedOn,
      note,
    });
  };

  return (
    <div className={styles.backdrop} onClick={onClose}>
      <div
        className={styles.sheet}
        role="dialog"
        aria-modal="true"
        aria-label={initial ? 'サブスクを編集' : 'サブスクを追加'}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className={styles.title}>{initial ? 'サブスクを編集' : 'サブスクを追加'}</h2>

        {!initial ? (
          <div className={styles.field}>
            <button
              type="button"
              className={styles.presetToggle}
              aria-expanded={pickerOpen}
              onClick={() => setPickerOpen((v) => !v)}
              data-testid="subscription-preset-toggle"
            >
              {pickerOpen ? '▲ プリセットを閉じる' : '▼ プリセットから選ぶ'}
            </button>

            {pickerOpen ? (
              <div className={styles.picker}>
                <input
                  type="text"
                  className={styles.textInput}
                  value={presetQuery}
                  onChange={(e) => setPresetQuery(e.target.value)}
                  placeholder="サービス名で検索"
                  aria-label="プリセットを検索"
                  data-testid="subscription-preset-search"
                />
                <div className={styles.chips}>
                  <button
                    type="button"
                    className={styles.chip}
                    aria-pressed={presetCat === 'all'}
                    onClick={() => setPresetCat('all')}
                  >
                    すべて
                  </button>
                  {PRESET_CATEGORY_ORDER.map((c) => (
                    <button
                      key={c}
                      type="button"
                      className={styles.chip}
                      aria-pressed={presetCat === c}
                      onClick={() => setPresetCat(c)}
                    >
                      {PRESET_CATEGORY_LABEL[c]}
                    </button>
                  ))}
                </div>
                <ul className={styles.presetList} data-testid="subscription-preset-list">
                  {presetHits.map((p) => (
                    <li key={p.id}>
                      <button
                        type="button"
                        className={styles.presetItem}
                        onClick={() => applyPreset(p)}
                        data-testid={`subscription-preset-${p.id}`}
                      >
                        <span className={styles.presetEmoji} aria-hidden="true">
                          {p.emoji}
                        </span>
                        <span className={styles.presetName}>{p.name}</span>
                        <span className={styles.presetTag}>
                          {formatMoney(p.defaultPrice, p.defaultCurrency)}/
                          {p.defaultCycle === 'yearly' ? '年' : '月'}
                          {p.cancelUrl ? ' ・ URL' : ''}
                        </span>
                      </button>
                    </li>
                  ))}
                  {presetHits.length === 0 ? (
                    <li className={styles.presetEmpty}>
                      見つかりません。下の欄に直接入力してください。
                    </li>
                  ) : null}
                </ul>
              </div>
            ) : null}
          </div>
        ) : null}

        <div className={styles.field}>
          <span className={styles.fieldLabel}>絵文字・サービス名</span>
          <div className={styles.row}>
            <input
              type="text"
              className={styles.emojiInput}
              value={emoji}
              onChange={(e) => setEmoji(e.target.value)}
              aria-label="絵文字"
              data-testid="subscription-emoji-input"
            />
            <input
              type="text"
              className={styles.textInput}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Netflix など"
              aria-label="サービス名"
              data-testid="subscription-name-input"
            />
          </div>
        </div>

        <div className={styles.field}>
          <span className={styles.fieldLabel}>料金</span>
          <div className={styles.row}>
            <input
              type="text"
              inputMode="decimal"
              className={styles.textInput}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="1000"
              aria-label="料金"
              data-testid="subscription-amount-input"
            />
            <select
              className={styles.select}
              value={currency}
              onChange={(e) => setCurrency(e.target.value as Currency)}
              aria-label="通貨"
              data-testid="subscription-currency-select"
            >
              {CURRENCIES.map((c) => (
                <option key={c} value={c}>
                  {c}（{CURRENCY_LABEL[c]}）
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className={styles.field}>
          <span className={styles.fieldLabel}>課金サイクル</span>
          <div className={styles.segmented} role="group" aria-label="課金サイクル">
            <button
              type="button"
              className={styles.segBtn}
              aria-pressed={cycle === 'monthly'}
              onClick={() => setCycle('monthly')}
              data-testid="subscription-cycle-monthly"
            >
              月額
            </button>
            <button
              type="button"
              className={styles.segBtn}
              aria-pressed={cycle === 'yearly'}
              onClick={() => setCycle('yearly')}
              data-testid="subscription-cycle-yearly"
            >
              年額
            </button>
          </div>
        </div>

        <div className={styles.field}>
          <span className={styles.fieldLabel}>課金日（任意）</span>
          <div className={styles.row}>
            {cycle === 'yearly' ? (
              <select
                className={styles.select}
                value={billingMonth}
                onChange={(e) => setBillingMonth(e.target.value)}
                aria-label="課金月"
                data-testid="subscription-month-select"
              >
                <option value="">月</option>
                {MONTHS.map((m) => (
                  <option key={m} value={m}>
                    {m}月
                  </option>
                ))}
              </select>
            ) : null}
            <select
              className={styles.select}
              value={billingDay}
              onChange={(e) => setBillingDay(e.target.value)}
              aria-label="課金日"
              data-testid="subscription-day-select"
            >
              <option value="">日を選ぶ</option>
              {DAYS.map((d) => (
                <option key={d} value={d}>
                  {d}日
                </option>
              ))}
            </select>
          </div>
          <p className={styles.hint}>
            入れると「更新まであと◯日」を表示します。その月に無い日（31 日など）は、その月の最終日として扱います。
          </p>
        </div>

        <label className={styles.field}>
          <span className={styles.fieldLabel}>解約・管理ページの URL（任意）</span>
          <input
            type="url"
            inputMode="url"
            className={styles.textInput}
            value={cancelUrl}
            onChange={(e) => handleUrlChange(e.target.value)}
            placeholder="https://..."
            aria-label="解約・管理ページの URL"
            data-testid="subscription-url-input"
          />
          {initial?.cancelUrl ? (
            <a
              className={styles.openLink}
              href={initial.cancelUrl}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="subscription-open-link"
            >
              公式ページを開く ↗
            </a>
          ) : null}
          {verifiedOn ? (
            <p className={styles.hint} data-testid="subscription-verified-note">
              このURLは {verifiedOn} 時点でプリセットに登録したものです。変わっていたら書き換えてください。
            </p>
          ) : null}
        </label>

        <label className={styles.field}>
          <span className={styles.fieldLabel}>メモ（任意）</span>
          <input
            type="text"
            className={styles.textInput}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="プラン名など"
            aria-label="メモ"
            data-testid="subscription-note-input"
          />
        </label>

        <div className={styles.actions}>
          <Button
            variant="primary"
            block
            onClick={handleSave}
            disabled={!canSave}
            data-testid="subscription-save"
          >
            保存
          </Button>
          <div className={styles.actionRow}>
            <Button onClick={onClose}>キャンセル</Button>
            {onDelete ? (
              <Button variant="danger" onClick={onDelete}>
                削除
              </Button>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
