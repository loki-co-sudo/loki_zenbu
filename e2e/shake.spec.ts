import { expect, test } from '@playwright/test';

test.describe('シェイクジェスチャー(T-711)', () => {
  test('スマホを振ると、ツールカードの色が一時的に入れ替わり、隠し要素が発見される', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByTestId('tool-grid').first()).toBeVisible();

    // このブラウザ(Chromium)には iOS 固有の DeviceMotionEvent.requestPermission が
    // 無いため、許可フローを経ずに devicemotion の待ち受けが最初から始まっている。
    await page.evaluate(() => {
      window.dispatchEvent(
        new DeviceMotionEvent('devicemotion', {
          accelerationIncludingGravity: { x: 30, y: 30, z: 30 },
        } as DeviceMotionEventInit),
      );
    });

    await expect(page.locator('[data-tool="stopwatch"][data-shake-shuffle="true"]')).toBeVisible();

    await page.getByRole('link', { name: '設定' }).click();
    await page.getByTestId('secrets-page-link').click();
    await expect(page.getByText('悪戯シャッフル', { exact: true })).toBeVisible();
  });

  test('閾値未満の揺れでは反応しない', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByTestId('tool-grid').first()).toBeVisible();

    await page.evaluate(() => {
      window.dispatchEvent(
        new DeviceMotionEvent('devicemotion', {
          accelerationIncludingGravity: { x: 0, y: 0, z: 9.8 },
        } as DeviceMotionEventInit),
      );
    });

    await expect(page.locator('[data-tool="stopwatch"][data-shake-shuffle="true"]')).toHaveCount(0);
  });
});
