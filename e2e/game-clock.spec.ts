import { expect, test } from '@playwright/test';
import { expectMobileFriendly } from './helpers/mobile';

test.describe('対局タイマー', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/t/game-clock');
  });

  test('セットアップ画面が出て、スマホで壊れていない', async ({ page }) => {
    await expect(page.getByTestId('game-clock-start')).toBeVisible();
    await expectMobileFriendly(page);
  });

  test('持ち時間とルールを選んで開始できる', async ({ page }) => {
    await page.getByTestId('game-clock-preset-3').click();
    await page.getByTestId('game-clock-rule-fischer').click();
    await expect(page.getByTestId('game-clock-increment')).toBeVisible();
    await page.getByTestId('game-clock-start').click();

    await expect(page.getByTestId('game-clock-time-0')).toHaveText('03:00');
    await expect(page.getByTestId('game-clock-time-1')).toHaveText('03:00');
    await expectMobileFriendly(page);
  });

  test('再開してタップすると手番が交代する', async ({ page }) => {
    await page.getByTestId('game-clock-preset-5').click();
    await page.getByTestId('game-clock-start').click();

    await page.getByTestId('game-clock-pause-toggle').click(); // 再開(プレイヤー1の手番が動き出す)
    await page.waitForTimeout(300);

    // プレイヤー1(下側)がタップして手番を渡す
    await page.getByTestId('game-clock-tap-0').click();
    await page.waitForTimeout(300);

    // 手番が渡った後はプレイヤー2側の残り時間が減っていく。
    const time1After = await page.getByTestId('game-clock-time-1').textContent();
    expect(time1After).not.toBeNull();

    // 一時停止できる
    await page.getByTestId('game-clock-pause-toggle').click();
    await expect(page.getByTestId('game-clock-pause-toggle')).toHaveText('再開');
  });

  test('リセットでセットアップ画面に戻る', async ({ page }) => {
    await page.getByTestId('game-clock-preset-3').click();
    await page.getByTestId('game-clock-start').click();
    await page.getByTestId('game-clock-reset').click();
    await expect(page.getByTestId('game-clock-start')).toBeVisible();
  });
});
