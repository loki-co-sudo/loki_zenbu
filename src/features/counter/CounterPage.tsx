import { useRef } from 'react';
import { useCounter } from './counterStore';
import { useLongPress } from '@/shared/secrets/useLongPress';
import { HydrationPending } from '@/shared/ui/HydrationPending';
import { useHydrated } from '@/shared/storage/persist';
import styles from './CounterPage.module.css';

const RESET_HOLD_MS = 800;

export default function CounterPage() {
  const { count, increment, reset } = useCounter();
  const resetFiredRef = useRef(false);

  const longPress = useLongPress(() => {
    reset();
    resetFiredRef.current = true;
  }, RESET_HOLD_MS);

  const hydrated = useHydrated(useCounter);
  if (!hydrated) return <HydrationPending />;

  const handlePointerUp = () => {
    longPress.onPointerUp();
    if (resetFiredRef.current) {
      resetFiredRef.current = false;
      return;
    }
    increment();
  };

  const handlePointerLeave = () => {
    longPress.onPointerLeave();
    resetFiredRef.current = false;
  };

  return (
    <div className={styles.page}>
      <button
        type="button"
        className={styles.field}
        onPointerDown={longPress.onPointerDown}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerLeave}
        data-testid="counter-field"
        aria-label={`カウント ${count}。タップで+1、長押しでリセット`}
      >
        <span className={styles.count} data-testid="counter-count">
          {count}
        </span>
        <span className={styles.hint}>タップで+1・長押しでリセット</span>
      </button>
    </div>
  );
}
