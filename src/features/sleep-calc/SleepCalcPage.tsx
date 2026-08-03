import { useMemo, useState } from 'react';
import { useTicker } from '@/shared/time/useTicker';
import {
  bedtimeCandidates,
  explainCandidate,
  nextOccurrenceOf,
  useSleepCalc,
  wakeTimeCandidates,
} from './sleepCalcStore';
import { HydrationPending } from '@/shared/ui/HydrationPending';
import { useHydrated } from '@/shared/storage/persist';
import styles from './SleepCalcPage.module.css';

type Mode = 'wakeUp' | 'sleepNow';

const pad = (n: number): string => String(n).padStart(2, '0');
const formatTime = (d: Date): string => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

const clampMin = (value: string, min: number): number => {
  const n = Number(value);
  return Number.isFinite(n) && n >= min ? Math.floor(n) : min;
};

export default function SleepCalcPage() {
  const { settings, updateSettings } = useSleepCalc();
  const [mode, setMode] = useState<Mode>('wakeUp');
  const [wakeInput, setWakeInput] = useState('07:00');

  // 「今から寝る」モードのときだけ、今の時刻に合わせて候補を追随させる。
  const now = useTicker(30_000, mode === 'sleepNow');

  const candidates = useMemo(() => {
    if (mode === 'wakeUp') {
      const [h, m] = wakeInput.split(':').map(Number);
      const wakeAt = nextOccurrenceOf(h ?? 7, m ?? 0, new Date());
      return bedtimeCandidates(wakeAt, settings);
    }
    return wakeTimeCandidates(new Date(now), settings);
  }, [mode, wakeInput, settings, now]);

  const hydrated = useHydrated(useSleepCalc);
  if (!hydrated) return <HydrationPending />;

  return (
    <div className={styles.page}>
      <div className={styles.tabs} role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'wakeUp'}
          className={styles.tab}
          onClick={() => setMode('wakeUp')}
        >
          この時刻に起きたい
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'sleepNow'}
          className={styles.tab}
          onClick={() => setMode('sleepNow')}
        >
          今から寝る
        </button>
      </div>

      {mode === 'wakeUp' ? (
        <label className={styles.field}>
          <span>起きたい時刻</span>
          <input
            type="time"
            className={styles.timeInput}
            value={wakeInput}
            onChange={(e) => setWakeInput(e.target.value)}
            data-testid="sleep-wake-input"
          />
        </label>
      ) : (
        <p className={styles.now}>
          今の時刻: <strong data-testid="sleep-now-time">{formatTime(new Date(now))}</strong>
        </p>
      )}

      <ul className={styles.list} data-testid="sleep-candidate-list">
        {candidates.map((c) => (
          <li
            key={c.cycles}
            className={`${styles.card} ${c.recommended ? styles.recommended : ''}`}
            data-testid="sleep-candidate"
          >
            {c.recommended ? <span className={styles.badge}>おすすめ</span> : null}
            <p className={styles.time}>{formatTime(c.time)}</p>
            <p className={styles.explain}>{explainCandidate(c, settings)}</p>
          </li>
        ))}
      </ul>

      <details className={styles.settings}>
        <summary>周期の設定</summary>
        <div className={styles.settingsGrid}>
          <label className={styles.settingRow}>
            <span>睡眠周期(分)</span>
            <input
              type="number"
              min={1}
              className={styles.settingInput}
              value={settings.cycleMin}
              onChange={(e) => updateSettings({ cycleMin: clampMin(e.target.value, 1) })}
            />
          </label>
          <label className={styles.settingRow}>
            <span>寝つきの時間(分)</span>
            <input
              type="number"
              min={0}
              className={styles.settingInput}
              value={settings.fallAsleepMin}
              onChange={(e) => updateSettings({ fallAsleepMin: clampMin(e.target.value, 0) })}
            />
          </label>
        </div>
      </details>
    </div>
  );
}
