# land-110m.json の出典

- **パッケージ**: [`world-atlas`](https://github.com/topojson/world-atlas) v2.0.2(Mike Bostock作)
- **ファイル**: `land-110m.json`(TopoJSON、110m解像度の陸地輪郭)
- **元データ**: [Natural Earth](https://www.naturalearthdata.com/)(パブリックドメイン、
  “No permission is needed to use Natural Earth.”)
- **ライセンス**: ISC(`land-110m.LICENSE.txt` 参照)。attribution不要。
- **取得方法**: npm レジストリから `world-atlas@2.0.2` を取得し、`land-110m.json` を
  そのままコピーした(2026-08-05)。**npm依存としては追加していない**(ユーザーと
  相談のうえ、依存を増やさずデータファイルだけを同梱する方針にした)。
- **デコード**: `topojson.ts` の自前の純関数(`decodeArc`/`joinArcsForRing`)で
  TopoJSON→緯度経度のポリゴン列に変換している(`topojson-client` 等のライブラリは
  使わない)。

詳細な経緯は `docs/DECISIONS.md` の ADR-0035 を参照。
