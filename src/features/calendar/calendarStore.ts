import { create } from 'zustand';
import { persisted } from '@/shared/storage/persist';

/**
 * カレンダー(T-201: 月表示 + T-202: 予定)。
 *
 * 日付キーは**ローカル時刻の `YYYY-MM-DD` 文字列**で持つ。`toISOString()` は UTC に
 * 寄るので使わない(日本時間の深夜に前日の日付になる)。
 *
 * 祝日は「固定日 + ハッピーマンデー(第n月曜) + 春分/秋分(近似式) + 振替休日」を
 * 計算で持つ。外部 API は呼ばない。
 */

export type CalendarSettings = {
  /** 週の開始曜日。0=日曜, 1=月曜。 */
  weekStart: 0 | 1;
};

export const DEFAULT_CALENDAR_SETTINGS: CalendarSettings = { weekStart: 0 };

export type CalendarEvent = {
  id: string;
  /** YYYY-MM-DD。 */
  date: string;
  allDay: boolean;
  /** HH:mm。終日なら無い。 */
  startTime?: string;
  endTime?: string;
  title: string;
  note?: string;
};

export type CalendarEventInput = {
  date: string;
  allDay: boolean;
  startTime: string;
  endTime: string;
  title: string;
  note: string;
};

export type CalendarState = {
  settings: CalendarSettings;
  events: CalendarEvent[];
  updateSettings: (patch: Partial<CalendarSettings>) => void;
  add: (input: CalendarEventInput) => void;
  update: (id: string, input: CalendarEventInput) => void;
  remove: (id: string) => void;
};

// ---- 日付キー ----

export function dateKey(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/** `Date` からローカル時刻の日付キーを作る。`toISOString()` は使わない。 */
export function dateKeyOf(date: Date): string {
  return dateKey(date.getFullYear(), date.getMonth() + 1, date.getDate());
}

// ---- 月グリッド ----

export type CalendarCell = {
  /** 前月/翌月の埋めマスは null。 */
  date: string | null;
};

/**
 * 月グリッドを**常に42マス(6週間ぶん)**で返す。
 * 月によって行数を変えると、月を移動するたびに画面の高さが変わってしまうため。
 */
export function monthGrid(year: number, month: number, weekStart: 0 | 1 = 0): CalendarCell[] {
  const firstWeekday = new Date(year, month - 1, 1).getDay();
  const leading = (firstWeekday - weekStart + 7) % 7;
  const daysInMonth = new Date(year, month, 0).getDate();

  const cells: CalendarCell[] = [];
  for (let i = 0; i < leading; i++) cells.push({ date: null });
  for (let d = 1; d <= daysInMonth; d++) cells.push({ date: dateKey(year, month, d) });
  while (cells.length < 42) cells.push({ date: null });
  return cells;
}

export const WEEKDAY_LABELS_SUN_START = ['日', '月', '火', '水', '木', '金', '土'] as const;

/** 週の開始に合わせた曜日ラベル。 */
export function weekdayLabels(weekStart: 0 | 1): readonly string[] {
  return weekStart === 0
    ? WEEKDAY_LABELS_SUN_START
    : [...WEEKDAY_LABELS_SUN_START.slice(1), WEEKDAY_LABELS_SUN_START[0]];
}

// ---- 祝日 ----

export type Holiday = { date: string; name: string };

/**
 * 春分の日(3月)。近似式(有効範囲 1980〜2099年)。
 * `Math.floor` の整数部だけを使うので、係数がズレていれば
 * 120年ぶんの範囲外(19〜22日)に必ずどこかではみ出す→テストで検出できる。
 */
export function springEquinoxDay(year: number): number {
  return Math.floor(20.8431 + 0.242194 * (year - 1980)) - Math.floor((year - 1980) / 4);
}

/** 秋分の日(9月)。同上、有効範囲 1980〜2099年。 */
export function autumnEquinoxDay(year: number): number {
  return Math.floor(23.2488 + 0.242194 * (year - 1980)) - Math.floor((year - 1980) / 4);
}

/** `year`年`month`月の第`nth`◯曜日(weekday: 0=日〜6=土)の日にち。 */
function nthWeekdayOfMonth(year: number, month: number, weekday: number, nth: number): number {
  const firstWeekday = new Date(year, month - 1, 1).getDay();
  const offset = (weekday - firstWeekday + 7) % 7;
  return 1 + offset + (nth - 1) * 7;
}

/**
 * 固定日・ハッピーマンデー・春分秋分だけの祝日(振替休日を含まない)。
 *
 * **対象は2020年以降の現行法**(天皇誕生日=2/23、山の日=8/11 など)。
 * 2020・2021年はオリンピック特措法で海の日・山の日・スポーツの日の日付が
 * 一時的に変更されていたが、その例外は再現しない(恒久法どおりの日付を返す)。
 */
export function baseHolidays(year: number): Holiday[] {
  const list: Holiday[] = [
    { date: dateKey(year, 1, 1), name: '元日' },
    { date: dateKey(year, 1, nthWeekdayOfMonth(year, 1, 1, 2)), name: '成人の日' },
    { date: dateKey(year, 2, 11), name: '建国記念の日' },
    { date: dateKey(year, 2, 23), name: '天皇誕生日' },
    { date: dateKey(year, 3, springEquinoxDay(year)), name: '春分の日' },
    { date: dateKey(year, 4, 29), name: '昭和の日' },
    { date: dateKey(year, 5, 3), name: '憲法記念日' },
    { date: dateKey(year, 5, 4), name: 'みどりの日' },
    { date: dateKey(year, 5, 5), name: 'こどもの日' },
    { date: dateKey(year, 7, nthWeekdayOfMonth(year, 7, 1, 3)), name: '海の日' },
    { date: dateKey(year, 8, 11), name: '山の日' },
    { date: dateKey(year, 9, nthWeekdayOfMonth(year, 9, 1, 3)), name: '敬老の日' },
    { date: dateKey(year, 9, autumnEquinoxDay(year)), name: '秋分の日' },
    { date: dateKey(year, 10, nthWeekdayOfMonth(year, 10, 1, 2)), name: 'スポーツの日' },
    { date: dateKey(year, 11, 3), name: '文化の日' },
    { date: dateKey(year, 11, 23), name: '勤労感謝の日' },
  ];
  return list.sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * 振替休日を追加する(祝日が日曜なら、祝日でない直後の日を振替休日にする)。
 * ゴールデンウィークのように翌日以降も祝日が続く場合は、その先まで送る。
 *
 * **「国民の休日」(祝日に挟まれた平日)は実装しない**(シルバーウィークのみに
 * 関わる稀なケースのため。将来必要になったら別タスクで相談)。
 */
export function withSubstitutes(base: Holiday[]): Holiday[] {
  const byDate = new Map(base.map((h) => [h.date, h.name] as const));
  const extra: Holiday[] = [];

  for (const h of base) {
    const [y, m, d] = h.date.split('-').map(Number) as [number, number, number];
    const date = new Date(y, m - 1, d);
    if (date.getDay() !== 0) continue;

    const next = new Date(date);
    let key: string;
    do {
      next.setDate(next.getDate() + 1);
      key = dateKeyOf(next);
    } while (byDate.has(key));

    extra.push({ date: key, name: '振替休日' });
    // 同じループ内で後続の判定にも反映させる(祝日が連続する年境界などの安全策)。
    byDate.set(key, '振替休日');
  }

  return [...base, ...extra].sort((a, b) => a.date.localeCompare(b.date));
}

/** その年の祝日(振替休日を含む)を `日付キー → 名前` で引けるようにしたもの。 */
export function holidaysOf(year: number): Map<string, string> {
  return new Map(withSubstitutes(baseHolidays(year)).map((h) => [h.date, h.name]));
}

// ---- 予定 ----

/** 指定した日の予定。終日を先に、時刻指定は開始時刻の昇順で並べる。 */
export function eventsOn(events: CalendarEvent[], date: string): CalendarEvent[] {
  return events
    .filter((e) => e.date === date)
    .sort((a, b) => {
      if (a.allDay !== b.allDay) return a.allDay ? -1 : 1;
      return (a.startTime ?? '').localeCompare(b.startTime ?? '');
    });
}

/** 予定がある日付キーの集合。グリッドのドット表示に使う。 */
export function datesWithEvents(events: CalendarEvent[]): Set<string> {
  return new Set(events.map((e) => e.date));
}

/** `HH:mm` を分に変換する。 */
function minutesOf(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}

/**
 * 次の予定(現在時刻以降で最も近いもの)。無ければ null(T-601)。
 *
 * 終日予定は当日いっぱい「次の予定」として扱う(23:59まで有効)。
 * 今日の時刻指定予定は、開始時刻を過ぎていれば除外する。
 */
export function nextUpcomingEvent(events: CalendarEvent[], now: Date = new Date()): CalendarEvent | null {
  const todayKey = dateKeyOf(now);
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  const upcoming = events.filter((e) => {
    if (e.date !== todayKey) return e.date > todayKey;
    if (e.allDay) return true;
    return minutesOf(e.startTime ?? '00:00') >= nowMinutes;
  });

  upcoming.sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    if (a.allDay !== b.allDay) return a.allDay ? -1 : 1;
    return (a.startTime ?? '').localeCompare(b.startTime ?? '');
  });

  return upcoming[0] ?? null;
}

