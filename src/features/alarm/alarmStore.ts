import { addDays } from 'date-fns';
import { create } from 'zustand';
import { persisted } from '@/shared/storage/persist';

/**
 * 時刻指定のアラーム。**アプリを開いている間だけ鳴る**（ADR-0002）。
 *
 * 設計の肝（ADR-0004 の考え方を踏襲）: 「残り時間」ではなく「時刻」を持つ。
 * hour/minute/repeatDays から「次に鳴るべき時刻」を Date.now() との比較だけで
 * 導く純関数 (nextFireAt / classifyDue) にして、interval の回数には頼らない。
 */

export const WEEKDAY_LABELS = ['日', '月', '火', '水', '木', '金', '土'] as const;

/** 鳴らしてよいと判断する猶予。これを超えて時刻が過ぎていたら「見逃し」。 */
export const RING_GRACE_MS = 90_000;

export type Alarm = {
  id: string;
  hour: number; // 0-23
  minute: number; // 0-59
  label: string;
  /** 0=日曜〜6=土曜。空なら「次の1回だけ」。 */
  repeatDays: number[];
  enabled: boolean;
  /** 直近に確認済み(鳴った/見逃しとして処理済み)の発火時刻。 */
  lastFiredAt: number | null;
  /** スヌーズ中に再度鳴る時刻。null ならスヌーズしていない。 */
  snoozeUntil: number | null;
};

export type MissedAlarm = {
  id: string;
  alarmId: string;
  label: string;
  occurredAt: number;
};

export type AlarmInput = {
  hour: number;
  minute: number;
  label: string;
  repeatDays: number[];
};

export type DueClass = 'none' | 'ring' | 'missed';

export type AlarmState = {
  alarms: Alarm[];
  missed: MissedAlarm[];
  add: (input: AlarmInput) => void;
  update: (id: string, input: AlarmInput) => void;
  remove: (id: string) => void;
  toggle: (id: string) => void;
  /** 鳴動画面の「停止」。その回を確認済みにする。1回だけのアラームは無効化する。 */
  dismiss: (id: string, now?: number) => void;
  /** 鳴動画面の「スヌーズ」。 */
  snooze: (id: string, now?: number, minutes?: number) => void;
  addMissed: (alarm: Pick<Alarm, 'id' | 'label'>, occurredAt: number) => void;
  clearMissed: () => void;
};

const DEFAULT_SNOOZE_MIN = 5;

// ---- 純関数（画面も IndexedDB も無しでテストできる形にしておく） ----

function scheduledAt(base: number, hour: number, minute: number): number {
  const d = new Date(base);
  d.setHours(hour, minute, 0, 0);
  return d.getTime();
}

function dayMatches(at: number, repeatDays: number[]): boolean {
  return repeatDays.length === 0 || repeatDays.includes(new Date(at).getDay());
}

/** その日の予定時刻(epoch ms)。曜日や有効/無効は見ない。 */
export function occurrenceAt(alarm: Pick<Alarm, 'hour' | 'minute'>, now: number): number {
  return scheduledAt(now, alarm.hour, alarm.minute);
}

/**
 * 次に鳴る予定時刻(epoch ms)。**今まさにその時刻なら「今」を返す**
 * （鳴らすかどうかの境界は classifyDue 側で扱う）。
 * 曜日くり返しなら該当曜日まで最大7日先を探す。1回だけ(repeatDays=[])なら
 * 曜日を問わず、今日か明日のどちらか近い方。
 */
export function nextFireAt(
  alarm: Pick<Alarm, 'hour' | 'minute' | 'repeatDays'>,
  now: number,
): number {
  for (let offset = 0; offset <= 7; offset++) {
    const day = offset === 0 ? now : addDays(new Date(now), offset).getTime();
    const candidate = scheduledAt(day, alarm.hour, alarm.minute);
    if (candidate < now) continue;
    if (!dayMatches(candidate, alarm.repeatDays)) continue;
    return candidate;
  }
  /* istanbul ignore next -- 7日あれば必ずどこかの曜日に一致するため到達しない */
  return scheduledAt(now, alarm.hour, alarm.minute);
}

/**
 * 今この瞬間、鳴らすべきか / 見逃しとして扱うべきかを判定する。
 *
 * `lastFiredAt` と現在時刻を突き合わせるだけの純粋な判定にしてあるので、
 * 「アプリを開いた瞬間かどうか」のような読み込みタイミングに依存しない
 * （IndexedDB からの復元は非同期なので、そこに依存すると誤判定する）。
 *
 * - 'none'   … 鳴らす時刻ではない、または既に確認済み
 * - 'ring'   … 時刻に到達し、猶予 (RING_GRACE_MS) 以内 → 今すぐ鳴らす
 * - 'missed' … 時刻を猶予より過ぎている → 見逃しとして一覧に出す
 */
