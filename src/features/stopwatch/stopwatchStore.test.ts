import { describe, expect, it, beforeEach, vi, afterEach } from 'vitest';
import { elapsedOf, lapSplits, useStopwatch } from './stopwatchStore';

describe('elapsedOf', () => {
  it('停止中は貯めた分をそのまま返す', () => {
    expect(elapsedOf({ startedAt: null, accumulatedMs: 5000 }, 999_999)).toBe(5000);
  });

  it('走行中は貯めた分 + 経過分', () => {
    expect(elapsedOf({ startedAt: 1000, accumulatedMs: 500 }, 3000)).toBe(2500);
  });

  it('端末の時計が巻き戻っても負にならない', () => {
    expect(elapsedOf({ startedAt: 5000, accumulatedMs: 100 }, 1000)).toBe(100);
  });
});

describe('lapSplits', () => {
  it('累計から区間タイムを出す', () => {
    expect(lapSplits([1000, 2500, 4000])).toEqual([1000, 1500, 1500]);
  });

  it('空配列は空配列', () => {
    expect(lapSplits([])).toEqual([]);
  });
});

describe('useStopwatch', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    useStopwatch.getState().reset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('開始 → 進む → 一時停止で値が固定される', () => {
    const { start, pause } = useStopwatch.getState();
    start();
    vi.setSystemTime(3000);
    expect(elapsedOf(useStopwatch.getState())).toBe(3000);

    pause();
    vi.setSystemTime(10_000);
    expect(elapsedOf(useStopwatch.getState())).toBe(3000);
  });

  it('再開すると停止中の時間は加算されない', () => {
    const s = useStopwatch.getState();
    s.start();
    vi.setSystemTime(2000);
    s.pause();
    vi.setSystemTime(9000);
    s.start();
    vi.setSystemTime(10_000);
    expect(elapsedOf(useStopwatch.getState())).toBe(3000);
  });

  it('二重 start は無視される', () => {
    const s = useStopwatch.getState();
    s.start();
    vi.setSystemTime(1000);
    s.start();
    vi.setSystemTime(2000);
    expect(elapsedOf(useStopwatch.getState())).toBe(2000);
  });

  it('停止中のラップは記録されない', () => {
    useStopwatch.getState().lap();
    expect(useStopwatch.getState().laps).toEqual([]);
  });

  it('リセットで全部消える', () => {
    const s = useStopwatch.getState();
    s.start();
    vi.setSystemTime(1000);
    s.lap();
    s.reset();
    const after = useStopwatch.getState();
    expect(after).toMatchObject({ startedAt: null, accumulatedMs: 0, laps: [] });
  });
});
