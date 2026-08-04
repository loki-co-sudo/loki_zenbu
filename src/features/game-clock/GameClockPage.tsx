import { useEffect, useRef, useState } from 'react';
import { Button } from '@/shared/ui/Button';
import { useTicker } from '@/shared/time/useTicker';
import { formatCountdown } from '@/shared/time/format';
import { playAlarmSound, unlockAudio, vibrate } from '@/shared/audio/sound';
import { isFlagged, remainingOfPlayer } from './gameClockEngine';
import { useGameClock } from './gameClockStore';
import { HydrationPending } from '@/shared/ui/HydrationPending';
import { useHydrated } from '@/shared/storage/persist';
import { BackgroundAudioNotice } from '@/shared/ui/BackgroundAudioNotice';
import { NumberField } from '@/shared/ui/NumberField';
import styles from './GameClockPage.module.css';

const MINUTE_PRESETS = [3, 5, 10, 15];

export default function GameClockPage() {
  const {
    started,
    rule,
    remainingMs,
    activeIndex,
    running,
    endAt,
    timedOutIndex,
    setup,
    tap,
    pause,
    resume,
    markFlagged,
    reset,
  } = useGameClock();

  const [draftMinutes, setDraftMinutes] = useState(5);
  const [draftRuleKind, setDraftRuleKind] = useState<'simple' | 'fischer'>('simple');
  const [draftIncrement, setDraftIncrement] = useState(5);

  const now = useTicker(200, running);
  const rungRef = useRef(false);

  useEffect(() => {
    const snapshot = { rule, remainingMs, activeIndex, running, endAt };
    if (isFlagged(snapshot, now)) {
      if (!rungRef.current) {
        rungRef.current = true;
        playAlarmSound();
        vibrate([200, 100, 200, 100, 200]);
        markFlagged();
      }
    } else {
      rungRef.current = false;
    }
  }, [rule, remainingMs, activeIndex, running, endAt, now, markFlagged]);

  const handleSetup = () => {
    setup({
      initialMs: draftMinutes * 60_000,
      rule: draftRuleKind === 'fischer' ? { kind: 'fischer', incrementSec: draftIncrement } : { kind: 'simple' },
    });
  };

  const handleTap = (index: 0 | 1) => {
    unlockAudio();
    if (!running) return;
    tap(index);
  };

  const handlePauseResume = () => {
    unlockAudio();
    if (running) pause();
    else resume();
  };

  const hydrated = useHydrated(useGameClock);
  if (!hydrated) return <HydrationPending />;

  if (!started) {
    return (
      <div className={styles.page}>
        <BackgroundAudioNotice />
        <div className={styles.card}>
          <p className={styles.fieldLabel}>持ち時間</p>
          <div className={styles.presetRow}>
            {MINUTE_PRESETS.map((min) => (
              <button
                key={min}
                type="button"
                className={`${styles.presetButton} ${draftMinutes === min ? styles.presetActive : ''}`}
                onClick={() => setDraftMinutes(min)}
                data-testid={`game-clock-preset-${min}`}
              >
                {min}分
              </button>
            ))}
          </div>
          <label className={styles.field}>
            <span className={styles.fieldLabel}>カスタム(分)</span>
            <NumberField
              className={styles.textInput}
              value={draftMinutes}
              min={1}
              onCommit={setDraftMinutes}
              data-testid="game-clock-custom-minutes"
            />
          </label>

          <p className={styles.fieldLabel}>ルール</p>
          <div className={styles.presetRow}>
            <button
              type="button"
              className={`${styles.presetButton} ${draftRuleKind === 'simple' ? styles.presetActive : ''}`}
              onClick={() => setDraftRuleKind('simple')}
              data-testid="game-clock-rule-simple"
            >
              シンプル
            </button>
            <button
              type="button"
              className={`${styles.presetButton} ${draftRuleKind === 'fischer' ? styles.presetActive : ''}`}
              onClick={() => setDraftRuleKind('fischer')}
              data-testid="game-clock-rule-fischer"
            >
              フィッシャー(加算)
            </button>
          </div>

          {draftRuleKind === 'fischer' ? (
            <label className={styles.field}>
              <span className={styles.fieldLabel}>1手ごとの加算(秒)</span>
              <NumberField
                className={styles.textInput}
                value={draftIncrement}
                min={1}
                onCommit={setDraftIncrement}
                data-testid="game-clock-increment"
              />
            </label>
          ) : null}

          <Button variant="primary" block onClick={handleSetup} data-testid="game-clock-start">
            はじめる
          </Button>
        </div>
      </div>
    );
  }

  const remaining0 = remainingOfPlayer({ rule, remainingMs, activeIndex, running, endAt }, 0, now);
  const remaining1 = remainingOfPlayer({ rule, remainingMs, activeIndex, running, endAt }, 1, now);

  return (
    <div className={styles.page}>
      <button
        type="button"
        className={`${styles.playerCard} ${styles.playerTop} ${activeIndex === 1 && running ? styles.playerActive : ''} ${
          timedOutIndex === 1 ? styles.playerTimedOut : ''
        }`}
        onClick={() => handleTap(1)}
        data-testid="game-clock-tap-1"
      >
        <span className={styles.playerLabel}>プレイヤー2</span>
        <span className={styles.playerTime} data-testid="game-clock-time-1">
          {formatCountdown(remaining1)}
        </span>
        {timedOutIndex === 1 ? <span className={styles.timedOutBadge}>時間切れ</span> : null}
      </button>

      <div className={styles.controls}>
        <Button onClick={handlePauseResume} disabled={timedOutIndex !== null} data-testid="game-clock-pause-toggle">
          {running ? '一時停止' : '再開'}
        </Button>
        <Button onClick={reset} data-testid="game-clock-reset">
          リセット
        </Button>
      </div>

      <BackgroundAudioNotice />

      <button
        type="button"
        className={`${styles.playerCard} ${activeIndex === 0 && running ? styles.playerActive : ''} ${
          timedOutIndex === 0 ? styles.playerTimedOut : ''
        }`}
        onClick={() => handleTap(0)}
        data-testid="game-clock-tap-0"
      >
        <span className={styles.playerLabel}>プレイヤー1</span>
        <span className={styles.playerTime} data-testid="game-clock-time-0">
          {formatCountdown(remaining0)}
        </span>
        {timedOutIndex === 0 ? <span className={styles.timedOutBadge}>時間切れ</span> : null}
      </button>
    </div>
  );
}
