import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  RING_GRACE_MS,
  classifyDue,
  nextFireAt,
  occurrenceAt,
  useAlarms,
  type Alarm,
} from './alarmStore';

const alarm = (over: Partial<Alarm> = {}): Alarm => ({
  id: 'x',
  hour: 7,
  minute: 0,
  label: 'テスト',
  repeatDays: [],
  enabled: true,
  lastFiredAt: null,
  snoozeUntil: null,
  ...over,
});

describe('nextFireAt', () => {
  it('1回だけ: 今日の時刻がまだなら今日', () => {
    const now = new Date(2026, 7, 3, 6, 0).getTime();
    expect(nextFireAt(alarm({ hour: 7, minute: 0 }), now)).toBe(
      new Date(2026, 7, 3, 7, 0).getTime(),
    );
  });

  it('1回だけ: 今日の時刻を過ぎていたら翌日(日跨ぎ)', () => {
    const now = new Date(2026, 7, 3, 8, 0).getTime();
    expect(nextFireAt(alarm({ hour: 7, minute: 0 }), now)).toBe(
      new Date(2026, 7, 4, 7, 0).getTime(),
    );
  });

  it('ちょうど同じ時刻は「今」を返す(境界)', () => {
    const now = new Date(2026, 7, 3, 7, 0).getTime();
    expect(nextFireAt(alarm({ hour: 7, minute: 0 }), now)).toBe(now);
  });

  it('曜日くり返し: 今日が対象曜日で時刻前ならまだ今日', () => {
    const now = new Date(2026, 7, 3, 6, 0);
    const result = nextFireAt(alarm({ hour: 7, minute: 0, repeatDays: [now.getDay()] }), now.getTime());
    expect(new Date(result).toDateString()).toBe(now.toDateString());
  });

  it('曜日くり返し: 一致する次の曜日まで進む', () => {
    const now = new Date(2026, 7, 3, 9, 0);
    const targetDow = (now.getDay() + 2) % 7; // 今日ではない、2日後の曜日だけ繰り返す
    const result = nextFireAt(alarm({ hour: 7, minute: 30, repeatDays: [targetDow] }), now.getTime());
    const resultDate = new Date(result);

    expect(resultDate.getDay()).toBe(targetDow);
    expect(resultDate.getHours()).toBe(7);
    expect(resultDate.getMinutes()).toBe(30);
    expect(resultDate.getTime()).toBeGreaterThan(now.getTime());
    expect(resultDate.getDate()).toBe(new Date(now.getTime() + 2 * 86_400_000).getDate());
  });

  it('曜日くり返し: 今日が対象曜日でも時刻を過ぎていたら次の一致日まで進む(最短1週間後)', () => {
    const now = new Date(2026, 7, 3, 9, 0);
    const result = nextFireAt(alarm({ hour: 7, minute: 0, repeatDays: [now.getDay()] }), now.getTime());
    const resultDate = new Date(result);
    expect(resultDate.getDate()).toBe(new Date(now.getTime() + 7 * 86_400_000).getDate());
  });
});

