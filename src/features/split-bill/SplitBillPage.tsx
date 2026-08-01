import { useEffect, useState } from 'react';
import { EVEN_SPLIT_TAUNT_LINE, isPerfectlyEvenSplit, splitBill, type RoundingMethod } from './splitBillEngine';
import { useSecrets } from '@/shared/secrets/secretsStore';
import styles from './SplitBillPage.module.css';

const METHOD_LABEL: Record<RoundingMethod, string> = {
  roundUp: '切上げ',
  roundDown: '切捨て',
  hostAbsorbs: '幹事が負担',
};

const METHODS: RoundingMethod[] = ['roundUp', 'roundDown', 'hostAbsorbs'];

function formatYen(n: number): string {
  return `¥${Math.round(n).toLocaleString('ja-JP')}`;
}

export default function SplitBillPage() {
  const [totalInput, setTotalInput] = useState('');
  const [people, setPeople] = useState(2);
  const [method, setMethod] = useState<RoundingMethod>('roundUp');

  const total = Number(totalInput);
  const isValid = totalInput.trim() !== '' && Number.isFinite(total);
  const result = isValid ? splitBill(total, people, method) : null;

  const isSecretEnabled = useSecrets((s) => s.isSecretEnabled);
  const discoverSecret = useSecrets((s) => s.discoverSecret);
  const showEvenSplitTaunt =
    result !== null && isPerfectlyEvenSplit(result, people) && isSecretEnabled('even-split-taunt');

  useEffect(() => {
    if (showEvenSplitTaunt) discoverSecret('even-split-taunt');
  }, [showEvenSplitTaunt, discoverSecret]);

  const changePeople = (delta: number) => setPeople((p) => Math.max(1, Math.min(99, p + delta)));

  return (
    <div className={styles.page}>
      <div className={styles.field}>
        <span className={styles.label}>合計金額</span>
        <div className={styles.yenRow}>
          <span className={styles.yenMark}>¥</span>
          <input
            type="text"
            inputMode="numeric"
            className={styles.totalInput}
            value={totalInput}
            onChange={(e) => setTotalInput(e.target.value.replace(/[^0-9]/g, ''))}
            placeholder="0"
            aria-label="合計金額"
            data-testid="split-bill-total"
          />
        </div>
      </div>

      <div className={styles.field}>
        <span className={styles.label}>人数(幹事を含む)</span>
        <div className={styles.stepper}>
          <button
            type="button"
            className={styles.stepBtn}
            onClick={() => changePeople(-1)}
            aria-label="人数を減らす"
          >
            −
          </button>
          <span className={styles.peopleValue} data-testid="split-bill-people">
            {people}人
          </span>
          <button
            type="button"
            className={styles.stepBtn}
            onClick={() => changePeople(1)}
            aria-label="人数を増やす"
          >
            +
          </button>
        </div>
      </div>

      <div className={styles.field}>
        <span className={styles.label}>端数の寄せ方</span>
        <div className={styles.tabs} role="tablist">
          {METHODS.map((m) => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={method === m}
              className={styles.tab}
              onClick={() => setMethod(m)}
            >
              {METHOD_LABEL[m]}
            </button>
          ))}
        </div>
      </div>

      {result ? (
        <div className={styles.result} data-testid="split-bill-result">
          {people > 1 ? (
            <div className={styles.resultRow}>
              <span>1人あたり</span>
              <span className={styles.resultValue} data-testid="split-bill-per-person">
                {formatYen(result.perPerson)}
              </span>
            </div>
          ) : null}
          <div className={styles.resultRow}>
            <span>幹事</span>
            <span className={styles.resultValue} data-testid="split-bill-host">
              {formatYen(result.hostAmount)}
            </span>
          </div>
          {showEvenSplitTaunt ? (
            <p className={styles.evenSplitTaunt} data-testid="split-bill-even-taunt">
              {EVEN_SPLIT_TAUNT_LINE}
            </p>
          ) : null}
        </div>
      ) : (
        <p className={styles.hint}>合計金額を入力してください。</p>
      )}
    </div>
  );
}