export function classifyDue(alarm: Alarm, now: number): DueClass {
  if (!alarm.enabled) return 'none';

  if (alarm.snoozeUntil !== null) {
    if (now < alarm.snoozeUntil) return 'none';
    return now - alarm.snoozeUntil <= RING_GRACE_MS ? 'ring' : 'missed';
  }

  const today = occurrenceAt(alarm, now);
  if (today > now) return 'none';
  if (!dayMatches(today, alarm.repeatDays)) return 'none';
  if (alarm.lastFiredAt !== null && alarm.lastFiredAt >= today) return 'none';
  return now - today <= RING_GRACE_MS ? 'ring' : 'missed';
}

function newId(): string {
  // 古い WebView には crypto.randomUUID が無い。
  return globalThis.crypto?.randomUUID?.() ?? `a${Date.now()}${Math.random().toString(36).slice(2)}`;
}

function normalizeLabel(label: string): string {
  return label.trim() || 'アラーム';
}

function normalizeDays(repeatDays: number[]): number[] {
  return [...new Set(repeatDays)].sort((a, b) => a - b);
}

/**
 * 新規作成・スケジュール変更の直後に設定する `lastFiredAt` の初期値。
 *
 * 今日の予定時刻が既に過ぎているなら、その回を「済み」にしておく。
 * こうしないと「14時に7時のアラームを設定した」だけで、次の tick で
 * 即座に「見逃し」判定されてしまう(作った直後なのに見逃しようがない)。
 * 次に鳴るのは翌日、または次に条件が揃う曜日になる。
 */
function initialLastFiredAt(hour: number, minute: number, now: number): number | null {
  const today = occurrenceAt({ hour, minute }, now);
  return today <= now ? today : null;
}

export const useAlarms = create<AlarmState>()(
  persisted<AlarmState>(
    (set, get) => ({
      alarms: [],
      missed: [],

      add: ({ hour, minute, label, repeatDays }) => {
        const now = Date.now();
        const item: Alarm = {
          id: newId(),
          hour,
          minute,
          label: normalizeLabel(label),
          repeatDays: normalizeDays(repeatDays),
          enabled: true,
          lastFiredAt: initialLastFiredAt(hour, minute, now),
          snoozeUntil: null,
        };
        set({ alarms: [...get().alarms, item] });
      },

      update: (id, { hour, minute, label, repeatDays }) =>
        set({
          alarms: get().alarms.map((a) => {
            if (a.id !== id) return a;
            const days = normalizeDays(repeatDays);
            // 時刻/曜日が変わったときだけ発火履歴をリセットする。
            // ラベルだけの編集で「今日もう鳴った」記録が消えて再度鳴るのを防ぐ。
            const scheduleChanged =
              a.hour !== hour ||
              a.minute !== minute ||
              a.repeatDays.length !== days.length ||
              a.repeatDays.some((d, i) => d !== days[i]);
            return {
              ...a,
              hour,
              minute,
              label: normalizeLabel(label),
              repeatDays: days,
              ...(scheduleChanged
                ? { lastFiredAt: initialLastFiredAt(hour, minute, Date.now()), snoozeUntil: null }
                : {}),
            };
          }),
        }),

      remove: (id) => set({ alarms: get().alarms.filter((a) => a.id !== id) }),

      toggle: (id) =>
        set({
          alarms: get().alarms.map((a) =>
            a.id === id
              ? // オフにする際はスヌーズも解除する。そのままだと後で有効化した瞬間、
                // 過去に立てたスヌーズ時刻のせいですぐ鳴ってしまう。
                { ...a, enabled: !a.enabled, snoozeUntil: a.enabled ? null : a.snoozeUntil }
              : a,
          ),
        }),

      dismiss: (id, now = Date.now()) =>
        set({
          alarms: get().alarms.map((a) => {
            if (a.id !== id) return a;
            const firedAt = a.snoozeUntil ?? occurrenceAt(a, now);
            return {
              ...a,
              lastFiredAt: firedAt,
              snoozeUntil: null,
              enabled: a.repeatDays.length === 0 ? false : a.enabled,
            };
          }),
        }),

      snooze: (id, now = Date.now(), minutes = DEFAULT_SNOOZE_MIN) =>
        set({
          alarms: get().alarms.map((a) =>
            a.id === id ? { ...a, snoozeUntil: now + minutes * 60_000 } : a,
          ),
        }),

      addMissed: (alarm, occurredAt) =>
        set({
          missed: [
            { id: newId(), alarmId: alarm.id, label: alarm.label, occurredAt },
            ...get().missed,
          ].slice(0, 20),
        }),

      clearMissed: () => set({ missed: [] }),
    }),
    {
      featureId: 'alarm',
      version: 1,
      partialize: (s) => ({ alarms: s.alarms, missed: s.missed }),
    },
  ),
);
