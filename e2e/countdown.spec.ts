import { expect, test } from '@playwright/test';
import { expectMobileFriendly } from './helpers/mobile';

test.describe('記念日カウントダウン', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/t/countdown');
  });

  test('最初は空で、案内が出ている', async ({ page }) => {
    await expect(page.getByText('記念日はまだありません')).toBeVisible();
    await expectMobileFriendly(page);
  });

  test('追加すると一覧に残り日数が表示される', async ({ page }) => {
    await page.getByTestId('countdown-add').click();
    await page.getByTestId('countdown-title-input').fill('誕生日');
    // 日付欄はスクリーンリーダー用のラベルが付いている(T-604)。
    await page.getByLabel('日付').fill('2099-12-31');
    await page.getByTestId('countdown-save').click();

    const card = page.getByTestId('countdown-card');
    await expect(card).toHaveCount(1);
    await expect(card.getByText('誕生日')).toBeVisible();
    await expect(page.getByTestId('countdown-remaining')).toContainText('あと');
    await expectMobileFriendly(page);
  });

  test('日付を入れないと保存できない', async ({ page }) => {
    await page.getByTestId('countdown-add').click();
    await page.getByTestId('countdown-title-input').fill('未入力テスト');
    await expect(page.getByTestId('countdown-save')).toBeDisabled();
  });

  test('毎年くり返すを選ぶと一覧に(毎年)と出る', async ({ page }) => {
    await page.getByTestId('countdown-add').click();
    await page.getByTestId('countdown-title-input').fill('記念日A');
    await page.getByTestId('countdown-date-input').fill('2020-01-01');
    await page.getByRole('button', { name: '毎年くり返す' }).click();
    await page.getByTestId('countdown-save').click();

    await expect(page.getByTestId('countdown-card').getByText('(毎年)')).toBeVisible();
  });

  test('編集して削除できる', async ({ page }) => {
    await page.getByTestId('countdown-add').click();
    await page.getByTestId('countdown-title-input').fill('消す予定');
    await page.getByTestId('countdown-date-input').fill('2099-06-01');
    await page.getByTestId('countdown-save').click();

    await page.getByTestId('countdown-card').click();
    await page.getByTestId('countdown-title-input').fill('編集後');
    await page.getByTestId('countdown-save').click();
    await expect(page.getByTestId('countdown-card').getByText('編集後')).toBeVisible();

    await page.getByTestId('countdown-card').click();
    await page.getByRole('button', { name: '削除' }).click();
    await expect(page.getByTestId('countdown-card')).toHaveCount(0);
  });

  test('リロードしても記念日が残る', async ({ page }) => {
    await page.getByTestId('countdown-add').click();
    await page.getByTestId('countdown-title-input').fill('永続化テスト');
    await page.getByTestId('countdown-date-input').fill('2099-01-01');
    await page.getByTestId('countdown-save').click();

    await page.reload();

    await expect(page.getByTestId('countdown-card').getByText('永続化テスト')).toBeVisible();
  });
});
