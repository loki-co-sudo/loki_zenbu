import { beforeEach, describe, expect, it } from 'vitest';
import {
  CATEGORIES,
  UNITS,
  convert,
  convertTemperature,
  formatHeightImperial,
  formatWeightLb,
  toFeetInches,
  useUnitConverter,
} from './unitConverterStore';

describe('convert: 定義値の確認', () => {
  it('1 in = 25.4 mm', () => {
    expect(convert('length', 1, 'in', 'mm')).toBe(25.4);
  });

  it('1 mi = 1609.344 m', () => {
    expect(convert('length', 1, 'mi', 'm')).toBe(1609.344);
  });

  it('1 lb = 453.59237 g', () => {
    expect(convert('weight', 1, 'lb', 'g')).toBe(453.59237);
  });

  it('1 KB = 1024 B(1024進)', () => {
    expect(convert('data', 1, 'KB', 'B')).toBe(1024);
  });
});

describe('convert: 往復換算(A→B→A)', () => {
  for (const category of CATEGORIES) {
    if (category === 'temperature') continue;
    const units = UNITS[category];
    const from = units[0]!.id;
    const to = units[units.length - 1]!.id;

    it(`${category}: ${from} → ${to} → ${from} で元に戻る`, () => {
      const toValue = convert(category, 100, from, to);
      const backValue = convert(category, toValue, to, from);
      expect(backValue).toBeCloseTo(100, 6);
    });
  }
});

describe('convertTemperature', () => {
  it('0℃ = 32℉', () => {
    expect(convertTemperature(0, 'C', 'F')).toBe(32);
  });

  it('0℃ = 273.15K', () => {
    expect(convertTemperature(0, 'C', 'K')).toBe(273.15);
  });

  it('-40℃ = -40℉(交差点)', () => {
    expect(convertTemperature(-40, 'C', 'F')).toBe(-40);
  });

  it('絶対零度 0K = -273.15℃', () => {
    expect(convertTemperature(0, 'K', 'C')).toBe(-273.15);
  });

  it('往復しても元に戻る', () => {
    expect(convertTemperature(convertTemperature(37, 'C', 'F'), 'F', 'C')).toBeCloseTo(37, 9);
  });
});

describe('toFeetInches: フィート・インチの繰り上がり', () => {
  it('繰り上がらない場合はそのまま', () => {
    expect(toFeetInches(71.9)).toEqual({ feet: 5, inches: 11.9 });
  });

  it('11.95インチ以上は1フィートに繰り上がる', () => {
    expect(toFeetInches(71.96)).toEqual({ feet: 6, inches: 0 });
  });
});

describe('formatHeightImperial', () => {
  it('170cm → 5\' 6.9"', () => {
    expect(formatHeightImperial(170)).toBe(`5' 6.9"`);
  });
});

describe('formatWeightLb', () => {
  it('65kg → 143.3 lb', () => {
    expect(formatWeightLb(65)).toBe('143.3 lb');
  });
});

describe('useUnitConverter', () => {
  beforeEach(() => {
    useUnitConverter.setState({
      lastCategory: 'length',
      units: useUnitConverter.getState().units,
    });
  });

  it('最後に使ったカテゴリを覚える', () => {
    useUnitConverter.getState().setCategory('weight');
    expect(useUnitConverter.getState().lastCategory).toBe('weight');
  });

  it('カテゴリごとの単位の組み合わせを覚える', () => {
    useUnitConverter.getState().setUnits('length', 'm', 'km');
    expect(useUnitConverter.getState().units.length).toEqual({ from: 'm', to: 'km' });
    // 他のカテゴリには影響しない
    expect(useUnitConverter.getState().units.weight).toEqual({ from: 'kg', to: 'lb' });
  });
});
