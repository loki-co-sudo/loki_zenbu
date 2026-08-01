import qrcodegen from 'qrcode-generator';

/**
 * QRコードの生成・読み取り判定ロジック。
 *
 * 生成は `qrcode-generator`(依存追加、ユーザー承認済み。2026-08-01)を使う。
 * 軽量・依存ゼロのライブラリで、誤り訂正レベルの計算とビット配置だけを任せ、
 * 実際の描画(Canvas)はこちらで行う。
 */

export type QrMatrix = boolean[][];

/**
 * テキストからQRコードのモジュール(マス目)配列を作る。
 * 空文字、または長すぎて符号化できない場合は `null`(呼び出し側で案内を出し分ける)。
 */
export function buildQrMatrix(text: string): QrMatrix | null {
  if (text.trim() === '') return null;
  try {
    // typeNumber 0 = 内容に収まる最小サイズを自動選択。
    const qr = qrcodegen(0, 'M');
    qr.addData(text);
    qr.make();
    const size = qr.getModuleCount();
    const matrix: QrMatrix = [];
    for (let row = 0; row < size; row++) {
      const line: boolean[] = [];
      for (let col = 0; col < size; col++) line.push(qr.isDark(row, col));
      matrix.push(line);
    }
    return matrix;
  } catch {
    return null;
  }
}

/** `BarcodeDetector`(カメラでのQR読み取り)に対応しているか。iOS Safari は非対応。 */
export function hasBarcodeDetector(): boolean {
  return typeof window !== 'undefined' && 'BarcodeDetector' in window;
}
