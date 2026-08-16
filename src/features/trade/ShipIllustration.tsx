import styles from './ShipIllustration.module.css';

/**
 * 船のグレード(0〜6、`SHIP_TIERS` と対応)を、貧相な筏から豪華な旗艦まで
 * 段階的に見せるイラスト(T-847/T-850、ユーザー要望「船のグレードでも
 * 達成感を味わってほしい」)。ユーザー本人が用意したイラスト
 * (`public/images/trade/ship-{tier}.png`、7段ぶん)を使う。新しい
 * npm 依存は増やさない。画像は `public/sounds/chinchiro-roll.mp3` と同じ
 * 方針(バイナリ資産は `public/` に置き、パス文字列で参照する)。
 */

type Props = { tier: number; className?: string };

const LABELS: readonly string[] = ['筏', '小舟', '交易船', '竜頭船', '帆船', 'ガレオン船', '旗艦'];

export function shipLabel(tier: number): string {
  return LABELS[Math.max(0, Math.min(LABELS.length - 1, tier))] ?? LABELS[0]!;
}

/**
 * tierが大きいほどコンテナに対する高さの割合を上げ、船が大きく育っていく見た目にする。
 * T-851でコンテナの縦幅を半分(112px→56px)にした際、下限もそのまま比例して
 * 縮んでしまい低tierの船が小さくなりすぎた(ユーザー指摘「アイコン自体が
 * 小さくなっちゃった」)。コンテナの高さはそのままに、下限を0.42→0.75へ
 * 引き上げて、どのtierでもコンテナいっぱいに近い大きさで見えるようにした。
 */
const HEIGHT_RATIO: readonly number[] = [0.75, 0.8, 0.85, 0.9, 0.95, 0.98, 1];

/** 船のイラスト。tierが上がるほど大きく・立派に描く。 */
export function ShipIllustration({ tier, className }: Props) {
  const clamped = Math.max(0, Math.min(LABELS.length - 1, tier));
  const heightRatio = HEIGHT_RATIO[clamped]!;
  return (
    <div className={[styles.stage, className ?? ''].filter(Boolean).join(' ')}>
      <img
        src={`/images/trade/ship-${clamped}.png`}
        alt={LABELS[clamped]}
        className={styles.image}
        style={{ height: `${heightRatio * 100}%` }}
      />
    </div>
  );
}
