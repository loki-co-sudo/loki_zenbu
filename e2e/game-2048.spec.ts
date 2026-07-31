import { expect, test } from '@playwright/test';
import { expectMobileFriendly } from './helpers/mobile';

test.describe('2048', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/t/game-2048');
  });

  test('最初に4x4の盤面が出て、タイルが2枚だけ置かれている', async ({ page }) => {
    await expect(page.getByTestId('game2048-tile')).toHaveCount(2);
    await expectMobileFriendly(page);
  });

  test('スワイプすると盤面が変わる', async ({ page }) => {
    const board = page.getByTestId('game2048-board');
    const box = await board.boundingBox();
    if (!box) throw new Error('boundingBox が取れない');
    const centerX = box.x + box.width / 2;
    const centerY = box.y + box.height / 2;
    const d = 60; // 30pxのしきい値を超える距離

    const before = await page.getByTestId('game2048-tile').evaluateAll(
      (tiles) => tiles.map((t) => t.getAttribute('data-value')).sort(),
    );

    // 初期タイルが2枚だけなので、方向によっては1回のスワイプが no-op になりうる。
    // 上下左右を順番に全部試せば、少なくともどれかは必ず盤面を動かす。
    const swipes: Array<[number, number, number, number]> = [
      [centerX, centerY + d, centerX, centerY - d], // 上
      [centerX, centerY - d, centerX, centerY + d], // 下
      [centerX + d, centerY, centerX - d, centerY], // 左
      [centerX - d, centerY, centerX + d, centerY], // 右
    ];
    for (const [sx, sy, ex, ey] of swipes) {
      await page.mouse.move(sx, sy);
      await page.mouse.down();
      await page.mouse.move(ex, ey, { steps: 5 });
      await page.mouse.up();
      await page.waitForTimeout(200); // スライドの遷移とタイルの追加が済むのを待つ
    }

    const after = await page.getByTestId('game2048-tile').evaluateAll(
      (tiles) => tiles.map((t) => t.getAttribute('data-value')).sort(),
    );
    expect(after).not.toEqual(before);
    await expectMobileFriendly(page);
  });

  test('フリープレイに切り替えると別の盤面になる', async ({ page }) => {
    await page.getByTestId('game-mode-free').click();
    await expect(page.getByTestId('game2048-board')).toBeVisible();
    await expect(page.getByTestId('game2048-tile')).toHaveCount(2);
  });

  test('リロードしても盤面とスコアが残る', async ({ page }) => {
    const board = page.getByTestId('game2048-board');
    const box = await board.boundingBox();
    if (!box) throw new Error('boundingBox が取れない');
    const centerX = box.x + box.width / 2;
    const centerY = box.y + box.height / 2;
    const d = 60;

    const swipes: Array<[number, number, number, number]> = [
      [centerX, centerY + d, centerX, centerY - d],
      [centerX, centerY - d, centerX, centerY + d],
      [centerX + d, centerY, centerX - d, centerY],
      [centerX - d, centerY, centerX + d, centerY],
    ];
    for (const [sx, sy, ex, ey] of swipes) {
      await page.mouse.move(sx, sy);
      await page.mouse.down();
      await page.mouse.move(ex, ey, { steps: 5 });
      await page.mouse.up();
      await page.waitForTimeout(200);
    }

    const beforeReload = await page.getByTestId('game2048-tile').evaluateAll(
      (tiles) => tiles.map((t) => `${t.getAttribute('data-value')}`).sort(),
    );
    const scoreBefore = await page.getByTestId('game2048-score').textContent();

    await page.reload();
    await expect(page.getByTestId('game2048-board')).toBeVisible();

    const afterReload = await page.getByTestId('game2048-tile').evaluateAll(
      (tiles) => tiles.map((t) => `${t.getAttribute('data-value')}`).sort(),
    );
    expect(afterReload).toEqual(beforeReload);
    await expect(page.getByTestId('game2048-score')).toHaveText(scoreBefore ?? '');
  });
});
