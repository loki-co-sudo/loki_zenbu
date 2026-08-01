import { useEffect, useMemo, useRef, useState } from 'react';
import { useTicker } from '@/shared/time/useTicker';
import { formatCountdown } from '@/shared/time/format';
import { playAlarmSound, unlockAudio, vibrate } from '@/shared/audio/sound';
import { Button } from '@/shared/ui/Button';
import { EmptyState } from '@/shared/ui/EmptyState';
import { DurationWheel, durationToMs, type Duration } from './DurationWheel';
import { isFinished, isRunning, remainingOf, sortTimers, useTimers } from './timerStore';
import { HydrationPending } from '@/shared/ui/HydrationPending';
import { useHydrated } from '@/shared/storage/persist';
import styles from './TimerPage.module.css';

const PRESETS = [
  { label: '1分', ms: 60_000 },
  { label: '3分', ms: 180_000 },
  { label: '5分', ms: 300_000 },
  { label: '10分', ms: 600_000 },
];

export default function TimerPage() {
  const { timers, add, pause, resume, restart, remove } = useTimers();
  const [draft, setDraft] = useState<Duration>({ hours: 0, minutes: 5, seconds: 0 });

  // 動作中で、まだ鳴っていないものがある間だけ再描画する。
  const needsTick = timers.some((t) => isRunning(t) && !isFinished(t));
  const now = useTicker(250, needsTick);

  const sorted = useMemo(() => sortTimers(timers, now), [timers, now]);
  const draftMs = durationToMs(draft);

  // 鳴らし済みの id。同じタイマーで何度も鳴らさないための記録。
  const rungRef = useRef<Set<string>>(new Set());
  // 初回表示より前に終わっていたものは鳴らさない（何時間も前に終わったものが
  // アプリを開いた瞬間に鳴り出すのを防ぐ）。画面には「終了」として見せる。
  const mountedRef = useRef(false);

  useEffect(() => {
    const rung = rungRef.current;
    for (const t of timers) {
      const done = isFinished(t, now);
      if (done && !rung.has(t.id)) {
        rung.add(t.id);
        if (mountedRef.current) {
          playAlarmSound();
          vibrate([200, 100, 200]);
        }
      }
      // 「もう一度」で走り直したら、また鳴らせるように戻す。
      if (!done && rung.has(t.id)) rung.delete(t.id);
    }
    mountedRef.current = true;
  }, [timers, now]);

  const hydrated = useHydrated(useTimers);
  if (!hydrated) return <HydrationPending />;

  const startTimer = (ms: number) => {
    // iOS は「ユーザー操作の中」でしか音を鳴らせるようにできない。ここが唯一の機会。
    unlockAudio();
    add(ms);
  };

  return (
    <div className={styles.page}>
      {sorted.length === 0 ? (
        <EmptyState
          icon="⏲️"
          title="動いているタイマーはありません"
          hint="下から時間を選んで開始してください。同時に何本でも動かせます。"
        />
      ) : (
        <ul className={styles.list} data-testid="timer-list">
          {sorted.map((t) => {
            const remaining = remainingOf(t, now);
            const done = isFinished(t, now);
            return (
              <li
                key={t.id}
                className={`${styles.card} ${done ? styles.done : ''}`}
                data-testid="timer-card"
              >
                <div className={styles.cardHead}>
                  <span className={styles.label}>{t.label}</span>
                  {done ? <span className={styles.badge}>終了！</span> : null}
                </div>

                <p className={styles.remaining} data-testid="timer-remaining">
                  {formatCountdown(remaining)}
                </p>

                <div className={styles.actions}>
                  {done ? (
                    <Button variant="primary" onClick={() => restart(t.id)}>
                      もう一度
                    </Button>
                  ) : isRunning(t) ? (
                    <Button onClick={() => pause(t.id)}>一時停止</Button>
                  ) : (
                    <Button variant="primary" onClick={() => resume(t.id)}>
                      再開
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    onClick={() => remove(t.id)}
                    aria-label={`${t.label} を削除`}
                  >
                    削除
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <section className={styles.setup}>
        <h2 className={styles.sectionTitle}>新しいタイマー</h2>

        <div className={styles.presets}>
          {PRESETS.map((p) => (
            <Button
              key={p.ms}
              onClick={() => startTimer(p.ms)}
              data-testid={`preset-${p.ms}`}
            >
              {p.label}
            </Button>
          ))}
        </div>

        <DurationWheel value={draft} onChange={setDraft} />

        <Button
          variant="primary"
          block
          disabled={draftMs <= 0}
          onClick={() => startTimer(draftMs)}
          data-testid="start-timer"
        >
          開始
        </Button>
      </section>
    </div>
  );
}
