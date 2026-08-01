import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useTransformMode } from './transformMode';

describe('useTransformMode', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    useTransformMode.setState({ active: false });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('activate すると active になる', () => {
    useTransformMode.getState().activate(5000);
    expect(useTransformMode.getState().active).toBe(true);
  });

  it('指定した時間が経つと自動で戻る', () => {
    useTransformMode.getState().activate(5000);
    vi.advanceTimersByTime(4999);
    expect(useTransformMode.getState().active).toBe(true);
    vi.advanceTimersByTime(1);
    expect(useTransformMode.getState().active).toBe(false);
  });
});
