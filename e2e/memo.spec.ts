import { expect, test } from '@playwright/test';
import { expectMobileFriendly } from './helpers/mobile';

test.describe('メモ', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/t/memo');
  });

  test('最初は空で、案内が出ている', async ({ page }) => {
    await expect(page.getByText('メモはまだありません')).toBeVisible();
    await expectMobileFriendly(page);
  });

  test('新規作成して書くと、自動保存されて一覧に出る(保存ボタンは無い)', async ({ page }) => {
    await page.getByTestId('memo-new').click();
    await expect(page.getByRole('button', { name: '保存' })).toHaveCount(0);

    await page.getByTestId('memo-textarea').fill('買い物リスト\n牛乳と卵');
    await page.waitForTimeout(700); // デバウンス(500ms)を待つ

    await page.reload();
    await expect(page.getByTestId('memo-card').getByText('買い物リスト')).toBeVisible();
    await expectMobileFriendly(page);
  });

  test('検索で本文にヒットするメモだけ絞られる', async ({ page }) => {
    await page.getByTestId('memo-new').click();
    await page.getByTestId('memo-textarea').fill('会議メモ\n議題A');
    await page.getByTestId('memo-back').click();

    await page.getByTestId('memo-new').click();
    await page.getByTestId('memo-textarea').fill('買い物リスト\n牛乳');
    await page.getByTestId('memo-back').click();

    await expect(page.getByTestId('memo-card')).toHaveCount(2);

    await page.getByTestId('memo-search').fill('牛乳');
    await expect(page.getByTestId('memo-card')).toHaveCount(1);
    await expect(page.getByTestId('memo-card').getByText('買い物リスト')).toBeVisible();
  });

  test('編集画面を開いて何も書かずに戻ると、空メモは残らない', async ({ page }) => {
    await page.getByTestId('memo-new').click();
    await page.getByTestId('memo-back').click();

    await expect(page.getByText('メモはまだありません')).toBeVisible();
  });

  test('削除は確認を挟んでから消える', async ({ page }) => {
    await page.getByTestId('memo-new').click();
    await page.getByTestId('memo-textarea').fill('消すメモ');
    await page.getByTestId('memo-delete').click();

    await expect(page.getByText('このメモを削除しますか？')).toBeVisible();
    await page.getByRole('button', { name: 'キャンセル' }).click();
    await expect(page.getByTestId('memo-textarea')).toBeVisible();

    await page.getByTestId('memo-delete').click();
    await page.getByTestId('memo-delete-confirm').click();

    await expect(page.getByText('メモはまだありません')).toBeVisible();
  });

  test('タグを付けて保存し、タグで絞り込める', async ({ page }) => {
    await page.getByTestId('memo-new').click();
    await page.getByTestId('memo-textarea').fill('買い物リスト\n牛乳と卵');
    await page.getByTestId('memo-tag-input').fill('買い物');
    await page.getByTestId('memo-tag-input').press('Enter');
    await expect(page.getByTestId('memo-tag-chip')).toHaveText('#買い物 ✕');
    await page.getByTestId('memo-back').click();

    await page.getByTestId('memo-new').click();
    await page.getByTestId('memo-textarea').fill('会議メモ\n議題A');
    await page.getByTestId('memo-back').click();

    await expect(page.getByTestId('memo-card')).toHaveCount(2);
    await expect(page.getByTestId('memo-card-tags')).toHaveText('#買い物');

    await page.getByTestId('memo-tag-filter').filter({ hasText: '買い物' }).click();
    await expect(page.getByTestId('memo-card')).toHaveCount(1);
    await expect(page.getByTestId('memo-card').getByText('買い物リスト')).toBeVisible();
    await expectMobileFriendly(page);
  });

  test('編集して一覧に戻ると更新される', async ({ page }) => {
    await page.getByTestId('memo-new').click();
    await page.getByTestId('memo-textarea').fill('もとの内容');
    await page.getByTestId('memo-back').click();

    await page.getByTestId('memo-card').click();
    await page.getByTestId('memo-textarea').fill('書き換えた内容');
    await page.getByTestId('memo-back').click();

    await expect(page.getByTestId('memo-card').getByText('書き換えた内容')).toBeVisible();
  });

  test('編集画面で共有ボタンを押すと、共有かコピーの結果が表示される', async ({ page }) => {
    await page.getByTestId('memo-new').click();
    await page.getByTestId('memo-textarea').fill('共有したいメモ');

    await page.getByTestId('memo-share').click();

    await expect(page.getByTestId('memo-share-note')).toBeVisible();
    await expectMobileFriendly(page);
  });

  test('暴言モード: 空状態を長押しすると毒舌な一言が数秒だけ表示される(T-708)', async ({ page }) => {
    await page.getByTestId('memo-empty-state').click({ delay: 700 });

    await expect(page.getByText('メモはまだありません')).toHaveCount(0);

    await page.getByRole('link', { name: '設定' }).click();
    await page.getByTestId('secrets-page-link').click();
    await expect(page.getByText('暴言モード', { exact: true })).toBeVisible();
  });
});
