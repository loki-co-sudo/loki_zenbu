import { beforeEach, describe, expect, it } from 'vitest';
import { useCounter } from './counterStore';

describe('useCounter', () => {
  beforeEach(() => {
    useCounter.setState({ count: 0 });
  });

  it('既定は0', () => {
    expect(useCounter.getState().count).toBe(0);
  });

  it('increment すると1増える', () => {
    useCounter.getState().increment();
    expect(useCounter.getState().count).toBe(1);
    useCounter.getState().increment();
    expect(useCounter.getState().count).toBe(2);
  });

  it('reset すると0に戻る', () => {
    useCounter.getState().increment();
    useCounter.getState().increment();
    useCounter.getState().reset();
    expect(useCounter.getState().count).toBe(0);
  });
});
