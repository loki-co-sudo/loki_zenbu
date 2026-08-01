import { create } from 'zustand';
import { isAprilFirst } from './aprilFools';

/**
 * 「変身」演出(T-703)。設定画面の見出しを長押しすると、アプリ名とテーマカラーが
 * 数秒間だけ別バージョンになる。その場かぎりの演出で、リロードすれば元に戻ってよい
 * ものなので `persisted()` は使わない(`shared/storage/persist.ts` は永続化したい
 * データのためのもの。これは違う)。
 *
 * T-709(4月1日限定演出)もこの同じ見た目を1日じゅう借りる
 * (`isAprilFirst()` を見て、`active` フラグとは別に常時ONにする)。
 */
type TransformModeState = {
  active: boolean;
  activate: (durationMs: number) => void;
};

export const useTransformMode = create<TransformModeState>((set) => ({
  active: false,
  activate: (durationMs) => {
    set({ active: true });
    setTimeout(() => set({ active: false }), durationMs);
  },
}));

/** `<html data-transform>` を実際に切り替える。`main.tsx` から一度だけ呼ぶ。 */
export function bindTransformModeToDocument(): () => void {
  const apply = (active: boolean) => {
    if (active || isAprilFirst()) {
      document.documentElement.dataset['transform'] = 'true';
    } else {
      delete document.documentElement.dataset['transform'];
    }
  };

  apply(useTransformMode.getState().active);
  return useTransformMode.subscribe((state) => apply(state.active));
}
