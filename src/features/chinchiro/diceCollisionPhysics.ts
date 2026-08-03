/**
 * チンチロのサイコロが器の中で「縁が重なることなく、ぶつかったら弾き合う」ように
 * 動く横方向の位置だけを担当する、最小限の2D物理シミュレーション。
 * (出目を決める回転は Die.tsx 側の CSS アニメーションが担当。ここでは関与しない)
 *
 * 見た目のためだけの近似なので、正方形どうしの衝突は軸並行(AABB)、
 * 器の壁は円として扱う。質量は全サイコロ等しいものとする。
 */

interface DiceBody {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

const FRICTION_PER_SEC = 0.02; // 1秒でこの割合まで速度が減衰する(指数減衰)
const WALL_RESTITUTION = 0.55;
const DIE_RESTITUTION = 0.6;
const MAX_DT_SEC = 1 / 30;
/**
 * 1フレームあたりの衝突解決の反復回数。3つ全部が同時に近い位置にいるとき、
 * 各ペアを1回ずつ解決するだけ(1回目のパスの中で一度も交差が解消しない)だと、
 * 特定の初期条件(お互いほぼ平行な方向に投げ出された場合など)でうっすら
 * 重なったまま静止することがあった(2026-08-04、ユーザー報告で発覚)。
 * 同じフレーム内で複数回パスを重ねることで、その回の食い込みをその場で収束させる。
 */
const COLLISION_ITERATIONS = 4;
/**
 * 最終フレームだけの反復回数。動いている最中は上の`COLLISION_ITERATIONS`で
 * 十分だが、それでも(乱数の初期条件によっては)完全解消までに数フレーム
 * かかることがあり、`durationMs`到達と重なるとうっすら重なったまま
 * 静止して見えることがあった。最後のフレームでだけ多めに反復し、
 * **見た目に出る最終位置だけは必ず重ならない**ことを保証する
 * (ユニットテスト`diceCollisionPhysics.test.ts`で検証)。
 */
const FINAL_SETTLE_ITERATIONS = 30;

function resolveWallCollision(body: DiceBody, stageRadius: number, dieBoundRadius: number): void {
  const dist = Math.hypot(body.x, body.y);
  const limit = stageRadius - dieBoundRadius;
  if (dist <= limit || dist < 0.0001) return;

  const nx = body.x / dist;
  const ny = body.y / dist;
  const overlap = dist - limit;
  body.x -= nx * overlap;
  body.y -= ny * overlap;

  const vDotN = body.vx * nx + body.vy * ny;
  if (vDotN > 0) {
    const scale = (1 + WALL_RESTITUTION) * vDotN;
    body.vx -= scale * nx;
    body.vy -= scale * ny;
  }
}

function resolvePairCollision(a: DiceBody, b: DiceBody, dieHalfExtent: number): void {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const overlapX = 2 * dieHalfExtent - Math.abs(dx);
  const overlapY = 2 * dieHalfExtent - Math.abs(dy);
  if (overlapX <= 0 || overlapY <= 0) return;

  if (overlapX < overlapY) {
    const sign = dx < 0 ? -1 : 1;
    const push = overlapX / 2;
    a.x -= sign * push;
    b.x += sign * push;
    const vrel = b.vx - a.vx;
    if (vrel < 0) {
      const impulse = (vrel * (1 + DIE_RESTITUTION)) / 2;
      a.vx += impulse;
      b.vx -= impulse;
    }
  } else {
    const sign = dy < 0 ? -1 : 1;
    const push = overlapY / 2;
    a.y -= sign * push;
    b.y += sign * push;
    const vrel = b.vy - a.vy;
    if (vrel < 0) {
      const impulse = (vrel * (1 + DIE_RESTITUTION)) / 2;
      a.vy += impulse;
      b.vy -= impulse;
    }
  }
}

export interface DiceCollisionOptions {
  /** サイコロの中心が届いてよい範囲(円の半径, px) */
  stageRadius: number;
  /** サイコロ(正方形)の一辺の半分(px) */
  dieHalfExtent: number;
  durationMs: number;
}

/**
 * 3つのサイコロの横方向の動きを毎フレーム計算し、`el.style.transform` に直接書き込む。
 * 戻り値は途中で止めるためのキャンセル関数(アンマウント時などに呼ぶ)。
 */
export function animateDiceCollision(
  elements: readonly (HTMLDivElement | null)[],
  { stageRadius, dieHalfExtent, durationMs }: DiceCollisionOptions,
): () => void {
  const dieBoundRadius = dieHalfExtent * Math.SQRT2;
  const bodies: DiceBody[] = elements.map((_, i) => {
    const startAngle = (i / elements.length) * Math.PI * 2 + Math.random() * 1.2;
    const startRadius = 4 + Math.random() * 10;
    const throwAngle = Math.random() * Math.PI * 2;
    const throwSpeed = 180 + Math.random() * 160;
    return {
      x: Math.cos(startAngle) * startRadius,
      y: Math.sin(startAngle) * startRadius,
      vx: Math.cos(throwAngle) * throwSpeed,
      vy: Math.sin(throwAngle) * throwSpeed,
    };
  });

  let cancelled = false;
  let rafId = 0;
  const startTime = performance.now();
  let lastTime = startTime;

  const step = (now: number) => {
    if (cancelled) return;
    const dt = Math.min(MAX_DT_SEC, (now - lastTime) / 1000);
    lastTime = now;

    for (const body of bodies) {
      body.x += body.vx * dt;
      body.y += body.vy * dt;
      const damping = Math.pow(FRICTION_PER_SEC, dt);
      body.vx *= damping;
      body.vy *= damping;
    }

    const isLastFrame = now - startTime >= durationMs;
    const iterations = isLastFrame ? FINAL_SETTLE_ITERATIONS : COLLISION_ITERATIONS;
    for (let iter = 0; iter < iterations; iter++) {
      for (const body of bodies) {
        resolveWallCollision(body, stageRadius, dieBoundRadius);
      }
      for (let i = 0; i < bodies.length; i++) {
        for (let j = i + 1; j < bodies.length; j++) {
          resolvePairCollision(bodies[i]!, bodies[j]!, dieHalfExtent);
        }
      }
    }

    bodies.forEach((body, i) => {
      const el = elements[i];
      if (el) el.style.transform = `translate(${body.x.toFixed(2)}px, ${body.y.toFixed(2)}px)`;
    });

    if (!isLastFrame) {
      rafId = requestAnimationFrame(step);
    }
  };

  rafId = requestAnimationFrame(step);

  return () => {
    cancelled = true;
    cancelAnimationFrame(rafId);
  };
}
