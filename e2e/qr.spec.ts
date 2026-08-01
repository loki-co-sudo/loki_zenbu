import { expect, test } from '@playwright/test';
import { expectMobileFriendly } from './helpers/mobile';

test.describe('QRコード', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/t/qr');
  });

  test('生成タブが既定で開き、未入力の案内が出る。スマホで壊れていない', async ({ page }) => {
    await expect(page.getByTestId('qr-tab-generate')).toHaveAttribute('aria-selected', 'true');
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

  test('読み取りタブは(BarcodeDetector非対応のこの環境では)非対応の案内が出る', async ({ page }) => {
    await page.getByTestId('qr-tab-scan').click();
    await expect(page.getByTestId('qr-scan-unsupported')).toBeVisible();
    await expectMobileFriendly(page);
  });
});
