import { expect, test } from '@playwright/test';
import { expectMobileFriendly } from './helpers/mobile';

test.describe('カレンダー', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/t/calendar');
  });

  test('今月が表示され、今日が強調されている', async ({ page }) => {
    const now = await page.evaluate(() => {
      const d = new Date();
      return { year: d.getFullYear(), month: d.getMonth() + 1 };
    });

    await expect(page.getByTestId('calendar-month-title')).toHaveText(`${now.year}年${now.month}月`);
    await expect(page.locator('[data-testid="calendar-day"][data-today]')).toHaveCount(1);
    await expectMobileFriendly(page);
  });

  test('開いた直後から今日の予定パネルが画面内に収まって見える(スクロール不要)', async ({ page }) => {
    const panel = page.getByTestId('calendar-day-panel');
    await expect(panel).toBeVisible();
    await expect(page.getByText('予定はありません')).toBeVisible();

    const box = await panel.boundingBox();
    const viewport = page.viewportSize();
    expect(box).not.toBeNull();
    expect(viewport).not.toBeNull();
    if (box && viewport) {
      // パネルの見出し部分(日付+追加ボタン)が最初のビューポート内に収まっていること。
      expect(box.y).toBeLessThan(viewport.height);
    }
  });

  test('次の月/前の月へ移動できる', async ({ page }) => {
    const title = page.getByTestId('calendar-month-title');
    const before = await title.textContent();

    await page.getByRole('button', { name: '次の月' }).click();
    await expect(title).not.toHaveText(before ?? '');

    await page.getByRole('button', { name: '前の月' }).click();
    await expect(title).toHaveText(before ?? '');
  });

  test('年をまたいで移動できる(12月→1月)', async ({ page }) => {
    for (let i = 0; i < 12; i++) {
      await page.getByRole('button', { name: '次の月' }).click();
    }
    // 12回進めると同じ月・年が1つ進んだだけになる
    const now = await page.evaluate(() => {
      const d = new Date();
      return { year: d.getFullYear() + 1, month: d.getMonth() + 1 };
    });
    await expect(page.getByTestId('calendar-month-title')).toHaveText(`${now.year}年${now.month}月`);
  });

  test('「今日」で現在の月に戻る', async ({ page }) => {
    const title = page.getByTestId('calendar-month-title');
    const original = await title.textContent();

    await page.getByRole('button', { name: '次の月' }).click();
    await page.getByRole('button', { name: '次の月' }).click();
    await expect(title).not.toHaveText(original ?? '');

    await page.getByRole('button', { name: '今日' }).click();
    await expect(title).toHaveText(original ?? '');
  });

  test('日付をタップして予定を追加すると、ドットが出て一覧にも表示される', async ({ page }) => {
    const today = page.locator('[data-testid="calendar-day"][data-today]');
    await today.click();

    await expect(page.getByText('予定はありません')).toBeVisible();

    await page.getByTestId('calendar-event-add').click();
    // タイトル欄はスクリーンリーダー用のラベルが付いている(T-604)。
    await page.getByLabel('タイトル').fill('歯医者');
    await page.getByTestId('calendar-event-save').click();

    await expect(page.getByTestId('calendar-event-row').getByText('歯医者')).toBeVisible();
    await expect(today.getByTestId('calendar-dot')).toBeVisible();
    await expectMobileFriendly(page);
  });

  test('時刻指定の予定を追加できる', async ({ page }) => {
    const today = page.locator('[data-testid="calendar-day"][data-today]');
    await today.click();
    await page.getByTestId('calendar-event-add').click();

    await page.getByTestId('calendar-event-title').fill('会議');
    await page.getByRole('button', { name: '終日' }).click(); // 終日を解除
    await page.getByTestId('calendar-event-start').fill('10:00');
    await page.getByTestId('calendar-event-end').fill('11:00');
    await page.getByTestId('calendar-event-save').click();

    await expect(page.getByTestId('calendar-event-row').getByText('10:00')).toBeVisible();
  });

  test('編集して削除すると、ドットも消える', async ({ page }) => {
    const today = page.locator('[data-testid="calendar-day"][data-today]');
    await today.click();
    await page.getByTestId('calendar-event-add').click();
    await page.getByTestId('calendar-event-title').fill('消す予定');
    await page.getByTestId('calendar-event-save').click();

    await page.getByTestId('calendar-event-row').click();
    await page.getByRole('button', { name: '削除' }).click();

    await expect(page.getByText('予定はありません')).toBeVisible();
    await expect(today.getByTestId('calendar-dot')).toHaveCount(0);
  });

  test('リロードしても予定が残る', async ({ page }) => {
    const today = page.locator('[data-testid="calendar-day"][data-today]');
    await today.click();
    await page.getByTestId('calendar-event-add').click();
    await page.getByTestId('calendar-event-title').fill('永続化テスト');
    await page.getByTestId('calendar-event-save').click();

    await page.reload();

    await expect(page.locator('[data-testid="calendar-day"][data-today] [data-testid="calendar-dot"]')).toBeVisible();
  });

  test('満月の夜: 今日が満月なら🌕マークが浮かび、発見される(T-710)', async ({ page }) => {
    // 新月基準日(2000-01-06 18:14 UTC)から正午基準で丸めると、この近似式で
    // 満月(月齢15)とみなされる日。
    await page.clock.install({ time: new Date(2000, 0, 22, 12, 0) });
    await page.goto('/t/calendar');

    await expect(page.locator('[data-testid="calendar-day"][data-today] [data-testid="calendar-moon"]')).toBeVisible();

    await page.getByRole('link', { name: '設定' }).click();
    await page.getByTestId('secrets-page-link').click();
    await expect(page.getByText('満月の夜', { exact: true })).toBeVisible();
  });

  test('満月の夜以外は🌕マークが出ない', async ({ page }) => {
    // 新月そのものの日。
    await page.clock.install({ time: new Date(2000, 0, 6, 12, 0) });
    await page.goto('/t/calendar');

    await expect(page.locator('[data-testid="calendar-day"][data-today] [data-testid="calendar-moon"]')).toHaveCount(0);
  });

  test.describe('ゴミ出し日管理', () => {
    // 2026-08-04は火曜日、翌日の2026-08-05は水曜日。
    test.beforeEach(async ({ page }) => {
      await page.clock.install({ time: new Date(2026, 7, 4, 9, 0) });
      await page.goto('/t/calendar');
    });

    test('区分が無い間はカードが出ない', async ({ page }) => {
      await expect(page.getByTestId('calendar-trash-card')).toHaveCount(0);
      await expectMobileFriendly(page);
    });

    test('曜日を選んで区分を登録すると、今日/明日のカードに反映される', async ({ page }) => {
      await page.getByText('ゴミ出し日の設定').click();
      await page.getByTestId('calendar-trash-label-input').fill('燃えるゴミ');
      await page.getByTestId('calendar-trash-weekday').filter({ hasText: '火' }).click();
      await page.getByTestId('calendar-trash-add').click();

      await expect(page.getByTestId('calendar-trash-today')).toHaveText('燃えるゴミ');
      await expect(page.getByTestId('calendar-trash-tomorrow')).toHaveText('なし');

      await page.getByTestId('calendar-trash-label-input').fill('資源ごみ');
      await page.getByTestId('calendar-trash-weekday').filter({ hasText: '水' }).click();
      await page.getByTestId('calendar-trash-add').click();

      await expect(page.getByTestId('calendar-trash-tomorrow')).toHaveText('資源ごみ');
      await expectMobileFriendly(page);
    });

    test('同じ曜日に複数の区分を登録すると両方表示される', async ({ page }) => {
      await page.getByText('ゴミ出し日の設定').click();

      await page.getByTestId('calendar-trash-label-input').fill('燃えるゴミ');
      await page.getByTestId('calendar-trash-weekday').filter({ hasText: '火' }).click();
      await page.getByTestId('calendar-trash-add').click();

      await page.getByTestId('calendar-trash-label-input').fill('粗大ごみ');
      await page.getByTestId('calendar-trash-weekday').filter({ hasText: '火' }).click();
      await page.getByTestId('calendar-trash-add').click();

      await expect(page.getByTestId('calendar-trash-today')).toHaveText('燃えるゴミ・粗大ごみ');
    });

    test('削除できる', async ({ page }) => {
      await page.getByText('ゴミ出し日の設定').click();
      await page.getByTestId('calendar-trash-label-input').fill('燃えるゴミ');
      await page.getByTestId('calendar-trash-weekday').filter({ hasText: '火' }).click();
      await page.getByTestId('calendar-trash-add').click();

      await expect(page.getByTestId('calendar-trash-item')).toHaveCount(1);
      await page.getByTestId('calendar-trash-remove').click();

      await expect(page.getByTestId('calendar-trash-item')).toHaveCount(0);
      await expect(page.getByTestId('calendar-trash-card')).toHaveCount(0);
    });

    test('リロードしても残る', async ({ page }) => {
      await page.getByText('ゴミ出し日の設定').click();
      await page.getByTestId('calendar-trash-label-input').fill('燃えるゴミ');
      await page.getByTestId('calendar-trash-weekday').filter({ hasText: '火' }).click();
      await page.getByTestId('calendar-trash-add').click();

      await page.reload();

      await expect(page.getByTestId('calendar-trash-today')).toHaveText('燃えるゴミ');
    });
  });
});
