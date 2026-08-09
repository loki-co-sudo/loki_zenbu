/**
 * Google AdSense の設定(ADR-0037: CLAUDE.md 守ることリスト7の明示的な例外)。
 *
 * Client ID はユーザーから2026-08-10に実際の値を受け取り、`index.html` の
 * サイト確認スクリプトにも直接書き込んだ(Publisher IDはどのページのHTML
 * ソースにも載る公開情報であり、秘密の認証情報ではないため、コード直書きで問題ない)。
 * 一方 Slot ID(広告ユニットID)はまだ無い(AdSenseの審査が通り、ダッシュボードで
 * ユニットを作成しないと発行されない)。**Slot ID が無い間は `AdBanner` は
 * 何も描画しない・広告リクエストも送らない**(サイト確認スクリプト自体は
 * `index.html` で読み込まれているが、それだけでは広告は出ない)。
 */
const ADSENSE_CLIENT_ID = 'ca-pub-3229305142182704';

export type AdsConfig = { clientId: string; slotId: string };

export function resolveAdsConfig(
  clientId: string | undefined,
  slotId: string | undefined,
): AdsConfig | null {
  if (!clientId || !slotId) return null;
  return { clientId, slotId };
}

export function getAdsConfig(): AdsConfig | null {
  return resolveAdsConfig(ADSENSE_CLIENT_ID, import.meta.env.VITE_ADSENSE_SLOT_ID);
}
