import { defineConfig, devices } from '@playwright/test';

/**
 * E2E は「スマホ実寸で本当に使えるか」を機械的に確かめるための装置。
 * AI エージェントが自分で見た目と操作感を検証できるよう、iPhone 相当の
 * ビューポートを既定にしている。ここを PC 幅にしないこと。
 */
export default defineConfig({
  testDir: './e2e',
  outputDir: './e2e/.results',
  snapshotDir: './e2e/__screenshots__',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  // CI では 1 並列に落とす（ローカルは Playwright の既定に任せる）
  ...(process.env.CI ? { workers: 1 } : {}),
  reporter: [['list'], ['html', { outputFolder: './e2e/.report', open: 'never' }]],
  timeout: 30_000,
  expect: { timeout: 5_000 },

  use: {
    baseURL: 'http://127.0.0.1:4173',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    locale: 'ja-JP',
    timezoneId: 'Asia/Tokyo',
  },

  projects: [
    {
      // 既定のターゲット。iOS 優先方針に合わせた小さめの縦画面。
      //
      // エンジンは Chromium に固定している。iPhone 13 の device 定義は本来 WebKit を
      // 使うが、WebKit の実行には root 権限でのシステムライブラリ導入が要り、
      // 自動ループが sudo で止まってしまうため。
      // ビューポート・DPR・タッチ操作は iPhone のままなので、レイアウト崩れと
      // タップ領域（この検証の主目的）はこれで検出できる。
      // Safari 固有の挙動を見たいときは下の 'iphone-safari' を使う。
      name: 'iphone',
      use: { ...devices['iPhone 13'], browserName: 'chromium' },
    },
    {
      // Android 側の回帰用。ビューポートが一回り大きいので折返し崩れを拾える。
      name: 'android',
      use: { ...devices['Pixel 7'] },
    },
    // 本物の WebKit で iOS 固有のバグを見るための任意プロジェクト。
    // 事前に一度だけ: sudo npx playwright install-deps webkit
    // 実行:            PW_WEBKIT=1 npm run e2e
    ...(process.env.PW_WEBKIT
      ? [{ name: 'iphone-safari', use: { ...devices['iPhone 13'] } }]
      : []),
  ],

  webServer: {
    command: 'npm run build && npm run preview',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
});
