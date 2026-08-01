/**
 * 効果音の合成。**基本方針として音声ファイルは持たない**（オフライン動作・容量・
 * ライセンスの都合）。**例外は1つだけ**: チンチロの転がり音(`playChinchiroRollSample`)
 * はユーザー本人の実録音を使う(ADR-0012)。新しい効果音を増やすときは合成が基本。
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

/** 役が確定した音。`strength`(0〜1)が高いほどピッチが上がる。 */
export function playHandConfirm(strength: number): void {
  if (!ctx || ctx.state !== 'running') return;
  const freq = 440 + Math.max(0, Math.min(1, strength)) * 440;
  scheduleBeep(ctx, ctx.currentTime, { freq, durationSec: 0.18, volume: 0.22 });
}

/** ピンゾロだけの特別な演出音。上昇するアルペジオ。 */
export function playPinzoroFanfare(): void {
  if (!ctx || ctx.state !== 'running') return;
  const start = ctx.currentTime;
  [660, 880, 1108, 1320].forEach((freq, i) => {
    scheduleBeep(ctx!, start + i * 0.09, { freq, durationSec: 0.16, volume: 0.24 });
  });
}

/** 負けの音（ヒフミ・目なし）。下降する短い音。 */
export function playLoseSound(): void {
  if (!ctx || ctx.state !== 'running') return;
  const start = ctx.currentTime;
  scheduleBeep(ctx, start, { freq: 330, durationSec: 0.1, volume: 0.18 });
  scheduleBeep(ctx, start + 0.09, { freq: 220, durationSec: 0.16, volume: 0.18 });
}

/**
 * チンチロの「サイコロが転がる音」だけの**例外**(ADR-0012)。ユーザー本人が録った
 * 実録音(器の中でサイコロが転がる音)を1回だけ読み込んでキャッシュし、以後は
 * 使い回す。他の効果音(役確定・負け・ピンゾロ)は引き続き合成のまま。
 */
let chinchiroRollBufferPromise: Promise<AudioBuffer | null> | null = null;

function loadChinchiroRollBuffer(target: AudioContext): Promise<AudioBuffer | null> {
  chinchiroRollBufferPromise ??= fetch('/sounds/chinchiro-roll.mp3')
    .then((res) => res.arrayBuffer())
    .then((data) => target.decodeAudioData(data))
    .catch(() => null);
  return chinchiroRollBufferPromise;
}

/** サイコロが器の中で転がる音(実録音)。転がり演出の開始と同時に1回鳴らす。 */
export function playChinchiroRollSample(): void {
  const audioCtx = ctx;
  if (!audioCtx || audioCtx.state !== 'running') return;
  void loadChinchiroRollBuffer(audioCtx).then((buffer) => {
    if (!buffer || audioCtx.state !== 'running') return;
    const source = audioCtx.createBufferSource();
    source.buffer = buffer;
    const gain = audioCtx.createGain();
    gain.gain.value = 0.55;
    source.connect(gain);
    gain.connect(audioCtx.destination);
    source.start();
  });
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
