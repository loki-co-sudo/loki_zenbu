/**
 * 気象庁の天気予報エリア(発表官署単位、58地域)。
 *
 * `https://www.jma.go.jp/bosai/common/const/area.json` の `offices`(2026-08-02取得)から
 * `code`/`name`/`enName` だけを転記した。北海道は道内で7地域に分かれるため、
 * 都道府県境と一致しない箇所がある(道庁所在地の札幌は`016000`)。
 */

export type OfficeArea = { code: string; name: string; enName: string };

export const OFFICE_AREAS: OfficeArea[] = [
  { code: '011000', name: '宗谷地方', enName: 'Soya' },
  { code: '012000', name: '上川・留萌地方', enName: 'Kamikawa Rumoi' },
  { code: '013000', name: '網走・北見・紋別地方', enName: 'Abashiri Kitami Mombetsu' },
  { code: '014030', name: '十勝地方', enName: 'Tokachi' },
  { code: '014100', name: '釧路・根室地方', enName: 'Kushiro Nemuro' },
  { code: '015000', name: '胆振・日高地方', enName: 'Iburi Hidaka' },
  { code: '016000', name: '石狩・空知・後志地方', enName: 'Ishikari Sorachi Shiribeshi' },
  { code: '017000', name: '渡島・檜山地方', enName: 'Oshima Hiyama' },
  { code: '020000', name: '青森県', enName: 'Aomori' },
  { code: '030000', name: '岩手県', enName: 'Iwate' },
  { code: '040000', name: '宮城県', enName: 'Miyagi' },
  { code: '050000', name: '秋田県', enName: 'Akita' },
  { code: '060000', name: '山形県', enName: 'Yamagata' },
  { code: '070000', name: '福島県', enName: 'Fukushima' },
  { code: '080000', name: '茨城県', enName: 'Ibaraki' },
  { code: '090000', name: '栃木県', enName: 'Tochigi' },
  { code: '100000', name: '群馬県', enName: 'Gunma' },
  { code: '110000', name: '埼玉県', enName: 'Saitama' },
  { code: '120000', name: '千葉県', enName: 'Chiba' },
  { code: '130000', name: '東京都', enName: 'Tokyo' },
  { code: '140000', name: '神奈川県', enName: 'Kanagawa' },
  { code: '150000', name: '新潟県', enName: 'Niigata' },
  { code: '160000', name: '富山県', enName: 'Toyama' },
  { code: '170000', name: '石川県', enName: 'Ishikawa' },
  { code: '180000', name: '福井県', enName: 'Fukui' },
  { code: '190000', name: '山梨県', enName: 'Yamanashi' },
  { code: '200000', name: '長野県', enName: 'Nagano' },
  { code: '210000', name: '岐阜県', enName: 'Gifu' },
  { code: '220000', name: '静岡県', enName: 'Shizuoka' },
  { code: '230000', name: '愛知県', enName: 'Aichi' },
  { code: '240000', name: '三重県', enName: 'Mie' },
  { code: '250000', name: '滋賀県', enName: 'Shiga' },
  { code: '260000', name: '京都府', enName: 'Kyoto' },
  { code: '270000', name: '大阪府', enName: 'Osaka' },
  { code: '280000', name: '兵庫県', enName: 'Hyogo' },
  { code: '290000', name: '奈良県', enName: 'Nara' },
  { code: '300000', name: '和歌山県', enName: 'Wakayama' },
  { code: '310000', name: '鳥取県', enName: 'Tottori' },
  { code: '320000', name: '島根県', enName: 'Shimane' },
  { code: '330000', name: '岡山県', enName: 'Okayama' },
  { code: '340000', name: '広島県', enName: 'Hiroshima' },
  { code: '350000', name: '山口県', enName: 'Yamaguchi' },
  { code: '360000', name: '徳島県', enName: 'Tokushima' },
  { code: '370000', name: '香川県', enName: 'Kagawa' },
  { code: '380000', name: '愛媛県', enName: 'Ehime' },
  { code: '390000', name: '高知県', enName: 'Kochi' },
  { code: '400000', name: '福岡県', enName: 'Fukuoka' },
  { code: '410000', name: '佐賀県', enName: 'Saga' },
  { code: '420000', name: '長崎県', enName: 'Nagasaki' },
  { code: '430000', name: '熊本県', enName: 'Kumamoto' },
  { code: '440000', name: '大分県', enName: 'Oita' },
  { code: '450000', name: '宮崎県', enName: 'Miyazaki' },
  { code: '460040', name: '奄美地方', enName: 'Amami' },
  { code: '460100', name: '鹿児島県（奄美地方除く）', enName: 'Kagoshima (Excluding Amami)' },
  { code: '471000', name: '沖縄本島地方', enName: 'Okinawa Main Island' },
  { code: '472000', name: '大東島地方', enName: 'Daitojima' },
  { code: '473000', name: '宮古島地方', enName: 'Miyakojima' },
  { code: '474000', name: '八重山地方', enName: 'Yaeyama' },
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
