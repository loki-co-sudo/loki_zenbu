import { expect, test } from '@playwright/test';
import { expectMobileFriendly } from './helpers/mobile';
import { waitMsFor } from '../src/features/game-reflex/gameReflexEngine';
import { dailySeed } from '../src/shared/game/dailySeed';

test.describe('反応速度', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/t/game-reflex');
  });

  test('スタート前は案内とスタートボタンが出る', async ({ page }) => {
    await expect(page.getByTestId('game-reflex-start')).toBeVisible();
    await expectMobileFriendly(page);
  });

  test('光る前にタップするとフライングになり、やり直せる', async ({ page }) => {
    await page.getByTestId('game-reflex-start').click();
    await expect(page.getByTestId('game-reflex-field')).toContainText('待て');

    await page.getByTestId('game-reflex-field').click();

    await expect(page.getByTestId('game-reflex-field')).toContainText('フライング');
    await expect(page.getByTestId('game-reflex-retry-round')).toBeVisible();

    await page.getByTestId('game-reflex-retry-round').click();
    await expect(page.getByTestId('game-reflex-field')).toContainText('待て');
    await expectMobileFriendly(page);
  });

  test('光ってからタップを5回くり返すと結果画面になり共有できる', async ({ page }) => {
    await page.clock.install();
    await page.getByTestId('game-reflex-start').click();

    for (let round = 0; round < 5; round++) {
      const waitMs = waitMsFor(dailySeed(), round);
      await page.clock.fastForward(waitMs + 20);
      await expect(page.getByTestId('game-reflex-field')).toContainText('タップ');
      await page.getByTestId('game-reflex-field').click();
    }

    await expect(page.getByTestId('game-result')).toBeVisible();
    await expect(page.getByTestId('game-reflex-result-score')).toBeVisible();
    await expect(page.getByTestId('game-share')).toBeVisible();
  });

  test('フリープレイに切り替えられる', async ({ page }) => {
    await page.getByTestId('game-mode-free').click();
    await expect(page.getByTestId('game-reflex-start')).toBeVisible();
  });

  test('フリープレイでは計測回数を選べ、選んだ回数で結果が出る', async ({ page }) => {
    // MAX_WAIT_MS(5000ms)より大きく進めれば、フリープレイのseed(Date.now())によらず必ず光る。
    const OVER_MAX_WAIT_MS = 5100;

    await page.clock.install();
    await page.getByTestId('game-mode-free').click();

    const options = page.getByTestId('game-reflex-round-option');
    await expect(options).toHaveCount(5);
    await options.filter({ hasText: '3回' }).click();

    await page.getByTestId('game-reflex-start').click();
    for (let round = 0; round < 3; round++) {
      await page.clock.fastForward(OVER_MAX_WAIT_MS);
      await expect(page.getByTestId('game-reflex-field')).toContainText('タップ');
      await page.getByTestId('game-reflex-field').click();
    }

    await expect(page.getByTestId('game-result')).toBeVisible();
    await expectMobileFriendly(page);
  });

  test('ロギの俊足: 自己ベストを更新すると一言が出る(T-715)', async ({ page }) => {
    // MAX_WAIT_MS(5000ms)より大きく進めれば、乱数の待ち時間によらず必ず光る。
    const OVER_MAX_WAIT_MS = 5100;

    await page.clock.install();
    await page.getByTestId('game-mode-free').click();

    // 1回目: わざと反応を遅らせて(2秒)最初の自己ベストを作る。まだ記録が無い
    // 初回なので、これ自体は「更新」とはみなされず一言は出ない。
    await page.getByTestId('game-reflex-start').click();
    for (let round = 0; round < 5; round++) {
      await page.clock.fastForward(OVER_MAX_WAIT_MS);
      await expect(page.getByTestId('game-reflex-field')).toContainText('タップ');
      await page.clock.fastForward(2000);
      await page.getByTestId('game-reflex-field').click();
    }
    await expect(page.getByTestId('game-result')).toBeVisible();
    await expect(page.getByTestId('game-reflex-logi-best')).toHaveCount(0);

    // 2回目: 即座にタップして明確に自己ベストを更新する。
    await page.getByTestId('game-retry').click();
    for (let round = 0; round < 5; round++) {
      await page.clock.fastForward(OVER_MAX_WAIT_MS);
      await expect(page.getByTestId('game-reflex-field')).toContainText('タップ');
      await page.getByTestId('game-reflex-field').click();
    }
    await expect(page.getByTestId('game-reflex-logi-best')).toBeVisible();
    await expectMobileFriendly(page);

    await page.getByRole('link', { name: '設定' }).click();
    await page.getByTestId('secrets-page-link').click();
    await expect(page.getByText('ロギの俊足', { exact: true })).toBeVisible();
  });
});
