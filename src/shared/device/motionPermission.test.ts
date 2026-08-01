import { describe, expect, it } from 'vitest';
import { needsExplicitPermission, requestSensorPermission } from './motionPermission';

describe('needsExplicitPermission', () => {
  it('requestPermission 関数を持つ(iOS)なら true', () => {
    expect(needsExplicitPermission({ requestPermission: async () => 'granted' })).toBe(true);
  });

  it('requestPermission が無ければ false', () => {
    expect(needsExplicitPermission({})).toBe(false);
    expect(needsExplicitPermission(undefined)).toBe(false);
  });
});

describe('requestSensorPermission', () => {
  it('ctor が無ければ unsupported', async () => {
    expect(await requestSensorPermission(undefined)).toBe('unsupported');
  });

  it('requestPermission が無ければ(Android等) granted 扱い', async () => {
    expect(await requestSensorPermission({})).toBe('granted');
  });

  it('requestPermission が granted を返せば granted', async () => {
    expect(await requestSensorPermission({ requestPermission: async () => 'granted' })).toBe('granted');
  });

  it('requestPermission が denied を返せば denied', async () => {
    expect(await requestSensorPermission({ requestPermission: async () => 'denied' })).toBe('denied');
  });

  it('requestPermission が例外を投げても denied として扱う(例外を投げない)', async () => {
    expect(
      await requestSensorPermission({
        requestPermission: async () => {
          throw new Error('boom');
        },
      }),
    ).toBe('denied');
  });
});
