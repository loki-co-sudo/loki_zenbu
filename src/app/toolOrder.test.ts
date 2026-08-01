import { describe, expect, it } from 'vitest';
import { applyCustomOrder, reorderByNearest, type TileRect } from './toolOrder';

const TOOLS = [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }];

describe('applyCustomOrder', () => {
  it('order が空なら元の並びのまま(安定ソート)', () => {
    expect(applyCustomOrder(TOOLS, [])).toEqual(TOOLS);
  });

  it('order に従って並べ替える', () => {
    const result = applyCustomOrder(TOOLS, ['c', 'a', 'd', 'b']);
    expect(result.map((t) => t.id)).toEqual(['c', 'a', 'd', 'b']);
  });

  it('order に無いツールは元の相対順を保ったまま後ろに残る', () => {
    const result = applyCustomOrder(TOOLS, ['c']);
    expect(result.map((t) => t.id)).toEqual(['c', 'a', 'b', 'd']);
  });

  it('order に含まれない未知のIDがあっても無視する', () => {
    const result = applyCustomOrder(TOOLS, ['x', 'c', 'y']);
    expect(result.map((t) => t.id)).toEqual(['c', 'a', 'b', 'd']);
  });
});

describe('reorderByNearest: 2x2グリッドでの並べ替え', () => {
  // a(左上) b(右上)
  // c(左下) d(右下)、各100x100
  const rects = new Map<string, TileRect>([
    ['a', { left: 0, top: 0, width: 100, height: 100 }],
    ['b', { left: 100, top: 0, width: 100, height: 100 }],
    ['c', { left: 0, top: 100, width: 100, height: 100 }],
    ['d', { left: 100, top: 100, width: 100, height: 100 }],
  ]);
  const order = ['a', 'b', 'c', 'd'];

  it('一番近いタイルの位置に差し込む(dを近くへドラッグ)', () => {
    const result = reorderByNearest(order, 'a', { x: 150, y: 150 }, rects);
    expect(result).toEqual(['b', 'c', 'd', 'a']);
  });

  it('逆方向(dをaの近くへ)も同様に動く', () => {
    const result = reorderByNearest(order, 'd', { x: 0, y: 0 }, rects);
    expect(result).toEqual(['d', 'a', 'b', 'c']);
  });

  it('近くにタイルが無ければ(rectsが空)何も変えない', () => {
    const result = reorderByNearest(order, 'a', { x: 150, y: 150 }, new Map());
    expect(result).toEqual(order);
  });
});
