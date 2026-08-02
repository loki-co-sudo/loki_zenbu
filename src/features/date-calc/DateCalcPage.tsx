import { useMemo, useState } from 'react';
import { ageOn, daysBetween, formatDateJa, shiftDate, type DateUnit } from './dateCalcEngine';
import styles from './DateCalcPage.module.css';

type Mode = 'between' | 'shift' | 'age';
type Direction = 'after' | 'before';

const UNIT_LABEL: Record<DateUnit, string> = { day: '日', week: '週', month: 'ヶ月', year: '年' };
const UNITS: DateUnit[] = ['day', 'week', 'month', 'year'];

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export default function DateCalcPage() {
  const [mode, setMode] = useState<Mode>('between');

  const [fromKey, setFromKey] = useState(todayKey());
  const [toKey, setToKey] = useState(todayKey());

  const [baseKey, setBaseKey] = useState(todayKey());
  const [amountInput, setAmountInput] = useState('1');
  const [direction, setDirection] = useState<Direction>('after');
  const [unit, setUnit] = useState<DateUnit>('day');

  const [birthKey, setBirthKey] = useState('');

  const between = useMemo(() => {
    const days = daysBetween(fromKey, toKey);
    return { days: Math.abs(days), sign: Math.sign(days) };
  }, [fromKey, toKey]);

  const shiftResult = useMemo(() => {
    const amount = Number(amountInput);
    if (!Number.isFinite(amount) || amount < 0) return null;
    const signed = direction === 'before' ? -amount : amount;
    return shiftDate(baseKey, signed, unit);
  }, [baseKey, amountInput, direction, unit]);

  const age = useMemo(() => {
    if (birthKey.trim() === '') return null;
    return ageOn(birthKey, todayKey());
  }, [birthKey]);

  return (
    <div className={styles.page}>
      <div className={styles.tabs} role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'between'}
          className={styles.tab}
          onClick={() => setMode('between')}
        >
          2日付の間
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'shift'}
          className={styles.tab}
          onClick={() => setMode('shift')}
        >
          ○日後/前
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'age'}
          className={styles.tab}
          onClick={() => setMode('age')}
        >
          年齢
        </button>
      </div>

      {mode === 'between' ? (
        <div className={styles.body}>
          <label className={styles.field}>
            <span className={styles.label}>開始日</span>
            <input
              type="date"
              className={styles.dateInput}
              value={fromKey}
              onChange={(e) => setFromKey(e.target.value)}
              data-testid="date-calc-from"
            />
          </label>
          <label className={styles.field}>
            <span className={styles.label}>終了日</span>
            <input
              type="date"
              className={styles.dateInput}
              value={toKey}
              onChange={(e) => setToKey(e.target.value)}
              data-testid="date-calc-to"
            />
          </label>
          <p className={styles.result} data-testid="date-calc-between-result">
            {between.days === 0 ? '同じ日です' : `${between.days}日${between.sign < 0 ? '前' : '後'}`}
          </p>
        </div>
      ) : null}

      {mode === 'shift' ? (
        <div className={styles.body}>
          <label className={styles.field}>
            <span className={styles.label}>基準日</span>
            <input
              type="date"
              className={styles.dateInput}
              value={baseKey}
              onChange={(e) => setBaseKey(e.target.value)}
              data-testid="date-calc-base"
            />
          </label>
          <div className={styles.row}>
            <input
              type="text"
              inputMode="numeric"
              className={styles.amountInput}
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value.replace(/[^0-9]/g, ''))}
              aria-label="数"
              data-testid="date-calc-amount"
            />
            <select
              className={styles.unitSelect}
              value={unit}
              onChange={(e) => setUnit(e.target.value as DateUnit)}
              aria-label="単位"
              data-testid="date-calc-unit"
            >
              {UNITS.map((u) => (
                <option key={u} value={u}>
                  {UNIT_LABEL[u]}
                </option>
              ))}
            </select>
            <div className={styles.directionTabs} role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={direction === 'before'}
                className={styles.directionTab}
                onClick={() => setDirection('before')}
              >
                前
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={direction === 'after'}
                className={styles.directionTab}
                onClick={() => setDirection('after')}
              >
                後
              </button>
            </div>
          </div>
          <p className={styles.result} data-testid="date-calc-shift-result">
            {shiftResult ? formatDateJa(shiftResult) : '数を入力してください。'}
          </p>
        </div>
      ) : null}

      {mode === 'age' ? (
        <div className={styles.body}>
          <label className={styles.field}>
            <span className={styles.label}>生年月日</span>
            <input
              type="date"
              className={styles.dateInput}
              value={birthKey}
              onChange={(e) => setBirthKey(e.target.value)}
              data-testid="date-calc-birth"
            />
          </label>
          <p className={styles.result} data-testid="date-calc-age-result">
            {age === null ? '生年月日を入力してください。' : `${age}歳`}
          </p>
        </div>
      ) : null}
    </div>
  );
}
