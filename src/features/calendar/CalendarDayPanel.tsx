import { useState } from 'react';
import { Button } from '@/shared/ui/Button';
import type { CalendarEvent, CalendarEventInput } from './calendarStore';
import styles from './CalendarDayPanel.module.css';

type Props = {
  /** YYYY-MM-DD。 */
  date: string;
  dateLabel: string;
  /** その日の予定(呼び出し側で絞り込み・並べ替え済み)。 */
  events: CalendarEvent[];
  onAdd: (input: CalendarEventInput) => void;
  onUpdate: (id: string, input: CalendarEventInput) => void;
  onRemove: (id: string) => void;
};

type ViewState = { view: 'list' } | { view: 'form'; editing?: CalendarEvent };

/**
 * 選択した日の予定パネル。月グリッドの直下に常時表示され、日付をタップするたびに
 * 中身だけが差し替わる(開閉するモーダルではない)。ここが .page の残り高さを
 * flex:1 で埋めるので、開いてタップした瞬間にスクロールせず当日の予定が見える。
 * 予定の追加・編集フォームだけは、その場で入力に集中できるようモーダルのまま残す。
 */
export function CalendarDayPanel({ date, dateLabel, events, onAdd, onUpdate, onRemove }: Props) {
  const [state, setState] = useState<ViewState>({ view: 'list' });

  return (
    <section className={styles.panel} aria-label={`${dateLabel}の予定`} data-testid="calendar-day-panel">
      <div className={styles.panelHead}>
        <h2 className={styles.title}>{dateLabel}</h2>
        <button
          type="button"
          className={styles.addButton}
          onClick={() => setState({ view: 'form' })}
          aria-label="予定を追加"
          data-testid="calendar-event-add"
        >
          +
        </button>
      </div>

      <div className={styles.listArea}>
        {events.length === 0 ? (
          <div className={styles.emptyWrap}>
            <p className={styles.emptyText}>予定はありません</p>
          </div>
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
      </div>

      {state.view === 'form' ? (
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
        />
      ) : null}
    </section>
  );
}

type EventFormProps = {
  date: string;
  dateLabel: string;
  initial?: CalendarEvent;
  onSave: (input: CalendarEventInput) => void;
  onDelete?: () => void;
  onCancel: () => void;
};

function EventForm({ date, dateLabel, initial, onSave, onDelete, onCancel }: EventFormProps) {
  const [title, setTitle] = useState(initial?.title ?? '');
  const [allDay, setAllDay] = useState(initial?.allDay ?? true);
  const [startTime, setStartTime] = useState(initial?.startTime ?? '');
  const [endTime, setEndTime] = useState(initial?.endTime ?? '');
  const [note, setNote] = useState(initial?.note ?? '');

  const handleSave = () => {
    onSave({ date, allDay, startTime, endTime, title, note });
  };

  return (
    <div className={styles.backdrop} onClick={onCancel}>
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
