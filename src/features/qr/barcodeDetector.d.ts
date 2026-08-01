/**
 * `BarcodeDetector` は実験的な Web API で、TypeScript の標準 DOM lib にまだ無い。
 * 最小限のアンビエント宣言をここに置く(iOS Safari は非対応。`qrEngine.hasBarcodeDetector()` で判定する)。
 */

interface DetectedBarcode {
  readonly rawValue: string;
}

interface BarcodeDetectorOptions {
  formats?: string[];
}

declare class BarcodeDetector {
  constructor(options?: BarcodeDetectorOptions);
  detect(source: CanvasImageSource): Promise<DetectedBarcode[]>;
}
