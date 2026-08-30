import { create } from 'zustand';
import { persisted } from '@/shared/storage/persist';

/**
 * サブスク管理。登録中の定期購読（subscription）を1か所にまとめ、
 * 月額合計と「次の更新まであと何日」、解約ページへの導線を持つ。
 *
 * 決めごと:
 * - **通貨はサブスクごとに保持する。** AI 系のサービスはドル建てが多く、円に
 *   まとめると勝手な為替レートで嘘の数字を出すことになるため。合計は通貨ごとに
 *   出す。1本の概算合算は、利用者が自分で決めたレートを渡したときだけ計算する
 *   （`approxMonthlyTotalJpy`）。
 * - **次の更新日は課金日から計算する。** `nextBillingDate` のような可変の日付を
 *   持たせて繰り越すと、アプリを開かないと更新されない。課金日（1–31）と
 *   年払いの課金月（1–12）だけ持ち、表示のたびに計算する。
 * - **月末に足りない日は、その月の最終日に丸める。** 実際の請求も 31 日課金の
 *   サービスは 2 月 28/29 日に請求する（記念日カウントダウンは JS の自然な
 *   繰り上がりで 3/1 にする方針だが、請求の実態はこちら）。
 * - 日数の差は `Date.UTC` で作った通し番号どうしの引き算で求める（ミリ秒差を
 *   24 時間で割ると夏時間の切り替わる日にズレる）。
 */

export type BillingCycle = 'monthly' | 'yearly';

export type Currency = 'JPY' | 'USD' | 'EUR';

/** 通貨の表示順・選択肢の並び。 */
export const CURRENCIES: Currency[] = ['JPY', 'USD', 'EUR'];

/** 「1 通貨あたりの円」。JPY は必ず 1。利用者が設定画面で調整する。 */
export type RateMap = Record<Currency, number>;

/**
 * 初期レート。**正確な相場ではなく編集の出発点**。為替 API は使わない
 * （このアプリは天気予報以外サーバーに触れない方針）。利用者が自分の感覚で
 * 直すことを前提に、2026 年時点のおおよその値を置いておく。
 */
export const DEFAULT_RATES: RateMap = { JPY: 1, USD: 150, EUR: 165 };

export const CURRENCY_LABEL: Record<Currency, string> = {
  JPY: '円',
  USD: 'ドル',
  EUR: 'ユーロ',
};

const CURRENCY_SYMBOL: Record<Currency, string> = {
  JPY: '¥',
  USD: '$',
  EUR: '€',
};

export type SubItem = {
  id: string;
  name: string;
  emoji: string;
  /** その通貨単位での金額（JPY は円、USD はドル）。0 より大きい。 */
  amount: number;
  currency: Currency;
  cycle: BillingCycle;
  /** 課金日（1–31）。null なら更新日を表示しない。月末超過は各月の最終日に丸める。 */
  billingDay: number | null;
  /** 年払いの課金月（1–12）。`cycle === 'yearly'` のときだけ使う。 */
  billingMonth: number | null;
  /** 解約・管理ページの URL。null なら「公式ページを開く」を出さない。 */
  cancelUrl: string | null;
  /**
   * `cancelUrl` をプリセットから入れたときの確認年月（YYYY-MM）。手入力・編集した
   * URL には付かない（null）。UI に「いつ時点の情報か」を出すために持つ。
   */
  verifiedOn: string | null;
  /** 自由記述メモ（プラン名など）。 */
  note: string;
};

export type SubInput = {
  name: string;
  emoji: string;
  amount: number;
  currency: Currency;
  cycle: BillingCycle;
  billingDay: number | null;
  billingMonth: number | null;
  cancelUrl: string | null;
  verifiedOn: string | null;
  note: string;
};

// ---- 純関数（React も IndexedDB も無しでテストできる） ----

/** 月額換算（その通貨単位のまま）。年払いは 12 で割る。 */
export function monthlyAmount(item: Pick<SubItem, 'amount' | 'cycle'>): number {
  return item.cycle === 'yearly' ? item.amount / 12 : item.amount;
}

/** 年額換算（その通貨単位のまま）。月払いは 12 倍。 */
export function yearlyAmount(item: Pick<SubItem, 'amount' | 'cycle'>): number {
  return item.cycle === 'yearly' ? item.amount : item.amount * 12;
}

export type CurrencyTotal = {
  currency: Currency;
  monthly: number;
  yearly: number;
  count: number;
};

