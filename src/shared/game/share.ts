/**
 * 結果の共有カード。Wordle方式(URLを踏まなくても勝敗が分かる短いテキスト)。
 *
 * 例:
 * ```
 * ぜんぶ 🧩2048  7/31
 * スコア 12,480  最大タイル 1024
 * 🟩🟩🟩🟨⬜  自己ベスト更新！
 * ```
 */

export type ShareCardInput = {
  /** 例: `🧩2048` */
  gameLabel: string;
  /** 例: `7/31` */
  dateLabel: string;
  /** スコアの要約行。ゲームごとに内容が違うので呼び出し側で組み立てる。 */
  statsLine: string;
  /** 絵文字グリッドなど、任意の追加行。 */
  gridLine?: string;
  isDaily: boolean;
  isNewBest?: boolean;
};

export function buildShareText(input: ShareCardInput): string {
  const lines = [`ぜんぶ ${input.gameLabel}  ${input.dateLabel}`, input.statsLine];

  if (input.gridLine) {
    lines.push(input.isNewBest ? `${input.gridLine}  自己ベスト更新！` : input.gridLine);
  } else if (input.isNewBest) {
    lines.push('自己ベスト更新！');
  }

  if (!input.isDaily) lines.push('フリー');

  return lines.join('\n');
}

/** `navigator.share` があればそちらを、無ければクリップボードを使う。 */
export function pickShareMethod(hasNativeShare: boolean): 'share' | 'clipboard' {
  return hasNativeShare ? 'share' : 'clipboard';
}

type ShareCapableNavigator = Navigator & { share?: (data: ShareData) => Promise<void> };

/**
 * 共有を実行する。`navigator.share()` を試し、非対応/失敗ならクリップボードにコピーする。
 * ブラウザAPIへの薄いラッパーなのでユニットテストの対象にしない
 * (`pickShareMethod` / `buildShareText` の方でロジックを検証する)。
 */
export async function shareResult(text: string): Promise<'shared' | 'copied' | 'failed'> {
  const nav = navigator as ShareCapableNavigator;
  const method = pickShareMethod(typeof nav.share === 'function');

  try {
    if (method === 'share' && nav.share) {
      await nav.share({ text });
      return 'shared';
    }
    await navigator.clipboard.writeText(text);
    return 'copied';
  } catch {
    return 'failed';
  }
}
