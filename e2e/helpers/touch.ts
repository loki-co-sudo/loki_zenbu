import type { Page } from '@playwright/test';

/**
 * タッチのドラッグ(スワイプ)を1回シミュレートする。
 *
 * `page.mouse.down/move/up` ではなく CDP の `Input.dispatchTouchEvent` を直接使う。
 * このプロジェクトの既定プロジェクト(`iphone`/`android`)は `hasTouch: true` の
 * モバイル端末エミュレーションを使っているが、`page.mouse` はあくまでマウス
 * イベントとして送られる。同じテスト内で2回目以降のドラッグを `page.mouse` で
 * 行うと、Chromiumのジェスチャー認識が割り込んで `pointercancel` を発行し、
 * アプリ側の `pointerup` ハンドラが一切呼ばれなくなることを確認した
 * (2048のスワイプが2手目以降だけ反応しなくなっていた不具合の原因。
 * `Input.dispatchTouchEvent` で本物のタッチとして送ると再現しない)。
 * スワイプ操作のあるE2E(2048・買い物リストの並べ替え等)はこちらを使うこと。
 */
export async function touchDrag(page: Page, x0: number, y0: number, x1: number, y1: number, steps = 5): Promise<void> {
  const client = await page.context().newCDPSession(page);
  await client.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: x0, y: y0, id: 1 }],
  });
  for (let i = 1; i <= steps; i++) {
    const x = x0 + ((x1 - x0) * i) / steps;
    const y = y0 + ((y1 - y0) * i) / steps;
    await client.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x, y, id: 1 }],
    });
  }
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await client.detach();
}
