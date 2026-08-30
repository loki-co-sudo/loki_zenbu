import { lazy, type LazyExoticComponent, type ComponentType } from 'react';

/**
 * ツール登録簿 — このアプリの背骨。
 *
 * ホーム画面のグリッド、ルーティング、検索、お気に入りはすべてこの配列から生成される。
 * ツールを1つ追加する作業 = 「features/<id>/ を作る」+「ここに1行足す」だけ。
 * 画面やルーターを直接いじらないこと。
 *
 * status:
 *   'ready'   … 実装済み。ホームに出てルーティングされる。
 *   'planned' … 未実装。ホームの「準備中」に灰色で並ぶだけでルートは張られない。
 *               完成したら 'ready' に変え、component を実体に差し替える。
 */

export type ToolCategory = 'time' | 'calc' | 'note' | 'game' | 'device';

export type ToolStatus = 'ready' | 'planned';

export type ToolDefinition = {
  /** URL とストレージキーに使う。kebab-case、以後変更しないこと。 */
  id: string;
  /** ホームやヘッダーに出る日本語名。 */
  name: string;
  /** 一覧での1行説明。 */
  description: string;
  /** 絵文字1文字。デザインの統一のため絵文字以外を入れないこと。 */
  icon: string;
  category: ToolCategory;
  status: ToolStatus;
  /** 検索用の別名（ひらがな・英語など）。 */
  keywords: string[];
  /** status が 'ready' のときは必須。 */
  component?: LazyExoticComponent<ComponentType>;
};

export const CATEGORY_LABEL: Record<ToolCategory, string> = {
  time: '時間',
  calc: '計算',
  note: '記録',
  game: 'あそび',
  device: '端末',
};

/** カテゴリ色は tokens.css の --cat-* に対応。 */
export const CATEGORY_VAR: Record<ToolCategory, string> = {
  time: 'var(--cat-time)',
  calc: 'var(--cat-calc)',
  note: 'var(--cat-note)',
  game: 'var(--cat-game)',
  device: 'var(--cat-device)',
};

/** ホーム画面でカテゴリを並べる順。 */
export const CATEGORY_ORDER: ToolCategory[] = ['time', 'calc', 'note', 'game', 'device'];

