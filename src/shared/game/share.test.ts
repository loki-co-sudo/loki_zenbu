import { describe, expect, it } from 'vitest';
import { buildShareText, pickShareMethod } from './share';

describe('buildShareText', () => {
  it('仕様どおりの形式(デイリー・自己ベスト更新)', () => {
    const text = buildShareText({
      gameLabel: '🧩2048',
      dateLabel: '7/31',
      statsLine: 'スコア 12,480  最大タイル 1024',
      gridLine: '🟩🟩🟩🟨⬜',
      isDaily: true,
      isNewBest: true,
    });
    expect(text).toBe(
      ['ぜんぶ 🧩2048  7/31', 'スコア 12,480  最大タイル 1024', '🟩🟩🟩🟨⬜  自己ベスト更新！'].join('\n'),
    );
  });

  it('フリープレイには「フリー」と明記する', () => {
    const text = buildShareText({
      gameLabel: '🎯タップアタック',
      dateLabel: '7/31',
      statsLine: 'スコア 3,200',
      isDaily: false,
    });
    expect(text.split('\n')).toContain('フリー');
  });

  it('自己ベスト更新でなければその表示を付けない', () => {
    const text = buildShareText({
      gameLabel: '🧩2048',
      dateLabel: '7/31',
      statsLine: 'スコア 100',
      gridLine: '⬜⬜⬜⬜⬜',
      isDaily: true,
      isNewBest: false,
    });
    expect(text).not.toContain('自己ベスト更新');
  });

  it('gridLine が無くても statsLine とヘッダーは出る', () => {
    const text = buildShareText({
      gameLabel: '⚡反応速度',
      dateLabel: '8/1',
      statsLine: '平均 245ms',
      isDaily: true,
    });
    expect(text).toBe('ぜんぶ ⚡反応速度  8/1\n平均 245ms');
  });
});

describe('pickShareMethod', () => {
  it('navigator.share があれば share を選ぶ', () => {
    expect(pickShareMethod(true)).toBe('share');
  });

  it('無ければ clipboard を選ぶ', () => {
    expect(pickShareMethod(false)).toBe('clipboard');
  });
});
