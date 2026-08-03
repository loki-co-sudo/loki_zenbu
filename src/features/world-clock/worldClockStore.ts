import { create } from 'zustand';
import { persisted } from '@/shared/storage/persist';

/**
 * 世界時計。追加した都市(IANAタイムゾーン名)の現在時刻・時差・日付ズレを出す。
 *
 * 時刻の整形は `Intl.DateTimeFormat(locale, { timeZone })` のみを使う。
 * date-fns にタイムゾーン拡張を足さない(CLAUDE.md: 新しい依存を勝手に増やさない)。
 */

export type WorldClockState = {
  /** 追加した都市。並び順がそのまま表示順。 */
  zones: string[];
  add: (zone: string) => void;
  remove: (zone: string) => void;
  moveUp: (index: number) => void;
  moveDown: (index: number) => void;
};

/**
 * `Intl.supportedValuesOf('timeZone')` が無い環境向けの固定リスト。
 * 主要な都市だけに絞ってある。
 */
export const FALLBACK_ZONES = [
  'UTC',
  'Asia/Tokyo',
  'Asia/Seoul',
  'Asia/Shanghai',
  'Asia/Taipei',
  'Asia/Hong_Kong',
  'Asia/Singapore',
  'Asia/Bangkok',
  'Asia/Jakarta',
  'Asia/Kolkata',
  'Asia/Dubai',
  'Asia/Istanbul',
  'Europe/Moscow',
  'Europe/Paris',
  'Europe/Berlin',
  'Europe/London',
  'Africa/Cairo',
  'America/Sao_Paulo',
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'America/Anchorage',
  'Pacific/Honolulu',
  'Pacific/Auckland',
  'Australia/Sydney',
  'Australia/Perth',
];

/** 候補一覧。非対応環境では固定リストにフォールバックする。 */
export function listTimeZones(): string[] {
  const supportedValuesOf = (Intl as unknown as { supportedValuesOf?: (key: string) => string[] })
    .supportedValuesOf;
  if (typeof supportedValuesOf === 'function') {
    try {
      return supportedValuesOf('timeZone');
    } catch {
      // 下のフォールバックへ。
    }
  }
  return FALLBACK_ZONES;
}

/** `Asia/Tokyo` → `Tokyo`。表示名として使う。 */
export function cityLabel(zone: string): string {
  const last = zone.split('/').pop() ?? zone;
  return last.replace(/_/g, ' ');
}

/** `Asia/Tokyo` → `Asia`。都市名だけでは同名都市が区別できないときの補足に使う。 */
export function regionLabel(zone: string): string {
  const segments = zone.split('/');
  return segments.length > 1 ? (segments[0] ?? '') : '';
}

/**
 * 主要都市の日本語名(漢字・カタカナ)エイリアス。
 *
 * `zoneNames` は同じ都市の**判明している別名**を複数持てる。ICU/CLDR のバージョンにより
 * 正規のタイムゾーンID表記が変わることがあるため(例: `Asia/Kolkata` ⇔ `Asia/Calcutta`、
 * `Asia/Istanbul` ⇔ `Europe/Istanbul`)、どちらが実際の実行環境の候補一覧に
 * 含まれていてもマッチできるようにしている。
 */
