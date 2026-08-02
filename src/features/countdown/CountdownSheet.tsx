import { useState } from 'react';
import { Button } from '@/shared/ui/Button';
import type { CountdownInput, CountdownItem } from './countdownStore';
import styles from './CountdownSheet.module.css';

type Props = {
  /** 未指定なら追加モード。指定すると編集モードで初期値を出す。 */
  initial?: CountdownItem;
  onSave: (input: CountdownInput) => void;
  onDelete?: () => void;
  onClose: () => void;
};

/** 記念日の追加・編集シート。 */
export function CountdownSheet({ initial, onSave, onDelete, onClose }: Props) {
  const [emoji, setEmoji] = useState(initial?.emoji ?? '🎉');
  const [title, setTitle] = useState(initial?.title ?? '');
  const [date, setDate] = useState(initial?.date ?? '');
  const [repeatYearly, setRepeatYearly] = useState(initial?.repeatYearly ?? false);

  const handleSave = () => {
    onSave({ title, date, emoji, repeatYearly });
  };

  return (
    <div className={styles.backdrop} onClick={onClose}>
      <div
        className={styles.sheet}
        role="dialog"
        aria-modal="true"
        aria-label={initial ? '記念日を編集' : '記念日を追加'}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className={styles.title}>{initial ? '記念日を編集' : '記念日を追加'}</h2>

        <div className={styles.field}>
          <span className={styles.fieldLabel}>絵文字・名前</span>
          <div className={styles.row}>
            <input
              type="text"
              className={styles.emojiInput}
              value={emoji}
              onChange={(e) => setEmoji(e.target.value)}
              aria-label="絵文字"
              data-testid="countdown-emoji-input"
            />
            <input
              type="text"
              className={styles.titleInput}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="記念日"
              aria-label="名前"
              data-testid="countdown-title-input"
            />
          </div>
        </div>

        <label className={styles.field}>
          <span className={styles.fieldLabel}>日付</span>
          <input
            type="date"
            className={styles.dateInput}
            value={date}
            onChange={(e) => setDate(e.target.value)}
            data-testid="countdown-date-input"
          />
        </label>

        <div className={styles.field}>
          <button
            type="button"
            className={styles.yearlyToggle}
            aria-pressed={repeatYearly}
            onClick={() => setRepeatYearly((v) => !v)}
          >
            {repeatYearly ? '✓ ' : ''}毎年くり返す
          </button>
          <p className={styles.hint}>
            {repeatYearly
              ? '誕生日のように、過ぎたら翌年の同じ日を指します。'
              : '試験日のように、1回だけの記念日です。過ぎても消えず「◯日前」と表示され続けます。'}
          </p>
        </div>

        <div className={styles.actions}>
          <Button
            variant="primary"
            block
            onClick={handleSave}
            disabled={date.trim() === ''}
            data-testid="countdown-save"
          >
            保存
          </Button>
          <div className={styles.actionRow}>
            <Button onClick={onClose}>キャンセル</Button>
            {onDelete ? (
              <Button variant="danger" onClick={onDelete}>
                削除
              </Button>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
