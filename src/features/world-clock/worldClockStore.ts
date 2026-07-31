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

/** 候補を検索語(都市名・タイムゾーンID)で絞り込む。大小文字・アンダースコアは無視する。 */
export function searchTimeZones(query: string, candidates: string[] = listTimeZones()): string[] {
  const q = query.trim().toLowerCase();
  if (q === '') return [];
  return candidates.filter((zone) => zone.toLowerCase().replace(/_/g, ' ').includes(q));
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

export const useWorldClock = create<WorldClockState>()(
  persisted<WorldClockState>(
    (set, get) => ({
      zones: [],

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
      version: 1,
      partialize: (s) => ({ zones: s.zones }),
    },
  ),
);
