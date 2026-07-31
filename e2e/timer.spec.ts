import { expect, test } from '@playwright/test';
import { expectMobileFriendly } from './helpers/mobile';

test.describe('タイマー', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/t/timer');
  });

  test('最初は空で、案内が出ている', async ({ page }) => {
    await expect(page.getByText('動いているタイマーはありません')).toBeVisible();
    await expectMobileFriendly(page);
  });

  test('プリセットから開始するとカウントが進む', async ({ page }) => {
    await page.getByTestId('preset-60000').click();

    const remaining = page.getByTestId('timer-remaining');
    await expect(remaining).toBeVisible();
    await expect(remaining).toHaveText('01:00');

    // 1秒待って減っていること（interval の回数ではなく実時間で数えている証拠）
    await expect(remaining).not.toHaveText('01:00', { timeout: 3000 });
    await expectMobileFriendly(page);
  });

  test('ホイールで秒を選んで開始できる', async ({ page }) => {
    // 既定の 5分 を 0分5秒 にする
    await page.getByRole('listbox', { name: '分' }).getByRole('option', { name: '0', exact: true }).click();
    await page.getByRole('listbox', { name: '秒' }).getByRole('option', { name: '5', exact: true }).click();
    await page.getByTestId('start-timer').click();

    await expect(page.getByTestId('timer-remaining')).toHaveText('00:05');
    await expect(page.getByText('5秒')).toBeVisible();
  });

  test('複数のタイマーを同時に動かせる', async ({ page }) => {
    await page.getByTestId('preset-60000').click();
    await page.getByTestId('preset-300000').click();

    await expect(page.getByTestId('timer-card')).toHaveCount(2);
    // 残りが短い順に並ぶ
    await expect(page.getByTestId('timer-remaining').first()).toHaveText(/^00:/);
    await expectMobileFriendly(page);
  });

  test('一時停止すると止まり、再開すると進む', async ({ page }) => {
    await page.getByTestId('preset-60000').click();
    await page.getByRole('button', { name: '一時停止' }).click();

    const remaining = page.getByTestId('timer-remaining');
    const paused = await remaining.textContent();
    await page.waitForTimeout(1500);
    await expect(remaining).toHaveText(paused ?? '');

    await page.getByRole('button', { name: '再開' }).click();
    await expect(remaining).not.toHaveText(paused ?? '', { timeout: 3000 });
  });

  test('リロードしてもカウントが続いている', async ({ page }) => {
    await page.getByTestId('preset-300000').click();
    await page.waitForTimeout(1200);
    await page.reload();

    const remaining = page.getByTestId('timer-remaining');
    await expect(remaining).toBeVisible();
    // 止まっていたのではなく、実時間ぶん減っていること
    await expect(remaining).not.toHaveText('05:00');
    await expect(page.getByRole('button', { name: '一時停止' })).toBeVisible();
  });

  test('時間が来たら終了表示になり、もう一度で走り直せる', async ({ page }) => {
    await page.getByRole('listbox', { name: '分' }).getByRole('option', { name: '0', exact: true }).click();
    await page.getByRole('listbox', { name: '秒' }).getByRole('option', { name: '2', exact: true }).click();
    await page.getByTestId('start-timer').click();

    await expect(page.getByText('終了！')).toBeVisible({ timeout: 6000 });
    await expect(page.getByTestId('timer-remaining')).toHaveText('00:00');

    await page.getByRole('button', { name: 'もう一度' }).click();
    await expect(page.getByText('終了！')).toHaveCount(0);
    await expect(page.getByTestId('timer-remaining')).toHaveText('00:02');
  });

  test('削除できる', async ({ page }) => {
    await page.getByTestId('preset-60000').click();
    await page.getByRole('button', { name: '1分 を削除' }).click();

    await expect(page.getByTestId('timer-card')).toHaveCount(0);
    await expect(page.getByText('動いているタイマーはありません')).toBeVisible();
  });
});
