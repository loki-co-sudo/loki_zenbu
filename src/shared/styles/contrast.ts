/**
 * WCAG 2.1のコントラスト比計算(相対輝度ベース)。`tokens.css` の色が
 * アクセシビリティ基準(通常文字4.5:1、大きい文字/UI部品3:1)を満たすかを
 * ユニットテストで検証するためだけに使う純関数(T-604)。
 */

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function relativeLuminance([r, g, b]: [number, number, number]): number {
  const [rl, gl, bl] = [r, g, b].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * rl! + 0.7152 * gl! + 0.0722 * bl!;
}

/** 2色間のコントラスト比(1〜21)。どちらが明るいかは問わない。 */
export function contrastRatio(hex1: string, hex2: string): number {
  const l1 = relativeLuminance(hexToRgb(hex1));
  const l2 = relativeLuminance(hexToRgb(hex2));
  const [lighter, darker] = l1 > l2 ? [l1, l2] : [l2, l1];
  return (lighter + 0.05) / (darker + 0.05);
}

/** 通常サイズの文字の最低基準(WCAG AA)。 */
export const WCAG_AA_NORMAL_TEXT = 4.5;
/** 大きい文字(18pt以上/14pt太字以上)・UI部品の最低基準(WCAG AA)。 */
export const WCAG_AA_LARGE_TEXT = 3;
