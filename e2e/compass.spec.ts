import { expect, test } from '@playwright/test';
import { expectMobileFriendly } from './helpers/mobile';

test.describe('方位磁針', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/t/compass');
  });

  test('許可前は案内画面が出て、スマホで壊れていない', async ({ page }) => {
    await expect(page.getByTestId('compass-enable')).toBeVisible();
    await expect(page.getByText('モーションセンサーへのアクセス許可が必要です')).toBeVisible();
    await expectMobileFriendly(page);
  });
});
