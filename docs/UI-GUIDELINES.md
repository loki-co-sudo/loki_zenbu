# UI-GUIDELINES — スマホ向け画面の作法

このアプリは**片手でスマホを持って使う**前提で作る。PC 幅は最適化しない。

## 破ってはいけない5つ

1. **押せる要素は 44x44px 以上。** `min-height: var(--tap-min)` を使う。
   → `expectTapTargets` が E2E で落とす。
2. **横スクロールを出さない。** 固定幅・長い数値・はみ出す flex に注意。
   → `expectNoHorizontalOverflow` が E2E で落とす。
3. **`input` の font-size を 16px 未満にしない。** iOS Safari がフォーカス時に勝手にズームする。
   `global.css` で `max(16px, ...)` を効かせてあるので、個別に上書きしないこと。
4. **色・余白・角丸は `tokens.css` の変数から選ぶ。** 生の `#hex` / `px` を直書きしない。
   欲しい値が無ければ、その場で書かずにトークンを追加してから使う。
5. **セーフエリアの処理は `AppShell` に任せる。** 個別ページで `padding-bottom` を足して
   タブバーを避けようとしない（二重に空いて間延びする）。

## レイアウト

- 画面の最大幅は `--content-max` (560px)。タブレットでも間延びしない。
- 縦方向の間隔は `--sp-*` の4pxグリッドから選ぶ。中間値を作らない。
- 主要な操作は**画面の下半分**に置く。上端は親指が届かない。
- 一覧は上から新しい順が既定（ラップ・メモ・履歴）。
- ある区画を「スクロールなしで画面ぴったりに収めたい」ときは、`height: 100%`
  ではなく `calc(100dvh - 固定要素の合計)` を使う。`ToolScreen`/`AppShell` は
  `min-height` の連鎖でできているため、同じ `.body` 内のどこか(離れた
  兄弟要素でもよい)の中身が長いと、`height: 100%` はその伸びた後の値を
  拾ってしまい、目的の区画が画面から溢れる。`dvh` は兄弟要素の中身に
  左右されない実ビューポート基準なので安全(詳細は ADR-0036)。

## トークンの使い分け

| 用途 | 変数 |
| --- | --- |
| 背景 | `--bg` |
| カード・面 | `--surface` → `--surface-2` → `--surface-3` の順に浮かせる |
| 枠線 | `--border` |
| 本文 | `--text` / 補足 `--text-muted` / 弱い注記 `--text-faint` |
| 主要ボタン・選択中 | `--accent` |
| 破壊的操作 | `--danger` |
| カテゴリ色 | `--cat-time` / `--cat-calc` / `--cat-note` / `--cat-device` |

角丸は、ボタン・入力 `--r-md`、カード・タイル `--r-lg`、ピル `--r-full`。

## タイポ

| 用途 | サイズ |
| --- | --- |
| 画面タイトル | `--fs-md` (太字) |
| セクション見出し | `--fs-sm` (太字, `--text-muted`) |
| 本文 | `--fs-md` |
| 補足・メタ情報 | `--fs-xs` |
| 大きな数字（タイマー等） | `--fs-display` |

**数字を並べるところは必ず** `font-family: var(--font-numeric)` +
`font-variant-numeric: tabular-nums`。これが無いと 1 と 8 で幅が変わり、
時間表示が毎秒がたつく。

## 共通部品を使う

自前で組む前にこれらを探すこと。無ければ `src/shared/ui/` に足す（2つ目の利用者が出てから）。

| 部品 | 用途 |
| --- | --- |
| `Button` | すべてのボタン。`variant`: `primary` / `secondary` / `ghost` / `danger` |
| `Card` | 設定項目や情報のグループ化 |
| `EmptyState` | データが0件のとき。**空白のまま放置しない** |
| `ToolScreen` | ツール画面のガワ。`ToolRoute` が自動で被せるので各ツールは書かない |

## 操作感

- ボタンは押下時に `transform: scale(0.97)`（`Button` に実装済み）。
- 触覚フィードバックは短く: `navigator.vibrate?.(10)`。
  **必ず optional chaining で呼ぶ**（iOS Safari は `vibrate` を持たない）。
- アニメーションは 150ms 以下。`prefers-reduced-motion` は `global.css` で無効化済み。
- 破壊的操作は確認を挟む。取り消せる操作なら確認せず、代わりに取り消し手段を出す。

## アクセシビリティ

- アイコンだけのボタンには `aria-label` を必ず付ける（E2E も `getByLabel` で掴む）。
- 絵文字は `aria-hidden="true"` にする。読み上げがノイズになる。
- トグルには `aria-pressed`、ラジオ的な選択には `role="radio"` + `aria-checked`。
- 状態の通知は `role="status"`。
- 文字と背景のコントラストは 4.5:1 以上を、**ライト・ダーク両方**で満たす。

## ダークとライト

ダークが既定。ライトは `:root[data-theme='light']` で変数を差し替えるだけで成立させる。
コンポーネント側に `@media (prefers-color-scheme)` を書かないこと
（テーマ切替の手動設定が効かなくなる）。

## E2E での確かめ方

新しい画面を作ったら、E2E の最後にこの1行を必ず置く:

```ts
import { expectMobileFriendly } from './helpers/mobile';
// ...
await expectMobileFriendly(page);
```

**落ちたらしきい値を緩めず、CSS を直す。** これはスマホでの使い勝手そのものを守る検査であり、
人間の目視確認の代わりに置いてあるもの。
