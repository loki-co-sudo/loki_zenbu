import { afterEach, describe, expect, it, vi } from 'vitest';
import { animateDiceCollision } from './diceCollisionPhysics';

const DIE_HALF_EXTENT_PX = 30;
// 実機(iPhone 13, 幅390px)相当のチンチロ画面で実測した stageRadius(約155px)に合わせる。
// 極端に小さい stageRadius(3つの正方形が理論上どう並べても収まらない広さ)まで
// 重なり無しを保証する対象ではない — 見た目のためだけの近似であることの限界。
const STAGE_RADIUS_PX = 155;
const DURATION_MS = 900;

/**
 * `requestAnimationFrame` を同期的に進める簡易モック。
 * `step` は自分自身を再度 `requestAnimationFrame` で予約するので、
 * キューが空になる(= durationMs を超えて予約が止まる)まで進め続ける。
 */
function runToCompletion(elements: readonly (HTMLDivElement | null)[], durationMs: number): void {
  let now = 0;
  const queue: FrameRequestCallback[] = [];
  const rafSpy = vi.spyOn(globalThis, 'requestAnimationFrame').mockImplementation((cb) => {
    queue.push(cb);
    return queue.length;
  });
  const cancelSpy = vi.spyOn(globalThis, 'cancelAnimationFrame').mockImplementation(() => {});
  const nowSpy = vi.spyOn(performance, 'now').mockImplementation(() => now);

  try {
    const stop = animateDiceCollision(elements, {
      stageRadius: STAGE_RADIUS_PX,
      dieHalfExtent: DIE_HALF_EXTENT_PX,
      durationMs,
    });

    let safety = 0;
    while (queue.length > 0 && safety < 500) {
      const cb = queue.shift()!;
      now += 16;
      safety++;
      cb(now);
    }
    stop();
  } finally {
    rafSpy.mockRestore();
    cancelSpy.mockRestore();
    nowSpy.mockRestore();
  }
}

function readTranslate(el: HTMLDivElement): { x: number; y: number } {
  const m = /translate\(([-\d.]+)px, ([-\d.]+)px\)/.exec(el.style.transform);
  return { x: Number(m?.[1] ?? 0), y: Number(m?.[2] ?? 0) };
}

describe('animateDiceCollision', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('シミュレーション終了後、3つのサイコロは互いに重ならない位置に収束する(乱数を含むため複数回試行)', () => {
    for (let trial = 0; trial < 100; trial++) {
      const elements = [document.createElement('div'), document.createElement('div'), document.createElement('div')];
      runToCompletion(elements, DURATION_MS);

      const positions = elements.map(readTranslate);

      for (let i = 0; i < positions.length; i++) {
        for (let j = i + 1; j < positions.length; j++) {
          const dx = Math.abs(positions[i]!.x - positions[j]!.x);
          const dy = Math.abs(positions[i]!.y - positions[j]!.y);
          // 正方形(一辺 dieHalfExtent*2)どうしのAABB: どちらかの軸で
          // 一辺ぶん以上離れていれば重ならない。丸め誤差を見込んで少しだけ緩める。
          const clear = dx >= DIE_HALF_EXTENT_PX * 2 - 1 || dy >= DIE_HALF_EXTENT_PX * 2 - 1;
          expect(clear, `trial ${trial}: dx=${dx}, dy=${dy}`).toBe(true);
        }
      }
    }
  });

  it('null の要素が混ざっていても例外を投げない', () => {
    expect(() => runToCompletion([null, document.createElement('div'), null], DURATION_MS)).not.toThrow();
  });
});
