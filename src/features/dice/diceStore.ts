import { create } from 'zustand';
import { persisted } from '@/shared/storage/persist';

/**
 * くじ引きの選択肢だけを永続化する。サイコロ・コイン・数の範囲は
 * そのつどの入力なので保存しない(画面側のローカル状態)。
 */

export type LotteryChoice = {
  id: string;
  label: string;
};

export type DiceState = {
  choices: LotteryChoice[];
  addChoice: (label: string) => void;
  removeChoice: (id: string) => void;
};

function newId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export const useDice = create<DiceState>()(
  persisted<DiceState>(
    (set, get) => ({
      choices: [],

      addChoice: (label) => {
        const trimmed = label.trim();
        if (trimmed === '') return;
        set({ choices: [...get().choices, { id: newId(), label: trimmed }] });
      },

      removeChoice: (id) => set({ choices: get().choices.filter((c) => c.id !== id) }),
    }),
    {
      featureId: 'dice',
      version: 1,
      partialize: (s) => ({ choices: s.choices }),
    },
  ),
);
