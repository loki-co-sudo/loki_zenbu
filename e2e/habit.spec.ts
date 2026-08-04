import { expect, test } from '@playwright/test';
import { expectMobileFriendly } from './helpers/mobile';

test.describe('習慣トラッカー', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/t/habit');
  });

  test('最初は空で、案内が出ている', async ({ page }) => {
    await expect(page.getByText('習慣はまだありません')).toBeVisible();
    await expectMobileFriendly(page);
  });

  test('追加するとカードが出て、今月のカレンダー(月の日数ぶんのマス)が表示される', async ({ page }) => {
    await page.getByTestId('habit-name-input').fill('筋トレ');
    await page.getByTestId('habit-add').click();

    await expect(page.getByTestId('habit-card')).toHaveCount(1);
    await expect(page.getByTestId('habit-card').getByText('筋トレ')).toBeVisible();

    const daysInMonth = await page.evaluate(() => {
      const d = new Date();
      return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    });
    await expect(page.getByTestId('habit-day-cell')).toHaveCount(daysInMonth);
    await expect(page.locator('[data-testid="habit-day-cell"][data-today]')).toHaveCount(1);
    await expect(page.getByTestId('habit-streak')).toHaveText('🔥 0日連続');
    await expectMobileFriendly(page);
  });

  test('今日チェックすると連続日数が1になり、今日のマスがチェック済みになる', async ({ page }) => {
    await page.getByTestId('habit-name-input').fill('読書');
    await page.getByTestId('habit-add').click();

    await page.getByTestId('habit-check-today').click();

    await expect(page.getByTestId('habit-streak')).toHaveText('🔥 1日連続');
    await expect(page.getByTestId('habit-check-today')).toHaveText('✓ 今日チェック済み');

    const todayCell = page.locator('[data-testid="habit-day-cell"][data-today]');
    await expect(todayCell).toHaveAttribute('data-checked', 'true');

    // もう一度押すと取り消せる
    await page.getByTestId('habit-check-today').click();
    await expect(page.getByTestId('habit-streak')).toHaveText('🔥 0日連続');
  });

  test('色を選んで追加でき、リロードしても習慣とチェックが残る', async ({ page }) => {
    await page.getByTestId('habit-name-input').fill('瞑想');
    await page.getByTestId('habit-color-swatch').nth(2).click();
    await page.getByTestId('habit-add').click();
    await page.getByTestId('habit-check-today').click();

    await page.reload();

    await expect(page.getByTestId('habit-card').getByText('瞑想')).toBeVisible();
    await expect(page.getByTestId('habit-streak')).toHaveText('🔥 1日連続');
  });

  test('削除できる', async ({ page }) => {
    await page.getByTestId('habit-name-input').fill('消す習慣');
    await page.getByTestId('habit-add').click();
    await page.getByTestId('habit-remove').click();

    await expect(page.getByText('習慣はまだありません')).toBeVisible();
  });

  test('削除直後は元に戻すボタンが出て、押すとチェックも含めて復活する', async ({ page }) => {
    await page.getByTestId('habit-name-input').fill('消す習慣');
    await page.getByTestId('habit-add').click();
    await page.getByTestId('habit-check-today').click();

    await page.getByTestId('habit-remove').click();

    await expect(page.getByText('習慣はまだありません')).toBeVisible();
    await expect(page.getByTestId('habit-undo-bar')).toBeVisible();
    await expect(page.getByTestId('habit-undo-bar')).toContainText('消す習慣');

    await page.getByTestId('habit-undo').click();

    await expect(page.getByTestId('habit-card').getByText('消す習慣')).toBeVisible();
    await expect(page.getByTestId('habit-streak')).toHaveText('🔥 1日連続');
    await expectMobileFriendly(page);
  });

  test('元に戻すボタンは画面遷移すると消える', async ({ page }) => {
    await page.getByTestId('habit-name-input').fill('消す習慣');
    await page.getByTestId('habit-add').click();
    await page.getByTestId('habit-remove').click();
    await expect(page.getByTestId('habit-undo-bar')).toBeVisible();

    await page.getByRole('link', { name: 'ホーム' }).click();
    await page.goto('/t/habit');

    await expect(page.getByTestId('habit-undo-bar')).toHaveCount(0);
  });
});
