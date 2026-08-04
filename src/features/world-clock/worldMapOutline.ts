import type { LatLon } from './globeGeometry';
import landTopology from './land-110m.json';
import { landPolygonsFromTopology, type LandTopology } from './topojson';

/**
 * 3D地球儀(T-820)に描く、陸地の輪郭線データ。
 *
 * ADR-0032/ADR-0034では「本物の海岸線データは同梱しない」→「手作業の近似で描く」
 * としていたが、「もっと正確な地図にしてほしい」というユーザー要望を受けて
 * ADR-0035で再度方針転換した。`land-110m.json`(`world-atlas` パッケージ由来、
 * Natural Earthデータ、パブリックドメイン、ISCライセンス)を静的データとして
 * 同梱し、`topojson.ts` の自前デコーダーで復元している。詳細な出典は
 * `land-110m.SOURCE.md` を参照。**npm依存としては追加していない**(ユーザーと
 * 相談のうえ、データファイルだけをリポジトリに含める方針にした)。
 */
export const CONTINENT_POLYGONS: readonly LatLon[][] = landPolygonsFromTopology(
  landTopology as unknown as LandTopology,
);
