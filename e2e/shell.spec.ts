import { expect, test } from '@playwright/test';
import { expectMobileFriendly } from './helpers/mobile';
import { SECRETS } from '../src/shared/secrets/secrets';

test.describe('アプリの土台', () => {
  test('ホームが開き、ツールが並び、スマホで崩れていない', async ({ page }) => {
    await page.goto('/');

    await expect(page.getByRole('heading', { name: 'ぜんぶ' })).toBeVisible();
    await expect(page.getByTestId('tool-grid').first()).toBeVisible();
    await expect(page.locator('[data-tool="stopwatch"]')).toBeVisible();

    await expectMobileFriendly(page);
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
    await expect(page.getByRole('heading', { name: 'ぜんぶ' })).toBeVisible();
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
    await expect(page.getByRole('heading', { name: 'ぜんぶ' })).toBeVisible();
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

  test('長押しドラッグでツールの並び順を変更でき、リロードしても保たれる(T-602)', async ({ page }) => {
    await page.goto('/');
    const grid = page.getByTestId('tool-grid').first();

    const idsBefore = await grid
      .locator('[data-tool]')
      .evaluateAll((els) => els.map((el) => el.getAttribute('data-tool')));
    expect(idsBefore.length).toBeGreaterThanOrEqual(3);

    const handles = grid.getByTestId('tool-drag-handle');
    const firstBox = await handles.nth(0).boundingBox();
    const thirdBox = await handles.nth(2).boundingBox();
    if (!firstBox || !thirdBox) throw new Error('boundingBox が取れない');

    const startX = firstBox.x + firstBox.width / 2;
    const startY = firstBox.y + firstBox.height / 2;
    const endX = thirdBox.x + thirdBox.width / 2;
    const endY = thirdBox.y + thirdBox.height / 2;

    // グリッドはDOM順で自動配置されるため、ドラッグ中に順序が変わるたびに
    // 各タイルの画面位置も入れ替わる。中間地点を経由すると経由先で先に
    // 並べ替わってしまい狙った位置に届かなくなるため、1回のジャンプで
    // 目的地(3番目のタイルの元の位置)まで直接動かす。
    await page.mouse.move(startX, startY);
    await page.mouse.down();
    await page.waitForTimeout(500); // 長押しのしきい値(400ms)を超えるまで待つ
    await page.mouse.move(endX, endY);
    await page.mouse.up();

    const idsAfterDrag = await grid
      .locator('[data-tool]')
      .evaluateAll((els) => els.map((el) => el.getAttribute('data-tool')));
    expect(idsAfterDrag[2]).toBe(idsBefore[0]);
    expect(idsAfterDrag).not.toEqual(idsBefore);
    await expectMobileFriendly(page);

    await page.reload();
    const idsAfterReload = await grid
      .locator('[data-tool]')
      .evaluateAll((els) => els.map((el) => el.getAttribute('data-tool')));
    expect(idsAfterReload).toEqual(idsAfterDrag);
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
    // 定義(src/shared/secrets/secrets.ts)から直接参照する。
    await page.getByRole('link', { name: '設定' }).click();
    await expect(page.getByTestId('secrets-progress')).toHaveText(`2 / ${SECRETS.length} 発見`);
  });

  test('4月1日限定演出: ロゴとテーマカラーが「変身」と同じ姿になる(T-709)', async ({ page }) => {
    await page.clock.install({ time: new Date(2026, 3, 1, 12, 0) });
    await page.goto('/');

    await expect(page.getByTestId('home-logo')).toHaveText('ウトガルザ・ロキぜんぶ');
    await expect(page.locator('html')).toHaveAttribute('data-transform', 'true');

    await page.getByRole('link', { name: '設定' }).click();
    await expect(page.getByText('ラグナロク前夜', { exact: true })).toBeVisible();
  });

  test('4月1日以外は普段どおりのロゴのまま', async ({ page }) => {
    await page.clock.install({ time: new Date(2026, 3, 2, 12, 0) });
    await page.goto('/');

    await expect(page.getByTestId('home-logo')).toHaveText('ぜんぶ');
    await expect(page.locator('html')).not.toHaveAttribute('data-transform', 'true');
  });
});
