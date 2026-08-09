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
    await expect(page.getByTestId('secrets-page-link')).toBeVisible();
    await expect(page.getByTestId('privacy-page-link')).toBeVisible();
    await expectMobileFriendly(page);
  });

  test('プライバシーポリシー: 設定画面のリンクから専用画面に飛べる(ADR-0037)', async ({ page }) => {
    await page.getByTestId('privacy-page-link').click();
    await expect(page).toHaveURL(/\/privacy$/);
    await expect(page.getByRole('heading', { name: 'プライバシーポリシー' })).toBeVisible();
    await expect(page.getByText('外部と通信する機能')).toBeVisible();
    await expectMobileFriendly(page);
  });

  test('見つけた隠し要素: 設定画面のボタンから専用画面に飛び、未発見は???、件数が表示される', async ({ page }) => {
    await expect(page.getByTestId('secrets-page-link')).toContainText(`0 / ${SECRETS.length}`);

    await page.getByTestId('secrets-page-link').click();
    await expect(page).toHaveURL(/\/secrets$/);
    await expect(page.getByRole('heading', { name: '見つけた隠し要素' })).toBeVisible();

    // SECRETS の件数はフェーズ7のタスクが進むたびに増えるため、ハードコードせず
    // アプリ側の定義(src/shared/secrets/secrets.ts)から直接参照する。
    await expect(page.getByTestId('secrets-progress')).toHaveText(`0 / ${SECRETS.length} 発見`);
    await expect(page.getByTestId('secret-row').first()).toContainText('???');
    // 未発見でも発見難易度の★は表示される(ヒント)。
    await expect(page.getByTestId('secret-difficulty').first()).toBeVisible();
    await expectMobileFriendly(page);

    await page.getByLabel('戻る').click();
    await expect(page.getByRole('heading', { name: '設定' })).toBeVisible();
  });

  test('変身: 外観の見出しを長押しするとロゴが数秒だけ別バージョンになり、自動で戻る(T-703)', async ({ page }) => {
    await page.getByTestId('appearance-title').click({ delay: 700 });

    await page.getByRole('link', { name: 'ホーム' }).click();
    await expect(page.getByTestId('home-logo')).toHaveText('ウトガルザ・ロキぜんぶ');

    // 「変身」の行が発見済み表示(???ではなく名前)になっていることを確認する。
    // 集計件数は同じ画面遷移でT-702(化けの皮)も低確率で偶発的に発見されうる
    // ため、アサーションには使わない(flakyになる)。
    await page.getByRole('link', { name: '設定' }).click();
    await page.getByTestId('secrets-page-link').click();
    await expect(page.getByText('変身', { exact: true })).toBeVisible();

    // 5秒(TRANSFORM_DURATION_MS)経つと自動で元に戻る。
    await page.getByRole('link', { name: 'ホーム' }).click();
    await expect(page.getByTestId('home-logo')).toHaveText('Zenbu', { timeout: 8000 });
  });

  test('変身: 短いタップでは発動しない', async ({ page }) => {
    await page.getByTestId('appearance-title').click();

    await page.getByRole('link', { name: 'ホーム' }).click();
    await expect(page.getByTestId('home-logo')).toHaveText('Zenbu');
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

  test('図鑑コンプリート: 残り1つを除く全てを発見済みにすると、コンプリート演出が出る(T-717)', async ({ page }) => {
    // 全ての隠し要素を実際にプレイして発見するのは非現実的なため、永続化層
    // (idb-keyval、DB名'keyval-store'・ストア名'keyval'、既定のスキーマ)へ
    // 直接「コンプリート演出自身を除く全ID」を書き込んで再現する。
    const otherIds = SECRETS.filter((s) => s.id !== 'collection-complete').map((s) => s.id);

    await page.evaluate((ids) => {
      return new Promise<void>((resolve, reject) => {
        const req = indexedDB.open('keyval-store');
        req.onupgradeneeded = () => {
          req.result.createObjectStore('keyval');
        };
        req.onsuccess = () => {
          const db = req.result;
          const tx = db.transaction('keyval', 'readwrite');
          const store = tx.objectStore('keyval');
          const value = JSON.stringify({
            state: { discoveredIds: ids, disabledIds: [], tricksterIconChancePercent: 1 },
            version: 1,
          });
          store.put(value, 'zenbu:secrets');
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        };
        req.onerror = () => reject(req.error);
      });
    }, otherIds);

    await page.reload();
    await page.getByTestId('secrets-page-link').click();
    await expect(page.getByTestId('secrets-progress')).toHaveText(`${SECRETS.length} / ${SECRETS.length} 発見`);
    await expect(page.getByTestId('secrets-complete-banner')).toBeVisible();
    await expectMobileFriendly(page);

    // 締めの演出として「変身」を長め(8秒)に借りている。
    await page.getByRole('link', { name: 'ホーム' }).click();
    await expect(page.getByTestId('home-logo')).toHaveText('ウトガルザ・ロキぜんぶ');
  });
});
