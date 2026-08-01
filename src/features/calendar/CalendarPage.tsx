import { useEffect, useMemo, useRef, useState, type TouchEvent } from 'react';
import { Button } from '@/shared/ui/Button';
import { HydrationPending } from '@/shared/ui/HydrationPending';
import { useHydrated } from '@/shared/storage/persist';
import { useSecrets } from '@/shared/secrets/secretsStore';
import { isFullMoon } from '@/shared/secrets/fullMoon';
import { CalendarDaySheet } from './CalendarDaySheet';
import {
  dateKeyOf,
  datesWithEvents,
  eventsOn,
  holidaysOf,
  monthGrid,
  useCalendar,
  weekdayLabels,
} from './calendarStore';
import styles from './CalendarPage.module.css';

const SWIPE_THRESHOLD_PX = 50;
const WEEKDAY_JA = ['日', '月', '火', '水', '木', '金', '土'];

function addMonths(year: number, month: number, delta: number): { year: number; month: number } {
  const total = year * 12 + (month - 1) + delta;
  return { year: Math.floor(total / 12), month: (total % 12) + 1 };
}

function dateOf(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1, 12);
}

function formatDateLabel(dateStr: string): string {
  const date = dateOf(dateStr);
  return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日(${WEEKDAY_JA[date.getDay()]})`;
}

export default function CalendarPage() {
  const { settings, events, add, update, remove } = useCalendar();
  const today = useMemo(() => new Date(), []);
  const todayKey = useMemo(() => dateKeyOf(today), [today]);

  const fullMoonEnabled = useSecrets((s) => s.isSecretEnabled('full-moon'));
  const discoverSecret = useSecrets((s) => s.discoverSecret);
  // グリッド上の🌕マーク(dateOf() で正午基準に判定する)と食い違わないよう、
  // 発見判定も同じく「今日を正午基準にした瞬間」で揃える(現在時刻そのものを
  // 使うと、日をまたぐ瞬間の前後で丸め方向がズレてマークと発見が食い違いうる)。
  useEffect(() => {
    if (fullMoonEnabled && isFullMoon(dateOf(todayKey))) discoverSecret('full-moon');
  }, [fullMoonEnabled, discoverSecret, todayKey]);

  const [viewed, setViewed] = useState({ year: today.getFullYear(), month: today.getMonth() + 1 });
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const grid = useMemo(
    () => monthGrid(viewed.year, viewed.month, settings.weekStart),
    [viewed, settings.weekStart],
  );
  const holidays = useMemo(() => holidaysOf(viewed.year), [viewed.year]);
  const eventDates = useMemo(() => datesWithEvents(events), [events]);
  const labels = weekdayLabels(settings.weekStart);

  const goPrev = () => setViewed((v) => addMonths(v.year, v.month, -1));
  const goNext = () => setViewed((v) => addMonths(v.year, v.month, 1));
  const goToday = () => setViewed({ year: today.getFullYear(), month: today.getMonth() + 1 });

  const touchStartX = useRef<number | null>(null);
  const handleTouchStart = (e: TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };
  const handleTouchEnd = (e: TouchEvent) => {
    const startX = touchStartX.current;
    touchStartX.current = null;
    const endX = e.changedTouches[0]?.clientX;
    if (startX === null || endX === undefined) return;
    const delta = endX - startX;
    if (delta <= -SWIPE_THRESHOLD_PX) goNext();
    else if (delta >= SWIPE_THRESHOLD_PX) goPrev();
  };

  const hydrated = useHydrated(useCalendar);
  if (!hydrated) return <HydrationPending />;

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <Button onClick={goToday}>今日</Button>
        <div className={styles.navGroup}>
          <button type="button" className={styles.navButton} onClick={goPrev} aria-label="前の月">
            ‹
          </button>
          <p className={styles.monthTitle} data-testid="calendar-month-title">
            {viewed.year}年{viewed.month}月
          </p>
          <button type="button" className={styles.navButton} onClick={goNext} aria-label="次の月">
            ›
          </button>
        </div>
      </div>

      <div className={styles.weekdays} aria-hidden="true">
        {labels.map((label) => (
          <span key={label} className={styles.weekday}>
            {label}
          </span>
        ))}
      </div>

      <div
        className={styles.grid}
        data-testid="calendar-grid"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        {grid.map((cell, i) => {
          if (cell.date === null) return <div key={i} className={styles.cell} />;
          const isToday = cell.date === todayKey;
          const holidayName = holidays.get(cell.date);
          const hasEvents = eventDates.has(cell.date);
          const day = Number(cell.date.slice(-2));
          const fullMoonNight = fullMoonEnabled && isFullMoon(dateOf(cell.date));
          return (
            <button
              key={cell.date}
              type="button"
              className={`${styles.cell} ${isToday ? styles.today : ''} ${holidayName ? styles.holiday : ''}`}
              onClick={() => setSelectedDate(cell.date)}
              aria-label={formatDateLabel(cell.date) + (holidayName ? `(${holidayName})` : '')}
              data-testid="calendar-day"
              data-date={cell.date}
              data-today={isToday || undefined}
            >
              {fullMoonNight ? (
                <span className={styles.moon} aria-hidden="true" data-testid="calendar-moon">
                  🌕
                </span>
              ) : null}
              <span className={styles.day}>{day}</span>
              {hasEvents ? <span className={styles.dot} data-testid="calendar-dot" /> : null}
            </button>
          );
        })}
      </div>

      <p className={styles.legend}>祝日は赤字で表示します。</p>

      {selectedDate ? (
        <CalendarDaySheet
          date={selectedDate}
          dateLabel={formatDateLabel(selectedDate)}
          events={eventsOn(events, selectedDate)}
          onAdd={add}
          onUpdate={update}
          onRemove={remove}
          onClose={() => setSelectedDate(null)}
        />
      ) : null}
    </div>
  );
}
