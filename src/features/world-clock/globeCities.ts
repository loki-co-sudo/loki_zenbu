import { greatCircleDistanceKm, type LatLon } from './globeGeometry';

/**
 * 地球儀タップ→時刻表示のための、主要都市の緯度経度テーブル(近似値)。
 *
 * 本物の海岸線データ(GeoJSON等)を持たずに「タップした位置の時刻」を出すための
 * 割り切り: 実際のタイムゾーン境界ではなく、**最も近い主要都市**をタップ地点の
 * 代表として採用する(海上や境界付近をタップすると、実際とは違う国の都市が
 * 選ばれることがあるが、地球儀の主用途(だいたいの位置感覚で時刻を知る)には
 * 十分な近似とした)。`zone` は `worldClockStore.ts` の候補と同じ IANA タイムゾーンIDを使う。
 */
export type GlobeCity = {
  zone: string;
  lat: number;
  lon: number;
};

export const GLOBE_CITIES: GlobeCity[] = [
  { zone: 'Asia/Tokyo', lat: 35.68, lon: 139.65 },
  { zone: 'Asia/Seoul', lat: 37.57, lon: 126.98 },
  { zone: 'Asia/Shanghai', lat: 31.23, lon: 121.47 },
  { zone: 'Asia/Taipei', lat: 25.03, lon: 121.56 },
  { zone: 'Asia/Hong_Kong', lat: 22.32, lon: 114.17 },
  { zone: 'Asia/Singapore', lat: 1.35, lon: 103.82 },
  { zone: 'Asia/Bangkok', lat: 13.75, lon: 100.5 },
  { zone: 'Asia/Jakarta', lat: -6.21, lon: 106.85 },
  { zone: 'Asia/Manila', lat: 14.6, lon: 120.98 },
  { zone: 'Asia/Kuala_Lumpur', lat: 3.14, lon: 101.69 },
  { zone: 'Asia/Kolkata', lat: 22.57, lon: 88.36 },
  { zone: 'Asia/Karachi', lat: 24.86, lon: 67.01 },
  { zone: 'Asia/Dhaka', lat: 23.81, lon: 90.41 },
  { zone: 'Asia/Dubai', lat: 25.2, lon: 55.27 },
  { zone: 'Asia/Riyadh', lat: 24.71, lon: 46.68 },
  { zone: 'Asia/Tehran', lat: 35.69, lon: 51.39 },
  { zone: 'Asia/Istanbul', lat: 41.01, lon: 28.98 },
  { zone: 'Europe/Moscow', lat: 55.76, lon: 37.62 },
  { zone: 'Africa/Cairo', lat: 30.04, lon: 31.24 },
  { zone: 'Africa/Johannesburg', lat: -26.2, lon: 28.05 },
  { zone: 'Africa/Nairobi', lat: -1.29, lon: 36.82 },
  { zone: 'Africa/Lagos', lat: 6.52, lon: 3.38 },
  { zone: 'Europe/Paris', lat: 48.85, lon: 2.35 },
  { zone: 'Europe/London', lat: 51.51, lon: -0.13 },
  { zone: 'Europe/Berlin', lat: 52.52, lon: 13.41 },
  { zone: 'Europe/Madrid', lat: 40.42, lon: -3.7 },
  { zone: 'Europe/Rome', lat: 41.9, lon: 12.5 },
  { zone: 'Europe/Amsterdam', lat: 52.37, lon: 4.9 },
  { zone: 'Europe/Stockholm', lat: 59.33, lon: 18.07 },
  { zone: 'Europe/Athens', lat: 37.98, lon: 23.73 },
  { zone: 'Europe/Warsaw', lat: 52.23, lon: 21.01 },
  { zone: 'America/New_York', lat: 40.71, lon: -74.01 },
  { zone: 'America/Chicago', lat: 41.88, lon: -87.63 },
  { zone: 'America/Denver', lat: 39.74, lon: -104.99 },
  { zone: 'America/Los_Angeles', lat: 34.05, lon: -118.24 },
  { zone: 'America/Anchorage', lat: 61.22, lon: -149.9 },
  { zone: 'America/Toronto', lat: 43.65, lon: -79.38 },
  { zone: 'America/Mexico_City', lat: 19.43, lon: -99.13 },
  { zone: 'America/Bogota', lat: 4.71, lon: -74.07 },
  { zone: 'America/Lima', lat: -12.05, lon: -77.04 },
  { zone: 'America/Santiago', lat: -33.45, lon: -70.67 },
  { zone: 'America/Buenos_Aires', lat: -34.6, lon: -58.38 },
  { zone: 'America/Sao_Paulo', lat: -23.55, lon: -46.63 },
  { zone: 'Pacific/Honolulu', lat: 21.31, lon: -157.86 },
  { zone: 'Pacific/Auckland', lat: -36.85, lon: 174.76 },
  { zone: 'Australia/Sydney', lat: -33.87, lon: 151.21 },
  { zone: 'Australia/Melbourne', lat: -37.81, lon: 144.96 },
  { zone: 'Australia/Perth', lat: -31.95, lon: 115.86 },
  { zone: 'UTC', lat: 0, lon: 0 },
];

/** タップした緯度経度に最も近い都市を返す(大円距離が最小のもの)。 */
export function nearestCity(point: LatLon, cities: readonly GlobeCity[] = GLOBE_CITIES): GlobeCity {
  let best = cities[0]!;
  let bestDistance = Infinity;
  for (const city of cities) {
    const distance = greatCircleDistanceKm(point, city);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = city;
    }
  }
  return best;
}
