import type { BillingCycle } from './subscriptionsStore';

/**
 * 主要サービスのプリセット。追加シートで名前・絵文字・課金サイクル・解約 URL を
 * 一度に流し込むためのもの。料金は各自の契約プランで違うので**持たない**
 * （古い金額を初期表示すると月額合計が静かに狂う）。
 *
 * 解約 URL の方針（ADR-0038 §6）:
 * - ヘルプ記事より、変わりにくいアカウント/支払い管理ページを優先する。
 * - **確信が持てないものは `cancelUrl: null`** にする（名前・絵文字・サイクルだけでも
 *   入力は速くなる。当てずっぽうの URL は空欄より悪い）。
 * - URL があるものには `verifiedOn`（確認した年月）を必ず添える。UI に表示して
 *   「いつ時点の情報か」を利用者が判断できるようにする。各社よく変わるので、
 *   古くなったら利用者がシートで貼り替える前提。
 */

export type PresetCategory =
  | 'ai'
  | 'learning'
  | 'devtool'
  | 'video'
  | 'music'
  | 'reading'
  | 'cloud';

export const PRESET_CATEGORY_LABEL: Record<PresetCategory, string> = {
  ai: 'AI',
  learning: '学習',
  devtool: '開発ツール',
  video: '動画',
  music: '音楽',
  reading: '読書',
  cloud: 'クラウド保存',
};

/** カテゴリの表示順。 */
export const PRESET_CATEGORY_ORDER: PresetCategory[] = [
  'ai',
  'learning',
  'devtool',
  'video',
  'music',
  'reading',
  'cloud',
];

export type SubscriptionPreset = {
  /** 安定キー。kebab-case。以後変更しない。 */
  id: string;
  name: string;
  emoji: string;
  category: PresetCategory;
  defaultCycle: BillingCycle;
  /** 解約・管理ページ。確信が持てないものは null。 */
  cancelUrl: string | null;
  /** cancelUrl を確認した年月（YYYY-MM）。cancelUrl が null なら null。 */
  verifiedOn: string | null;
  /** 検索用の別名（英語・カナなど）。 */
  keywords: string[];
};

const V = '2026-08';

