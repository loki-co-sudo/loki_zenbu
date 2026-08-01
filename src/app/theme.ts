import { create } from 'zustand';
import { persisted } from '@/shared/storage/persist';

export type ThemeMode = 'system' | 'dark' | 'light';

type ThemeState = {
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => void;
};

export const useTheme = create<ThemeState>()(
  persisted<ThemeState>(
    (set) => ({
      mode: 'system',
      setMode: (mode) => set({ mode }),
    }),
    { featureId: 'theme', version: 1, partialize: (s) => ({ mode: s.mode }) },
  ),
);

/**
 * IndexedDB は非同期なので、起動直後はまだ設定を読めていない。
 * その一瞬に既定のダークが出てしまうのを防ぐため、解決後のテーマだけ
 * localStorage にも控えておき、index.html の同期スクリプトが先に反映する。
 *
 * **これは機能コードから見た唯一の localStorage 直接利用。** 消えても再計算されるだけの
 * キャッシュであり、本体のデータではないので ADR-0003 の例外として認めている。
 * 機能側のコードでこれ以外に localStorage を使わないこと
 * （`shared/storage/persist.ts` 内部だけは、pagehide 時のベストエフォート・
 * フォールバックとして別途 localStorage を使っている。ADR-0015）。
 */
export const THEME_HINT_KEY = 'zenbu:theme-hint';

/**
 * <html data-theme> を実際に切り替える。main.tsx から一度だけ呼ぶ。
 * 'system' のときは OS 設定に追随する。
 */
export function bindThemeToDocument(): () => void {
  const media = window.matchMedia('(prefers-color-scheme: light)');

  const apply = () => {
    const { mode } = useTheme.getState();
    const resolved = mode === 'system' ? (media.matches ? 'light' : 'dark') : mode;
    document.documentElement.dataset['theme'] = resolved;
    try {
      localStorage.setItem(THEME_HINT_KEY, resolved);
    } catch {
      // プライベートモード等で書けなくても、動作には影響しない。
    }
  };

  apply();
  const unsub = useTheme.subscribe(apply);
  media.addEventListener('change', apply);
  return () => {
    unsub();
    media.removeEventListener('change', apply);
  };
}
