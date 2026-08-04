import { useEffect, useRef, useState } from 'react';
import { Button } from '@/shared/ui/Button';
import { useTicker } from '@/shared/time/useTicker';
import { formatCountdown } from '@/shared/time/format';
import { playAlarmSound, unlockAudio, vibrate } from '@/shared/audio/sound';
import { isPhaseDue, isRunning, remainingOf, useWorkoutTimer } from './workoutTimerStore';
import { HydrationPending } from '@/shared/ui/HydrationPending';
import { useHydrated } from '@/shared/storage/persist';
import { BackgroundAudioNotice } from '@/shared/ui/BackgroundAudioNotice';
import styles from './WorkoutTimerPage.module.css';

const EXERCISE_PRESETS = [20, 30, 45, 60];
const REST_PRESETS = [10, 15, 20, 30];

export default function WorkoutTimerPage() {
  const {
    exerciseName,
    totalRounds,
    exerciseSec,
    restSec,
    currentRound,
    phase,
    endAt,
    remainingMs,
    finished,
    start,
    pause,
    resume,
    advance,
    skip,
    reset,
  } = useWorkoutTimer();

  const [draftName, setDraftName] = useState(exerciseName);
  const [draftRounds, setDraftRounds] = useState(totalRounds);
  const [draftExerciseSec, setDraftExerciseSec] = useState(exerciseSec);
  const [customExerciseSec, setCustomExerciseSec] = useState(String(exerciseSec));
  const [draftRestSec, setDraftRestSec] = useState(restSec);
  const [customRestSec, setCustomRestSec] = useState(String(restSec));

  const running = isRunning({ endAt });
  const now = useTicker(200, running);
  const remaining = remainingOf({ endAt, remainingMs }, now);
  const rungRef = useRef(false);

  useEffect(() => {
    if (currentRound > 0 && !finished && isPhaseDue({ endAt }, now)) {
      if (!rungRef.current) {
        rungRef.current = true;
        playAlarmSound();
        vibrate([200, 100, 200]);
        advance(now);
      }
    } else {
      rungRef.current = false;
    }
  }, [currentRound, finished, endAt, now, advance]);

  const handleStart = () => {
    unlockAudio();
    start({
      exerciseName: draftName,
      totalRounds: draftRounds,
      exerciseSec: draftExerciseSec,
      restSec: draftRestSec,
    });
  };

  const hydrated = useHydrated(useWorkoutTimer);
  if (!hydrated) return <HydrationPending />;

  if (currentRound === 0) {
    return (
      <div className={styles.page}>
        <BackgroundAudioNotice />
        <div className={styles.card}>
          <label className={styles.field}>
            <span className={styles.fieldLabel}>種目名(任意)</span>
            <input
              type="text"
              className={styles.textInput}
              value={draftName}
              onChange={(e) => setDraftName(e.target.value)}
              placeholder="腕立て伏せ"
              data-testid="workout-name"
            />
          </label>

          <p className={styles.fieldLabel}>ラウンド数</p>
          <div className={styles.stepper}>
            <button
              type="button"
              className={styles.stepperButton}
              onClick={() => setDraftRounds((n) => Math.max(1, n - 1))}
              aria-label="ラウンド数を減らす"
            >
              −
            </button>
            <span className={styles.stepperValue} data-testid="workout-rounds">
              {draftRounds}ラウンド
            </span>
            <button
              type="button"
              className={styles.stepperButton}
              onClick={() => setDraftRounds((n) => Math.min(50, n + 1))}
              aria-label="ラウンド数を増やす"
            >
              +
            </button>
          </div>

          <p className={styles.fieldLabel}>筋トレ時間</p>
          <div className={styles.presetRow}>
            {EXERCISE_PRESETS.map((sec) => (
              <button
                key={sec}
                type="button"
                className={`${styles.presetButton} ${draftExerciseSec === sec ? styles.presetActive : ''}`}
                onClick={() => {
                  setDraftExerciseSec(sec);
                  setCustomExerciseSec(String(sec));
                }}
                data-testid={`workout-exercise-preset-${sec}`}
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
              value={customExerciseSec}
              min={5}
              step={5}
              onChange={(e) => {
                setCustomExerciseSec(e.target.value);
                setDraftExerciseSec(Math.max(5, Number(e.target.value) || 0));
              }}
              data-testid="workout-exercise-custom"
            />
          </label>

          <p className={styles.fieldLabel}>休憩時間</p>
          <div className={styles.presetRow}>
            {REST_PRESETS.map((sec) => (
              <button
                key={sec}
                type="button"
                className={`${styles.presetButton} ${draftRestSec === sec ? styles.presetActive : ''}`}
                onClick={() => {
                  setDraftRestSec(sec);
                  setCustomRestSec(String(sec));
                }}
                data-testid={`workout-rest-preset-${sec}`}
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
              value={customRestSec}
              min={5}
              step={5}
              onChange={(e) => {
                setCustomRestSec(e.target.value);
                setDraftRestSec(Math.max(5, Number(e.target.value) || 0));
              }}
              data-testid="workout-rest-custom"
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
            {totalRounds}ラウンド完了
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
      <BackgroundAudioNotice />
      <div className={styles.card}>
        <p className={styles.setLabel} data-testid="workout-round-label">
          {exerciseName ? `${exerciseName} ` : ''}
          ラウンド{currentRound}/{totalRounds}
        </p>

        <p
          className={`${styles.phaseLabel} ${phase === 'exercise' ? styles.phaseExercise : styles.phaseRest}`}
          data-testid="workout-phase"
        >
          {phase === 'exercise' ? '筋トレ' : '休憩'}
        </p>

        <p className={styles.remaining} data-testid="workout-remaining">
          {formatCountdown(remaining)}
        </p>

        <div className={styles.controls}>
          <Button
            variant="secondary"
            block
            onClick={running ? pause : resume}
            data-testid="workout-toggle"
          >
            {running ? '一時停止' : '再開'}
          </Button>
          <Button variant="secondary" block onClick={skip} data-testid="workout-skip">
            次へ
          </Button>
        </div>

        <Button onClick={reset} data-testid="workout-quit">
          やめる
        </Button>
      </div>
    </div>
  );
}
