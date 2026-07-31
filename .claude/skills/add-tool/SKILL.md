---
name: add-tool
description: loki_zenbu に新しいツール（電卓・タイマー・メモなど）を1つ追加するときの手順とひな形。ツールの新規追加、registry への登録、ツール用のストア/画面/テストの作成をするときに使う。
---

# add-tool — ツールを1つ追加する

作業は「フォルダ1つ + registry に1行」に閉じている。
**`App.tsx` や `HomePage.tsx` は編集しない。** 編集が必要になったら設計を間違えている。

前提: `docs/FEATURES.md` に該当ツールの仕様がある。無ければ先にユーザーと詰める。

## 手順

### 1. registry を見る

`src/features/registry.ts` に対象ツールが `status: 'planned'` で既に載っている。
`id` / `name` / `description` / `icon` / `category` / `keywords` はそこにある値を使う。
**新しい ID を勝手に作らない。**

### 2. 3点セットを作る

`src/features/<id>/` に以下を作る。`src/features/stopwatch/` が完成形のお手本。

```
src/features/<id>/
  <Id>Page.tsx          画面（default export）
  <Id>Page.module.css   スタイル（必要なら）
  <id>Store.ts          状態 + 純関数のロジック
  <id>Store.test.ts     ロジックのユニットテスト
```

#### ストアのひな形

```ts
import { create } from 'zustand';
import { persisted } from '@/shared/storage/persist';

export type XxxState = {
  items: XxxItem[];
  add: (input: string) => void;
};

// ★ 計算はストアの外に純関数として出す。React も IndexedDB も無しでテストできる。
export function computeSomething(items: XxxItem[]): number {
  // ...
}

export const useXxx = create<XxxState>()(
  persisted<XxxState>(
    (set, get) => ({
      items: [],
      add: (input) => set({ items: [...get().items, makeItem(input)] }),
    }),
    {
      featureId: 'xxx',        // registry の id と同じにすること
      version: 1,
      partialize: (s) => ({ items: s.items }),  // 実行中だけの状態は保存しない
    },
  ),
);
```

#### 画面のひな形

```tsx
import { useXxx } from './xxxStore';
import { EmptyState } from '@/shared/ui/EmptyState';
import styles from './XxxPage.module.css';

// ★ default export にすること（registry の lazy() が要求する）
export default function XxxPage() {
  const { items } = useXxx();

  // ★ ヘッダー・戻るボタン・☆ は ToolRoute が被せる。ここには書かない。
  return (
    <div className={styles.page}>
      {items.length === 0 ? <EmptyState title="まだありません" /> : /* ... */ null}
    </div>
  );
}
```

### 3. registry に繋ぐ

該当エントリを2箇所だけ変える。

```ts
{
  id: 'xxx',
  // ...そのまま...
  status: 'ready',                                        // ← 'planned' から変更
  component: lazy(() => import('./xxx/XxxPage')),         // ← 追加
},
```

`src/features/registry.test.ts` が登録漏れ・ID 重複・component 忘れを落とす。

### 4. E2E を書く

`e2e/<id>.spec.ts` を作る。**最後の1行を忘れないこと。**

```ts
import { expect, test } from '@playwright/test';
import { expectMobileFriendly } from './helpers/mobile';

test.describe('ツール名', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/t/xxx');
  });

  test('基本の操作ができる', async ({ page }) => {
    // 掴むのは data-testid か aria-label。CSS クラス名で掴まない。
    await page.getByRole('button', { name: '追加' }).click();
    await expect(page.getByTestId('xxx-list').locator('li')).toHaveCount(1);

    await expectMobileFriendly(page);   // ★ スマホで壊れていないことの機械的検証
  });
});
```

時間を扱うツールなら **「リロードしても状態が続く」テストを必ず入れる**（ADR-0004）。

### 5. 検証する

```
npm run verify
```

通るまで直す。落ちたときに**テストを緩めない**。特に:

- `expectTapTargets` が落ちた → ボタンを `min-height: var(--tap-min)` にする
- `expectNoHorizontalOverflow` が落ちた → 固定幅や長い文字列のはみ出しを直す

### 6. 記録する

- `docs/ROADMAP.md` の受け入れ条件にチェックを入れる
- `README.md` の機能一覧に追記する
- 仕様と実装がずれたら `docs/FEATURES.md` も直す

## よくある失敗

| 失敗 | 正しいやり方 |
| --- | --- |
| `App.tsx` にルートを追加した | registry に1行足すだけ。ルートは `/t/:toolId` の1本 |
| 画面に戻るボタンとタイトルを書いた | `ToolRoute` が `ToolScreen` で被せる。中身だけ書く |
| `export function XxxPage()` にした | `lazy()` は default export を要求する |
| `localStorage.setItem` を呼んだ | `persisted()` のみ。バックアップから漏れる |
| `setInterval` の回数で時間を数えた | `Date.now()` の差分 + `useTicker`（ADR-0004） |
| 計算をストアのメソッド内に書いた | 純関数に切り出す。テストが書けなくなる |
| CSS に `#4d8dfa` や `13px` を直書きした | `tokens.css` の変数を使う |
| E2E を CSS クラス名で掴んだ | `data-testid` か `aria-label` で掴む |
| `getByRole('option', { name: '0' })` が複数一致した | 数字や短い語は `exact: true` を付ける。`'0'` は `'10'` `'20'` にも一致する |
