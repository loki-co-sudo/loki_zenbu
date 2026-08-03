import { expect, test } from '@playwright/test';
import { expectMobileFriendly } from './helpers/mobile';

test.describe('買い物リスト', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/t/shopping-list');
  });

  test('最初は空で、案内が出ている', async ({ page }) => {
    await expect(page.getByText('買うものはまだありません')).toBeVisible();
    await expectMobileFriendly(page);
  });

  test('追加すると数量1で一覧に出る', async ({ page }) => {
    await page.getByTestId('shopping-name-input').fill('牛乳');
    await page.getByTestId('shopping-add').click();

    await expect(page.getByTestId('shopping-row')).toHaveCount(1);
    await expect(page.getByTestId('shopping-row').getByText('牛乳')).toBeVisible();
    await expect(page.getByTestId('shopping-qty')).toHaveText('1');
    await expectMobileFriendly(page);
  });

  test('数量を増減できる', async ({ page }) => {
    await page.getByTestId('shopping-name-input').fill('卵');
    await page.getByTestId('shopping-add').click();

    await page.getByTestId('shopping-qty-up').click();
    await page.getByTestId('shopping-qty-up').click();
    await expect(page.getByTestId('shopping-qty')).toHaveText('3');

    await page.getByTestId('shopping-qty-down').click();
    await expect(page.getByTestId('shopping-qty')).toHaveText('2');
  });

  test('数量は1未満にならない', async ({ page }) => {
    await page.getByTestId('shopping-name-input').fill('パン');
    await page.getByTestId('shopping-add').click();

    await page.getByTestId('shopping-qty-down').click();
    await expect(page.getByTestId('shopping-qty')).toHaveText('1');
  });

  test('チェックしても一覧から消えずに残り、取り消せる(ToDoとの違い)', async ({ page }) => {
    await page.getByTestId('shopping-name-input').fill('牛乳');
    await page.getByTestId('shopping-add').click();
    await page.getByTestId('shopping-name-input').fill('卵');
    await page.getByTestId('shopping-add').click();

    await page.getByTestId('shopping-toggle').first().click();

    // 完了リストのような別セクションには移らず、同じ一覧に残ったまま2件見える。
    await expect(page.getByTestId('shopping-row')).toHaveCount(2);
    await expect(page.getByTestId('shopping-row').first().getByText('牛乳')).toBeVisible();

    await page.getByTestId('shopping-toggle').first().click();
    await expect(page.getByTestId('shopping-row')).toHaveCount(2);
  });

  test('購入済みを削除で、チェック済みだけまとめて消せる', async ({ page }) => {
    await page.getByTestId('shopping-name-input').fill('牛乳');
    await page.getByTestId('shopping-add').click();
    await page.getByTestId('shopping-name-input').fill('卵');
    await page.getByTestId('shopping-add').click();

    await page.getByTestId('shopping-toggle').first().click();
    await expect(page.getByTestId('shopping-clear-checked')).toContainText('(1)');

    await page.getByTestId('shopping-clear-checked').click();

    await expect(page.getByTestId('shopping-row')).toHaveCount(1);
    await expect(page.getByTestId('shopping-row').getByText('卵')).toBeVisible();
  });

  test('個別に削除できる', async ({ page }) => {
    await page.getByTestId('shopping-name-input').fill('消すもの');
    await page.getByTestId('shopping-add').click();
    await page.getByTestId('shopping-remove').click();

    await expect(page.getByText('買うものはまだありません')).toBeVisible();
  });

  test('長押しドラッグで売り場順に並べ替えできる', async ({ page }) => {
    await page.getByTestId('shopping-name-input').fill('1番目');
    await page.getByTestId('shopping-add').click();
    await page.getByTestId('shopping-name-input').fill('2番目');
    await page.getByTestId('shopping-add').click();
    await page.getByTestId('shopping-name-input').fill('3番目');
    await page.getByTestId('shopping-add').click();

    // 各行は「チェック行 + 数量行」の2段構成で ToDo より縦に長いため、
    // Y座標はハンドルではなく行全体(`shopping-row`)の高さを基準に計算する
    // (ハンドル自身の中心Yだけだと、下の行の中間点を跨ぎきれず並べ替えが
    // 途中までしか進まないことがある)。
    const handles = page.getByTestId('shopping-drag-handle');
    const rows = page.getByTestId('shopping-row');
    const firstHandleBox = await handles.nth(0).boundingBox();
    const thirdRowBox = await rows.nth(2).boundingBox();
    if (!firstHandleBox || !thirdRowBox) throw new Error('boundingBox が取れない');

    const startX = firstHandleBox.x + firstHandleBox.width / 2;
    const startY = firstHandleBox.y + firstHandleBox.height / 2;
    const endY = thirdRowBox.y + thirdRowBox.height * 2;

    await page.mouse.move(startX, startY);
    await page.mouse.down();
    await page.waitForTimeout(500); // 長押しのしきい値(400ms)を超えるまで待つ
    await page.mouse.move(startX, (startY + endY) / 2, { steps: 5 });
    await page.mouse.move(startX, endY + 5, { steps: 5 });
    await page.mouse.up();

    const names = await page.getByTestId('shopping-row').allTextContents();
    expect(names[names.length - 1]).toContain('1番目');
  });

  test('リロードしても残る', async ({ page }) => {
    await page.getByTestId('shopping-name-input').fill('牛乳');
    await page.getByTestId('shopping-add').click();
    await page.getByTestId('shopping-qty-up').click();

    await page.reload();

    await expect(page.getByTestId('shopping-row')).toHaveCount(1);
    await expect(page.getByTestId('shopping-qty')).toHaveText('2');
  });
});
