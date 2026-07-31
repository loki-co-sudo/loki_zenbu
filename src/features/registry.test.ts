import { describe, expect, it } from 'vitest';
import {
  CATEGORY_LABEL,
  CATEGORY_ORDER,
  CATEGORY_VAR,
  TOOLS,
  READY_TOOLS,
  searchTools,
  toolPath,
} from './registry';

/**
 * registry の取り決めを機械的に守らせるためのテスト。
 * ツールを追加したときに登録漏れ・ID 重複をここで落とす。
 */
describe('TOOLS', () => {
  it('id が重複していない', () => {
    const ids = TOOLS.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('id は kebab-case', () => {
    for (const t of TOOLS) expect(t.id).toMatch(/^[a-z][a-z0-9-]*$/);
  });

  it("status:'ready' のツールには component がある", () => {
    for (const t of READY_TOOLS) expect(t.component, `${t.id} に component がない`).toBeDefined();
  });

  it("status:'planned' のツールには component を書かない", () => {
    for (const t of TOOLS.filter((x) => x.status === 'planned')) {
      expect(t.component, `${t.id} は planned なのに component がある`).toBeUndefined();
    }
  });

  it('すべてのツールのカテゴリがホームに表示される', () => {
    // CATEGORY_ORDER に無いカテゴリを付けると、そのツールはホームから消える。
    for (const t of TOOLS) {
      expect(CATEGORY_ORDER, `${t.id} のカテゴリ ${t.category} が CATEGORY_ORDER に無い`).toContain(
        t.category,
      );
    }
  });

  it('カテゴリにラベルと色が定義されている', () => {
    for (const cat of CATEGORY_ORDER) {
      expect(CATEGORY_LABEL[cat]).toBeTruthy();
      expect(CATEGORY_VAR[cat]).toBeTruthy();
    }
  });

  it('名前・説明・アイコンが空でない', () => {
    for (const t of TOOLS) {
      expect(t.name.length).toBeGreaterThan(0);
      expect(t.description.length).toBeGreaterThan(0);
      expect(t.icon.length).toBeGreaterThan(0);
    }
  });
});

describe('searchTools', () => {
  it('空文字なら全件返す', () => {
    expect(searchTools('')).toHaveLength(TOOLS.length);
  });

  it('日本語名で引ける', () => {
    expect(searchTools('ストップ').map((t) => t.id)).toContain('stopwatch');
  });

  it('keywords（英語・ひらがな）でも引ける', () => {
    expect(searchTools('lap').map((t) => t.id)).toContain('stopwatch');
    expect(searchTools('でんたく').map((t) => t.id)).toContain('calculator');
  });

  it('一致しなければ空', () => {
    expect(searchTools('ぜったいにないやつ')).toEqual([]);
  });
});

describe('toolPath', () => {
  it('/t/<id> を返す', () => {
    expect(toolPath('stopwatch')).toBe('/t/stopwatch');
  });
});
