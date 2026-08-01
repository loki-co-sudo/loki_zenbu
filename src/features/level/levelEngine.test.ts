import { describe, expect, it } from 'vitest';
import { bubbleOffset, calibrate, isLevel, tiltFromGravity } from './levelEngine';

describe('tiltFromGravity', () => {
  it('端末が完全に水平(z軸だけに重力)なら傾き0', () => {
    const tilt = tiltFromGravity({ x: 0, y: 0, z: 9.8 });
    expect(tilt?.frontBackDeg).toBeCloseTo(0, 5);
    expect(tilt?.leftRightDeg).toBeCloseTo(0, 5);
  });

  it('前後に傾くと frontBackDeg が変わる', () => {
    const tilt = tiltFromGravity({ x: 0, y: 9.8, z: 0 });
    expect(tilt?.frontBackDeg).toBeCloseTo(90, 5);
  });

  it('左右に傾くと leftRightDeg が変わる', () => {
    const tilt = tiltFromGravity({ x: 9.8, y: 0, z: 0 });
    expect(tilt?.leftRightDeg).toBeCloseTo(90, 5);
  });

  it('値が取れなければ null', () => {
    expect(tiltFromGravity({ x: null, y: 0, z: 0 })).toBeNull();
  });
});

describe('calibrate: 較正', () => {
  it('基準との差を返す', () => {
    const result = calibrate({ frontBackDeg: 12, leftRightDeg: -5 }, { frontBackDeg: 10, leftRightDeg: -5 });
    expect(result).toEqual({ frontBackDeg: 2, leftRightDeg: 0 });
  });
});

describe('isLevel: 水平判定', () => {
  it('しきい値以内なら水平', () => {
    expect(isLevel({ frontBackDeg: 1, leftRightDeg: -1.5 })).toBe(true);
  });

  it('しきい値を超えたら水平ではない', () => {
    expect(isLevel({ frontBackDeg: 3, leftRightDeg: 0 })).toBe(false);
    expect(isLevel({ frontBackDeg: 0, leftRightDeg: -3 })).toBe(false);
  });
});

describe('bubbleOffset: 気泡は高い方(低く傾いた側と反対)へ寄る', () => {
  it('水平なら中央(オフセット0)', () => {
    expect(bubbleOffset({ frontBackDeg: 0, leftRightDeg: 0 }, 30, 70)).toEqual({ x: 0, y: 0 });
  });

  it('上端側(手前)が下がると、高い下端側=画面下(CSSのY正方向)へ寄る', () => {
    const offset = bubbleOffset({ frontBackDeg: -15, leftRightDeg: 0 }, 30, 70);
    expect(offset.y).toBeGreaterThan(0);
  });

  it('右端が下がると、高い左側=画面左(負のX)へ寄る', () => {
    const offset = bubbleOffset({ frontBackDeg: 0, leftRightDeg: -15 }, 30, 70);
    expect(offset.x).toBeLessThan(0);
  });

  it('範囲を超えたらオフセットの上限でクランプされる', () => {
    const offset = bubbleOffset({ frontBackDeg: -1000, leftRightDeg: 1000 }, 30, 70);
    expect(offset.y).toBe(70);
    expect(offset.x).toBe(70);
  });
});
