import { useEffect, useRef } from 'react';
import styles from './DurationWheel.module.css';

/**
 * 1項目の高さ(px)。CSS の --wheel-item と必ず一致させること。
 * 指で押せる下限 (--tap-min = 44px) を下回らせない。
 */
const ITEM_H = 44;

export type Duration = { hours: number; minutes: number; seconds: number };

type ColumnProps = {
  label: string;
  count: number;
  value: number;
  onSelect: (v: number) => void;
};

/**
 * スクロールで選ぶ1列。項目のタップでも選べるようにしてある
 * （スクロール操作は E2E から扱いにくいうえ、狙った値にぴったり止めにくいため）。
 */
function WheelColumn({ label, count, value, onSelect }: ColumnProps) {
  const ref = useRef<HTMLUListElement>(null);
  const scrollTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  // 外から値が変わったときだけスクロール位置を合わせる。
  // 既に合っている場合に scrollTo すると、スクロール中に引き戻されてしまう。
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (Math.round(el.scrollTop / ITEM_H) === value) return;
    el.scrollTo?.({ top: value * ITEM_H, behavior: 'smooth' });
  }, [value]);

  const handleScroll = () => {
    clearTimeout(scrollTimer.current);
    // 指を離して止まってから確定させる。スクロール中に毎回更新すると値が暴れる。
    scrollTimer.current = setTimeout(() => {
      const el = ref.current;
      if (!el) return;
      const next = Math.max(0, Math.min(count - 1, Math.round(el.scrollTop / ITEM_H)));
      if (next !== value) onSelect(next);
    }, 90);
  };

  useEffect(() => () => clearTimeout(scrollTimer.current), []);

  return (
    <div className={styles.column}>
      <ul
        ref={ref}
        className={styles.list}
        role="listbox"
        aria-label={label}
        onScroll={handleScroll}
      >
        {Array.from({ length: count }, (_, i) => (
          <li key={i}>
            <button
              type="button"
              role="option"
              aria-selected={i === value}
              className={`${styles.item} ${i === value ? styles.selected : ''}`}
              onClick={() => onSelect(i)}
            >
              {i}
            </button>
          </li>
        ))}
      </ul>
      <span className={styles.unit} aria-hidden="true">
        {label}
      </span>
    </div>
  );
}

type Props = {
  value: Duration;
  onChange: (value: Duration) => void;
};

/** 時・分・秒をスクロールで選ぶ入力。 */
export function DurationWheel({ value, onChange }: Props) {
  return (
    <div className={styles.wheel}>
      <div className={styles.highlight} aria-hidden="true" />
      <WheelColumn
        label="時間"
        count={24}
        value={value.hours}
        onSelect={(hours) => onChange({ ...value, hours })}
      />
      <WheelColumn
        label="分"
        count={60}
        value={value.minutes}
        onSelect={(minutes) => onChange({ ...value, minutes })}
      />
      <WheelColumn
        label="秒"
        count={60}
        value={value.seconds}
        onSelect={(seconds) => onChange({ ...value, seconds })}
      />
    </div>
  );
}

export function durationToMs(d: Duration): number {
  return (d.hours * 3600 + d.minutes * 60 + d.seconds) * 1000;
}
