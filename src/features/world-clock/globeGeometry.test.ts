import { describe, expect, it } from 'vitest';
import {
  continentOutlinePositions,
  greatCircleDistanceKm,
  latLonToVector3,
  subdivideOnSphere,
  vector3ToLatLon,
} from './globeGeometry';

describe('latLonToVector3', () => {
  it('赤道・経度0は+z方向', () => {
    const v = latLonToVector3(0, 0);
    expect(v.x).toBeCloseTo(0, 10);
    expect(v.y).toBeCloseTo(0, 10);
    expect(v.z).toBeCloseTo(1, 10);
  });

  it('北極点(緯度90)はY軸方向で、経度によらず一定', () => {
    const north1 = latLonToVector3(90, 0);
    const north2 = latLonToVector3(90, 123);
    expect(north1.y).toBeCloseTo(1, 10);
    expect(north1.x).toBeCloseTo(0, 9);
    expect(north1.z).toBeCloseTo(0, 9);
    expect(north2.y).toBeCloseTo(1, 10);
  });

  it('東経90度は赤道上で+x方向', () => {
    const v = latLonToVector3(0, 90);
    expect(v.x).toBeCloseTo(1, 10);
    expect(v.y).toBeCloseTo(0, 10);
    expect(v.z).toBeCloseTo(0, 10);
  });

  it('常に単位ベクトル(大きさ1)になる', () => {
    for (const [lat, lon] of [
      [35.68, 139.65],
      [-33.87, 151.21],
      [51.51, -0.13],
      [0, 180],
      [-90, 45],
    ]) {
      const v = latLonToVector3(lat!, lon!);
      expect(Math.hypot(v.x, v.y, v.z)).toBeCloseTo(1, 10);
    }
  });
});

describe('vector3ToLatLon', () => {
  it('latLonToVector3 の逆変換になる(往復して元の値に戻る)', () => {
    const cases: [number, number][] = [
      [35.68, 139.65],
      [-33.87, 151.21],
      [51.51, -0.13],
      [0, 0],
      [0, 179],
      [-45, -90],
    ];
    for (const [lat, lon] of cases) {
      const v = latLonToVector3(lat, lon);
      const back = vector3ToLatLon(v);
      expect(back.lat).toBeCloseTo(lat, 6);
      expect(back.lon).toBeCloseTo(lon, 6);
    }
  });

  it('原点(大きさ0)は例外を投げず(0,0)を返す', () => {
    expect(vector3ToLatLon({ x: 0, y: 0, z: 0 })).toEqual({ lat: 0, lon: 0 });
  });

  it('ベクトルの大きさが1でなくても向きだけで判定する', () => {
    const scaled = vector3ToLatLon({ x: 0, y: 0, z: 5 });
    expect(scaled.lat).toBeCloseTo(0, 10);
    expect(scaled.lon).toBeCloseTo(0, 10);
  });
});

describe('greatCircleDistanceKm', () => {
  it('同じ地点は距離0', () => {
    expect(greatCircleDistanceKm({ lat: 35.68, lon: 139.65 }, { lat: 35.68, lon: 139.65 })).toBeCloseTo(0, 6);
  });

  it('東京-ニューヨークはおよそ10,800km(実際の大円距離に近い)', () => {
    const tokyo = { lat: 35.68, lon: 139.65 };
    const newYork = { lat: 40.71, lon: -74.01 };
    const d = greatCircleDistanceKm(tokyo, newYork);
    expect(d).toBeGreaterThan(10_000);
    expect(d).toBeLessThan(11_500);
  });

  it('対蹠点(地球の裏側)はおよそ地球半周(約20,015km)', () => {
    const d = greatCircleDistanceKm({ lat: 0, lon: 0 }, { lat: 0, lon: 180 });
    expect(d).toBeCloseTo(Math.PI * 6371, 0);
  });
});

describe('subdivideOnSphere', () => {
  it('端点を含み、両端は入力とそのまま一致する', () => {
    const a = latLonToVector3(0, 0);
    const b = latLonToVector3(0, 90);
    const points = subdivideOnSphere(a, b, 4);
    expect(points).toHaveLength(5);
    expect(points[0]).toEqual(a);
    expect(points[4]!.x).toBeCloseTo(b.x, 10);
    expect(points[4]!.y).toBeCloseTo(b.y, 10);
    expect(points[4]!.z).toBeCloseTo(b.z, 10);
  });

  it('中間点も含めてすべて単位ベクトル(球面上)になる', () => {
    const a = latLonToVector3(10, -20);
    const b = latLonToVector3(-30, 50);
    for (const p of subdivideOnSphere(a, b, 6)) {
      expect(Math.hypot(p.x, p.y, p.z)).toBeCloseTo(1, 10);
    }
  });
});

describe('continentOutlinePositions', () => {
  const triangle = [
    { lat: 0, lon: 0 },
    { lat: 10, lon: 10 },
    { lat: 0, lon: 20 },
  ];

  it('先頭の頂点は多角形の最初の点と一致する', () => {
    const positions = continentOutlinePositions(triangle, 3);
    const first = latLonToVector3(triangle[0]!.lat, triangle[0]!.lon);
    expect(positions[0]).toBeCloseTo(first.x, 10);
    expect(positions[1]).toBeCloseTo(first.y, 10);
    expect(positions[2]).toBeCloseTo(first.z, 10);
  });

  it('多角形を閉じて最初の点に戻る(最後の3つの数値=先頭の頂点)', () => {
    const positions = continentOutlinePositions(triangle, 3);
    const n = positions.length;
    const first = latLonToVector3(triangle[0]!.lat, triangle[0]!.lon);
    expect(positions[n - 3]).toBeCloseTo(first.x, 10);
    expect(positions[n - 2]).toBeCloseTo(first.y, 10);
    expect(positions[n - 1]).toBeCloseTo(first.z, 10);
  });

  it('すべての点が単位球面上にある(x²+y²+z²=1)', () => {
    const positions = continentOutlinePositions(triangle, 5);
    for (let i = 0; i < positions.length; i += 3) {
      const x = positions[i]!;
      const y = positions[i + 1]!;
      const z = positions[i + 2]!;
      expect(Math.hypot(x, y, z)).toBeCloseTo(1, 10);
    }
  });

  it('頂点数×辺の細分割数と一致する点数を返す(各辺の始点だけ数える)', () => {
    // n辺、辺ごとに segmentsPerEdge 分割 → 各辺の始点ぶん(重複除去済み)+最後に閉じる1点。
    const positions = continentOutlinePositions(triangle, 4);
    expect(positions.length / 3).toBe(triangle.length * 4 + 1);
  });
});
