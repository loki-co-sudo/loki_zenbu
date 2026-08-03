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
