import { expect, test } from '@playwright/test';
import { expectMobileFriendly } from './helpers/mobile';
import { SECRETS } from '../src/shared/secrets/secrets';

test.describe('アプリの土台', () => {
  test('ホームが開き、ツールが並び、スマホで崩れていない', async ({ page }) => {
    await page.goto('/');

    await expect(page.getByRole('heading', { name: 'Zenbu' })).toBeVisible();
    await expect(page.getByTestId('tool-grid').first()).toBeVisible();
    await expect(page.locator('[data-tool="stopwatch"]')).toBeVisible();

    await expectMobileFriendly(page);
  });

  test('AdSenseのSlot IDが未設定の既定状態では、広告枠が一切描画されない(ADR-0037)', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByTestId('ad-banner')).toHaveCount(0);
  });

  test('タブバーで3つの画面を行き来できる', async ({ page }) => {
    await page.goto('/');

    await page.getByRole('link', { name: 'お気に入り' }).click();
    await expect(page.getByRole('heading', { name: 'お気に入り' })).toBeVisible();
    await expectMobileFriendly(page);

    await page.getByRole('link', { name: '設定' }).click();
    await expect(page.getByRole('heading', { name: '設定' })).toBeVisible();
    await expectMobileFriendly(page);

    await page.getByRole('link', { name: 'ホーム' }).click();
    await expect(page.getByRole('heading', { name: 'Zenbu' })).toBeVisible();
  });

  test('検索でツールを絞り込める', async ({ page }) => {
    await page.goto('/');

    await page.getByLabel('ツールを探す').fill('でんたく');
    await expect(page.locator('[data-tool="calculator"]')).toBeVisible();
    await expect(page.locator('[data-tool="stopwatch"]')).toHaveCount(0);
  });

  test('ツールを開いて戻れる', async ({ page }) => {
    await page.goto('/');
    await page.locator('[data-tool="stopwatch"]').click();
    await expect(page).toHaveURL(/\/t\/stopwatch$/);

    await page.getByLabel('戻る').click();
    await expect(page.getByRole('heading', { name: 'Zenbu' })).toBeVisible();
  });

  test('お気に入りに追加すると お気に入りタブに出る', async ({ page }) => {
    await page.goto('/t/stopwatch');
    await page.getByLabel('お気に入りに追加').click();

    await page.getByRole('link', { name: 'お気に入り' }).click();
    await expect(page.locator('[data-tool="stopwatch"]')).toBeVisible();
  });

  test('存在しないツールでも落ちない', async ({ page }) => {
    await page.goto('/t/nonexistent-tool');
    await expect(page.getByText('このツールはまだありません')).toBeVisible();
  });

  test('ロゴを5回連続タップすると裏メニューが開く(T-701)', async ({ page }) => {
    await page.goto('/');
    const logo = page.getByTestId('home-logo');
    for (let i = 0; i < 5; i++) await logo.click();

    await expect(page.getByTestId('hidden-menu')).toBeVisible();
    await expectMobileFriendly(page);

    // 隠し要素が増えて一覧が画面より縦に長くなっても、タイトル・最初の行・
    // 閉じるボタンが画面内に収まっている(一覧だけが内部スクロールする)ことを確認する。
    await expect(page.getByText('いたずら設定')).toBeInViewport();
    await expect(page.getByTestId('hidden-menu-toggle-hidden-menu')).toBeInViewport();
    await expect(page.getByTestId('hidden-menu-close')).toBeInViewport();

    await page.getByTestId('hidden-menu-close').click();
    await expect(page.getByTestId('hidden-menu')).toBeHidden();
  });

  test('ゆっくり5回タップしても(2秒を超えると)裏メニューは開かない', async ({ page }) => {
    await page.goto('/');
    const logo = page.getByTestId('home-logo');
    for (let i = 0; i < 3; i++) await logo.click();
    await page.waitForTimeout(2200);
    for (let i = 0; i < 2; i++) await logo.click();

    await expect(page.getByTestId('hidden-menu')).toBeHidden();
  });

  test('化けの皮: 発生確率を100%にすると必ず発見される(T-702)', async ({ page }) => {
    await page.goto('/');
    const logo = page.getByTestId('home-logo');
    for (let i = 0; i < 5; i++) await logo.click();
    await page.getByTestId('hidden-menu-trickster-icon-chance').fill('100');
    await page.getByTestId('hidden-menu-close').click();

    // フルリロードはしない: 確率設定はすでにメモリ上のストアに反映されているので、
    // 画面遷移でツール一覧を再マウントさせるだけでよい
    // (リロードするとハイドレーション待ちの間だけ既定値(1%)で判定されるレースが起きうる)。
    await page.getByRole('link', { name: '設定' }).click();
    await page.getByRole('link', { name: 'ホーム' }).click();

    // 裏メニューを開いた時点で「裏メニュー」も発見済みになっているため2件。
    // 総数はフェーズ7のタスクが進むたびに増えるため、ハードコードせずアプリ側の
    // 定義(src/shared/secrets/secrets.ts)から直接参照する。設定画面の
    // 「見つけた隠し要素」リンクにも件数バッジが出るので、そこで確認する
    // (専用画面 `/secrets` への遷移そのものは `e2e/settings.spec.ts` で確認済み)。
    await page.getByRole('link', { name: '設定' }).click();
    await expect(page.getByTestId('secrets-page-link')).toContainText(`2 / ${SECRETS.length}`);
  });

  test('4月1日限定演出: ロゴとテーマカラーが「変身」と同じ姿になる(T-709)', async ({ page }) => {
    await page.clock.install({ time: new Date(2026, 3, 1, 12, 0) });
    await page.goto('/');

    await expect(page.getByTestId('home-logo')).toHaveText('ウトガルザ・ロキぜんぶ');
    await expect(page.locator('html')).toHaveAttribute('data-transform', 'true');

    await page.getByRole('link', { name: '設定' }).click();
    await page.getByTestId('secrets-page-link').click();
    await expect(page.getByText('ラグナロク前夜', { exact: true })).toBeVisible();
  });

  test('4月1日以外は普段どおりのロゴのまま', async ({ page }) => {
    await page.clock.install({ time: new Date(2026, 3, 2, 12, 0) });
    await page.goto('/');

    await expect(page.getByTestId('home-logo')).toHaveText('Zenbu');
    await expect(page.locator('html')).not.toHaveAttribute('data-transform', 'true');
  });
});
