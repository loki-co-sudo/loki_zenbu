import { useEffect, useRef, useState } from 'react';
import { BackspaceButton } from './BackspaceButton';
import styles from './NumberField.module.css';

type Props = {
  value: number;
  min: number;
  step?: number;
  onCommit: (n: number) => void;
  className?: string | undefined;
  /**
   * 入力欄の左に「1文字消す」ボタンを添える。純正キーボードのバックスペースが
   * 画面最右端にあり片手では届きにくい、というユーザー指摘(2026-08-04)への対応。
   * 内部の `draft` state を共有するため、外から個別に組むのではなくここで
   * まとめて出す(`draft` を外に持ち出すと二重管理になるため)。
   */
  withBackspace?: boolean;
  'aria-label'?: string | undefined;
  'data-testid'?: string | undefined;
};

/**
 * 整数の設定値を編集する `<input type="number">`。
 *
 * 生の `value` に直接 `Math.max(min, Number(e.target.value) || 0)` を bind すると、
 * 全角消し・バックスペースで一時的に空になった瞬間に `Number('') || 0` → `min` へ
 * 毎キー入力ごとに即座にスナップバックし、新しい値を打ち込めなくなる
 * (2026-08-04、ユーザー報告)。ここではフォーカス中はローカルの文字列(`draft`)を
 * 自由に持たせ、`min` 未満への丸めは blur 時にだけ行う。
 */
export function NumberField({ value, min, step, onCommit, className, withBackspace, ...rest }: Props) {
  const [draft, setDraft] = useState(String(value));
  // フォーカス中かどうかは ref で持つ(state にすると、blur 直後に
  // 「focused が変わった」ことそのものをトリガーに下の effect が再実行され、
  // まだ呼び出し元の再レンダーで更新されていない古い `value` prop で draft を
  // 上書きしてしまう。呼び出し元が onCommit を受けて value を更新するのは
  // このコンポーネントの外の話なので、blur 直後の1フレームはズレうる)。
  const focusedRef = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!focusedRef.current) setDraft(String(value));
  }, [value]);

  const handleChange = (raw: string) => {
    setDraft(raw);
    const n = Number(raw);
    if (raw.trim() !== '' && Number.isFinite(n) && n >= min) onCommit(n);
  };

  const handleBlur = () => {
    const n = Number(draft);
    const clamped = draft.trim() !== '' && Number.isFinite(n) ? Math.max(min, Math.floor(n)) : min;
    onCommit(clamped);
    setDraft(String(clamped));
    focusedRef.current = false;
  };

  const input = (
    <input
      ref={inputRef}
      type="number"
      inputMode="numeric"
      className={className}
      value={draft}
      min={min}
      {...(step !== undefined ? { step } : {})}
      onFocus={() => {
        focusedRef.current = true;
      }}
      onChange={(e) => handleChange(e.target.value)}
      onBlur={handleBlur}
      {...rest}
    />
  );

  if (!withBackspace) return input;

  return (
    <span className={styles.row}>
      <BackspaceButton
        onClick={() => {
          handleChange(draft.slice(0, -1));
          inputRef.current?.focus();
        }}
        data-testid={rest['data-testid'] ? `${rest['data-testid']}-backspace` : undefined}
      />
      {input}
    </span>
  );
}
