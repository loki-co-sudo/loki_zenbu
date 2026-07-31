import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  defaultLabel,
  isFinished,
  isRunning,
  remainingOf,
  sortTimers,
  useTimers,
  type TimerItem,
} from './timerStore';

const item = (over: Partial<TimerItem> = {}): TimerItem => ({
  id: 'x',
  label: 'テスト',
  durationMs: 60_000,
  endAt: null,
  remainingMs: 60_000,
  ...over,
});

describe('remainingOf', () => {
  it('動作中は endAt との差', () => {
    expect(remainingOf(item({ endAt: 10_000 }), 3000)).toBe(7000);
  });

  it('一時停止中は退避した残りを返す（時刻に影響されない）', () => {
    const t = item({ endAt: null, remainingMs: 4200 });
    expect(remainingOf(t, 0)).toBe(4200);
    expect(remainingOf(t, 999_999_999)).toBe(4200);
  });

  it('過ぎていても負にならない', () => {
    expect(remainingOf(item({ endAt: 1000 }), 5000)).toBe(0);
  });
});

describe('isFinished / isRunning', () => {
  it('鳴る時刻ちょうどで終了とみなす', () => {
    expect(isFinished(item({ endAt: 5000 }), 4999)).toBe(false);
    expect(isFinished(item({ endAt: 5000 }), 5000)).toBe(true);
  });

  it('一時停止中は残りが 0 でも終了扱いにしない', () => {
    expect(isFinished(item({ endAt: null, remainingMs: 0 }), 999_999)).toBe(false);
    expect(isRunning(item({ endAt: null }))).toBe(false);
  });
});

describe('sortTimers', () => {
  it('終了したものが先頭、続いて残りが短い順', () => {
    const done = item({ id: 'done', endAt: 1000 });
    const soon = item({ id: 'soon', endAt: 6000 });
    const later = item({ id: 'later', endAt: 60_000 });
    const ids = sortTimers([later, soon, done], 5000).map((t) => t.id);
    expect(ids).toEqual(['done', 'soon', 'later']);
  });
});

describe('defaultLabel', () => {
  it('設定時間から日本語のラベルを作る', () => {
    expect(defaultLabel(180_000)).toBe('3分');
    expect(defaultLabel(90_000)).toBe('1分30秒');
    expect(defaultLabel(3_600_000)).toBe('1時間');
    expect(defaultLabel(5000)).toBe('5秒');
  });
});

describe('useTimers', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    useTimers.setState({ timers: [] });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('追加すると即座に走り出す', () => {
    useTimers.getState().add(10_000);
    const [t] = useTimers.getState().timers;
    expect(t?.endAt).toBe(10_000);
    expect(remainingOf(t!, 3000)).toBe(7000);
  });

  it('0 以下の長さは追加しない', () => {
    useTimers.getState().add(0);
    useTimers.getState().add(-5000);
    expect(useTimers.getState().timers).toHaveLength(0);
  });

  it('一時停止した分は経過に含まれない', () => {
    const s = useTimers.getState();
    s.add(10_000);
    const id = useTimers.getState().timers[0]!.id;

    vi.setSystemTime(3000);
    s.pause(id);
    expect(remainingOf(useTimers.getState().timers[0]!)).toBe(7000);

    // 止めている間に時間が飛んでも残りは変わらない
    vi.setSystemTime(50_000);
    expect(remainingOf(useTimers.getState().timers[0]!)).toBe(7000);

    s.resume(id);
    vi.setSystemTime(52_000);
    expect(remainingOf(useTimers.getState().timers[0]!)).toBe(5000);
  });

  it('複数のタイマーが互いに影響しない', () => {
    const s = useTimers.getState();
    s.add(10_000, 'ゆで卵');
    s.add(30_000, 'パスタ');
    const [egg, pasta] = useTimers.getState().timers;

    s.pause(egg!.id);
    vi.setSystemTime(5000);

    // 止めたのは卵だけ。パスタは進み続ける。
    expect(remainingOf(useTimers.getState().timers[0]!)).toBe(10_000);
    expect(remainingOf(useTimers.getState().timers[1]!)).toBe(25_000);
    expect(pasta!.label).toBe('パスタ');
  });

  it('もう一度で最初の長さから走り直す', () => {
    const s = useTimers.getState();
    s.add(10_000);
    const id = useTimers.getState().timers[0]!.id;

    vi.setSystemTime(20_000);
    expect(isFinished(useTimers.getState().timers[0]!)).toBe(true);

    s.restart(id);
    expect(remainingOf(useTimers.getState().timers[0]!)).toBe(10_000);
    expect(isFinished(useTimers.getState().timers[0]!)).toBe(false);
  });

  it('残り 0 の一時停止タイマーは再開しない', () => {
    useTimers.setState({ timers: [item({ id: 'a', endAt: null, remainingMs: 0 })] });
    useTimers.getState().resume('a');
    expect(useTimers.getState().timers[0]!.endAt).toBeNull();
  });

  it('削除できる', () => {
    const s = useTimers.getState();
    s.add(10_000);
    s.add(20_000);
    s.remove(useTimers.getState().timers[0]!.id);
    expect(useTimers.getState().timers).toHaveLength(1);
  });
});
