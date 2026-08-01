import { expect, test } from '@playwright/test';
import { expectMobileFriendly } from './helpers/mobile';

test.describe('筋トレタイマー', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/t/workout-timer');
  });

  test('セットアップ画面が出て、スマホで壊れていない', async ({ page }) => {
    await expect(page.getByTestId('workout-start')).toBeVisible();
    await expectMobileFriendly(page);
  });

  test('プリセットのレスト時間を選んで開始できる', async ({ page }) => {
    await page.getByTestId('workout-name').fill('スクワット');
    await page.getByTestId('workout-preset-30').click();
    await page.getByTestId('workout-start').click();

    await expect(page.getByTestId('workout-set-label')).toContainText('スクワット');
    await expect(page.getByTestId('workout-set-label')).toContainText('セット1/3');
    await expect(page.getByTestId('workout-begin-rest')).toBeVisible();
    await expectMobileFriendly(page);
  });

  test('休憩スタート→スキップで次のセットへ進む', async ({ page }) => {
    await page.getByTestId('workout-preset-30').click();
    await page.getByTestId('workout-start').click();

    await page.getByTestId('workout-begin-rest').click();
    await expect(page.getByTestId('workout-remaining')).toBeVisible();
    await page.getByTestId('workout-skip').click();

    await expect(page.getByTestId('workout-set-label')).toContainText('セット2/3');
  });

  test('リロードしても休憩の残り時間が続いている', async ({ page }) => {
    await page.getByTestId('workout-preset-120').click();
    await page.getByTestId('workout-start').click();
    await page.getByTestId('workout-begin-rest').click();

    await page.waitForTimeout(1200);
    const before = await page.getByTestId('workout-remaining').textContent();

    await page.reload();

    await expect(page.getByTestId('workout-remaining')).toBeVisible();
    const after = await page.getByTestId('workout-remaining').textContent();
    // 秒単位の表示なので、リロードを挟んでも大きくは変わらないはず(かつ2分経過はしていない)。
    expect(before).not.toBeNull();
    expect(after).not.toBeNull();
    expect(after).not.toBe('00:00');
  });

  test('全セット完了すると完了画面になり、もう一度でセットアップに戻る', async ({ page }) => {
    // 1セットだけの設定にして最短で完了まで進む。
    await page.getByTestId('workout-preset-30').click();
    // セット数を1まで減らす
    for (let i = 0; i < 5; i++) {
      await page.getByLabel('セット数を減らす').click();
    }
    await expect(page.getByTestId('workout-sets')).toHaveText('1セット');
    await page.getByTestId('workout-start').click();

    await page.getByTestId('workout-begin-rest').click();
    await page.getByTestId('workout-skip').click();

    await expect(page.getByTestId('workout-done')).toBeVisible();
    await expectMobileFriendly(page);

    await page.getByTestId('workout-restart').click();
    await expect(page.getByTestId('workout-start')).toBeVisible();
  });
});
