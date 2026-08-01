import { describe, expect, it } from 'vitest';
import {
  applyTap,
  isFlagged,
  pauseSnapshot,
  remainingOfPlayer,
  resumeSnapshot,
  type ClockSnapshot,
} from './gameClockEngine';

function snapshot(overrides: Partial<ClockSnapshot> = {}): ClockSnapshot {
  return {
    rule: { kind: 'simple' },
    remainingMs: [60_000, 60_000],
    activeIndex: 0,
    running: true,
    endAt: 60_000,
    ...overrides,
  };
}

describe('remainingOfPlayer: 残り時間', () => {
  it('動作中の手番側は endAt との差を返す', () => {
    const s = snapshot({ activeIndex: 0, running: true, endAt: 10_000 });
    expect(remainingOfPlayer(s, 0, 4_000)).toBe(6_000);
  });

  it('手番でない側は remainingMs をそのまま返す', () => {
    const s = snapshot({ activeIndex: 0, remainingMs: [10_000, 42_000] });
    expect(remainingOfPlayer(s, 1, 0)).toBe(42_000);
  });

  it('時間切れ後(endAtを過ぎている)は0未満にならない', () => {
    const s = snapshot({ activeIndex: 0, running: true, endAt: 1_000 });
    expect(remainingOfPlayer(s, 0, 5_000)).toBe(0);
  });

  it('停止中はどちらも remainingMs をそのまま返す', () => {
    const s = snapshot({ running: false, endAt: null, remainingMs: [5_000, 7_000] });
    expect(remainingOfPlayer(s, 0, 999_999)).toBe(5_000);
    expect(remainingOfPlayer(s, 1, 999_999)).toBe(7_000);
  });
});

describe('isFlagged: 時間切れ判定', () => {
  it('動作中で終了時刻を過ぎていれば true', () => {
    expect(isFlagged(snapshot({ running: true, endAt: 1000 }), 1000)).toBe(true);
  });

  it('まだ時間が来ていなければ false', () => {
    expect(isFlagged(snapshot({ running: true, endAt: 1000 }), 999)).toBe(false);
  });

  it('停止中は endAt を過ぎていても false', () => {
    expect(isFlagged(snapshot({ running: false, endAt: 1000 }), 2000)).toBe(false);
  });
});

describe('applyTap: 手番交代', () => {
  it('シンプルルール: 自分の手番でタップすると相手に手番が渡り、加算は無い', () => {
    const s = snapshot({
      rule: { kind: 'simple' },
      activeIndex: 0,
      running: true,
      endAt: 10_000,
      remainingMs: [999, 30_000],
    });
    const result = applyTap(s, 0, 4_000); // 残り6000msでタップ
    expect(result.activeIndex).toBe(1);
    expect(result.remainingMs[0]).toBe(6_000); // 加算なし
    expect(result.endAt).toBe(4_000 + 30_000); // 相手の残り時間から作り直す
  });

  it('フィッシャールール: タップした側(手番を渡す側)の残り時間に加算される', () => {
    const s = snapshot({
      rule: { kind: 'fischer', incrementSec: 5 },
      activeIndex: 0,
      running: true,
      endAt: 10_000,
      remainingMs: [999, 30_000],
    });
    const result = applyTap(s, 0, 4_000); // 残り6000ms + 5000ms加算
    expect(result.remainingMs[0]).toBe(11_000);
    expect(result.activeIndex).toBe(1);
  });

  it('自分の手番でなければ何も変わらない', () => {
    const s = snapshot({ activeIndex: 0, running: true, endAt: 10_000, remainingMs: [1, 2] });
    const result = applyTap(s, 1, 4_000);
    expect(result).toEqual({ remainingMs: [1, 2], activeIndex: 0, endAt: 10_000 });
  });

  it('停止中にタップしても何も変わらない', () => {
    const s = snapshot({ activeIndex: 0, running: false, endAt: null, remainingMs: [1, 2] });
    const result = applyTap(s, 0, 4_000);
    expect(result).toEqual({ remainingMs: [1, 2], activeIndex: 0, endAt: null });
  });
});

describe('pauseSnapshot / resumeSnapshot', () => {
  it('一時停止すると動作中の手番側の残り時間がその時点の値で固定される', () => {
    const s = snapshot({ activeIndex: 1, running: true, endAt: 10_000, remainingMs: [1, 2] });
    const result = pauseSnapshot(s, 3_000);
    expect(result.running).toBe(false);
    expect(result.endAt).toBeNull();
    expect(result.remainingMs).toEqual([1, 7_000]);
  });

  it('再開すると今の手番側の残り時間から endAt を作り直す', () => {
    const s = snapshot({ activeIndex: 0, running: false, endAt: null, remainingMs: [8_000, 2] });
    const result = resumeSnapshot(s, 100);
    expect(result.running).toBe(true);
    expect(result.endAt).toBe(8_100);
  });

  it('すでに動作中の resume は何もしない', () => {
    const s = snapshot({ running: true, endAt: 999 });
    expect(resumeSnapshot(s, 5)).toEqual({ running: true, endAt: 999 });
  });
});
