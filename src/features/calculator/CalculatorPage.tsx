import { useRef, useState } from 'react';
import { vibrate } from '@/shared/audio/sound';
import { Button } from '@/shared/ui/Button';
import { EmptyState } from '@/shared/ui/EmptyState';
import { HydrationPending } from '@/shared/ui/HydrationPending';
import { useHydrated } from '@/shared/storage/persist';
import { useSecrets } from '@/shared/secrets/secretsStore';
import { useLongPress } from '@/shared/secrets/useLongPress';
import { LOKASENNA_DURATION_MS, randomLokasennaLine } from '@/shared/secrets/lokasenna';
import {
  appendDigit,
  appendDot,
  appendOperator,
  applyPercent,
  applySign,
  DIV_ZERO_LINE_DURATION_MS,
  evaluate,
  formatNumber,
  randomDivZeroLine,
  type Op,
} from './calculatorEngine';
import { useCalculator } from './calculatorStore';
import styles from './CalculatorPage.module.css';

/**
 * 電卓画面。計算ロジックは calculatorEngine.ts の純関数に任せ、
 * ここでは「今の式(expr)・エラー中か・直前に=を押したか」だけを状態に持つ。
 */
type CalcState = {
  expr: string;
  error: boolean;
  /** 直前に = を押した直後か。次に数字を押すと新しい入力として上書きする。 */
  justEvaluated: boolean;
};

const INITIAL: CalcState = { expr: '', error: false, justEvaluated: false };

