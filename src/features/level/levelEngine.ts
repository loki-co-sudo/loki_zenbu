/**
 * 水平器。`devicemotion` の重力加速度成分から前後(beta相当)・左右(gamma相当)の傾きを出す純関数。
 * `accelerationIncludingGravity` を使う(`acceleration` は重力を除いた値で、静止時に0になり
 * 水平器としては使えない)。
 */

export type GravityLike = {
  x: number | null;
  y: number | null;
  z: number | null;
};

export type Tilt = { frontBackDeg: number; leftRightDeg: number };

/** 重力加速度ベクトルから傾き(度)を出す。取れなければ null。 */
export function tiltFromGravity(gravity: GravityLike): Tilt | null {
  const { x, y, z } = gravity;
  if (x === null || y === null || z === null) return null;
  // atan2 で重力ベクトルの向きから角度を求める。z(端末に垂直な軸)を基準にする。
  const frontBackDeg = (Math.atan2(y, z) * 180) / Math.PI;
  const leftRightDeg = (Math.atan2(x, z) * 180) / Math.PI;
  return { frontBackDeg, leftRightDeg };
}

/** 較正: 基準にしたい傾きを引いて、その場を0とみなす。 */
export function calibrate(tilt: Tilt, baseline: Tilt): Tilt {
  return {
    frontBackDeg: tilt.frontBackDeg - baseline.frontBackDeg,
    leftRightDeg: tilt.leftRightDeg - baseline.leftRightDeg,
  };
}

/** 「ほぼ水平」とみなすしきい値(度)。気泡を緑にする判定に使う。 */
export const LEVEL_THRESHOLD_DEG = 2;

export function isLevel(tilt: Tilt): boolean {
  return Math.abs(tilt.frontBackDeg) <= LEVEL_THRESHOLD_DEG && Math.abs(tilt.leftRightDeg) <= LEVEL_THRESHOLD_DEG;
}
