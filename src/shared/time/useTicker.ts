import { useEffect, useState } from 'react';

/**
 * 一定間隔で「今」を返すフック。
 *
 * setInterval を直接使わずこれを使うこと。理由:
 * - 経過時間は必ず Date.now() の差分で出す。interval の呼ばれた回数で数えると
 *   タブが裏に回った分だけ確実にズレる（スマホでは頻繁に起きる）。
 * - 画面が隠れている間は止め、戻った瞬間に即座に更新する。
 *
 * @param intervalMs 更新間隔。1/100秒表示なら 50、時計なら 1000 程度。
 * @param active false の間は更新しない（停止中のタイマーで無駄に再描画しないため）。
 */
export function useTicker(intervalMs: number, active = true): number {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!active) return;

    setNow(Date.now());
    let id: ReturnType<typeof setInterval> | undefined;

    const start = () => {
      stop();
      setNow(Date.now());
      id = setInterval(() => setNow(Date.now()), intervalMs);
    };
    const stop = () => {
      if (id !== undefined) clearInterval(id);
      id = undefined;
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') start();
      else stop();
    };

    start();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      stop();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [intervalMs, active]);

  return now;
}
