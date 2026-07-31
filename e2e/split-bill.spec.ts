import { expect, test } from '@playwright/test';
import { expectMobileFriendly } from './helpers/mobile';

test.describe('割り勘', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/t/split-bill');
  });

  test('金額入力前は案内が出て、結果は出ない', async ({ page }) => {
    await expect(page.getByText('合計金額を入力してください。')).toBeVisible();
    await expect(page.getByTestId('split-bill-result')).toHaveCount(0);
  });

  test('切上げ: 3人で割ると1人あたり・幹事の額の合計が一致する', async ({ page }) => {
    await page.getByTestId('split-bill-total').fill('10000');
    await page.getByRole('button', { name: '人数を増やす' }).click(); // 2人→3人

    await expect(page.getByTestId('split-bill-people')).toHaveText('3人');
    await expect(page.getByTestId('split-bill-per-person')).toHaveText('¥3,400');
    await expect(page.getByTestId('split-bill-host')).toHaveText('¥3,200');
    await expectMobileFriendly(page);
  });

  test('切捨てにすると幹事の負担が増える', async ({ page }) => {
    await page.getByTestId('split-bill-total').fill('10000');
    await page.getByRole('button', { name: '人数を増やす' }).click();
    await page.getByRole('tab', { name: '切捨て' }).click();

    await expect(page.getByTestId('split-bill-per-person')).toHaveText('¥3,300');
    await expect(page.getByTestId('split-bill-host')).toHaveText('¥3,400');
  });

  test('幹事が負担: 100円単位に丸めず端数だけ幹事が持つ', async ({ page }) => {
    await page.getByTestId('split-bill-total').fill('10000');
    await page.getByRole('button', { name: '人数を増やす' }).click();
    await page.getByRole('tab', { name: '幹事が負担' }).click();

    await expect(page.getByTestId('split-bill-per-person')).toHaveText('¥3,333');
    await expect(page.getByTestId('split-bill-host')).toHaveText('¥3,334');
  });

  test('人数1人(幹事のみ)は1人あたりの表示が無く、幹事がすべて払う', async ({ page }) => {
    await page.getByTestId('split-bill-total').fill('5000');
    await page.getByRole('button', { name: '人数を減らす' }).click(); // 2人→1人

    await expect(page.getByTestId('split-bill-people')).toHaveText('1人');
    await expect(page.getByTestId('split-bill-per-person')).toHaveCount(0);
    await expect(page.getByTestId('split-bill-host')).toHaveText('¥5,000');
  });
});
