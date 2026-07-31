import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_SETTINGS,
  completedTodayCount,
  isFinished,
  isRunning,
  nextPhase,
  phaseDurationMs,
  remainingOf,
  usePomodoro,
  type PomodoroSettings,
} from './pomodoroStore';

describe('phaseDurationMs', () => {
  it('設定の分数をミリ秒に変換する', () => {
    const s: PomodoroSettings = { focusMin: 25, shortBreakMin: 5, longBreakMin: 15, setsUntilLongBreak: 4 };
    expect(phaseDurationMs('focus', s)).toBe(25 * 60_000);
    expect(phaseDurationMs('shortBreak', s)).toBe(5 * 60_000);
    expect(phaseDurationMs('longBreak', s)).toBe(15 * 60_000);
  });
});

describe('nextPhase', () => {
  it('4セット目の作業の後は長休憩になる(既定の4セットごと)', () => {
    let phase: 'focus' | 'shortBreak' | 'longBreak' = 'focus';
    let sets = 0;
    const order: string[] = [];

    for (let i = 0; i < 8; i++) {
      const result = nextPhase(phase, sets, 4);
      order.push(result.phase);
      phase = result.phase;
      sets = result.completedSets;
    }

    // 作業→小休憩→作業→小休憩→作業→小休憩→作業→長休憩→作業→...
    expect(order).toEqual([
      'shortBreak',
      'focus',
      'shortBreak',
      'focus',
      'shortBreak',
      'focus',
      'longBreak',
      'focus',
    ]);
  });

  it('長休憩の後はセット数が0に戻る', () => {
    const result = nextPhase('longBreak', 4, 4);
    expect(result).toEqual({ phase: 'focus', completedSets: 0 });
  });

  it('小休憩の後は作業に戻り、セット数は維持される', () => {
    const result = nextPhase('shortBreak', 2, 4);
    expect(result).toEqual({ phase: 'focus', completedSets: 2 });
  });

  it('長休憩までのセット数を変えると、それに応じて長休憩に切り替わる', () => {
    expect(nextPhase('focus', 1, 2)).toEqual({ phase: 'longBreak', completedSets: 2 });
  });
});

describe('isRunning / isFinished', () => {
  it('endAt があれば動作中、無ければ停止中', () => {
    expect(isRunning({ endAt: 1000 })).toBe(true);
    expect(isRunning({ endAt: null })).toBe(false);
  });

  it('終了予定時刻ちょうどで終了とみなす', () => {
    expect(isFinished({ endAt: 5000 }, 4999)).toBe(false);
    expect(isFinished({ endAt: 5000 }, 5000)).toBe(true);
    expect(isFinished({ endAt: null }, 999_999)).toBe(false);
  });
});

describe('remainingOf', () => {
  const settings = DEFAULT_SETTINGS;

  it('動作中は endAt との差', () => {
    expect(remainingOf({ phase: 'focus', endAt: 10_000, remainingMs: 0 }, settings, 3000)).toBe(7000);
  });

  it('停止中は退避した残りを返す', () => {
    expect(remainingOf({ phase: 'focus', endAt: null, remainingMs: 4200 }, settings, 0)).toBe(4200);
  });

  it('停止中の値がフェーズの満タンを超えていたら切り詰める(復元ズレの防御)', () => {
    const over = phaseDurationMs('shortBreak', settings) + 999_999;
    expect(remainingOf({ phase: 'shortBreak', endAt: null, remainingMs: over }, settings)).toBe(
      phaseDurationMs('shortBreak', settings),
    );
  });
});

describe('completedTodayCount', () => {
  it('lastDate が今日なら記録値をそのまま返す', () => {
    const now = new Date(2026, 7, 3, 10, 0).getTime();
    expect(completedTodayCount({ completedToday: 3, lastDate: '2026-08-03' }, now)).toBe(3);
  });

  it('日付が変わっていれば0として扱う(書き込みはしない、表示専用)', () => {
    const now = new Date(2026, 7, 4, 0, 30).getTime();
    expect(completedTodayCount({ completedToday: 3, lastDate: '2026-08-03' }, now)).toBe(0);
  });
});

