import { beforeEach, describe, expect, it } from 'vitest';
import {
  approxMonthlyTotalJpy,
  DEFAULT_RATES,
  daysUntilRenewal,
  formatDaysUntilRenewal,
  formatMoney,
  hasForeignCurrency,
  migrateSubscriptions,
  monthlyAmount,
  nextRenewal,
  sortSubs,
  totalsByCurrency,
  useSubscriptions,
  yearlyAmount,
  type SubItem,
} from './subscriptionsStore';

const sub = (over: Partial<SubItem> = {}): SubItem => ({
  id: 'x',
  name: 'テスト',
  emoji: '💳',
  amount: 1000,
  currency: 'JPY',
  cycle: 'monthly',
  billingDay: null,
  billingMonth: null,
  cancelUrl: null,
  verifiedOn: null,
  note: '',
  ...over,
});

describe('monthlyAmount / yearlyAmount', () => {
  it('月払いはそのまま、年額はその 12 倍', () => {
    const m = sub({ amount: 1200, cycle: 'monthly' });
    expect(monthlyAmount(m)).toBe(1200);
    expect(yearlyAmount(m)).toBe(14_400);
  });

  it('年払いは月額換算で 12 分の 1、年額はそのまま', () => {
    const y = sub({ amount: 12_000, cycle: 'yearly' });
    expect(monthlyAmount(y)).toBe(1000);
    expect(yearlyAmount(y)).toBe(12_000);
  });
});

describe('totalsByCurrency', () => {
  it('通貨ごとに月額・年額・件数を合計し、CURRENCIES の順で返す', () => {
    const items = [
      sub({ id: 'a', currency: 'USD', amount: 20, cycle: 'monthly' }),
      sub({ id: 'b', currency: 'JPY', amount: 1000, cycle: 'monthly' }),
      sub({ id: 'c', currency: 'JPY', amount: 12_000, cycle: 'yearly' }),
    ];
    const totals = totalsByCurrency(items);
    expect(totals.map((t) => t.currency)).toEqual(['JPY', 'USD']);

    const jpy = totals.find((t) => t.currency === 'JPY');
    expect(jpy).toMatchObject({ monthly: 2000, yearly: 24_000, count: 2 });

    const usd = totals.find((t) => t.currency === 'USD');
    expect(usd).toMatchObject({ monthly: 20, yearly: 240, count: 1 });
  });

  it('登録が無ければ空配列', () => {
    expect(totalsByCurrency([])).toEqual([]);
  });
});

describe('approxMonthlyTotalJpy', () => {
  it('利用者が渡したレートで JPY 換算して合算する', () => {
    const items = [
      sub({ currency: 'JPY', amount: 1000, cycle: 'monthly' }),
      sub({ currency: 'USD', amount: 20, cycle: 'monthly' }),
      sub({ currency: 'USD', amount: 120, cycle: 'yearly' }), // 月額 10 ドル
    ];
    const rates = { JPY: 1, USD: 150, EUR: 160 };
    // 1000 + 20*150 + 10*150 = 1000 + 3000 + 1500
    expect(approxMonthlyTotalJpy(items, rates)).toBe(5500);
  });

  it('レートが 0 の通貨は 0 円として扱う（無視ではなく寄与ゼロ）', () => {
    const items = [sub({ currency: 'EUR', amount: 9, cycle: 'monthly' })];
    expect(approxMonthlyTotalJpy(items, { JPY: 1, USD: 150, EUR: 0 })).toBe(0);
  });
});

describe('hasForeignCurrency', () => {
  it('JPY だけなら false、外貨が1件でもあれば true', () => {
    expect(hasForeignCurrency([sub({ currency: 'JPY' })])).toBe(false);
    expect(hasForeignCurrency([sub({ currency: 'JPY' }), sub({ currency: 'USD' })])).toBe(true);
    expect(hasForeignCurrency([])).toBe(false);
  });
});

