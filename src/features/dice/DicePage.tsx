import { useEffect, useRef, useState } from 'react';
import { vibrate } from '@/shared/audio/sound';
import { Button } from '@/shared/ui/Button';
import { EmptyState } from '@/shared/ui/EmptyState';
import { HydrationPending } from '@/shared/ui/HydrationPending';
import { useHydrated } from '@/shared/storage/persist';
import { Die, randomDiceSpin, type DiceSpin } from '@/shared/ui/Die';
import { prefersReducedMotion } from '@/shared/ui/prefersReducedMotion';
import { useSecrets } from '@/shared/secrets/secretsStore';
import {
  INITIAL_DICE_STREAK,
  drawLottery,
  flipCoin,
  hasSleipnirStreak,
  randomInRange,
  rollDice,
  updateDiceStreak,
  type CoinFace,
  type DiceStreak,
} from './diceEngine';
import { useDice } from './diceStore';
import styles from './DicePage.module.css';

type Mode = 'dice' | 'coin' | 'range' | 'lottery';

const SIDE_OPTIONS = [4, 6, 8, 10, 12, 20, 100];

/** `shared/ui/Die` の CSS アニメーション(0.9秒)と揃える。 */
const DIE_ROLL_ANIMATION_MS = 900;
/** コインが回転する見た目の長さ。 */
const COIN_FLIP_ANIMATION_MS = 800;
/** 数の範囲・くじ引きで、結果を出す前に高速でスクロールして見せる長さ。 */
const SCRAMBLE_ANIMATION_MS = 1000;
const SCRAMBLE_TICK_MS = 50;

