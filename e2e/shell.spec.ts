import { expect, test } from '@playwright/test';
import { expectMobileFriendly } from './helpers/mobile';

test.describe('アプリの土台', () => {
  test('ホームが開き、ツールが並び、スマホで崩れていない', async ({ page }) => {
    await page.goto('/');

    await expect(page.getByRole('heading', { name: 'ぜんぶ' })).toBeVisible();
    await expect(page.getByTestId('tool-grid').first()).toBeVisible();
    await expect(page.locator('[data-tool="stopwatch"]')).toBeVisible();

    await expectMobileFriendly(page);
  });

  test('タブバーで3つの画面を行き来できる', async ({ page }) => {
    await page.goto('/');

    await page.getByRole('link', { name: 'お気に入り' }).click();
    await expect(page.getByRole('heading', { name: 'お気に入り' })).toBeVisible();
    await expectMobileFriendly(page);

    await page.getByRole('link', { name: '設定' }).click();
    await expect(page.getByRole('heading', { name: '設定' })).toBeVisible();
    await expectMobileFriendly(page);

    await page.getByRole('link', { name: 'ホーム' }).click();
    await expect(page.getByRole('heading', { name: 'ぜんぶ' })).toBeVisible();
  });

  test('検索でツールを絞り込める', async ({ page }) => {
    await page.goto('/');

    await page.getByLabel('ツールを探す').fill('でんたく');
    await expect(page.locator('[data-tool="calculator"]')).toBeVisible();
    await expect(page.locator('[data-tool="stopwatch"]')).toHaveCount(0);
  });

  test('ツールを開いて戻れる', async ({ page }) => {
    await page.goto('/');
    await page.locator('[data-tool="stopwatch"]').click();
    await expect(page).toHaveURL(/\/t\/stopwatch$/);

    await page.getByLabel('戻る').click();
    await expect(page.getByRole('heading', { name: 'ぜんぶ' })).toBeVisible();
  });

  test('お気に入りに追加すると お気に入りタブに出る', async ({ page }) => {
    await page.goto('/t/stopwatch');
    await page.getByLabel('お気に入りに追加').click();

    await page.getByRole('link', { name: 'お気に入り' }).click();
    await expect(page.locator('[data-tool="stopwatch"]')).toBeVisible();
  });

  test('存在しないツールでも落ちない', async ({ page }) => {
    await page.goto('/t/nonexistent-tool');
    await expect(page.getByText('このツールはまだありません')).toBeVisible();
  });
});