describe('nextRenewal / daysUntilRenewal（月払い）', () => {
  it('課金日が今日なら 0 日', () => {
    const today = new Date(2026, 7, 15);
    expect(daysUntilRenewal(sub({ billingDay: 15 }), today)).toBe(0);
  });

  it('課金日が明日なら 1 日', () => {
    const today = new Date(2026, 7, 15);
    expect(daysUntilRenewal(sub({ billingDay: 16 }), today)).toBe(1);
  });

  it('今月の課金日を過ぎていたら翌月へ繰り越す', () => {
    const today = new Date(2026, 7, 20);
    expect(nextRenewal(sub({ billingDay: 15 }), today)).toEqual(new Date(2026, 8, 15));
  });

  it('課金日 31 は、平年 2 月では 28 日に丸める', () => {
    const today = new Date(2027, 1, 10); // 2027 年は平年
    expect(nextRenewal(sub({ billingDay: 31 }), today)).toEqual(new Date(2027, 1, 28));
    expect(daysUntilRenewal(sub({ billingDay: 31 }), today)).toBe(18);
  });

  it('課金日 31 は、うるう年 2 月では 29 日に丸める', () => {
    const today = new Date(2028, 1, 10); // 2028 年はうるう年
    expect(nextRenewal(sub({ billingDay: 31 }), today)).toEqual(new Date(2028, 1, 29));
  });

  it('年をまたぐ繰り越し（12 月に翌年 1 月分）', () => {
    const today = new Date(2026, 11, 20);
    expect(nextRenewal(sub({ billingDay: 5 }), today)).toEqual(new Date(2027, 0, 5));
  });

  it('課金日が未設定なら null', () => {
    expect(nextRenewal(sub({ billingDay: null }), new Date(2026, 7, 15))).toBeNull();
    expect(daysUntilRenewal(sub({ billingDay: null }), new Date(2026, 7, 15))).toBeNull();
  });
});

describe('nextRenewal（年払い）', () => {
  it('今年の課金月日がまだ来ていなければ今年', () => {
    const today = new Date(2026, 2, 1);
    const item = sub({ cycle: 'yearly', billingMonth: 8, billingDay: 15 });
    expect(nextRenewal(item, today)).toEqual(new Date(2026, 7, 15));
  });

  it('今年の課金月日を過ぎていたら翌年', () => {
    const today = new Date(2026, 8, 1);
    const item = sub({ cycle: 'yearly', billingMonth: 8, billingDay: 15 });
    expect(nextRenewal(item, today)).toEqual(new Date(2027, 7, 15));
  });

  it('2/29 の年払いは、平年なら 2/28 に丸める', () => {
    const today = new Date(2027, 0, 1); // 2027 年は平年
    const item = sub({ cycle: 'yearly', billingMonth: 2, billingDay: 29 });
    expect(nextRenewal(item, today)).toEqual(new Date(2027, 1, 28));
  });

  it('課金月が未設定なら null（年払いは月の指定が要る）', () => {
    const item = sub({ cycle: 'yearly', billingMonth: null, billingDay: 15 });
    expect(nextRenewal(item, new Date(2026, 0, 1))).toBeNull();
  });
});

describe('formatDaysUntilRenewal', () => {
  it('0 は「今日」、1 は「明日」、それ以外は「あとN日」', () => {
    expect(formatDaysUntilRenewal(0)).toBe('今日');
    expect(formatDaysUntilRenewal(1)).toBe('明日');
    expect(formatDaysUntilRenewal(7)).toBe('あと7日');
  });
});

describe('formatMoney', () => {
  it('JPY は小数を出さず、桁区切りを付ける', () => {
    expect(formatMoney(1234, 'JPY')).toBe('¥1,234');
  });

  it('USD は小数 2 桁', () => {
    expect(formatMoney(20, 'USD')).toBe('$20.00');
    expect(formatMoney(9.9, 'USD')).toBe('$9.90');
  });
});

describe('sortSubs', () => {
  it('更新日が近い順に並び、課金日未設定は末尾へ', () => {
    const today = new Date(2026, 7, 15);
    const soon = sub({ id: 'soon', name: 'B', billingDay: 18 }); // あと3日
    const later = sub({ id: 'later', name: 'A', billingDay: 25 }); // あと10日
    const noDay = sub({ id: 'noDay', name: 'C', billingDay: null });

    const sorted = sortSubs([noDay, later, soon], today).map((i) => i.id);
    expect(sorted).toEqual(['soon', 'later', 'noDay']);
  });

  it('更新日が同じなら名前順', () => {
    const today = new Date(2026, 7, 15);
    const zebra = sub({ id: 'zebra', name: 'ゼブラ', billingDay: 20 });
    const apple = sub({ id: 'apple', name: 'あっぷる', billingDay: 20 });
    expect(sortSubs([zebra, apple], today).map((i) => i.id)).toEqual(['apple', 'zebra']);
  });
});

