import { expect, test } from '@playwright/test';
import { expectMobileFriendly } from './helpers/mobile';

test.describe('ToDo', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/t/todo');
  });

  test('最初は空で、案内が出ている', async ({ page }) => {
    await expect(page.getByText('やることはありません')).toBeVisible();
    await expectMobileFriendly(page);
  });

  test('追加すると未完了リストに出る。期限も表示される', async ({ page }) => {
    await page.getByTestId('todo-title-input').fill('牛乳を買う');
    await page.getByTestId('todo-due-input').fill('2026-08-15');
    await page.getByTestId('todo-add').click();

    await expect(page.getByTestId('todo-row')).toHaveCount(1);
    await expect(page.getByTestId('todo-row').getByText('牛乳を買う')).toBeVisible();
    await expect(page.getByTestId('todo-due-date')).toHaveText('2026-08-15');
    await expectMobileFriendly(page);
  });

  test('完了にすると折りたたまれた完了リストに移り、未完了から消える', async ({ page }) => {
    await page.getByTestId('todo-title-input').fill('ゴミ出し');
    await page.getByTestId('todo-add').click();

    await page.getByTestId('todo-toggle').click();

    await expect(page.getByTestId('todo-row')).toHaveCount(0);
    await expect(page.getByTestId('todo-done-summary')).toHaveText('完了 (1)');

    // <details> は閉じたままだと中身が見えないので、開いてから確認する
    await page.getByTestId('todo-done-summary').click();
    await expect(page.getByTestId('todo-done-row').getByText('ゴミ出し')).toBeVisible();
  });

  test('完了分を削除すると完了リストごと消える', async ({ page }) => {
    await page.getByTestId('todo-title-input').fill('終わった用事');
    await page.getByTestId('todo-add').click();
    await page.getByTestId('todo-toggle').click();

    await page.getByTestId('todo-done-summary').click();
    await page.getByTestId('todo-clear-done').click();

    await expect(page.getByTestId('todo-done-summary')).toHaveCount(0);
    await expect(page.getByText('やることはありません')).toBeVisible();
  });

  test('長押しドラッグで並べ替えできる', async ({ page }) => {
    await page.getByTestId('todo-title-input').fill('1番目');
    await page.getByTestId('todo-add').click();
    await page.getByTestId('todo-title-input').fill('2番目');
    await page.getByTestId('todo-add').click();
    await page.getByTestId('todo-title-input').fill('3番目');
    await page.getByTestId('todo-add').click();

    const handles = page.getByTestId('todo-drag-handle');
    const firstBox = await handles.nth(0).boundingBox();
    const thirdBox = await handles.nth(2).boundingBox();
    if (!firstBox || !thirdBox) throw new Error('boundingBox が取れない');

    const startX = firstBox.x + firstBox.width / 2;
    const startY = firstBox.y + firstBox.height / 2;
    const endY = thirdBox.y + thirdBox.height / 2;

    await page.mouse.move(startX, startY);
    await page.mouse.down();
    await page.waitForTimeout(500); // 長押しのしきい値(400ms)を超えるまで待つ
    await page.mouse.move(startX, (startY + endY) / 2, { steps: 5 });
    await page.mouse.move(startX, endY + 5, { steps: 5 });
    await page.mouse.up();

    const titles = await page.getByTestId('todo-row').allTextContents();
    expect(titles[titles.length - 1]).toContain('1番目');
  });
});
