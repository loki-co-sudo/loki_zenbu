import { expect, test } from '@playwright/test';
import { expectMobileFriendly } from './helpers/mobile';

test.describe('貿易ゲーム', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/t/trade');
  });

  test('スタート前は案内とはじめるボタンが出る', async ({ page }) => {
    await expect(page.getByTestId('trade-start-daily')).toBeVisible();
    await expectMobileFriendly(page);
  });

  test('今日の航海を始めると港1に着き、取引ができて残高・在庫に反映される', async ({ page }) => {
    await page.getByTestId('trade-start-daily').click();

    await expect(page.getByTestId('trade-turn')).toHaveText('港 1/15');

    // 港1でも必ずニュース(港2の予言)が出るので、まず閉じる。
    await expect(page.getByTestId('trade-news-text')).toBeVisible();
    await page.getByTestId('trade-news-dismiss').click();
    await expect(page.getByTestId('trade-news-text')).toHaveCount(0);

    await page.getByTestId('trade-commodity-wheat').click();
    await expect(page.getByTestId('trade-quantity')).toBeVisible();

    await page.getByTestId('trade-buy-max').click();

    // 残高が減り、行の「保有」が0から動く。
    await expect(page.getByTestId('trade-balance')).not.toHaveText('¥10,000');
    await page.getByTestId('trade-sheet-close').click();
    await expect(page.getByTestId('trade-commodity-wheat')).not.toContainText('保有 0');

    await expectMobileFriendly(page);
  });

  test('リロードしても残高・在庫が保たれる(日をまたがない限り)', async ({ page }) => {
    await page.getByTestId('trade-start-daily').click();
    await page.getByTestId('trade-news-dismiss').click();
    await page.getByTestId('trade-commodity-wheat').click();
    await page.getByTestId('trade-buy-max').click();
    await page.getByTestId('trade-sheet-close').click();

    const balanceBefore = await page.getByTestId('trade-balance').textContent();

    await page.reload();

    await expect(page.getByTestId('trade-turn')).toBeVisible();
    await expect(page.getByTestId('trade-balance')).toHaveText(balanceBefore ?? '');
    await expect(page.getByTestId('trade-commodity-wheat')).not.toContainText('保有 0');
  });

  test('フリープレイに切り替えられ、デイリーとは別の財布で始まる', async ({ page }) => {
    await page.getByTestId('trade-start-daily').click();
    await page.getByTestId('trade-news-dismiss').click();
    await page.getByTestId('trade-commodity-wheat').click();
    await page.getByTestId('trade-buy-max').click();
    await page.getByTestId('trade-sheet-close').click();
    const dailyBalance = await page.getByTestId('trade-balance').textContent();
    expect(dailyBalance).not.toBe('¥10,000');

    await page.getByTestId('game-mode-free').click();
    await expect(page.getByTestId('trade-start-free')).toBeVisible();
    await page.getByTestId('trade-start-free').click();

    await expect(page.getByTestId('trade-balance')).toHaveText('¥10,000');
  });
});
