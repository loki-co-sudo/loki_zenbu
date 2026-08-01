import { useEffect, useMemo, useRef, useState } from 'react';
import { useTicker } from '@/shared/time/useTicker';
import { notifyAlarm, notificationPermission, requestNotifyPermission } from './notify';
import { playAlarmSound, unlockAudio, vibrate } from '@/shared/audio/sound';
import { Button } from '@/shared/ui/Button';
import { EmptyState } from '@/shared/ui/EmptyState';
import { HydrationPending } from '@/shared/ui/HydrationPending';
import { useHydrated } from '@/shared/storage/persist';
import { AlarmSheet } from './AlarmSheet';
import { AlarmRinging } from './AlarmRinging';
import {
  WEEKDAY_LABELS,
  classifyDue,
  occurrenceAt,
  useAlarms,
  type Alarm,
  type AlarmInput,
} from './alarmStore';
import styles from './AlarmPage.module.css';

const pad = (n: number): string => String(n).padStart(2, '0');

function formatTime(hour: number, minute: number): string {
  return `${pad(hour)}:${pad(minute)}`;
}

function formatRepeat(repeatDays: number[]): string {
  if (repeatDays.length === 0) return '次の1回だけ';
  if (repeatDays.length === 7) return '毎日';
  return repeatDays.map((d) => WEEKDAY_LABELS[d]).join('・');
}

function sortByTime(alarms: Alarm[]): Alarm[] {
  return [...alarms].sort((a, b) => a.hour * 60 + a.minute - (b.hour * 60 + b.minute));
}

export default function AlarmPage() {
  const { alarms, missed, add, update, remove, toggle, dismiss, snooze, addMissed, clearMissed } =
    useAlarms();

  const [sheet, setSheet] = useState<'none' | 'new' | string>('none');
  const [notifyPerm, setNotifyPerm] = useState(notificationPermission());

  const needsTick = alarms.some((a) => a.enabled);
  const now = useTicker(1000, needsTick);

  // この回はもう鳴らした、という記録。classifyDue が 'none' に戻ったら消す
  // （鳴りっぱなし・多重再生を防ぐため）。
  const soundedRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    for (const a of alarms) {
      const cls = classifyDue(a, now);

      if (cls === 'none') {
        soundedRef.current.delete(a.id);
        continue;
      }

      if (cls === 'missed') {
        addMissed({ id: a.id, label: a.label }, a.snoozeUntil ?? occurrenceAt(a, now));
        // dismiss で lastFiredAt が進み、次の tick では classifyDue が 'none' になる。
        dismiss(a.id, now);
        continue;
      }

      // cls === 'ring'
      if (soundedRef.current.has(a.id)) continue;
      soundedRef.current.add(a.id);
      playAlarmSound();
      vibrate([300, 150, 300, 150, 300]);
      notifyAlarm(a);
    }
    // dismiss/addMissed はストア初期化時に一度だけ作られる安定した関数なので、
    // 依存配列には含めない(alarms/now の変化だけを見ればよい)。
  }, [alarms, now]);

  // 同時刻に複数鳴っていても、一度に見せるのは1つ。停止すると次が出てくる。
  const ringingAlarm = useMemo(
    () => sortByTime(alarms.filter((a) => classifyDue(a, now) === 'ring'))[0],
    [alarms, now],
  );

  const sorted = useMemo(() => sortByTime(alarms), [alarms]);
  const editing = sheet !== 'none' && sheet !== 'new' ? alarms.find((a) => a.id === sheet) : undefined;

  const hydrated = useHydrated(useAlarms);
  if (!hydrated) return <HydrationPending />;

  const handleSave = (input: AlarmInput) => {
    unlockAudio();
    if (editing) update(editing.id, input);
    else add(input);
    setSheet('none');
  };

  const handleAllowNotify = async () => {
    await requestNotifyPermission();
    setNotifyPerm(notificationPermission());
  };

  return (
    <div className={styles.page}>
      <p className={styles.notice} role="status">
        アプリを開いている間だけ鳴ります
      </p>

      {notifyPerm === 'default' ? (
        <div className={styles.notifyRow}>
          <span className={styles.notifyText}>通知も出せます</span>
          <Button onClick={handleAllowNotify}>通知を許可</Button>
        </div>
      ) : null}

      {missed.length > 0 ? (
        <div className={styles.missed} data-testid="alarm-missed">
          <p className={styles.missedTitle}>見逃したアラームがあります</p>
          <ul className={styles.missedList}>
            {missed.map((m) => (
              <li key={m.id}>
                {new Date(m.occurredAt).toLocaleTimeString('ja-JP', {
                  hour: '2-digit',
                  minute: '2-digit',
                })}{' '}
                {m.label}
              </li>
            ))}
          </ul>
          <Button onClick={clearMissed}>確認した</Button>
        </div>
      ) : null}

      {sorted.length === 0 ? (
        <EmptyState icon="⏰" title="アラームはまだありません" hint="下から追加してください。" />
      ) : (
        <ul className={styles.list} data-testid="alarm-list">
          {sorted.map((a) => (
            <li key={a.id} className={styles.card} data-testid="alarm-card">
              <button
                type="button"
                className={styles.info}
                onClick={() => setSheet(a.id)}
                aria-label={`${formatTime(a.hour, a.minute)} ${a.label} を編集`}
              >
                <span className={styles.time}>{formatTime(a.hour, a.minute)}</span>
                <span className={styles.meta}>
                  {a.label} ・ {formatRepeat(a.repeatDays)}
                </span>
              </button>
              <button
                type="button"
                className={styles.toggle}
                role="switch"
                aria-checked={a.enabled}
                aria-label={`${a.label} を${a.enabled ? '無効' : '有効'}にする`}
                onClick={() => {
                  unlockAudio();
                  toggle(a.id);
                }}
              >
                <span className={styles.knob} />
              </button>
            </li>
          ))}
        </ul>
      )}

      <Button variant="primary" block onClick={() => setSheet('new')} data-testid="alarm-add">
        + 新しいアラーム
      </Button>

      {sheet !== 'none' ? (
        <AlarmSheet
          {...(editing ? { initial: editing } : {})}
          onSave={handleSave}
          {...(editing
            ? {
                onDelete: () => {
                  remove(editing.id);
                  setSheet('none');
                },
              }
            : {})}
          onClose={() => setSheet('none')}
        />
      ) : null}

      {ringingAlarm ? (
        <AlarmRinging
          alarm={ringingAlarm}
          onStop={() => {
            unlockAudio();
            dismiss(ringingAlarm.id, now);
          }}
          onSnooze={() => {
            unlockAudio();
            snooze(ringingAlarm.id, now);
          }}
        />
      ) : null}
    </div>
  );
}
