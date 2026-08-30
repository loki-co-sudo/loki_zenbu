import { describe, expect, it } from 'vitest';
import {
  PRESET_CATEGORY_LABEL,
  PRESET_CATEGORY_ORDER,
  SUBSCRIPTION_PRESETS,
  searchPresets,
} from './subscriptionPresets';
import { CURRENCIES } from './subscriptionsStore';

describe('SUBSCRIPTION_PRESETS の構造', () => {
  it('id が重複していない', () => {
    const ids = SUBSCRIPTION_PRESETS.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('id は kebab-case', () => {
    for (const p of SUBSCRIPTION_PRESETS) {
      expect(p.id, p.id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    }
  });

  it('name と emoji が空でない', () => {
    for (const p of SUBSCRIPTION_PRESETS) {
      expect(p.name.trim(), p.id).not.toBe('');
      expect(p.emoji.trim(), p.id).not.toBe('');
    }
  });

  it('defaultPrice は正の数、defaultCurrency は定義済みの通貨', () => {
    for (const p of SUBSCRIPTION_PRESETS) {
      expect(Number.isFinite(p.defaultPrice), p.id).toBe(true);
      expect(p.defaultPrice, p.id).toBeGreaterThan(0);
      expect(CURRENCIES, p.id).toContain(p.defaultCurrency);
    }
  });

  it('cancelUrl は null か https:// で始まる URL のみ', () => {
    for (const p of SUBSCRIPTION_PRESETS) {
      if (p.cancelUrl !== null) {
        expect(p.cancelUrl, p.id).toMatch(/^https:\/\/\S+$/);
      }
    }
  });

  it('cancelUrl があるものは verifiedOn(YYYY-MM) を持ち、無いものは verifiedOn も null', () => {
    for (const p of SUBSCRIPTION_PRESETS) {
      if (p.cancelUrl === null) {
        expect(p.verifiedOn, p.id).toBeNull();
      } else {
        expect(p.verifiedOn, p.id).toMatch(/^\d{4}-\d{2}$/);
      }
    }
  });

  it('category は定義済みのものだけ', () => {
    for (const p of SUBSCRIPTION_PRESETS) {
      expect(PRESET_CATEGORY_ORDER, p.id).toContain(p.category);
    }
  });

  it('すべてのカテゴリにラベルがあり、少なくとも1件のプリセットがある', () => {
    for (const category of PRESET_CATEGORY_ORDER) {
      expect(PRESET_CATEGORY_LABEL[category]).toBeTruthy();
      expect(SUBSCRIPTION_PRESETS.some((p) => p.category === category)).toBe(true);
    }
  });
});

describe('searchPresets', () => {
  it('空クエリは全件（カテゴリ指定なし）', () => {
    expect(searchPresets('')).toHaveLength(SUBSCRIPTION_PRESETS.length);
  });

  it('名前の部分一致で絞れる', () => {
    const hits = searchPresets('netflix');
    expect(hits.map((p) => p.id)).toContain('netflix');
  });

  it('日本語の別名（keywords）でも当たる', () => {
    const hits = searchPresets('ネトフリ');
    expect(hits.map((p) => p.id)).toContain('netflix');
  });

  it('カテゴリで絞り込める', () => {
    const videos = searchPresets('', 'video');
    expect(videos.length).toBeGreaterThan(0);
    expect(videos.every((p) => p.category === 'video')).toBe(true);
  });

  it('該当なしなら空配列', () => {
    expect(searchPresets('該当しない語句xyz')).toEqual([]);
  });
});
