/**
 * 隠し要素(いたずら機能)の図鑑。`registry.ts` と同じ設計:
 * ここに1行足すだけで、設定画面の「見つけた隠し要素」に自動的に反映される。
 * 個々のいたずら機能はここに定義を足したうえで、発動した瞬間に
 * `secretsStore.ts` の `discoverSecret(id)` を呼ぶ。
 */
export type SecretDefinition = {
  /** kebab-case。以後変更しないこと(発見済み記録はこの id で保存されるため)。 */
  id: string;
  name: string;
  description: string;
  /**
   * 発見難易度(1〜5、1が最も見つけやすい)。AIが目視で判断した目安であり、
   * 実際の確率・所要時間を厳密に計測したものではない(2026-08-05、ユーザー要望)。
   * `SecretsPage.tsx` で★の数として表示する。
   */
  difficulty: 1 | 2 | 3 | 4 | 5;
};

export const SECRETS: SecretDefinition[] = [
  {
    id: 'hidden-menu',
    name: '裏メニュー',
    description: 'ホーム画面のロゴを一定時間内に5回連続タップすると開く、いたずら設定パネル。',
    difficulty: 2,
  },
  {
    id: 'trickster-icon',
    name: '化けの皮',
    description:
      'ツールカードの絵文字が、ごくまれに一瞬だけ牝馬・鮭・ハエ・老婆にすり替わる。ロキが化けた姿にちなむ。',
    difficulty: 5,
  },
  {
    id: 'transform',
    name: '変身',
    description:
      '設定画面の「外観」を長押しすると、アプリ名とテーマカラーが数秒だけ別バージョンになる。',
    difficulty: 3,
  },
  {
    id: 'dark-mode-tap',
    name: '化かし合い',
    description: '設定画面のバージョン表記を素早く3回タップすると、ダーク/ライトが切り替わる。',
    difficulty: 3,
  },
  {
    id: 'fenrir',
    name: 'フェンリルの咆哮',
    description: 'ストップウォッチで24時間ぶんの連続計測に到達すると解放される。',
    difficulty: 5,
  },
  {
    id: 'jormungandr',
    name: 'ヨルムンガンド',
    description: '世界時計に時差の異なる都市を24種類登録すると、世界を取り巻く大蛇が姿を見せる。',
    difficulty: 4,
  },
  {
    id: 'sleipnir',
    name: 'スレイプニル',
    description: 'サイコロ(1個振り)で同じ目が8回連続で出ると、八本脚の馬が駆け抜ける。',
    difficulty: 5,
  },
  {
    id: 'lokasenna',
    name: '暴言モード',
    description: '電卓の「AC」やメモの空状態を長押しすると、数秒だけ毒舌な一言に切り替わる。',
    difficulty: 2,
  },
  {
    id: 'april-fools',
    name: 'ラグナロク前夜',
    description: '4月1日だけ、アプリ名とテーマカラーが「変身」と同じ姿になる。',
    difficulty: 5,
  },
  {
    id: 'full-moon',
    name: '満月の夜',
    description: 'カレンダーで満月の夜に🌕マークが浮かぶ。化けやすい夜、という言い伝え。',
    difficulty: 4,
  },
  {
    id: 'shake',
    name: '悪戯シャッフル',
    description: 'スマホを振ると、数秒間だけホームのツールカードの色が入れ替わる。',
    difficulty: 2,
  },
  {
    id: 'loki-blessing',
    name: 'ロキの加護',
    description: 'チンチロで名前を「ロキ」にすると、3投目に必ずピンゾロが出る。',
    difficulty: 3,
  },
  {
    id: 'two-finger-luck',
    name: '指先の悪戯',
    description: 'チンチロのフリープレイで2本指タップして振ると、気づかれない程度に強い役が出やすくなる。',
    difficulty: 4,
  },
  {
    id: 'div-zero-taunt',
    name: '境界を試す者',
    description: '電卓でゼロ除算をすると、数秒だけロキ的な皮肉の一言が表示される。',
    difficulty: 1,
  },
  {
    id: 'even-split-taunt',
    name: '公平は退屈',
    description: '割り勘の端数調整が要らず全員ぴったり同額になると、皮肉な一言が表示される。',
    difficulty: 2,
  },
  {
    id: 'loki-best',
    name: 'ロキの俊足',
    description: '反応速度で自己ベストを更新すると、トリックスター「ロキ」にちなむ一言が出る。',
    difficulty: 1,
  },
  {
    id: 'true-north',
    name: '真実を曲げる神',
    description: '方位磁針が真北を指した瞬間だけ、数秒だけ皮肉な一言が表示される。',
    difficulty: 3,
  },
  {
    id: 'collection-complete',
    name: '図鑑コンプリート',
    description: '他の隠し要素を全て見つけると解放される、締めの一言。',
    difficulty: 5,
  },
];

/**
 * T-717(ユーザー提案): `selfId` 自身を除いた全ての隠し要素を発見し終えたか。
 * `selfId`(このコンプリート演出自身)を対象から除くのは、そうしないと
 * 「全部発見したら発見できる」自己矛盾になるため。
 */
export function isCollectionComplete(
  secrets: readonly SecretDefinition[],
  discoveredIds: readonly string[],
  selfId: string,
): boolean {
  const others = secrets.filter((s) => s.id !== selfId);
  return others.length > 0 && others.every((s) => discoveredIds.includes(s.id));
}

/** 発見難易度(1〜5)を★の文字列にする(例: 2 → "★★☆☆☆")。 */
export function difficultyStars(difficulty: SecretDefinition['difficulty']): string {
  return '★'.repeat(difficulty) + '☆'.repeat(5 - difficulty);
}

export type SecretEntry = SecretDefinition & { discovered: boolean };

/** 図鑑表示用に、発見済みかどうかを付与した一覧を作る。 */
export function buildSecretEntries(
  secrets: readonly SecretDefinition[],
  discoveredIds: readonly string[],
): SecretEntry[] {
  return secrets.map((s) => ({ ...s, discovered: discoveredIds.includes(s.id) }));
}
