import { useState } from 'react';
import { CATEGORY_VAR } from '@/features/registry';
import { Button } from '@/shared/ui/Button';
import { EmptyState } from '@/shared/ui/EmptyState';
import {
  HABIT_COLORS,
  currentStreak,
  dateKeyOf,
  heatmapDays,
  useHabit,
  type Habit,
  type HabitColor,
} from './habitStore';
import { HydrationPending } from '@/shared/ui/HydrationPending';
import { useHydrated } from '@/shared/storage/persist';
import styles from './HabitPage.module.css';

type RemovedHabit = { habit: Habit; index: number };

export default function HabitPage() {
  const { habits, add, remove, restore, toggleToday } = useHabit();
  const [name, setName] = useState('');
  const [color, setColor] = useState<HabitColor>(HABIT_COLORS[0]!);
  const [lastRemoved, setLastRemoved] = useState<RemovedHabit | null>(null);
  const todayKey = dateKeyOf(new Date());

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
        <ul className={styles.list} data-testid="habit-list">
          {habits.map((h) => {
            const checkedToday = h.checkedDates.includes(todayKey);
            const streak = currentStreak(h.checkedDates);
            const days = heatmapDays(h.checkedDates);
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

                <div className={styles.heatmap} data-testid="habit-heatmap">
                  {days.map((day) => (
                    <span
                      key={day.date}
                      className={`${styles.heatCell} ${day.checked ? styles.heatChecked : ''}`}
                      data-testid="habit-heat-cell"
                      data-checked={day.checked}
                      title={day.date}
                    />
                  ))}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
