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

  test('フェンリルの咆哮: 24時間ぶんの連続計測で発見される(T-705)', async ({ page }) => {
    // 実時間では24時間待てないので、Playwrightの仮想クロックで一気に進める。
    await page.clock.install();
    await page.goto('/t/stopwatch');
    await page.getByTestId('stopwatch-toggle').click();

    await page.clock.fastForward(24 * 60 * 60 * 1000 + 1000);

    await page.getByRole('link', { name: '設定' }).click();
    await page.getByTestId('secrets-page-link').click();
    await expect(page.getByText('フェンリルの咆哮', { exact: true })).toBeVisible();
  });
});
