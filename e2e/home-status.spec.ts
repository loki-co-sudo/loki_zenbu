import { expect, test, type Page } from '@playwright/test';
import { expectMobileFriendly } from './helpers/mobile';

/** `persisted()` の保存形式(`zenbu:<featureId>` → `{state, version}`)へ直接書き込む。 */
async function seed(page: Page, featureId: string, state: unknown, version = 1): Promise<void> {
  await page.evaluate(
    ({ featureId, state, version }) => {
      return new Promise<void>((resolve, reject) => {
        const req = indexedDB.open('keyval-store');
        req.onupgradeneeded = () => req.result.createObjectStore('keyval');
        req.onsuccess = () => {
          const db = req.result;
          const tx = db.transaction('keyval', 'readwrite');
          tx.objectStore('keyval').put(JSON.stringify({ state, version }), `zenbu:${featureId}`);
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        };
        req.onerror = () => reject(req.error);
      });
    },
    { featureId, state, version },
  );
}

/** ローカル日付の `YYYY-MM-DD`(テスト実行日から`offsetDays`日後)。 */
function dateKeyOffset(offsetDays: number): string {
  const d = new Date(Date.now() + offsetDays * 86_400_000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

test.describe('ホームの「今の状況」カード(T-601)', () => {
  test('該当データが無ければカード自体が出ない', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByTestId('status-cards')).toHaveCount(0);
    await expectMobileFriendly(page);
  });

  test('各データがあれば対応するカードが表示される', async ({ page }) => {
    await page.goto('/');

    await seed(page, 'calendar', {
      settings: { weekStart: 0 },
      events: [{ id: 'e1', date: dateKeyOffset(1), allDay: true, title: '明日の予定' }],
    });
    await seed(page, 'todo', { items: [{ id: 't1', title: '牛乳を買う', done: false, order: 0 }] });
    await seed(page, 'timer', {
      timers: [{ id: 'tm1', label: 'パスタ', durationMs: 600_000, endAt: Date.now() + 600_000, remainingMs: 0 }],
    });
    await seed(page, 'alarm', {
      alarms: [{ id: 'a1', hour: 7, minute: 30, label: '出勤', repeatDays: [], enabled: true, lastFiredAt: null, snoozeUntil: null }],
      missed: [],
    });
    await seed(page, 'countdown', {
      items: [{ id: 'c1', title: '誕生日', date: dateKeyOffset(2), emoji: '🎉', repeatYearly: true }],
    });

    await page.reload();

    await expect(page.getByTestId('status-card-next-event')).toContainText('明日の予定');
    await expect(page.getByTestId('status-card-todo-pending')).toContainText('1件');
    await expect(page.getByTestId('status-card-active-timers')).toContainText('パスタ');
    await expect(page.getByTestId('status-card-next-alarm')).toContainText('07:30');
    await expect(page.getByTestId('status-card-next-anniversary')).toContainText('誕生日');

    await expectMobileFriendly(page);
  });

  test('設定でOFFにしたカードだけ非表示になる', async ({ page }) => {
    await page.goto('/');
    await seed(page, 'todo', { items: [{ id: 't1', title: '牛乳を買う', done: false, order: 0 }] });
    await seed(page, 'alarm', {
      alarms: [{ id: 'a1', hour: 7, minute: 30, label: '出勤', repeatDays: [], enabled: true, lastFiredAt: null, snoozeUntil: null }],
      missed: [],
    });

    await page.goto('/settings');
    await page.getByTestId('status-card-toggle-todo-pending').uncheck();

    await page.getByRole('link', { name: 'ホーム' }).click();
    await expect(page.getByTestId('status-card-next-alarm')).toBeVisible();
    await expect(page.getByTestId('status-card-todo-pending')).toHaveCount(0);
  });
});
