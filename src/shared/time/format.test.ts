import { describe, expect, it } from 'vitest';
import { formatCountdown, formatDurationJa, formatStopwatch, splitDuration } from './format';

describe('splitDuration', () => {
  it('時分秒に分解する', () => {
    expect(splitDuration(3_723_456)).toMatchObject({
      hours: 1,
      minutes: 2,
      seconds: 3,
      centis: 45,
      millis: 456,
    });
  });

  it('負値・NaN は 0 扱い', () => {
    expect(splitDuration(-100).seconds).toBe(0);
    expect(splitDuration(Number.NaN).seconds).toBe(0);
  });
});

describe('formatStopwatch', () => {
  it('1時間未満は mm:ss.cc', () => {
    expect(formatStopwatch(0)).toBe('00:00.00');
    expect(formatStopwatch(65_430)).toBe('01:05.43');
  });

  it('1時間以上は h:mm:ss.cc', () => {
    expect(formatStopwatch(3_661_000)).toBe('1:01:01.00');
  });
});

describe('formatCountdown', () => {
  it('残り時間は切り上げる（0.4秒残りを 00:00 と出さない）', () => {
    expect(formatCountdown(400)).toBe('00:01');
    expect(formatCountdown(0)).toBe('00:00');
  });

  it('1時間以上は h:mm:ss', () => {
    expect(formatCountdown(3_600_000)).toBe('1:00:00');
  });
});

describe('formatDurationJa', () => {
  it('粗い日本語表現になる', () => {
    expect(formatDurationJa(45_000)).toBe('45秒');
    expect(formatDurationJa(90_000)).toBe('1分30秒');
    expect(formatDurationJa(3_600_000)).toBe('1時間');
    expect(formatDurationJa(5_400_000)).toBe('1時間30分');
  });
});
