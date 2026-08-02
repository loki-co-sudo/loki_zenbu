import { useState } from 'react';
import { Button } from '@/shared/ui/Button';
import { EmptyState } from '@/shared/ui/EmptyState';
import type { CalendarEvent, CalendarEventInput } from './calendarStore';
import styles from './CalendarDaySheet.module.css';

type Props = {
  /** YYYY-MM-DD。 */
  date: string;
  dateLabel: string;
  /** その日の予定(呼び出し側で絞り込み・並べ替え済み)。 */
  events: CalendarEvent[];
  onAdd: (input: CalendarEventInput) => void;
  onUpdate: (id: string, input: CalendarEventInput) => void;
  onRemove: (id: string) => void;
  onClose: () => void;
};

type ViewState = { view: 'list' } | { view: 'form'; editing?: CalendarEvent };

/** 予定の一覧(タップで編集・追加)を出すシート。日付タップで開く。 */
export function CalendarDaySheet({ date, dateLabel, events, onAdd, onUpdate, onRemove, onClose }: Props) {
  const [state, setState] = useState<ViewState>({ view: 'list' });

  if (state.view === 'form') {
    return (
      <EventForm
        date={date}
        dateLabel={dateLabel}
        {...(state.editing ? { initial: state.editing } : {})}
        onSave={(input) => {
          if (state.editing) onUpdate(state.editing.id, input);
          else onAdd(input);
          setState({ view: 'list' });
        }}
        {...(state.editing
          ? {
              onDelete: () => {
                onRemove(state.editing!.id);
                setState({ view: 'list' });
              },
            }
          : {})}
        onCancel={() => setState({ view: 'list' })}
        onClose={onClose}
      />
    );
  }

  return (
    <div className={styles.backdrop} onClick={onClose}>
      <div
        className={styles.sheet}
        role="dialog"
        aria-modal="true"
        aria-label={`${dateLabel}の予定`}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className={styles.title}>{dateLabel}</h2>

        {events.length === 0 ? (
          <EmptyState icon="🗓️" title="予定はまだありません" />
        ) : (
          <ul className={styles.list} data-testid="calendar-event-list">
            {events.map((e) => (
              <li key={e.id}>
                <button
                  type="button"
                  className={styles.eventRow}
                  onClick={() => setState({ view: 'form', editing: e })}
                  data-testid="calendar-event-row"
                >
                  <span className={styles.eventTime}>{e.allDay ? '終日' : (e.startTime ?? '')}</span>
                  <span className={styles.eventTitle}>{e.title}</span>
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className={styles.actions}>
          <Button
            variant="primary"
            block
            onClick={() => setState({ view: 'form' })}
            data-testid="calendar-event-add"
          >
            + 予定を追加
          </Button>
          <Button onClick={onClose}>閉じる</Button>
        </div>
      </div>
    </div>
  );
}

type EventFormProps = {
  date: string;
  dateLabel: string;
  initial?: CalendarEvent;
  onSave: (input: CalendarEventInput) => void;
  onDelete?: () => void;
  onCancel: () => void;
  onClose: () => void;
};

function EventForm({ date, dateLabel, initial, onSave, onDelete, onCancel, onClose }: EventFormProps) {
  const [title, setTitle] = useState(initial?.title ?? '');
  const [allDay, setAllDay] = useState(initial?.allDay ?? true);
  const [startTime, setStartTime] = useState(initial?.startTime ?? '');
  const [endTime, setEndTime] = useState(initial?.endTime ?? '');
  const [note, setNote] = useState(initial?.note ?? '');

  const handleSave = () => {
    onSave({ date, allDay, startTime, endTime, title, note });
  };

  return (
    <div className={styles.backdrop} onClick={onClose}>
      <div
        className={styles.sheet}
        role="dialog"
        aria-modal="true"
        aria-label={initial ? '予定を編集' : '予定を追加'}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className={styles.title}>{dateLabel}の予定{initial ? 'を編集' : 'を追加'}</h2>

        <label className={styles.field}>
          <span className={styles.fieldLabel}>タイトル</span>
          <input
            type="text"
            className={styles.textInput}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="予定のタイトル"
            data-testid="calendar-event-title"
          />
        </label>

        <button
          type="button"
          className={styles.allDayToggle}
          aria-pressed={allDay}
          onClick={() => setAllDay((v) => !v)}
        >
          {allDay ? '✓ ' : ''}終日
        </button>

        {allDay ? null : (
          <div className={styles.timeRow}>
            <input
              type="time"
              className={styles.timeInput}
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              aria-label="開始時刻"
              data-testid="calendar-event-start"
            />
            <span className={styles.timeSep}>〜</span>
            <input
              type="time"
              className={styles.timeInput}
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              aria-label="終了時刻"
              data-testid="calendar-event-end"
            />
          </div>
        )}

        <label className={styles.field}>
          <span className={styles.fieldLabel}>メモ(任意)</span>
          <input
            type="text"
            className={styles.textInput}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            data-testid="calendar-event-note"
          />
        </label>

        <div className={styles.actions}>
          <Button
            variant="primary"
            block
            onClick={handleSave}
            disabled={title.trim() === ''}
            data-testid="calendar-event-save"
          >
            保存
          </Button>
          <div className={styles.actionRow}>
            <Button onClick={onCancel}>戻る</Button>
            {onDelete ? (
              <Button variant="danger" onClick={onDelete}>
                削除
              </Button>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
