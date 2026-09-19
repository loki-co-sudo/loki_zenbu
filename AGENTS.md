# AGENTS.md — loki_zenbu

このリポジトリで作業する AI エージェント向けの指示書。**作業を始める前に必ず全部読むこと。**

## このアプリ

`loki_zenbu`（ぜんぶ）は、カレンダー・電卓・アラーム・ストップウォッチなど
**日常づかいの小さな道具を1つにまとめたスマホ向け PWA**。

- **スマホ専用**として作る。PC 幅は「壊れていなければよい」程度で、最適化しない。
- **iOS (Safari) を優先**して設計する。Android では追加機能が効く、という順序。
- **バックエンドなし**。データは端末内 (IndexedDB) だけに保存し、サーバーに送らない。
- デプロイ先は **Vercel**（静的ホスティング）。

## 技術スタック

| 用途 | 採用 | 備考 |
| --- | --- | --- |
| ビルド | Vite 7 | |
| UI | React 19 + TypeScript (strict) | |
| ルーティング | react-router-dom v7 | `/t/:toolId` の1本で全ツールを捌く |
| 状態 + 永続化 | zustand + `persisted()` | `src/shared/storage/persist.ts` 経由のみ |
| 保存先 | IndexedDB (idb-keyval) | localStorage を直接使わない |
| 日付計算 | date-fns v4 | タイムゾーン表示は `Intl.DateTimeFormat` |
| QRコード生成 | qrcode-generator | 依存ゼロ。描画(Canvas)はアプリ側で行う(ADR-0010) |
| スタイル | CSS Modules + デザイントークン | Tailwind 等は入れない |
| PWA | vite-plugin-pwa | |
| ユニットテスト | Vitest + Testing Library | |
| E2E | Playwright（iPhone / Pixel の実寸） | |

**新しい依存パッケージを勝手に増やさないこと。** 必要になったら理由を添えてユーザーに相談する。

## 開発ループ（すべてのコーディングタスクに適用）

コーディングは1回きりの「直線」ではなく、チェックが通るまで回す「ループ」で行う:

1. 【変更】コードを修正・追加する。
2. 【検証】`npm run verify` を実行する（typecheck → test → build → e2e を順に回す）。
3. 【修正】失敗したらエラーログを読み、原因を特定して直し、手順2へ戻る。

停止条件:

- 【成功】`npm run verify` が全通過したときだけ「完了」と報告する。**通過した出力（末尾）を証拠として添える**。
- 【上限】ループは最大 **5 回**。使い切ったら止めて、何が残っているかを報告する。
- 【手詰まり】**同じエラーが2回連続**したら思考の固着と判断して止め、
  別コンテキスト（新しいセッション）での修復を提案する。

絶対禁止:

- チェック出力（通過の証拠）なしで「完了」と報告すること。
- **テストを通すためにアサーションを削除・弱体化・スキップすること。**
  直すのはコードであり、評価基準ではない。
  - E2E の `expectTapTargets` / `expectNoHorizontalOverflow` が落ちたら、
    しきい値ではなく **CSS を直す**。これはスマホでの使い勝手そのものを守る検査。
- **型エラーを消すために `tsconfig.json` の strict 系設定を緩めること。**
  （`strict` / `noUncheckedIndexedAccess` / `exactOptionalPropertyTypes` など）
  直すのはコード。配列アクセスが `undefined` かもしれないなら、そう扱うコードを書く。
  どうしても外部ライブラリの型と噛み合わないときだけ、**その1箇所に理由コメント付きで**
  キャストを置く（例: `src/shared/storage/persist.ts`）。
- `// @ts-ignore` / `// @ts-expect-error` / `any` で握りつぶすこと。
- E2E を `test.skip` / `test.only` で残したままにすること。

## 完了の定義 (Definition of Done)

以下を**すべて**満たして初めて「完了」。

- [ ] `npm run verify` が通っている（証拠の出力を添える）
- [ ] 新しいツールなら `src/features/registry.ts` の `status` が `'ready'` になっている
- [ ] ロジックにユニットテストがある（純関数として切り出してから書く）
- [ ] 画面があるなら E2E があり、`expectMobileFriendly(page)` を呼んでいる
- [ ] `README.md` を同じ変更で更新した（日本語で）
- [ ] `docs/ROADMAP.md` の該当タスクにチェックを入れた

