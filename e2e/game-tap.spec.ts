import { expect, test } from '@playwright/test';
import { expectMobileFriendly } from './helpers/mobile';
import { buildSchedule } from '../src/features/game-tap/gameTapEngine';
import { dailySeed } from '../src/shared/game/dailySeed';

test.describe('タップアタック', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/t/game-tap');
  });

  test('スタート前は案内とスタートボタンが出る', async ({ page }) => {
    await expect(page.getByTestId('game-tap-start')).toBeVisible();
    await expectMobileFriendly(page);
  });

  test('スタートすると計測が始まり、決定的な出現順どおりの的が出る', async ({ page }) => {
    // デイリーのシードは日付から決まるので、アプリと同じ純関数で期待値を計算する。
    const expectedFirst = buildSchedule(dailySeed())[0]!;

    await page.getByTestId('game-tap-start').click();

    await expect(page.getByTestId('game-tap-time')).toContainText('30秒');
    const firstTarget = page.getByTestId('game-tap-target').first();
    await expect(firstTarget).toBeVisible();
    await expect(firstTarget).toHaveAttribute('data-type', expectedFirst.type);
    await expectMobileFriendly(page);
  });

  test('良い的をタップするとスコアが増える', async ({ page }) => {
    const schedule = buildSchedule(dailySeed());
    const firstGoodIndex = schedule.findIndex((t) => t.type === 'good');
    expect(firstGoodIndex).toBeGreaterThanOrEqual(0);

    await page.clock.install();
    await page.getByTestId('game-tap-start').click();

    // 最初の「良い的」が出るまでクロックを進める(即時出現でなければ待つ)。
    if (schedule[firstGoodIndex]!.spawnAtMs > 0) {
      await page.clock.fastForward(schedule[firstGoodIndex]!.spawnAtMs + 50);
    }

    const goodTarget = page.locator('[data-testid="game-tap-target"][data-type="good"]').first();
    await expect(goodTarget).toBeVisible();
    await goodTarget.click();

    await expect(page.getByTestId('game-tap-score')).not.toHaveText('スコア 0');
    await expect(page.getByTestId('game-tap-combo')).toHaveText('コンボ 1');
  });

  test('フリープレイに切り替えられる', async ({ page }) => {
    await page.getByTestId('game-mode-free').click();
    await expect(page.getByTestId('game-tap-start')).toBeVisible();
  });

  test('30秒経過すると結果画面になり共有できる', async ({ page }) => {
    await page.clock.install();
    await page.getByTestId('game-tap-start').click();
    await expect(page.getByTestId('game-tap-time')).toBeVisible();

    await page.clock.fastForward(31_000);

    await expect(page.getByTestId('game-result')).toBeVisible();
    await expect(page.getByTestId('game-tap-result-score')).toBeVisible();
    await expect(page.getByTestId('game-share')).toBeVisible();
  });
});
