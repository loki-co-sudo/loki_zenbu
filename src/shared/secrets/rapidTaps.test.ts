import { describe, expect, it } from 'vitest';
import { INITIAL_RAPID_TAP_STATE, recordRapidTap } from './rapidTaps';

describe('recordRapidTap', () => {
  it('規定回数に達すると triggered: true になり、状態がリセットされる', () => {
    let state = INITIAL_RAPID_TAP_STATE;
    let triggered = false;
    for (let i = 0; i < 5; i++) {
      const result = recordRapidTap(state, 1000 + i * 100, 5, 2000);
      state = result.state;
      triggered = result.triggered;
    }
    expect(triggered).toBe(true);
    expect(state).toEqual(INITIAL_RAPID_TAP_STATE);
  });

  it('規定回数未満なら triggered: false', () => {
    let state = INITIAL_RAPID_TAP_STATE;
    for (let i = 0; i < 4; i++) {
      const result = recordRapidTap(state, 1000 + i * 100, 5, 2000);
      state = result.state;
      expect(result.triggered).toBe(false);
    }
  });

  it('時間切れのタップは数えない', () => {
    let state = recordRapidTap(INITIAL_RAPID_TAP_STATE, 0, 5, 1000).state;
    state = recordRapidTap(state, 100, 5, 1000).state;
    state = recordRapidTap(state, 200, 5, 1000).state;
    // ここで大きく時間が空く(2000ms後)。最初の3回は失効しているはず。
    const result = recordRapidTap(state, 2000, 5, 1000);
    expect(result.triggered).toBe(false);
    expect(result.state.timestamps).toEqual([2000]);
  });
});
