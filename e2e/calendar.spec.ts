import { expect, test } from '@playwright/test';
import { expectMobileFriendly } from './helpers/mobile';

test.describe('カレンダー', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/t/calendar');
  });

  test('今月が表示され、今日が強調されている', async ({ page }) => {
    const now = await page.evaluate(() => {
      const d = new Date();
      return { year: d.getFullYear(), month: d.getMonth() + 1 };
    });

    await expect(page.getByTestId('calendar-month-title')).toHaveText(`${now.year}年${now.month}月`);
    await expect(page.locator('[data-testid="calendar-day"][data-today]')).toHaveCount(1);
    await expectMobileFriendly(page);
  });

  test('次の月/前の月へ移動できる', async ({ page }) => {
    const title = page.getByTestId('calendar-month-title');
    const before = await title.textContent();

    await page.getByRole('button', { name: '次の月' }).click();
    await expect(title).not.toHaveText(before ?? '');

    await page.getByRole('button', { name: '前の月' }).click();
    await expect(title).toHaveText(before ?? '');
  });

  test('年をまたいで移動できる(12月→1月)', async ({ page }) => {
    for (let i = 0; i < 12; i++) {
      await page.getByRole('button', { name: '次の月' }).click();
    }
    // 12回進めると同じ月・年が1つ進んだだけになる
    const now = await page.evaluate(() => {
      const d = new Date();
      return { year: d.getFullYear() + 1, month: d.getMonth() + 1 };
    });
    await expect(page.getByTestId('calendar-month-title')).toHaveText(`${now.year}年${now.month}月`);
  });

  test('「今日」で現在の月に戻る', async ({ page }) => {
    const title = page.getByTestId('calendar-month-title');
    const original = await title.textContent();

    await page.getByRole('button', { name: '次の月' }).click();
    await page.getByRole('button', { name: '次の月' }).click();
    await expect(title).not.toHaveText(original ?? '');

    await page.getByRole('button', { name: '今日' }).click();
    await expect(title).toHaveText(original ?? '');
  });

  test('日付をタップして予定を追加すると、ドットが出て一覧にも表示される', async ({ page }) => {
    const today = page.locator('[data-testid="calendar-day"][data-today]');
    await today.click();

    await expect(page.getByText('予定はまだありません')).toBeVisible();

    await page.getByTestId('calendar-event-add').click();
    // タイトル欄はスクリーンリーダー用のラベルが付いている(T-604)。
    await page.getByLabel('タイトル').fill('歯医者');
    await page.getByTestId('calendar-event-save').click();

    await expect(page.getByTestId('calendar-event-row').getByText('歯医者')).toBeVisible();
    await page.getByRole('button', { name: '閉じる' }).click();

    await expect(today.getByTestId('calendar-dot')).toBeVisible();
    await expectMobileFriendly(page);
  });

  test('時刻指定の予定を追加できる', async ({ page }) => {
    const today = page.locator('[data-testid="calendar-day"][data-today]');
    await today.click();
    await page.getByTestId('calendar-event-add').click();

    await page.getByTestId('calendar-event-title').fill('会議');
    await page.getByRole('button', { name: '終日' }).click(); // 終日を解除
    await page.getByTestId('calendar-event-start').fill('10:00');
    await page.getByTestId('calendar-event-end').fill('11:00');
    await page.getByTestId('calendar-event-save').click();

    await expect(page.getByTestId('calendar-event-row').getByText('10:00')).toBeVisible();
  });

  test('編集して削除すると、ドットも消える', async ({ page }) => {
    const today = page.locator('[data-testid="calendar-day"][data-today]');
    await today.click();
    await page.getByTestId('calendar-event-add').click();
    await page.getByTestId('calendar-event-title').fill('消す予定');
    await page.getByTestId('calendar-event-save').click();

    await page.getByTestId('calendar-event-row').click();
    await page.getByRole('button', { name: '削除' }).click();

    await expect(page.getByText('予定はまだありません')).toBeVisible();
    await page.getByRole('button', { name: '閉じる' }).click();
    await expect(today.getByTestId('calendar-dot')).toHaveCount(0);
  });

  test('リロードしても予定が残る', async ({ page }) => {
    const today = page.locator('[data-testid="calendar-day"][data-today]');
    await today.click();
    await page.getByTestId('calendar-event-add').click();
    await page.getByTestId('calendar-event-title').fill('永続化テスト');
    await page.getByTestId('calendar-event-save').click();
    await page.getByRole('button', { name: '閉じる' }).click();

    await page.reload();

    await expect(page.locator('[data-testid="calendar-day"][data-today] [data-testid="calendar-dot"]')).toBeVisible();
  });

  test('満月の夜: 今日が満月なら🌕マークが浮かび、発見される(T-710)', async ({ page }) => {
    // 新月基準日(2000-01-06 18:14 UTC)から正午基準で丸めると、この近似式で
    // 満月(月齢15)とみなされる日。
    await page.clock.install({ time: new Date(2000, 0, 22, 12, 0) });
    await page.goto('/t/calendar');

    await expect(page.locator('[data-testid="calendar-day"][data-today] [data-testid="calendar-moon"]')).toBeVisible();

    await page.getByRole('link', { name: '設定' }).click();
    await expect(page.getByText('満月の夜', { exact: true })).toBeVisible();
  });

  test('満月の夜以外は🌕マークが出ない', async ({ page }) => {
    // 新月そのものの日。
    await page.clock.install({ time: new Date(2000, 0, 6, 12, 0) });
    await page.goto('/t/calendar');

    await expect(page.locator('[data-testid="calendar-day"][data-today] [data-testid="calendar-moon"]')).toHaveCount(0);
  });
});
