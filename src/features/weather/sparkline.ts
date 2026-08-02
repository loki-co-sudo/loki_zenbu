/**
 * 気温の推移を表す折れ線(スパークライン)の座標計算。
 * 描画(SVG)から計算ロジックを切り出し、純関数として単体テストできるようにした。
 */

export type Point = { x: number; y: number };

/**
 * `values`(欠測は null)を、幅`width`・高さ`height`のSVG座標系に均等割り付けする。
 * 各点のx座標は「i番目のセル(幅 = width / values.length)の中央」に固定する
 * (呼び出し側で同じセル幅の横並びチップと重ねて描画するため)。
 * y座標は`values`内の最小/最大を上下端(余白`verticalPadding`ぶん残す)に正規化する。
 * 欠測(null)の点は結果から除く(折れ線がその区間だけ途切れる)。
 */
export function sparklinePoints(
  values: (number | null)[],
  width: number,
  height: number,
  verticalPadding = 6,
): Point[] {
  const n = values.length;
  if (n === 0 || width <= 0 || height <= 0) return [];

  const nums = values.filter((v): v is number => v !== null);
  if (nums.length === 0) return [];

  const min = Math.min(...nums);
  const max = Math.max(...nums);
  const range = max - min || 1;
  const cellWidth = width / n;

  const points: Point[] = [];
  values.forEach((v, i) => {
    if (v === null) return;
    const x = cellWidth * i + cellWidth / 2;
    const y = height - verticalPadding - ((v - min) / range) * (height - verticalPadding * 2);
    points.push({ x, y });
  });
  return points;
}
