import { describe, expect, it } from 'vitest';
import { calibrate, isLevel, tiltFromGravity } from './levelEngine';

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
