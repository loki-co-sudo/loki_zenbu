import { useMemo, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { toolPath } from '@/features/registry';
import { useHydrated } from '@/shared/storage/persist';
import { useTicker } from '@/shared/time/useTicker';
import {
  useCalendar,
  nextUpcomingEvent,
  dateKeyOf,
  WEEKDAY_LABELS_SUN_START,
  type CalendarEvent,
} from '@/features/calendar/calendarStore';
import { useTodo, pendingOf } from '@/features/todo/todoStore';
import { useCountdowns, sortCountdowns, daysUntil, formatDaysUntil } from '@/features/countdown/countdownStore';
import { useHomeStatusSettings, type StatusCardId } from '@/app/homeStatusSettings';
import styles from './StatusCards.module.css';

/** 「今日」「8/16(日)」のような予定の日付ラベル。 */
function formatEventWhen(event: CalendarEvent, now: Date): string {
  const todayKey = dateKeyOf(now);
  const [y, m, d] = event.date.split('-').map(Number) as [number, number, number];
  const dayLabel =
    event.date === todayKey ? '今日' : `${m}/${d}(${WEEKDAY_LABELS_SUN_START[new Date(y, m - 1, d).getDay()]})`;
  return event.allDay ? `${dayLabel}・終日` : `${dayLabel} ${event.startTime ?? ''}`;
}

type CardContent = { label: string; main: string; sub?: string; to: string };

/**
 * ホーム最上部の「今の状況」カード(T-601)。
 *
 * 表示する項目は設定(`useHomeStatusSettings`)で選べ、該当データが無い項目は
 * カードごと出さない(空でも `EmptyState` は使わない — 空カード4枚が並ぶ方が
 * 悪い体験になるため、UI-GUIDELINES の既定より ROADMAP の受け入れ条件を優先した。
 * 詳細は ADR-0025)。
 */
export function StatusCards() {
  const now = useTicker(1000);
  const nowDate = useMemo(() => new Date(now), [now]);

  const calendarHydrated = useHydrated(useCalendar);
  const todoHydrated = useHydrated(useTodo);
  const countdownHydrated = useHydrated(useCountdowns);
  const settingsHydrated = useHydrated(useHomeStatusSettings);
  const allHydrated = calendarHydrated && todoHydrated && countdownHydrated && settingsHydrated;

  const events = useCalendar((s) => s.events);
  const todos = useTodo((s) => s.items);
  const countdowns = useCountdowns((s) => s.items);
  const enabled = useHomeStatusSettings((s) => s.enabled);

  const content = useMemo((): Partial<Record<StatusCardId, CardContent>> => {
    const result: Partial<Record<StatusCardId, CardContent>> = {};

    const event = nextUpcomingEvent(events, nowDate);
    if (event) result['next-event'] = { label: '次の予定', main: event.title, sub: formatEventWhen(event, nowDate), to: toolPath('calendar') };

    const pendingCount = pendingOf(todos).length;
    if (pendingCount > 0) result['todo-pending'] = { label: '未完了のToDo', main: `${pendingCount}件`, to: toolPath('todo') };

    const upcomingAnniversaries = sortCountdowns(countdowns, nowDate).filter((c) => daysUntil(c, nowDate) >= 0);
    const anniversary = upcomingAnniversaries[0];
    if (anniversary) {
      result['next-anniversary'] = {
        label: '直近の記念日',
        main: anniversary.title,
        sub: formatDaysUntil(daysUntil(anniversary, nowDate)),
        to: toolPath('countdown'),
      };
    }

    return result;
  }, [events, todos, countdowns, nowDate]);

  if (!allHydrated) return null;

  const cards = (Object.keys(content) as StatusCardId[]).filter((id) => enabled[id] && content[id]);
  if (cards.length === 0) return null;

  return (
    <section className={styles.grid} data-testid="status-cards">
      {cards.map((id): ReactNode => {
        const c = content[id]!;
        return (
          <Link key={id} to={c.to} className={styles.card} data-testid={`status-card-${id}`}>
            <span className={styles.cardLabel}>{c.label}</span>
            <span className={styles.cardMain}>{c.main}</span>
            {c.sub ? <span className={styles.cardSub}>{c.sub}</span> : null}
          </Link>
        );
      })}
    </section>
  );
}
