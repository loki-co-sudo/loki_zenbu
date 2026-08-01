import { describe, expect, it } from 'vitest';
import { create, type StoreApi, type UseBoundStore } from 'zustand';
import { set as idbSet } from 'idb-keyval';
import { persisted, storageKey } from './persist';

type TestState = { items: string[]; add: (item: string) => void };

function makeStore(featureId: string) {
  return create<TestState>()(
    persisted<TestState>(
      (set) => ({
        items: [],
        add: (item) => set((s) => ({ items: [...s.items, item] })),
      }),
      { featureId, version: 1, partialize: (s) => ({ items: s.items }) },
    ),
  );
}

type StoreWithPersistApi = UseBoundStore<StoreApi<TestState>> & {
  persist: { hasHydrated: () => boolean; onFinishHydration: (cb: () => void) => () => void };
};

function waitForHydration(store: unknown): Promise<void> {
  const persistApi = (store as StoreWithPersistApi).persist;
  if (persistApi.hasHydrated()) return Promise.resolve();
  return new Promise((resolve) => {
    persistApi.onFinishHydration(() => resolve());
  });
}

describe('persisted(): pagehide フォールバックはハイドレーション前のデフォルト値を保存しない', () => {
  it('ストア作成直後(ハイドレーション完了前)に pagehide が起きても、IndexedDB の既存データを消さない', async () => {
    const featureId = `test-hydration-race-${Date.now()}`;
    const key = storageKey(featureId);
    // 前回のセッションで既に保存されていたデータ、という想定。
    await idbSet(key, JSON.stringify({ state: { items: ['seed'] }, version: 1 }));

    // ストア作成直後、ハイドレーションが終わるより前に pagehide が起きるケースを再現する。
    const store = makeStore(featureId);
    window.dispatchEvent(new Event('pagehide'));

    await waitForHydration(store);

    // 次回起動を模して、同じ featureId で新しくストアを作り直す。
    const reopened = makeStore(featureId);
    await waitForHydration(reopened);

    expect(reopened.getState().items).toEqual(['seed']);
  });
});
