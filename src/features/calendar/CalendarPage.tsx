import { useEffect, useMemo, useRef, useState, type TouchEvent } from 'react';
import { Button } from '@/shared/ui/Button';
import { HydrationPending } from '@/shared/ui/HydrationPending';
import { useHydrated } from '@/shared/storage/persist';
import { useSecrets } from '@/shared/secrets/secretsStore';
import { isFullMoon } from '@/shared/secrets/fullMoon';
import { CalendarDayPanel } from './CalendarDayPanel';
import {
  dateKeyOf,
  datesWithEvents,
  eventsOn,
  holidaysOf,
  monthGrid,
  useCalendar,
  weekdayLabels,
} from './calendarStore';
import { categoriesForDate, useTrashSchedule } from './trashScheduleStore';
import styles from './CalendarPage.module.css';

const SWIPE_THRESHOLD_PX = 50;
const WEEKDAY_JA = ['日', '月', '火', '水', '木', '金', '土'];
const ONE_DAY_MS = 86_400_000;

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
  const { categories: trashCategories, add: addTrashCategory, remove: removeTrashCategory } = useTrashSchedule();
  const today = useMemo(() => new Date(), []);
  const todayKey = useMemo(() => dateKeyOf(today), [today]);
  const tomorrowKey = useMemo(() => dateKeyOf(new Date(today.getTime() + ONE_DAY_MS)), [today]);

  const [trashLabel, setTrashLabel] = useState('');
  const [trashWeekdays, setTrashWeekdays] = useState<number[]>([]);

  const fullMoonEnabled = useSecrets((s) => s.isSecretEnabled('full-moon'));
  const discoverSecret = useSecrets((s) => s.discoverSecret);
  // グリッド上の🌕マーク(dateOf() で正午基準に判定する)と食い違わないよう、
  // 発見判定も同じく「今日を正午基準にした瞬間」で揃える(現在時刻そのものを
  // 使うと、日をまたぐ瞬間の前後で丸め方向がズレてマークと発見が食い違いうる)。
  useEffect(() => {
    if (fullMoonEnabled && isFullMoon(dateOf(todayKey))) discoverSecret('full-moon');
  }, [fullMoonEnabled, discoverSecret, todayKey]);

  const [viewed, setViewed] = useState({ year: today.getFullYear(), month: today.getMonth() + 1 });
  const [selectedDate, setSelectedDate] = useState<string>(todayKey);

  const grid = useMemo(
    () => monthGrid(viewed.year, viewed.month, settings.weekStart),
    [viewed, settings.weekStart],
  );
  const holidays = useMemo(() => holidaysOf(viewed.year), [viewed.year]);
  const eventDates = useMemo(() => datesWithEvents(events), [events]);
  const labels = weekdayLabels(settings.weekStart);

  const goPrev = () => setViewed((v) => addMonths(v.year, v.month, -1));
  const goNext = () => setViewed((v) => addMonths(v.year, v.month, 1));
  const goToday = () => {
    setViewed({ year: today.getFullYear(), month: today.getMonth() + 1 });
    setSelectedDate(todayKey);
  };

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

  const calendarHydrated = useHydrated(useCalendar);
  const trashHydrated = useHydrated(useTrashSchedule);
  if (!calendarHydrated || !trashHydrated) return <HydrationPending />;

  const toggleTrashWeekday = (weekday: number) => {
    setTrashWeekdays((prev) =>
      prev.includes(weekday) ? prev.filter((d) => d !== weekday) : [...prev, weekday],
    );
  };

  const handleAddTrash = () => {
    if (trashLabel.trim() === '' || trashWeekdays.length === 0) return;
    addTrashCategory(trashLabel, trashWeekdays);
    setTrashLabel('');
    setTrashWeekdays([]);
  };

  const todayTrash = categoriesForDate(trashCategories, todayKey);
  const tomorrowTrash = categoriesForDate(trashCategories, tomorrowKey);

  return (
    <>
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
            const date = cell.date;
            const isToday = date === todayKey;
            const isSelected = date === selectedDate;
            const holidayName = holidays.get(date);
            const hasEvents = eventDates.has(date);
            const day = Number(date.slice(-2));
            const fullMoonNight = fullMoonEnabled && isFullMoon(dateOf(date));
            const dayClass = [
              styles.day,
              isToday ? styles.today : '',
              !isToday && isSelected ? styles.selected : '',
            ]
              .filter(Boolean)
              .join(' ');
            return (
              <button
                key={date}
                type="button"
                className={`${styles.cell} ${holidayName ? styles.holiday : ''}`}
                onClick={() => setSelectedDate(date)}
                aria-label={formatDateLabel(date) + (holidayName ? `(${holidayName})` : '')}
                data-testid="calendar-day"
                data-date={date}
                data-today={isToday || undefined}
                data-selected={isSelected || undefined}
              >
                {fullMoonNight ? (
                  <span className={styles.moon} aria-hidden="true" data-testid="calendar-moon">
                    🌕
                  </span>
                ) : null}
                <span className={dayClass}>{day}</span>
                {hasEvents ? <span className={styles.dot} data-testid="calendar-dot" /> : null}
              </button>
            );
          })}
        </div>

        <CalendarDayPanel
          date={selectedDate}
          dateLabel={formatDateLabel(selectedDate)}
          events={eventsOn(events, selectedDate)}
          onAdd={add}
          onUpdate={update}
          onRemove={remove}
        />
      </div>

      <div className={styles.extra}>
        {trashCategories.length > 0 ? (
          <div className={styles.trashCard} data-testid="calendar-trash-card">
            <p className={styles.trashRow}>
              <span className={styles.trashDay}>今日</span>
              <span data-testid="calendar-trash-today">
                {todayTrash.length > 0 ? todayTrash.map((c) => c.label).join('・') : 'なし'}
              </span>
            </p>
            <p className={styles.trashRow}>
              <span className={styles.trashDay}>明日</span>
              <span data-testid="calendar-trash-tomorrow">
                {tomorrowTrash.length > 0 ? tomorrowTrash.map((c) => c.label).join('・') : 'なし'}
              </span>
            </p>
          </div>
        ) : null}

        <p className={styles.legend}>祝日は赤字で表示します。</p>

        <details className={styles.trashSettings}>
          <summary>ゴミ出し日の設定</summary>
          <div className={styles.trashSettingsBody}>
            {trashCategories.length > 0 ? (
              <ul className={styles.trashList} data-testid="calendar-trash-list">
                {trashCategories.map((c) => (
                  <li key={c.id} className={styles.trashListItem} data-testid="calendar-trash-item">
                    <span>
                      {c.label}({c.weekdays.map((d) => WEEKDAY_JA[d]).join('・')})
                    </span>
                    <button
                      type="button"
                      className={styles.trashRemove}
                      onClick={() => removeTrashCategory(c.id)}
                      aria-label={`${c.label}を削除`}
                      data-testid="calendar-trash-remove"
                    >
                      ✕
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
            <div className={styles.trashAddForm}>
              <input
                type="text"
                className={styles.trashLabelInput}
                value={trashLabel}
                onChange={(e) => setTrashLabel(e.target.value)}
                placeholder="区分名(例: 燃えるゴミ)"
                aria-label="ゴミの区分名"
                data-testid="calendar-trash-label-input"
              />
              <div className={styles.trashWeekdayRow} role="group" aria-label="曜日">
                {WEEKDAY_JA.map((label, i) => (
                  <button
                    key={label}
                    type="button"
                    role="checkbox"
                    aria-checked={trashWeekdays.includes(i)}
                    className={styles.trashWeekdayButton}
                    onClick={() => toggleTrashWeekday(i)}
                    data-testid="calendar-trash-weekday"
                  >
                    {label}
                  </button>
                ))}
              </div>
              <Button variant="primary" block onClick={handleAddTrash} data-testid="calendar-trash-add">
                追加
              </Button>
            </div>
          </div>
        </details>
      </div>
    </>
  );
}
