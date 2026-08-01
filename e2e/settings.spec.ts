import { expect, test } from '@playwright/test';
import { expectMobileFriendly } from './helpers/mobile';
import { SECRETS } from '../src/shared/secrets/secrets';

test.describe('設定', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/settings');
  });

  test('外観・データ・隠し要素の各セクションが出て、スマホで壊れていない', async ({ page }) => {
    await expect(page.getByRole('heading', { name: '設定' })).toBeVisible();
    await expect(page.getByRole('radiogroup', { name: '外観' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'バックアップを書き出す' })).toBeVisible();
    await expectMobileFriendly(page);
  });

  test('見つけた隠し要素: 未発見は???、件数が表示される', async ({ page }) => {
    // SECRETS の件数はフェーズ7のタスクが進むたびに増えるため、ハードコードせず
    // アプリ側の定義(src/shared/secrets/secrets.ts)から直接参照する。
    await expect(page.getByTestId('secrets-progress')).toHaveText(`0 / ${SECRETS.length} 発見`);
    await expect(page.getByTestId('secret-row').first()).toHaveText('???');
  });

  test('変身: 外観の見出しを長押しするとロゴが数秒だけ別バージョンになり、自動で戻る(T-703)', async ({ page }) => {
    await page.getByTestId('appearance-title').click({ delay: 700 });

    await page.getByRole('link', { name: 'ホーム' }).click();
    await expect(page.getByTestId('home-logo')).toHaveText('ウトガルザ・ロキぜんぶ');

    // 「変身」の行が発見済み表示(???ではなく名前)になっていることを確認する。
    // 集計件数は同じ画面遷移でT-702(化けの皮)も低確率で偶発的に発見されうる
    // ため、アサーションには使わない(flakyになる)。
    await page.getByRole('link', { name: '設定' }).click();
    await expect(page.getByText('変身', { exact: true })).toBeVisible();

    // 5秒(TRANSFORM_DURATION_MS)経つと自動で元に戻る。
    await page.getByRole('link', { name: 'ホーム' }).click();
    await expect(page.getByTestId('home-logo')).toHaveText('ぜんぶ', { timeout: 8000 });
  });

  test('変身: 短いタップでは発動しない', async ({ page }) => {
    await page.getByTestId('appearance-title').click();

    await page.getByRole('link', { name: 'ホーム' }).click();
    await expect(page.getByTestId('home-logo')).toHaveText('ぜんぶ');
  });

  test('化かし合い: バージョン表記を素早く3回タップするとダーク/ライトが切り替わる(T-704)', async ({ page }) => {
    await page.getByRole('radio', { name: 'ライト' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

    const version = page.getByTestId('version-text');
    for (let i = 0; i < 3; i++) await version.click();

    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  });

  test('化かし合い: ゆっくり3回タップしても切り替わらない', async ({ page }) => {
    await page.getByRole('radio', { name: 'ライト' }).click();

    const version = page.getByTestId('version-text');
    await version.click();
    await page.waitForTimeout(1400);
    await version.click();
    await version.click();

    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  });
});
