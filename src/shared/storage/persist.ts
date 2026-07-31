import { get, set, del, keys } from 'idb-keyval';
import { createJSONStorage, persist, type PersistOptions } from 'zustand/middleware';
import type { StateCreator } from 'zustand';

/**
 * 永続化の唯一の入口。
 *
 * ルール:
 * - 保存先は IndexedDB 一本。localStorage を直接触らないこと（容量と非同期性の都合）。
 * - key は必ず `zenbu:<機能ID>` の形。ADR-0003 参照。
 * - 各機能は `createPersistedStore` だけを使い、独自の保存処理を書かない。
 */

export const STORAGE_PREFIX = 'zenbu:';

export const storageKey = (featureId: string): string => `${STORAGE_PREFIX}${featureId}`;

const idbStorage = createJSONStorage(() => ({
  getItem: async (name: string) => (await get<string>(name)) ?? null,
  setItem: async (name: string, value: string) => {
    await set(name, value);
  },
  removeItem: async (name: string) => {
    await del(name);
  },
}));

type PersistedStoreOptions<T> = {
  /** 機能 ID。registry.ts の ToolId と一致させること。 */
  featureId: string;
  /**
   * 保存フォーマットを壊す変更をしたら +1 する。
   * 上げたら migrate も必ず書く（黙ってデータが消えるのを防ぐため）。
   */
  version: number;
  migrate?: PersistOptions<T, unknown>['migrate'];
  /** 保存対象を絞る。実行中だけの状態（タイマーの tick 等）は保存しないこと。 */
  partialize?: (state: T) => unknown;
};

/**
 * zustand ストアに IndexedDB 永続化を付けて返す。
 *
 * @example
 * export const useMemoStore = create<MemoState>()(
 *   persisted(
 *     (set) => ({ items: [], add: (t) => set(...) }),
 *     { featureId: 'memo', version: 1 },
 *   ),
 * );
 */
export function persisted<T>(
  initializer: StateCreator<T, [], []>,
  options: PersistedStoreOptions<T>,
) {
  const config = {
    name: storageKey(options.featureId),
    version: options.version,
    storage: idbStorage,
    ...(options.migrate ? { migrate: options.migrate } : {}),
    ...(options.partialize ? { partialize: options.partialize } : {}),
  } as PersistOptions<T, unknown>;

  // persist ミドルウェアは型に mutator を積むが、呼び出し側では素の
  // StateCreator として扱えれば十分なので、ここで一度だけ潰す。
  return persist(initializer, config) as unknown as StateCreator<T, [], []>;
}

/** 全機能のデータをまとめて書き出す（設定画面のエクスポート用）。 */
export async function exportAll(): Promise<Record<string, unknown>> {
  const all = await keys();
  const out: Record<string, unknown> = {};
  for (const k of all) {
    if (typeof k !== 'string' || !k.startsWith(STORAGE_PREFIX)) continue;
    const raw = await get<string>(k);
    if (raw === undefined) continue;
    try {
      out[k] = JSON.parse(raw);
    } catch {
      out[k] = raw;
    }
  }
  return out;
}

/** エクスポートした JSON を書き戻す。反映にはリロードが要る。 */
export async function importAll(data: Record<string, unknown>): Promise<void> {
  for (const [k, v] of Object.entries(data)) {
    if (!k.startsWith(STORAGE_PREFIX)) continue;
    await set(k, JSON.stringify(v));
  }
}

/** 全機能のデータを消す。呼ぶ前に必ずユーザー確認を取ること。 */
export async function clearAll(): Promise<void> {
  const all = await keys();
  for (const k of all) {
    if (typeof k === 'string' && k.startsWith(STORAGE_PREFIX)) await del(k);
  }
}