const CITY_ALIASES: { zoneNames: string[]; names: string[] }[] = [
  { zoneNames: ['Asia/Tokyo'], names: ['東京', 'とうきょう'] },
  { zoneNames: ['Asia/Seoul'], names: ['ソウル', '韓国'] },
  { zoneNames: ['Asia/Shanghai'], names: ['上海', 'シャンハイ', '北京', 'ペキン', '中国'] },
  { zoneNames: ['Asia/Taipei'], names: ['台北', 'タイペイ', '台湾'] },
  { zoneNames: ['Asia/Hong_Kong'], names: ['香港', 'ホンコン'] },
  { zoneNames: ['Asia/Singapore'], names: ['シンガポール'] },
  { zoneNames: ['Asia/Bangkok'], names: ['バンコク', 'タイ'] },
  { zoneNames: ['Asia/Jakarta'], names: ['ジャカルタ', 'インドネシア'] },
  { zoneNames: ['Asia/Manila'], names: ['マニラ', 'フィリピン'] },
  { zoneNames: ['Asia/Kuala_Lumpur'], names: ['クアラルンプール', 'マレーシア'] },
  {
    zoneNames: ['Asia/Ho_Chi_Minh', 'Asia/Saigon'],
    names: ['ホーチミン', 'サイゴン', 'ベトナム'],
  },
  { zoneNames: ['Asia/Yangon', 'Asia/Rangoon'], names: ['ヤンゴン', 'ラングーン', 'ミャンマー'] },
  { zoneNames: ['Asia/Dhaka'], names: ['ダッカ', 'バングラデシュ'] },
  { zoneNames: ['Asia/Kathmandu', 'Asia/Katmandu'], names: ['カトマンズ', 'ネパール'] },
  {
    zoneNames: ['Asia/Kolkata', 'Asia/Calcutta'],
    names: ['ニューデリー', 'デリー', 'コルカタ', 'カルカッタ', 'インド'],
  },
  { zoneNames: ['Asia/Karachi'], names: ['カラチ', 'パキスタン'] },
  { zoneNames: ['Asia/Tashkent'], names: ['タシケント', 'ウズベキスタン'] },
  { zoneNames: ['Asia/Almaty'], names: ['アルマトイ', 'カザフスタン'] },
  { zoneNames: ['Asia/Ulaanbaatar'], names: ['ウランバートル', 'モンゴル'] },
  { zoneNames: ['Asia/Vladivostok'], names: ['ウラジオストク'] },
  { zoneNames: ['Asia/Yekaterinburg'], names: ['エカテリンブルク'] },
  { zoneNames: ['Asia/Novosibirsk'], names: ['ノヴォシビルスク'] },
  { zoneNames: ['Asia/Tehran'], names: ['テヘラン', 'イラン'] },
  { zoneNames: ['Asia/Baghdad'], names: ['バグダッド', 'イラク'] },
  { zoneNames: ['Asia/Riyadh'], names: ['リヤド', 'サウジアラビア'] },
  { zoneNames: ['Asia/Dubai'], names: ['ドバイ', 'アラブ首長国連邦'] },
  { zoneNames: ['Asia/Qatar'], names: ['ドーハ', 'カタール'] },
  { zoneNames: ['Asia/Jerusalem'], names: ['エルサレム', 'イスラエル'] },
  { zoneNames: ['Asia/Amman'], names: ['アンマン', 'ヨルダン'] },
  { zoneNames: ['Asia/Beirut'], names: ['ベイルート', 'レバノン'] },
  { zoneNames: ['Asia/Istanbul', 'Europe/Istanbul'], names: ['イスタンブール', 'トルコ'] },
  { zoneNames: ['Europe/Moscow'], names: ['モスクワ', 'ロシア'] },
  { zoneNames: ['Europe/Paris'], names: ['パリ', '巴里', 'フランス'] },
  { zoneNames: ['Europe/Berlin'], names: ['ベルリン', 'ドイツ'] },
  { zoneNames: ['Europe/London'], names: ['ロンドン', '倫敦', 'イギリス', '英国'] },
  { zoneNames: ['Europe/Rome'], names: ['ローマ', 'イタリア'] },
  { zoneNames: ['Europe/Madrid'], names: ['マドリード', 'スペイン'] },
  { zoneNames: ['Europe/Lisbon'], names: ['リスボン', 'ポルトガル'] },
  { zoneNames: ['Europe/Amsterdam'], names: ['アムステルダム', 'オランダ'] },
  { zoneNames: ['Europe/Brussels'], names: ['ブリュッセル', 'ベルギー'] },
  { zoneNames: ['Europe/Vienna'], names: ['ウィーン', 'オーストリア'] },
  { zoneNames: ['Europe/Zurich'], names: ['チューリッヒ', 'スイス'] },
  { zoneNames: ['Europe/Athens'], names: ['アテネ', 'ギリシャ'] },
  { zoneNames: ['Europe/Warsaw'], names: ['ワルシャワ', 'ポーランド'] },
  { zoneNames: ['Europe/Prague'], names: ['プラハ', 'チェコ'] },
  { zoneNames: ['Europe/Budapest'], names: ['ブダペスト', 'ハンガリー'] },
  { zoneNames: ['Europe/Bucharest'], names: ['ブカレスト', 'ルーマニア'] },
  { zoneNames: ['Europe/Kiev', 'Europe/Kyiv'], names: ['キーウ', 'キエフ', 'ウクライナ'] },
  { zoneNames: ['Europe/Helsinki'], names: ['ヘルシンキ', 'フィンランド'] },
  { zoneNames: ['Europe/Stockholm'], names: ['ストックホルム', 'スウェーデン'] },
  { zoneNames: ['Europe/Oslo'], names: ['オスロ', 'ノルウェー'] },
  { zoneNames: ['Europe/Copenhagen'], names: ['コペンハーゲン', 'デンマーク'] },
  { zoneNames: ['Europe/Dublin'], names: ['ダブリン', 'アイルランド'] },
  { zoneNames: ['Africa/Cairo'], names: ['カイロ', 'エジプト'] },
  { zoneNames: ['Africa/Johannesburg'], names: ['ヨハネスブルグ', '南アフリカ'] },
  { zoneNames: ['Africa/Lagos'], names: ['ラゴス', 'ナイジェリア'] },
  { zoneNames: ['Africa/Nairobi'], names: ['ナイロビ', 'ケニア'] },
  { zoneNames: ['Africa/Casablanca'], names: ['カサブランカ', 'モロッコ'] },
  { zoneNames: ['Africa/Algiers'], names: ['アルジェ', 'アルジェリア'] },
  { zoneNames: ['Africa/Tunis'], names: ['チュニス', 'チュニジア'] },
  { zoneNames: ['America/New_York'], names: ['ニューヨーク', '紐育'] },
  { zoneNames: ['America/Chicago'], names: ['シカゴ'] },
  { zoneNames: ['America/Denver'], names: ['デンバー'] },
  { zoneNames: ['America/Los_Angeles'], names: ['ロサンゼルス', 'ロス', '桑港'] },
  { zoneNames: ['America/Anchorage'], names: ['アンカレジ'] },
  { zoneNames: ['America/Toronto'], names: ['トロント', 'カナダ'] },
  { zoneNames: ['America/Vancouver'], names: ['バンクーバー'] },
  { zoneNames: ['America/Halifax'], names: ['ハリファックス'] },
  { zoneNames: ['America/Mexico_City'], names: ['メキシコシティ', 'メキシコ'] },
  { zoneNames: ['America/Bogota'], names: ['ボゴタ', 'コロンビア'] },
  { zoneNames: ['America/Lima'], names: ['リマ', 'ペルー'] },
  { zoneNames: ['America/Santiago'], names: ['サンティアゴ', 'チリ'] },
  { zoneNames: ['America/Buenos_Aires', 'America/Argentina/Buenos_Aires'], names: ['ブエノスアイレス', 'アルゼンチン'] },
  { zoneNames: ['America/Montevideo'], names: ['モンテビデオ', 'ウルグアイ'] },
  { zoneNames: ['America/Sao_Paulo'], names: ['サンパウロ', 'ブラジル'] },
  { zoneNames: ['America/Caracas'], names: ['カラカス', 'ベネズエラ'] },
  { zoneNames: ['America/Havana'], names: ['ハバナ', 'キューバ'] },
  { zoneNames: ['America/Panama'], names: ['パナマ'] },
  { zoneNames: ['Pacific/Honolulu'], names: ['ホノルル', 'ハワイ'] },
  { zoneNames: ['Pacific/Auckland'], names: ['オークランド', 'ニュージーランド'] },
  { zoneNames: ['Pacific/Fiji'], names: ['フィジー'] },
  { zoneNames: ['Pacific/Guam'], names: ['グアム'] },
  { zoneNames: ['Pacific/Tahiti'], names: ['タヒチ'] },
  { zoneNames: ['Pacific/Noumea'], names: ['ヌメア', 'ニューカレドニア'] },
  { zoneNames: ['Pacific/Port_Moresby'], names: ['ポートモレスビー', 'パプアニューギニア'] },
  { zoneNames: ['Australia/Sydney'], names: ['シドニー'] },
  { zoneNames: ['Australia/Melbourne'], names: ['メルボルン'] },
  { zoneNames: ['Australia/Brisbane'], names: ['ブリスベン'] },
  { zoneNames: ['Australia/Adelaide'], names: ['アデレード'] },
  { zoneNames: ['Australia/Darwin'], names: ['ダーウィン'] },
  { zoneNames: ['Australia/Perth'], names: ['パース', 'オーストラリア'] },
];

