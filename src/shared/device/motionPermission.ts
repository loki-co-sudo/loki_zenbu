/**
 * `DeviceOrientationEvent` / `DeviceMotionEvent` の許可まわり。`compass` と `level` で共通に使う。
 *
 * **iOS 13+ は `requestPermission()` をユーザーのタップの中から呼ぶ必要がある。**
 * ページ読み込み時に呼んでも失敗する(ブラウザのセキュリティ制約)。
 * それ以外の環境(Android Chrome 等)には `requestPermission` 自体が無く、常に使える。
 */

export type SensorEventCtor = {
  requestPermission?: () => Promise<'granted' | 'denied'>;
};

/** このブラウザで明示的な許可を取る必要があるか(= iOS 13+)。 */
export function needsExplicitPermission(ctor: SensorEventCtor | undefined): boolean {
  return typeof ctor?.requestPermission === 'function';
}

/**
 * 許可を取る。**ユーザー操作(タップ)のハンドラの中から呼ぶこと。**
 * `ctor` 自体が無ければセンサー非対応。`requestPermission` が無ければ(Android等)
 * 許可を取る仕組み自体が無いので常に `'granted'` 扱いにする。
 */
export async function requestSensorPermission(
  ctor: SensorEventCtor | undefined,
): Promise<'granted' | 'denied' | 'unsupported'> {
  if (!ctor) return 'unsupported';
  if (typeof ctor.requestPermission !== 'function') return 'granted';
  try {
    const result = await ctor.requestPermission();
    return result === 'granted' ? 'granted' : 'denied';
  } catch {
    return 'denied';
  }
}
