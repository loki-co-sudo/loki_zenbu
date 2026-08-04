import type { LatLon } from './globeGeometry';

/**
 * 3D地球儀(T-820)に描く、大陸の簡略化した輪郭線データ。
 *
 * ADR-0032 では「本物の海岸線データ(GeoJSON等)は同梱しない」としていたが、
 * 「地球儀に世界地図を貼り付けるか描いてほしい」というユーザー要望(2026-08-04)を
 * 受けて方針を見直した(ADR-0034)。ここにある座標は**実測の海岸線データではなく、
 * 目視でおおまかな大陸の形をなぞった手作業の近似値**(大陸ごとに十数〜二十数点)。
 * 出典・ライセンスが不透明な地図データ(Natural Earth 等)は一切使っていない。
 * 精度より「その大陸だとひと目でわかる」程度の簡略さを優先しているため、
 * 島嶼部・細かい湾入りは大胆に省略している。
 */
export const CONTINENT_POLYGONS: readonly LatLon[][] = [
  // 北アメリカ(中央アメリカを含む)
  [
    { lat: 70, lon: -156 },
    { lat: 60, lon: -166 },
    { lat: 49, lon: -125 },
    { lat: 32, lon: -117 },
    { lat: 20, lon: -105 },
    { lat: 15, lon: -92 },
    { lat: 9, lon: -79 },
    { lat: 18, lon: -88 },
    { lat: 25, lon: -97 },
    { lat: 29, lon: -89 },
    { lat: 25, lon: -80 },
    { lat: 35, lon: -76 },
    { lat: 41, lon: -71 },
    { lat: 45, lon: -67 },
    { lat: 58, lon: -63 },
    { lat: 62, lon: -78 },
    { lat: 70, lon: -95 },
    { lat: 72, lon: -125 },
  ],
  // 南アメリカ
  [
    { lat: 12, lon: -72 },
    { lat: 10, lon: -64 },
    { lat: -2, lon: -50 },
    { lat: -8, lon: -35 },
    { lat: -23, lon: -43 },
    { lat: -34, lon: -58 },
    { lat: -52, lon: -68 },
    { lat: -55, lon: -70 },
    { lat: -42, lon: -73 },
    { lat: -33, lon: -72 },
    { lat: -18, lon: -70 },
    { lat: -4, lon: -81 },
    { lat: 1, lon: -79 },
  ],
  // アフリカ
  [
    { lat: 37, lon: 10 },
    { lat: 31, lon: 32 },
    { lat: 12, lon: 43 },
    { lat: -1, lon: 42 },
    { lat: -18, lon: 36 },
    { lat: -26, lon: 33 },
    { lat: -34, lon: 20 },
    { lat: -29, lon: 17 },
    { lat: -17, lon: 12 },
    { lat: -4, lon: 9 },
    { lat: 4, lon: 9 },
    { lat: 5, lon: -4 },
    { lat: 14, lon: -17 },
    { lat: 21, lon: -17 },
    { lat: 33, lon: -7 },
  ],
  // ヨーロッパ
  [
    { lat: 36, lon: -9 },
    { lat: 43, lon: -9 },
    { lat: 49, lon: -4 },
    { lat: 51, lon: 3 },
    { lat: 57, lon: 10 },
    { lat: 59, lon: 18 },
    { lat: 60, lon: 30 },
    { lat: 52, lon: 39 },
    { lat: 45, lon: 29 },
    { lat: 41, lon: 28 },
    { lat: 38, lon: 23 },
    { lat: 40, lon: 18 },
    { lat: 44, lon: 12 },
    { lat: 43, lon: 7 },
  ],
  // アジア
  [
    { lat: 41, lon: 29 },
    { lat: 35, lon: 36 },
    { lat: 23, lon: 58 },
    { lat: 12, lon: 45 },
    { lat: 15, lon: 43 },
    { lat: 24, lon: 67 },
    { lat: 20, lon: 73 },
    { lat: 8, lon: 77 },
    { lat: 13, lon: 80 },
    { lat: 22, lon: 91 },
    { lat: 16, lon: 98 },
    { lat: 1, lon: 104 },
    { lat: 10, lon: 109 },
    { lat: 23, lon: 117 },
    { lat: 31, lon: 122 },
    { lat: 38, lon: 125 },
    { lat: 43, lon: 132 },
    { lat: 60, lon: 163 },
    { lat: 70, lon: 179 },
    { lat: 75, lon: 100 },
    { lat: 70, lon: 60 },
    { lat: 66, lon: 34 },
  ],
  // オーストラリア
  [
    { lat: -11, lon: 131 },
    { lat: -17, lon: 146 },
    { lat: -28, lon: 153 },
    { lat: -38, lon: 147 },
    { lat: -35, lon: 138 },
    { lat: -32, lon: 115 },
    { lat: -20, lon: 113 },
    { lat: -14, lon: 126 },
  ],
];
