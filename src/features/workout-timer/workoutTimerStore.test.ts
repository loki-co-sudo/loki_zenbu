import { beforeEach, describe, expect, it } from 'vitest';
import {
  isPhaseDue,
  nextPhaseAfter,
  phaseDurationMs,
  remainingOf,
  resolveAdvance,
  useWorkoutTimer,
} from './workoutTimerStore';

describe('phaseDurationMs', () => {
  it('運動フェーズは exerciseSec、休憩フェーズは restSec を ms で返す', () => {
    expect(phaseDurationMs('exercise', 60, 15)).toBe(60_000);
    expect(phaseDurationMs('rest', 60, 15)).toBe(15_000);
  });
});

describe('remainingOf: 残り時間', () => {
  it('動作中は endAt との差を返す', () => {
    expect(remainingOf({ endAt: 15_000, remainingMs: 0 }, 10_000)).toBe(5000);
  });

  it('終了時刻を過ぎていたら0', () => {
    expect(remainingOf({ endAt: 5_000, remainingMs: 0 }, 10_000)).toBe(0);
  });

  it('停止中は remainingMs をそのまま返す', () => {
    expect(remainingOf({ endAt: null, remainingMs: 30_000 }, 0)).toBe(30_000);
  });
});

describe('isPhaseDue', () => {
  it('動作中で終了時刻を過ぎていれば true', () => {
    expect(isPhaseDue({ endAt: 1000 }, 1000)).toBe(true);
    expect(isPhaseDue({ endAt: 1000 }, 1001)).toBe(true);
  });

  it('まだ時間が来ていなければ false', () => {
    expect(isPhaseDue({ endAt: 1000 }, 999)).toBe(false);
  });

  it('停止中(endAt=null)は常に false', () => {
    expect(isPhaseDue({ endAt: null }, 2000)).toBe(false);
  });
});

describe('nextPhaseAfter: 次のフェーズとラウンド', () => {
  it('運動が終わったら休憩へ(ラウンド番号は据え置き)', () => {
    expect(nextPhaseAfter('exercise', 1, 3)).toEqual({
      phase: 'rest',
      currentRound: 1,
      finished: false,
    });
  });

  it('休憩が終わったら次のラウンドの運動へ', () => {
    expect(nextPhaseAfter('rest', 1, 3)).toEqual({
      phase: 'exercise',
      currentRound: 2,
      finished: false,
    });
  });

  it('最終ラウンドの運動が終わったら休憩を挟まず完了', () => {
    expect(nextPhaseAfter('exercise', 3, 3)).toEqual({
      phase: 'exercise',
      currentRound: 3,
      finished: true,
    });
  });
});

describe('resolveAdvance: バックグラウンド復帰時のフェーズ追いつき', () => {
  const base = { totalRounds: 3, exerciseSec: 60, restSec: 15 };

  it('1境界だけ過ぎていれば1フェーズだけ進む', () => {
    const result = resolveAdvance(
      { phase: 'exercise', currentRound: 1, endAt: 60_000, ...base },
      61_000,
    );
    expect(result).toEqual({
      phase: 'rest',
      currentRound: 1,
      finished: false,
      endAt: 75_000,
      remainingMs: 0,
    });
  });

  it('複数境界を一気に過ぎていても、経っていない時間を復活させずに追いつく', () => {
    // 運動60秒+休憩15秒=75秒/ラウンド。ラウンド1の運動開始(endAt=60000)から
    // 5分(300000)後に復帰した場合、複数ラウンド分の境界をまたいでいるはず。
    const result = resolveAdvance(
      { phase: 'exercise', currentRound: 1, endAt: 60_000, ...base },
      360_000,
    );
    // 60000 -> rest(75000) -> exercise r2(135000) -> rest(150000)
    // -> exercise r3(210000) -> rest(225000) -> exercise終了で完了(finished)
    expect(result.finished).toBe(true);
    expect(result.endAt).toBeNull();
  });

  it('境界をちょうど過ぎていなければ何も進まない', () => {
    const result = resolveAdvance(
      { phase: 'exercise', currentRound: 1, endAt: 60_000, ...base },
      59_000,
    );
    expect(result).toEqual({
      phase: 'exercise',
      currentRound: 1,
      finished: false,
      endAt: 60_000,
      remainingMs: 0,
    });
  });
});

