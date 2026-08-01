import { needsExplicitPermission, requestSensorPermission, type SensorEventCtor } from '@/shared/device/motionPermission';
import { useSecrets } from './secretsStore';
import { triggerShakeShuffle } from './shakeShuffle';

/** 静止時は重力だけで ~9.8 m/s²。振った瞬間はこれを大きく超える。 */
export const SHAKE_MAGNITUDE_THRESHOLD = 20;
/** 1回のシェイクで何度も発火しないための不応期。 */
export const SHAKE_COOLDOWN_MS = 2000;

type Acceleration = { x: number | null; y: number | null; z: number | null };

/** 加速度ベクトルの大きさがシェイクとみなせる閾値を超えているか(純粋関数)。 */
export function isShakeMagnitude(accel: Acceleration, threshold = SHAKE_MAGNITUDE_THRESHOLD): boolean {
  const { x, y, z } = accel;
  if (x === null || y === null || z === null) return false;
  return Math.sqrt(x * x + y * y + z * z) >= threshold;
}

let listening = false;
let lastTriggeredAt = 0;

function handleMotion(e: DeviceMotionEvent): void {
  const a = e.accelerationIncludingGravity;
  if (!a || !isShakeMagnitude(a)) return;
  const now = Date.now();
  if (now - lastTriggeredAt < SHAKE_COOLDOWN_MS) return;
  lastTriggeredAt = now;

  const secrets = useSecrets.getState();
  if (!secrets.isSecretEnabled('shake')) return;
  triggerShakeShuffle();
  secrets.discoverSecret('shake');
}

function startListening(): void {
  if (listening) return;
  listening = true;
  window.addEventListener('devicemotion', handleMotion);
}

function getCtor(): (typeof DeviceMotionEvent & SensorEventCtor) | undefined {
  return typeof DeviceMotionEvent !== 'undefined' ? (DeviceMotionEvent as typeof DeviceMotionEvent & SensorEventCtor) : undefined;
}

/**
 * アプリ起動時に一度だけ呼ぶ(`main.tsx`)。明示的な許可が要らない環境(Android等)では
 * そのまま待ち受けを始める。iOS 13+ など許可が要る環境では、ユーザー操作の中からしか
 * `requestPermission()` を呼べないため、`requestShakePermission()` が呼ばれるまで待つ。
 */
export function bindShakeDetector(): void {
  const ctor = getCtor();
  if (!ctor) return;
  if (!needsExplicitPermission(ctor)) startListening();
}

/** このブラウザでシェイク検知の前に明示的な許可を取る必要があるか。 */
export function needsShakePermissionRequest(): boolean {
  return needsExplicitPermission(getCtor());
}

/** 裏メニューの「有効にする」ボタン(ユーザー操作)から呼ぶ。 */
export async function requestShakePermission(): Promise<'granted' | 'denied' | 'unsupported'> {
  const result = await requestSensorPermission(getCtor());
  if (result === 'granted') startListening();
  return result;
}