export default function DicePage() {
  const [mode, setMode] = useState<Mode>('dice');

  const [diceCount, setDiceCount] = useState(1);
  const [sides, setSides] = useState(6);
  const [diceResult, setDiceResult] = useState<number[] | null>(null);
  const [diceSpin, setDiceSpin] = useState(0);
  const [diceSpins, setDiceSpins] = useState<DiceSpin[]>([]);
  const [isDiceRolling, setIsDiceRolling] = useState(false);
  const diceRollTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const diceStreakRef = useRef<DiceStreak>(INITIAL_DICE_STREAK);

  const [coinResult, setCoinResult] = useState<CoinFace | null>(null);
  const [coinRotation, setCoinRotation] = useState(0);

  const [rangeMin, setRangeMin] = useState('1');
  const [rangeMax, setRangeMax] = useState('100');
  const [rangeResult, setRangeResult] = useState<number | null>(null);
  const [rangeDisplay, setRangeDisplay] = useState<number | null>(null);
  const rangeScrambleRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const { choices, addChoice, removeChoice } = useDice();
  const [choiceInput, setChoiceInput] = useState('');
  const [lotteryResult, setLotteryResult] = useState<string | null>(null);
  const [lotteryDisplay, setLotteryDisplay] = useState<string | null>(null);
  const lotteryScrambleRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const hydrated = useHydrated(useDice);
  const sleipnirEnabled = useSecrets((s) => s.isSecretEnabled('sleipnir'));
  const discoverSecret = useSecrets((s) => s.discoverSecret);

  useEffect(
    () => () => {
      if (diceRollTimeoutRef.current) clearTimeout(diceRollTimeoutRef.current);
      if (rangeScrambleRef.current) clearInterval(rangeScrambleRef.current);
      if (lotteryScrambleRef.current) clearInterval(lotteryScrambleRef.current);
    },
    [],
  );

  if (!hydrated) return <HydrationPending />;

  const rollTheDice = () => {
    vibrate(20);
    const result = rollDice(diceCount, sides);
    setDiceResult(result);
    setDiceSpin((s) => s + 1);
    setDiceSpins(result.map(() => randomDiceSpin()));

    // T-707「スレイプニル」: 1個振りのときだけ連続記録を追う(複数個では「同じ目」の
    // 対象がぶれるため)。個数を切り替えたらリセットする。
    if (diceCount === 1 && result[0] !== undefined) {
      diceStreakRef.current = updateDiceStreak(diceStreakRef.current, result[0]);
      if (sleipnirEnabled && hasSleipnirStreak(diceStreakRef.current)) discoverSecret('sleipnir');
    } else {
      diceStreakRef.current = INITIAL_DICE_STREAK;
    }

    if (diceRollTimeoutRef.current) clearTimeout(diceRollTimeoutRef.current);
    if (prefersReducedMotion()) {
      setIsDiceRolling(false);
      return;
    }
    setIsDiceRolling(true);
    diceRollTimeoutRef.current = setTimeout(() => setIsDiceRolling(false), DIE_ROLL_ANIMATION_MS);
  };

  const flip = () => {
    vibrate(20);
    const result = flipCoin();
    setCoinResult(result);
    const targetParity = result === 'tails' ? 180 : 0;
    if (prefersReducedMotion()) {
      // 演出は飛ばすが、結果に対応する面(0=表/180=裏)には必ず合わせる。
      setCoinRotation(targetParity);
      return;
    }
    const turns = 4 + Math.floor(Math.random() * 3);
    setCoinRotation((prev) => Math.ceil(prev / 360) * 360 + turns * 360 + targetParity);
  };

  const pickRange = () => {
    const min = Number(rangeMin);
    const max = Number(rangeMax);
    if (!Number.isFinite(min) || !Number.isFinite(max)) return;
    vibrate(20);
    const lo = Math.min(Math.trunc(min), Math.trunc(max));
    const hi = Math.max(Math.trunc(min), Math.trunc(max));
    const result = randomInRange(lo, hi);
    setRangeResult(result);

    if (rangeScrambleRef.current) clearInterval(rangeScrambleRef.current);
    if (prefersReducedMotion()) {
      setRangeDisplay(result);
      return;
    }
    const startedAt = Date.now();
    rangeScrambleRef.current = setInterval(() => {
      if (Date.now() - startedAt >= SCRAMBLE_ANIMATION_MS) {
        if (rangeScrambleRef.current) clearInterval(rangeScrambleRef.current);
        setRangeDisplay(result);
        return;
      }
      setRangeDisplay(lo + Math.floor(Math.random() * (hi - lo + 1)));
    }, SCRAMBLE_TICK_MS);
  };

  const draw = () => {
    if (choices.length === 0) return;
    vibrate(20);
    const labels = choices.map((c) => c.label);
    const result = drawLottery(labels);
    setLotteryResult(result);

    if (lotteryScrambleRef.current) clearInterval(lotteryScrambleRef.current);
    if (prefersReducedMotion()) {
      setLotteryDisplay(result);
      return;
    }
    const startedAt = Date.now();
    lotteryScrambleRef.current = setInterval(() => {
      if (Date.now() - startedAt >= SCRAMBLE_ANIMATION_MS) {
        if (lotteryScrambleRef.current) clearInterval(lotteryScrambleRef.current);
        setLotteryDisplay(result);
        return;
      }
      setLotteryDisplay(labels[Math.floor(Math.random() * labels.length)] ?? null);
    }, SCRAMBLE_TICK_MS);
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

          {sides === 6 && diceResult ? (
            <div
              className={styles.dieRow}
              data-testid="dice-result"
              role="img"
              aria-label={`出目 ${diceResult.join(' ')}`}
            >
              {diceResult.map((value, i) => (
                <Die key={i} value={value} rolling={isDiceRolling} spin={diceSpins[i] ?? { x: 0, y: 0, z: 0 }} delayMs={i * 80} />
              ))}
            </div>
          ) : (
            <p key={diceSpin} className={styles.result} data-testid="dice-result">
              {diceResult ? diceResult.join(' ') : '?'}
            </p>
          )}

          <Button variant="primary" block onClick={rollTheDice} data-testid="dice-roll">
            振る
          </Button>
        </div>
      ) : null}

      {mode === 'coin' ? (
        <div className={styles.body}>
          <div className={styles.coinScene}>
            <div
              className={styles.coin}
              style={{ transform: `rotateY(${coinRotation}deg)`, transitionDuration: `${COIN_FLIP_ANIMATION_MS}ms` }}
              data-testid="coin-result"
              data-result={coinResult ?? undefined}
            >
              <div className={`${styles.coinFace} ${styles.coinFront}`}>表</div>
              <div className={`${styles.coinFace} ${styles.coinBack}`}>裏</div>
            </div>
          </div>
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
          <p className={styles.result} data-testid="range-result">
            {rangeDisplay ?? rangeResult ?? '?'}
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

          <p className={styles.result} data-testid="lottery-result">
            {lotteryDisplay ?? lotteryResult ?? '?'}
          </p>
          <Button variant="primary" block onClick={draw} disabled={choices.length === 0} data-testid="lottery-draw">
            引く
          </Button>
        </div>
      ) : null}
    </div>
  );
}
