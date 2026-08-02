import { beforeEach, describe, expect, it } from 'vitest';
import {
  autumnEquinoxDay,
  baseHolidays,
  dateKey,
  dateKeyOf,
  datesWithEvents,
  eventsOn,
  holidaysOf,
  monthGrid,
  nextUpcomingEvent,
  springEquinoxDay,
  useCalendar,
  weekdayLabels,
  withSubstitutes,
  type CalendarEvent,
  type CalendarEventInput,
} from './calendarStore';

describe('dateKey / dateKeyOf', () => {
  it('ゼロ埋めした YYYY-MM-DD を作る', () => {
    expect(dateKey(2026, 1, 5)).toBe('2026-01-05');
    expect(dateKey(2026, 12, 31)).toBe('2026-12-31');
  });

  it('toISOString() を使わず、ローカル時刻の日付から作る', () => {
    expect(dateKeyOf(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
  });
});

describe('monthGrid', () => {
  it('常に42マス(6週間ぶん)を返す', () => {
    expect(monthGrid(2026, 8).length).toBe(42);
    expect(monthGrid(2026, 2).length).toBe(42); // 2月(28日)でも42
  });

  it('2026年8月1日は土曜日を起点に、日曜始まりなら6マスの空きができる', () => {
    // 手計算に頼らず、実際の曜日をその場で確認してから期待値を作る。
    expect(new Date(2026, 7, 1).getDay()).toBe(6); // 土曜

    const grid = monthGrid(2026, 8, 0);
    expect(grid.slice(0, 6).every((c) => c.date === null)).toBe(true);
    expect(grid[6]?.date).toBe('2026-08-01');
    expect(grid[36]?.date).toBe('2026-08-31'); // 6(空き)+31日分-1
    expect(grid.slice(37).every((c) => c.date === null)).toBe(true);
  });

  it('月曜始まりだと空きマスが1つ減る', () => {
    const grid = monthGrid(2026, 8, 1);
    expect(grid.slice(0, 5).every((c) => c.date === null)).toBe(true);
    expect(grid[5]?.date).toBe('2026-08-01');
  });
});

describe('weekdayLabels', () => {
  it('日曜始まりと月曜始まりで並びが変わる', () => {
    expect(weekdayLabels(0)).toEqual(['日', '月', '火', '水', '木', '金', '土']);
    expect(weekdayLabels(1)).toEqual(['月', '火', '水', '木', '金', '土', '日']);
  });
});

describe('springEquinoxDay / autumnEquinoxDay', () => {
  it('120年ぶん(1980〜2099)すべてで妥当な範囲(春分19〜22日・秋分21〜24日)に収まる', () => {
    for (let year = 1980; year <= 2099; year++) {
      const spring = springEquinoxDay(year);
      const autumn = autumnEquinoxDay(year);
      expect(spring, `${year}年の春分`).toBeGreaterThanOrEqual(19);
      expect(spring, `${year}年の春分`).toBeLessThanOrEqual(22);
      expect(autumn, `${year}年の秋分`).toBeGreaterThanOrEqual(21);
      expect(autumn, `${year}年の秋分`).toBeLessThanOrEqual(24);
    }
  });

  it('2024年は春分3/20・秋分9/22(通常の3/21・9/23と違う年なので取り違えを検出できる)', () => {
    expect(springEquinoxDay(2024)).toBe(20);
    expect(autumnEquinoxDay(2024)).toBe(22);
  });

  it('2023年は春分3/21・秋分9/23(こちらは通常どおりの年)', () => {
    expect(springEquinoxDay(2023)).toBe(21);
    expect(autumnEquinoxDay(2023)).toBe(23);
  });
});

describe('baseHolidays', () => {
  it('固定日の祝日を含む', () => {
    const holidays = baseHolidays(2026);
    const names = holidays.map((h) => h.name);
    expect(names).toContain('元日');
    expect(holidays.find((h) => h.name === '元日')?.date).toBe('2026-01-01');
  });

  it('ハッピーマンデー(成人の日=1月第2月曜)を第2月曜として計算する', () => {
    const holidays = baseHolidays(2026);
    const seijin = holidays.find((h) => h.name === '成人の日');
    expect(seijin).toBeDefined();
    const [y, m, d] = seijin!.date.split('-').map(Number);
    const date = new Date(y!, m! - 1, d);
    expect(date.getDay()).toBe(1); // 月曜
    expect(d).toBeGreaterThanOrEqual(8);
    expect(d).toBeLessThanOrEqual(14); // 第2月曜は8〜14日のどこか
  });

  it('日付順に並んでいる', () => {
    const dates = baseHolidays(2026).map((h) => h.date);
    const sorted = [...dates].sort();
    expect(dates).toEqual(sorted);
  });
});

describe('withSubstitutes (振替休日)', () => {
  it('祝日が日曜なら、祝日でない直後の日が振替休日になる(2024年建国記念の日で検証)', () => {
    // 2024-02-11 が日曜であることをその場で確認してから検証する。
    expect(new Date(2024, 1, 11).getDay()).toBe(0);

    const holidays = withSubstitutes(baseHolidays(2024));
    const substitute = holidays.find((h) => h.date === '2024-02-12');
    expect(substitute?.name).toBe('振替休日');
  });

  it('ゴールデンウィークで祝日が連続していても、祝日でない日まで正しく送る(2026年5/3が日曜)', () => {
    // 5/3(日, 憲法記念日) → 5/4(月, みどりの日=祝日) → 5/5(火, こどもの日=祝日) →
    // 5/6(水, 祝日でない) が振替休日になるはず。「翌日=月曜」に決め打ちしていないかの検証。
    expect(new Date(2026, 4, 3).getDay()).toBe(0);

    const holidays = withSubstitutes(baseHolidays(2026));
    expect(holidays.some((h) => h.date === '2026-05-04' && h.name !== '振替休日')).toBe(true);
    expect(holidays.some((h) => h.date === '2026-05-05' && h.name !== '振替休日')).toBe(true);

    const substitute = holidays.find((h) => h.date === '2026-05-06');
    expect(substitute?.name).toBe('振替休日');
    // 5/7 に誤って振替が付いていないこと
    expect(holidays.some((h) => h.date === '2026-05-07')).toBe(false);
  });
});

describe('holidaysOf', () => {
  it('日付キーで名前を引ける', () => {
    const holidays = holidaysOf(2026);
    expect(holidays.get('2026-01-01')).toBe('元日');
  });
});

const event = (over: Partial<CalendarEvent> = {}): CalendarEvent => ({
  id: 'x',
  date: '2026-08-15',
  allDay: true,
  title: 'テスト',
  ...over,
});

describe('eventsOn', () => {
  it('指定した日の予定だけを返す', () => {
    const events = [event({ id: 'a', date: '2026-08-15' }), event({ id: 'b', date: '2026-08-16' })];
    expect(eventsOn(events, '2026-08-15').map((e) => e.id)).toEqual(['a']);
  });

  it('終日を先に、時刻指定は開始時刻の昇順で並べる', () => {
    const events = [
      event({ id: 'late', allDay: false, startTime: '15:00' }),
      event({ id: 'early', allDay: false, startTime: '09:00' }),
      event({ id: 'allday', allDay: true }),
    ];
    expect(eventsOn(events, '2026-08-15').map((e) => e.id)).toEqual(['allday', 'early', 'late']);
  });
});

describe('datesWithEvents', () => {
  it('予定がある日付の集合を作る(重複は1つにまとまる)', () => {
    const events = [
      event({ id: 'a', date: '2026-08-15' }),
      event({ id: 'b', date: '2026-08-15' }),
      event({ id: 'c', date: '2026-08-20' }),
    ];
    expect(datesWithEvents(events)).toEqual(new Set(['2026-08-15', '2026-08-20']));
  });
});

describe('nextUpcomingEvent', () => {
  const now = new Date(2026, 7, 15, 10, 30); // 2026-08-15 10:30

  it('今日のこれからの時刻指定予定を選ぶ(過ぎたものは除外)', () => {
    const events = [
      event({ id: 'past', date: '2026-08-15', allDay: false, startTime: '09:00' }),
      event({ id: 'future', date: '2026-08-15', allDay: false, startTime: '15:00' }),
    ];
    expect(nextUpcomingEvent(events, now)?.id).toBe('future');
  });

  it('終日予定は当日いっぱい「次の予定」として扱う', () => {
    const events = [event({ id: 'allday', date: '2026-08-15', allDay: true })];
    expect(nextUpcomingEvent(events, now)?.id).toBe('allday');
  });

  it('今日より先の予定の中では最も近い日を選ぶ', () => {
    const events = [
      event({ id: 'far', date: '2026-08-20', allDay: true }),
      event({ id: 'near', date: '2026-08-16', allDay: true }),
    ];
    expect(nextUpcomingEvent(events, now)?.id).toBe('near');
  });

  it('過去の予定しか無ければ null', () => {
    const events = [event({ id: 'gone', date: '2026-08-14', allDay: true })];
    expect(nextUpcomingEvent(events, now)).toBeNull();
  });

  it('予定が無ければ null', () => {
    expect(nextUpcomingEvent([], now)).toBeNull();
  });
});

const input = (over: Partial<CalendarEventInput> = {}): CalendarEventInput => ({
  date: '2026-08-15',
  allDay: true,
  startTime: '',
  endTime: '',
  title: 'テスト',
  note: '',
  ...over,
});

describe('useCalendar (予定のCRUD)', () => {
  beforeEach(() => {
    useCalendar.setState({ events: [] });
  });

  it('追加できる。空の時刻/メモは省いて保存する(exactOptionalPropertyTypes 対策)', () => {
    useCalendar.getState().add(input());
    const [e] = useCalendar.getState().events;
    expect(e?.title).toBe('テスト');
    expect(e).not.toHaveProperty('startTime');
    expect(e).not.toHaveProperty('note');
  });

  it('終日でなければ時刻を保存する', () => {
    useCalendar.getState().add(input({ allDay: false, startTime: '09:00', endTime: '10:00' }));
    const [e] = useCalendar.getState().events;
    expect(e?.startTime).toBe('09:00');
    expect(e?.endTime).toBe('10:00');
  });

  it('日付が空、またはタイトルが空なら追加しない', () => {
    useCalendar.getState().add(input({ date: '' }));
    useCalendar.getState().add(input({ title: '  ' }));
    expect(useCalendar.getState().events).toHaveLength(0);
  });

  it('編集できる', () => {
    useCalendar.getState().add(input({ title: '元' }));
    const id = useCalendar.getState().events[0]!.id;
    useCalendar.getState().update(id, input({ title: '新', date: '2026-08-20' }));

    const e = useCalendar.getState().events[0]!;
    expect(e.title).toBe('新');
    expect(e.date).toBe('2026-08-20');
  });

  it('削除できる', () => {
    useCalendar.getState().add(input({ title: 'a' }));
    useCalendar.getState().add(input({ title: 'b' }));
    const id = useCalendar.getState().events[0]!.id;
    useCalendar.getState().remove(id);

    expect(useCalendar.getState().events).toHaveLength(1);
    expect(useCalendar.getState().events[0]?.title).toBe('b');
  });
});