## ディレクトリの読み方

```
src/
  app/            アプリの器: ルーティング・タブバー・ホーム/設定・テーマ・お気に入り
    layout/       AppShell (セーフエリアとタブバー) / ToolScreen (各ツールのガワ)
    pages/        ホーム・お気に入り・設定・ToolRoute
  features/
    registry.ts   ★ ツール登録簿。ホームもルーティングも検索もここから生成される
    stopwatch/    ★ お手本。新しいツールはこの3点セットを真似る
                    StopwatchPage.tsx / stopwatchStore.ts / stopwatchStore.test.ts
  shared/
    storage/      永続化の唯一の入口 (persisted / exportAll / importAll / clearAll)
    time/         useTicker (ズレない時刻更新) / format (時間表示の整形)
    audio/        効果音の合成 (unlockAudio / playAlarmSound / vibrate)。音声ファイルは持たない
    game/         【T-401 で作る】シード付き乱数・日替わりお題・スコア保存・共有カード
    ui/           Button / Card / EmptyState
    styles/       tokens.css (色・余白・タイポ) / global.css
e2e/
  helpers/mobile.ts  ★ スマホで壊れていないかの機械的判定
docs/             設計ドキュメント（下記）
scripts/          アイコン生成（デザイン変更時のみ実行）
```

## 迷ったらここを見る

| 知りたいこと | ファイル |
| --- | --- |
| 次に何を作るか | `docs/ROADMAP.md` ← **作業の起点はいつもここ** |
| 各ツールの仕様 | `docs/FEATURES.md` |
| 全体の構造・データの流れ | `docs/ARCHITECTURE.md` |
| 画面の作法・余白・タップ領域 | `docs/UI-GUIDELINES.md` |
| なぜその技術を選んだか | `docs/DECISIONS.md` |
| ツールを1つ増やす手順 | `.claude/skills/add-tool/SKILL.md` |
| スキルを増やしてよいかの判断 | `.claude/skills/add-skill/SKILL.md` |

## 学んだことをどこに置くか

作業中に「これは覚えさせておきたい」と思ったら、**必ず下の表で置き場所を決める**。
同じ知識を2箇所に書かないこと。食い違ったときに、どちらが正か分からなくなる。

| 覚えさせたいこと | 置き場所 |
| --- | --- |
| 一度きりの事実・その場の判断 | どこにも書かない。やって終わり |
| 常に守るべき制約（〜するな、〜を使え） | この AGENTS.md の「守ること」に1行 |
| ツールの仕様・画面の中身 | `docs/FEATURES.md` |
| なぜその設計にしたかの理由 | `docs/DECISIONS.md` に ADR を追加 |
| 画面の作法・余白・タップ領域 | `docs/UI-GUIDELINES.md` |
| 次に何を作るか | `docs/ROADMAP.md` |
| 3回以上繰り返した、順序のある作業手順 | `.claude/skills/` に新しいスキル |

### スキルの増減は自分で判断してよい（ユーザーに管理させない）

**既定は「作らない」。** スキルは名前と説明が毎回コンテキストに載るので、
**増やすほど本当に必要な1つが埋もれる**。判断は「作る理由があるか」ではなく
「作らずに済ませられないか」で行う。ほとんどは上の表の別の場所に1行書けば足りる。

作ってよいのは `add-skill` スキルの条件を**すべて**満たすときだけ。
とくに「同じ手順を実際に3回以上こなした」は必須で、**推測で手順書を作らない**。

- 上限は **4個**（`src/test/skills.test.ts` が検査）。
  **満杯なら、追記・統合・削除で自分で枠を作る。上限の数字を書き換えて解決しない。**
- 手順が実装と食い違ったら、その場で直すか削除する。放置すると
  「存在しないファイルを指しているスキル」としてテストが落ちる。
- 承認は不要。ただし**実装と混ぜず単独でコミット**し（revert 1回で消せるように）、
  完了報告に1行だけ書く。

