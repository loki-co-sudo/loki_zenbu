import type { ReactNode } from 'react';
import styles from './CircularProgress.module.css';

type Props = {
  /** 残りの割合。0〜1。 */
  progress: number;
  children?: ReactNode;
};

const RADIUS = 45;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/** 円形の残り時間表示。中央に自由な内容(残り時間の文字など)を重ねられる。 */
export function CircularProgress({ progress, children }: Props) {
  const clamped = Math.max(0, Math.min(1, progress));
  const offset = CIRCUMFERENCE * (1 - clamped);

  return (
    <div className={styles.wrap}>
      <svg viewBox="0 0 100 100" className={styles.svg} aria-hidden="true">
        <circle className={styles.track} cx="50" cy="50" r={RADIUS} />
        <circle
          className={styles.progress}
          cx="50"
          cy="50"
          r={RADIUS}
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={offset}
        />
      </svg>
      <div className={styles.center}>{children}</div>
    </div>
  );
}
