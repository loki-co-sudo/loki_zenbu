import { create } from 'zustand';
import { persisted } from '@/shared/storage/persist';

type FavoritesState = {
  ids: string[];
  toggle: (id: string) => void;
  isFavorite: (id: string) => boolean;
};

/** お気に入りツール。ホームの最上段と「お気に入り」タブがこれを見る。 */
export const useFavorites = create<FavoritesState>()(
  persisted<FavoritesState>(
    (set, get) => ({
      ids: [],
      toggle: (id) =>
        set((s) => ({
          ids: s.ids.includes(id) ? s.ids.filter((x) => x !== id) : [...s.ids, id],
        })),
      isFavorite: (id) => get().ids.includes(id),
    }),
    {
      featureId: 'favorites',
      version: 1,
      partialize: (s) => ({ ids: s.ids }),
    },
  ),
);
