import { useState } from 'react';
import { vibrate } from '@/shared/audio/sound';
import { Button } from '@/shared/ui/Button';
import { EmptyState } from '@/shared/ui/EmptyState';
import { HydrationPending } from '@/shared/ui/HydrationPending';
import { useHydrated } from '@/shared/storage/persist';
import { drawLottery, flipCoin, randomInRange, rollDice, type CoinFace } from './diceEngine';
import { useDice } from './diceStore';
import styles from './DicePage.module.css';

type Mode = 'dice' | 'coin' | 'range' | 'lottery';

const SIDE_OPTIONS = [4, 6, 8, 10, 12, 20, 100];

export default function DicePage() {
  const [mode, setMode] = useState<Mode>('dice');

  const [diceCount, setDiceCount] = useState(1);
  const [sides, setSides] = useState(6);
  const [diceResult, setDiceResult] = useState<number[] | null>(null);
  const [diceSpin, setDiceSpin] = useState(0);

  const [coinResult, setCoinResult] = useState<CoinFace | null>(null);
  const [coinSpin, setCoinSpin] = useState(0);

  const [rangeMin, setRangeMin] = useState('1');
  const [rangeMax, setRangeMax] = useState('100');
  const [rangeResult, setRangeResult] = useState<number | null>(null);
  const [rangeSpin, setRangeSpin] = useState(0);

  const { choices, addChoice, removeChoice } = useDice();
  const [choiceInput, setChoiceInput] = useState('');
  const [lotteryResult, setLotteryResult] = useState<string | null>(null);
  const [lotterySpin, setLotterySpin] = useState(0);

  const hydrated = useHydrated(useDice);
  if (!hydrated) return <HydrationPending />;

  const rollTheDice = () => {
    vibrate(20);
    setDiceResult(rollDice(diceCount, sides));
    setDiceSpin((s) => s + 1);
  };

  const flip = () => {
    vibrate(20);
    setCoinResult(flipCoin());
    setCoinSpin((s) => s + 1);
  };

  const pickRange = () => {
    const min = Number(rangeMin);
    const max = Number(rangeMax);
    if (!Number.isFinite(min) || !Number.isFinite(max)) return;
    vibrate(20);
    setRangeResult(randomInRange(Math.trunc(min), Math.trunc(max)));
    setRangeSpin((s) => s + 1);
  };

  const draw = () => {
    vibrate(20);
    setLotteryResult(drawLottery(choices.map((c) => c.label)));
    setLotterySpin((s) => s + 1);
  };

  return (
    <div className={styles.page}>
      <div className={styles.tabs} role="tablist">
        <button type="button" role="tab" aria-selected={mode === 'dice'} className={styles.tab} onClick={() => setMode('dice')}>
          サイコロ
        </button>
        <button type="button" role="tab" aria-selected={mode === 'coin'} className={styles.tab} onClick={() => setMode('coin')}>
          コイン
        </button>
        <button type="button" role="tab" aria-selected={mode === 'range'} className={styles.tab} onClick={() => setMode('range')}>
          数の範囲
        </button>
        <button type="button" role="tab" aria-selected={mode === 'lottery'} className={styles.tab} onClick={() => setMode('lottery')}>
          くじ引き
        </button>
      </div>

      {mode === 'dice' ? (
        <div className={styles.body}>
          <div className={styles.row}>
            <div className={styles.stepper}>
              <span className={styles.stepperLabel}>個数</span>
              <button type="button" className={styles.stepBtn} onClick={() => setDiceCount((n) => Math.max(1, n - 1))} aria-label="個数を減らす">
                −
              </button>
              <span className={styles.stepValue} data-testid="dice-count">
                {diceCount}
              </span>
              <button type="button" className={styles.stepBtn} onClick={() => setDiceCount((n) => Math.min(6, n + 1))} aria-label="個数を増やす">
                +
              </button>
            </div>
            <label className={styles.selectField}>
              <span className={styles.stepperLabel}>面数</span>
              <select
                className={styles.select}
                value={sides}
                onChange={(e) => setSides(Number(e.target.value))}
                data-testid="dice-sides"
              >
                {SIDE_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <p key={diceSpin} className={styles.result} data-testid="dice-result">
            {diceResult ? diceResult.join(' ') : '?'}
          </p>
          <Button variant="primary" block onClick={rollTheDice} data-testid="dice-roll">
            振る
          </Button>
        </div>
      ) : null}

      {mode === 'coin' ? (
        <div className={styles.body}>
          <p key={coinSpin} className={styles.result} data-testid="coin-result">
            {coinResult === null ? '?' : coinResult === 'heads' ? '表' : '裏'}
          </p>
          <Button variant="primary" block onClick={flip} data-testid="coin-flip">
            投げる
          </Button>
        </div>
      ) : null}

      {mode === 'range' ? (
        <div className={styles.body}>
          <div className={styles.row}>
            <input
              type="text"
              inputMode="numeric"
              className={styles.rangeInput}
              value={rangeMin}
              onChange={(e) => setRangeMin(e.target.value.replace(/[^0-9-]/g, ''))}
              aria-label="最小値"
              data-testid="range-min"
            />
            <span className={styles.rangeTilde}>〜</span>
            <input
              type="text"
              inputMode="numeric"
              className={styles.rangeInput}
              value={rangeMax}
              onChange={(e) => setRangeMax(e.target.value.replace(/[^0-9-]/g, ''))}
              aria-label="最大値"
              data-testid="range-max"
            />
          </div>
          <p key={rangeSpin} className={styles.result} data-testid="range-result">
            {rangeResult ?? '?'}
          </p>
          <Button variant="primary" block onClick={pickRange} data-testid="range-pick">
            決める
          </Button>
        </div>
      ) : null}

      {mode === 'lottery' ? (
        <div className={styles.body}>
          <div className={styles.row}>
            <input
              type="text"
              className={styles.choiceInput}
              value={choiceInput}
              onChange={(e) => setChoiceInput(e.target.value)}
              placeholder="選択肢を入力"
              aria-label="選択肢"
              data-testid="lottery-input"
            />
            <Button
              onClick={() => {
                addChoice(choiceInput);
                setChoiceInput('');
              }}
              data-testid="lottery-add"
            >
              追加
            </Button>
          </div>

          {choices.length === 0 ? (
            <EmptyState icon="🎯" title="選択肢がまだありません" hint="くじ引きしたい候補を追加してください。" />
          ) : (
            <ul className={styles.choiceList} data-testid="lottery-list">
              {choices.map((c) => (
                <li key={c.id} className={styles.choiceRow}>
                  <span>{c.label}</span>
                  <button
                    type="button"
                    className={styles.removeBtn}
                    onClick={() => removeChoice(c.id)}
                    aria-label={`${c.label}を削除`}
                  >
                    ✕
                  </button>
                </li>
              ))}
            </ul>
          )}

          <p key={lotterySpin} className={styles.result} data-testid="lottery-result">
            {lotteryResult ?? '?'}
          </p>
          <Button variant="primary" block onClick={draw} disabled={choices.length === 0} data-testid="lottery-draw">
            引く
          </Button>
        </div>
      ) : null}
    </div>
  );
}
