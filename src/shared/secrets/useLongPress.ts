import { useRef } from 'react';

/**
 * 長押し判定。いくつかの隠し要素(T-703「変身」、T-708「暴言モード」)で共通に使う。
 * `onPointerDown`/`onPointerUp`/`onPointerLeave` をそのまま対象要素に渡すだけでよい。
 */
export function useLongPress(onLongPress: () => void, thresholdMs = 600) {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const start = () => {
    timerRef.current = setTimeout(onLongPress, thresholdMs);
  };
  const cancel = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  return { onPointerDown: start, onPointerUp: cancel, onPointerLeave: cancel };
}
