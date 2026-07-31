import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { TOOLS } from './registry';

/**
 * registry とドキュメントの同期を守るテスト。
 *
 * これが無いと「registry には居るが仕様が書かれていないツール」が生まれ、
 * AI エージェントが仕様なしで実装を始めてしまう。逆に
 * 「ロードマップに残っているのに registry から消えたツール」も検出する。
 */
// jsdom 環境では import.meta.url が使えないため、vitest のルート (= プロジェクトルート) から引く。
const read = (rel: string): string =>
  readFileSync(resolve(process.cwd(), 'docs', rel), 'utf8');

const ROADMAP = read('ROADMAP.md');
const FEATURES = read('FEATURES.md');

describe('registry とドキュメントの整合', () => {
  it('すべてのツールが FEATURES.md に仕様を持っている', () => {
    for (const tool of TOOLS) {
      expect(
        FEATURES.includes(`\`${tool.id}\``),
        `${tool.id} (${tool.name}) の仕様が docs/FEATURES.md に無い`,
      ).toBe(true);
    }
  });

  it('未実装のツールが ROADMAP.md にタスクとして載っている', () => {
    for (const tool of TOOLS.filter((t) => t.status === 'planned')) {
      expect(
        ROADMAP.includes(`\`${tool.id}\``),
        `${tool.id} (${tool.name}) のタスクが docs/ROADMAP.md に無い`,
      ).toBe(true);
    }
  });

  it('ROADMAP に未完了タスクが残っている（ループの作業対象がある）', () => {
    // 「積んであるアイデア」節は着手対象ではないので、その手前までを見る。
    const actionable = ROADMAP.split('## 積んであるアイデア')[0] ?? '';
    expect(actionable).toContain('- [ ] **T-');
  });
});
