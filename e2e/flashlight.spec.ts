import { expect, test } from '@playwright/test';
import { expectMobileFriendly } from './helpers/mobile';

test.describe('懐中電灯', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/t/flashlight');
  });

  test('画面全白モードが最初から出ていて、スマホで壊れていない', async ({ page }) => {
    await expect(page.getByTestId('flashlight-white')).toBeVisible();
    await expect(page.getByTestId('flashlight-brightness')).toBeVisible();
    await expectMobileFriendly(page);
  });

  test('明るさスライダーを動かすと表示に反映される', async ({ page }) => {
    const slider = page.getByTestId('flashlight-brightness');
    await slider.fill('50');
    await expect(page.getByText('明るさ 50%')).toBeVisible();
  });

  test('カメラのライトを試すボタンが出る(トーチ非対応/権限拒否ならその旨を案内)', async ({ page }) => {
    await expect(page.getByTestId('flashlight-try-torch')).toBeVisible();
  });
});
