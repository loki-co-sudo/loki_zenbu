/**
 * 方位磁針。`deviceorientation` イベントから方角(0〜360度、北=0)を出す純関数。
 * ブラウザ間の差異を吸収する:
 * - iOS Safari は `webkitCompassHeading` を持ち、これは既に「北からの角度」そのもの。
 * - それ以外(Android Chrome 等)は `alpha` を使うが、`alpha` は反時計回りに増えるため
 *   `360 - alpha` で北からの角度に変換する。
 */

export type OrientationEventLike = {
  alpha: number | null;
  webkitCompassHeading?: number;
};

/** イベントから方角(0〜360度、北=0、時計回り)を取り出す。取れなければ null。 */
export function headingFromEvent(event: OrientationEventLike): number | null {
  if (typeof event.webkitCompassHeading === 'number' && !Number.isNaN(event.webkitCompassHeading)) {
    return normalizeDeg(event.webkitCompassHeading);
  }
  if (event.alpha === null || Number.isNaN(event.alpha)) return null;
  return normalizeDeg(360 - event.alpha);
}

function normalizeDeg(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

const CARDINALS = ['北', '北北東', '北東', '東北東', '東', '東南東', '南東', '南南東', '南', '南南西', '南西', '西南西', '西', '西北西', '北西', '北北西'];

/** 16方位のラベル。 */
export function cardinalOf(headingDeg: number): string {
  const index = Math.round(normalizeDeg(headingDeg) / 22.5) % 16;
  return CARDINALS[index]!;
}
