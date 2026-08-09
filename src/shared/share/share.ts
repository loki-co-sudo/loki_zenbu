/** `navigator.share` があればそちらを、無ければクリップボードを使う。 */
export function pickShareMethod(hasNativeShare: boolean): 'share' | 'clipboard' {
  return hasNativeShare ? 'share' : 'clipboard';
}

type ShareCapableNavigator = Navigator & { share?: (data: ShareData) => Promise<void> };

/**
 * 共有を実行する。`navigator.share()` を試し、非対応/失敗ならクリップボードにコピーする。
 * サーバーは介さず、OSの共有シートかクリップボードに渡すだけ。
 * ブラウザAPIへの薄いラッパーなのでユニットテストの対象にしない
 * (`pickShareMethod` の方でロジックを検証する)。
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
