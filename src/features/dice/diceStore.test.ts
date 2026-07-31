import { beforeEach, describe, expect, it } from 'vitest';
import { useDice } from './diceStore';

describe('diceStore', () => {
  beforeEach(() => {
    useDice.setState({ choices: [] });
  });

  it('選択肢を追加する', () => {
    useDice.getState().addChoice('太郎');
    useDice.getState().addChoice('花子');
    expect(useDice.getState().choices.map((c) => c.label)).toEqual(['太郎', '花子']);
  });

  it('空文字は追加しない', () => {
    useDice.getState().addChoice('   ');
    expect(useDice.getState().choices).toHaveLength(0);
  });

  it('選択肢を削除する', () => {
    useDice.getState().addChoice('太郎');
    const id = useDice.getState().choices[0]!.id;
    useDice.getState().removeChoice(id);
    expect(useDice.getState().choices).toHaveLength(0);
  });
});