/** 検索語に部分一致する日本語名(漢字・カタカナ)を持つ都市の、実際に存在するタイムゾーンID。 */
function matchByJapaneseName(query: string, candidates: string[]): string[] {
  const matched: string[] = [];
  for (const alias of CITY_ALIASES) {
    if (!alias.names.some((name) => name.includes(query))) continue;
    for (const zone of alias.zoneNames) {
      if (candidates.includes(zone) && !matched.includes(zone)) matched.push(zone);
    }
  }
  return matched;
}

/**
 * 候補を検索語で絞り込む。都市名・タイムゾーンIDは大小文字・アンダースコアを無視し、
 * 主要都市は日本語名(漢字・カタカナ、`CITY_ALIASES`)でも検索できる。
 */
export function searchTimeZones(query: string, candidates: string[] = listTimeZones()): string[] {
  const trimmed = query.trim();
  if (trimmed === '') return [];

  const q = trimmed.toLowerCase();
  const byName = candidates.filter((zone) => zone.toLowerCase().replace(/_/g, ' ').includes(q));

  const result = [...byName];
  for (const zone of matchByJapaneseName(trimmed, candidates)) {
    if (!result.includes(zone)) result.push(zone);
  }
  return result;
}

export function formatZoneTime(zone: string, now: number, locale = 'ja-JP'): string {
  return new Intl.DateTimeFormat(locale, { timeZone: zone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(
    now,
  );
}

/** 指定した瞬間の、そのタイムゾーンでの `YYYY-MM-DD`(ローカルカレンダー日)。 */
function dateKeyAt(zone: string | undefined, now: number): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

/** 指定した瞬間の、そのタイムゾーンの UTC からのオフセット(分)。DST も考慮される。 */
export function offsetMinutesAt(zone: string | undefined, now: number): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: zone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(now);
  const get = (type: string): number => Number(parts.find((p) => p.type === type)?.value ?? 0);
  const asUTC = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'));
  return Math.round((asUTC - now) / 60_000);
}

/**
 * `zone` は `referenceZone`(既定: 端末のタイムゾーン)より何分進んでいるか。
 * 正なら進んでいる(時差が+)、負なら遅れている。
 */
export function offsetDiffMinutes(zone: string, now: number, referenceZone?: string): number {
  return offsetMinutesAt(zone, now) - offsetMinutesAt(referenceZone, now);
}

export function formatOffsetDiff(minutes: number): string {
  if (minutes === 0) return '時差なし';
  const sign = minutes > 0 ? '+' : '-';
  const abs = Math.abs(minutes);
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  return `${sign}${h}時間${m > 0 ? `${m}分` : ''}`;
}

/**
 * `zone` のカレンダー日は `referenceZone`(既定: 端末のタイムゾーン)より
 * 何日進んでいるか。同じ瞬間でも日付が違う("明日"/"昨日")の判定に使う。
 */
export function dayOffset(zone: string, now: number, referenceZone?: string): number {
  const zoneDate = new Date(`${dateKeyAt(zone, now)}T00:00:00`);
  const refDate = new Date(`${dateKeyAt(referenceZone, now)}T00:00:00`);
  return Math.round((zoneDate.getTime() - refDate.getTime()) / 86_400_000);
}

export function formatDayOffset(offset: number): string {
  if (offset === 0) return '';
  if (offset === 1) return '明日';
  if (offset === -1) return '昨日';
  return offset > 0 ? `${offset}日後` : `${Math.abs(offset)}日前`;
}

/**
 * T-706「ヨルムンガンド」: 「世界を一周踏破した」とみなす基準。
 * 登録した都市のUTCオフセット(時間単位に切り捨て)が24種類の異なる値を
 * カバーしたら発見とする(地球を取り巻く大蛇にちなみ、24時間ぶん巡ったとみなす)。
 */
export const WORLD_TOUR_DISTINCT_HOURS = 24;

/** 登録都市のUTCオフセットを時間単位(切り捨て)にした、重複無しの集合の大きさ。 */
export function distinctOffsetHourCount(zones: readonly string[], now: number): number {
  const hours = new Set(zones.map((z) => Math.floor(offsetMinutesAt(z, now) / 60)));
  return hours.size;
}

export function hasCircledTheGlobe(zones: readonly string[], now: number): boolean {
  return distinctOffsetHourCount(zones, now) >= WORLD_TOUR_DISTINCT_HOURS;
}

/**
 * 初回起動時にあらかじめ表示しておく主要5都市。
 * 「何も選択されていない・時刻も出ていない」という最初の画面が不親切だったため
 * (ユーザーからの指摘)、他地域を含む代表的な都市をあらかじめ並べておく。
 */
export const DEFAULT_ZONES = [
  'Asia/Tokyo',
  'America/New_York',
  'Europe/London',
  'Europe/Paris',
  'Australia/Sydney',
];

/**
 * version 1 時点で「都市を1つも追加していない(空のまま)」だった場合だけ、
 * 主要5都市を補う。既に何か追加/削除済みのユーザーの選択はそのまま尊重する。
 */
export function migrateDefaultZones(state: { zones?: string[] }): Pick<WorldClockState, 'zones'> {
  if (!state.zones || state.zones.length === 0) {
    return { zones: [...DEFAULT_ZONES] };
  }
  return { zones: state.zones };
}

export const useWorldClock = create<WorldClockState>()(
  persisted<WorldClockState>(
    (set, get) => ({
      zones: [...DEFAULT_ZONES],

      add: (zone) => {
        const z = zone.trim();
        if (z === '' || get().zones.includes(z)) return;
        set({ zones: [...get().zones, z] });
      },

      remove: (zone) => set({ zones: get().zones.filter((z) => z !== zone) }),

      moveUp: (index) => {
        const zones = [...get().zones];
        if (index <= 0 || index >= zones.length) return;
        [zones[index - 1], zones[index]] = [zones[index]!, zones[index - 1]!];
        set({ zones });
      },

      moveDown: (index) => {
        const zones = [...get().zones];
        if (index < 0 || index >= zones.length - 1) return;
        [zones[index], zones[index + 1]] = [zones[index + 1]!, zones[index]!];
        set({ zones });
      },
    }),
    {
      featureId: 'world-clock',
      version: 2,
      partialize: (s) => ({ zones: s.zones }),
      migrate: (persistedState) =>
        migrateDefaultZones(persistedState as { zones?: string[] }) as WorldClockState,
    },
  ),
);
