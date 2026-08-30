import { expect, test } from '@playwright/test';
import { expectMobileFriendly } from './helpers/mobile';

test.describe('サブスク管理', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/t/subscriptions');
  });

  test('最初は空で、案内が出ている', async ({ page }) => {
    await expect(page.getByText('登録中のサブスクはありません')).toBeVisible();
    await expectMobileFriendly(page);
  });

  test('追加すると一覧と月額合計に反映される', async ({ page }) => {
    await page.getByTestId('subscription-add').click();
    await page.getByTestId('subscription-name-input').fill('Netflix');
    await page.getByTestId('subscription-amount-input').fill('1490');
    await page.getByTestId('subscription-day-select').selectOption('10');
    await page.getByTestId('subscription-save').click();

    const card = page.getByTestId('subscription-card');
    await expect(card).toHaveCount(1);
    await expect(card.getByText('Netflix')).toBeVisible();
    await expect(page.getByTestId('subscriptions-totals')).toContainText('¥1,490');
    await expectMobileFriendly(page);
  });

  test('料金を入れないと保存できない', async ({ page }) => {
    await page.getByTestId('subscription-add').click();
    await page.getByTestId('subscription-name-input').fill('名前だけ');
    await expect(page.getByTestId('subscription-save')).toBeDisabled();
  });

  test('年額は月額換算で合計される', async ({ page }) => {
    await page.getByTestId('subscription-add').click();
    await page.getByTestId('subscription-name-input').fill('年払いサービス');
    await page.getByTestId('subscription-amount-input').fill('12000');
    await page.getByTestId('subscription-cycle-yearly').click();
    await page.getByTestId('subscription-save').click();

    // 12000 / 12 = 1000
    await expect(page.getByTestId('subscriptions-totals')).toContainText('¥1,000');
    await expect(page.getByTestId('subscription-monthly')).toContainText('¥1,000');
  });

  test('編集して削除できる', async ({ page }) => {
    await page.getByTestId('subscription-add').click();
    await page.getByTestId('subscription-name-input').fill('消す予定');
    await page.getByTestId('subscription-amount-input').fill('500');
    await page.getByTestId('subscription-save').click();

    await page.getByTestId('subscription-card').click();
    await page.getByTestId('subscription-name-input').fill('編集後');
    await page.getByTestId('subscription-save').click();
    await expect(page.getByTestId('subscription-card').getByText('編集後')).toBeVisible();

    await page.getByTestId('subscription-card').click();
    await page.getByRole('button', { name: '削除' }).click();
    await expect(page.getByTestId('subscription-card')).toHaveCount(0);
  });

  test('プリセットを選ぶと名前・絵文字・料金・解約URLが埋まる', async ({ page }) => {
    await page.getByTestId('subscription-add').click();
    await page.getByTestId('subscription-preset-toggle').click();
    await page.getByTestId('subscription-preset-search').fill('Netflix');
    await page.getByTestId('subscription-preset-netflix').click();

    await expect(page.getByTestId('subscription-name-input')).toHaveValue('Netflix');
    await expect(page.getByTestId('subscription-amount-input')).toHaveValue('1590');
    await expect(page.getByTestId('subscription-currency-select')).toHaveValue('JPY');
    await expect(page.getByTestId('subscription-url-input')).toHaveValue(/netflix\.com/);
    await expect(page.getByTestId('subscription-verified-note')).toBeVisible();

    // 料金は手で上書きできる
    await page.getByTestId('subscription-amount-input').fill('1490');
    await page.getByTestId('subscription-save').click();
    await expect(page.getByTestId('subscription-card').getByText('Netflix')).toBeVisible();
    await expect(page.getByTestId('subscription-monthly')).toContainText('¥1,490');
    await expectMobileFriendly(page);
  });

  test('外貨のサブスクがあると概算合計が出て、為替レートで変わる', async ({ page }) => {
    // 円のサブスク
    await page.getByTestId('subscription-add').click();
    await page.getByTestId('subscription-name-input').fill('円のやつ');
    await page.getByTestId('subscription-amount-input').fill('1000');
    await page.getByTestId('subscription-save').click();

    // 概算合計はまだ出ない（円だけ）
    await expect(page.getByTestId('subscriptions-approx')).toHaveCount(0);

    // ドルのサブスク（月10ドル）
    await page.getByTestId('subscription-add').click();
    await page.getByTestId('subscription-name-input').fill('ドルのやつ');
    await page.getByTestId('subscription-amount-input').fill('10');
    await page.getByTestId('subscription-currency-select').selectOption('USD');
    await page.getByTestId('subscription-save').click();

    // 概算合計が出る（1000 + 10 * 既定150 = 2500）
    await expect(page.getByTestId('subscriptions-approx')).toContainText('¥2,500');

    // レートを100に下げると 1000 + 10*100 = 2000
    await page.getByTestId('subscriptions-rate-toggle').click();
    await page.getByTestId('subscription-rate-USD').fill('100');
    await expect(page.getByTestId('subscriptions-approx')).toContainText('¥2,000');

    await expectMobileFriendly(page);
  });

  test('リロードしてもサブスクが残る', async ({ page }) => {
    await page.getByTestId('subscription-add').click();
    await page.getByTestId('subscription-name-input').fill('永続化テスト');
    await page.getByTestId('subscription-amount-input').fill('980');
    await page.getByTestId('subscription-save').click();

    await page.reload();

    await expect(page.getByTestId('subscription-card').getByText('永続化テスト')).toBeVisible();
  });
});
