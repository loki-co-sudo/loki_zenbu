import { readdirSync, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * スキルの衛生検査。
 *
 * スキルは「未来のセッションの自分への指示」なので、放っておくと際限なく増える。
 * 増えるほど選択の精度が落ちる（名前と説明が毎回コンテキストに載るため）ので、
 * 数と大きさを機械的に縛っておく。判断基準は .claude/skills/add-skill/SKILL.md。
 */

const SKILLS_DIR = resolve(process.cwd(), '.claude/skills');

/**
 * 上限。**この数字を上げて解決してはいけない。**
 * 満杯のときに新しい手順を残したくなったら、既存への追記・統合・削除で枠を作る。
 * 上限を上げるのはユーザーが明示的に決めたときだけ。
 */
const MAX_SKILLS = 4;
/** これを超える長さは手順書ではなく仕様。docs/ に置くべき。 */
const MAX_LINES = 200;

type Skill = { dir: string; body: string; name: string; description: string };

function loadSkills(): Skill[] {
  return readdirSync(SKILLS_DIR)
    .filter((d) => statSync(resolve(SKILLS_DIR, d)).isDirectory())
    .map((dir) => {
      const body = readFileSync(resolve(SKILLS_DIR, dir, 'SKILL.md'), 'utf8');
      const fm = /^---\r?\n([\s\S]*?)\r?\n---/.exec(body)?.[1] ?? '';
      return {
        dir,
        body,
        name: /^name:\s*(.+)$/m.exec(fm)?.[1]?.trim() ?? '',
        description: /^description:\s*([\s\S]*?)(?=\r?\n[a-z_]+:|$)/m.exec(fm)?.[1]?.trim() ?? '',
      };
    });
}

const skills = loadSkills();

describe('.claude/skills', () => {
  it('スキルが存在する', () => {
    expect(skills.length).toBeGreaterThan(0);
  });

  it(`数が ${MAX_SKILLS} 個以内に収まっている`, () => {
    expect(
      skills.length,
      `スキルが増えすぎ (${skills.map((s) => s.dir).join(', ')})。統合か削除を検討すること`,
    ).toBeLessThanOrEqual(MAX_SKILLS);
  });

  it('frontmatter の name がディレクトリ名と一致する', () => {
    for (const s of skills) {
      expect(s.name, `${s.dir}/SKILL.md の name が不一致`).toBe(s.dir);
    }
  });

  it('description が具体的に書かれている', () => {
    for (const s of skills) {
      // 短すぎる説明は「いつ使うか」が判断できず、選ばれないか誤って選ばれる。
      expect(s.description.length, `${s.dir} の description が短すぎる`).toBeGreaterThan(20);
      expect(s.description.length, `${s.dir} の description が長すぎる`).toBeLessThan(400);
    }
  });

  it(`${MAX_LINES} 行以内に収まっている`, () => {
    for (const s of skills) {
      const lines = s.body.split('\n').length;
      expect(lines, `${s.dir}/SKILL.md が長すぎる (${lines}行)。仕様なら docs/ へ移すこと`).toBeLessThanOrEqual(
        MAX_LINES,
      );
    }
  });

  it('ディレクトリ名が kebab-case', () => {
    for (const s of skills) {
      expect(s.dir).toMatch(/^[a-z][a-z0-9-]*$/);
    }
  });

  /**
   * 手順書の腐敗を機械的に検出する。
   *
   * スキルが参照しているファイルが消えたり移動したりしても、人間が気づかない限り
   * 古い手順が残り続ける。**古い手順書は無いより悪い**（未来のセッションが自信を
   * 持って間違えるため）。ここで落として強制的に直させる。
   */
  it('参照しているファイルが実在する', () => {
    const ROOTS = ['src/', 'docs/', 'e2e/', 'scripts/', 'public/', '.claude/'];
    const missing: string[] = [];

    for (const s of skills) {
      for (const [, path] of s.body.matchAll(/`([^`\n]+)`/g)) {
        if (!path) continue;
        // 雛形の中の <id> や glob はプレースホルダなので対象外。
        if (path.includes('<') || path.includes('*') || path.includes(' ')) continue;
        if (!ROOTS.some((r) => path.startsWith(r))) continue;

        try {
          statSync(resolve(process.cwd(), path));
        } catch {
          missing.push(`${s.dir}: ${path}`);
        }
      }
    }

    expect(missing, `スキルが存在しないファイルを指している:\n${missing.join('\n')}`).toEqual([]);
  });
});
