import { expect, test } from '@playwright/test';

/**
 * 「PWA として本当にインストールできるか」の最低条件を機械的に確かめる。
 * manifest とアイコンが欠けても画面上は正常に見えてしまうため、ここで守る。
 */
test.describe('PWA としての要件', () => {
  test('manifest が配信され、必要な項目が揃っている', async ({ page, request }) => {
    await page.goto('/');

    const href = await page.locator('link[rel="manifest"]').getAttribute('href');
    expect(href, 'manifest の <link> が無い').toBeTruthy();

    const res = await request.get(new URL(href!, 'http://127.0.0.1:4173').toString());
    expect(res.ok()).toBe(true);

    const manifest = (await res.json()) as {
      name?: string;
      short_name?: string;
      start_url?: string;
      display?: string;
      icons?: { src: string; sizes: string; purpose?: string }[];
    };

    expect(manifest.name).toBeTruthy();
    expect(manifest.short_name).toBeTruthy();
    expect(manifest.display).toBe('standalone');
    expect(manifest.start_url).toBeTruthy();

    const sizes = (manifest.icons ?? []).map((i) => i.sizes);
    expect(sizes, '192x192 のアイコンが必要').toContain('192x192');
    expect(sizes, '512x512 のアイコンが必要').toContain('512x512');
    expect(
      (manifest.icons ?? []).some((i) => i.purpose?.includes('maskable')),
      'Android のホーム画面用に maskable アイコンが必要',
    ).toBe(true);
  });

  test('アイコンが実際に取得できる', async ({ request }) => {
    for (const path of ['/pwa-192.png', '/pwa-512.png', '/pwa-maskable-512.png', '/favicon.svg']) {
      const res = await request.get(`http://127.0.0.1:4173${path}`);
      expect(res.ok(), `${path} が 404`).toBe(true);
    }
  });

  test('Service Worker が登録される（オフラインで開けるための前提）', async ({ page }) => {
    await page.goto('/');
    // `virtual:pwa-register/react` の登録は UpdateToast のマウント後(useEffect)に
    // 走るため、`goto` 直後の1回きりの確認だと間に合わないことがある。ポーリングで待つ。
    await page.waitForFunction(async () => {
      if (!('serviceWorker' in navigator)) return false;
      const reg = await navigator.serviceWorker.getRegistration();
      return Boolean(reg);
    });
  });

  test('オフラインでもアプリが開ける', async ({ page, context }) => {
    // Service Worker のプリキャッシュが効くまで、一度オンラインで開いておく。
    await page.goto('/');
    // `reg.active` になった直後はまだこのタブが Service Worker に制御されていない
    // (`clientsClaim: true` の反映には一呼吸ある)。`navigator.serviceWorker.controller`
    // まで確認しないと、次のオフラインリロードがネットワークに直行して失敗する。
    await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));

    await context.setOffline(true);
    try {
      await page.reload();
      await expect(page.getByRole('heading', { name: 'Zenbu' })).toBeVisible();
    } finally {
      await context.setOffline(false);
    }
  });

  test('iOS 用のメタタグが入っている', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('meta[name="apple-mobile-web-app-capable"]')).toHaveAttribute(
      'content',
      'yes',
    );
    await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveCount(1);
    await expect(page.locator('meta[name="viewport"]')).toHaveAttribute(
      'content',
      /viewport-fit=cover/,
    );
  });
});