describe('usePomodoro', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 7, 3, 9, 0));
    usePomodoro.setState({
      phase: 'focus',
      endAt: null,
      remainingMs: phaseDurationMs('focus', DEFAULT_SETTINGS),
      completedSets: 0,
      completedToday: 0,
      lastDate: '',
      settings: DEFAULT_SETTINGS,
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('開始すると endAt がセットされる', () => {
    usePomodoro.getState().start();
    expect(usePomodoro.getState().endAt).toBe(Date.now() + 25 * 60_000);
  });

  it('二重に開始しても endAt は変わらない', () => {
    usePomodoro.getState().start();
    const first = usePomodoro.getState().endAt;
    vi.setSystemTime(Date.now() + 1000);
    usePomodoro.getState().start();
    expect(usePomodoro.getState().endAt).toBe(first);
  });

  it('一時停止すると残りが退避され、時間が飛んでも変わらない', () => {
    usePomodoro.getState().start();
    vi.setSystemTime(Date.now() + 60_000);
    usePomodoro.getState().pause();
    expect(usePomodoro.getState().remainingMs).toBe(24 * 60_000);

    vi.setSystemTime(Date.now() + 999_999);
    expect(usePomodoro.getState().remainingMs).toBe(24 * 60_000);
  });

  it('再開すると退避した残りから endAt が張り直される', () => {
    usePomodoro.getState().start();
    vi.setSystemTime(Date.now() + 60_000);
    usePomodoro.getState().pause();

    vi.setSystemTime(Date.now() + 10_000); // 一時停止中に時間が経っても影響しない
    usePomodoro.getState().start();
    expect(usePomodoro.getState().endAt).toBe(Date.now() + 24 * 60_000);
  });

  it('作業が終わると小休憩へ進み、今日の完了数が増える', () => {
    usePomodoro.getState().start();
    vi.setSystemTime(Date.now() + 25 * 60_000 + 1000);
    usePomodoro.getState().advance();

    const s = usePomodoro.getState();
    expect(s.phase).toBe('shortBreak');
    expect(s.endAt).toBeNull();
    expect(s.remainingMs).toBe(5 * 60_000);
    expect(s.completedToday).toBe(1);
    expect(s.completedSets).toBe(1);
  });

  it('advance を2回連続で呼んでも1回分しか進まない(二重呼び出し対策)', () => {
    usePomodoro.getState().start();
    vi.setSystemTime(Date.now() + 25 * 60_000 + 1000);
    usePomodoro.getState().advance();
    usePomodoro.getState().advance();

    expect(usePomodoro.getState().completedToday).toBe(1);
    expect(usePomodoro.getState().phase).toBe('shortBreak');
  });

  it('動作中でなければ advance は何もしない', () => {
    usePomodoro.getState().advance();
    const s = usePomodoro.getState();
    expect(s.phase).toBe('focus');
    expect(s.completedToday).toBe(0);
  });

  it('日付が変わった状態から作業を終えると、今日の完了数は1から始まる', () => {
    usePomodoro.setState({ completedToday: 5, lastDate: '2026-08-02' });
    usePomodoro.getState().start();
    vi.setSystemTime(Date.now() + 25 * 60_000 + 1000);
    usePomodoro.getState().advance();

    expect(usePomodoro.getState().completedToday).toBe(1);
    expect(usePomodoro.getState().lastDate).toBe('2026-08-03');
  });

  it('4セット終えた作業の後は長休憩になる', () => {
    for (let i = 0; i < 3; i++) {
      usePomodoro.getState().start();
      vi.setSystemTime(Date.now() + phaseDurationMs(usePomodoro.getState().phase, DEFAULT_SETTINGS) + 1000);
      usePomodoro.getState().advance(); // focus -> shortBreak
      usePomodoro.getState().start();
      vi.setSystemTime(Date.now() + phaseDurationMs(usePomodoro.getState().phase, DEFAULT_SETTINGS) + 1000);
      usePomodoro.getState().advance(); // shortBreak -> focus
    }
    usePomodoro.getState().start();
    vi.setSystemTime(Date.now() + phaseDurationMs('focus', DEFAULT_SETTINGS) + 1000);
    usePomodoro.getState().advance(); // 4セット目の focus -> longBreak

    expect(usePomodoro.getState().phase).toBe('longBreak');
    expect(usePomodoro.getState().completedToday).toBe(4);
  });

  it('設定を変えると、止まっている今のフェーズの残りが反映される', () => {
    usePomodoro.getState().updateSettings({ focusMin: 10 });
    expect(usePomodoro.getState().remainingMs).toBe(10 * 60_000);
  });

  it('動作中に設定を変えても、今の残り時間はそのまま', () => {
    usePomodoro.getState().start();
    const before = usePomodoro.getState().endAt;
    usePomodoro.getState().updateSettings({ focusMin: 10 });
    expect(usePomodoro.getState().endAt).toBe(before);
  });
});
