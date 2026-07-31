#!/usr/bin/env node
/**
 * PWA アイコンを scripts/*.svg から public/*.png へ書き出す。
 *
 *   npm run icons
 *
 * ImageMagick (`magick`) が要る。デザインを変えたときだけ実行すればよく、
 * 生成物 (public/*.png) はリポジトリにコミットしておく。
 * ビルドや Vercel のデプロイでは実行されない。
 */
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');

const JOBS = [
  { src: 'icon-source.svg', out: 'pwa-192.png', size: 192 },
  { src: 'icon-source.svg', out: 'pwa-512.png', size: 512 },
  { src: 'icon-source.svg', out: 'apple-touch-icon.png', size: 180 },
  { src: 'icon-source-maskable.svg', out: 'pwa-maskable-512.png', size: 512 },
];

for (const job of JOBS) {
  execFileSync(
    'magick',
    [
      '-background',
      'none',
      '-density',
      '384',
      resolve(here, job.src),
      '-resize',
      `${job.size}x${job.size}`,
      resolve(root, 'public', job.out),
    ],
    { stdio: 'inherit' },
  );
  console.log(`✓ public/${job.out} (${job.size}px)`);
}
