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

  test('真実を曲げる神: 真北を向いた瞬間に一言が出る(T-716)', async ({ page }) => {
    // このブラウザ(Chromium)には iOS 固有の webkitCompassHeading が無いため、
    // alpha から 360-alpha で方角を出す経路を通る。alpha=0 → 方角0度(真北)。
    await page.getByTestId('compass-enable').click();
    await page.evaluate(() => {
      window.dispatchEvent(
        new DeviceOrientationEvent('deviceorientationabsolute', {
          alpha: 0,
          beta: 0,
          gamma: 0,
        } as DeviceOrientationEventInit),
      );
    });

    await expect(page.getByTestId('compass-heading')).toContainText('北');
    await expect(page.getByTestId('compass-true-north-line')).toBeVisible();
    await expectMobileFriendly(page);

    await page.getByRole('link', { name: '設定' }).click();
    await page.getByTestId('secrets-page-link').click();
    await expect(page.getByText('真実を曲げる神', { exact: true })).toBeVisible();
  });

  test('真北以外を向いているときは一言が出ない', async ({ page }) => {
    await page.getByTestId('compass-enable').click();
    await page.evaluate(() => {
      // alpha=270 → 方角90度(東)
      window.dispatchEvent(
        new DeviceOrientationEvent('deviceorientationabsolute', {
          alpha: 270,
          beta: 0,
          gamma: 0,
        } as DeviceOrientationEventInit),
      );
    });

    await expect(page.getByTestId('compass-heading')).toContainText('東');
    await expect(page.getByTestId('compass-true-north-line')).toHaveCount(0);
  });
});