export const SUBSCRIPTION_PRESETS: SubscriptionPreset[] = [
  // ---- AI ----
  {
    id: 'chatgpt-plus',
    name: 'ChatGPT Plus',
    emoji: '🤖',
    category: 'ai',
    defaultCycle: 'monthly',
    cancelUrl: 'https://help.openai.com/en/articles/7232927-how-do-i-cancel-my-chatgpt-plus-subscription',
    verifiedOn: V,
    keywords: ['openai', 'ちゃっとGPT', 'gpt'],
  },
  {
    id: 'claude-pro',
    name: 'Claude Pro',
    emoji: '🧠',
    category: 'ai',
    defaultCycle: 'monthly',
    cancelUrl: 'https://support.claude.com/en/articles/8325617-cancel-your-pro-or-max-subscription',
    verifiedOn: V,
    keywords: ['anthropic', 'クロード'],
  },
  {
    id: 'google-ai-pro',
    name: 'Google AI Pro',
    emoji: '✨',
    category: 'ai',
    defaultCycle: 'monthly',
    cancelUrl: 'https://myaccount.google.com/subscriptions',
    verifiedOn: V,
    keywords: ['gemini', 'ジェミニ', 'google one ai'],
  },
  {
    id: 'perplexity-pro',
    name: 'Perplexity Pro',
    emoji: '🔍',
    category: 'ai',
    defaultCycle: 'monthly',
    cancelUrl: 'https://www.perplexity.ai/help-center/en/articles/10354283-canceling-a-subscription',
    verifiedOn: V,
    keywords: ['パープレキシティ', 'perplexity'],
  },
  {
    id: 'github-copilot',
    name: 'GitHub Copilot',
    emoji: '🐙',
    category: 'ai',
    defaultCycle: 'monthly',
    cancelUrl: 'https://github.com/settings/billing/summary',
    verifiedOn: V,
    keywords: ['github', 'コパイロット', 'copilot'],
  },
  {
    id: 'cursor',
    name: 'Cursor',
    emoji: '🖱️',
    category: 'ai',
    defaultCycle: 'monthly',
    cancelUrl: 'https://cursor.com/dashboard/billing',
    verifiedOn: V,
    keywords: ['カーソル', 'エディタ', 'ai editor'],
  },
  {
    id: 'midjourney',
    name: 'Midjourney',
    emoji: '🎨',
    category: 'ai',
    defaultCycle: 'monthly',
    cancelUrl: null,
    verifiedOn: null,
    keywords: ['ミッドジャーニー', '画像生成'],
  },
  {
    id: 'replit',
    name: 'Replit',
    emoji: '💻',
    category: 'ai',
    defaultCycle: 'monthly',
    cancelUrl: null,
    verifiedOn: null,
    keywords: ['リプリット', 'ide'],
  },
  {
    id: 'elevenlabs',
    name: 'ElevenLabs',
    emoji: '🔊',
    category: 'ai',
    defaultCycle: 'monthly',
    cancelUrl: null,
    verifiedOn: null,
    keywords: ['イレブンラボ', '音声合成', 'tts'],
  },

  // ---- 学習 ----
  {
    id: 'udemy',
    name: 'Udemy Personal Plan',
    emoji: '🎓',
    category: 'learning',
    defaultCycle: 'monthly',
    cancelUrl: null,
    verifiedOn: null,
    keywords: ['ユーデミー', 'udemy'],
  },
  {
    id: 'oreilly',
    name: "O'Reilly",
    emoji: '🦉',
    category: 'learning',
    defaultCycle: 'monthly',
    cancelUrl: 'https://learning.oreilly.com/account/',
    verifiedOn: V,
    keywords: ['オライリー', 'safari books', 'oreilly'],
  },
  {
    id: 'frontend-masters',
    name: 'Frontend Masters',
    emoji: '🖥️',
    category: 'learning',
    defaultCycle: 'yearly',
    cancelUrl: null,
    verifiedOn: null,
    keywords: ['フロントエンドマスターズ'],
  },
  {
    id: 'coursera-plus',
    name: 'Coursera Plus',
    emoji: '📘',
    category: 'learning',
    defaultCycle: 'yearly',
    cancelUrl: 'https://www.coursera.org/account-profile',
    verifiedOn: V,
    keywords: ['コーセラ', 'coursera'],
  },
  {
    id: 'pluralsight',
    name: 'Pluralsight',
    emoji: '📗',
    category: 'learning',
    defaultCycle: 'yearly',
    cancelUrl: 'https://app.pluralsight.com/account',
    verifiedOn: V,
    keywords: ['プルーラルサイト'],
  },
  {
    id: 'linkedin-learning',
    name: 'LinkedIn Learning',
    emoji: '💼',
    category: 'learning',
    defaultCycle: 'monthly',
    cancelUrl: 'https://www.linkedin.com/premium/manage/',
    verifiedOn: V,
    keywords: ['リンクトイン', 'lynda'],
  },
  {
    id: 'progate',
    name: 'Progate',
    emoji: '🐣',
    category: 'learning',
    defaultCycle: 'monthly',
    cancelUrl: 'https://progate.com/settings',
    verifiedOn: V,
    keywords: ['プロゲート'],
  },
  {
    id: 'paiza',
    name: 'paiza ラーニング',
    emoji: '⌨️',
    category: 'learning',
    defaultCycle: 'monthly',
    cancelUrl: 'https://paiza.jp/mypage',
    verifiedOn: V,
    keywords: ['パイザ', 'paiza'],
  },
  {
    id: 'dotinstall',
    name: 'ドットインストール',
    emoji: '🎥',
    category: 'learning',
    defaultCycle: 'monthly',
    cancelUrl: null,
    verifiedOn: null,
    keywords: ['どっといんすとーる', 'dotinstall'],
  },

  // ---- 開発ツール ----
  {
    id: 'jetbrains',
    name: 'JetBrains',
    emoji: '🧰',
    category: 'devtool',
    defaultCycle: 'yearly',
    cancelUrl: 'https://account.jetbrains.com/licenses',
    verifiedOn: V,
    keywords: ['ジェットブレインズ', 'intellij', 'pycharm', 'webstorm'],
  },
  {
    id: '1password',
    name: '1Password',
    emoji: '🔐',
    category: 'devtool',
    defaultCycle: 'yearly',
    cancelUrl: null,
    verifiedOn: null,
    keywords: ['ワンパスワード', 'password manager'],
  },
  {
    id: 'notion',
    name: 'Notion',
    emoji: '📝',
    category: 'devtool',
    defaultCycle: 'monthly',
    cancelUrl: null,
    verifiedOn: null,
    keywords: ['ノーション'],
  },
  {
    id: 'figma',
    name: 'Figma',
    emoji: '🎛️',
    category: 'devtool',
    defaultCycle: 'monthly',
    cancelUrl: null,
    verifiedOn: null,
    keywords: ['フィグマ'],
  },
  {
    id: 'vercel',
    name: 'Vercel Pro',
    emoji: '🔺',
    category: 'devtool',
    defaultCycle: 'monthly',
    cancelUrl: null,
    verifiedOn: null,
    keywords: ['バーセル', 'ヴァーセル'],
  },
  {
    id: 'adobe-cc',
    name: 'Adobe Creative Cloud',
    emoji: '🅰️',
    category: 'devtool',
    defaultCycle: 'yearly',
    cancelUrl: 'https://account.adobe.com/plans',
    verifiedOn: V,
    keywords: ['アドビ', 'photoshop', 'illustrator', 'cc'],
  },
  {
    id: 'microsoft-365',
    name: 'Microsoft 365',
    emoji: '📊',
    category: 'devtool',
    defaultCycle: 'yearly',
    cancelUrl: 'https://account.microsoft.com/services',
    verifiedOn: V,
    keywords: ['マイクロソフト', 'office', 'オフィス'],
  },

  // ---- 動画 ----
  {
    id: 'netflix',
    name: 'Netflix',
    emoji: '🔴',
    category: 'video',
    defaultCycle: 'monthly',
    cancelUrl: 'https://www.netflix.com/cancelplan',
    verifiedOn: V,
    keywords: ['ネットフリックス', 'ネトフリ'],
  },
  {
    id: 'amazon-prime',
    name: 'Amazonプライム',
    emoji: '📦',
    category: 'video',
    defaultCycle: 'yearly',
    cancelUrl: 'https://www.amazon.co.jp/gp/primecentral',
    verifiedOn: V,
    keywords: ['あまぞん', 'プライムビデオ', 'prime video'],
  },
  {
    id: 'u-next',
    name: 'U-NEXT',
    emoji: '🎬',
    category: 'video',
    defaultCycle: 'monthly',
    cancelUrl: 'https://myaccount.unext.jp/',
    verifiedOn: V,
    keywords: ['ユーネクスト', 'unext'],
  },
  {
    id: 'hulu-jp',
    name: 'Hulu',
    emoji: '🟢',
    category: 'video',
    defaultCycle: 'monthly',
    cancelUrl: 'https://id.hulu.jp/account',
    verifiedOn: V,
    keywords: ['フールー', 'hulu'],
  },
  {
    id: 'disney-plus',
    name: 'Disney+',
    emoji: '🏰',
    category: 'video',
    defaultCycle: 'monthly',
    cancelUrl: 'https://www.disneyplus.com/account',
    verifiedOn: V,
    keywords: ['ディズニープラス', 'disney'],
  },
  {
    id: 'abema-premium',
    name: 'ABEMAプレミアム',
    emoji: '📺',
    category: 'video',
    defaultCycle: 'monthly',
    cancelUrl: null,
    verifiedOn: null,
    keywords: ['アベマ', 'abema'],
  },
  {
    id: 'danime',
    name: 'dアニメストア',
    emoji: '🍥',
    category: 'video',
    defaultCycle: 'monthly',
    cancelUrl: null,
    verifiedOn: null,
    keywords: ['ディーアニメ', 'アニメ', 'docomo'],
  },
  {
    id: 'lemino',
    name: 'Lemino',
    emoji: '🎞️',
    category: 'video',
    defaultCycle: 'monthly',
    cancelUrl: null,
    verifiedOn: null,
    keywords: ['レミノ', 'docomo', 'dtv'],
  },
  {
    id: 'dazn',
    name: 'DAZN',
    emoji: '⚽',
    category: 'video',
    defaultCycle: 'monthly',
    cancelUrl: 'https://www.dazn.com/account',
    verifiedOn: V,
    keywords: ['ダゾーン', 'スポーツ'],
  },
  {
    id: 'telasa',
    name: 'TELASA',
    emoji: '📱',
    category: 'video',
    defaultCycle: 'monthly',
    cancelUrl: null,
    verifiedOn: null,
    keywords: ['テラサ', 'au', 'ビデオパス'],
  },
  {
    id: 'fod',
    name: 'FODプレミアム',
    emoji: '🦊',
    category: 'video',
    defaultCycle: 'monthly',
    cancelUrl: null,
    verifiedOn: null,
    keywords: ['エフオーディー', 'フジテレビ'],
  },
  {
    id: 'niconico',
    name: 'ニコニコプレミアム',
    emoji: '📀',
    category: 'video',
    defaultCycle: 'monthly',
    cancelUrl: null,
    verifiedOn: null,
    keywords: ['ニコニコ動画', 'niconico'],
  },
  {
    id: 'wowow',
    name: 'WOWOWオンデマンド',
    emoji: '🎭',
    category: 'video',
    defaultCycle: 'monthly',
    cancelUrl: null,
    verifiedOn: null,
    keywords: ['ワウワウ'],
  },
  {
    id: 'youtube-premium',
    name: 'YouTube Premium',
    emoji: '▶️',
    category: 'video',
    defaultCycle: 'monthly',
    cancelUrl: 'https://www.youtube.com/paid_memberships',
    verifiedOn: V,
    keywords: ['ユーチューブ', 'youtube'],
  },

  // ---- 音楽 ----
  {
    id: 'spotify',
    name: 'Spotify',
    emoji: '🎵',
    category: 'music',
    defaultCycle: 'monthly',
    cancelUrl: 'https://www.spotify.com/jp/account/overview/',
    verifiedOn: V,
    keywords: ['スポティファイ', 'spotify'],
  },
  {
    id: 'apple-music',
    name: 'Apple Music',
    emoji: '🎧',
    category: 'music',
    defaultCycle: 'monthly',
    cancelUrl: 'https://account.apple.com/account/manage/section/subscriptions',
    verifiedOn: V,
    keywords: ['アップルミュージック'],
  },
  {
    id: 'youtube-music',
    name: 'YouTube Music',
    emoji: '🎼',
    category: 'music',
    defaultCycle: 'monthly',
    cancelUrl: 'https://www.youtube.com/paid_memberships',
    verifiedOn: V,
    keywords: ['ユーチューブミュージック'],
  },
  {
    id: 'amazon-music',
    name: 'Amazon Music Unlimited',
    emoji: '🎶',
    category: 'music',
    defaultCycle: 'monthly',
    cancelUrl: null,
    verifiedOn: null,
    keywords: ['アマゾンミュージック'],
  },

  // ---- 読書 ----
  {
    id: 'kindle-unlimited',
    name: 'Kindle Unlimited',
    emoji: '📚',
    category: 'reading',
    defaultCycle: 'monthly',
    cancelUrl: null,
    verifiedOn: null,
    keywords: ['キンドル', 'kindle', '読み放題'],
  },
  {
    id: 'audible',
    name: 'Audible',
    emoji: '🎙️',
    category: 'reading',
    defaultCycle: 'monthly',
    cancelUrl: null,
    verifiedOn: null,
    keywords: ['オーディブル', 'オーディオブック'],
  },
  {
    id: 'dmagazine',
    name: 'dマガジン',
    emoji: '📰',
    category: 'reading',
    defaultCycle: 'monthly',
    cancelUrl: null,
    verifiedOn: null,
    keywords: ['ディーマガジン', '雑誌', 'docomo'],
  },

  // ---- クラウド保存 ----
  {
    id: 'icloud-plus',
    name: 'iCloud+',
    emoji: '☁️',
    category: 'cloud',
    defaultCycle: 'monthly',
    cancelUrl: null,
    verifiedOn: null,
    keywords: ['アイクラウド', 'apple'],
  },
  {
    id: 'google-one',
    name: 'Google One',
    emoji: '🗂️',
    category: 'cloud',
    defaultCycle: 'monthly',
    cancelUrl: 'https://one.google.com/settings',
    verifiedOn: V,
    keywords: ['グーグルワン', 'google drive'],
  },
  {
    id: 'dropbox',
    name: 'Dropbox',
    emoji: '📁',
    category: 'cloud',
    defaultCycle: 'yearly',
    cancelUrl: 'https://www.dropbox.com/account/plan',
    verifiedOn: V,
    keywords: ['ドロップボックス'],
  },
];

/** 名前・keywords・カテゴリで絞り込む。`category` を渡すとそのカテゴリだけ。 */
export function searchPresets(
  query: string,
  category?: PresetCategory,
): SubscriptionPreset[] {
  const q = query.trim().toLowerCase();
  return SUBSCRIPTION_PRESETS.filter((p) => {
    if (category && p.category !== category) return false;
    if (q === '') return true;
    return [p.name, p.id, ...p.keywords].some((s) => s.toLowerCase().includes(q));
  });
}
