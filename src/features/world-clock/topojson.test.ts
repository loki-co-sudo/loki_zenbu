import { describe, expect, it } from 'vitest';
import { decodeArc, joinArcsForRing, landPolygonsFromTopology, type LandTopology } from './topojson';

describe('decodeArc', () => {
  it('先頭は絶対値、以降は差分として累積してからtransformを適用する', () => {
    // scale=1, translate=0 の単純なケース: そのまま累積座標になる。
    const transform = { scale: [1, 1] as const, translate: [0, 0] as const };
    const points = decodeArc(
      [
        [10, 20],
        [5, -3],
        [-2, 1],
      ],
      transform,
    );
    expect(points).toEqual([
      { lon: 10, lat: 20 },
      { lon: 15, lat: 17 },
      { lon: 13, lat: 18 },
    ]);
  });

  it('scale/translateを正しく適用する', () => {
    const transform = { scale: [0.1, 0.01] as const, translate: [-180, -90] as const };
    const points = decodeArc([[100, 200]], transform);
    expect(points[0]!.lon).toBeCloseTo(-170, 10);
    expect(points[0]!.lat).toBeCloseTo(-88, 10);
  });
});

describe('joinArcsForRing', () => {
  const decodedArcs = [
    [
      { lat: 0, lon: 0 },
      { lat: 1, lon: 1 },
      { lat: 2, lon: 2 },
    ],
    [
      { lat: 2, lon: 2 },
      { lat: 3, lon: 3 },
    ],
  ];

  it('単一のarcインデックスならそのまま返す', () => {
    expect(joinArcsForRing([0], decodedArcs)).toEqual(decodedArcs[0]);
  });

  it('複数のarcを、共有端点を重複させずに連結する', () => {
    const joined = joinArcsForRing([0, 1], decodedArcs);
    expect(joined).toEqual([
      { lat: 0, lon: 0 },
      { lat: 1, lon: 1 },
      { lat: 2, lon: 2 },
      { lat: 3, lon: 3 },
    ]);
  });

  it('負のインデックスはビット反転した番号のarcを逆順に使う', () => {
    // ~0 === -1 なので、インデックス -1 は arc[0] を逆順に使う。
    const joined = joinArcsForRing([-1], decodedArcs);
    expect(joined).toEqual([
      { lat: 2, lon: 2 },
      { lat: 1, lon: 1 },
      { lat: 0, lon: 0 },
    ]);
  });
});

describe('landPolygonsFromTopology', () => {
  it('小さな合成トポロジーから、ポリゴンごとの緯度経度点列を復元する', () => {
    const topology: LandTopology = {
      transform: { scale: [1, 1], translate: [0, 0] },
      arcs: [
        [
          [0, 0],
          [1, 0],
          [0, 1],
          [-1, -1],
        ],
        [
          [5, 5],
          [1, 0],
          [0, 1],
        ],
      ],
      objects: {
        land: {
          geometries: [
            {
              type: 'MultiPolygon',
              arcs: [[[0]], [[1]]],
            },
          ],
        },
      },
    };

    const polygons = landPolygonsFromTopology(topology);
    expect(polygons).toHaveLength(2);
    expect(polygons[0]).toEqual([
      { lon: 0, lat: 0 },
      { lon: 1, lat: 0 },
      { lon: 1, lat: 1 },
      { lon: 0, lat: 0 },
    ]);
    expect(polygons[1]).toEqual([
      { lon: 5, lat: 5 },
      { lon: 6, lat: 5 },
      { lon: 6, lat: 6 },
    ]);
  });

  it('land オブジェクトの geometries が空なら空配列を返す', () => {
    const topology: LandTopology = {
      transform: { scale: [1, 1], translate: [0, 0] },
      arcs: [],
      objects: { land: { geometries: [] } },
    };
    expect(landPolygonsFromTopology(topology)).toEqual([]);
  });
});
