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

/**
 * 重力加速度ベクトルから傾き(度)を出す。取れなければ null。
 *
 * `atan2(y, z)` / `atan2(x, z)` ではなく、分母を `sqrt(...)`(常に0以上)にした
 * `atan2(y, sqrt(x²+z²))` / `atan2(x, sqrt(y²+z²))` を使う。理由は2つ:
 * - **z の符号に依存しない。** `accelerationIncludingGravity.z` は「水平・画面上向き」
 *   のとき仕様上は+9.8だが、実機(iPhone、2026-08-02にユーザー報告)で-9.8を返すことを
 *   確認した。分母を2乗和のsqrtにすると z の符号がどちらでも水平なら0になり、
 *   実機ごとの符号の違いに賭ける必要が無くなる。
 * - **結果が常に(-90°, 90°)に収まり、±180°をまたぐ不連続点が構造的に存在しない。**
 *   水平器は「だいたい水平かどうか」を見る用途なので±90°で十分なうえ、
 *   分母が0以上である限り atan2 の出力はこの範囲を出ない。旧式だと z が0付近
 *   (端末を縦に近い角度で持ったとき)で符号がわずかに反転し得るときに、少し
 *   傾けただけで表示が ±180° をまたいで大きく飛ぶ(「ワープ」)不具合があった。
 */
export function tiltFromGravity(gravity: GravityLike): Tilt | null {
  const { x, y, z } = gravity;
  if (x === null || y === null || z === null) return null;
  const frontBackDeg = (Math.atan2(y, Math.hypot(x, z)) * 180) / Math.PI;
  const leftRightDeg = (Math.atan2(x, Math.hypot(y, z)) * 180) / Math.PI;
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

/**
 * 傾きから、画面上の気泡のオフセット(px)を求める。
 *
 * 実物の水平器の泡は「高い方」へ寄る。CSS は右方向・下方向が正だが、
 * `leftRightDeg`(右に傾くと負になる)は CSS の左右の符号とそのまま一致するのに対し、
 * `frontBackDeg`(手前=上端側に傾くと負になる)は CSS の上下の符号と**逆**になる
 * (上端が下がる=下端が相対的に高い→泡は画面下側=CSSのY正方向へ寄るべきだが、
 * `frontBackDeg` 自体は負になるため)。Y だけ符号を反転して補正する。
 *
 * クランプは x・y を個別に ±maxOffsetPx へではなく、**ベクトルの大きさ**を
 * maxOffsetPx へ丸める(円形クランプ)。個別クランプだと両軸が同時に大きく
 * 傾いたとき気泡の中心が円形の器の角(対角距離)まで届き、`overflow: hidden` の
 * 円い枠からはみ出た部分が欠けた扇形に見えるバグがあった(2026-08-02、
 * ユーザー報告のスクリーンショットで確認)。
 */
export function bubbleOffset(tilt: Tilt, degRange: number, maxOffsetPx: number): { x: number; y: number } {
  const rawX = (tilt.leftRightDeg / degRange) * maxOffsetPx;
  const rawY = (-tilt.frontBackDeg / degRange) * maxOffsetPx;
  const magnitude = Math.hypot(rawX, rawY);
  const scale = magnitude > maxOffsetPx ? maxOffsetPx / magnitude : 1;
  // `+ 0` は -0 を +0 に正規化するため。
  return { x: rawX * scale + 0, y: rawY * scale + 0 };
}
