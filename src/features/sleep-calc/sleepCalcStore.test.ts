import { beforeEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_SLEEP_SETTINGS,
  bedtimeCandidates,
  explainCandidate,
  nextOccurrenceOf,
  useSleepCalc,
  wakeTimeCandidates,
  type SleepSettings,
} from './sleepCalcStore';

const settings: SleepSettings = DEFAULT_SLEEP_SETTINGS;

describe('bedtimeCandidates', () => {
  it('4〜6周期(6〜9時間)ぶんの就寝候補を出す', () => {
    const wakeAt = new Date(2026, 7, 3, 7, 0);
    const candidates = bedtimeCandidates(wakeAt, settings);

    expect(candidates.map((c) => c.cycles)).toEqual([4, 5, 6]);
    // 4周期: 90*4 + 14 = 374分 前 = 7:00 - 6時間14分 = 00:46
    expect(candidates[0]!.time).toEqual(new Date(2026, 7, 3, 0, 46));
    // 6周期: 90*6 + 14 = 554分 前 = 7:00 - 9時間14分 = 前日21:46
    expect(candidates[2]!.time).toEqual(new Date(2026, 7, 2, 21, 46));
  });

  it('5〜6周期だけ「おすすめ」印が付く', () => {
    const candidates = bedtimeCandidates(new Date(2026, 7, 3, 7, 0), settings);
    expect(candidates.map((c) => c.recommended)).toEqual([false, true, true]);
  });

  it('日跨ぎ: 早朝に起きたい場合、就寝候補は前日になる', () => {
    const wakeAt = new Date(2026, 7, 3, 5, 0);
    const candidates = bedtimeCandidates(wakeAt, settings);
    for (const c of candidates) {
      expect(c.time.getDate()).toBe(2); // 前日(8/2)
    }
  });
});

describe('wakeTimeCandidates', () => {
  it('4〜6周期ぶんの起床候補を出す', () => {
    const sleepAt = new Date(2026, 7, 2, 23, 30);
    const candidates = wakeTimeCandidates(sleepAt, settings);

    expect(candidates.map((c) => c.cycles)).toEqual([4, 5, 6]);
    // 4周期: 23:30 + 6時間14分 = 翌日 05:44 (日跨ぎ)
    expect(candidates[0]!.time).toEqual(new Date(2026, 7, 3, 5, 44));
    expect(candidates[0]!.time.getDate()).toBe(3);
  });

  it('5〜6周期だけ「おすすめ」印が付く', () => {
    const candidates = wakeTimeCandidates(new Date(2026, 7, 2, 23, 30), settings);
    expect(candidates.map((c) => c.recommended)).toEqual([false, true, true]);
  });
});

describe('explainCandidate', () => {
  it('周期数と設定から一行説明を作る', () => {
    const candidates = bedtimeCandidates(new Date(2026, 7, 3, 7, 0), settings);
    expect(explainCandidate(candidates[1]!, settings)).toBe('90分の周期を5回 + 寝つき14分');
  });
});

describe('nextOccurrenceOf', () => {
  it('今日その時刻がまだなら今日', () => {
    const now = new Date(2026, 7, 3, 6, 0);
    expect(nextOccurrenceOf(7, 0, now)).toEqual(new Date(2026, 7, 3, 7, 0));
  });

  it('今日その時刻を過ぎていたら翌日', () => {
    const now = new Date(2026, 7, 3, 8, 0);
    expect(nextOccurrenceOf(7, 0, now)).toEqual(new Date(2026, 7, 4, 7, 0));
  });

  it('ちょうど同じ時刻なら翌日(境界。「今起きた」を指すことは無いため)', () => {
    const now = new Date(2026, 7, 3, 7, 0);
    expect(nextOccurrenceOf(7, 0, now)).toEqual(new Date(2026, 7, 4, 7, 0));
  });
});

describe('useSleepCalc', () => {
  beforeEach(() => {
    useSleepCalc.setState({ settings: DEFAULT_SLEEP_SETTINGS });
  });

  it('設定を部分的に更新できる', () => {
    useSleepCalc.getState().updateSettings({ cycleMin: 100 });
    expect(useSleepCalc.getState().settings).toEqual({ cycleMin: 100, fallAsleepMin: 14 });
  });
});