/** 通貨ごとに月額・年額を合計する。登録のある通貨だけ `CURRENCIES` の順で返す。 */
export function totalsByCurrency(items: SubItem[]): CurrencyTotal[] {
  return CURRENCIES.map((currency) => {
    const inCurrency = items.filter((i) => i.currency === currency);
    return {
      currency,
      monthly: inCurrency.reduce((sum, i) => sum + monthlyAmount(i), 0),
      yearly: inCurrency.reduce((sum, i) => sum + yearlyAmount(i), 0),
      count: inCurrency.length,
    };
  }).filter((total) => total.count > 0);
}

/**
 * 為替レートで概算の月額合計（JPY 換算）を出す。
 *
 * `rates` は「1 通貨あたりの円」。`JPY` は 1。利用者が自分で入れたレートを渡す
 * 前提で、勝手な既定値は持たない（この関数を呼ぶ側がレートを用意する）。
 */
export function approxMonthlyTotalJpy(items: SubItem[], rates: RateMap): number {
  return items.reduce((sum, i) => sum + monthlyAmount(i) * (rates[i.currency] ?? 0), 0);
}

/** JPY 以外の通貨のサブスクが1件でもあるか（概算合算を出す意味があるか）。 */
export function hasForeignCurrency(items: SubItem[]): boolean {
  return items.some((i) => i.currency !== 'JPY');
}

/** その年その月の日数（month1 は 1 始まり）。 */
function daysInMonth(year: number, month1: number): number {
  return new Date(year, month1, 0).getDate();
}

/** day を「その月に存在する最大の日」に丸める（31 → 2 月なら 28/29）。 */
function clampDay(year: number, month1: number, day: number): number {
  return Math.min(day, daysInMonth(year, month1));
}

/** ローカル日付だけの通し番号（時刻は見ない）。夏時間の 23/25 時間日でもズレない。 */
function dayNumber(date: Date): number {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000;
}

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/**
 * 次回の更新日。`billingDay` が無ければ null。
 *
 * - monthly: 今月の課金日（月末超過は最終日に丸め）。それが今日より前なら翌月。
 * - yearly: `billingMonth` の課金日。今年のそれが今日より前なら翌年。
 *   `billingMonth` が無ければ null（年払いは月の指定が要る）。
 */
export function nextRenewal(
  item: Pick<SubItem, 'cycle' | 'billingDay' | 'billingMonth'>,
  today: Date = new Date(),
): Date | null {
  if (item.billingDay == null) return null;
  const from = startOfDay(today);

  if (item.cycle === 'monthly') {
    for (let offset = 0; offset <= 1; offset++) {
      const monthIndex = from.getMonth() + offset;
      const year = from.getFullYear() + Math.floor(monthIndex / 12);
      const month1 = (((monthIndex % 12) + 12) % 12) + 1;
      const candidate = new Date(year, month1 - 1, clampDay(year, month1, item.billingDay));
      if (dayNumber(candidate) >= dayNumber(from)) return candidate;
    }
    return null;
  }

  if (item.billingMonth == null) return null;
  for (let offset = 0; offset <= 1; offset++) {
    const year = from.getFullYear() + offset;
    const candidate = new Date(
      year,
      item.billingMonth - 1,
      clampDay(year, item.billingMonth, item.billingDay),
    );
    if (dayNumber(candidate) >= dayNumber(from)) return candidate;
  }
  return null;
}

/** 次の更新まであと何日（0 以上）。課金日が無ければ null。 */
export function daysUntilRenewal(
  item: Pick<SubItem, 'cycle' | 'billingDay' | 'billingMonth'>,
  today: Date = new Date(),
): number | null {
  const next = nextRenewal(item, today);
  if (!next) return null;
  return dayNumber(next) - dayNumber(startOfDay(today));
}

export function formatDaysUntilRenewal(days: number): string {
  if (days === 0) return '今日';
  if (days === 1) return '明日';
  return `あと${days}日`;
}

/** 金額の表示。JPY は整数、その他は小数 2 桁。 */
export function formatMoney(amount: number, currency: Currency): string {
  const digits = currency === 'JPY' ? 0 : 2;
  const rounded = amount.toLocaleString('ja-JP', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
  return `${CURRENCY_SYMBOL[currency]}${rounded}`;
}

/** 更新日が近い順。課金日未設定は末尾へ送り、その中では名前順。 */
export function sortSubs(items: SubItem[], today: Date = new Date()): SubItem[] {
  return [...items].sort((a, b) => {
    const da = daysUntilRenewal(a, today);
    const db = daysUntilRenewal(b, today);
    if (da == null && db == null) return a.name.localeCompare(b.name, 'ja');
    if (da == null) return 1;
    if (db == null) return -1;
    if (da !== db) return da - db;
    return a.name.localeCompare(b.name, 'ja');
  });
}

// ---- ストア ----

function newId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `s${Date.now()}${Math.random().toString(36).slice(2)}`;
}

