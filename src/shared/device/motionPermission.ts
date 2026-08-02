/**
 * `DeviceOrientationEvent` / `DeviceMotionEvent` の許可まわり。`compass` と `level` で共通に使う。
 *
 * **iOS 13+ は `requestPermission()` をユーザーのタップの中から呼ぶ必要がある。**
 * ページ読み込み時に呼んでも失敗する(ブラウザのセキュリティ制約)。
 * それ以外の環境(Android Chrome 等)には `requestPermission` 自体が無く、常に使える。
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { create } from 'zustand';
import { persisted, useHydrated } from '@/shared/storage/persist';

export type SensorEventCtor = {
  requestPermission?: () => Promise<'granted' | 'denied'>;
};

/** このブラウザで明示的な許可を取る必要があるか(= iOS 13+)。 */
export function needsExplicitPermission(ctor: SensorEventCtor | undefined): boolean {
  return typeof ctor?.requestPermission === 'function';
}

/**
 * 許可を取る。**ユーザー操作(タップ)のハンドラの中から呼ぶこと。**
 * `ctor` 自体が無ければセンサー非対応。`requestPermission` が無ければ(Android等)
 * 許可を取る仕組み自体が無いので常に `'granted'` 扱いにする。
 */
export async function requestSensorPermission(
  ctor: SensorEventCtor | undefined,
): Promise<'granted' | 'denied' | 'unsupported'> {
  if (!ctor) return 'unsupported';
  if (typeof ctor.requestPermission !== 'function') return 'granted';
  try {
    const result = await ctor.requestPermission();
    return result === 'granted' ? 'granted' : 'denied';
  } catch {
    return 'denied';
  }
}

/**
 * 一度でも許可を得られたことを覚えておく(`compass`/`level` で共有。iOS の
 * 「モーション&方向へのアクセス」は両方まとめて1つの許可なので、どちらの
 * ツールで許可しても構わない)。
 */
export const useSensorPermissionMemory = create<{ everGranted: boolean; markGranted: () => void }>()(
  persisted(
    (set) => ({
      everGranted: false,
      markGranted: () => set({ everGranted: true }),
    }),
    { featureId: 'sensor-permission', version: 1, partialize: (s) => ({ everGranted: s.everGranted }) },
  ),
);

export type SensorPermissionStatus = 'idle' | 'requesting' | 'granted' | 'denied' | 'unsupported';

/**
 * センサー許可のゲート状態を管理する共通フック。`compass`/`level` の両方が
 * 同じ形の許可フロー(許可画面→タップ→`requestPermission()`→計測開始)を
 * 持つため、ここに切り出す。
 *
 * **一度 `granted` になったことがあれば、次回以降はユーザー操作を待たず
 * マウント時に自動で `requestPermission()` を呼び直す。** iOS はこの呼び出し
 * 自体は毎回必要だが、実機では一度許可したオリジンへの再呼び出しはダイアログを
 * 出さず即座に `'granted'` で解決される(表示すべきプロンプトが無いため)。
 * これにより、以前許可した端末では「許可する」ボタンの画面自体を出さずに
 * すぐ計測画面へ進める(ユーザー報告により2026-08-02追加。「一度許可したら
 * 端末側の設定を変えない限り毎回ダイアログを出さないでほしい」との要望)。
 *
 * 自動再試行が失敗しても(万一 iOS がユーザー操作無しの呼び出しを拒む場合や、
 * 端末側で本当に許可を取り消した場合)、「拒否された」と決めつけず通常の
 * 「許可する」ボタンへ静かにフォールバックする(誤って「設定から許可してください」
 * という強い案内を出さないため)。
 */
export function useSensorPermissionGate(
  getCtor: () => SensorEventCtor | undefined,
  onGranted: () => void,
): { status: SensorPermissionStatus; handleEnable: () => void } {
  const [status, setStatus] = useState<SensorPermissionStatus>('idle');
  const everGranted = useSensorPermissionMemory((s) => s.everGranted);
  const markGranted = useSensorPermissionMemory((s) => s.markGranted);
  const memoryHydrated = useHydrated(useSensorPermissionMemory);
  const autoAttempted = useRef(false);

  const attempt = useCallback(
    async (isAutoRetry: boolean) => {
      const ctor = getCtor();
      if (!ctor) {
        setStatus('unsupported');
        return;
      }
      if (!needsExplicitPermission(ctor)) {
        setStatus('granted');
        markGranted();
        onGranted();
        return;
      }
      setStatus('requesting');
      const result = await requestSensorPermission(ctor);
      if (result === 'granted') {
        setStatus('granted');
        markGranted();
        onGranted();
      } else if (result === 'unsupported') {
        setStatus('unsupported');
      } else {
        // 自動再試行の失敗は「許可画面をもう一度出す」だけに留め、denied(設定を
        // 促す強い案内)にはしない。手動のボタン操作で失敗したときだけ denied にする。
        setStatus(isAutoRetry ? 'idle' : 'denied');
      }
    },
    [getCtor, markGranted, onGranted],
  );

  useEffect(() => {
    if (!memoryHydrated || autoAttempted.current) return;
    autoAttempted.current = true;
    if (everGranted) void attempt(true);
  }, [memoryHydrated, everGranted, attempt]);

  const handleEnable = () => {
    void attempt(false);
  };

  return { status, handleEnable };
}
