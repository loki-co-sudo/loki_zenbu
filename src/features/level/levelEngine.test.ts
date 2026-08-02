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

  it('z の符号が逆(実機で確認された iPhone のケース)でも、水平なら傾き0', () => {
    // 仕様上は水平・画面上向きで z が +9.8 になるはずだが、実機(iPhone、
    // 2026-08-02にユーザー報告)では -9.8 を返すことを確認した。分母を
    // sqrt(x²+z²) にしているので z の符号に関わらず0になる(旧式の
    // atan2(y, z) / atan2(x, z) だとこの入力で ±180 に近い値になっていた)。
    const tilt = tiltFromGravity({ x: 0, y: 0, z: -9.8 });
    expect(tilt?.frontBackDeg).toBeCloseTo(0, 5);
    expect(tilt?.leftRightDeg).toBeCloseTo(0, 5);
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

  it('範囲を超えたら、x/yを個別にではなく、ベクトルの大きさをmaxOffsetPxへ丸める(円形クランプ)', () => {
    // x/yを個別に±70へクランプすると中心からの距離が最大70√2≈99になり、
    // 円い器(半径106px)の縁で気泡が欠けて見えるバグがあった。
    // ベクトルの大きさそのものを70に丸めるので、対称な入力なら x=y=70/√2 になる。
    const offset = bubbleOffset({ frontBackDeg: -1000, leftRightDeg: 1000 }, 30, 70);
    const magnitude = Math.hypot(offset.x, offset.y);
    expect(magnitude).toBeCloseTo(70, 5);
    expect(offset.x).toBeCloseTo(offset.y, 5);
  });
});
