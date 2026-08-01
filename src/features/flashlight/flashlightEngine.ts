/**
 * 懐中電灯。既定は画面を白く塗るだけ(どの端末でも確実に動く)。
 * カメラのトーチ(`MediaStreamTrack` の `torch` 制約)が使える端末(実質 Android Chrome)では
 * 追加でトーチも出す。iOS Safari 等トーチ非対応の端末には、その導線ごと出さない。
 */

const MIN_BRIGHTNESS = 20;
const MAX_BRIGHTNESS = 100;

/** 明るさ(%)を有効範囲に丸める。 */
export function clampBrightness(value: number): number {
  return Math.min(MAX_BRIGHTNESS, Math.max(MIN_BRIGHTNESS, Math.round(value)));
}

/** カメラのトラックが `torch` 制約に対応しているか。 */
export function hasTorchCapability(capabilities: { torch?: boolean } | undefined | null): boolean {
  return !!capabilities && 'torch' in capabilities;
}
