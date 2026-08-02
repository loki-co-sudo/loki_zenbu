import { describe, expect, it } from 'vitest';
import { sparklinePoints } from './sparkline';

describe('sparklinePoints', () => {
  it('件数ぶんの点を、各セルの中央のx座標で返す', () => {
    const points = sparklinePoints([20, 22, 21], 30, 40);
    expect(points).toHaveLength(3);
    expect(points[0]!.x).toBe(5);
    expect(points[1]!.x).toBe(15);
    expect(points[2]!.x).toBe(25);
  });

  it('最大値が上端(yが小さい)、最小値が下端(yが大きい)になる', () => {
    const points = sparklinePoints([10, 30], 20, 40, 6);
    expect(points[0]!.y).toBeGreaterThan(points[1]!.y);
    expect(points[0]!.y).toBe(40 - 6);
    expect(points[1]!.y).toBe(6);
  });

  it('全て同じ値なら、中央の高さで水平な線になる', () => {
    const points = sparklinePoints([15, 15, 15], 30, 40);
    expect(points[0]!.y).toBe(points[1]!.y);
    expect(points[1]!.y).toBe(points[2]!.y);
  });

  it('nullの点は結果から除く(欠測区間は線が途切れる)', () => {
    const points = sparklinePoints([10, null, 30], 30, 40);
    expect(points).toHaveLength(2);
    expect(points[0]!.x).toBe(5);
    expect(points[1]!.x).toBe(25);
  });

  it('空配列・全欠測は空配列を返す(例外を投げない)', () => {
    expect(sparklinePoints([], 30, 40)).toEqual([]);
    expect(sparklinePoints([null, null], 30, 40)).toEqual([]);
  });

  it('幅か高さが0以下でも例外を投げず空配列', () => {
    expect(sparklinePoints([1, 2], 0, 40)).toEqual([]);
    expect(sparklinePoints([1, 2], 30, 0)).toEqual([]);
  });
});
