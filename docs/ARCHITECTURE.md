# ARCHITECTURE — 全体の構造

## 一言でいうと

**ツール登録簿 (`src/features/registry.ts`) を中心に据えた、プラグイン型の単一ページアプリ。**

ホーム画面のタイル、検索、ルーティング、お気に入りは、すべてこの1つの配列から生成される。
ツールを1つ増やす作業は「フォルダを1つ作る」+「配列に1行足す」に閉じており、
アプリの器 (`src/app/`) は一切変更しなくてよい。

```
                  ┌──────────────────────┐
                  │ features/registry.ts │  ← ツールの一覧（唯一の真実）
                  └──────────┬───────────┘
              ┌──────────────┼──────────────┐
              ▼              ▼              ▼
        HomePage        ToolRoute      FavoritesPage
       (タイル・検索)   (/t/:toolId)     (絞り込み表示)
                             │
                             ▼
                   lazy(() => import(...))
                             │
                             ▼
                   features/<id>/<Id>Page.tsx
                             │
                             ▼
                   features/<id>/<id>Store.ts
                             │
                             ▼
                shared/storage/persist.ts → IndexedDB
```

## レイヤーと責務

| 層 | 場所 | 責務 | 触ってよい範囲 |
| --- | --- | --- | --- |
| 器 | `src/app/` | ルーティング、タブバー、セーフエリア、テーマ、ホーム・設定 | 器そのものを変えるときだけ |
| 登録簿 | `src/features/registry.ts` | どんなツールが存在するか | ツール追加のたびに1行 |
| ツール | `src/features/<id>/` | 1つの道具の画面とロジック | 各ツールの担当範囲 |
| 共通部品 | `src/shared/` | 保存・時間・UI 部品・スタイル | 2つ目のツールが必要としたときだけ追加 |

**依存の向きは上から下の一方通行。** `shared/` から `features/` を、`features/` から `app/` を
import しないこと（循環と、ツール単体でのテスト不能を招く）。
例外は `app/layout/ToolScreen` で、これは `ToolRoute` が被せるので各ツールは import しない。

## ツール1つの構成（3点セット）

`src/features/stopwatch/` が全ツールのお手本。必ずこの3ファイル構成にする。

| ファイル | 役割 | 重要な決まり |
| --- | --- | --- |
| `<Id>Page.tsx` | 画面。**default export** にする（`lazy()` が要求する） | ヘッダー・戻るボタンを自分で書かない。中身だけ返す |
| `<id>Store.ts` | 状態とロジック | 計算は **store の外に純関数として** 切り出す（テストのため） |
| `<id>Store.test.ts` | ロジックのユニットテスト | 画面ではなく計算を検証する |

CSS が必要なら `<Id>Page.module.css` を足す。E2E は `e2e/<id>.spec.ts`。

### なぜロジックを純関数に切り出すのか

`elapsedOf()` や `lapSplits()` のように、状態を受け取って値を返すだけの関数にしておくと、
React も IndexedDB も起動せずにテストできる。ストアのメソッド内に計算を埋め込むと、
テストが重くなり、AI エージェントが検証を諦めやすくなる。

## 状態管理と永続化

- ストアは **zustand**。`create<T>()(persisted(initializer, options))` の形で書く。
- 永続化は `src/shared/storage/persist.ts` の `persisted()` **だけ**を使う。
  - 保存先は IndexedDB (`idb-keyval`)。キーは `zenbu:<featureId>`。
  - `localStorage` / `indexedDB` を直接呼ばない。設定画面の一括書き出し・読み込み・
    全削除がキーの規約に依存しているため、規約を外れたデータは救えなくなる。
- `partialize` で**実行中だけの状態は保存しない**。
  たとえばタイマーの再描画用 tick は保存不要（保存すると古い値で復元されて混乱する）。
- 保存フォーマットを壊す変更をしたら `version` を上げ、`migrate` を必ず書く。

### 時刻の持ち方（重要）

**経過時間・残り時間そのものを保存しない。** 絶対時刻（epoch ms）を保存する。

- ストップウォッチ … `startedAt`（走り出した時刻）と `accumulatedMs`（それ以前の蓄積）
- タイマー … `endAt`（鳴るべき時刻）
- アラーム … `hour` / `minute` / 曜日、そこから次回発火時刻を計算

表示のたびに `Date.now()` との差で求めれば、タブが裏に回っても、リロードしても、
アプリを閉じて開き直しても値がズレない。
`setInterval` が呼ばれた回数を数えて時間を進める実装は**禁止**（スマホでは必ずズレる）。

