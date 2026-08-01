import { create } from 'zustand';
import { persisted } from '@/shared/storage/persist';

type SecretsState = {
  discoveredIds: string[];
  /** 一度発見した id は何度呼んでも増えない。`SECRETS` に無い id を渡しても素直に記録する
   * (図鑑側の描画対象外になるだけで、記録自体を拒否する理由が無いため)。 */
  discoverSecret: (id: string) => void;
};

export const useSecrets = create<SecretsState>()(
  persisted<SecretsState>(
    (set, get) => ({
      discoveredIds: [],
      discoverSecret: (id) => {
        if (get().discoveredIds.includes(id)) return;
        set({ discoveredIds: [...get().discoveredIds, id] });
      },
    }),
    {
      featureId: 'secrets',
      version: 1,
      partialize: (s) => ({ discoveredIds: s.discoveredIds }),
    },
  ),
);
