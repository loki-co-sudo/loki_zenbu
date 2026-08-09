import { describe, expect, it } from 'vitest';
import { resolveAdsConfig } from './adsConfig';

describe('resolveAdsConfig', () => {
  it('client id・slot id が両方揃っていれば設定を返す', () => {
    expect(resolveAdsConfig('ca-pub-123', '456')).toEqual({ clientId: 'ca-pub-123', slotId: '456' });
  });

  it('client id が無ければ null(未設定が既定)', () => {
    expect(resolveAdsConfig(undefined, '456')).toBeNull();
  });

  it('slot id が無ければ null', () => {
    expect(resolveAdsConfig('ca-pub-123', undefined)).toBeNull();
  });

  it('空文字も未設定として扱う', () => {
    expect(resolveAdsConfig('', '456')).toBeNull();
    expect(resolveAdsConfig('ca-pub-123', '')).toBeNull();
  });
});
