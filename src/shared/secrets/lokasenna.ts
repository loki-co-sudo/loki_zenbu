/**
 * T-708「暴言モード」。古エッダ『ロカセナ』(ロキが神々を1人ずつなじる詩)の
 * 直接引用ではなく、その毒舌ぶりを借りたオリジナルの日本語の一言集。
 */
export const LOKASENNA_LINES = [
  'へえ、まだそんな計算をしているのか。',
  '本当にそれで合ってると思っているのか？',
  'ゼロで割ろうとしたお前の性根、見せてもらったぞ。',
  '空欄が一番似合っているな、お前には。',
  '書くことがないなら、黙っているのが賢いぞ。',
  'その程度で満足するとは、お前らしい。',
  '騙されやすいやつほど、面白い。',
  '退屈だ。もっと私を驚かせてみろ。',
] as const;

/** 切り替わって見えている時間(ms)。 */
export const LOKASENNA_DURATION_MS = 3000;

export function randomLokasennaLine(): string {
  const index = Math.floor(Math.random() * LOKASENNA_LINES.length);
  return LOKASENNA_LINES[index] ?? LOKASENNA_LINES[0];
}