describe('migrateSubscriptions', () => {
  it('version 1 のデータには verifiedOn: null と既定レートを補う', () => {
    const v1 = {
      items: [
        { id: 'a', name: 'X', emoji: '💳', amount: 100, currency: 'JPY', cycle: 'monthly' },
      ],
    };
    const out = migrateSubscriptions(v1, 1);
    expect(out.items[0]).toMatchObject({ id: 'a', verifiedOn: null });
    expect(out.rates).toEqual(DEFAULT_RATES);
  });

  it('既に verifiedOn を持つ項目は上書きしない', () => {
    const v1 = { items: [{ id: 'a', verifiedOn: '2026-08' }] };
    expect(migrateSubscriptions(v1, 1).items[0]?.verifiedOn).toBe('2026-08');
  });

  it('version 2 のデータにはレートだけ補い、JPY は 1 に矯正する', () => {
    const v2 = { items: [{ id: 'a', verifiedOn: null }], rates: { JPY: 999, USD: 140 } };
    const out = migrateSubscriptions(v2, 2);
    expect(out.rates.JPY).toBe(1);
    expect(out.rates.USD).toBe(140);
    expect(out.rates.EUR).toBe(DEFAULT_RATES.EUR);
  });

  it('version 3 以降はそのまま素通し', () => {
    const v3 = { items: [{ id: 'a', verifiedOn: null }], rates: { ...DEFAULT_RATES } };
    const out = migrateSubscriptions(v3, 3);
    expect(out.items).toBe(v3.items);
    expect(out.rates).toBe(v3.rates);
  });

  it('items が無い壊れたデータでも落ちない', () => {
    expect(() => migrateSubscriptions({}, 1)).not.toThrow();
  });
});

describe('useSubscriptions', () => {
  beforeEach(() => {
    useSubscriptions.setState({ items: [], rates: { ...DEFAULT_RATES } });
  });

  it('setRate は外貨レートを更新する', () => {
    useSubscriptions.getState().setRate('USD', 148.5);
    expect(useSubscriptions.getState().rates.USD).toBe(148.5);
  });

  it('setRate は JPY を変えない・0以下や非数を無視する', () => {
    useSubscriptions.getState().setRate('JPY', 2);
    expect(useSubscriptions.getState().rates.JPY).toBe(1);

    useSubscriptions.getState().setRate('USD', 0);
    useSubscriptions.getState().setRate('USD', Number.NaN);
    expect(useSubscriptions.getState().rates.USD).toBe(DEFAULT_RATES.USD);
  });

  const input = (over: Partial<SubItem> = {}) => ({
    name: 'Netflix',
    emoji: '📺',
    amount: 1490,
    currency: 'JPY' as const,
    cycle: 'monthly' as const,
    billingDay: 10,
    billingMonth: null,
    cancelUrl: null,
    verifiedOn: null,
    note: '',
    ...over,
  });

  it('追加すると正規化して登録される', () => {
    useSubscriptions.getState().add(input({ name: '  ', emoji: '  ', billingDay: 99 }));
    const [i] = useSubscriptions.getState().items;
    expect(i?.name).toBe('サブスク');
    expect(i?.emoji).toBe('💳');
    expect(i?.billingDay).toBeNull(); // 99 は範囲外
  });

  it('金額が 0 以下なら追加しない', () => {
    useSubscriptions.getState().add(input({ amount: 0 }));
    expect(useSubscriptions.getState().items).toHaveLength(0);
  });

  it('月払いに切り替えたら billingMonth は保存しない', () => {
    useSubscriptions.getState().add(input({ cycle: 'monthly', billingMonth: 6 }));
    expect(useSubscriptions.getState().items[0]?.billingMonth).toBeNull();
  });

  it('URL はスキームを補い、別スキームは弾く', () => {
    useSubscriptions.getState().add(input({ cancelUrl: 'example.com/account' }));
    expect(useSubscriptions.getState().items[0]?.cancelUrl).toBe('https://example.com/account');

    useSubscriptions.setState({ items: [] });
    useSubscriptions.getState().add(input({ cancelUrl: 'javascript:alert(1)' }));
    expect(useSubscriptions.getState().items[0]?.cancelUrl).toBeNull();
  });

  it('verifiedOn は YYYY-MM のときだけ保持し、URL が無ければ捨てる', () => {
    useSubscriptions.getState().add(input({ cancelUrl: 'https://example.com', verifiedOn: '2026-08' }));
    expect(useSubscriptions.getState().items[0]?.verifiedOn).toBe('2026-08');

    useSubscriptions.setState({ items: [] });
    useSubscriptions.getState().add(input({ cancelUrl: null, verifiedOn: '2026-08' }));
    expect(useSubscriptions.getState().items[0]?.verifiedOn).toBeNull();

    useSubscriptions.setState({ items: [] });
    useSubscriptions.getState().add(input({ cancelUrl: 'https://example.com', verifiedOn: 'おかしな値' }));
    expect(useSubscriptions.getState().items[0]?.verifiedOn).toBeNull();
  });

  it('編集・削除できる', () => {
    useSubscriptions.getState().add(input({ name: '元' }));
    const id = useSubscriptions.getState().items[0]!.id;
    useSubscriptions.getState().update(id, input({ name: '新', amount: 2000 }));
    expect(useSubscriptions.getState().items[0]).toMatchObject({ name: '新', amount: 2000 });

    useSubscriptions.getState().remove(id);
    expect(useSubscriptions.getState().items).toHaveLength(0);
  });
});
