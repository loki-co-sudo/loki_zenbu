import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import pkg from './package.json' with { type: 'json' };

export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  plugins: [
    react(),
    VitePWA({
      // 'prompt': 新しいバージョンを検知しても即座には適用せず、ユーザーが
      // 「更新する」を押すまで待つ(UpdateToast.tsx)。開きっぱなしのタブが
      // 気づかないうちに新しい Service Worker へ切り替わり、旧ビルドの JS が
      // 存在しないハッシュ付きチャンクを要求して失敗する事故(ADR-0014)を防ぐ。
      registerType: 'prompt',
      // 自動生成される登録スクリプトの代わりに UpdateToast.tsx から
      // `virtual:pwa-register/react` の `useRegisterSW()` を直接使う。
      injectRegister: null,
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Loki Zenbu',
        short_name: 'Zenbu',
        description: '日常づかいの道具を全部ひとまとめにしたツールボックス',
        lang: 'ja',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#ffffff',
        theme_color: '#ffffff',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,mp3}'],
        cleanupOutdatedCaches: true,
        // 初回インストール時、登録した直後の(まだ SW に制御されていない)タブも
        // 即座にコントロール下に置く。これが無いと、初回訪問後すぐにオフラインで
        // リロードした場合に「まだこのタブは誰にも制御されていない」ため
        // オフライン表示に失敗することがある。`skipWaiting` とは別物で、
        // 更新時の待機(registerType: 'prompt')には影響しない。
        clientsClaim: true,
      },
      devOptions: {
        // dev では SW を無効にする。有効だと HMR とキャッシュが噛み合わず、
        // 「直したのに反映されない」という偽の不具合を生むため。
        enabled: false,
      },
    }),
  ],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    css: true,
  },
});
