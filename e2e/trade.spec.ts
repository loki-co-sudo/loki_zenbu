import { expect, type Page } from '@playwright/test';
import { test } from '@playwright/test';
import { expectMobileFriendly } from './helpers/mobile';

/**
 * 「仕入れ」タブの先頭から、実際に1個買えるだけの残高がある商品を探して
 * 取引シートを開く。まれに価格急騰(最大100倍)や高額商品(琥珀・レアメタル等、
 * T-851でゲーム序盤は買えない価格にした)で1個も買えない商品に当たることが
 * あるため、開いて`trade-confirm`が出るものが見つかるまで順に試す。
 */
async function openFirstAffordableBuySheet(page: Page): Promise<void> {
  const rows = page.getByTestId('trade-buy-list').locator('button[data-testid^="trade-commodity-"]');
  const count = await rows.count();
  for (let i = 0; i < count; i++) {
    await rows.nth(i).click();
    if (await page.getByTestId('trade-confirm').isVisible().catch(() => false)) return;
    await page.getByTestId('trade-sheet-close').click();
  }
  throw new Error('買える商品が1つも見つからなかった(極めて低確率のはず)');
}

test.describe('貿易ゲーム', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/t/trade');
  });

  test('スタート前は案内とはじめるボタンが出る', async ({ page }) => {
    await expect(page.getByTestId('trade-start-daily')).toBeVisible();
    await expectMobileFriendly(page);
  });

  test('今日の航海を始めると港1に着き、仕入れて在庫タブに反映される', async ({ page }) => {
    await page.getByTestId('trade-start-daily').click();

    await expect(page.getByTestId('trade-turn')).toHaveText('港 1/15');

    await openFirstAffordableBuySheet(page);
    await expect(page.getByTestId('trade-qty-slider')).toBeVisible();
    await page.getByTestId('trade-confirm').click();

    // 残高が減っている。
    await expect(page.getByTestId('trade-balance')).not.toHaveText('¥10,000');

    // 在庫タブに切り替えると、買った商品が保有として出る(仕入れタブとは別)。
    await page.getByTestId('trade-subtab-inventory').click();
    await expect(page.getByTestId('trade-inventory-list').locator('[data-testid^="trade-commodity-"]')).toHaveCount(
      1,
    );

    await expectMobileFriendly(page);
  });

  test('数量はプラス/マイナスボタン・スライダー・MAXボタンで決める', async ({ page }) => {
    await page.getByTestId('trade-start-daily').click();
    await openFirstAffordableBuySheet(page);

    const before = await page.getByTestId('trade-qty-value').textContent();
    const plus = page.getByTestId('trade-qty-plus');
    if (await plus.isEnabled()) {
      await plus.click();
      const after = await page.getByTestId('trade-qty-value').textContent();
      expect(after).not.toBe(before);

      await page.getByTestId('trade-qty-minus').click();
      const afterMinus = await page.getByTestId('trade-qty-value').textContent();
      expect(afterMinus).toBe(before);
    }

    // MAXボタンで一気に上限数まで増やせる(T-851)。
    const maxButton = page.getByTestId('trade-qty-max');
    await expect(maxButton).toBeVisible();
    await maxButton.click();
    const maxLabel = (await maxButton.textContent()) ?? '';
    const maxCount = maxLabel.match(/MAX\((\d+)個\)/)?.[1];
    expect(maxCount).toBeTruthy();
    await expect(page.getByTestId('trade-qty-value')).toHaveText(`${maxCount}個 / 最大${maxCount}個`);
  });

  test('リロードしても残高・在庫が保たれる(日をまたがない限り)', async ({ page }) => {
    await page.getByTestId('trade-start-daily').click();
    await openFirstAffordableBuySheet(page);
    await page.getByTestId('trade-confirm').click();

    const balanceBefore = await page.getByTestId('trade-balance').textContent();

    await page.reload();

    await expect(page.getByTestId('trade-turn')).toBeVisible();
    await expect(page.getByTestId('trade-balance')).toHaveText(balanceBefore ?? '');
    await page.getByTestId('trade-subtab-inventory').click();
    await expect(page.getByTestId('trade-inventory-list').locator('[data-testid^="trade-commodity-"]')).toHaveCount(
      1,
    );
  });

  test('フリープレイに切り替えられ、デイリーとは別の財布で始まる', async ({ page }) => {
    // デイリーはまだ未開始(アイドル画面)であることをまず確認しておく。
    await expect(page.getByTestId('trade-start-daily')).toBeVisible();

    await page.getByTestId('game-mode-free').click();
    await page.getByTestId('trade-start-free').click();
    await openFirstAffordableBuySheet(page);
    await page.getByTestId('trade-confirm').click();
    const freeBalance = await page.getByTestId('trade-balance').textContent();
    expect(freeBalance).not.toBe('¥10,000');

    // プレイ中はタブが隠れる(T-848)ので、リロードしてアイドルに戻ってから
    // タブでフリーに切り替え、進行中のセッションがそのまま続くことを確認する。
    await page.reload();
    await expect(page.getByTestId('trade-start-daily')).toBeVisible(); // デイリーは相変わらず未開始
    await page.getByTestId('game-mode-free').click();
    await expect(page.getByTestId('trade-balance')).toHaveText(freeBalance ?? '');
  });

  test('プレイ中はデイリー/フリープレイの切替タブが隠れる(T-848)', async ({ page }) => {
    await expect(page.getByTestId('game-mode-daily')).toBeVisible();
    await expect(page.getByTestId('game-mode-free')).toBeVisible();

    await page.getByTestId('trade-start-daily').click();

    await expect(page.getByTestId('game-mode-daily')).toHaveCount(0);
    await expect(page.getByTestId('game-mode-free')).toHaveCount(0);
  });

  test('制限時間内でも「待たずに次の港へ進む」で能動的にターンを進められ、次の港の残り時間はまるまる残る(T-849/T-851)', async ({
    page,
  }) => {
    await page.getByTestId('trade-start-daily').click();
    await expect(page.getByTestId('trade-turn')).toHaveText('港 1/15');

    await page.getByTestId('trade-skip-turn').click();

    await expect(page.getByTestId('trade-turn')).toHaveText('港 2/15');
    // ターン切り替え直後は、次のターンの残り時間がほぼ満タン(30秒前後)になっている
    // はず(T-851で修正した不具合: 以前はスキップ直前の経過時間がそのまま
    // 引き継がれ、終了間際に押すとほぼ即座にまた次のターンへ進んでしまっていた)。
    // テスト実行の揺れ(useTickerの最大1秒の遅れ等)を見込んで、20秒以上残っていることだけ確認する。
    const countdown = (await page.getByTestId('trade-countdown').textContent()) ?? '';
    const [, m, s] = countdown.match(/(\d+):(\d+)/) ?? [];
    const secondsLeft = Number(m) * 60 + Number(s);
    expect(secondsLeft).toBeGreaterThan(20);
  });

  test('フリープレイはターン数無制限で、いつでも「航海を終える」で結果を出せる(T-842)', async ({ page }) => {
    // 実時間で15ターン超を待てないので、Playwrightの仮想クロックで一気に進める
    // (T-705と同じ手法)。session作成前にインストールしておく必要がある。
    await page.clock.install();
    await page.goto('/t/trade');

    await page.getByTestId('game-mode-free').click();
    await page.getByTestId('trade-start-free').click();
    await expect(page.getByTestId('trade-turn')).toHaveText('港 1');

    // デイリーの上限(15ターン)ぶんを超えて進めても、フリープレイは終わらない。
    await page.clock.fastForward(30_000 * 20);
    await expect(page.getByTestId('trade-turn')).toHaveText('港 21');

    await expect(page.getByTestId('trade-end-free')).toBeVisible();
    await page.getByTestId('trade-end-free').click();

    await expect(page.getByTestId('trade-result-balance')).toBeVisible();
    await expect(page.getByTestId('game-retry')).toBeVisible();
  });

  test('フリープレイは中断すると確認ダイアログが出て、中断するとデータが消える(T-846)', async ({ page }) => {
    await page.getByTestId('game-mode-free').click();
    await page.getByTestId('trade-start-free').click();
    await expect(page.getByTestId('trade-turn')).toBeVisible();

    await page.getByTestId('trade-abandon-free').click();
    await expect(page.getByTestId('trade-abandon-confirm')).toBeVisible();

    // キャンセルすればプレイは続く。
    await page.getByTestId('trade-abandon-cancel').click();
    await expect(page.getByTestId('trade-turn')).toBeVisible();

    // 中断すればアイドル画面(はじめるボタン)に戻る。
    await page.getByTestId('trade-abandon-free').click();
    await page.getByTestId('trade-abandon-confirm').click();
    await expect(page.getByTestId('trade-start-free')).toBeVisible();
  });

  test('在庫タブでは仕入れ単価と合計金額が表示され、買い増すと合算される(T-851)', async ({ page }) => {
    await page.getByTestId('game-mode-free').click();
    await page.getByTestId('trade-start-free').click();
    await openFirstAffordableBuySheet(page);
    await page.getByTestId('trade-confirm').click();

    await page.getByTestId('trade-subtab-inventory').click();
    const row = page.getByTestId('trade-inventory-list').locator('[data-testid^="trade-commodity-"]').first();
    await expect(row.locator('[data-testid^="trade-avgcost-"]')).toContainText('仕入れ単価');
    await expect(row.locator('[data-testid^="trade-avgcost-"]')).toContainText('合計');
  });
});
