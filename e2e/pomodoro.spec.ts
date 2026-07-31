import { expect, test } from '@playwright/test';
import { expectMobileFriendly } from './helpers/mobile';

test.describe('ポモドーロ', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/t/pomodoro');
  });

  test('最初は作業フェーズ25分で、まだ動いていない', async ({ page }) => {
    await expect(page.getByRole('status')).toHaveText('作業');
    await expect(page.getByTestId('pomodoro-time')).toHaveText('25:00');
    await expect(page.getByRole('button', { name: '開始' })).toBeVisible();
    await expect(page.getByTestId('pomodoro-today')).toContainText('0');
    await expectMobileFriendly(page);
  });

  test('開始すると数字が減り、一時停止すると止まる', async ({ page }) => {
    await page.getByTestId('pomodoro-toggle').click();
    await expect(page.getByRole('button', { name: '一時停止' })).toBeVisible();

    const time = page.getByTestId('pomodoro-time');
    await expect(time).not.toHaveText('25:00', { timeout: 3000 });

    await page.getByTestId('pomodoro-toggle').click();
    const paused = await time.textContent();
    await page.waitForTimeout(1500);
    await expect(time).toHaveText(paused ?? '');
    await expect(page.getByRole('button', { name: '開始' })).toBeVisible();
    await expectMobileFriendly(page);
  });

  test('設定で作業時間を変えると残り時間に反映される', async ({ page }) => {
    await page.getByText('時間の設定').click();
    const focusInput = page.getByRole('spinbutton').first();
    await focusInput.fill('10');
    await focusInput.blur();

    await expect(page.getByTestId('pomodoro-time')).toHaveText('10:00');
  });

  test('リロードしても動作中のカウントは続いている', async ({ page }) => {
    await page.getByTestId('pomodoro-toggle').click();
    await page.waitForTimeout(1200);
    await page.reload();

    await expect(page.getByRole('button', { name: '一時停止' })).toBeVisible();
    await expect(page.getByTestId('pomodoro-time')).not.toHaveText('25:00');
  });
});
