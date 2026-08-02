import { create } from 'zustand';
import { persisted } from '@/shared/storage/persist';

/** T-601: ホーム最上部の「今の状況」カード。 */
export type StatusCardId =
  | 'next-event'
  | 'todo-pending'
  | 'active-timers'
  | 'next-alarm'
  | 'next-anniversary';

export const STATUS_CARD_IDS: StatusCardId[] = [
  'next-event',
  'todo-pending',
  'active-timers',
  'next-alarm',
  'next-anniversary',
];

export const STATUS_CARD_LABELS: Record<StatusCardId, string> = {
  'next-event': '次の予定',
  'todo-pending': '未完了のToDo',
  'active-timers': '進行中のタイマー',
  'next-alarm': '次のアラーム',
  'next-anniversary': '直近の記念日',
};

type HomeStatusSettingsState = {
  enabled: Record<StatusCardId, boolean>;
  setEnabled: (id: StatusCardId, value: boolean) => void;
};

const DEFAULT_ENABLED: Record<StatusCardId, boolean> = {
  'next-event': true,
  'todo-pending': true,
  'active-timers': true,
  'next-alarm': true,
  'next-anniversary': true,
};

export const useHomeStatusSettings = create<HomeStatusSettingsState>()(
  persisted<HomeStatusSettingsState>(
    (set, get) => ({
      enabled: DEFAULT_ENABLED,
      setEnabled: (id, value) => set({ enabled: { ...get().enabled, [id]: value } }),
    }),
    {
      featureId: 'home-status',
      version: 1,
      partialize: (s) => ({ enabled: s.enabled }),
    },
  ),
);