function newId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `e${Date.now()}${Math.random().toString(36).slice(2)}`;
}

function buildEvent(id: string, input: CalendarEventInput): CalendarEvent | null {
  if (input.date.trim() === '' || input.title.trim() === '') return null;
  return {
    id,
    date: input.date,
    allDay: input.allDay,
    title: input.title.trim(),
    ...(!input.allDay && input.startTime.trim() ? { startTime: input.startTime.trim() } : {}),
    ...(!input.allDay && input.endTime.trim() ? { endTime: input.endTime.trim() } : {}),
    ...(input.note.trim() ? { note: input.note.trim() } : {}),
  };
}

export const useCalendar = create<CalendarState>()(
  persisted<CalendarState>(
    (set, get) => ({
      settings: DEFAULT_CALENDAR_SETTINGS,
      events: [],

      updateSettings: (patch) => set({ settings: { ...get().settings, ...patch } }),

      add: (input) => {
        const item = buildEvent(newId(), input);
        if (!item) return;
        set({ events: [...get().events, item] });
      },

      update: (id, input) => {
        const current = get().events.find((e) => e.id === id);
        if (!current) return;
        const next = buildEvent(id, input);
        if (!next) return;
        set({ events: get().events.map((e) => (e.id === id ? next : e)) });
      },

      remove: (id) => set({ events: get().events.filter((e) => e.id !== id) }),
    }),
    {
      featureId: 'calendar',
      version: 1,
      // events を追加(T-202)。zustand の persist はデフォルトで浅いマージ
      // (`{ ...currentState, ...persistedState }`)なので、古い保存データに
      // events が無くても初期値の `events: []` がそのまま使われる。
      // version は上げない(フィールド追加だけなのでマイグレーション不要)。
      partialize: (s) => ({ settings: s.settings, events: s.events }),
    },
  ),
);
