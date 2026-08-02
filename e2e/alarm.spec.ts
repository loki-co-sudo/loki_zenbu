import { expect, test } from '@playwright/test';
import { expectMobileFriendly } from './helpers/mobile';

test.describe('アラーム', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/t/alarm');
  });

  test('最初は空で、案内が出ている', async ({ page }) => {
    await expect(page.getByText('アラームはまだありません')).toBeVisible();
    await expect(page.getByText('アプリを開いている間だけ鳴ります')).toBeVisible();
    await expectMobileFriendly(page);
  });

  test('追加すると一覧に表示される', async ({ page }) => {
    await page.getByTestId('alarm-add').click();
    // 時刻・ラベルの入力欄はスクリーンリーダー用のラベルが付いている(T-604)。
    await page.getByLabel('時刻').fill('07:05');
    await page.getByLabel('ラベル').fill('朝');
    await page.getByTestId('alarm-save').click();

    const card = page.getByTestId('alarm-card');
    await expect(card).toHaveCount(1);
    await expect(card.getByText('07:05')).toBeVisible();
    await expect(card.getByText(/朝/)).toBeVisible();
    await expect(card.getByText('次の1回だけ')).toBeVisible();
    await expectMobileFriendly(page);
  });

  test('曜日を選ぶとくり返し表示になる', async ({ page }) => {
    await page.getByTestId('alarm-add').click();
    await page.getByTestId('alarm-time-input').fill('06:30');
    const days = page.getByRole('group', { name: 'くり返す曜日' });
    await days.getByRole('button', { name: '月', exact: true }).click();
    await days.getByRole('button', { name: '水', exact: true }).click();
    await days.getByRole('button', { name: '金', exact: true }).click();
    await page.getByTestId('alarm-save').click();

    await expect(page.getByTestId('alarm-card').getByText('月・水・金')).toBeVisible();
  });

  test('トグルで無効化・再度有効化できる', async ({ page }) => {
    await page.getByTestId('alarm-add').click();
    await page.getByTestId('alarm-time-input').fill('08:00');
    await page.getByTestId('alarm-save').click();

    const toggle = page.getByRole('switch');
    await expect(toggle).toHaveAttribute('aria-checked', 'true');

    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-checked', 'false');

    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-checked', 'true');
    await expectMobileFriendly(page);
  });

  test('編集して時刻とラベルを変更できる', async ({ page }) => {
    await page.getByTestId('alarm-add').click();
    await page.getByTestId('alarm-time-input').fill('09:00');
    await page.getByTestId('alarm-label-input').fill('元のラベル');
    await page.getByTestId('alarm-save').click();

    await page.getByTestId('alarm-card').click();
    await page.getByTestId('alarm-time-input').fill('09:15');
    await page.getByTestId('alarm-label-input').fill('新しいラベル');
    await page.getByTestId('alarm-save').click();

    const card = page.getByTestId('alarm-card');
    await expect(card.getByText('09:15')).toBeVisible();
    await expect(card.getByText(/新しいラベル/)).toBeVisible();
  });

  test('削除できる', async ({ page }) => {
    await page.getByTestId('alarm-add').click();
    await page.getByTestId('alarm-time-input').fill('10:00');
    await page.getByTestId('alarm-save').click();

    await page.getByTestId('alarm-card').click();
    await page.getByRole('button', { name: '削除' }).click();

    await expect(page.getByTestId('alarm-card')).toHaveCount(0);
    await expect(page.getByText('アラームはまだありません')).toBeVisible();
  });

  test('リロードしても設定が残る', async ({ page }) => {
    await page.getByTestId('alarm-add').click();
    await page.getByTestId('alarm-time-input').fill('11:30');
    await page.getByTestId('alarm-label-input').fill('永続化テスト');
    await page.getByTestId('alarm-save').click();

    await page.reload();

    const card = page.getByTestId('alarm-card');
    await expect(card.getByText('11:30')).toBeVisible();
    await expect(card.getByText(/永続化テスト/)).toBeVisible();
  });
});
