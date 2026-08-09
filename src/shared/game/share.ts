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

export { pickShareMethod, shareResult } from '@/shared/share/share';
