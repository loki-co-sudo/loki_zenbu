import { expect, test } from '@playwright/test';
import { expectMobileFriendly } from './helpers/mobile';

test.describe('サイコロ・抽選', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/t/dice');
  });

  test('サイコロ: 振ると1〜面数の出目が出る', async ({ page }) => {
    await page.getByTestId('dice-sides').selectOption('6');
    await page.getByTestId('dice-roll').click();

    const text = await page.getByTestId('dice-result').textContent();
    const value = Number(text);
    expect(value).toBeGreaterThanOrEqual(1);
    expect(value).toBeLessThanOrEqual(6);
    await expectMobileFriendly(page);
  });

  test('サイコロ: 個数を増やすと出目もその数だけ出る', async ({ page }) => {
    await page.getByRole('button', { name: '個数を増やす' }).click();
    await page.getByRole('button', { name: '個数を増やす' }).click();
    await expect(page.getByTestId('dice-count')).toHaveText('3');

    await page.getByTestId('dice-roll').click();
    const text = await page.getByTestId('dice-result').textContent();
    expect(text?.trim().split(' ')).toHaveLength(3);
  });

  test('コイン: 投げると表か裏が出る', async ({ page }) => {
    await page.getByRole('tab', { name: 'コイン' }).click();
    await page.getByTestId('coin-flip').click();

    const text = await page.getByTestId('coin-result').textContent();
    expect(['表', '裏']).toContain(text);
  });

  test('数の範囲: 指定した範囲に収まる', async ({ page }) => {
    await page.getByRole('tab', { name: '数の範囲' }).click();
    await page.getByTestId('range-min').fill('10');
    await page.getByTestId('range-max').fill('20');
    await page.getByTestId('range-pick').click();

    const text = await page.getByTestId('range-result').textContent();
    const value = Number(text);
    expect(value).toBeGreaterThanOrEqual(10);
    expect(value).toBeLessThanOrEqual(20);
  });

  test('くじ引き: 選択肢が0件でも引くボタンは落ちず、無効化されている', async ({ page }) => {
    await page.getByRole('tab', { name: 'くじ引き' }).click();
    await expect(page.getByText('選択肢がまだありません')).toBeVisible();
    await expect(page.getByTestId('lottery-draw')).toBeDisabled();
  });

  test('くじ引き: 選択肢を追加して引くと、そのどれかが出る。リロードしても選択肢は残る', async ({ page }) => {
    await page.getByRole('tab', { name: 'くじ引き' }).click();
    for (const name of ['太郎', '花子', '次郎']) {
      await page.getByTestId('lottery-input').fill(name);
      await page.getByTestId('lottery-add').click();
    }
    await expect(page.getByTestId('lottery-list').getByRole('listitem')).toHaveCount(3);

    await page.getByTestId('lottery-draw').click();
    const text = await page.getByTestId('lottery-result').textContent();
    expect(['太郎', '花子', '次郎']).toContain(text);

    await page.reload();
    await page.getByRole('tab', { name: 'くじ引き' }).click();
    await expect(page.getByTestId('lottery-list').getByRole('listitem')).toHaveCount(3);
  });
});
