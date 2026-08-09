/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />
/// <reference types="vite-plugin-pwa/react" />

/** vite.config.ts の define で package.json の version が埋め込まれる。 */
declare const __APP_VERSION__: string;

/** AdSense(ADR-0037)。未設定なら `shared/ads/adsConfig.ts` が広告を出さない。 */
interface ImportMetaEnv {
  readonly VITE_ADSENSE_SLOT_ID?: string;
}