画面の更新は `src/shared/time/useTicker.ts` を使う。可視状態を見て自動で止まり、
戻ったときに即座に追いつく。

## ルーティング

| パス | 画面 |
| --- | --- |
| `/` | ホーム（カテゴリ別タイル + 検索 + 準備中一覧） |
| `/favorites` | お気に入り |
| `/settings` | 設定（外観・データ書き出し/読み込み/全削除） |
| `/t/:toolId` | 全ツール共通の受け口。registry を引いて中身を遅延読み込み |
| その他 | `/t/:toolId` と同じ扱いで「見つかりません」表示 |

`createBrowserRouter` を使う（ハッシュを使わない見た目のため）。
その代わり Vercel 側で全パスを `index.html` に rewrite する必要があり、`vercel.json` で設定済み。

## PWA

- `vite-plugin-pwa` の `generateSW` モード。ビルド成果物を precache する。
- **dev では Service Worker を無効化**している（HMR とキャッシュが衝突して
  「直したのに反映されない」という偽の不具合を生むため）。
  SW の挙動を確かめたいときは `npm run build && npm run preview`。
- アイコンは `scripts/*.svg` から `npm run icons` で生成し、`public/` にコミットする。
  ビルド時には生成しない（ImageMagick への依存を Vercel に持ち込まないため）。
- インストール要件（manifest の必須項目・192/512/maskable アイコン・SW 登録）は
  `e2e/pwa.spec.ts` が機械的に守っている（オフラインで開けることの確認も含む）。
- `registerType: 'prompt'`（自動適用しない）+ `src/app/UpdateToast.tsx` の組で、
  新しい Service Worker を検知したら「新しいバージョンがあります」を表示し、
  ユーザーが押すまで更新しない。デプロイ直後、開きっぱなしのタブが気づかないうちに
  新しいビルドへ切り替わってチャンク読み込みが失敗する事故(ADR-0014)を防ぐための
  設計(ADR-0019)。`workbox.clientsClaim: true` も設定している(理由はADR-0019)。
  `UpdateToast` は `AppShell.tsx` の `<main>` と `<TabBar />` の間に通常のレイアウト
  要素として置く（`position: fixed` のオーバーレイにすると、ページ側の短い
  コンテンツと重なってタップを奪う事故になるため。ADR-0020）。

## 検証パイプライン

`npm run verify` = `typecheck` → `test` → `build` → `e2e`。

| 段階 | 何を守るか |
| --- | --- |
| `typecheck` | 型。`strict` + `noUncheckedIndexedAccess` + `exactOptionalPropertyTypes` |
| `test` (Vitest) | 計算ロジックと registry の規約 |
| `build` | 本番ビルドが通ること |
| `e2e` (Playwright) | 実際の画面が iPhone/Pixel 実寸で操作でき、崩れていないこと |

E2E の `e2e/helpers/mobile.ts` は「スマホで使えるか」を機械的に判定する装置:

- `expectNoHorizontalOverflow` … 横にはみ出していない
- `expectTapTargets` … 押せる要素がすべて 44x44px 以上

**これは人間の目視の代替なので、落ちたらしきい値ではなく CSS を直す。**

既定の `iphone` プロジェクトはビューポートだけ iPhone で、エンジンは Chromium。
本物の Safari で見たいときは、一度 `sudo npx playwright install-deps webkit` した上で
`PW_WEBKIT=1 npm run e2e`。

## 意図的に持たないもの

| 持たないもの | 理由 |
| --- | --- |
| バックエンド / DB / ログイン | 個人の道具箱にサーバーは要らない。データは端末内で完結させる |
| ゲームのオンラインリーダーボード | 日替わりシードで全員同じお題にし、結果は共有カードで見せる（ADR-0008） |
| Web Push / サーバー cron | アラームは「アプリを開いている間だけ鳴る」仕様。ADR-0002 参照 |
| Tailwind 等の CSS フレームワーク | トークン + CSS Modules で十分。設定ドリフトを避ける |
| 状態管理の追加ライブラリ | zustand 1つに統一する |
| 理由なく増える外部通信 | オフライン動作とプライバシーの方針に反する。例外は明示的にユーザーへ相談し、ADRに記録した機能だけ(天気予報: ADR-0026・ADR-0027、広告: ADR-0037)。それ以外の機能で外部APIを勝手に呼ばない |
