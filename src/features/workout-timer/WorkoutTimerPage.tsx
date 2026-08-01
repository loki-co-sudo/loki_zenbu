import { useEffect, useRef, useState } from 'react';
import { Button } from '@/shared/ui/Button';
import { useTicker } from '@/shared/time/useTicker';
import { formatCountdown } from '@/shared/time/format';
import { playAlarmSound, unlockAudio, vibrate } from '@/shared/audio/sound';
import { isRestDue, remainingOf, useWorkoutTimer } from './workoutTimerStore';
import { HydrationPending } from '@/shared/ui/HydrationPending';
import { useHydrated } from '@/shared/storage/persist';
import styles from './WorkoutTimerPage.module.css';

const REST_PRESETS = [30, 60, 90, 120];

export default function WorkoutTimerPage() {
  const {
    exerciseName,
    totalSets,
    restSec,
    currentSet,
    resting,
    endAt,
    remainingMs,
    finished,
    start,
    beginRest,
    finishRest,
    reset,
  } = useWorkoutTimer();

  const [draftName, setDraftName] = useState(exerciseName);
  const [draftSets, setDraftSets] = useState(totalSets);
  const [draftRestSec, setDraftRestSec] = useState(restSec);
  const [customRest, setCustomRest] = useState(String(restSec));

  const now = useTicker(200, resting);
  const remaining = remainingOf({ resting, endAt, remainingMs }, now);
  const rungRef = useRef(false);

  useEffect(() => {
    if (isRestDue({ resting, endAt }, now)) {
      if (!rungRef.current) {
        rungRef.current = true;
        playAlarmSound();
        vibrate([200, 100, 200]);
        finishRest();
      }
    } else {
      rungRef.current = false;
    }
  }, [resting, endAt, now, finishRest]);

  const handleStart = () => {
    unlockAudio();
    start({ exerciseName: draftName, totalSets: draftSets, restSec: draftRestSec });
  };

  const handleBeginRest = () => {
    unlockAudio();
    beginRest();
  };

  const handleSkipRest = () => {
    finishRest();
  };

  const hydrated = useHydrated(useWorkoutTimer);
  if (!hydrated) return <HydrationPending />;

  if (currentSet === 0) {
    return (
      <div className={styles.page}>
        <div className={styles.card}>
          <label className={styles.field}>
            <span className={styles.fieldLabel}>種目名(任意)</span>
            <input
              type="text"
              className={styles.textInput}
              value={draftName}
              onChange={(e) => setDraftName(e.target.value)}
              placeholder="スクワット"
              data-testid="workout-name"
            />
          </label>

          <p className={styles.fieldLabel}>セット数</p>
          <div className={styles.stepper}>
            <button
              type="button"
              className={styles.stepperButton}
              onClick={() => setDraftSets((n) => Math.max(1, n - 1))}
              aria-label="セット数を減らす"
            >
              −
            </button>
            <span className={styles.stepperValue} data-testid="workout-sets">
              {draftSets}セット
            </span>
            <button
              type="button"
              className={styles.stepperButton}
              onClick={() => setDraftSets((n) => Math.min(20, n + 1))}
              aria-label="セット数を増やす"
            >
              +
            </button>
          </div>

          <p className={styles.fieldLabel}>レスト時間</p>
          <div className={styles.presetRow}>
            {REST_PRESETS.map((sec) => (
              <button
                key={sec}
                type="button"
                className={`${styles.presetButton} ${draftRestSec === sec ? styles.presetActive : ''}`}
                onClick={() => {
                  setDraftRestSec(sec);
                  setCustomRest(String(sec));
                }}
                data-testid={`workout-preset-${sec}`}
              >
                {sec}秒
              </button>
            ))}
          </div>
          <label className={styles.field}>
            <span className={styles.fieldLabel}>カスタム(秒)</span>
            <input
              type="number"
              className={styles.textInput}
              value={customRest}
              min={5}
              step={5}
              onChange={(e) => {
                setCustomRest(e.target.value);
                const n = Math.max(5, Number(e.target.value) || 0);
                setDraftRestSec(n);
              }}
              data-testid="workout-custom-rest"
            />
          </label>

          <Button variant="primary" block onClick={handleStart} data-testid="workout-start">
            はじめる
          </Button>
        </div>
      </div>
    );
  }

  if (finished) {
    return (
      <div className={styles.page}>
        <div className={styles.card}>
          <p className={styles.doneTitle} data-testid="workout-done">
            おつかれさまでした！
          </p>
          <p className={styles.doneSummary}>
            {exerciseName ? `${exerciseName} ` : ''}
            {totalSets}セット完了
          </p>
          <Button variant="primary" block onClick={reset} data-testid="workout-restart">
            もう一度
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <div className={styles.card}>
        <p className={styles.setLabel} data-testid="workout-set-label">
          {exerciseName ? `${exerciseName} ` : ''}
          セット{currentSet}/{totalSets}
        </p>

        {resting ? (
          <>
            <p className={styles.remaining} data-testid="workout-remaining">
              {formatCountdown(remaining)}
            </p>
            <Button variant="secondary" block onClick={handleSkipRest} data-testid="workout-skip">
              スキップ
            </Button>
          </>
        ) : (
          <>
            <p className={styles.readyHint}>このセットを行ったら休憩をスタート</p>
            <Button variant="primary" block onClick={handleBeginRest} data-testid="workout-begin-rest">
              休憩スタート
            </Button>
          </>
        )}

        <Button onClick={reset} data-testid="workout-quit">
          やめる
        </Button>
      </div>
    </div>
  );
}
