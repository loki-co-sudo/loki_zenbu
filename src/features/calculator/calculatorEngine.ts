/**
 * 電卓の計算ロジック。**画面(CalculatorPage)とは混ぜない。**
 * すべて文字列の式(`expr`)を入力とする純関数で、React の状態には触れない。
 *
 * 式は `12+3×4` のように、押されたボタンの文字をそのまま連結した文字列で持つ。
 * 演算子の優先順位(× ÷ を先に計算する)があるので、単純な左から右への
 * チェイン計算(iOS標準電卓のような方式)ではない。
 */

export type Op = '+' | '-' | '×' | '÷';
const OPERATORS: readonly Op[] = ['+', '-', '×', '÷'];

function isOp(ch: string): ch is Op {
  return (OPERATORS as readonly string[]).includes(ch);
}

/**
 * 式の末尾から見て、最後の「本物の演算子」(符号のマイナスではない方)の位置。
 * 無ければ -1。
 *
 * `-` は「先頭」または「演算子の直後」にあれば符号(数値の一部)として扱う。
 * 例: `12+-5` の2つ目の `-` は符号、1つ目の `+` が本物の演算子。
 */
function lastOperatorIndex(expr: string): number {
  for (let i = expr.length - 1; i >= 0; i--) {
    const ch = expr[i]!;
    if (!isOp(ch)) continue;
    const isSign = ch === '-' && (i === 0 || isOp(expr[i - 1]!));
    if (!isSign) return i;
  }
  return -1;
}

/** 空文字(数値がまだ無い)は NaN にする。`Number('')` が 0 になるのを防ぐため。 */
function parseSegment(s: string): number {
  if (s === '' || s === '-') return NaN;
  return Number(s);
}

/** 式を数値と演算子のトークン列に分解する。符号のマイナスは数値に含める。 */
export function tokenize(expr: string): (number | Op)[] {
  const tokens: (number | Op)[] = [];
  let current = '';
  for (const ch of expr) {
    const isSign = ch === '-' && current === '' && (tokens.length === 0 || isOp(tokens[tokens.length - 1] as string));
    if (isOp(ch) && !isSign) {
      tokens.push(parseSegment(current));
      tokens.push(ch);
      current = '';
    } else {
      current += ch;
    }
  }
  tokens.push(parseSegment(current));
  return tokens;
}

/**
 * 浮動小数の誤差を丸める。`0.1+0.2` のような誤差は有効桁で消し、
 * `0.3-0.1-0.2` のようなほぼ0の誤差(`-2.77...e-17`)は0に丸める。
 */
function roundResult(n: number): number {
  if (Math.abs(n) < 1e-10) return 0;
  return Number(n.toPrecision(12));
}

/**
 * 式を評価する。演算子の優先順位を守る(× ÷ を先に畳み込んでから + − を計算する)。
 * 空の数値・非有限の結果は `'error'` を返す(呼び出し側で「エラー」表示にする)。
 * **ゼロ除算だけは `'div-zero'`** を返し区別する(T-713、画面側でロキ的な
 * 一言を添える演出に使う。エラー表示や以降の操作自体は変えない)。
 */
export function evaluate(expr: string): number | 'error' | 'div-zero' {
  const tokens = tokenize(expr);
  const first = tokens[0];
  if (typeof first !== 'number' || Number.isNaN(first)) return 'error';

  // 1段目: × と ÷ を先に畳み込む
  const stage1: (number | Op)[] = [first];
  for (let i = 1; i < tokens.length; i += 2) {
    const op = tokens[i] as Op;
    const num = tokens[i + 1] as number;
    if (Number.isNaN(num)) return 'error';
    if (op === '×' || op === '÷') {
      const prev = stage1[stage1.length - 1] as number;
      if (op === '÷' && num === 0) return 'div-zero';
      stage1[stage1.length - 1] = op === '×' ? prev * num : prev / num;
    } else {
      stage1.push(op, num);
    }
  }

  // 2段目: + と − を左から
  let total = stage1[0] as number;
  for (let i = 1; i < stage1.length; i += 2) {
    const op = stage1[i] as Op;
    const num = stage1[i + 1] as number;
    total = op === '+' ? total + num : total - num;
  }

  if (!Number.isFinite(total)) return 'error';
  return roundResult(total);
}

export function formatNumber(n: number): string {
  return String(n);
}

// ---- 入力の組み立て(式文字列を作る側の純関数) ----

export function appendDigit(expr: string, digit: string): string {
  return expr + digit;
}

/** 今入力中の数値セグメント(直近の演算子より後ろ)に小数点を1つだけ許す。 */
export function appendDot(expr: string): string {
  const idx = lastOperatorIndex(expr);
  const segment = expr.slice(idx + 1);
  if (segment.includes('.')) return expr;
  return expr + (segment === '' ? '0.' : '.');
}

/**
 * 演算子を追加する。直前がまだ数値を打っていない演算子(または符号だけ)なら
 * 置き換える(例: `12+` の後に `×` を押すと `12×` になる)。
 */
export function appendOperator(expr: string, op: Op): string {
  if (expr === '') return op === '-' ? '-' : expr;

  const idx = lastOperatorIndex(expr);
  const segment = expr.slice(idx + 1);
  if (segment === '' || segment === '-') {
    const prefix = idx === -1 ? '' : expr.slice(0, idx);
    return prefix + op;
  }
  return expr + op;
}

/** 今入力中の数値セグメントの符号を反転する。 */
export function applySign(expr: string): string {
  const idx = lastOperatorIndex(expr);
  const prefix = expr.slice(0, idx + 1);
  const segment = expr.slice(idx + 1);
  if (segment === '') return expr;
  const value = Number(segment);
  if (Number.isNaN(value)) return expr;
  return prefix + String(-value);
}

/**
 * 今入力中の数値セグメントを100で割る。
 *
 * **決めごと**: iOS標準電卓のような「もう一方の数に対する割合」(例: `50+10%` → `50+5`)
 * ではなく、単純に「その数値 ÷ 100」として扱う。文脈に応じた解釈は複雑になりすぎるため。
 */
export function applyPercent(expr: string): string {
  const idx = lastOperatorIndex(expr);
  const prefix = expr.slice(0, idx + 1);
  const segment = expr.slice(idx + 1);
  if (segment === '') return expr;
  const value = Number(segment);
  if (Number.isNaN(value)) return expr;
  return prefix + String(value / 100);
}

/**
 * T-713(ユーザー提案): ゼロ除算をしたときだけ表示する、ロキ的な皮肉の一言集。
 * 演出用の文言のみで、`evaluate()` の `'div-zero'` 判定自体はここでは変えない。
 */
export const DIV_ZERO_LINES = [
  '無を無限に割っても、出てくるのはやはり無だ。',
  'ゼロで割ろうとは、境界を試したいのか？付き合ってやろう。',
  '答えは出ない。世界にはそういう問いもある。',
] as const;

/** 切り替わって見えている時間(ms)。lokasenna と同じ長さに揃えた。 */
export const DIV_ZERO_LINE_DURATION_MS = 3000;

export function randomDivZeroLine(): string {
  const index = Math.floor(Math.random() * DIV_ZERO_LINES.length);
  return DIV_ZERO_LINES[index] ?? DIV_ZERO_LINES[0];
}
