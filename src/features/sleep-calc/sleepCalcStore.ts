import { create } from 'zustand';
import { persisted } from '@/shared/storage/persist';

/**
 * 睡眠時間の逆算。「この時刻に起きたい」「今から寝る」の2方向で、
 * 90分周期 + 寝つきの時間から候補を複数出す。
 *
 * 状態は「周期・寝つきの設定」だけを持つ。起きたい時刻/今の時刻は
 * 画面側の一時的な入力で、保存しない(ADR-0003 的にも保存する理由が無い)。
 */

export type SleepSettings = {
  /** 睡眠周期(分)。既定90分。 */
  cycleMin: number;
  /** 寝つきにかかる時間(分)。既定14分。 */
  fallAsleepMin: number;
};

export const DEFAULT_SLEEP_SETTINGS: SleepSettings = {
  cycleMin: 90,
  fallAsleepMin: 14,
};

export type SleepCandidate = {
  /** 睡眠周期の数。 */
  cycles: number;
  time: Date;
  /** 5〜6周期(推奨される睡眠時間)には印を付ける。 */
  recommended: boolean;
};

const DEFAULT_CYCLE_RANGE: [number, number] = [4, 6];

function buildCandidates(
  baseAt: Date,
  direction: 1 | -1,
  settings: SleepSettings,
  cycleRange: [number, number],
): SleepCandidate[] {
  const [min, max] = cycleRange;
  const candidates: SleepCandidate[] = [];
  for (let cycles = min; cycles <= max; cycles++) {
    const totalMin = settings.fallAsleepMin + cycles * settings.cycleMin;
    candidates.push({
      cycles,
      time: new Date(baseAt.getTime() + direction * totalMin * 60_000),
      recommended: cycles >= 5,
    });
  }
  return candidates;
}

/** 「この時刻に起きたい」→ 候補の就寝時刻(周期が多い=早く寝る、を昇順で並べる)。 */
export function bedtimeCandidates(
  wakeAt: Date,
  settings: SleepSettings = DEFAULT_SLEEP_SETTINGS,
  cycleRange: [number, number] = DEFAULT_CYCLE_RANGE,
): SleepCandidate[] {
  return buildCandidates(wakeAt, -1, settings, cycleRange);
}

/** 「今から寝る」→ 候補の起床時刻。 */
export function wakeTimeCandidates(
  sleepAt: Date,
  settings: SleepSettings = DEFAULT_SLEEP_SETTINGS,
  cycleRange: [number, number] = DEFAULT_CYCLE_RANGE,
): SleepCandidate[] {
  return buildCandidates(sleepAt, 1, settings, cycleRange);
}

/** 「なぜその時刻か」の一行説明。 */
export function explainCandidate(candidate: SleepCandidate, settings: SleepSettings): string {
  return `${settings.cycleMin}分の周期を${candidate.cycles}回 + 寝つき${settings.fallAsleepMin}分`;
}

/**
 * 指定した時・分の、`now` から見て次に来る瞬間(今日その時刻がまだなら今日、
 * 過ぎていたら翌日)。「明日の朝◯時」のような、日付を意識しない時刻入力を
 * 具体的な日時に変換するために使う。
 */
export function nextOccurrenceOf(hour: number, minute: number, now: Date): Date {
  const d = new Date(now);
  d.setHours(hour, minute, 0, 0);
  if (d.getTime() <= now.getTime()) d.setDate(d.getDate() + 1);
  return d;
}

export type SleepCalcState = {
  settings: SleepSettings;
  updateSettings: (patch: Partial<SleepSettings>) => void;
};

export const useSleepCalc = create<SleepCalcState>()(
  persisted<SleepCalcState>(
    (set, get) => ({
      settings: DEFAULT_SLEEP_SETTINGS,
      updateSettings: (patch) => set({ settings: { ...get().settings, ...patch } }),
    }),
    {
      featureId: 'sleep-calc',
      version: 1,
      partialize: (s) => ({ settings: s.settings }),
    },
  ),
);
