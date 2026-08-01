import { expect, test } from '@playwright/test';
import { expectMobileFriendly } from './helpers/mobile';

test.describe('設定', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/settings');
  });

  test('外観・データ・隠し要素の各セクションが出て、スマホで壊れていない', async ({ page }) => {
    await expect(page.getByRole('heading', { name: '設定' })).toBeVisible();
    await expect(page.getByRole('radiogroup', { name: '外観' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'バックアップを書き出す' })).toBeVisible();
    await expectMobileFriendly(page);
  });

  test('見つけた隠し要素: まだ何も登録されていない(T-700時点)', async ({ page }) => {
    await expect(page.getByTestId('secrets-empty')).toHaveText('まだありません。');
  });
});