describe('classifyDue', () => {
  it('無効なら鳴らない', () => {
    const now = new Date(2026, 7, 3, 7, 0).getTime();
    expect(classifyDue(alarm({ hour: 7, minute: 0, enabled: false }), now)).toBe('none');
  });

  it('時刻前は鳴らない', () => {
    const now = new Date(2026, 7, 3, 6, 59).getTime();
    expect(classifyDue(alarm({ hour: 7, minute: 0 }), now)).toBe('none');
  });

  it('時刻ちょうど・猶予以内は ring', () => {
    const now = new Date(2026, 7, 3, 7, 0).getTime();
    expect(classifyDue(alarm({ hour: 7, minute: 0 }), now)).toBe('ring');
    expect(classifyDue(alarm({ hour: 7, minute: 0 }), now + RING_GRACE_MS)).toBe('ring');
  });

  it('猶予を超えて過ぎていたら missed', () => {
    const now = new Date(2026, 7, 3, 7, 0).getTime();
    expect(classifyDue(alarm({ hour: 7, minute: 0 }), now + RING_GRACE_MS + 1)).toBe('missed');
    // 何時間も前 — アプリを開いていなかった間に鳴るはずだったケース
    expect(classifyDue(alarm({ hour: 7, minute: 0 }), now + 3 * 3_600_000)).toBe('missed');
  });

  it('曜日が対象外なら鳴らない', () => {
    const now = new Date(2026, 7, 3, 7, 0);
    const otherDow = (now.getDay() + 1) % 7;
    expect(classifyDue(alarm({ hour: 7, minute: 0, repeatDays: [otherDow] }), now.getTime())).toBe(
      'none',
    );
  });

  it('すでにその回を確認済みなら鳴らない', () => {
    const today7am = new Date(2026, 7, 3, 7, 0).getTime();
    expect(classifyDue(alarm({ hour: 7, minute: 0, lastFiredAt: today7am }), today7am + 60_000)).toBe(
      'none',
    );
  });

  it('スヌーズ中は時刻を過ぎていても鳴らず、スヌーズ時刻が来たら鳴る', () => {
    const now = new Date(2026, 7, 3, 7, 0).getTime();
    const snoozeUntil = now + 5 * 60_000;
    expect(classifyDue(alarm({ hour: 7, minute: 0, snoozeUntil }), now + 60_000)).toBe('none');
    expect(classifyDue(alarm({ hour: 7, minute: 0, snoozeUntil }), snoozeUntil)).toBe('ring');
  });

  it('スヌーズ時刻を猶予より過ぎていたら missed', () => {
    const now = new Date(2026, 7, 3, 7, 0).getTime();
    const snoozeUntil = now + 5 * 60_000;
    expect(classifyDue(alarm({ hour: 7, minute: 0, snoozeUntil }), snoozeUntil + RING_GRACE_MS + 1)).toBe(
      'missed',
    );
  });

  it('読み込みタイミングに依存しない: 同じ alarm と同じ now なら常に同じ結果', () => {
    // IndexedDB からの復元が済む前/後のどちらで呼んでも判定がぶれないことの確認。
    const now = new Date(2026, 7, 3, 10, 0).getTime();
    const a = alarm({ hour: 7, minute: 0 });
    expect(classifyDue(a, now)).toBe(classifyDue(a, now));
    expect(classifyDue(a, now)).toBe('missed');
  });
});

describe('occurrenceAt', () => {
  it('その日の hour:minute の時刻を返す', () => {
    const now = new Date(2026, 7, 3, 10, 30).getTime();
    expect(occurrenceAt({ hour: 7, minute: 15 }, now)).toBe(new Date(2026, 7, 3, 7, 15).getTime());
  });
});

