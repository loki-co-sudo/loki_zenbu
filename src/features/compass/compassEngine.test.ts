import { describe, expect, it } from 'vitest';
import { cardinalOf, headingFromEvent, isTrueNorth } from './compassEngine';

describe('headingFromEvent', () => {
  it('webkitCompassHeading があればそれをそのまま使う(iOS)', () => {
    expect(headingFromEvent({ alpha: 999, webkitCompassHeading: 90 })).toBe(90);
  });

  it('webkitCompassHeading が無ければ alpha から 360-alpha で求める', () => {
    expect(headingFromEvent({ alpha: 0 })).toBe(0);
    expect(headingFromEvent({ alpha: 90 })).toBe(270);
    expect(headingFromEvent({ alpha: 350 })).toBe(10);
  });

  it('alpha が null なら null(センサーがまだ値を返していない)', () => {
    expect(headingFromEvent({ alpha: null })).toBeNull();
  });

  it('0〜360度の範囲に正規化する', () => {
    expect(headingFromEvent({ alpha: 999, webkitCompassHeading: 370 })).toBe(10);
    expect(headingFromEvent({ alpha: 999, webkitCompassHeading: -10 })).toBe(350);
  });
});

describe('cardinalOf: 16方位', () => {
  it('主要な方位が正しい', () => {
    expect(cardinalOf(0)).toBe('北');
    expect(cardinalOf(90)).toBe('東');
    expect(cardinalOf(180)).toBe('南');
    expect(cardinalOf(270)).toBe('西');
  });

  it('境界(348.75〜11.25度)は北に丸まる', () => {
    expect(cardinalOf(350)).toBe('北');
    expect(cardinalOf(10)).toBe('北');
  });

  it('360度以上/負の値も正規化して扱う', () => {
    expect(cardinalOf(360)).toBe('北');
    expect(cardinalOf(-90)).toBe('西');
  });
});

describe('isTrueNorth: 真北判定(T-716)', () => {
  it('ちょうど0度は true', () => {
    expect(isTrueNorth(0)).toBe(true);
  });

  it('許容誤差(既定2度)の範囲内は true(0度側)', () => {
    expect(isTrueNorth(1.5)).toBe(true);
    expect(isTrueNorth(2)).toBe(true);
  });

  it('許容誤差の範囲内は true(360度側、境界をまたぐ)', () => {
    expect(isTrueNorth(358.5)).toBe(true);
    expect(isTrueNorth(358)).toBe(true);
  });

  it('許容誤差を超えると false', () => {
    expect(isTrueNorth(3)).toBe(false);
    expect(isTrueNorth(357)).toBe(false);
    expect(isTrueNorth(180)).toBe(false);
  });

  it('許容誤差を指定できる', () => {
    expect(isTrueNorth(5, 10)).toBe(true);
    expect(isTrueNorth(5, 1)).toBe(false);
  });
});