export const TOOLS: ToolDefinition[] = [
  // ---- 時間 ----
  {
    id: 'stopwatch',
    name: 'ストップウォッチ',
    description: 'ラップ計測つき',
    icon: '⏱️',
    category: 'time',
    status: 'ready',
    keywords: ['stopwatch', 'すとっぷうぉっち', 'ラップ', 'lap'],
    component: lazy(() => import('./stopwatch/StopwatchPage')),
  },
  {
    id: 'pomodoro',
    name: 'ポモドーロ',
    description: '25分集中 + 5分休憩',
    icon: '🍅',
    category: 'time',
    status: 'ready',
    keywords: ['pomodoro', 'ぽもどーろ', '集中'],
    component: lazy(() => import('./pomodoro/PomodoroPage')),
  },
  {
    id: 'world-clock',
    name: '世界時計',
    description: '各地の現在時刻',
    icon: '🌏',
    category: 'time',
    status: 'ready',
    keywords: ['world clock', '時差', 'タイムゾーン'],
    component: lazy(() => import('./world-clock/WorldClockPage')),
  },
  {
    id: 'calendar',
    name: 'カレンダー',
    description: '月表示と予定',
    icon: '📅',
    category: 'time',
    status: 'ready',
    keywords: ['calendar', 'かれんだー', '予定', 'スケジュール'],
    component: lazy(() => import('./calendar/CalendarPage')),
  },
  {
    id: 'sleep-calc',
    name: '睡眠時間の逆算',
    description: '何時に寝れば気持ちよく起きられるか',
    icon: '😴',
    category: 'time',
    status: 'ready',
    keywords: ['sleep', 'すいみん', '睡眠', '就寝', '起床'],
    component: lazy(() => import('./sleep-calc/SleepCalcPage')),
  },
  {
    id: 'countdown',
    name: '記念日カウントダウン',
    description: 'その日まであと何日',
    icon: '🎉',
    category: 'time',
    status: 'ready',
    keywords: ['countdown', 'きねんび', '記念日', '誕生日', 'あと何日'],
    component: lazy(() => import('./countdown/CountdownPage')),
  },
  {
    id: 'workout-timer',
    name: '筋トレタイマー',
    description: 'セット間のレストを計る',
    icon: '💪',
    category: 'time',
    status: 'ready',
    keywords: ['workout', 'きんとれ', '筋トレ', 'インターバル', 'レスト', 'rest timer'],
    component: lazy(() => import('./workout-timer/WorkoutTimerPage')),
  },
  {
    id: 'game-clock',
    name: '対局タイマー',
    description: '2人の持ち時間を交互に計る',
    icon: '♟️',
    category: 'time',
    status: 'ready',
    keywords: ['game clock', 'chess clock', 'たいきょく', '対局', 'チェスクロック', 'フィッシャー'],
    component: lazy(() => import('./game-clock/GameClockPage')),
  },

  // ---- 計算 ----
  {
    id: 'calculator',
    name: '電卓',
    description: '履歴つき',
    icon: '🧮',
    category: 'calc',
    status: 'ready',
    keywords: ['calculator', 'でんたく', '計算'],
    component: lazy(() => import('./calculator/CalculatorPage')),
  },
  {
    id: 'unit-converter',
    name: '単位変換',
    description: '長さ・重さ・温度など',
    icon: '📐',
    category: 'calc',
    status: 'ready',
    keywords: ['unit', '単位', '変換', 'convert'],
    component: lazy(() => import('./unit-converter/UnitConverterPage')),
  },
  {
    id: 'split-bill',
    name: '割り勘',
    description: '端数の寄せ方も選べる',
    icon: '🍻',
    category: 'calc',
    status: 'ready',
    keywords: ['split', 'わりかん', '会計'],
    component: lazy(() => import('./split-bill/SplitBillPage')),
  },
  {
    id: 'date-calc',
    name: '日数計算',
    description: '○日後・年齢・期間',
    icon: '🗓️',
    category: 'calc',
    status: 'ready',
    keywords: ['date', 'にっすう', '年齢', '期間'],
    component: lazy(() => import('./date-calc/DateCalcPage')),
  },
  {
    id: 'dice',
    name: 'サイコロ・抽選',
    description: 'サイコロ・コイン・くじ引き',
    icon: '🎲',
    category: 'calc',
    status: 'ready',
    keywords: ['dice', 'さいころ', 'コイン', 'くじ', 'ランダム', '乱数'],
    component: lazy(() => import('./dice/DicePage')),
  },

  // ---- 記録 ----
  {
    id: 'memo',
    name: 'メモ',
    description: 'すぐ書ける短文メモ',
    icon: '📝',
    category: 'note',
    status: 'ready',
    keywords: ['memo', 'めも', 'note'],
    component: lazy(() => import('./memo/MemoPage')),
  },
  {
    id: 'todo',
    name: 'ToDo',
    description: 'チェックリスト',
    icon: '✅',
    category: 'note',
    status: 'ready',
    keywords: ['todo', 'やること', 'タスク'],
    component: lazy(() => import('./todo/TodoPage')),
  },
  {
    id: 'habit',
    name: '習慣トラッカー',
    description: '継続日数を記録',
    icon: '🔥',
    category: 'note',
    status: 'ready',
    keywords: ['habit', 'しゅうかん', '継続'],
    component: lazy(() => import('./habit/HabitPage')),
  },
  {
    id: 'counter',
    name: '回数カウンター',
    description: 'タップで+1、長押しでリセット',
    icon: '🔢',
    category: 'note',
    status: 'ready',
    keywords: ['counter', 'かうんたー', 'タリー', 'tally', '数える'],
    component: lazy(() => import('./counter/CounterPage')),
  },
  {
    id: 'shopping-list',
    name: '買い物リスト',
    description: '数量つき・売り場順に並べ替え',
    icon: '🛒',
    category: 'note',
    status: 'ready',
    keywords: ['shopping', 'かいもの', '買い物', 'お使い', 'ショッピングリスト'],
    component: lazy(() => import('./shopping-list/ShoppingListPage')),
  },
  {
    id: 'subscriptions',
    name: 'サブスク管理',
    description: '月額合計と解約ページへの導線',
    icon: '💳',
    category: 'note',
    status: 'ready',
    keywords: [
      'subscription',
      'さぶすく',
      'サブスク',
      '定期購読',
      '解約',
      '月額',
      'サブスクリプション',
    ],
    component: lazy(() => import('./subscriptions/SubscriptionsPage')),
  },

  // ---- あそび ----
  // 3本とも「日替わりのお題（日付シード）+ 結果の共有カード」で友人と競える。ADR-0008 参照。
  {
    id: 'game-2048',
    name: '2048',
    description: 'スワイプで数字を合体',
    icon: '🧩',
    category: 'game',
    status: 'ready',
    keywords: ['2048', 'game', 'げーむ', 'パズル', 'swipe'],
    component: lazy(() => import('./game-2048/Game2048Page')),
  },
  {
    id: 'game-tap',
    name: 'タップアタック',
    description: '30秒で何個たたけるか',
    icon: '🐹',
    category: 'game',
    status: 'ready',
    keywords: ['tap', 'たっぷ', 'モグラ', 'game', 'げーむ'],
    component: lazy(() => import('./game-tap/GameTapPage')),
  },
  {
    id: 'game-reflex',
    name: '反応速度',
    description: '光った瞬間にタップ',
    icon: '⚡',
    category: 'game',
    status: 'ready',
    keywords: ['reflex', 'はんのう', '反射神経', 'game', 'げーむ'],
    component: lazy(() => import('./game-reflex/GameReflexPage')),
  },
  {
    id: 'trade',
    name: '貿易ゲーム',
    description: '港を巡って安く仕入れ高く売る',
    icon: '⛵',
    category: 'game',
    status: 'ready',
    keywords: ['trade', 'ぼうえき', '貿易', '商売', '経営', 'ゲーム', 'game'],
    component: lazy(() => import('./trade/TradePage')),
  },
  {
    // 対面で回して遊ぶ実時間の対戦なので、デイリーお題の枠組みには乗らない。
    id: 'chinchiro',
    name: 'チンチロ',
    description: '3つのサイコロで役を競う',
    icon: '🥣',
    category: 'game',
    status: 'ready',
    keywords: ['chinchiro', 'ちんちろ', 'サイコロ', '丁半', 'ピンゾロ', 'game'],
    component: lazy(() => import('./chinchiro/ChinchiroPage')),
  },

  // ---- 端末 ----
  {
    id: 'qr',
    name: 'QRコード生成',
    description: 'テキスト/URLから生成',
    icon: '🔳',
    category: 'device',
    status: 'ready',
    keywords: ['qr', 'きゅーあーる', 'バーコード'],
    component: lazy(() => import('./qr/QrPage')),
  },
  {
    id: 'flashlight',
    name: '懐中電灯',
    description: '画面 or カメラライト',
    icon: '🔦',
    category: 'device',
    status: 'ready',
    keywords: ['flashlight', 'ライト', 'torch'],
    component: lazy(() => import('./flashlight/FlashlightPage')),
  },
  {
    id: 'compass',
    name: '方位磁針',
    description: '方角を表示',
    icon: '🧭',
    category: 'device',
    status: 'ready',
    keywords: ['compass', 'ほうい', '方角'],
    component: lazy(() => import('./compass/CompassPage')),
  },
  {
    id: 'level',
    name: '水平器',
    description: '傾きを測る',
    icon: '🫧',
    category: 'device',
    status: 'ready',
    keywords: ['level', 'すいへい', '傾き'],
    component: lazy(() => import('./level/LevelPage')),
  },
  {
    id: 'weather',
    name: '天気予報',
    description: '全国58地域の天気・週間予報',
    icon: '⛅',
    category: 'device',
    status: 'ready',
    keywords: ['weather', 'てんき', '天気予報', '気象'],
    component: lazy(() => import('./weather/WeatherPage')),
  },
];

export const READY_TOOLS = TOOLS.filter((t) => t.status === 'ready');
export const PLANNED_TOOLS = TOOLS.filter((t) => t.status === 'planned');

export function getTool(id: string | undefined): ToolDefinition | undefined {
  return TOOLS.find((t) => t.id === id);
}

export function toolPath(id: string): string {
  return `/t/${id}`;
}

/** ホーム/検索の絞り込み。名前・説明・keywords を対象に部分一致。 */
export function searchTools(query: string, tools: ToolDefinition[] = TOOLS): ToolDefinition[] {
  const q = query.trim().toLowerCase();
  if (!q) return tools;
  return tools.filter((t) =>
    [t.name, t.description, t.id, ...t.keywords].some((s) => s.toLowerCase().includes(q)),
  );
}
