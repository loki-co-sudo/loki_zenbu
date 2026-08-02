/**
 * 気象庁の天気予報エリア(発表官署単位、58地域)。
 *
 * `https://www.jma.go.jp/bosai/common/const/area.json` の `offices`(2026-08-02取得)から
 * `code`/`name`/`enName` だけを転記した。北海道は道内で7地域に分かれるため、
 * 都道府県境と一致しない箇所がある(道庁所在地の札幌は`016000`)。
 *
 * `lat`/`lon` は Open-Meteo(T-810、時間ごとの天気)向けの代表地点。ユーザーの
 * 位置情報は一切使わず、地域選択(58地域の1つ)だけから決まる固定値。気象庁の
 * `forecast_area.json`(地域→アメダス観測所)経由でその地域の先頭アメダス観測所を辿り、
 * `amedastable.json`の緯度経度(度分表記)を10進に変換して転記した(2026-08-02取得、
 * 想像で座標を決めていない)。県庁所在地ではなくアメダス観測所の位置なので、
 * 数kmの誤差はある。
 */

export type OfficeArea = { code: string; name: string; enName: string; lat: number; lon: number };

export const OFFICE_AREAS: OfficeArea[] = [
  { code: '011000', name: '宗谷地方', enName: 'Soya', lat: 45.415, lon: 141.6783 },
  { code: '012000', name: '上川・留萌地方', enName: 'Kamikawa Rumoi', lat: 43.7567, lon: 142.3717 },
  { code: '013000', name: '網走・北見・紋別地方', enName: 'Abashiri Kitami Mombetsu', lat: 44.0167, lon: 144.2783 },
  { code: '014030', name: '十勝地方', enName: 'Tokachi', lat: 42.9217, lon: 143.2117 },
  { code: '014100', name: '釧路・根室地方', enName: 'Kushiro Nemuro', lat: 43.33, lon: 145.585 },
  { code: '015000', name: '胆振・日高地方', enName: 'Iburi Hidaka', lat: 42.3117, lon: 140.975 },
  { code: '016000', name: '石狩・空知・後志地方', enName: 'Ishikari Sorachi Shiribeshi', lat: 43.06, lon: 141.3283 },
  { code: '017000', name: '渡島・檜山地方', enName: 'Oshima Hiyama', lat: 41.8167, lon: 140.7533 },
  { code: '020000', name: '青森県', enName: 'Aomori', lat: 40.8217, lon: 140.7683 },
  { code: '030000', name: '岩手県', enName: 'Iwate', lat: 39.6983, lon: 141.165 },
  { code: '040000', name: '宮城県', enName: 'Miyagi', lat: 38.2617, lon: 140.8967 },
  { code: '050000', name: '秋田県', enName: 'Akita', lat: 39.7167, lon: 140.0983 },
  { code: '060000', name: '山形県', enName: 'Yamagata', lat: 38.255, lon: 140.345 },
  { code: '070000', name: '福島県', enName: 'Fukushima', lat: 37.7583, lon: 140.47 },
  { code: '080000', name: '茨城県', enName: 'Ibaraki', lat: 36.38, lon: 140.4667 },
  { code: '090000', name: '栃木県', enName: 'Tochigi', lat: 36.5483, lon: 139.8683 },
  { code: '100000', name: '群馬県', enName: 'Gunma', lat: 36.405, lon: 139.06 },
  { code: '110000', name: '埼玉県', enName: 'Saitama', lat: 35.875, lon: 139.5867 },
  { code: '120000', name: '千葉県', enName: 'Chiba', lat: 35.6017, lon: 140.1033 },
  { code: '130000', name: '東京都', enName: 'Tokyo', lat: 35.6917, lon: 139.75 },
  { code: '140000', name: '神奈川県', enName: 'Kanagawa', lat: 35.4383, lon: 139.6517 },
  { code: '150000', name: '新潟県', enName: 'Niigata', lat: 37.8933, lon: 139.0183 },
  { code: '160000', name: '富山県', enName: 'Toyama', lat: 36.7083, lon: 137.2017 },
  { code: '170000', name: '石川県', enName: 'Ishikawa', lat: 36.5883, lon: 136.6333 },
  { code: '180000', name: '福井県', enName: 'Fukui', lat: 36.055, lon: 136.2217 },
  { code: '190000', name: '山梨県', enName: 'Yamanashi', lat: 35.6667, lon: 138.5533 },
  { code: '200000', name: '長野県', enName: 'Nagano', lat: 36.6617, lon: 138.1917 },
  { code: '210000', name: '岐阜県', enName: 'Gifu', lat: 35.4, lon: 136.7617 },
  { code: '220000', name: '静岡県', enName: 'Shizuoka', lat: 34.975, lon: 138.4033 },
  { code: '230000', name: '愛知県', enName: 'Aichi', lat: 35.1667, lon: 136.965 },
  { code: '240000', name: '三重県', enName: 'Mie', lat: 34.7333, lon: 136.5183 },
  { code: '250000', name: '滋賀県', enName: 'Shiga', lat: 34.9917, lon: 135.9117 },
  { code: '260000', name: '京都府', enName: 'Kyoto', lat: 35.0133, lon: 135.7317 },
  { code: '270000', name: '大阪府', enName: 'Osaka', lat: 34.6817, lon: 135.5183 },
  { code: '280000', name: '兵庫県', enName: 'Hyogo', lat: 34.6967, lon: 135.2117 },
  { code: '290000', name: '奈良県', enName: 'Nara', lat: 34.6733, lon: 135.8367 },
  { code: '300000', name: '和歌山県', enName: 'Wakayama', lat: 34.2283, lon: 135.1633 },
  { code: '310000', name: '鳥取県', enName: 'Tottori', lat: 35.4867, lon: 134.2383 },
  { code: '320000', name: '島根県', enName: 'Shimane', lat: 35.4567, lon: 133.065 },
  { code: '330000', name: '岡山県', enName: 'Okayama', lat: 34.685, lon: 133.925 },
  { code: '340000', name: '広島県', enName: 'Hiroshima', lat: 34.3983, lon: 132.4617 },
  { code: '350000', name: '山口県', enName: 'Yamaguchi', lat: 33.9483, lon: 130.925 },
  { code: '360000', name: '徳島県', enName: 'Tokushima', lat: 34.0667, lon: 134.5733 },
  { code: '370000', name: '香川県', enName: 'Kagawa', lat: 34.3183, lon: 134.0533 },
  { code: '380000', name: '愛媛県', enName: 'Ehime', lat: 33.8433, lon: 132.7767 },
  { code: '390000', name: '高知県', enName: 'Kochi', lat: 33.5667, lon: 133.5483 },
  { code: '400000', name: '福岡県', enName: 'Fukuoka', lat: 33.5817, lon: 130.375 },
  { code: '410000', name: '佐賀県', enName: 'Saga', lat: 33.265, lon: 130.305 },
  { code: '420000', name: '長崎県', enName: 'Nagasaki', lat: 32.7333, lon: 129.8667 },
  { code: '430000', name: '熊本県', enName: 'Kumamoto', lat: 32.8133, lon: 130.7067 },
  { code: '440000', name: '大分県', enName: 'Oita', lat: 33.235, lon: 131.6183 },
  { code: '450000', name: '宮崎県', enName: 'Miyazaki', lat: 31.9383, lon: 131.4133 },
  { code: '460040', name: '奄美地方', enName: 'Amami', lat: 28.385, lon: 129.4933 },
  { code: '460100', name: '鹿児島県（奄美地方除く）', enName: 'Kagoshima (Excluding Amami)', lat: 31.555, lon: 130.5467 },
  { code: '471000', name: '沖縄本島地方', enName: 'Okinawa Main Island', lat: 26.2067, lon: 127.6867 },
  { code: '472000', name: '大東島地方', enName: 'Daitojima', lat: 25.8283, lon: 131.2283 },
  { code: '473000', name: '宮古島地方', enName: 'Miyakojima', lat: 24.7933, lon: 125.2783 },
  { code: '474000', name: '八重山地方', enName: 'Yaeyama', lat: 24.3367, lon: 124.1633 },
];

export function officeAreaOf(code: string): OfficeArea | undefined {
  return OFFICE_AREAS.find((a) => a.code === code);
}

/** 日本語名(部分一致)・英語名(大小文字を区別しない部分一致)で検索する。 */
export function searchOfficeAreas(query: string, areas: readonly OfficeArea[] = OFFICE_AREAS): OfficeArea[] {
  const q = query.trim();
  if (!q) return [];
  const lower = q.toLowerCase();
  return areas.filter((a) => a.name.includes(q) || a.enName.toLowerCase().includes(lower));
}
