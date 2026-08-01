import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { contrastRatio, WCAG_AA_NORMAL_TEXT } from './contrast';

/**
 * `tokens.css` を直接読んで色の対応表を作る(値をここに重複して書かない)。
 * ライトテーマは `:root` の既定値の上に `:root[data-theme='light']` の上書きが
 * 乗る、という実際のCSSカスケードと同じ順で合成する。
 */
function extractBlock(css: string, selector: RegExp): string {
  const match = selector.exec(css);
  if (!match) throw new Error(`セレクタが見つからない: ${selector}`);
  const start = match.index + match[0].length;
  const end = css.indexOf('}', start);
  return css.slice(start, end);
}

function parseColorVars(block: string): Record<string, string> {
  const vars: Record<string, string> = {};
  const re = /--([\w-]+):\s*(#[0-9a-fA-F]{6})\s*;/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(block))) {
    vars[m[1]!] = m[2]!;
  }
  return vars;
}

const cssPath = join(dirname(fileURLToPath(import.meta.url)), 'tokens.css');
const css = readFileSync(cssPath, 'utf-8');
const darkVars = parseColorVars(extractBlock(css, /:root\s*\{/));
const lightVars = { ...darkVars, ...parseColorVars(extractBlock(css, /:root\[data-theme='light'\]\s*\{/)) };

const THEMES: Record<string, Record<string, string>> = { dark: darkVars, light: lightVars };
const BACKGROUNDS = ['bg', 'surface', 'surface-2', 'surface-3'];

describe('tokens.css: 通常サイズの文字色は背景に対してWCAG AA(4.5:1)以上(T-604)', () => {
  for (const [themeName, vars] of Object.entries(THEMES)) {
    describe(`${themeName}テーマ`, () => {
      for (const fg of ['text', 'text-muted', 'text-faint']) {
        for (const bg of BACKGROUNDS) {
          it(`--${fg} は --${bg} の上で4.5:1以上`, () => {
            const ratio = contrastRatio(vars[fg]!, vars[bg]!);
            expect(ratio).toBeGreaterThanOrEqual(WCAG_AA_NORMAL_TEXT);
          });
        }
      }

      // TabBarのアクティブタブ表記(10px)など、accentは小さい文字にも使われる。
      for (const bg of BACKGROUNDS) {
        it(`--accent は --${bg} の上で4.5:1以上`, () => {
          const ratio = contrastRatio(vars['accent']!, vars[bg]!);
          expect(ratio).toBeGreaterThanOrEqual(WCAG_AA_NORMAL_TEXT);
        });
      }

      // 状態を示す色(エラー・警告・OK)も文字色として使われる箇所がある。
      for (const semantic of ['danger', 'warn', 'ok']) {
        for (const bg of ['surface', 'surface-2']) {
          it(`--${semantic} は --${bg} の上で4.5:1以上`, () => {
            const ratio = contrastRatio(vars[semantic]!, vars[bg]!);
            expect(ratio).toBeGreaterThanOrEqual(WCAG_AA_NORMAL_TEXT);
          });
        }
      }

      // ボタンの文字色(accent-ink)は、その背景になるaccent/accent-strongの上で読める必要がある。
      for (const bg of ['accent', 'accent-strong']) {
        it(`--accent-ink は --${bg} の上で4.5:1以上`, () => {
          const ratio = contrastRatio(vars['accent-ink']!, vars[bg]!);
          expect(ratio).toBeGreaterThanOrEqual(WCAG_AA_NORMAL_TEXT);
        });
      }
    });
  }
});
