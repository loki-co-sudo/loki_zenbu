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

  test('プリセットの筋トレ/休憩時間を選んで開始すると、運動フェーズが自動で始まる', async ({ page }) => {
    await page.getByTestId('workout-name').fill('腕立て伏せ');
    await page.getByTestId('workout-exercise-preset-30').click();
    await page.getByTestId('workout-rest-preset-10').click();
    await page.getByTestId('workout-start').click();

    await expect(page.getByTestId('workout-round-label')).toContainText('腕立て伏せ');
    await expect(page.getByTestId('workout-round-label')).toContainText('ラウンド1/5');
    await expect(page.getByTestId('workout-phase')).toHaveText('筋トレ');
    await expect(page.getByTestId('workout-remaining')).toBeVisible();
    await expectMobileFriendly(page);
  });

  test('運動フェーズを「次へ」で飛ばすと休憩フェーズへ自動で切り替わる', async ({ page }) => {
    await page.getByTestId('workout-exercise-preset-30').click();
    await page.getByTestId('workout-rest-preset-10').click();
    await page.getByTestId('workout-start').click();

    await page.getByTestId('workout-skip').click();
    await expect(page.getByTestId('workout-phase')).toHaveText('休憩');

    await page.getByTestId('workout-skip').click();
    await expect(page.getByTestId('workout-phase')).toHaveText('筋トレ');
    await expect(page.getByTestId('workout-round-label')).toContainText('ラウンド2/5');
  });

  test('一時停止・再開ができる', async ({ page }) => {
    await page.getByTestId('workout-exercise-preset-60').click();
    await page.getByTestId('workout-start').click();

    await page.getByTestId('workout-toggle').click();
    await expect(page.getByTestId('workout-toggle')).toHaveText('再開');

    await page.getByTestId('workout-toggle').click();
    await expect(page.getByTestId('workout-toggle')).toHaveText('一時停止');
  });

  test('休憩が0になると自動で次のラウンドの運動へ切り替わる', async ({ page }) => {
    await page.getByTestId('workout-exercise-preset-30').click();
    // カスタム欄は min=5 なので、これが指定できる最短のレスト時間になる。
    await page.getByTestId('workout-rest-custom').fill('5');
    await page.getByTestId('workout-start').click();

    await page.getByTestId('workout-skip').click();
    await expect(page.getByTestId('workout-phase')).toHaveText('休憩');

    await expect(page.getByTestId('workout-phase')).toHaveText('筋トレ', { timeout: 8000 });
    await expect(page.getByTestId('workout-round-label')).toContainText('ラウンド2/5');
  });

  test('リロードしても現在フェーズの残り時間が続いている', async ({ page }) => {
    await page.getByTestId('workout-exercise-preset-60').click();
    await page.getByTestId('workout-start').click();

    await page.waitForTimeout(1200);
    const before = await page.getByTestId('workout-remaining').textContent();

    await page.reload();

    await expect(page.getByTestId('workout-remaining')).toBeVisible();
    const after = await page.getByTestId('workout-remaining').textContent();
    expect(before).not.toBeNull();
    expect(after).not.toBeNull();
    expect(after).not.toBe('00:00');
  });

  test('全ラウンド完了すると完了画面になり、もう一度でセットアップに戻る', async ({ page }) => {
    await page.getByTestId('workout-exercise-preset-30').click();
    await page.getByTestId('workout-rest-preset-10').click();
    // ラウンド数を1まで減らす
    for (let i = 0; i < 5; i++) {
      await page.getByLabel('ラウンド数を減らす').click();
    }
    await expect(page.getByTestId('workout-rounds')).toHaveText('1ラウンド');
    await page.getByTestId('workout-start').click();

    await page.getByTestId('workout-skip').click();

    await expect(page.getByTestId('workout-done')).toBeVisible();
    await expectMobileFriendly(page);

    await page.getByTestId('workout-restart').click();
    await expect(page.getByTestId('workout-start')).toBeVisible();
  });
});
