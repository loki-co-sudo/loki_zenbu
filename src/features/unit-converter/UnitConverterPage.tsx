import { useMemo, useState } from 'react';
import {
  CATEGORIES,
  CATEGORY_LABEL,
  UNITS,
  type Category,
  convert,
  formatHeightImperial,
  formatWeightLb,
  useUnitConverter,
} from './unitConverterStore';
import { HydrationPending } from '@/shared/ui/HydrationPending';
import { useHydrated } from '@/shared/storage/persist';
import { BackspaceButton } from '@/shared/ui/BackspaceButton';
import styles from './UnitConverterPage.module.css';

type Side = 'from' | 'to';

/**
 * 表示用の丸め。誤差(`1e-13`のような端数)を出さないよう、有効桁で丸めてから文字列化する。
 * 変換そのものの正しさは unitConverterStore の純関数側でテストする。
 */
function formatResult(n: number): string {
  if (!Number.isFinite(n)) return '';
  if (Math.abs(n) < 1e-10) return '0';
  return String(Number(n.toPrecision(10)));
}

export default function UnitConverterPage() {
  const { lastCategory: category, units, setCategory, setUnits } = useUnitConverter();
  const { from, to } = units[category];
  const [raw, setRaw] = useState('1');
  const [editingSide, setEditingSide] = useState<Side>('from');

  const rawNumber = Number(raw);
  const isValid = raw.trim() !== '' && Number.isFinite(rawNumber);

  const derived = isValid
    ? editingSide === 'from'
      ? convert(category, rawNumber, from, to)
      : convert(category, rawNumber, to, from)
    : NaN;

  const fromValue = editingSide === 'from' ? rawNumber : derived;
  const toValue = editingSide === 'to' ? rawNumber : derived;

  const fromDisplay = editingSide === 'from' ? raw : formatResult(derived);
  const toDisplay = editingSide === 'to' ? raw : formatResult(derived);

  const composite = useMemo(() => {
    if (!isValid) return null;
    if (category === 'length') {
      return `身長換算: ${formatHeightImperial(convert('length', fromValue, from, 'cm'))}`;
    }
    if (category === 'weight') {
      return `体重換算: ${formatWeightLb(convert('weight', fromValue, from, 'kg'))}`;
    }
    return null;
  }, [category, from, fromValue, isValid]);

  const hydrated = useHydrated(useUnitConverter);
  if (!hydrated) return <HydrationPending />;

  const handleCategoryChange = (c: Category) => {
    setCategory(c);
    setRaw('1');
    setEditingSide('from');
  };

  const handleUnitChange = (side: Side, unitId: string) => {
    if (side === 'from') setUnits(category, unitId, to);
    else setUnits(category, from, unitId);
  };

  const handleSwap = () => {
    setUnits(category, to, from);
    setRaw(isValid ? formatResult(toValue) : raw);
    setEditingSide('from');
  };

  /**
   * 純正キーボードのバックスペースは画面最右端にあり片手では届きにくい、
   * というユーザー指摘(2026-08-04)を受けた専用ボタン。タップした側が
   * 編集対象になっていなければ、まず今表示中の値を編集対象にしてから
   * 最後の1文字を消す。
   */
  const handleBackspace = (side: Side) => {
    const current = side === 'from' ? fromDisplay : toDisplay;
    setEditingSide(side);
    setRaw(current.slice(0, -1));
  };

  return (
    <div className={styles.page}>
      <div className={styles.tabs} role="tablist">
        {CATEGORIES.map((c) => (
          <button
            key={c}
            type="button"
            role="tab"
            aria-selected={category === c}
            className={styles.tab}
            onClick={() => handleCategoryChange(c)}
          >
            {CATEGORY_LABEL[c]}
          </button>
        ))}
      </div>

      <div className={styles.row}>
        <select
          className={styles.select}
          value={from}
          onChange={(e) => handleUnitChange('from', e.target.value)}
          aria-label="変換元の単位"
          data-testid="unit-converter-from-unit"
        >
          {UNITS[category].map((u) => (
            <option key={u.id} value={u.id}>
              {u.label}
            </option>
          ))}
        </select>
        <BackspaceButton onClick={() => handleBackspace('from')} data-testid="unit-converter-from-backspace" />
        <input
          type="text"
          inputMode="decimal"
          className={styles.valueInput}
          value={fromDisplay}
          onChange={(e) => {
            setRaw(e.target.value);
            setEditingSide('from');
          }}
          aria-label="変換元の値"
          data-testid="unit-converter-from-value"
        />
      </div>

      <button
        type="button"
        className={styles.swap}
        onClick={handleSwap}
        aria-label="単位を入れ替える"
        data-testid="unit-converter-swap"
      >
        ⇅
      </button>

      <div className={styles.row}>
        <select
          className={styles.select}
          value={to}
          onChange={(e) => handleUnitChange('to', e.target.value)}
          aria-label="変換先の単位"
          data-testid="unit-converter-to-unit"
        >
          {UNITS[category].map((u) => (
            <option key={u.id} value={u.id}>
              {u.label}
            </option>
          ))}
        </select>
        <BackspaceButton onClick={() => handleBackspace('to')} data-testid="unit-converter-to-backspace" />
        <input
          type="text"
          inputMode="decimal"
          className={styles.valueInput}
          value={toDisplay}
          onChange={(e) => {
            setRaw(e.target.value);
            setEditingSide('to');
          }}
          aria-label="変換先の値"
          data-testid="unit-converter-to-value"
        />
      </div>

      {composite ? (
        <p className={styles.composite} data-testid="unit-converter-composite">
          {composite}
        </p>
      ) : null}
    </div>
  );
}
