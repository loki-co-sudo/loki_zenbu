import { describe, expect, it } from 'vitest';
import { isPerfectlyEvenSplit, splitBill, type RoundingMethod } from './splitBillEngine';

const METHODS: RoundingMethod[] = ['roundUp', 'roundDown', 'hostAbsorbs'];

describe('splitBill: 合計が必ず一致する不変条件', () => {
  const cases: Array<[number, number]> = [
    [10000, 3],
    [12345, 7],
    [999, 4],
    [100, 2],
    [7, 2],
    [0, 4],
    [5000, 1],
  ];

  for (const [total, people] of cases) {
    for (const method of METHODS) {
      it(`total=${total}, people=${people}, method=${method}`, () => {
        const { perPerson, hostAmount } = splitBill(total, people, method);
        expect(perPerson * (people - 1) + hostAmount).toBeCloseTo(total, 6);
      });
    }
  }
});

describe('splitBill: 各方式の丸め方', () => {
  it('roundUp は100円単位で切上げ、幹事がその分軽くなる', () => {
    const { perPerson, hostAmount } = splitBill(10000, 3, 'roundUp');
    expect(perPerson).toBe(3400);
    expect(hostAmount).toBe(3200);
  });

  it('roundDown は100円単位で切捨て、幹事がその分多く払う', () => {
    const { perPerson, hostAmount } = splitBill(10000, 3, 'roundDown');
    expect(perPerson).toBe(3300);
    expect(hostAmount).toBe(3400);
  });

  it('hostAbsorbs は100円単位に丸めず、円未満の端数だけ幹事が持つ', () => {
    const { perPerson, hostAmount } = splitBill(10000, 3, 'hostAbsorbs');
    expect(perPerson).toBe(3333);
    expect(hostAmount).toBe(3334);
  });
});

describe('splitBill: 境界', () => {
  it('人数1人(幹事のみ)は幹事がすべて払う', () => {
    for (const method of METHODS) {
      const { hostAmount } = splitBill(5000, 1, method);
      expect(hostAmount).toBe(5000);
    }
  });

  it('合計0円はどの方式でも全員0円', () => {
    for (const method of METHODS) {
      const { perPerson, hostAmount } = splitBill(0, 4, method);
      expect(perPerson).toBe(0);
      expect(hostAmount).toBe(0);
    }
  });
});

describe('isPerfectlyEvenSplit: 端数調整が要らない一言の発動条件(T-714)', () => {
  it('ぴったり割り切れると true になる', () => {
    const result = splitBill(10000, 4, 'roundUp');
    expect(isPerfectlyEvenSplit(result, 4)).toBe(true);
  });

  it('端数調整が入る(幹事だけ金額が違う)と false', () => {
    const result = splitBill(10000, 3, 'roundUp');
    expect(isPerfectlyEvenSplit(result, 3)).toBe(false);
  });

  it('人数1人(幹事のみ)は金額が一致していても false(比べる相手がいない)', () => {
    const result = splitBill(5000, 1, 'roundUp');
    expect(isPerfectlyEvenSplit(result, 1)).toBe(false);
  });
});
