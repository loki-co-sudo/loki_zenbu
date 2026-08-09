import { useEffect, useRef } from 'react';
import { getAdsConfig } from './adsConfig';
import styles from './AdBanner.module.css';

/**
 * ホーム画面の一番下だけに出す、控えめな Google AdSense 広告(ADR-0037)。
 * `adsConfig` が `null`(= Slot ID 未設定)の間は何も描画せず、広告リクエストも送らない。
 * ライブラリ自体(サイト確認スクリプト)は `index.html` で読み込み済みなので、
 * ここでは `<ins>` タグを出して広告リクエストを1回だけ発行するだけでよい。
 * オフライン時はリクエストを試みない(オフラインPWAの前提を崩さない)。
 * 「目立たない」は「隠す」ではないため、AdSenseの表示ポリシーに沿って
 * 小さく「広告」ラベルを添える(ラベル無しの広告はポリシー違反になりうる)。
 */
declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

const adsConfig = getAdsConfig();

export function AdBanner() {
  const pushedRef = useRef(false);

  useEffect(() => {
    if (!adsConfig || !navigator.onLine || pushedRef.current) return;
    pushedRef.current = true;
    try {
      (window.adsbygoogle = window.adsbygoogle ?? []).push({});
    } catch {
      // 広告リクエストの失敗でアプリ本体を落とさない。
    }
  }, []);

  if (!adsConfig) return null;

  return (
    <div className={styles.adSlot} data-testid="ad-banner">
      <span className={styles.adLabel}>広告</span>
      <ins
        className={`adsbygoogle ${styles.ins}`}
        style={{ display: 'block' }}
        data-ad-client={adsConfig.clientId}
        data-ad-slot={adsConfig.slotId}
        data-ad-format="auto"
        data-full-width-responsive="true"
      />
    </div>
  );
}
