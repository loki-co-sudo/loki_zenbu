import { create } from 'zustand';
import { persisted } from '@/shared/storage/persist';

/**
 * 単位変換。
 *
 * 温度以外は「基準単位への係数」の表で持ち、係数の掛け算・割り算だけで変換する。
 * 温度だけは加減算が絡む(℃→℉ は ×9/5+32)ので、係数では表せず個別の関数にする。
 */

export type Category = 'length' | 'weight' | 'area' | 'volume' | 'temperature' | 'speed' | 'data';
type FactorCategory = Exclude<Category, 'temperature'>;

export type UnitDef = { id: string; label: string };

export const CATEGORY_LABEL: Record<Category, string> = {
  length: '長さ',
  weight: '重さ',
  area: '面積',
  volume: '体積',
  temperature: '温度',
  speed: '速度',
  data: 'データ量',
};

export const CATEGORIES: Category[] = ['length', 'weight', 'area', 'volume', 'temperature', 'speed', 'data'];

/**
 * 各カテゴリの単位一覧(表示順)とラベル。
 * id は ASCII のみ(<select>の value・保存キーに使うため)。表示名だけ単位記号を使う。
 */
export const UNITS: Record<Category, UnitDef[]> = {
  length: [
    { id: 'mm', label: 'mm' },
    { id: 'cm', label: 'cm' },
    { id: 'm', label: 'm' },
    { id: 'km', label: 'km' },
    { id: 'in', label: 'インチ (in)' },
    { id: 'ft', label: 'フィート (ft)' },
    { id: 'yd', label: 'ヤード (yd)' },
    { id: 'mi', label: 'マイル (mi)' },
    { id: 'nmi', label: '海里 (nmi)' },
  ],
  weight: [
    { id: 'mg', label: 'mg' },
    { id: 'g', label: 'g' },
    { id: 'kg', label: 'kg' },
    { id: 't', label: 't' },
    { id: 'oz', label: 'オンス (oz)' },
    { id: 'lb', label: 'ポンド (lb)' },
    { id: 'monme', label: '匁' },
    { id: 'kan', label: '貫' },
  ],
  area: [
    { id: 'cm2', label: 'cm²' },
    { id: 'm2', label: 'm²' },
    { id: 'km2', label: 'km²' },
    { id: 'are', label: 'a' },
    { id: 'ha', label: 'ha' },
    { id: 'sqft', label: '平方フィート (ft²)' },
    { id: 'acre', label: 'エーカー' },
    { id: 'tsubo', label: '坪' },
    { id: 'tatami', label: '畳' },
  ],
  volume: [
    { id: 'ml', label: 'mL' },
    { id: 'l', label: 'L' },
    { id: 'm3', label: 'm³' },
    { id: 'floz', label: '液量オンス (US)' },
    { id: 'cup', label: 'カップ (US)' },
    { id: 'pint', label: 'パイント (US)' },
    { id: 'gal', label: 'ガロン (US)' },
    { id: 'go', label: '合' },
    { id: 'sho', label: '升' },
  ],
  temperature: [
    { id: 'C', label: '℃' },
    { id: 'F', label: '℉' },
    { id: 'K', label: 'K' },
  ],
  speed: [
    { id: 'mps', label: 'm/s' },
    { id: 'kmh', label: 'km/h' },
    { id: 'mph', label: 'mph' },
    { id: 'knot', label: 'ノット' },
  ],
  data: [
    { id: 'B', label: 'B' },
    { id: 'KB', label: 'KB' },
    { id: 'MB', label: 'MB' },
    { id: 'GB', label: 'GB' },
    { id: 'TB', label: 'TB' },
  ],
};

/**
 * 基準単位への係数(掛けると基準単位になる)。
 *
 * - 長さの基準はメートル。in/ft/yd/mi/nmi は定義値そのまま(1in=0.0254m など)。
 * - 重さの基準はグラム。oz/lb は定義値(1lb=453.59237g)。
 *   匁=3.75g、貫=1000匁=3750g(尺貫法の定義)。
 * - 面積の基準はm²。坪=400/121 m²(尺貫法の定義)。
 *   **畳は「2畳=1坪」として定義する**(決めごと。江戸間/京間などの地域差は採用しない)。
 * - 体積の基準はリットル。floz/cup/pint/gal は US 単位(英ではない)。
 *   合=0.180391L、升=10合(尺貫法の定義)。
 * - 速度の基準は m/s。knot(ノット)=1852m/3600s(定義)。
 * - データ量の基準はバイト。**1024進**(KB=1024B)。
 */
