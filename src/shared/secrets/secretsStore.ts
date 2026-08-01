import { create } from 'zustand';
import { persisted } from '@/shared/storage/persist';

type SecretsState = {
  discoveredIds: string[];
  /** 一度発見した id は何度呼んでも増えない。`SECRETS` に無い id を渡しても素直に記録する
   * (図鑑側の描画対象外になるだけで、記録自体を拒否する理由が無いため)。 */
  discoverSecret: (id: string) => void;

  /** ここに入っている id は無効化されている(裏メニューでOFFにした)。既定は全部有効。 */
  disabledIds: string[];
  toggleSecretEnabled: (id: string) => void;
  isSecretEnabled: (id: string) => boolean;

  /** T-702「化けの皮」の発生確率(%)。裏メニューで調整できる。既定1%。 */
  tricksterIconChancePercent: number;
  setTricksterIconChancePercent: (percent: number) => void;
};

const DEFAULT_TRICKSTER_ICON_CHANCE_PERCENT = 1;

export const useSecrets = create<SecretsState>()(
  persisted<SecretsState>(
    (set, get) => ({
      discoveredIds: [],
      discoverSecret: (id) => {
        if (get().discoveredIds.includes(id)) return;
        set({ discoveredIds: [...get().discoveredIds, id] });
      },

      disabledIds: [],
      toggleSecretEnabled: (id) => {
        const { disabledIds } = get();
        set({
          disabledIds: disabledIds.includes(id)
            ? disabledIds.filter((d) => d !== id)
            : [...disabledIds, id],
        });
      },
      isSecretEnabled: (id) => !get().disabledIds.includes(id),

      tricksterIconChancePercent: DEFAULT_TRICKSTER_ICON_CHANCE_PERCENT,
      setTricksterIconChancePercent: (percent) =>
        set({ tricksterIconChancePercent: Math.max(0, Math.min(100, percent)) }),
    }),
    {
      featureId: 'secrets',
      version: 1,
      partialize: (s) => ({
        discoveredIds: s.discoveredIds,
        disabledIds: s.disabledIds,
        tricksterIconChancePercent: s.tricksterIconChancePercent,
      }),
    },
  ),
);