describe('useWorkoutTimer: ストア', () => {
  beforeEach(() => {
    useWorkoutTimer.setState({
      exerciseName: '',
      totalRounds: 3,
      exerciseSec: 60,
      restSec: 15,
      currentRound: 0,
      phase: 'exercise',
      endAt: null,
      remainingMs: 0,
      finished: false,
    });
  });

  it('start でセッションが始まる(ラウンド1、運動フェーズ、動作中)', () => {
    useWorkoutTimer
      .getState()
      .start({ exerciseName: 'スクワット', totalRounds: 4, exerciseSec: 45, restSec: 20 });
    const s = useWorkoutTimer.getState();
    expect(s.exerciseName).toBe('スクワット');
    expect(s.totalRounds).toBe(4);
    expect(s.currentRound).toBe(1);
    expect(s.phase).toBe('exercise');
    expect(s.finished).toBe(false);
    expect(s.endAt).not.toBeNull();
  });

  it('advance で運動→休憩→次のラウンドの運動と自動で進む', () => {
    useWorkoutTimer.getState().start({ exerciseName: '', totalRounds: 2, exerciseSec: 60, restSec: 15 });
    const afterStart = useWorkoutTimer.getState().endAt!;

    useWorkoutTimer.getState().advance(afterStart);
    expect(useWorkoutTimer.getState().phase).toBe('rest');
    expect(useWorkoutTimer.getState().currentRound).toBe(1);

    const afterRestStart = useWorkoutTimer.getState().endAt!;
    useWorkoutTimer.getState().advance(afterRestStart);
    expect(useWorkoutTimer.getState().phase).toBe('exercise');
    expect(useWorkoutTimer.getState().currentRound).toBe(2);
  });

  it('最終ラウンドの運動が終わると完了になる', () => {
    useWorkoutTimer.getState().start({ exerciseName: '', totalRounds: 1, exerciseSec: 60, restSec: 15 });
    const endAt = useWorkoutTimer.getState().endAt!;
    useWorkoutTimer.getState().advance(endAt);
    expect(useWorkoutTimer.getState().finished).toBe(true);
    expect(useWorkoutTimer.getState().endAt).toBeNull();
  });

  it('pause/resume で残り時間を保ったまま止められる', () => {
    useWorkoutTimer.getState().start({ exerciseName: '', totalRounds: 3, exerciseSec: 60, restSec: 15 });
    useWorkoutTimer.getState().pause();
    const paused = useWorkoutTimer.getState();
    expect(paused.endAt).toBeNull();
    expect(paused.remainingMs).toBeGreaterThan(0);

    useWorkoutTimer.getState().resume();
    expect(useWorkoutTimer.getState().endAt).not.toBeNull();
  });

  it('skip で現在のフェーズを飛ばして次へ進む', () => {
    useWorkoutTimer.getState().start({ exerciseName: '', totalRounds: 3, exerciseSec: 60, restSec: 15 });
    useWorkoutTimer.getState().skip();
    expect(useWorkoutTimer.getState().phase).toBe('rest');
    expect(useWorkoutTimer.getState().currentRound).toBe(1);
  });

  it('最終ラウンドで skip すると完了になる', () => {
    useWorkoutTimer.getState().start({ exerciseName: '', totalRounds: 1, exerciseSec: 60, restSec: 15 });
    useWorkoutTimer.getState().skip();
    expect(useWorkoutTimer.getState().finished).toBe(true);
  });

  it('reset でセットアップ状態に戻る(直近の値は残す)', () => {
    useWorkoutTimer
      .getState()
      .start({ exerciseName: 'ベンチプレス', totalRounds: 3, exerciseSec: 45, restSec: 15 });
    useWorkoutTimer.getState().reset();
    const s = useWorkoutTimer.getState();
    expect(s.currentRound).toBe(0);
    expect(s.exerciseName).toBe('ベンチプレス');
  });
});
