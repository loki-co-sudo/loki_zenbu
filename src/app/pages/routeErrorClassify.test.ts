import { describe, expect, it } from 'vitest';
import { isChunkLoadError } from './routeErrorClassify';

describe('isChunkLoadError', () => {
  it('動的importの読み込み失敗メッセージを検出する', () => {
    expect(isChunkLoadError(new Error('Failed to fetch dynamically imported module: /a.js'))).toBe(
      true,
    );
    expect(
      isChunkLoadError(new Error('Importing a module script failed: /assets/b-123.js')),
    ).toBe(true);
  });

  it('無関係なエラーは検出しない', () => {
    expect(isChunkLoadError(new Error('undefined is not an object'))).toBe(false);
    expect(isChunkLoadError('文字列だけのエラー')).toBe(false);
    expect(isChunkLoadError(null)).toBe(false);
  });
});
