import { describe, expect, it } from 'vitest';
import { GLOBE_CITIES, nearestCity } from './globeCities';

describe('GLOBE_CITIES', () => {
  it('都市を複数持ち、zoneが重複しない', () => {
    expect(GLOBE_CITIES.length).toBeGreaterThan(30);
    const zones = GLOBE_CITIES.map((c) => c.zone);
    expect(new Set(zones).size).toBe(zones.length);
  });

  it('緯度経度が有効な範囲に収まっている', () => {
    for (const c of GLOBE_CITIES) {
      expect(c.lat).toBeGreaterThanOrEqual(-90);
      expect(c.lat).toBeLessThanOrEqual(90);
      expect(c.lon).toBeGreaterThanOrEqual(-180);
      expect(c.lon).toBeLessThanOrEqual(180);
    }
  });
});

describe('nearestCity', () => {
  it('都市そのものの座標を渡すとその都市が返る', () => {
    const tokyo = GLOBE_CITIES.find((c) => c.zone === 'Asia/Tokyo')!;
    expect(nearestCity({ lat: tokyo.lat, lon: tokyo.lon }).zone).toBe('Asia/Tokyo');
  });

  it('近い座標を渡すと最寄りの都市が返る(東京の近く)', () => {
    expect(nearestCity({ lat: 35.5, lon: 139.5 }).zone).toBe('Asia/Tokyo');
  });

  it('シドニー近くの座標はシドニーが返る', () => {
    const sydney = GLOBE_CITIES.find((c) => c.zone === 'Australia/Sydney')!;
    expect(nearestCity({ lat: sydney.lat + 0.5, lon: sydney.lon - 0.5 }).zone).toBe('Australia/Sydney');
  });

  it('候補を絞ったリストを渡せば、その中だけで最寄りを探す', () => {
    const small = [
      { zone: 'A', lat: 0, lon: 0 },
      { zone: 'B', lat: 10, lon: 10 },
    ];
    expect(nearestCity({ lat: 1, lon: 1 }, small).zone).toBe('A');
    expect(nearestCity({ lat: 9, lon: 9 }, small).zone).toBe('B');
  });
});
