import { expect, test } from '@playwright/test';
import { expectMobileFriendly } from './helpers/mobile';

test.describe('QRコード', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/t/qr');
  });

  test('未入力の案内が出て、スマホで壊れていない', async ({ page }) => {
    await expect(page.getByText('テキストを入力してください')).toBeVisible();
    await expectMobileFriendly(page);
  });

  test('テキストを入力するとQRコード画像が出る', async ({ page }) => {
    await page.getByTestId('qr-generate-input').fill('https://example.com');
    await expect(page.getByTestId('qr-generate-image')).toBeVisible();
    const src = await page.getByTestId('qr-generate-image').getAttribute('src');
    expect(src).toMatch(/^data:image\/png/);
    await expectMobileFriendly(page);
  });
});
