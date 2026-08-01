import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { bindThemeToDocument } from './app/theme';
import { bindTransformModeToDocument } from './shared/secrets/transformMode';
import { bindShakeDetector } from './shared/secrets/shakeDetector';
import './shared/styles/global.css';

bindThemeToDocument();
bindTransformModeToDocument();
bindShakeDetector();

/**
 * デプロイ直後、PWA が古いビルドの JS を実行したまま「まだ開いていないツール」を
 * 開くと、そのツールの遅延読み込みチャンクがビルドごとに変わるハッシュ名のせいで
 * サーバー上に見つからず失敗する。Vite がこの失敗時に発火するイベントを拾って
 * 1回だけ再読み込みし、最新ビルドを取り直させて自己修復する（ADR-0014）。
 */
window.addEventListener('vite:preloadError', () => {
  window.location.reload();
});

const root = document.getElementById('root');
if (!root) throw new Error('#root が見つかりません');

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
