import { beforeEach, describe, expect, it } from 'vitest';
import { categoriesForDate, categoriesForWeekday, useTrashSchedule } from './trashScheduleStore';

describe('categoriesForWeekday', () => {
  it('その曜日を含む区分だけを返す', () => {
    const categories = [
      { id: '1', label: '燃えるゴミ', weekdays: [1, 4] },
      { id: '2', label: '資源ごみ', weekdays: [2] },
    ];
    expect(categoriesForWeekday(categories, 1).map((c) => c.label)).toEqual(['燃えるゴミ']);
    expect(categoriesForWeekday(categories, 2).map((c) => c.label)).toEqual(['資源ごみ']);
    expect(categoriesForWeekday(categories, 0)).toEqual([]);
  });

  it('同じ曜日に複数の区分があれば両方返す', () => {
    const categories = [
      { id: '1', label: '燃えるゴミ', weekdays: [3] },
      { id: '2', label: '粗大ごみ', weekdays: [3] },
    ];
    expect(categoriesForWeekday(categories, 3).map((c) => c.label)).toEqual(['燃えるゴミ', '粗大ごみ']);
  });
});

describe('categoriesForDate', () => {
  it('日付から曜日を求めて区分を返す', () => {
    // 2026-08-04 は火曜日
    const categories = [{ id: '1', label: '資源ごみ', weekdays: [2] }];
    expect(categoriesForDate(categories, '2026-08-04').map((c) => c.label)).toEqual(['資源ごみ']);
    expect(categoriesForDate(categories, '2026-08-05')).toEqual([]);
  });
});

describe('useTrashSchedule', () => {
  beforeEach(() => {
    useTrashSchedule.setState({ categories: [] });
  });

  it('add すると末尾に積まれ、曜日は重複なく昇順に整理される', () => {
    useTrashSchedule.getState().add('燃えるゴミ', [4, 1, 1]);
    const categories = useTrashSchedule.getState().categories;
    expect(categories).toHaveLength(1);
    expect(categories[0]?.label).toBe('燃えるゴミ');
    expect(categories[0]?.weekdays).toEqual([1, 4]);
  });

  it('空文字は追加しない', () => {
    useTrashSchedule.getState().add('   ', [1]);
    expect(useTrashSchedule.getState().categories).toHaveLength(0);
  });

  it('remove で削除される', () => {
    useTrashSchedule.getState().add('燃えるゴミ', [1]);
    const id = useTrashSchedule.getState().categories[0]!.id;
    useTrashSchedule.getState().remove(id);
    expect(useTrashSchedule.getState().categories).toHaveLength(0);
  });
});
