/**
 * 効果音の合成。**音声ファイルは持たない**（オフライン動作・容量・ライセンスの都合）。
 *
 * iOS Safari の制約:
 * `AudioContext` は**ユーザー操作の中で**生成 / `resume()` しないと音が出ない。
 * ページ読み込み時に作っても `suspended` のままになる。
 * そのため「開始」などのボタンの onClick で必ず `unlockAudio()` を呼ぶこと。
 */

type AudioCtor = typeof AudioContext;

let ctx: AudioContext | null = null;

function getCtor(): AudioCtor | undefined {
  const w = window as unknown as { AudioContext?: AudioCtor; webkitAudioContext?: AudioCtor };
  return w.AudioContext ?? w.webkitAudioContext;
}

/** ユーザー操作（クリック/タップ）のハンドラの中から呼ぶこと。 */
export function unlockAudio(): void {
  const Ctor = getCtor();
  if (!Ctor) return;
  ctx ??= new Ctor();
  if (ctx.state === 'suspended') void ctx.resume();
}

/** 音が鳴らせる状態か。テストや非対応環境の分岐に使う。 */
export function isAudioReady(): boolean {
  return ctx !== null && ctx.state === 'running';
}

type BeepOptions = { freq: number; durationSec: number; volume?: number };

function scheduleBeep(target: AudioContext, at: number, o: BeepOptions): void {
  const osc = target.createOscillator();
  const gain = target.createGain();
  const volume = o.volume ?? 0.25;

  osc.type = 'sine';
  osc.frequency.setValueAtTime(o.freq, at);

  // 立ち上がりを少しなまらせないと「プツッ」というクリックノイズが乗る。
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(volume, at + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + o.durationSec);

  osc.connect(gain);
  gain.connect(target.destination);
  osc.start(at);
  osc.stop(at + o.durationSec + 0.02);
}

/** タイマー・アラームの鳴動音。「ピピッ ピピッ ピピッ」と3セット。 */
export function playAlarmSound(): void {
  if (!ctx || ctx.state !== 'running') return;
  const start = ctx.currentTime;
  for (let set = 0; set < 3; set++) {
    const base = start + set * 0.55;
    scheduleBeep(ctx, base, { freq: 880, durationSec: 0.12 });
    scheduleBeep(ctx, base + 0.16, { freq: 1174, durationSec: 0.12 });
  }
}

/** ボタンを押した感触の短い音。 */
export function playTick(): void {
  if (!ctx || ctx.state !== 'running') return;
  scheduleBeep(ctx, ctx.currentTime, { freq: 660, durationSec: 0.05, volume: 0.12 });
}

/**
 * 触覚フィードバック。**iOS Safari は `vibrate` を持たない**ので必ずここを経由する。
 * 音を切っていてもバイブは残す方針（設定で音だけ消せる）。
 */
export function vibrate(pattern: number | number[]): void {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    // 非対応・権限なしでも動作には影響しない。
  }
}
