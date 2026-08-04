import { expect, test } from '@playwright/test';
import { expectMobileFriendly } from './helpers/mobile';

test.describe('サイコロ・抽選', () => {
  test.beforeEach(async ({ page }) => {
    // サイコロ・コイン・数の範囲・くじ引きの演出(最大1秒)はテストを不安定にするので飛ばす。
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/t/dice');
  });

  test('サイコロ: 振ると1〜面数の出目が出る(6面はダイスの実物描画で表示)', async ({ page }) => {
    await page.getByTestId('dice-sides').selectOption('6');
    await page.getByTestId('dice-roll').click();

    // 6面はチンチロと同じ3D立方体で描画するため、可視テキストの代わりに
    // 読み上げ用の aria-label(「出目 N」)で出目を検証する。
    const label = await page.getByTestId('dice-result').getAttribute('aria-label');
    const value = Number(label?.replace('出目 ', ''));
    expect(value).toBeGreaterThanOrEqual(1);
    expect(value).toBeLessThanOrEqual(6);
    await expectMobileFriendly(page);
  });

  test('サイコロ: 個数を増やすと出目もその数だけ出る', async ({ page }) => {
    await page.getByRole('button', { name: '個数を増やす' }).click();
    await page.getByRole('button', { name: '個数を増やす' }).click();
    await expect(page.getByTestId('dice-count')).toHaveText('3');

    await page.getByTestId('dice-roll').click();
    const label = await page.getByTestId('dice-result').getAttribute('aria-label');
    expect(label?.replace('出目 ', '').trim().split(' ')).toHaveLength(3);
  });

  test('サイコロ: 6面以外は数値そのままの表示になる', async ({ page }) => {
    await page.getByTestId('dice-sides').selectOption('20');
    await page.getByTestId('dice-roll').click();

    const text = await page.getByTestId('dice-result').textContent();
    const value = Number(text);
    expect(value).toBeGreaterThanOrEqual(1);
    expect(value).toBeLessThanOrEqual(20);
  });

  test('コイン: 投げると表か裏が出る', async ({ page }) => {
    await page.getByRole('tab', { name: 'コイン' }).click();
    await page.getByTestId('coin-flip').click();

    // 表裏どちらの面も回転で入れ替わるだけで常にDOM上に存在するため、
    // textContent ではなく結果を明示する data-result 属性で検証する。
    const result = await page.getByTestId('coin-result').getAttribute('data-result');
    expect(['heads', 'tails']).toContain(result);
    await expectMobileFriendly(page);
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

  test('スレイプニル: 1個振りで同じ目が8回連続出ると発見される(T-707)', async ({ page }) => {
    // Math.random を固定し、毎回同じ出目(1)が出るようにする。
    await page.evaluate(() => {
      Math.random = () => 0;
    });

    for (let i = 0; i < 8; i++) {
      await page.getByTestId('dice-roll').click();
    }

    await page.getByRole('link', { name: '設定' }).click();
    await page.getByTestId('secrets-page-link').click();
    await expect(page.getByText('スレイプニル', { exact: true })).toBeVisible();
  });
});
