import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { useTicker } from '@/shared/time/useTicker';
import { Button } from '@/shared/ui/Button';
import { EmptyState } from '@/shared/ui/EmptyState';
import {
  cityLabel,
  dayOffset,
  formatDayOffset,
  formatOffsetDiff,
  formatZoneTime,
  hasCircledTheGlobe,
  listTimeZones,
  offsetDiffMinutes,
  regionLabel,
  searchTimeZones,
  useWorldClock,
} from './worldClockStore';
import { HydrationPending } from '@/shared/ui/HydrationPending';
import { useHydrated } from '@/shared/storage/persist';
import { useSecrets } from '@/shared/secrets/secretsStore';
import styles from './WorldClockPage.module.css';

const MAX_RESULTS = 20;

// three.js を使う3D地球儀(T-820)は重いので、世界時計の一覧本体とは別チャンクに
// 分けてこの中だけ遅延読み込みする(一覧の表示を地球儀の読み込み待ちにしないため)。
const Globe = lazy(() => import('./Globe'));

export default function WorldClockPage() {
  const { zones, add, remove, moveUp, moveDown } = useWorldClock();
  const [query, setQuery] = useState('');

  const now = useTicker(30_000, zones.length > 0);

  const candidates = useMemo(() => listTimeZones(), []);
  const results = useMemo(
    () => searchTimeZones(query, candidates).filter((z) => !zones.includes(z)).slice(0, MAX_RESULTS),
    [query, candidates, zones],
  );

  const handleAdd = (zone: string) => {
    add(zone);
    setQuery('');
  };

  const hydrated = useHydrated(useWorldClock);

  const jormungandrEnabled = useSecrets((s) => s.isSecretEnabled('jormungandr'));
  const discoverSecret = useSecrets((s) => s.discoverSecret);
  useEffect(() => {
    if (jormungandrEnabled && hasCircledTheGlobe(zones, now)) discoverSecret('jormungandr');
  }, [zones, now, jormungandrEnabled, discoverSecret]);

  if (!hydrated) return <HydrationPending />;

  return (
    <div className={styles.page}>
      <Suspense fallback={<div className={styles.globePlaceholder} data-testid="world-globe-loading" />}>
        <Globe />
      </Suspense>

      {zones.length === 0 ? (
        <EmptyState icon="🌏" title="都市はまだありません" hint="下の検索から追加してください。" />
      ) : (
        <ul className={styles.list} data-testid="world-clock-list">
          {zones.map((zone, index) => {
            const diff = offsetDiffMinutes(zone, now);
            const days = dayOffset(zone, now);
            const dayLabel = formatDayOffset(days);
            return (
              <li key={zone} className={styles.card} data-testid="world-clock-card">
                <div className={styles.head}>
                  <div>
                    <p className={styles.city}>{cityLabel(zone)}</p>
                    <p className={styles.region}>{regionLabel(zone)}</p>
                  </div>
                  <div>
                    <p className={styles.time} data-testid="world-clock-time">
                      {formatZoneTime(zone, now)}
                    </p>
                    <p className={styles.meta}>
                      {dayLabel ? `${dayLabel} ・ ` : ''}
                      {formatOffsetDiff(diff)}
                    </p>
                  </div>
                </div>
                <div className={styles.actions}>
                  <Button
                    onClick={() => moveUp(index)}
                    disabled={index === 0}
                    aria-label={`${cityLabel(zone)} を上へ`}
                  >
                    ↑
                  </Button>
                  <Button
                    onClick={() => moveDown(index)}
                    disabled={index === zones.length - 1}
                    aria-label={`${cityLabel(zone)} を下へ`}
                  >
                    ↓
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={() => remove(zone)}
                    aria-label={`${cityLabel(zone)} を削除`}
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
        <h2 className={styles.sectionTitle}>都市を追加</h2>
        <input
          type="text"
          className={styles.searchInput}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="都市を検索(例: Tokyo / 東京)"
          aria-label="都市を検索"
          data-testid="world-clock-search"
        />
        {results.length > 0 ? (
          <div className={styles.results} data-testid="world-clock-results">
            {results.map((zone) => (
              <button
                key={zone}
                type="button"
                className={styles.result}
                onClick={() => handleAdd(zone)}
              >
                <span className={styles.resultCity}>{cityLabel(zone)}</span>
                <span className={styles.resultZone}>{zone}</span>
              </button>
            ))}
          </div>
        ) : null}
      </section>
    </div>
  );
}
