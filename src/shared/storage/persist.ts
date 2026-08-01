import { useEffect, useState } from 'react';
import { get, set, del, keys } from 'idb-keyval';
import { createJSONStorage, persist, type PersistOptions } from 'zustand/middleware';
import type { StateCreator, StoreApi } from 'zustand';

/**
 * 永続化の唯一の入口。
 *
 * ルール:
 * - 保存先は IndexedDB 一本。localStorage を直接触らないこと（容量と非同期性の都合）。
 * - key は必ず `zenbu:<機能ID>` の形。ADR-0003 参照。
 * - 各機能は `createPersistedStore` だけを使い、独自の保存処理を書かない。
 * - 例外として、この場所（ここだけ）が pagehide 時のベストエフォート・フォールバックとして
 *   localStorage を使う（ADR-0003 の唯一の例外を、ADR-0015 でこの2件目に広げた）。
 *   機能側のコードから直接 localStorage に触れてよくなったわけではない。
 */

export const STORAGE_PREFIX = 'zenbu:';

export const storageKey = (featureId: string): string => `${STORAGE_PREFIX}${featureId}`;

const fallbackKey = (name: string): string => `${name}:fallback`;
const committedAtKey = (name: string): string => `${name}:committed-at`;

/**
 * IndexedDB への書き込みが完了する前にページが破棄されると、その変更が消える
 * （ADR-0011）。IndexedDB は非同期なので、pagehide の中で確実に書き終えることはできない
 * （途中の書き込みをそこでもう一度呼んでも、同じ非同期の競合が起きるだけ）。
 * そこで、同期的に書ける localStorage を「最後の砦」として使う（ADR-0015）。
 *
 * - IndexedDB への書き込みが成功するたびに `committed-at` の時刻を更新し、`dirty` を戻す。
 * - ハイドレーション完了**後**の状態変更だけを `dirty` として追跡する
 *   （`fallbackSources` への登録自体を `onRehydrateStorage` の後まで遅らせる。
 *   ハイドレーション前のデフォルト値を「新しい変更」として保存すると、
 *   まだ何も読み込んでいないのに IndexedDB の実データを消してしまう事故になるため。
 *   2026-08-02、advisor レビューで発覚・修正）。
 * - ページが隠れる/破棄される直前、`dirty` なストアだけその時点の状態を
 *   `fallback` として控える。
 * - 次回起動時、IndexedDB からの復元が終わった直後に
 *   「fallback の方が committed-at より新しい」ときだけ fallback を状態に反映する
 *   （`applyFallback`）。同じか古ければ何もしない
 *   （すでに IndexedDB に無事書き終わっている、または fallback 自体が古い）。
 *   反映されると通常の保存経路に乗って IndexedDB にも書き戻るため、
 *   フラグは一度使ったら消してよい。
 */
type FallbackSource = { name: string; getFallbackState: () => unknown; dirty: boolean };
const fallbackSources: FallbackSource[] = [];

function flushFallbacks(): void {
  for (const source of fallbackSources) {
    if (!source.dirty) continue;
    try {
      const snapshot = { savedAt: Date.now(), state: source.getFallbackState() };
      localStorage.setItem(fallbackKey(source.name), JSON.stringify(snapshot));
    } catch {
      // 個別ストアの失敗が他のストアの保存を止めないようにする。
    }
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', flushFallbacks);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushFallbacks();
  });
}

function applyFallback<T>(name: string, api: StoreApi<T>): void {
  try {
    const raw = localStorage.getItem(fallbackKey(name));
    if (!raw) return;
    const parsed = JSON.parse(raw) as { savedAt: number; state: Partial<T> };
    const committedAt = Number(localStorage.getItem(committedAtKey(name)) ?? 0);
    if (parsed.savedAt > committedAt) {
      api.setState(parsed.state);
    }
  } catch {
    // 壊れた/読めないフォールバックは無視して、IndexedDB 側の値をそのまま使う。
  } finally {
    localStorage.removeItem(fallbackKey(name));
  }
}

