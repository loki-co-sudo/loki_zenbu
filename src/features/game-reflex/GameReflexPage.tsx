import { useEffect, useRef, useState } from 'react';
import { dailyDateKey, dailySeed } from '@/shared/game/dailySeed';
import { GameShell, type GameMode, type GamePhase } from '@/shared/game/GameShell';
import { dailyResultOf, isNewBest, useScores } from '@/shared/game/scores';
import { buildShareText, shareResult } from '@/shared/game/share';
import { Button } from '@/shared/ui/Button';
import { HydrationPending } from '@/shared/ui/HydrationPending';
import { useHydrated } from '@/shared/storage/persist';
import { useSecrets } from '@/shared/secrets/secretsStore';
import {
  DEFAULT_FREE_ROUNDS,
  FREE_ROUND_OPTIONS,
  LOKI_BEST_LINE,
  ROUNDS,
  averageReactionMs,
  judgeTap,
  waitMsFor,
} from './gameReflexEngine';
import styles from './GameReflexPage.module.css';

const GAME_ID = 'game-reflex';

type RoundState = 'waiting' | 'flash' | 'falseStart';
type Phase = 'idle' | RoundState | 'result';

function formatDateLabel(d: Date): string {
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

export default function GameReflexPage() {
  const [mode, setMode] = useState<GameMode>('daily');
  const [phase, setPhase] = useState<Phase>('idle');
  const [freeRounds, setFreeRounds] = useState(DEFAULT_FREE_ROUNDS);
  const [seed, setSeed] = useState(0);
  const [attemptIndex, setAttemptIndex] = useState(0);
  const [reactionTimes, setReactionTimes] = useState<number[]>([]);
  const [flashAtPerf, setFlashAtPerf] = useState<number | null>(null);
  const [shareStatus, setShareStatus] = useState<'shared' | 'copied' | 'failed' | undefined>(undefined);
  const [isNewBestResult, setIsNewBestResult] = useState(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const lokiBestEnabled = useSecrets((s) => s.isSecretEnabled('loki-best'));
  const discoverSecret = useSecrets((s) => s.discoverSecret);

  const todayKey = dailyDateKey();
  const todaySeed = dailySeed();
  const dailyLocked = useScores((s) => dailyResultOf(s.games[GAME_ID], todayKey));

  // デイリーは全員同じ条件で競うため回数固定。フリープレイだけ選んだ回数を使う。
  const totalRounds = mode === 'daily' ? ROUNDS : freeRounds;

  const shellPhase: GamePhase =
    mode === 'daily' && dailyLocked ? 'result' : phase === 'idle' || phase === 'result' ? phase : 'playing';
  const displayAverage =
    mode === 'daily' && dailyLocked
      ? dailyLocked.value
      : reactionTimes.length === totalRounds
        ? averageReactionMs(reactionTimes)
        : null;

  useEffect(
    () => () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    },
    [],
  );

  const hydrated = useHydrated(useScores);
  if (!hydrated) return <HydrationPending />;

  const startWaiting = (currentSeed: number, nextAttemptIndex: number) => {
    setFlashAtPerf(null);
    setPhase('waiting');
    const waitMs = waitMsFor(currentSeed, nextAttemptIndex);
    timeoutRef.current = setTimeout(() => {
      setFlashAtPerf(performance.now());
      setPhase('flash');
    }, waitMs);
  };

  const handleModeChange = (m: GameMode) => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    setMode(m);
    setPhase('idle');
    setShareStatus(undefined);
    setIsNewBestResult(false);
  };

  const handleStart = () => {
    const s = mode === 'daily' ? todaySeed : Date.now();
    setSeed(s);
    setReactionTimes([]);
    setAttemptIndex(0);
    setShareStatus(undefined);
    setIsNewBestResult(false);
    startWaiting(s, 0);
  };

  const handleTap = () => {
    if (phase !== 'waiting' && phase !== 'flash') return;
    if (timeoutRef.current) clearTimeout(timeoutRef.current);

    const judgement = judgeTap(flashAtPerf, performance.now());
    if (judgement.type === 'falseStart') {
      setPhase('falseStart');
      return;
    }

    const nextTimes = [...reactionTimes, judgement.reactionMs];
    const nextAttemptIndex = attemptIndex + 1;
    setReactionTimes(nextTimes);
    setAttemptIndex(nextAttemptIndex);

    if (nextTimes.length >= totalRounds) {
      setPhase('result');
      const average = averageReactionMs(nextTimes);
      const scores = useScores.getState();
      const newBest = isNewBest(scores.games[GAME_ID], average);
      scores.record(GAME_ID, 'low', average, mode === 'daily' ? todayKey : undefined);
      setIsNewBestResult(newBest);
      if (newBest && lokiBestEnabled) discoverSecret('loki-best');
      return;
    }
    startWaiting(seed, nextAttemptIndex);
  };

  const handleRetryAfterFalseStart = () => {
    const nextAttemptIndex = attemptIndex + 1;
    setAttemptIndex(nextAttemptIndex);
    startWaiting(seed, nextAttemptIndex);
  };

  const handleShare = async () => {
    const text = buildShareText({
      gameLabel: '⚡反応速度',
      dateLabel: formatDateLabel(new Date()),
      statsLine: `平均 ${displayAverage ?? 0}ms`,
      isDaily: mode === 'daily',
    });
    const result = await shareResult(text);
    setShareStatus(result);
  };

  const roundLabel = Math.min(reactionTimes.length + 1, totalRounds);

  return (
    <GameShell
      mode={mode}
      onModeChange={handleModeChange}
      phase={shellPhase}
      idleContent={
        <div className={styles.idle}>
          <p className={styles.idleHint}>
            画面が緑に光った瞬間にタップ。{totalRounds}回の平均ミリ秒で競う。
          </p>
          <p className={styles.idleHint}>光る前にタップするとフライング。その回はやり直しになる。</p>
          {mode === 'free' ? (
            <div className={styles.roundOptions} role="radiogroup" aria-label="計測回数">
              {FREE_ROUND_OPTIONS.map((n) => (
                <button
                  key={n}
                  type="button"
                  role="radio"
                  aria-checked={freeRounds === n}
                  className={styles.roundOption}
                  onClick={() => setFreeRounds(n)}
                  data-testid="game-reflex-round-option"
                >
                  {n}回
                </button>
              ))}
            </div>
          ) : null}
          <Button variant="primary" block onClick={handleStart} data-testid="game-reflex-start">
            スタート
          </Button>
        </div>
      }
      canRetry={mode === 'free'}
      onRetry={handleStart}
      onShare={handleShare}
      {...(shareStatus ? { shareStatus } : {})}
      resultSummary={
        <>
          <p className={styles.resultScore} data-testid="game-reflex-result-score">
            平均 {displayAverage ?? 0}ms
          </p>
          {isNewBestResult ? (
            <p className={styles.lokiBestLine} data-testid="game-reflex-loki-best">
              {LOKI_BEST_LINE}
            </p>
          ) : null}
        </>
      }
    >
      <div className={styles.hud} data-testid="game-reflex-round">
        ラウンド {roundLabel}/{totalRounds}
      </div>
      <button
        type="button"
        className={`${styles.field} ${phase === 'flash' ? styles.fieldFlash : ''} ${
          phase === 'falseStart' ? styles.fieldFalseStart : ''
        }`}
        onClick={phase === 'falseStart' ? undefined : handleTap}
        data-testid="game-reflex-field"
      >
        {phase === 'waiting' ? '待て…' : null}
        {phase === 'flash' ? 'いまタップ！' : null}
        {phase === 'falseStart' ? 'フライング！' : null}
      </button>
      {phase === 'falseStart' ? (
        <Button variant="primary" block onClick={handleRetryAfterFalseStart} data-testid="game-reflex-retry-round">
          もう一度
        </Button>
      ) : null}
    </GameShell>
  );
}
