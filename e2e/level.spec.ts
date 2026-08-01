import { expect, test } from '@playwright/test';
import { expectMobileFriendly } from './helpers/mobile';

test.describe('水平器', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/t/level');
  });

  test('許可前は案内画面が出て、スマホで壊れていない', async ({ page }) => {
    await expect(page.getByTestId('level-enable')).toBeVisible();
    await expect(page.getByText('モーションセンサーへのアクセス許可が必要です')).toBeVisible();
    await expectMobileFriendly(page);
  });
});
