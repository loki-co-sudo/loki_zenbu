/**
 * OS/ブラウザの「視差効果を減らす」設定。演出(振る/転がる/スクロールする等)を
 * 飛ばして即座に結果を出すツール(チンチロ・サイコロ等)で共通に使う。
 */
export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
