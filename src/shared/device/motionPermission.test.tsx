import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import {
  needsExplicitPermission,
  requestSensorPermission,
  useSensorPermissionGate,
  useSensorPermissionMemory,
  type SensorEventCtor,
} from './motionPermission';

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

describe('useSensorPermissionGate: 一度許可したら次回以降は自動で再許可する', () => {
  beforeEach(() => {
    useSensorPermissionMemory.setState({ everGranted: false });
  });

  it('初回(まだ一度も許可していない)は自動で試行せず idle のまま', async () => {
    const ctor: SensorEventCtor = { requestPermission: vi.fn(async () => 'granted') };
    const onGranted = vi.fn();
    const { result } = renderHook(() => useSensorPermissionGate(() => ctor, onGranted));

    // 少し待っても自動では動かない(everGranted が false のため)。
    await act(async () => {
      await new Promise((r) => setTimeout(r, 10));
    });
    expect(result.current.status).toBe('idle');
    expect(ctor.requestPermission).not.toHaveBeenCalled();
  });

  it('handleEnable で許可されると granted になり、以後の再許可用に記憶される', async () => {
    const ctor: SensorEventCtor = { requestPermission: vi.fn(async () => 'granted') };
    const onGranted = vi.fn();
    const { result } = renderHook(() => useSensorPermissionGate(() => ctor, onGranted));

    act(() => result.current.handleEnable());

    await waitFor(() => expect(result.current.status).toBe('granted'));
    expect(onGranted).toHaveBeenCalledTimes(1);
    expect(useSensorPermissionMemory.getState().everGranted).toBe(true);
  });

  it('以前許可したことがあれば、マウント時にユーザー操作無しで自動的に再許可される', async () => {
    useSensorPermissionMemory.setState({ everGranted: true });
    const ctor: SensorEventCtor = { requestPermission: vi.fn(async () => 'granted') };
    const onGranted = vi.fn();

    const { result } = renderHook(() => useSensorPermissionGate(() => ctor, onGranted));

    // handleEnable を一切呼んでいないのに、自動で granted まで進む。
    await waitFor(() => expect(result.current.status).toBe('granted'));
    expect(ctor.requestPermission).toHaveBeenCalledTimes(1);
    expect(onGranted).toHaveBeenCalledTimes(1);
  });

  it('自動再試行が失敗しても denied にはせず idle へ戻す(強い案内を誤って出さない)', async () => {
    useSensorPermissionMemory.setState({ everGranted: true });
    const ctor: SensorEventCtor = { requestPermission: vi.fn(async () => 'denied') };
    const onGranted = vi.fn();

    const { result } = renderHook(() => useSensorPermissionGate(() => ctor, onGranted));

    await waitFor(() => expect(result.current.status).toBe('idle'));
    expect(onGranted).not.toHaveBeenCalled();
  });

  it('手動の handleEnable が拒否されたときは denied にする', async () => {
    const ctor: SensorEventCtor = { requestPermission: vi.fn(async () => 'denied') };
    const onGranted = vi.fn();
    const { result } = renderHook(() => useSensorPermissionGate(() => ctor, onGranted));

    act(() => result.current.handleEnable());

    await waitFor(() => expect(result.current.status).toBe('denied'));
    expect(onGranted).not.toHaveBeenCalled();
  });

  it('requestPermission が無い環境(Android等)では、許可を記憶していなくても即座に granted', async () => {
    const ctor: SensorEventCtor = {};
    const onGranted = vi.fn();
    const { result } = renderHook(() => useSensorPermissionGate(() => ctor, onGranted));

    act(() => result.current.handleEnable());

    await waitFor(() => expect(result.current.status).toBe('granted'));
    expect(onGranted).toHaveBeenCalledTimes(1);
  });
});