const idbStorage = createJSONStorage(() => ({
  getItem: async (name: string) => (await get<string>(name)) ?? null,
  setItem: async (name: string, value: string) => {
    await set(name, value);
    try {
      localStorage.setItem(committedAtKey(name), String(Date.now()));
    } catch {
      // 確認スタンプが残せなくても、次回起動時に fallback を再適用するだけで致命的ではない。
    }
    // 無事コミットできたので、次の pagehide でこのストアをもう保存し直さなくてよい。
    for (const source of fallbackSources) {
      if (source.name === name) source.dirty = false;
    }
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
  const name = storageKey(options.featureId);
  let storeApi: StoreApi<T> | undefined;

  const wrappedInitializer: StateCreator<T, [], []> = (setState, getState, api) => {
    storeApi = api;
    return initializer(setState, getState, api);
  };

  const config = {
    name,
    version: options.version,
    storage: idbStorage,
    ...(options.migrate ? { migrate: options.migrate } : {}),
    ...(options.partialize ? { partialize: options.partialize } : {}),
    onRehydrateStorage: () => () => {
      if (!storeApi) return;
      const api = storeApi;
      const source: FallbackSource = {
        name,
        getFallbackState: () => (options.partialize ? options.partialize(api.getState()) : api.getState()),
        dirty: false,
      };
      // ハイドレーションが終わった**後**の変更だけを dirty として追跡する
      // （fallback の再適用が起点でも、以後の pagehide で守れるよう dirty のままにする）。
      api.subscribe(() => {
        source.dirty = true;
      });
      fallbackSources.push(source);
      applyFallback(name, api);
    },
  } as PersistOptions<T, unknown>;

  // persist ミドルウェアは型に mutator を積むが、呼び出し側では素の
  // StateCreator として扱えれば十分なので、ここで一度だけ潰す。
  return persist(wrappedInitializer, config) as unknown as StateCreator<T, [], []>;
}

type StoreWithPersistApi = {
  persist: {
    hasHydrated: () => boolean;
    onFinishHydration: (cb: () => void) => () => void;
  };
};

/**
 * IndexedDB からの読み込み（ハイドレーション）が終わるまで false。
 *
 * `persisted()` は呼び出し側の型を単純な StateCreator に潰しているため、
 * 実際には必ず存在する zustand persist の `.persist` API にここでキャストして触る
 * （外部ライブラリの型と噛み合わないケース、CLAUDE.md 参照）。
 *
 * マウント直後に書き込みが起きると、後から届く IndexedDB の読み込み結果で
 * メモリ上の状態が上書きされてデータが消える（zustand persist の既知の競合、ADR-0011）。
 * 各ツールの画面はこれが true になるまで本体を出さないこと（`HydrationPending` 参照）。
 */
export function useHydrated(useStore: unknown): boolean {
  const persistApi = (useStore as StoreWithPersistApi).persist;
  const [hydrated, setHydrated] = useState(() => persistApi.hasHydrated());

  useEffect(() => {
    // hasHydrated() の初期評価から effect 登録までの間にハイドレーションが
    // 終わっている可能性があるため、ここでも再確認する。しないと
    // onFinishHydration が二度と呼ばれず、画面が永久に空のままになる。
    if (persistApi.hasHydrated()) {
      setHydrated(true);
      return;
    }
    return persistApi.onFinishHydration(() => setHydrated(true));
  }, [persistApi]);

  return hydrated;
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
    // idb-keyval を直接呼んでいるため idbStorage.setItem の committed-at 更新を経由しない。
    // 古い fallback が残っていると、リロード後にそれが「新しい」と誤判定されて
    // 今まさに書き込んだインポート内容を上書きしてしまうため、ここで明示的に処理する。
    try {
      localStorage.removeItem(fallbackKey(k));
      localStorage.setItem(committedAtKey(k), String(Date.now()));
    } catch {
      // ベストエフォート。失敗してもインポート自体は成功している。
    }
  }
}

/** 全機能のデータを消す。呼ぶ前に必ずユーザー確認を取ること。 */
export async function clearAll(): Promise<void> {
  const all = await keys();
  for (const k of all) {
    if (typeof k === 'string' && k.startsWith(STORAGE_PREFIX)) await del(k);
  }
  // pagehide フォールバックの残骸（ADR-0015）も一緒に消す。残すと次回起動時に
  // 消したはずのデータが復活してしまう。
  for (let i = localStorage.length - 1; i >= 0; i--) {
    const k = localStorage.key(i);
    if (k && k.startsWith(STORAGE_PREFIX) && (k.endsWith(':fallback') || k.endsWith(':committed-at'))) {
      localStorage.removeItem(k);
    }
  }
}
