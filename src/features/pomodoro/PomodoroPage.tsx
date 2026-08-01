import { useEffect } from 'react';
import { useTicker } from '@/shared/time/useTicker';
import { formatCountdown } from '@/shared/time/format';
import { playAlarmSound, unlockAudio, vibrate } from '@/shared/audio/sound';
import { Button } from '@/shared/ui/Button';
import { HydrationPending } from '@/shared/ui/HydrationPending';
import { useHydrated } from '@/shared/storage/persist';
import { CircularProgress } from './CircularProgress';
import {
  PHASE_LABEL,
  completedTodayCount,
  isFinished,
  isRunning,
  phaseDurationMs,
  remainingOf,
  usePomodoro,
} from './pomodoroStore';
import styles from './PomodoroPage.module.css';

const clampMin = (value: string, min: number): number => {
  const n = Number(value);
  return Number.isFinite(n) && n >= min ? Math.floor(n) : min;
};

export default function PomodoroPage() {
  const {
    phase,
    endAt,
    remainingMs,
    completedToday,
    lastDate,
    settings,
    start,
    pause,
    advance,
    updateSettings,
  } = usePomodoro();

  const running = isRunning({ endAt });
  const now = useTicker(250, running);

  useEffect(() => {
    if (isFinished({ endAt }, now)) {
      playAlarmSound();
      vibrate([200, 100, 200]);
      advance(now);
    }
  }, [endAt, now, advance]);

  const remaining = remainingOf({ phase, endAt, remainingMs }, settings, now);
  const total = phaseDurationMs(phase, settings);
  const progress = total > 0 ? remaining / total : 0;
  const todayCount = completedTodayCount({ completedToday, lastDate }, now);

  const handleStart = () => {
    unlockAudio();
    start();
  };

  const hydrated = useHydrated(usePomodoro);
  if (!hydrated) return <HydrationPending />;

  return (
    <div className={styles.page}>
      <p className={styles.phase} role="status">
        {PHASE_LABEL[phase]}
      </p>

      <CircularProgress progress={progress}>
        <p className={styles.time} aria-live="off" data-testid="pomodoro-time">
          {formatCountdown(remaining)}
        </p>
      </CircularProgress>

      <div className={styles.controls}>
        <Button
          variant="primary"
          block
          onClick={running ? pause : handleStart}
          data-testid="pomodoro-toggle"
        >
          {running ? '一時停止' : '開始'}
        </Button>
      </div>

      <p className={styles.today} data-testid="pomodoro-today">
        今日の完了: <strong>{todayCount}</strong> セット
      </p>

      <details className={styles.settings}>
        <summary>時間の設定</summary>
        <div className={styles.settingsGrid}>
          <label className={styles.settingRow}>
            <span>作業(分)</span>
            <input
              type="number"
              min={1}
              className={styles.settingInput}
              value={settings.focusMin}
              onChange={(e) => updateSettings({ focusMin: clampMin(e.target.value, 1) })}
            />
          </label>
          <label className={styles.settingRow}>
            <span>小休憩(分)</span>
            <input
              type="number"
              min={1}
              className={styles.settingInput}
              value={settings.shortBreakMin}
              onChange={(e) => updateSettings({ shortBreakMin: clampMin(e.target.value, 1) })}
            />
          </label>
          <label className={styles.settingRow}>
            <span>長休憩(分)</span>
            <input
              type="number"
              min={1}
              className={styles.settingInput}
              value={settings.longBreakMin}
              onChange={(e) => updateSettings({ longBreakMin: clampMin(e.target.value, 1) })}
            />
          </label>
          <label className={styles.settingRow}>
            <span>長休憩までのセット数</span>
            <input
              type="number"
              min={1}
              className={styles.settingInput}
              value={settings.setsUntilLongBreak}
              onChange={(e) => updateSettings({ setsUntilLongBreak: clampMin(e.target.value, 1) })}
            />
          </label>
        </div>
      </details>
    </div>
  );
}
