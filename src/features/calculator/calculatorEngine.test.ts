import { describe, expect, it } from 'vitest';
import {
  appendDigit,
  appendDot,
  appendOperator,
  applyPercent,
  applySign,
  DIV_ZERO_LINES,
  evaluate,
  formatNumber,
  randomDivZeroLine,
  tokenize,
} from './calculatorEngine';

describe('tokenize', () => {
  it('数値と演算子に分解する', () => {
    expect(tokenize('12+3×4')).toEqual([12, '+', 3, '×', 4]);
  });

  it('先頭のマイナスは符号として数値に含める', () => {
    expect(tokenize('-5+3')).toEqual([-5, '+', 3]);
  });

  it('演算子の直後のマイナスは符号として数値に含める', () => {
    expect(tokenize('12+-5')).toEqual([12, '+', -5]);
  });
});

describe('evaluate: 演算子の優先順位', () => {
  it('12 + 3 × 4 は × を先に計算して 24 になる(60にはならない)', () => {
    // チェイン計算(iOS標準電卓)なら (12+3)×4=60 だが、
    // このアプリは優先順位を守るので 12+(3×4)=24 が正しい。
    expect(evaluate('12+3×4')).toBe(24);
  });

  it('3 + 4 × 2 ÷ 2 - 1 は 4×2÷2(=4) を先に計算して 6 になる', () => {
    expect(evaluate('3+4×2÷2-1')).toBe(6);
  });
});

describe('evaluate: 連続演算', () => {
  it('1+2+3 は 6', () => {
    expect(evaluate('1+2+3')).toBe(6);
  });

  it('2×3×4 は 24', () => {
    expect(evaluate('2×3×4')).toBe(24);
  });
});

describe('evaluate: ゼロ除算', () => {
  it('10÷0 は他のエラーと区別できる div-zero を返す(T-713)', () => {
    expect(evaluate('10÷0')).toBe('div-zero');
  });

  it('式の途中のゼロ除算も div-zero', () => {
    expect(evaluate('5+10÷0')).toBe('div-zero');
  });
});

describe('randomDivZeroLine: ゼロ除算の一言(T-713)', () => {
  it('文言集の中から1つを返す', () => {
    for (let i = 0; i < 20; i++) {
      expect(DIV_ZERO_LINES).toContain(randomDivZeroLine());
    }
  });
});

describe('evaluate: 丸め', () => {
  it('0.1+0.2 は誤差を出さず 0.3', () => {
    expect(evaluate('0.1+0.2')).toBe(0.3);
  });

  it('0.3-0.1-0.2 はほぼ0の誤差を0に丸める', () => {
    expect(evaluate('0.3-0.1-0.2')).toBe(0);
  });

  it('割り切れない場合は有効桁で丸める', () => {
    expect(evaluate('10÷3')).toBe(3.33333333333);
  });
});

describe('evaluate: 不正な式', () => {
  it('空文字はエラー', () => {
    expect(evaluate('')).toBe('error');
  });

  it('末尾が演算子で終わる(オペランド無し)式もエラー', () => {
    expect(evaluate('12+')).toBe('error');
  });
});

describe('appendDigit / appendDot', () => {
  it('数字をそのまま連結する', () => {
    expect(appendDigit('12', '3')).toBe('123');
  });

  it('小数点は現在の数値セグメントに1つだけ', () => {
    expect(appendDot('12')).toBe('12.');
    expect(appendDot('12.5')).toBe('12.5');
  });

  it('演算子の直後に小数点を押すと 0. から始まる', () => {
    expect(appendDot('12+')).toBe('12+0.');
  });
});

describe('appendOperator', () => {
  it('通常は末尾に追加する', () => {
    expect(appendOperator('12', '+')).toBe('12+');
  });

  it('末尾がまだ数値のない演算子なら置き換える', () => {
    expect(appendOperator('12+', '×')).toBe('12×');
  });

  it('空の式に - を押すと符号として先頭に付く', () => {
    expect(appendOperator('', '-')).toBe('-');
  });

  it('空の式に - 以外を押しても無視する', () => {
    expect(appendOperator('', '+')).toBe('');
  });
});

describe('applySign', () => {
  it('現在の数値セグメントの符号を反転する', () => {
    expect(applySign('50')).toBe('-50');
  });

  it('演算子の後ろの数値だけを反転し、演算子自体は変えない', () => {
    expect(applySign('100-50')).toBe('100--50');
    expect(evaluate('100-50')).toBe(50);
    expect(evaluate(applySign('100-50'))).toBe(150);
  });
});

describe('applyPercent: %の解釈', () => {
  // 決めごと: iOS標準電卓のような「もう一方に対する割合」ではなく、
  // 単純に現在の数値を100で割る。
  it('単独の数値は単純に100で割る', () => {
    expect(applyPercent('50')).toBe('0.5');
  });

  it('演算子の後ろの数値だけを100で割る', () => {
    expect(applyPercent('100+50')).toBe('100+0.5');
  });
});

describe('formatNumber', () => {
  it('数値を文字列にする', () => {
    expect(formatNumber(24)).toBe('24');
    expect(formatNumber(0.5)).toBe('0.5');
  });
});
