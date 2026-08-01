import { forwardRef } from 'react';
import styles from './Die.module.css';

/**
 * 実物の6面ピン配置に模した、転がるサイコロの見た目。元々チンチロ(`features/chinchiro`)
 * 専用に作ったが、`dice`(サイコロ・抽選)でも同じ見た目を使うため`shared/ui`に切り出した
 * (ユーザー提案、2026-08-02)。チンチロだけが使う「器の中を転がる」横方向の物理演算
 * (`features/chinchiro/diceCollisionPhysics.ts`)はここには含めない。
 */

export interface DiceSpin {
  x: number;
  y: number;
  z: number;
}

const PIP_PATTERNS: Record<number, number[]> = {
  1: [4],
  2: [2, 6],
  3: [2, 4, 6],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

/**
 * 面の配置と、その面を正面に向けるための回転角は逆関係
 * (面の配置が rotateY(90deg) なら、正面に出すには立方体全体を rotateY(-90deg) 回す)。
 */
const FACES: { value: number; cls: string }[] = [
  { value: 1, cls: 'faceFront' },
  { value: 2, cls: 'faceTop' },
  { value: 3, cls: 'faceRight' },
  { value: 4, cls: 'faceLeft' },
  { value: 5, cls: 'faceBottom' },
  { value: 6, cls: 'faceBack' },
];

const BASE_ROTATION: Record<number, { x: number; y: number }> = {
  1: { x: 0, y: 0 },
  2: { x: -90, y: 0 },
  3: { x: 0, y: -90 },
  4: { x: 0, y: 90 },
  5: { x: 90, y: 0 },
  6: { x: 0, y: 180 },
};

/** 立方体を最低2回転はさせつつ、毎回向きが変わって見えるようにする(360度の倍数なので着地面は変わらない)。 */
function randomSpinTurns(): number {
  const direction = Math.random() < 0.5 ? -1 : 1;
  const fullTurns = 2 + Math.floor(Math.random() * 2);
  return direction * fullTurns * 360;
}

/** 1個ぶんのランダムな回転量。転がして見せたい回数だけ呼ぶ。 */
export function randomDiceSpin(): DiceSpin {
  return {
    x: randomSpinTurns(),
    y: randomSpinTurns(),
    z: Math.random() * 8 - 4,
  };
}

function DieFace({ value, faceClass }: { value: number; faceClass: string }) {
  const litCells = new Set(PIP_PATTERNS[value] ?? []);
  return (
    <div className={`${styles.face} ${styles[faceClass]}`}>
      {Array.from({ length: 9 }, (_, i) => (
        <span key={i} className={litCells.has(i) ? styles.pip : styles.pipEmpty} />
      ))}
    </div>
  );
}

export interface DieProps {
  value: number;
  rolling: boolean;
  spin: DiceSpin;
  delayMs: number;
}

/**
 * `ref` は器の中を転がる位置(横方向)を、6面サイコロを複数並べて物理演算する場面向けに
 * DOM へ直接書き込めるようにするためのフック(チンチロで使用)。回転(このコンポーネント内)と
 * 位置(呼び出し側の rAF ループ)を分離しており、`ref` を使わない呼び出し側は無視してよい。
 */
export const Die = forwardRef<HTMLDivElement, DieProps>(function Die(
  { value, rolling, spin, delayMs },
  ref,
) {
  const base = BASE_ROTATION[value] ?? BASE_ROTATION[1]!;
  const fx = base.x + (rolling ? spin.x : 0);
  const fy = base.y + (rolling ? spin.y : 0);

  const dieStyle = {
    '--dice-fx': `${fx}deg`,
    '--dice-fy': `${fy}deg`,
    '--dice-fz': `${spin.z}deg`,
    animationDelay: `${delayMs}ms`,
  } as React.CSSProperties;

  return (
    <div className={styles.dieUnit} ref={ref}>
      <div className={styles.dieScene}>
        <div
          className={`${styles.die} ${rolling ? styles.dieRolling : ''}`}
          style={dieStyle}
          role="img"
          aria-label={`サイコロの目 ${value}`}
        >
          {FACES.map((f) => (
            <DieFace key={f.value} value={f.value} faceClass={f.cls} />
          ))}
        </div>
      </div>
      <div
        className={`${styles.dieShadow} ${rolling ? styles.dieShadowBounce : ''}`}
        style={{ animationDelay: `${delayMs}ms` }}
      />
    </div>
  );
});
