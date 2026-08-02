import { expect, test } from '@playwright/test';
import { expectMobileFriendly } from './helpers/mobile';

test.describe('世界時計', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/t/world-clock');
  });

  test('最初は空で、案内が出ている', async ({ page }) => {
    await expect(page.getByText('都市はまだありません')).toBeVisible();
    await expectMobileFriendly(page);
  });

  test('検索して追加すると一覧に表示される', async ({ page }) => {
    // 検索欄はスクリーンリーダー用のラベルが付いている(T-604)。
    await page.getByLabel('都市を検索').fill('New York');
    await page.getByText('New York', { exact: true }).click();

    const card = page.getByTestId('world-clock-card');
    await expect(card).toHaveCount(1);
    await expect(card.getByText('New York')).toBeVisible();
    await expect(page.getByTestId('world-clock-time')).toBeVisible();
    await expectMobileFriendly(page);
  });

  test('追加すると検索欄がクリアされ、同じ都市は候補から消える', async ({ page }) => {
    await page.getByTestId('world-clock-search').fill('Tokyo');
    await page.getByText('Tokyo', { exact: true }).click();
    await expect(page.getByTestId('world-clock-search')).toHaveValue('');

    await page.getByTestId('world-clock-search').fill('Tokyo');
    await expect(page.getByTestId('world-clock-results')).toHaveCount(0);
  });

  test('複数追加すると並べ替え・削除ができる', async ({ page }) => {
    await page.getByTestId('world-clock-search').fill('Tokyo');
    await page.getByText('Tokyo', { exact: true }).click();
    await page.getByTestId('world-clock-search').fill('London');
    await page.getByText('London', { exact: true }).click();

    const cards = page.getByTestId('world-clock-card');
    await expect(cards).toHaveCount(2);
    await expect(cards.first().getByText('Tokyo')).toBeVisible();

    await page.getByRole('button', { name: 'Tokyo を下へ' }).click();
    await expect(cards.first().getByText('London')).toBeVisible();

    await page.getByRole('button', { name: 'Tokyo を削除' }).click();
    await expect(cards).toHaveCount(1);
    await expect(cards.first().getByText('London')).toBeVisible();
    await expectMobileFriendly(page);
  });

  test('リロードしても都市が残る', async ({ page }) => {
    await page.getByTestId('world-clock-search').fill('Tokyo');
    await page.getByText('Tokyo', { exact: true }).click();

    await page.reload();

    await expect(page.getByTestId('world-clock-card')).toHaveCount(1);
    await expect(page.getByTestId('world-clock-card').getByText('Tokyo')).toBeVisible();
  });

  test('ヨルムンガンド: 時差の異なる都市を24種類登録すると発見される(T-706)', async ({ page }) => {
    // -11〜+12(切り捨て)の24通りを1つずつカバーする、夏時間の無い都市を選んでいる
    // (日付に依存せず毎回同じ結果になるようにするため)。
    const zones = [
      'Pacific/Pago_Pago',
      'Pacific/Honolulu',
      'Pacific/Gambier',
      'Pacific/Pitcairn',
      'America/Phoenix',
      'America/Regina',
      'America/Bogota',
      'America/Puerto_Rico',
      'America/Buenos_Aires',
      'America/Noronha',
      'Atlantic/Cape_Verde',
      'Africa/Abidjan',
      'Africa/Lagos',
      'Africa/Johannesburg',
      'Africa/Nairobi',
      'Asia/Dubai',
      'Asia/Karachi',
      'Asia/Dhaka',
      'Asia/Bangkok',
      'Asia/Shanghai',
      'Asia/Tokyo',
      'Australia/Brisbane',
      'Pacific/Guadalcanal',
      'Pacific/Tarawa',
    ];

    for (const zone of zones) {
      // 検索欄はアンダースコアではなく空白で入力するのが自然な使い方
      // (`searchTimeZones` はクエリ側の "_" を空白に変換しないため、
      // ゾーンIDをそのまま検索語にすると一致しない)。
      const query = (zone.split('/').pop() ?? zone).replace(/_/g, ' ');
      await page.getByTestId('world-clock-search').fill(query);
      await page.getByText(zone, { exact: true }).click();
    }
    await expect(page.getByTestId('world-clock-card')).toHaveCount(zones.length);

    await page.getByRole('link', { name: '設定' }).click();
    await expect(page.getByText('ヨルムンガンド', { exact: true })).toBeVisible();
  });
});
