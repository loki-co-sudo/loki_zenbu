import { beforeEach, describe, expect, it } from 'vitest';
import { useGameClock } from './gameClockStore';

describe('useGameClock: ストアの配線', () => {
  beforeEach(() => {
    useGameClock.setState({
      started: false,
      rule: { kind: 'simple' },
      initialMs: 300_000,
      remainingMs: [300_000, 300_000],
      activeIndex: 0,
      running: false,
      endAt: null,
      timedOutIndex: null,
    });
  });

  it('setup で開始状態になる', () => {
    useGameClock.getState().setup({ initialMs: 180_000, rule: { kind: 'fischer', incrementSec: 5 } });
    const s = useGameClock.getState();
    expect(s.started).toBe(true);
    expect(s.remainingMs).toEqual([180_000, 180_000]);
    expect(s.running).toBe(false);
  });

  it('resume で動作中になり、tap で手番が渡る', () => {
    useGameClock.getState().setup({ initialMs: 60_000, rule: { kind: 'simple' } });
    useGameClock.getState().resume();
    expect(useGameClock.getState().running).toBe(true);

    useGameClock.getState().tap(0);
    expect(useGameClock.getState().activeIndex).toBe(1);
  });

  it('自分の手番でなければ tap しても手番は変わらない', () => {
    useGameClock.getState().setup({ initialMs: 60_000, rule: { kind: 'simple' } });
    useGameClock.getState().resume();
    useGameClock.getState().tap(1); // 手番はまだ0
    expect(useGameClock.getState().activeIndex).toBe(0);
  });

  it('pause すると running が false になる', () => {
    useGameClock.getState().setup({ initialMs: 60_000, rule: { kind: 'simple' } });
    useGameClock.getState().resume();
    useGameClock.getState().pause();
    expect(useGameClock.getState().running).toBe(false);
    expect(useGameClock.getState().endAt).toBeNull();
  });

  it('markFlagged は時間切れになっていなければ何もしない', () => {
    useGameClock.getState().setup({ initialMs: 60_000, rule: { kind: 'simple' } });
    useGameClock.getState().resume();
    useGameClock.getState().markFlagged();
    expect(useGameClock.getState().timedOutIndex).toBeNull();
  });

  it('markFlagged は時間切れを検知すると timedOutIndex を立てて停止する', () => {
    useGameClock.setState({
      started: true,
      rule: { kind: 'simple' },
      initialMs: 60_000,
      remainingMs: [60_000, 60_000],
      activeIndex: 0,
      running: true,
      endAt: Date.now() - 1000, // すでに過ぎている
      timedOutIndex: null,
    });
    useGameClock.getState().markFlagged();
    const s = useGameClock.getState();
    expect(s.timedOutIndex).toBe(0);
    expect(s.running).toBe(false);
    expect(s.remainingMs[0]).toBe(0);
  });

  it('時間切れ後は tap しても何も変わらない', () => {
    useGameClock.setState({
      started: true,
      rule: { kind: 'simple' },
      initialMs: 60_000,
      remainingMs: [0, 60_000],
      activeIndex: 0,
      running: false,
      endAt: null,
      timedOutIndex: 0,
    });
    useGameClock.getState().tap(1);
    expect(useGameClock.getState().activeIndex).toBe(0);
  });

  it('reset でセットアップ状態に戻る(初期の持ち時間は残す)', () => {
    useGameClock.getState().setup({ initialMs: 90_000, rule: { kind: 'simple' } });
    useGameClock.getState().resume();
    useGameClock.getState().reset();
    const s = useGameClock.getState();
    expect(s.started).toBe(false);
    expect(s.remainingMs).toEqual([90_000, 90_000]);
    expect(s.running).toBe(false);
  });
});
