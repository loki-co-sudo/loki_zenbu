import { create } from 'zustand';
import { persisted } from '@/shared/storage/persist';

/**
 * 回数カウンター(タリー)。「反復横跳びの回数」「改札待ちの人数」のような、
 * その場で数えたいだけの用途を想定した最小構成。+1と長押しリセットだけを持つ。
 */

export type CounterState = {
  count: number;
  increment: () => void;
  reset: () => void;
};

export const useCounter = create<CounterState>()(
  persisted<CounterState>(
    (set, get) => ({
      count: 0,
      increment: () => set({ count: get().count + 1 }),
      reset: () => set({ count: 0 }),
    }),
    {
      featureId: 'counter',
      version: 1,
      partialize: (s) => ({ count: s.count }),
    },
  ),
);
