import { expect, test } from '@playwright/test';
import { expectMobileFriendly } from './helpers/mobile';

test.describe('ストップウォッチ', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/t/stopwatch');
  });

  test('開始すると数字が進み、停止すると止まる', async ({ page }) => {
    const display = page.getByTestId('stopwatch-display');
    await expect(display).toHaveText('00:00.00');

    await page.getByTestId('stopwatch-toggle').click();
    await expect(display).not.toHaveText('00:00.00');

    await page.getByTestId('stopwatch-toggle').click();
    const stopped = await display.textContent();
    await page.waitForTimeout(400);
    await expect(display).toHaveText(stopped ?? '');
  });

  test('ラップを取ると一覧に積まれる', async ({ page }) => {
    await page.getByTestId('stopwatch-toggle').click();
    await page.getByRole('button', { name: 'ラップ' }).click();
    await page.getByRole('button', { name: 'ラップ' }).click();

    await expect(page.getByTestId('lap-list').locator('li')).toHaveCount(2);
    await expectMobileFriendly(page);
  });

  test('リロードしても計測が続いている', async ({ page }) => {
    await page.getByTestId('stopwatch-toggle').click();
    await page.waitForTimeout(600);
    await page.reload();

    const display = page.getByTestId('stopwatch-display');
    await expect(display).not.toHaveText('00:00.00');
    await expect(page.getByRole('button', { name: '停止' })).toBeVisible();
  });

  test('リセットで 0 に戻る', async ({ page }) => {
    await page.getByTestId('stopwatch-toggle').click();
    await page.waitForTimeout(200);
    await page.getByTestId('stopwatch-toggle').click();
    await page.getByRole('button', { name: 'リセット' }).click();

    await expect(page.getByTestId('stopwatch-display')).toHaveText('00:00.00');
  });
});
