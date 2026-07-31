import type { Alarm } from './alarmStore';

/**
 * 通知許可があれば Notification も出す（無くても音とバイブだけで成立させる）。
 * iOS の PWA など非対応環境では `Notification` 自体が無いので、必ず存在確認する。
 */

function canNotify(): boolean {
  return typeof Notification !== 'undefined';
}

export function notificationPermission(): NotificationPermission | 'unsupported' {
  return canNotify() ? Notification.permission : 'unsupported';
}

/** ユーザー操作(ボタンの onClick)の中から呼ぶこと。 */
export async function requestNotifyPermission(): Promise<void> {
  if (!canNotify() || Notification.permission !== 'default') return;
  try {
    await Notification.requestPermission();
  } catch {
    // 非対応環境でも音だけで成立させる。
  }
}

export function notifyAlarm(alarm: Pick<Alarm, 'id' | 'label'>): void {
  if (!canNotify() || Notification.permission !== 'granted') return;
  try {
    new Notification(alarm.label, {
      body: '設定した時刻になりました',
      tag: `alarm-${alarm.id}`,
    });
  } catch {
    // Service Worker の制約などで失敗しても音とバイブは残る。
  }
}
