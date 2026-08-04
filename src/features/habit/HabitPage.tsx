import { useMemo, useState } from 'react';
import { CATEGORY_VAR } from '@/features/registry';
import { Button } from '@/shared/ui/Button';
import { EmptyState } from '@/shared/ui/EmptyState';
import {
  HABIT_COLORS,
  currentStreak,
  dateKeyOf,
  monthDays,
  useHabit,
  type Habit,
  type HabitColor,
} from './habitStore';
import { HydrationPending } from '@/shared/ui/HydrationPending';
import { useHydrated } from '@/shared/storage/persist';
import styles from './HabitPage.module.css';

type RemovedHabit = { habit: Habit; index: number };

const WEEKDAY_JA = ['日', '月', '火', '水', '木', '金', '土'];

function addMonths(year: number, month: number, delta: number): { year: number; month: number } {
  const total = year * 12 + (month - 1) + delta;
  return { year: Math.floor(total / 12), month: (total % 12) + 1 };
}

export default function HabitPage() {
  const { habits, add, remove, restore, toggleToday } = useHabit();
  const [name, setName] = useState('');
  const [color, setColor] = useState<HabitColor>(HABIT_COLORS[0]!);
  const [lastRemoved, setLastRemoved] = useState<RemovedHabit | null>(null);
  const today = useMemo(() => new Date(), []);
  const todayKey = dateKeyOf(today);

  const [viewed, setViewed] = useState({ year: today.getFullYear(), month: today.getMonth() + 1 });
  const goPrev = () => setViewed((v) => addMonths(v.year, v.month, -1));
  const goNext = () => setViewed((v) => addMonths(v.year, v.month, 1));
  const goToday = () => setViewed({ year: today.getFullYear(), month: today.getMonth() + 1 });

  const handleAdd = () => {
    if (name.trim() === '') return;
    add(name, color);
    setName('');
  };

  const handleRemove = (habit: Habit) => {
    const index = habits.findIndex((h) => h.id === habit.id);
    remove(habit.id);
    setLastRemoved({ habit, index });
  };

  const handleRestore = () => {
    if (!lastRemoved) return;
    restore(lastRemoved.habit, lastRemoved.index);
    setLastRemoved(null);
  };

  const hydrated = useHydrated(useHabit);
  if (!hydrated) return <HydrationPending />;

  return (
    <div className={styles.page}>
      <div className={styles.addForm}>
        <div className={styles.addRow}>
          <input
            type="text"
            className={styles.nameInput}
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleAdd();
            }}
            placeholder="習慣の名前"
            aria-label="習慣の名前"
            data-testid="habit-name-input"
          />
          <Button variant="primary" onClick={handleAdd} data-testid="habit-add">
            追加
          </Button>
        </div>
        <div className={styles.colorRow} role="radiogroup" aria-label="色">
          {HABIT_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={color === c}
              className={styles.colorSwatch}
              style={{ '--swatch-color': CATEGORY_VAR[c] } as React.CSSProperties}
              onClick={() => setColor(c)}
              aria-label={`色: ${c}`}
              data-testid="habit-color-swatch"
            />
          ))}
        </div>
      </div>

      {lastRemoved ? (
        <div className={styles.undoBar} data-testid="habit-undo-bar">
          <span className={styles.undoText}>「{lastRemoved.habit.name}」を削除しました</span>
          <Button onClick={handleRestore} data-testid="habit-undo">
            元に戻す
          </Button>
        </div>
      ) : null}

      {habits.length === 0 ? (
        <EmptyState icon="🔥" title="習慣はまだありません" hint="続けたいことを登録してみましょう。" />
      ) : (
        <>
          <div className={styles.monthNav}>
            <button type="button" className={styles.navButton} onClick={goPrev} aria-label="前の月">
              ‹
            </button>
            <p className={styles.monthTitle} data-testid="habit-month-title">
              {viewed.year}年{viewed.month}月
            </p>
            <button type="button" className={styles.navButton} onClick={goNext} aria-label="次の月">
              ›
            </button>
            <Button onClick={goToday} data-testid="habit-month-today">
              今日
            </Button>
          </div>

          <ul className={styles.list} data-testid="habit-list">
            {habits.map((h) => {
              const checkedToday = h.checkedDates.includes(todayKey);
              const streak = currentStreak(h.checkedDates);
              const days = monthDays(viewed.year, viewed.month, h.checkedDates);
              return (
                <li
                  key={h.id}
                  className={styles.card}
                  style={{ '--habit-color': CATEGORY_VAR[h.color] } as React.CSSProperties}
                  data-testid="habit-card"
                >
                  <div className={styles.cardHead}>
                    <span className={styles.cardName}>{h.name}</span>
                    <button
                      type="button"
                      className={styles.removeButton}
                      onClick={() => handleRemove(h)}
                      aria-label={`${h.name}を削除`}
                      data-testid="habit-remove"
                    >
                      ✕
                    </button>
                  </div>

                  <div className={styles.cardBody}>
                    <button
                      type="button"
                      className={styles.checkButton}
                      aria-pressed={checkedToday}
                      onClick={() => toggleToday(h.id)}
                      data-testid="habit-check-today"
                    >
                      {checkedToday ? '✓ 今日チェック済み' : '今日チェックする'}
                    </button>
                    <span className={styles.streak} data-testid="habit-streak">
                      🔥 {streak}日連続
                    </span>
                  </div>

                  <div className={styles.weekdays} aria-hidden="true">
                    {WEEKDAY_JA.map((label) => (
                      <span key={label} className={styles.weekday}>
                        {label}
                      </span>
                    ))}
                  </div>
                  <div className={styles.monthGrid} data-testid="habit-month-grid">
                    {days.map((day, i) => {
                      if (day.date === null) return <span key={i} className={styles.dayCell} />;
                      const isToday = day.date === todayKey;
                      return (
                        <span
                          key={day.date}
                          className={`${styles.dayCell} ${day.checked ? styles.dayChecked : ''} ${isToday ? styles.dayToday : ''}`}
                          data-testid="habit-day-cell"
                          data-checked={day.checked}
                          data-date={day.date}
                          data-today={isToday || undefined}
                        >
                          {Number(day.date.slice(-2))}
                        </span>
                      );
                    })}
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
