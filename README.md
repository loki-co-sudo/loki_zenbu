# loki_zenbu（ぜんぶ）

カレンダー・電卓・アラーム・ストップウォッチなど、**日常づかいの小さな道具をひとまとめにした
スマホ向け PWA**。ホーム画面に追加すればアプリのように使え、オフラインでも動く。

- データは**この端末の中だけ**に保存される。サーバーには何も送らない。
- スマホ（iOS / Android）向け。片手で使える画面を前提に作っている。

## 使えるツール

### ✅ 実装済み

| ツール | できること |
| --- | --- |
| ⏱️ ストップウォッチ | 経過時間の計測、ラップの記録。閉じても計測は続く |
| ⏲️ タイマー | カウントダウン。**何本でも同時**に動かせる。プリセット（1/3/5/10分）とホイール指定、一時停止・再開、終了時に音とバイブ。閉じても残り時間は正しい |

### 🚧 準備中

| カテゴリ | ツール |
| --- | --- |
| 時間 | ⏰ アラーム / 🍅 ポモドーロ / 🌏 世界時計 / 📅 カレンダー / 😴 睡眠時間の逆算 / 🎉 記念日カウントダウン |
| 計算 | 🧮 電卓 / 📐 単位変換 / 🍻 割り勘 / 🗓️ 日数計算 / 🎲 サイコロ・抽選 |
| 記録 | 📝 メモ / ✅ ToDo / 🔥 習慣トラッカー |
| あそび | 🧩 2048 / 🐹 タップアタック / ⚡ 反応速度 / 🥣 チンチロ |
| 端末 | 🔳 QRコード / 🔦 懐中電灯 / 🧭 方位磁針 / 🫧 水平器 |

**単位変換**はメートル法とヤード・ポンド法の相互換算に対応予定
（インチ・フィート・ヤード・マイル・オンス・ポンド、身長の `5' 6.9"` 表示も）。

**ミニゲーム**はサーバーを持たないまま友人と競えるようにする:
その日の日付から作るシードで**全員が同じお題**になり（デイリーチャレンジ）、
結果はテキストの成績カードとして共有する。オフラインでも遊べる。
**チンチロ**だけは仕組みが別で、その場に集まった 2〜6 人が端末を回して遊ぶ対面のゲーム。

準備中のツールもホーム画面に灰色で並んでいる。進捗は [`docs/ROADMAP.md`](docs/ROADMAP.md) を参照。

### 全体の機能

- ホーム画面でカテゴリ別にツールを一覧、名前・ひらがな・英語で検索
- よく使うツールを ⭐ でお気に入りに登録
- 外観をダーク / ライト / 端末に合わせる から選択
- 全データの書き出し・読み込み・一括削除（機種変更用）

## 動かす

```bash
npm install
npm run dev        # http://localhost:5173
```

スマホの実機で見たいときは `npm run dev -- --host` として、同じ Wi-Fi から表示された
ネットワークアドレスを開く。

### コマンド一覧

| コマンド | 内容 |
| --- | --- |
| `npm run dev` | 開発サーバー（Service Worker は無効） |
| `npm run typecheck` | 型チェック |
| `npm run test` | ユニットテスト (Vitest) |
| `npm run build` | 本番ビルド |
| `npm run preview` | ビルド結果を確認（PWA の動作確認はこちら） |
| `npm run e2e` | E2E テスト（iPhone / Pixel 実寸の Playwright） |
| **`npm run verify`** | **上記を一括実行。「完了」の判定はこれ** |
| `npm run icons` | PWA アイコンを再生成（デザイン変更時のみ） |

### E2E の初回準備

```bash
npx playwright install chromium chromium-headless-shell
```

本物の Safari (WebKit) でも確かめたい場合のみ、追加で:

```bash
sudo npx playwright install-deps webkit
npx playwright install webkit
PW_WEBKIT=1 npm run e2e
```

## デプロイ

Vercel に静的サイトとして置く。設定は `vercel.json` にある。

1. Vercel でリポジトリを import する
2. Framework は Vite、Build Command `npm run build`、Output Directory `dist`（自動検出される）

## 技術スタック

Vite 7 / React 19 / TypeScript (strict) / react-router-dom v7 / zustand + IndexedDB /
date-fns / CSS Modules + デザイントークン / vite-plugin-pwa / Vitest / Playwright

## ドキュメント

| ファイル | 内容 |
| --- | --- |
| [`CLAUDE.md`](CLAUDE.md) | AI エージェント向けの作業指示（開発ループ・完了の定義） |
| [`docs/ROADMAP.md`](docs/ROADMAP.md) | 作業キュー。**開発はここから始める** |
| [`docs/FEATURES.md`](docs/FEATURES.md) | 各ツールの仕様 |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | 全体の構造とデータの流れ |
| [`docs/UI-GUIDELINES.md`](docs/UI-GUIDELINES.md) | スマホ向け画面の作法 |
| [`docs/DECISIONS.md`](docs/DECISIONS.md) | 設計判断の記録 (ADR) |

## AI エージェントで開発を進める

```
/next-task          ロードマップの次のタスクを1つ実装して検証・記録・コミットまで
/loop /next-task    タスクが尽きるか、判断が必要になるまで自律的に回す
/add-tool           新しいツールを追加するときの手順（next-task から自動で使われる）
/add-skill          手順をスキルに切り出してよいかの判断基準と手順
```

エージェントは `.claude/skills/` を自分で増減できる（承認は不要、単独コミットで残る）。
ただし既定は「作らない」で、**同じ手順を3回以上こなしてから**・**5手順以上**・
**4個以内**・**200行以内**という条件付き。`src/test/skills.test.ts` が個数・形式に加えて
**スキルが存在しないファイルを指していないか**まで検査するので、手順書が腐ると
`npm run verify` が落ちる。棚卸しはユーザーではなくエージェント側の仕事。

> **スキルはセッション開始時に読み込まれる。** 作った直後のセッションでは
> `Unknown skill` になり、使えるのは次に起動したときから。

## 既知の制限

- **アラーム・タイマーはアプリを開いている間だけ鳴る。**
  バックエンドを持たない方針のため（[ADR-0002](docs/DECISIONS.md)）。
- 端末機能のツール（QR読み取り・方位磁針など）は iOS で使えないものがある。
  非対応の場合は画面上で明示される。
- データは端末内のみ。他の端末とは同期しない（書き出し / 読み込みで移行する）。
