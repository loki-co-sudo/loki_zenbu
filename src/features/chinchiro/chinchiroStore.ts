import { create } from 'zustand';
import { persisted } from '@/shared/storage/persist';

/**
 * チンチロの設定だけを永続化する。対局の進行(点数・手番など)はその場かぎりの
 * 状態なので保存しない(`game-tap` と同じ理由。FEATURES.md 参照)。
 */
export type ChinchiroSettings = {
  startingScore: number;
  bet: number;
  muted: boolean;
};

export const DEFAULT_CHINCHIRO_SETTINGS: ChinchiroSettings = {
  startingScore: 100,
  bet: 10,
  muted: false,
};

type ChinchiroSettingsState = {
  settings: ChinchiroSettings;
  updateSettings: (patch: Partial<ChinchiroSettings>) => void;
};

export const useChinchiroSettings = create<ChinchiroSettingsState>()(
  persisted<ChinchiroSettingsState>(
    (set, get) => ({
      settings: DEFAULT_CHINCHIRO_SETTINGS,
      updateSettings: (patch) => set({ settings: { ...get().settings, ...patch } }),
    }),
    {
      featureId: 'chinchiro',
      version: 1,
      partialize: (s) => ({ settings: s.settings }),
    },
  ),
);
