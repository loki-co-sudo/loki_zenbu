import { Button } from '@/shared/ui/Button';
import type { Alarm } from './alarmStore';
import styles from './AlarmRinging.module.css';

const pad = (n: number): string => String(n).padStart(2, '0');

type Props = {
  alarm: Alarm;
  onStop: () => void;
  onSnooze: () => void;
};

/** 鳴動中に全画面で出す停止/スヌーズ画面。 */
export function AlarmRinging({ alarm, onStop, onSnooze }: Props) {
  return (
    <div className={styles.overlay} data-testid="alarm-ringing" role="alertdialog" aria-label="アラーム">
      <span className={styles.icon} aria-hidden="true">
        ⏰
      </span>
      <p className={styles.time}>
        {pad(alarm.hour)}:{pad(alarm.minute)}
      </p>
      <p className={styles.label}>{alarm.label}</p>

      <div className={styles.actions}>
        <Button variant="primary" block onClick={onStop} data-testid="alarm-stop">
          停止
        </Button>
        <Button block onClick={onSnooze} data-testid="alarm-snooze">
          スヌーズ（5分後）
        </Button>
      </div>
    </div>
  );
}
