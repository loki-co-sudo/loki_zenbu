import { expect, test } from '@playwright/test';
import { expectMobileFriendly } from './helpers/mobile';

test.describe('日数計算', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/t/date-calc');
  });

  test('2日付の間: うるう年の2/29をまたぐ日数', async ({ page }) => {
    await page.getByTestId('date-calc-from').fill('2024-02-28');
    await page.getByTestId('date-calc-to').fill('2024-03-01');

    await expect(page.getByTestId('date-calc-between-result')).toHaveText('2日後');
    await expectMobileFriendly(page);
  });

  test('○日後/前: 1/31 に1ヶ月足すと2/28になる(うるう年でなければ)', async ({ page }) => {
    await page.getByRole('tab', { name: '○日後/前' }).click();
    await page.getByTestId('date-calc-base').fill('2026-01-31');
    await page.getByTestId('date-calc-amount').fill('1');
    await page.getByTestId('date-calc-unit').selectOption('month');

    await expect(page.getByTestId('date-calc-shift-result')).toHaveText('2026年2月28日(土)');
  });

  test('○日後/前: 「前」を選ぶと過去の日付になる', async ({ page }) => {
    await page.getByRole('tab', { name: '○日後/前' }).click();
    await page.getByTestId('date-calc-base').fill('2026-03-01');
    await page.getByTestId('date-calc-amount').fill('1');
    await page.getByRole('tab', { name: '前', exact: true }).click();

    await expect(page.getByTestId('date-calc-shift-result')).toHaveText('2026年2月28日(土)');
  });

  test('年齢: 誕生日当日にちょうど1つ増える', async ({ page }) => {
    const today = await page.evaluate(() => {
      const d = new Date();
      const pad = (n: number) => String(n).padStart(2, '0');
      return { key: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, year: d.getFullYear() };
    });

    await page.getByRole('tab', { name: '年齢' }).click();
    const birthKey = today.key.replace(String(today.year), String(today.year - 30));
    await page.getByTestId('date-calc-birth').fill(birthKey);

    await expect(page.getByTestId('date-calc-age-result')).toHaveText('30歳');
  });
});
