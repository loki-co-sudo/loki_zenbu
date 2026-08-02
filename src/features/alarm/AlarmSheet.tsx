import { useState } from 'react';
import { Button } from '@/shared/ui/Button';
import { WEEKDAY_LABELS, type Alarm, type AlarmInput } from './alarmStore';
import styles from './AlarmSheet.module.css';

type Props = {
  /** 未指定なら追加モード。指定すると編集モードで初期値を出す。 */
  initial?: Alarm;
  onSave: (input: AlarmInput) => void;
  onDelete?: () => void;
  onClose: () => void;
};

const pad = (n: number): string => String(n).padStart(2, '0');

/** 時刻・ラベル・くり返し曜日を入力するボトムシート。追加/編集の両方で使う。 */
export function AlarmSheet({ initial, onSave, onDelete, onClose }: Props) {
  const [time, setTime] = useState(`${pad(initial?.hour ?? 7)}:${pad(initial?.minute ?? 0)}`);
  const [label, setLabel] = useState(initial?.label ?? '');
  const [repeatDays, setRepeatDays] = useState<number[]>(initial?.repeatDays ?? []);

  const toggleDay = (day: number) => {
    setRepeatDays((cur) => (cur.includes(day) ? cur.filter((d) => d !== day) : [...cur, day]));
  };

  const handleSave = () => {
    const [h, m] = time.split(':').map(Number);
    onSave({ hour: h ?? 0, minute: m ?? 0, label, repeatDays });
  };

  return (
    <div className={styles.backdrop} onClick={onClose}>
      <div
        className={styles.sheet}
        role="dialog"
        aria-modal="true"
        aria-label={initial ? 'アラームを編集' : 'アラームを追加'}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className={styles.title}>{initial ? 'アラームを編集' : 'アラームを追加'}</h2>

        <label className={styles.field}>
          <span className={styles.fieldLabel}>時刻</span>
          <input
            type="time"
            className={styles.timeInput}
            value={time}
            onChange={(e) => setTime(e.target.value)}
            data-testid="alarm-time-input"
          />
        </label>

        <label className={styles.field}>
          <span className={styles.fieldLabel}>ラベル</span>
          <input
            type="text"
            className={styles.labelInput}
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="アラーム"
            data-testid="alarm-label-input"
          />
        </label>

        <div className={styles.field}>
          <span className={styles.fieldLabel}>くり返し</span>
          <div className={styles.days} role="group" aria-label="くり返す曜日">
            {WEEKDAY_LABELS.map((d, i) => (
              <button
                key={i}
                type="button"
                className={styles.day}
                aria-pressed={repeatDays.includes(i)}
                onClick={() => toggleDay(i)}
              >
                {d}
              </button>
            ))}
          </div>
          <p className={styles.hint}>
            {repeatDays.length === 0 ? '選ばなければ次の1回だけ鳴ります。' : '選んだ曜日にくり返し鳴ります。'}
          </p>
        </div>

        <div className={styles.actions}>
          <Button variant="primary" block onClick={handleSave} data-testid="alarm-save">
            保存
          </Button>
          <div className={styles.row}>
            <Button onClick={onClose}>キャンセル</Button>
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
