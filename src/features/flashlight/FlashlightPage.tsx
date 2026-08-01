import { useEffect, useRef, useState } from 'react';
import { Button } from '@/shared/ui/Button';
import { clampBrightness, hasTorchCapability } from './flashlightEngine';
import styles from './FlashlightPage.module.css';

type TorchState = 'idle' | 'checking' | 'unavailable' | 'available' | 'error';

export default function FlashlightPage() {
  const [brightness, setBrightness] = useState(100);
  const [torchState, setTorchState] = useState<TorchState>('idle');
  const [torchOn, setTorchOn] = useState(false);
  const trackRef = useRef<MediaStreamTrack | null>(null);

  useEffect(
    () => () => {
      trackRef.current?.stop();
    },
    [],
  );

  const handleTryTorch = async () => {
    setTorchState('checking');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      const track = stream.getVideoTracks()[0];
      const capabilities = track?.getCapabilities?.() as { torch?: boolean } | undefined;
      if (track && hasTorchCapability(capabilities)) {
        trackRef.current = track;
        setTorchState('available');
      } else {
        track?.stop();
        setTorchState('unavailable');
      }
    } catch {
      setTorchState('error');
    }
  };

  const handleToggleTorch = async () => {
    const track = trackRef.current;
    if (!track) return;
    const next = !torchOn;
    try {
      await track.applyConstraints({ advanced: [{ torch: next } as MediaTrackConstraintSet] });
      setTorchOn(next);
    } catch {
      setTorchState('error');
    }
  };

  return (
    <div className={styles.page}>
      <div
        className={styles.white}
        style={{ filter: `brightness(${brightness}%)` }}
        data-testid="flashlight-white"
      />

      <div className={styles.controls}>
        <label className={styles.sliderRow}>
          <span className={styles.sliderLabel}>明るさ {brightness}%</span>
          <input
            type="range"
            min={20}
            max={100}
            value={brightness}
            onChange={(e) => setBrightness(clampBrightness(Number(e.target.value)))}
            data-testid="flashlight-brightness"
          />
        </label>

        {torchState === 'idle' ? (
          <Button onClick={handleTryTorch} data-testid="flashlight-try-torch">
            カメラのライトを試す
          </Button>
        ) : null}
        {torchState === 'checking' ? <p className={styles.hint}>確認中…</p> : null}
        {torchState === 'unavailable' ? (
          <p className={styles.hint} data-testid="flashlight-torch-unavailable">
            この端末ではカメラのライトは使えません。画面の明るさをお使いください。
          </p>
        ) : null}
        {torchState === 'error' ? (
          <p className={styles.hint} data-testid="flashlight-torch-error">
            カメラを使えませんでした(許可が必要です)。画面の明るさをお使いください。
          </p>
        ) : null}
        {torchState === 'available' ? (
          <Button
            variant={torchOn ? 'primary' : 'secondary'}
            onClick={handleToggleTorch}
            data-testid="flashlight-torch-toggle"
          >
            {torchOn ? 'トーチ: オン' : 'トーチ: オフ'}
          </Button>
        ) : null}
      </div>
    </div>
  );
}
