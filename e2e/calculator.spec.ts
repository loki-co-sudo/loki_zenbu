import { expect, test } from '@playwright/test';
import { expectMobileFriendly } from './helpers/mobile';

test.describe('電卓', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/t/calculator');
  });

  test('演算子の優先順位を守って計算する(12+3×4=24、チェイン計算の60にはならない)', async ({ page }) => {
    await page.getByTestId('calculator-key-ac').click();
    await page.getByRole('button', { name: '1' }).click();
    await page.getByRole('button', { name: '2' }).click();
    await page.getByRole('button', { name: '+', exact: true }).click();
    await page.getByRole('button', { name: '3' }).click();
    await page.getByRole('button', { name: '×' }).click();
    await page.getByRole('button', { name: '4' }).click();
    await page.getByTestId('calculator-key-equals').click();

    await expect(page.getByTestId('calculator-display')).toHaveText('24');
    await expectMobileFriendly(page);
  });

  test('割り切れない結果でも画面がはみ出さない(10÷3)', async ({ page }) => {
    await page.getByRole('button', { name: '1' }).click();
    await page.getByRole('button', { name: '0' }).click();
    await page.getByRole('button', { name: '÷' }).click();
    await page.getByRole('button', { name: '3' }).click();
    await page.getByTestId('calculator-key-equals').click();

    await expect(page.getByTestId('calculator-display')).toHaveText('3.33333333333');
    await expectMobileFriendly(page);
  });

  test('=を連打しても結果は変わらず、履歴も増えない', async ({ page }) => {
    await page.getByRole('button', { name: '5' }).click();
    await page.getByRole('button', { name: '+', exact: true }).click();
    await page.getByRole('button', { name: '3' }).click();
    await page.getByTestId('calculator-key-equals').click();
    await page.getByTestId('calculator-key-equals').click();
    await page.getByTestId('calculator-key-equals').click();

    await expect(page.getByTestId('calculator-display')).toHaveText('8');

    await page.getByTestId('calculator-history-open').click();
    await expect(page.getByTestId('calculator-history-row')).toHaveCount(1);
  });

  test('ゼロ除算はエラー表示になり、次の入力で復帰する', async ({ page }) => {
    await page.getByRole('button', { name: '5' }).click();
    await page.getByRole('button', { name: '÷' }).click();
    await page.getByRole('button', { name: '0' }).click();
    await page.getByTestId('calculator-key-equals').click();

    await expect(page.getByTestId('calculator-display')).toHaveText('エラー');

    await page.getByRole('button', { name: '7' }).click();
    await expect(page.getByTestId('calculator-display')).toHaveText('7');
  });

  test('履歴をタップすると計算に再利用できる', async ({ page }) => {
    await page.getByRole('button', { name: '1' }).click();
    await page.getByRole('button', { name: '2' }).click();
    await page.getByTestId('calculator-key-equals').click();

    await page.getByRole('button', { name: '3' }).click();
    await page.getByTestId('calculator-key-equals').click();

    await page.getByTestId('calculator-history-open').click();
    await expect(page.getByTestId('calculator-history-row')).toHaveCount(2);
    await page.getByTestId('calculator-history-row').filter({ hasText: '12' }).click();

    await expect(page.getByTestId('calculator-display')).toHaveText('12');
  });

  test('暴言モード: ACを長押しすると毒舌な一言が数秒だけ表示される(T-708)', async ({ page }) => {
    await page.getByTestId('calculator-key-ac').click({ delay: 700 });

    await expect(page.getByTestId('calculator-display')).not.toHaveText('0');

    await page.getByRole('link', { name: '設定' }).click();
    await page.getByTestId('secrets-page-link').click();
    await expect(page.getByText('暴言モード', { exact: true })).toBeVisible();
  });

  test('境界を試す者: ゼロ除算をすると、メイン表示は「エラー」のまま一言だけ添えられる(T-713)', async ({ page }) => {
    await page.getByRole('button', { name: '5' }).click();
    await page.getByRole('button', { name: '÷' }).click();
    await page.getByRole('button', { name: '0' }).click();
    await page.getByTestId('calculator-key-equals').click();

    // 既存の「ゼロ除算はエラー表示になる」という挙動自体は変えない。
    await expect(page.getByTestId('calculator-display')).toHaveText('エラー');
    await expect(page.getByTestId('calculator-div-zero-taunt')).toBeVisible();
    await expectMobileFriendly(page);

    await page.getByRole('link', { name: '設定' }).click();
    await page.getByTestId('secrets-page-link').click();
    await expect(page.getByText('境界を試す者', { exact: true })).toBeVisible();
  });
});
