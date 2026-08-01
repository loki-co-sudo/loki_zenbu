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
});