const FACTORS: Record<FactorCategory, Record<string, number>> = {
  length: { mm: 0.001, cm: 0.01, m: 1, km: 1000, in: 0.0254, ft: 0.3048, yd: 0.9144, mi: 1609.344, nmi: 1852 },
  weight: { mg: 0.001, g: 1, kg: 1000, t: 1_000_000, oz: 28.349523125, lb: 453.59237, monme: 3.75, kan: 3750 },
  area: {
    cm2: 0.0001,
    m2: 1,
    km2: 1_000_000,
    are: 100,
    ha: 10000,
    sqft: 0.09290304,
    acre: 4046.8564224,
    tsubo: 400 / 121,
    tatami: 400 / 121 / 2,
  },
  volume: { ml: 0.001, l: 1, m3: 1000, floz: 0.0295735295625, cup: 0.2365882365, pint: 0.473176473, gal: 3.785411784, go: 0.180391, sho: 1.80391 },
  speed: { mps: 1, kmh: 1 / 3.6, mph: 0.44704, knot: 1852 / 3600 },
  data: { B: 1, KB: 1024, MB: 1024 ** 2, GB: 1024 ** 3, TB: 1024 ** 4 },
};

function convertFactor(category: FactorCategory, value: number, from: string, to: string): number {
  const table = FACTORS[category];
  const fromFactor = table[from];
  const toFactor = table[to];
  if (fromFactor === undefined || toFactor === undefined) return NaN;
  return (value * fromFactor) / toFactor;
}

function toCelsius(value: number, unit: string): number {
  if (unit === 'C') return value;
  if (unit === 'F') return ((value - 32) * 5) / 9;
  if (unit === 'K') return value - 273.15;
  return NaN;
}

function fromCelsius(celsius: number, unit: string): number {
  if (unit === 'C') return celsius;
  if (unit === 'F') return (celsius * 9) / 5 + 32;
  if (unit === 'K') return celsius + 273.15;
  return NaN;
}

export function convertTemperature(value: number, from: string, to: string): number {
  return fromCelsius(toCelsius(value, from), to);
}

/** 値を category 内で from → to に変換する。未知の単位は NaN。 */
export function convert(category: Category, value: number, from: string, to: string): number {
  if (category === 'temperature') return convertTemperature(value, from, to);
  return convertFactor(category, value, from, to);
}

/** フィート・インチの繰り上がり(11.95インチ → 1ft 0.0in)を扱う。 */
export function toFeetInches(totalInches: number): { feet: number; inches: number } {
  const wholeFeet = Math.floor(totalInches / 12);
  const remainder = Math.round((totalInches - wholeFeet * 12) * 10) / 10;
  if (remainder >= 12) {
    return { feet: wholeFeet + 1, inches: remainder - 12 };
  }
  return { feet: wholeFeet, inches: remainder };
}

/** 身長の複合表示(例: `170cm` → `5' 6.9"`)。 */
export function formatHeightImperial(cm: number): string {
  const totalInches = convertFactor('length', cm, 'cm', 'in');
  const { feet, inches } = toFeetInches(totalInches);
  return `${feet}' ${inches.toFixed(1)}"`;
}

/** 体重の複合表示(例: `65kg` → `143.3 lb`)。 */
export function formatWeightLb(kg: number): string {
  const lb = convertFactor('weight', kg, 'kg', 'lb');
  return `${lb.toFixed(1)} lb`;
}

export type CategoryUnits = Record<Category, { from: string; to: string }>;

const DEFAULT_UNITS: CategoryUnits = {
  length: { from: 'cm', to: 'in' },
  weight: { from: 'kg', to: 'lb' },
  area: { from: 'm2', to: 'tsubo' },
  volume: { from: 'l', to: 'gal' },
  temperature: { from: 'C', to: 'F' },
  speed: { from: 'kmh', to: 'mph' },
  data: { from: 'MB', to: 'GB' },
};

export type UnitConverterState = {
  lastCategory: Category;
  units: CategoryUnits;
  setCategory: (category: Category) => void;
  setUnits: (category: Category, from: string, to: string) => void;
};

export const useUnitConverter = create<UnitConverterState>()(
  persisted<UnitConverterState>(
    (set, get) => ({
      lastCategory: 'length',
      units: DEFAULT_UNITS,

      setCategory: (category) => set({ lastCategory: category }),

      setUnits: (category, from, to) =>
        set({ units: { ...get().units, [category]: { from, to } } }),
    }),
    {
      featureId: 'unit-converter',
      version: 1,
      partialize: (s) => ({ lastCategory: s.lastCategory, units: s.units }),
    },
  ),
);
