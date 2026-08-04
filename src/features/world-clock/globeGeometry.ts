/**
 * 3D地球儀(T-820)の座標計算だけを切り出した純関数群。three.js にも DOM にも
 * 依存しないので、実際にレンダリングせずテストできる。
 *
 * 緯度経度と3D単位ベクトルの変換規約(球のローカル座標系):
 *   x = cos(lat) * sin(lon)
 *   y = sin(lat)
 *   z = cos(lat) * cos(lon)
 * (lon=0 が +z 向き、東経が +x 側に回る右手系。`Globe.tsx` 側の球の初期姿勢もこれに合わせる)
 */

export type Vector3 = { x: number; y: number; z: number };
export type LatLon = { lat: number; lon: number };

/** ドラッグ距離(px)→回転角(ラジアン)の変換係数。`Globe.tsx` と e2e テストの両方から参照する。 */
export const DRAG_SENSITIVITY = 0.008;

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

function toDeg(rad: number): number {
  return (rad * 180) / Math.PI;
}

/** 緯度経度(度)を、半径1の球面上の3D単位ベクトルに変換する。 */
export function latLonToVector3(lat: number, lon: number): Vector3 {
  const latRad = toRad(lat);
  const lonRad = toRad(lon);
  return {
    x: Math.cos(latRad) * Math.sin(lonRad),
    y: Math.sin(latRad),
    z: Math.cos(latRad) * Math.cos(lonRad),
  };
}

/** 3Dベクトル(原点からの向きだけを見る。大きさは問わない)を緯度経度(度)に変換する。 */
export function vector3ToLatLon(v: Vector3): LatLon {
  const radius = Math.hypot(v.x, v.y, v.z);
  if (radius < 1e-9) return { lat: 0, lon: 0 };
  const lat = toDeg(Math.asin(clamp(v.y / radius, -1, 1)));
  const lon = toDeg(Math.atan2(v.x, v.z));
  return { lat, lon };
}

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

/**
 * 単位ベクトル2点(球面上)を近似的に結ぶ中間点列。線形補間してから正規化し直す
 * (厳密な大円のslerpではないが、`worldMapOutline.ts` の頂点間隔は十分細かいため
 * 見た目の差はほぼ無い)。細分割しないと、隣接頂点を直線(弦)で結んだときに
 * 球の内側へ沈み込んで見えてしまう。
 */
export function subdivideOnSphere(a: Vector3, b: Vector3, segments: number): Vector3[] {
  const points: Vector3[] = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const x = a.x + (b.x - a.x) * t;
    const y = a.y + (b.y - a.y) * t;
    const z = a.z + (b.z - a.z) * t;
    const len = Math.hypot(x, y, z) || 1;
    points.push({ x: x / len, y: y / len, z: z / len });
  }
  return points;
}

/**
 * 大陸の輪郭(緯度経度の多角形、`worldMapOutline.ts` 参照)を、半径1の球面に沿った
 * 閉じた折れ線の頂点座標(x,y,z順に並んだフラット配列)に変換する。
 * `THREE.BufferAttribute` にそのまま渡せる形。最後の頂点は最初の頂点に戻る
 * (多角形を閉じる)。`THREE.Line`(閉路も含めて明示的に頂点で表現する)向けで、
 * `THREE.LineLoop` 用の暗黙の閉じ辺は使わない(二重に閉じ辺を描かないため)。
 */
export function continentOutlinePositions(polygon: readonly LatLon[], segmentsPerEdge = 8): number[] {
  const positions: number[] = [];
  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[i]!;
    const b = polygon[(i + 1) % polygon.length]!;
    const segment = subdivideOnSphere(latLonToVector3(a.lat, a.lon), latLonToVector3(b.lat, b.lon), segmentsPerEdge);
    const points = i === 0 ? segment : segment.slice(1);
    for (const p of points) positions.push(p.x, p.y, p.z);
  }
  return positions;
}

/** 地球上の2点間の大円距離(km)。地球の平均半径6371kmで計算する。 */
export function greatCircleDistanceKm(a: LatLon, b: LatLon): number {
  const EARTH_RADIUS_KM = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(clamp(h, 0, 1)));
}
