import { forwardRef } from 'react';
import styles from './ChinchiroPage.module.css';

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
 * `ref` は器の中を転がる位置(横方向)を親(ChinchiroPage)の物理シミュレーションから
 * 直接 DOM に書き込むためのフック。回転(このコンポーネント内)と位置(親の rAF ループ)を
 * 分離することで、他のサイコロとの衝突判定を毎フレームの実位置で行えるようにしている。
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