function normalizeName(name: string): string {
  return name.trim() || 'サブスク';
}

function normalizeEmoji(emoji: string): string {
  return emoji.trim() || '💳';
}

function normalizeAmount(amount: number): number {
  return Number.isFinite(amount) && amount > 0 ? amount : 0;
}

function normalizeDay(day: number | null): number | null {
  if (day == null || !Number.isFinite(day)) return null;
  const d = Math.floor(day);
  return d >= 1 && d <= 31 ? d : null;
}

function normalizeMonth(month: number | null): number | null {
  if (month == null || !Number.isFinite(month)) return null;
  const m = Math.floor(month);
  return m >= 1 && m <= 12 ? m : null;
}

/** http(s) の URL だけ通す。スキームが無ければ https:// を補う。 */
function normalizeUrl(url: string | null): string | null {
  if (url == null) return null;
  const trimmed = url.trim();
  if (trimmed === '') return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed)) return null; // 別スキーム（javascript: など）は弾く
  return `https://${trimmed}`;
}

/** YYYY-MM 形式だけ通す。 */
function normalizeVerifiedOn(value: string | null): string | null {
  if (value == null) return null;
  return /^\d{4}-\d{2}$/.test(value.trim()) ? value.trim() : null;
}

function buildItem(input: SubInput): Omit<SubItem, 'id'> {
  const cancelUrl = normalizeUrl(input.cancelUrl);
  return {
    name: normalizeName(input.name),
    emoji: normalizeEmoji(input.emoji),
    amount: normalizeAmount(input.amount),
    currency: input.currency,
    cycle: input.cycle,
    billingDay: normalizeDay(input.billingDay),
    billingMonth: input.cycle === 'yearly' ? normalizeMonth(input.billingMonth) : null,
    cancelUrl,
    // URL が無ければ確認年月も持たない。
    verifiedOn: cancelUrl ? normalizeVerifiedOn(input.verifiedOn) : null,
    note: input.note.trim(),
  };
}

export type SubscriptionsState = {
  items: SubItem[];
  /** 概算合算に使う「1 通貨あたりの円」。JPY は 1 に固定。 */
  rates: RateMap;
  add: (input: SubInput) => void;
  update: (id: string, input: SubInput) => void;
  remove: (id: string) => void;
  /** レートを1通貨だけ更新する。JPY は変えられない。正の有限数以外は無視。 */
  setRate: (currency: Currency, value: number) => void;
};

/**
 * 永続化データの移行。**累積的に**適用する（version をまたいだ古いデータも
 * 最新形へ引き上げる）。
 * - version 2: `verifiedOn`（解約 URL の確認年月）を項目に追加（T-854）。
 * - version 3: `rates`（概算合算の為替レート）を追加（T-855）。
 */
export function migrateSubscriptions(persisted: unknown, version: number): SubscriptionsState {
  const state = { ...(persisted as Partial<SubscriptionsState>) };

  if (version < 2 && Array.isArray(state.items)) {
    state.items = state.items.map((i) => ({ ...i, verifiedOn: i.verifiedOn ?? null })) as SubItem[];
  }
  if (version < 3) {
    state.rates = { ...DEFAULT_RATES, ...(state.rates ?? {}), JPY: 1 };
  }

  return state as SubscriptionsState;
}

export const useSubscriptions = create<SubscriptionsState>()(
  persisted<SubscriptionsState>(
    (set, get) => ({
      items: [],
      rates: { ...DEFAULT_RATES },

      add: (input) => {
        if (normalizeAmount(input.amount) === 0) return;
        set({ items: [...get().items, { id: newId(), ...buildItem(input) }] });
      },

      update: (id, input) => {
        if (normalizeAmount(input.amount) === 0) return;
        set({
          items: get().items.map((i) => (i.id === id ? { id, ...buildItem(input) } : i)),
        });
      },

      remove: (id) => set({ items: get().items.filter((i) => i.id !== id) }),

      setRate: (currency, value) => {
        if (currency === 'JPY') return;
        if (!Number.isFinite(value) || value <= 0) return;
        set({ rates: { ...get().rates, [currency]: value } });
      },
    }),
    {
      featureId: 'subscriptions',
      version: 3,
      migrate: migrateSubscriptions,
      partialize: (s) => ({ items: s.items, rates: s.rates }),
    },
  ),
);
