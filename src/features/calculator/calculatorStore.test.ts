import { beforeEach, describe, expect, it } from 'vitest';
import { useCalculator } from './calculatorStore';

describe('calculatorStore', () => {
  beforeEach(() => {
    useCalculator.setState({ history: [] });
  });

  it('計算結果を履歴の先頭に追加する', () => {
    useCalculator.getState().add('1+2', '3');
    useCalculator.getState().add('4×5', '20');
    const { history } = useCalculator.getState();
    expect(history).toHaveLength(2);
    expect(history[0]?.expr).toBe('4×5');
    expect(history[1]?.expr).toBe('1+2');
  });

  it('履歴は100件を超えると古いものから捨てる', () => {
    for (let i = 0; i < 105; i++) {
      useCalculator.getState().add(`${i}+1`, `${i + 1}`);
    }
    const { history } = useCalculator.getState();
    expect(history).toHaveLength(100);
    expect(history[0]?.expr).toBe('104+1');
  });

  it('clear で履歴を空にする', () => {
    useCalculator.getState().add('1+1', '2');
    useCalculator.getState().clear();
    expect(useCalculator.getState().history).toHaveLength(0);
  });
});
