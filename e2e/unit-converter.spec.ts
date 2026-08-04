import { expect, test } from '@playwright/test';
import { expectMobileFriendly } from './helpers/mobile';

test.describe('単位変換', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/t/unit-converter');
  });

  test('長さ: cm→in の変換と身長換算が出る', async ({ page }) => {
    await page.getByTestId('unit-converter-from-unit').selectOption('cm');
    await page.getByTestId('unit-converter-to-unit').selectOption('in');
    await page.getByTestId('unit-converter-from-value').fill('170');

    await expect(page.getByTestId('unit-converter-to-value')).toHaveValue('66.92913386');
    await expect(page.getByTestId('unit-converter-composite')).toContainText(`5' 6.9"`);
    await expectMobileFriendly(page);
  });

  test('値を空にでき、バックスペースボタンでも1文字消せる(2026-08-04)', async ({ page }) => {
    const fromValue = page.getByTestId('unit-converter-from-value');
    await expect(fromValue).toHaveValue('1');

    // 空にしても他の仕様を壊さない(前は「空にできない」という報告があった)。
    await fromValue.fill('');
    await expect(fromValue).toHaveValue('');
    await expect(page.getByTestId('unit-converter-to-value')).toHaveValue('');

    await fromValue.fill('170');
    await page.getByTestId('unit-converter-from-backspace').click();
    await expect(fromValue).toHaveValue('17');

    await expectMobileFriendly(page);
  });

  test('入れ替えボタンで From/To の単位と値が入れ替わる', async ({ page }) => {
    await page.getByTestId('unit-converter-from-unit').selectOption('m');
    await page.getByTestId('unit-converter-to-unit').selectOption('km');
    await page.getByTestId('unit-converter-from-value').fill('2000');
    await expect(page.getByTestId('unit-converter-to-value')).toHaveValue('2');

    await page.getByTestId('unit-converter-swap').click();

    await expect(page.getByTestId('unit-converter-from-unit')).toHaveValue('km');
    await expect(page.getByTestId('unit-converter-to-unit')).toHaveValue('m');
    await expect(page.getByTestId('unit-converter-from-value')).toHaveValue('2');
    await expect(page.getByTestId('unit-converter-to-value')).toHaveValue('2000');
  });

  test('To側に値を入れても From側が逆算される', async ({ page }) => {
    await page.getByRole('tab', { name: '重さ' }).click();
    await page.getByTestId('unit-converter-from-unit').selectOption('kg');
    await page.getByTestId('unit-converter-to-unit').selectOption('lb');
    await page.getByTestId('unit-converter-to-value').fill('10');

    await expect(page.getByTestId('unit-converter-from-value')).toHaveValue('4.5359237');
  });

  test('温度は係数ではなく専用の計算式で変換する(-40℃=-40℉)', async ({ page }) => {
    await page.getByRole('tab', { name: '温度' }).click();
    await page.getByTestId('unit-converter-from-unit').selectOption('C');
    await page.getByTestId('unit-converter-to-unit').selectOption('F');
    await page.getByTestId('unit-converter-from-value').fill('-40');

    await expect(page.getByTestId('unit-converter-to-value')).toHaveValue('-40');
  });

  test('カテゴリを切り替えるとその単位一覧に変わる', async ({ page }) => {
    await page.getByRole('tab', { name: 'データ量' }).click();
    await expect(page.getByTestId('unit-converter-from-unit')).toHaveValue('MB');
    await expect(page.getByTestId('unit-converter-to-unit')).toHaveValue('GB');
  });

  test('リロードしても最後に使ったカテゴリと単位を覚えている', async ({ page }) => {
    await page.getByRole('tab', { name: '速度' }).click();
    await page.getByTestId('unit-converter-from-unit').selectOption('knot');

    await page.reload();

    await expect(page.getByRole('tab', { name: '速度' })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByTestId('unit-converter-from-unit')).toHaveValue('knot');
  });
});
