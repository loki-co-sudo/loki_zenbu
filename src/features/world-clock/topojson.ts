import type { LatLon } from './globeGeometry';

/**
 * TopoJSON(`land-110m.json`)を緯度経度のポリゴン列にデコードする自前の純関数群。
 * `topojson-client` 等のライブラリは使わず(新規依存を増やさない方針、
 * ADR-0035参照)、必要な最小限のデコード(量子化差分の復元とarcの連結)だけを実装する。
 *
 * 参考: https://github.com/topojson/topojson-specification
 */

export type Transform = { scale: readonly [number, number]; translate: readonly [number, number] };

/** TopoJSON の1本のarc(量子化差分符号化済みの点列)を、実際の経度緯度の点列に復元する。 */
export function decodeArc(rawArc: readonly (readonly number[])[], transform: Transform): LatLon[] {
  const [sx, sy] = transform.scale;
  const [tx, ty] = transform.translate;
  let x = 0;
  let y = 0;
  const points: LatLon[] = [];
  for (const point of rawArc) {
    x += point[0] ?? 0;
    y += point[1] ?? 0;
    points.push({ lon: x * sx + tx, lat: y * sy + ty });
  }
  return points;
}

/**
 * リング(閉じた輪)を構成するarcインデックスの列を、1本の緯度経度の点列に連結する。
 * 負のインデックス`i`は「`~i`番目のarcを逆順に使う」というTopoJSONの規約
 * (ビット反転。`~i === -i-1`なので `-1→0`、`-2→1`…と対応する)。
 * 隣接するarc同士は端点を共有しているため、2本目以降のarcは先頭の点を1つ省いて繋ぐ
 * (でないと同じ点が二重に入ってしまう)。
 */
export function joinArcsForRing(arcIndices: readonly number[], decodedArcs: readonly LatLon[][]): LatLon[] {
  const points: LatLon[] = [];
  for (const rawIndex of arcIndices) {
    const reversed = rawIndex < 0;
    const index = reversed ? ~rawIndex : rawIndex;
    const arc = decodedArcs[index]!;
    const ordered = reversed ? [...arc].reverse() : arc;
    const toAdd = points.length === 0 ? ordered : ordered.slice(1);
    points.push(...toAdd);
  }
  return points;
}

/** `land-110m.json` の型(このアプリで使う最小限のフィールドだけ)。 */
export type LandTopology = {
  transform: Transform;
  arcs: readonly (readonly (readonly number[])[])[];
  objects: {
    land: {
      geometries: readonly { type: 'MultiPolygon'; arcs: readonly (readonly (readonly number[])[])[] }[];
    };
  };
};

/**
 * `land-110m.json` の `land`(MultiPolygon、陸地全体)を、ポリゴンごとの緯度経度点列
 * (外周のみ。陸地データに湖などの穴は無いため各ポリゴンのリングは常に1つ)の配列に変換する。
 */
export function landPolygonsFromTopology(topology: LandTopology): LatLon[][] {
  const decodedArcs = topology.arcs.map((arc) => decodeArc(arc, topology.transform));
  const geometry = topology.objects.land.geometries[0];
  if (!geometry) return [];
  return geometry.arcs.map((rings) => joinArcsForRing(rings[0] ?? [], decodedArcs));
}