export default function CalculatorPage() {
  const [calc, setCalc] = useState<CalcState>(INITIAL);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [lokasennaLine, setLokasennaLine] = useState<string | null>(null);
  const lokasennaTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [divZeroLine, setDivZeroLine] = useState<string | null>(null);
  const divZeroTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { history, add, clear } = useCalculator();
  const hydrated = useHydrated(useCalculator);

  const lokasennaEnabled = useSecrets((s) => s.isSecretEnabled('lokasenna'));
  const divZeroEnabled = useSecrets((s) => s.isSecretEnabled('div-zero-taunt'));
  const discoverSecret = useSecrets((s) => s.discoverSecret);
  const acLongPress = useLongPress(() => {
    if (!lokasennaEnabled) return;
    if (lokasennaTimerRef.current) clearTimeout(lokasennaTimerRef.current);
    setLokasennaLine(randomLokasennaLine());
    discoverSecret('lokasenna');
    lokasennaTimerRef.current = setTimeout(() => setLokasennaLine(null), LOKASENNA_DURATION_MS);
  });

  if (!hydrated) return <HydrationPending />;

  const press = (fn: () => void) => {
    vibrate(10);
    fn();
  };

  const onDigit = (d: string) =>
    press(() =>
      setCalc((s) =>
        s.error || s.justEvaluated
          ? { expr: d, error: false, justEvaluated: false }
          : { ...s, expr: appendDigit(s.expr, d) },
      ),
    );

  const onDot = () =>
    press(() =>
      setCalc((s) =>
        s.error || s.justEvaluated
          ? { expr: '0.', error: false, justEvaluated: false }
          : { ...s, expr: appendDot(s.expr) },
      ),
    );

  const onOperator = (op: Op) =>
    press(() =>
      setCalc((s) => (s.error ? s : { expr: appendOperator(s.expr, op), error: false, justEvaluated: false })),
    );

  const onSign = () =>
    press(() => setCalc((s) => (s.error ? s : { ...s, expr: applySign(s.expr) })));

  const onPercent = () =>
    press(() => setCalc((s) => (s.error ? s : { ...s, expr: applyPercent(s.expr) })));

  const onEquals = () =>
    press(() =>
      setCalc((s) => {
        if (s.error || s.justEvaluated) return s;
        const result = evaluate(s.expr);
        if (result === 'div-zero') {
          if (divZeroEnabled) {
            if (divZeroTimerRef.current) clearTimeout(divZeroTimerRef.current);
            setDivZeroLine(randomDivZeroLine());
            discoverSecret('div-zero-taunt');
            divZeroTimerRef.current = setTimeout(() => setDivZeroLine(null), DIV_ZERO_LINE_DURATION_MS);
          }
          return { expr: s.expr, error: true, justEvaluated: false };
        }
        if (result === 'error') return { expr: s.expr, error: true, justEvaluated: false };
        const resultStr = formatNumber(result);
        add(s.expr, resultStr);
        return { expr: resultStr, error: false, justEvaluated: true };
      }),
    );

  const onClear = () => press(() => setCalc(INITIAL));

  const onReuse = (result: string) => {
    setCalc({ expr: result, error: false, justEvaluated: true });
    setHistoryOpen(false);
  };

  const display = lokasennaLine ?? (calc.error ? 'エラー' : calc.expr === '' ? '0' : calc.expr);

  return (
    <div className={styles.page}>
      <div className={styles.displayArea}>
        <button
          type="button"
          className={styles.historyButton}
          onClick={() => setHistoryOpen(true)}
          aria-label="履歴を見る"
          data-testid="calculator-history-open"
        >
          🕘
        </button>
        <div className={styles.displayColumn}>
          {divZeroLine ? (
            <p className={styles.divZeroCaption} data-testid="calculator-div-zero-taunt">
              {divZeroLine}
            </p>
          ) : null}
          <p className={styles.display} data-testid="calculator-display" aria-live="polite">
            {display}
          </p>
        </div>
      </div>

      <div className={styles.keypad}>
        <Button className={styles.key} onClick={onClear} data-testid="calculator-key-ac" {...acLongPress}>
          AC
        </Button>
        <Button className={styles.key} onClick={onSign} aria-label="符号切り替え">
          ±
        </Button>
        <Button className={styles.key} onClick={onPercent}>
          %
        </Button>
        <Button variant="primary" className={styles.key} onClick={() => onOperator('÷')}>
          ÷
        </Button>

        <Button className={styles.key} onClick={() => onDigit('7')}>
          7
        </Button>
        <Button className={styles.key} onClick={() => onDigit('8')}>
          8
        </Button>
        <Button className={styles.key} onClick={() => onDigit('9')}>
          9
        </Button>
        <Button variant="primary" className={styles.key} onClick={() => onOperator('×')}>
          ×
        </Button>

        <Button className={styles.key} onClick={() => onDigit('4')}>
          4
        </Button>
        <Button className={styles.key} onClick={() => onDigit('5')}>
          5
        </Button>
        <Button className={styles.key} onClick={() => onDigit('6')}>
          6
        </Button>
        <Button variant="primary" className={styles.key} onClick={() => onOperator('-')}>
          −
        </Button>

        <Button className={styles.key} onClick={() => onDigit('1')}>
          1
        </Button>
        <Button className={styles.key} onClick={() => onDigit('2')}>
          2
        </Button>
        <Button className={styles.key} onClick={() => onDigit('3')}>
          3
        </Button>
        <Button variant="primary" className={styles.key} onClick={() => onOperator('+')}>
          +
        </Button>

        <Button className={`${styles.key} ${styles.zero}`} onClick={() => onDigit('0')}>
          0
        </Button>
        <Button className={styles.key} onClick={onDot}>
          .
        </Button>
        <Button
          variant="primary"
          className={styles.key}
          onClick={onEquals}
          data-testid="calculator-key-equals"
        >
          =
        </Button>
      </div>

      {historyOpen ? (
        <div className={styles.backdrop} onClick={() => setHistoryOpen(false)}>
          <div
            className={styles.sheet}
            role="dialog"
            aria-modal="true"
            aria-label="計算履歴"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className={styles.sheetTitle}>履歴</h2>
            {history.length === 0 ? (
              <EmptyState icon="🕘" title="履歴はまだありません" hint="計算すると、ここに残ります。" />
            ) : (
              <ul className={styles.historyList} data-testid="calculator-history-list">
                {history.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      className={styles.historyRow}
                      onClick={() => onReuse(item.result)}
                      data-testid="calculator-history-row"
                    >
                      <span className={styles.historyExpr}>{item.expr} =</span>
                      <span className={styles.historyResult}>{item.result}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <div className={styles.sheetActions}>
              {history.length > 0 ? (
                <Button variant="danger" onClick={clear} data-testid="calculator-history-clear">
                  履歴を消す
                </Button>
              ) : null}
              <Button onClick={() => setHistoryOpen(false)}>閉じる</Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
