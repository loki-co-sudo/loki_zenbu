import { create } from 'zustand';
import { persisted } from '@/shared/storage/persist';

/**
 * 電卓の履歴だけを持つストア。
 *
 * 計算中の式・結果はこの端末を閉じても復元する必要がないので、
 * 画面側のローカル状態に留める(ここには入れない)。永続化するのは履歴のみ。
 */

export type CalculatorHistoryItem = {
  id: string;
  expr: string;
  result: string;
  at: number;
};

const MAX_HISTORY = 100;

export type CalculatorState = {
  history: CalculatorHistoryItem[];
  add: (expr: string, result: string) => void;
  clear: () => void;
};

function newId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export const useCalculator = create<CalculatorState>()(
  persisted<CalculatorState>(
    (set, get) => ({
      history: [],

      add: (expr, result) => {
        const item: CalculatorHistoryItem = { id: newId(), expr, result, at: Date.now() };
        const next = [item, ...get().history].slice(0, MAX_HISTORY);
        set({ history: next });
      },

      clear: () => set({ history: [] }),
    }),
    {
      featureId: 'calculator',
      version: 1,
      partialize: (s) => ({ history: s.history }),
    },
  ),
);