## 守ること（違反しやすい順）

1. **`registry.ts` にツールを登録する。** ルーターや画面を直接いじってツールを足さない。
2. **時間は必ず `Date.now()` の差分で数える。** `setInterval` の呼ばれた回数で数えない。
   スマホはタブが裏に回ると間引かれるので、必ずズレる。時刻更新は `useTicker` を使う。
3. **色・余白・角丸は `tokens.css` の CSS 変数を使う。** 生の `#hex` や `px` を直書きしない。
4. **押せる要素は 44x44px 以上。** `--tap-min` を使う。
5. **`input` の font-size を 16px 未満にしない。** iOS Safari が勝手にズームする。
6. **保存は `persisted()` のみ。** `localStorage` / `indexedDB` を直接呼ばない。
7. **ユーザーのデータを外部に送らない。** 分析・ログ送信・外部 API 呼び出しを勝手に足さない。
   ゲームのランキングサーバーも作らない（ADR-0008）。
8. **ハイスコア系ゲームの中で `Math.random()` を使わない。** `shared/game/` のシード付き乱数を使う。
   使うと「全員が同じお題で競う」デイリーチャレンジが成立しなくなる。
   - 対象: `game-2048` / `game-tap` / `game-reflex`
   - **対象外: `dice` と `chinchiro`。** こちらは再現性があるとむしろ困る
     （その場の対戦なので、毎回本当にランダムであるべき）。`Math.random()` を使ってよい。
   - **`trade` は分割型: デイリーはシード付き、フリープレイは `Math.random()` 可。**
     デイリーは日をまたいで資産・在庫を持ち越す「みんなで比べる」ではなく
     「積み重ねを共有する」ゲームだが、それでも同じ日に見る相場・ニュースは
     `createRng(dailySeed(...))` から決定的に生成する（リロードで予言や相場が
     変わると信頼できなくなるため）。フリープレイはデイリーとは別の財布の
     使い捨てサンドボックスなので `Math.random()` 由来の種でよい（ADR-0008 追記参照）。
9. **`docs/` は生きたドキュメント。** 実装が仕様と食い違ったら、コードと docs の両方を直す。

## ユーザーとの進め方

- 大きな仕様変更・機能の追加削除・技術スタックの変更は、**先に決め打ちで進めず相談する**。
  「こういう方向でどうか」という提案は歓迎。決定はユーザーと一緒に行う。
- 些細な実装の詳細（変数名・内部構造・CSS の書き方）は相談不要、そのまま進めてよい。
- 説明・コメント・コミットメッセージ・ドキュメントは **日本語**で書く。

## Git

> **`git init` 済み。ブランチは `main`、リモートは `origin`
> (`github.com/loki-co-sudo/loki_zenbu`) が設定済み。**
> AI は `git push` / `git remote` を勝手に実行しないこと。push はユーザーが明示的に
> 許可したときだけ。

以下に従う:

- コミットメッセージは **英語のプレフィックス** + **日本語の説明**。
  - `feat:` / `fix:` / `chore:` / `docs:` / `refactor:` / `test:` / `style:`
  - 例: `feat: ストップウォッチにラップ機能を追加`
- **実装タスクが終わったら commit まで行う。** ただし:
  - `npm run verify` が通っていないコミットは作らない。
  - `push` はユーザーがリモートを設定し、明示的に許可してからにする。
- `main` に直接コミットしてよい（個人プロジェクトのため）。

## デプロイ

Vercel に静的サイトとして出す。設定は `vercel.json` 済み。

- Build Command: `npm run build` / Output: `dist`
- SPA なので全パスを `index.html` に rewrite している（`/t/stopwatch` を直接開けるように）。
- **初回のプロジェクト連携はユーザーが行う。** AI は `vercel` CLI を勝手に実行しない。

## 記事化について

`npm run verify` が通って機能が一区切りしたら、`~/projects/Loki-Saga`(技術記事の下書き
リポジトリ)への記事化を聞かれなくても提案してよい。公開の可否は必ずチャットで確認する
(このリポジトリのpush方針とは別枠)。詳細は `Loki-Saga/AGENTS.md` 参照。
