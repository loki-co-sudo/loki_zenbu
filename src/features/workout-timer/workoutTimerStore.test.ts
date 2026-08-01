import { beforeEach, describe, expect, it } from 'vitest';
import { isRestDue, nextSetAfterRest, remainingOf, useWorkoutTimer } from './workoutTimerStore';

describe('remainingOf: 残り時間', () => {
  it('レスト中は endAt との差を返す', () => {
    const now = 10_000;
    expect(remainingOf({ resting: true, endAt: 15_000, remainingMs: 0 }, now)).toBe(5000);
  });

  it('レスト中で終了時刻を過ぎていたら0', () => {
    expect(remainingOf({ resting: true, endAt: 5_000, remainingMs: 0 }, 10_000)).toBe(0);
  });

  it('停止中は remainingMs をそのまま返す', () => {
    expect(remainingOf({ resting: false, endAt: null, remainingMs: 30_000 }, 0)).toBe(30_000);
  });
});

describe('isRestDue: レスト終了判定', () => {
  it('レスト中で終了時刻を過ぎていれば true', () => {
    expect(isRestDue({ resting: true, endAt: 1000 }, 1000)).toBe(true);
    expect(isRestDue({ resting: true, endAt: 1000 }, 1001)).toBe(true);
  });

  it('レスト中でもまだ時間が来ていなければ false', () => {
    expect(isRestDue({ resting: true, endAt: 1000 }, 999)).toBe(false);
  });

  it('レスト中でなければ endAt を過ぎていても false', () => {
    expect(isRestDue({ resting: false, endAt: 1000 }, 2000)).toBe(false);
  });
});

describe('nextSetAfterRest: 次のセットと完了判定', () => {
  it('総セット数に届いていなければ次のセット番号を返す', () => {
    expect(nextSetAfterRest(1, 3)).toEqual({ currentSet: 2, finished: false });
    expect(nextSetAfterRest(2, 3)).toEqual({ currentSet: 3, finished: false });
  });

  it('最後のセットが終わったら完了になる(セット番号は据え置き)', () => {
    expect(nextSetAfterRest(3, 3)).toEqual({ currentSet: 3, finished: true });
  });
});

describe('useWorkoutTimer: ストア', () => {
  beforeEach(() => {
    useWorkoutTimer.setState({
      exerciseName: '',
      totalSets: 3,
      restSec: 60,
      currentSet: 0,
      resting: false,
      endAt: null,
      remainingMs: 0,
      finished: false,
    });
  });

  it('start でセッションが始まる(セット1、未レスト)', () => {
    useWorkoutTimer.getState().start({ exerciseName: 'スクワット', totalSets: 4, restSec: 30 });
    const s = useWorkoutTimer.getState();
    expect(s.exerciseName).toBe('スクワット');
    expect(s.totalSets).toBe(4);
    expect(s.currentSet).toBe(1);
    expect(s.resting).toBe(false);
    expect(s.finished).toBe(false);
  });

  it('beginRest でレストが始まり endAt が設定される', () => {
    useWorkoutTimer.getState().start({ exerciseName: '', totalSets: 3, restSec: 60 });
    useWorkoutTimer.getState().beginRest();
    const s = useWorkoutTimer.getState();
    expect(s.resting).toBe(true);
    expect(s.endAt).not.toBeNull();
  });

  it('finishRest で次のセットへ進む', () => {
    useWorkoutTimer.getState().start({ exerciseName: '', totalSets: 3, restSec: 60 });
    useWorkoutTimer.getState().beginRest();
    useWorkoutTimer.getState().finishRest();
    const s = useWorkoutTimer.getState();
    expect(s.currentSet).toBe(2);
    expect(s.resting).toBe(false);
    expect(s.finished).toBe(false);
  });

  it('最後のセットの finishRest で完了になる', () => {
    useWorkoutTimer.getState().start({ exerciseName: '', totalSets: 1, restSec: 60 });
    useWorkoutTimer.getState().beginRest();
    useWorkoutTimer.getState().finishRest();
    expect(useWorkoutTimer.getState().finished).toBe(true);
  });

  it('レスト中でなければ finishRest は何もしない', () => {
    useWorkoutTimer.getState().start({ exerciseName: '', totalSets: 3, restSec: 60 });
    useWorkoutTimer.getState().finishRest();
    expect(useWorkoutTimer.getState().currentSet).toBe(1);
  });

  it('reset でセットアップ状態に戻る', () => {
    useWorkoutTimer.getState().start({ exerciseName: 'ベンチプレス', totalSets: 3, restSec: 60 });
    useWorkoutTimer.getState().reset();
    const s = useWorkoutTimer.getState();
    expect(s.currentSet).toBe(0);
    expect(s.exerciseName).toBe('ベンチプレス'); // 直近の値は次回セットアップの初期値として残す
  });
});
