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
});
