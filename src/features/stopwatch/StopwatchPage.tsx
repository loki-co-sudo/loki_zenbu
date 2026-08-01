import { useEffect } from 'react';
import { useTicker } from '@/shared/time/useTicker';
import { formatStopwatch } from '@/shared/time/format';
import { Button } from '@/shared/ui/Button';
import { EmptyState } from '@/shared/ui/EmptyState';
import { elapsedOf, lapSplits, useStopwatch } from './stopwatchStore';
import { HydrationPending } from '@/shared/ui/HydrationPending';
import { useHydrated } from '@/shared/storage/persist';
import { useSecrets } from '@/shared/secrets/secretsStore';
import styles from './StopwatchPage.module.css';

/** T-705「フェンリルの咆哮」: 24時間ぶんの連続計測で解放される。 */
const FENRIR_THRESHOLD_MS = 24 * 60 * 60 * 1000;

/**
 * ストップウォッチ画面。
 *
 * 新しいツールを作るときはこのファイル一式（Page / Store / test）を雛形にすること。
 * 詳しい手順は .claude/skills/add-tool/SKILL.md にある。
 */
export default function StopwatchPage() {
  const { startedAt, accumulatedMs, laps, start, pause, reset, lap } = useStopwatch();
  const running = startedAt !== null;
  // 走っているときだけ 1/100 秒で再描画する。止まっていれば更新しない。
  const now = useTicker(50, running);
  const elapsed = elapsedOf({ startedAt, accumulatedMs }, now);
  const splits = lapSplits(laps);

  const hydrated = useHydrated(useStopwatch);

  const fenrirEnabled = useSecrets((s) => s.isSecretEnabled('fenrir'));
  const discoverSecret = useSecrets((s) => s.discoverSecret);
  useEffect(() => {
    if (fenrirEnabled && elapsed >= FENRIR_THRESHOLD_MS) discoverSecret('fenrir');
  }, [elapsed, fenrirEnabled, discoverSecret]);

  if (!hydrated) return <HydrationPending />;

  return (
    <div className={styles.page}>
      <p className={styles.display} data-testid="stopwatch-display" aria-live="off">
        {formatStopwatch(elapsed)}
      </p>

      <div className={styles.controls}>
        <Button
          variant="secondary"
          onClick={running ? lap : reset}
          disabled={!running && elapsed === 0}
        >
          {running ? 'ラップ' : 'リセット'}
        </Button>
        <Button variant="primary" onClick={running ? pause : start} data-testid="stopwatch-toggle">
          {running ? '停止' : elapsed === 0 ? '開始' : '再開'}
        </Button>
      </div>

      {laps.length === 0 ? (
        <EmptyState icon="🏁" title="ラップはまだありません" hint="計測中に「ラップ」で記録できます。" />
      ) : (
        <ol className={styles.laps} data-testid="lap-list">
          {laps
            .map((total, i) => ({ total, split: splits[i] ?? 0, no: i + 1 }))
            .reverse()
            .map((row) => (
              <li key={row.no} className={styles.lapRow}>
                <span className={styles.lapNo}>ラップ {row.no}</span>
                <span className={styles.lapSplit}>{formatStopwatch(row.split)}</span>
                <span className={styles.lapTotal}>{formatStopwatch(row.total)}</span>
              </li>
            ))}
        </ol>
      )}
    </div>
  );
}
