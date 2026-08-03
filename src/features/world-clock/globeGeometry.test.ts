import { describe, expect, it } from 'vitest';
import { greatCircleDistanceKm, latLonToVector3, vector3ToLatLon } from './globeGeometry';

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
