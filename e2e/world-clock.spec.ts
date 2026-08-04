import { expect, test } from '@playwright/test';
import { expectMobileFriendly } from './helpers/mobile';
import { DRAG_SENSITIVITY } from '../src/features/world-clock/globeGeometry';

test.describe('世界時計', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/t/world-clock');
  });

  test('3D地球儀が表示され、タップすると都市名と時刻が出る(T-820)', async ({ page }) => {
    const globe = page.getByTestId('world-globe');
    await expect(globe).toBeVisible();

    const box = await globe.boundingBox();
    if (!box) throw new Error('boundingBox が取れない');
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;

    await page.mouse.click(cx, cy);

    // タップ位置は現在の回転次第でどの都市になるかは変わるので、
    // 「都市名 ・ HH:MM」という形式が出ることだけを検証する。
    await expect(page.getByTestId('world-globe-tap-result')).toHaveText(/^.+ ・ \d{2}:\d{2}$/);
    await expectMobileFriendly(page);
  });

  test('横にスワイプすると地球儀が回転し、タップした位置の都市が変わりうる(T-820)', async ({ page }) => {
    // 回転の角度(ラジアン) = 移動px × DRAG_SENSITIVITY(globeGeometry.ts、実装と共有)。
    // ちょうど90度(π/2)ぶんだけ回す。360度の倍数に近いと、たまたま同じ都市の
    // 判定域に戻ってきてしまいテストが不安定になるため、半端な角度を狙う。
    const targetRadians = Math.PI / 2;
    const dragDistancePx = targetRadians / DRAG_SENSITIVITY;

    const globe = page.getByTestId('world-globe');
    const box = await globe.boundingBox();
    if (!box) throw new Error('boundingBox が取れない');
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;

    await page.mouse.click(cx, cy);
    const before = await page.getByTestId('world-globe-tap-result').textContent();

    await page.mouse.move(cx, cy);
    await page.mouse.down();
    const steps = 12;
    for (let i = 1; i <= steps; i++) {
      await page.mouse.move(cx + (dragDistancePx * i) / steps, cy);
    }
    await page.mouse.up();

    await page.mouse.click(cx, cy);
    const after = await page.getByTestId('world-globe-tap-result').textContent();

    expect(after).not.toBe(before);
  });

  test('最初から主要5都市が既定で表示されている', async ({ page }) => {
    const cards = page.getByTestId('world-clock-card');
    await expect(cards).toHaveCount(5);
    await expect(cards.filter({ hasText: 'Tokyo' })).toHaveCount(1);
    await expect(cards.filter({ hasText: 'New York' })).toHaveCount(1);
    await expect(cards.filter({ hasText: 'London' })).toHaveCount(1);
    await expect(cards.filter({ hasText: 'Paris' })).toHaveCount(1);
    await expect(cards.filter({ hasText: 'Sydney' })).toHaveCount(1);
    await expect(page.getByTestId('world-clock-time').first()).toBeVisible();
    await expectMobileFriendly(page);
  });

  test('検索して追加すると一覧に表示される', async ({ page }) => {
    // 検索欄はスクリーンリーダー用のラベルが付いている(T-604)。既定に無い都市で検証する。
    await page.getByLabel('都市を検索').fill('Seoul');
    await page.getByText('Seoul', { exact: true }).click();

    const card = page.getByTestId('world-clock-card').filter({ hasText: 'Seoul' });
    await expect(card).toHaveCount(1);
    await expect(card.getByTestId('world-clock-time')).toBeVisible();
    await expectMobileFriendly(page);
  });

  test('追加すると検索欄がクリアされ、同じ都市は候補から消える', async ({ page }) => {
    await page.getByTestId('world-clock-search').fill('Seoul');
    await page.getByText('Seoul', { exact: true }).click();
    await expect(page.getByTestId('world-clock-search')).toHaveValue('');

    await page.getByTestId('world-clock-search').fill('Seoul');
    await expect(page.getByTestId('world-clock-results')).toHaveCount(0);
  });

  test('追加した都市は並べ替え・削除ができる', async ({ page }) => {
    await page.getByTestId('world-clock-search').fill('Seoul');
    await page.getByText('Seoul', { exact: true }).click();

    const cards = page.getByTestId('world-clock-card');
    await expect(cards).toHaveCount(6); // 既定5都市 + 追加1件
    await expect(cards.last()).toContainText('Seoul');

    // 末尾から1つ上(既定最後のSydneyの手前)へ移動する
    await page.getByRole('button', { name: 'Seoul を上へ' }).click();
    await expect(cards.nth(4)).toContainText('Seoul');

    await page.getByRole('button', { name: 'Seoul を削除' }).click();
    await expect(cards).toHaveCount(5);
    await expectMobileFriendly(page);
  });

  test('追加した都市はリロードしても残る', async ({ page }) => {
    await page.getByTestId('world-clock-search').fill('Seoul');
    await page.getByText('Seoul', { exact: true }).click();

    await page.reload();

    const cards = page.getByTestId('world-clock-card');
    await expect(cards).toHaveCount(6); // 既定5都市 + 追加1件
    await expect(cards.filter({ hasText: 'Seoul' })).toHaveCount(1);
  });

  test('ヨルムンガンド: 時差の異なる都市を24種類登録すると発見される(T-706)', async ({ page }) => {
    // -11〜+12(切り捨て)の24通りを1つずつカバーする、夏時間の無い都市を選んでいる
    // (日付に依存せず毎回同じ結果になるようにするため)。
    // Asia/Tokyo は既定5都市に含まれるため、代わりに同じ+9・夏時間無しの Asia/Seoul を使う。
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
      'Asia/Seoul',
      'Australia/Brisbane',
      'Pacific/Guadalcanal',
      'Pacific/Tarawa',
    ];

    // ハイドレーション完了後、既定5都市が並ぶまで待ってから基準件数として数える。
    await expect(page.getByTestId('world-clock-card')).toHaveCount(5);
    const initialCount = await page.getByTestId('world-clock-card').count();

    for (const zone of zones) {
      // 検索欄はアンダースコアではなく空白で入力するのが自然な使い方
      // (`searchTimeZones` はクエリ側の "_" を空白に変換しないため、
      // ゾーンIDをそのまま検索語にすると一致しない)。
      const query = (zone.split('/').pop() ?? zone).replace(/_/g, ' ');
      await page.getByTestId('world-clock-search').fill(query);
      await page.getByText(zone, { exact: true }).click();
    }
    await expect(page.getByTestId('world-clock-card')).toHaveCount(initialCount + zones.length);

    await page.getByRole('link', { name: '設定' }).click();
    await page.getByTestId('secrets-page-link').click();
    await expect(page.getByText('ヨルムンガンド', { exact: true })).toBeVisible();
  });
});
