import { useEffect, useState } from 'react';
import { dailyDateKey, dailySeed } from '@/shared/game/dailySeed';
import { GameShell, type GameMode } from '@/shared/game/GameShell';
import { dailyResultOf, useScores } from '@/shared/game/scores';
import { buildShareText, shareResult } from '@/shared/game/share';
import { Button } from '@/shared/ui/Button';
import { HydrationPending } from '@/shared/ui/HydrationPending';
import { useHydrated } from '@/shared/storage/persist';
import { useTicker } from '@/shared/time/useTicker';
import { ROUND_MS, buildSchedule, missCombo, scoreBadHit, scoreGoodHit, type TargetSpec } from './gameTapEngine';
import styles from './GameTapPage.module.css';

const GAME_ID = 'game-tap';

function formatDateLabel(d: Date): string {
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

export default function GameTapPage() {
  const [mode, setMode] = useState<GameMode>('daily');
  const [phase, setPhase] = useState<'idle' | 'playing' | 'result'>('idle');
  const [schedule, setSchedule] = useState<TargetSpec[]>([]);
  const [roundStartAt, setRoundStartAt] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [hitIds, setHitIds] = useState<Set<number>>(new Set());
  const [missedIds, setMissedIds] = useState<Set<number>>(new Set());
  const [shareStatus, setShareStatus] = useState<'shared' | 'copied' | 'failed' | undefined>(undefined);

  const todayKey = dailyDateKey();
  const todaySeed = dailySeed();
  const dailyLocked = useScores((s) => dailyResultOf(s.games[GAME_ID], todayKey));

  const now = useTicker(50, phase === 'playing');
  const elapsed = phase === 'playing' && roundStartAt !== null ? Math.min(now - roundStartAt, ROUND_MS) : 0;
  const remainingMs = ROUND_MS - elapsed;

  const effectivePhase = mode === 'daily' && dailyLocked ? 'result' : phase;
  const displayScore = mode === 'daily' && dailyLocked ? dailyLocked.value : score;

  // ラウンド終了(30秒経過)を検知して結果に切り替え、スコアを記録する。
  useEffect(() => {
    if (phase === 'playing' && elapsed >= ROUND_MS) {
      setPhase('result');
      useScores.getState().record(GAME_ID, 'high', score, mode === 'daily' ? todayKey : undefined);
    }
  }, [phase, elapsed, score, mode, todayKey]);

  // 良い的を取り逃す(消えるまで放置する)とコンボが切れる。
  useEffect(() => {
    if (phase !== 'playing') return;
    const newlyExpired = schedule.filter(
      (t) => t.type === 'good' && !hitIds.has(t.id) && !missedIds.has(t.id) && elapsed >= t.spawnAtMs + t.ttlMs,
    );
    if (newlyExpired.length === 0) return;
    setMissedIds((prev) => {
      const next = new Set(prev);
      newlyExpired.forEach((t) => next.add(t.id));
      return next;
    });
    setCombo(missCombo());
  }, [elapsed, phase, schedule, hitIds, missedIds]);

  const activeTargets = schedule.filter(
    (t) => !hitIds.has(t.id) && !missedIds.has(t.id) && elapsed >= t.spawnAtMs && elapsed < t.spawnAtMs + t.ttlMs,
  );

  const hydrated = useHydrated(useScores);
  if (!hydrated) return <HydrationPending />;

  const handleModeChange = (m: GameMode) => {
    setMode(m);
    setPhase('idle');
    setShareStatus(undefined);
  };

  const handleStart = () => {
    const seed = mode === 'daily' ? todaySeed : Date.now();
    setSchedule(buildSchedule(seed));
    setScore(0);
    setCombo(0);
    setHitIds(new Set());
    setMissedIds(new Set());
    setShareStatus(undefined);
    setRoundStartAt(Date.now());
    setPhase('playing');
  };

  const handleTap = (target: TargetSpec) => {
    if (phase !== 'playing' || hitIds.has(target.id) || missedIds.has(target.id)) return;
    setHitIds((prev) => new Set(prev).add(target.id));
    const outcome = target.type === 'good' ? scoreGoodHit(combo) : scoreBadHit();
    setScore((s) => s + outcome.scoreDelta);
    setCombo(outcome.combo);
  };

  const handleShare = async () => {
    const text = buildShareText({
      gameLabel: '🐹タップアタック',
      dateLabel: formatDateLabel(new Date()),
      statsLine: `スコア ${displayScore.toLocaleString('ja-JP')}`,
      isDaily: mode === 'daily',
    });
    const result = await shareResult(text);
    setShareStatus(result);
  };

  return (
    <GameShell
      mode={mode}
      onModeChange={handleModeChange}
      phase={effectivePhase}
      idleContent={
        <div className={styles.idle}>
          <p className={styles.idleHint}>30秒間、次々に現れる的をタップしよう。連続で当てるとコンボ倍率が上がる。</p>
          <p className={styles.idleHint}>たまに出る「たたいてはいけない的」に注意。</p>
          <Button variant="primary" block onClick={handleStart} data-testid="game-tap-start">
            スタート
          </Button>
        </div>
      }
      canRetry={mode === 'free'}
      onRetry={handleStart}
      onShare={handleShare}
      {...(shareStatus ? { shareStatus } : {})}
      resultSummary={
        <p className={styles.resultScore} data-testid="game-tap-result-score">
          スコア {displayScore.toLocaleString('ja-JP')}
        </p>
      }
    >
      <div className={styles.hud}>
        <span className={styles.hudItem} data-testid="game-tap-time">
          残り {Math.ceil(remainingMs / 1000)}秒
        </span>
        <span className={styles.hudItem} data-testid="game-tap-score">
          スコア {score.toLocaleString('ja-JP')}
        </span>
        <span className={styles.hudItem} data-testid="game-tap-combo">
          コンボ {combo}
        </span>
      </div>
      <div className={styles.field}>
        {activeTargets.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`${styles.target} ${t.type === 'bad' ? styles.targetBad : styles.targetGood}`}
            style={{ left: `${t.x}%`, top: `${t.y}%` }}
            onClick={() => handleTap(t)}
            aria-label={t.type === 'bad' ? 'たたいてはいけない的' : '的'}
            data-testid="game-tap-target"
            data-type={t.type}
          >
            {t.type === 'bad' ? '✕' : '●'}
          </button>
        ))}
      </div>
    </GameShell>
  );
}
