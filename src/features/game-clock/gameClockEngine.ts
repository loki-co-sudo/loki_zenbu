/**
 * 対局タイマー(チェスクロック)。2人の持ち時間を交互に計る。
 * 純関数だけをここに置き、`gameClockStore.ts` の zustand ストアから呼ぶ
 * (ADR-0004: 動作中は `endAt`(手番側の時間切れになる絶対時刻)だけが真実)。
 */

export type GameClockRule = { kind: 'simple' } | { kind: 'fischer'; incrementSec: number };

export type ClockSnapshot = {
  rule: GameClockRule;
  remainingMs: readonly [number, number];
  activeIndex: 0 | 1;
  running: boolean;
  endAt: number | null;
};

/** 指定したプレイヤーの「今」の残り時間。動作中の手番側だけ `endAt` から逆算する。 */
export function remainingOfPlayer(state: ClockSnapshot, index: 0 | 1, now: number = Date.now()): number {
  if (state.running && state.endAt !== null && index === state.activeIndex) {
    return Math.max(0, state.endAt - now);
  }
  return Math.max(0, state.remainingMs[index]);
}

/** 動作中の手番側の持ち時間が0になっているか(時間切れ)。 */
export function isFlagged(state: ClockSnapshot, now: number = Date.now()): boolean {
  return state.running && state.endAt !== null && now >= state.endAt;
}

/**
 * `index` 側がタップして手番を渡す。**自分の手番のときしか自分のクロックは止められない**
 * (タップした側が今の手番でなければ何も変わらない。実物のチェスクロックと同じ)。
 * フィッシャールールなら、タップした側の残り時間に加算してから渡す
 * (加算されるのは「今指し終えて手番を渡す側」)。
 */
export function applyTap(
  state: ClockSnapshot,
  index: 0 | 1,
  now: number = Date.now(),
): Pick<ClockSnapshot, 'remainingMs' | 'activeIndex' | 'endAt'> {
  if (!state.running || index !== state.activeIndex) {
    return { remainingMs: state.remainingMs, activeIndex: state.activeIndex, endAt: state.endAt };
  }

  const elapsedRemaining = remainingOfPlayer(state, index, now);
  const increment = state.rule.kind === 'fischer' ? state.rule.incrementSec * 1000 : 0;
  const nextIndex: 0 | 1 = index === 0 ? 1 : 0;

  const nextRemaining: [number, number] = [state.remainingMs[0], state.remainingMs[1]];
  nextRemaining[index] = elapsedRemaining + increment;

  return {
    remainingMs: nextRemaining,
    activeIndex: nextIndex,
    endAt: now + nextRemaining[nextIndex],
  };
}

/** 一時停止。動作中の手番側の残り時間をその時点の値で固定する。 */
export function pauseSnapshot(
  state: ClockSnapshot,
  now: number = Date.now(),
): Pick<ClockSnapshot, 'remainingMs' | 'running' | 'endAt'> {
  if (!state.running) return { remainingMs: state.remainingMs, running: state.running, endAt: state.endAt };
  const remaining: [number, number] = [state.remainingMs[0], state.remainingMs[1]];
  remaining[state.activeIndex] = remainingOfPlayer(state, state.activeIndex, now);
  return { remainingMs: remaining, running: false, endAt: null };
}

/** 再開。今の手番側の残り時間から `endAt` を作り直す。 */
export function resumeSnapshot(
  state: ClockSnapshot,
  now: number = Date.now(),
): Pick<ClockSnapshot, 'running' | 'endAt'> {
  if (state.running) return { running: state.running, endAt: state.endAt };
  return { running: true, endAt: now + Math.max(0, state.remainingMs[state.activeIndex]) };
}