describe('useAlarms', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 7, 3, 6, 0));
    useAlarms.setState({ alarms: [], missed: [] });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('追加すると有効な状態で登録される。空ラベルは既定名になる', () => {
    useAlarms.getState().add({ hour: 7, minute: 30, label: '   ', repeatDays: [] });
    const [a] = useAlarms.getState().alarms;
    expect(a?.enabled).toBe(true);
    expect(a?.label).toBe('アラーム');
    expect(a?.lastFiredAt).toBeNull();
    expect(a?.snoozeUntil).toBeNull();
  });

  it('既に過ぎた時刻で追加しても、その場で見逃し扱いにはならない(今日はもう鳴らないだけ)', () => {
    // システム時刻は 6:00。5:00 のアラームを新規作成 = 今日の分はもう過ぎている。
    useAlarms.getState().add({ hour: 5, minute: 0, label: '', repeatDays: [] });
    const a = useAlarms.getState().alarms[0]!;

    expect(a.enabled).toBe(true);
    expect(a.lastFiredAt).not.toBeNull();
    expect(classifyDue(a, Date.now())).toBe('none');
  });

  it('曜日は重複を除き昇順に整列される', () => {
    useAlarms.getState().add({ hour: 7, minute: 0, label: '', repeatDays: [5, 1, 3, 1] });
    expect(useAlarms.getState().alarms[0]?.repeatDays).toEqual([1, 3, 5]);
  });

  it('トグルで有効/無効を切り替える。無効化するとスヌーズも解除される', () => {
    useAlarms.getState().add({ hour: 7, minute: 0, label: '', repeatDays: [] });
    const id = useAlarms.getState().alarms[0]!.id;
    useAlarms.getState().snooze(id, Date.now(), 5);

    useAlarms.getState().toggle(id);
    const a = useAlarms.getState().alarms[0]!;
    expect(a.enabled).toBe(false);
    expect(a.snoozeUntil).toBeNull();
  });

  it('スケジュールを変えずに編集しても発火履歴は残る(ラベルだけの変更)', () => {
    useAlarms.getState().add({ hour: 7, minute: 0, label: '元', repeatDays: [] });
    const id = useAlarms.getState().alarms[0]!.id;
    useAlarms.getState().dismiss(id, Date.now());
    expect(useAlarms.getState().alarms[0]?.lastFiredAt).not.toBeNull();

    useAlarms.getState().update(id, { hour: 7, minute: 0, label: '新', repeatDays: [] });
    const a = useAlarms.getState().alarms[0]!;
    expect(a.label).toBe('新');
    expect(a.lastFiredAt).not.toBeNull();
  });

  it('時刻を変えて編集すると発火履歴とスヌーズはリセットされる', () => {
    useAlarms.getState().add({ hour: 7, minute: 0, label: '', repeatDays: [] });
    const id = useAlarms.getState().alarms[0]!.id;
    useAlarms.getState().dismiss(id, Date.now());

    useAlarms.getState().update(id, { hour: 8, minute: 0, label: '', repeatDays: [] });
    const a = useAlarms.getState().alarms[0]!;
    expect(a.hour).toBe(8);
    expect(a.lastFiredAt).toBeNull();
  });

  it('停止(dismiss)するとその回を確認済みにし、1回だけのアラームは無効化する', () => {
    useAlarms.getState().add({ hour: 6, minute: 0, label: '', repeatDays: [] });
    const id = useAlarms.getState().alarms[0]!.id;
    vi.setSystemTime(new Date(2026, 7, 3, 6, 0, 1));
    useAlarms.getState().dismiss(id);
    const a = useAlarms.getState().alarms[0]!;
    expect(a.lastFiredAt).not.toBeNull();
    expect(a.snoozeUntil).toBeNull();
    expect(a.enabled).toBe(false);
  });

  it('曜日くり返しのアラームは停止しても有効なまま', () => {
    const dow = new Date().getDay();
    useAlarms.getState().add({ hour: 6, minute: 0, label: '', repeatDays: [dow] });
    const id = useAlarms.getState().alarms[0]!.id;
    useAlarms.getState().dismiss(id);
    expect(useAlarms.getState().alarms[0]?.enabled).toBe(true);
  });

  it('スヌーズすると指定分後に snoozeUntil が立つ', () => {
    useAlarms.getState().add({ hour: 6, minute: 0, label: '', repeatDays: [] });
    const id = useAlarms.getState().alarms[0]!.id;
    const now = Date.now();
    useAlarms.getState().snooze(id, now, 5);
    expect(useAlarms.getState().alarms[0]?.snoozeUntil).toBe(now + 5 * 60_000);
  });

  it('削除できる', () => {
    useAlarms.getState().add({ hour: 6, minute: 0, label: '', repeatDays: [] });
    useAlarms.getState().add({ hour: 7, minute: 0, label: '', repeatDays: [] });
    useAlarms.getState().remove(useAlarms.getState().alarms[0]!.id);
    expect(useAlarms.getState().alarms).toHaveLength(1);
  });

  it('見逃しの記録・上限20件・全消去', () => {
    for (let i = 0; i < 25; i++) {
      useAlarms.getState().addMissed({ id: `a${i}`, label: `アラーム${i}` }, Date.now());
    }
    expect(useAlarms.getState().missed).toHaveLength(20);
    expect(useAlarms.getState().missed[0]?.label).toBe('アラーム24');

    useAlarms.getState().clearMissed();
    expect(useAlarms.getState().missed).toHaveLength(0);
  });
});
