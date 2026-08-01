import { useEffect, useRef, useState } from 'react';
import { Button } from '@/shared/ui/Button';
import { needsExplicitPermission, requestSensorPermission, type SensorEventCtor } from '@/shared/device/motionPermission';
import { calibrate, isLevel, tiltFromGravity, type Tilt } from './levelEngine';
import styles from './LevelPage.module.css';

type Status = 'idle' | 'requesting' | 'granted' | 'denied' | 'unsupported';

const ZERO_TILT: Tilt = { frontBackDeg: 0, leftRightDeg: 0 };
const MAX_BUBBLE_OFFSET_PX = 70;
const BUBBLE_DEG_RANGE = 30;

function getCtor(): (typeof DeviceMotionEvent & SensorEventCtor) | undefined {
  return typeof DeviceMotionEvent !== 'undefined' ? (DeviceMotionEvent as typeof DeviceMotionEvent & SensorEventCtor) : undefined;
}

export default function LevelPage() {
  const [status, setStatus] = useState<Status>('idle');
  const [rawTilt, setRawTilt] = useState<Tilt | null>(null);
  const [baseline, setBaseline] = useState<Tilt>(ZERO_TILT);
  const listenerRef = useRef<((e: DeviceMotionEvent) => void) | null>(null);

  useEffect(() => {
    return () => {
      if (listenerRef.current) window.removeEventListener('devicemotion', listenerRef.current);
    };
  }, []);

  const startListening = () => {
    const handler = (e: DeviceMotionEvent) => {
      const g = e.accelerationIncludingGravity;
      if (!g) return;
      const tilt = tiltFromGravity({ x: g.x, y: g.y, z: g.z });
      if (tilt) setRawTilt(tilt);
    };
    listenerRef.current = handler;
    window.addEventListener('devicemotion', handler);
  };

  const handleEnable = async () => {
    const ctor = getCtor();
    if (!ctor) {
      setStatus('unsupported');
      return;
    }
    if (!needsExplicitPermission(ctor)) {
      setStatus('granted');
      startListening();
      return;
    }
    setStatus('requesting');
    const result = await requestSensorPermission(ctor);
    if (result === 'granted') {
      setStatus('granted');
      startListening();
    } else if (result === 'unsupported') {
      setStatus('unsupported');
    } else {
      setStatus('denied');
    }
  };

  const handleCalibrate = () => {
    if (rawTilt) setBaseline(rawTilt);
  };

  if (status !== 'granted') {
    return (
      <div className={styles.page}>
        <div className={styles.card}>
          <p className={styles.icon} aria-hidden="true">
            🫧
          </p>
          {status === 'unsupported' ? (
            <p className={styles.hint} data-testid="level-unsupported">
              この端末では傾きセンサーが使えません。
            </p>
          ) : status === 'denied' ? (
            <p className={styles.hint} data-testid="level-denied">
              許可が得られませんでした。端末の設定からモーションセンサーへのアクセスを許可してください。
            </p>
          ) : (
            <>
              <p className={styles.hint}>傾きを表示するには、モーションセンサーへのアクセス許可が必要です。</p>
              <Button variant="primary" block onClick={handleEnable} data-testid="level-enable">
                {status === 'requesting' ? '確認中…' : '許可する'}
              </Button>
            </>
          )}
        </div>
      </div>
    );
  }

  const tilt = rawTilt ? calibrate(rawTilt, baseline) : ZERO_TILT;
  const level = rawTilt !== null && isLevel(tilt);
  const offsetX = Math.max(-MAX_BUBBLE_OFFSET_PX, Math.min(MAX_BUBBLE_OFFSET_PX, (tilt.leftRightDeg / BUBBLE_DEG_RANGE) * MAX_BUBBLE_OFFSET_PX));
  const offsetY = Math.max(-MAX_BUBBLE_OFFSET_PX, Math.min(MAX_BUBBLE_OFFSET_PX, (tilt.frontBackDeg / BUBBLE_DEG_RANGE) * MAX_BUBBLE_OFFSET_PX));

  return (
    <div className={styles.page}>
      <div className={`${styles.dish} ${level ? styles.dishLevel : ''}`} data-testid="level-dish">
        <div className={styles.crosshair} />
        {rawTilt !== null && (
          <div
            className={`${styles.bubble} ${level ? styles.bubbleLevel : ''}`}
            style={{ transform: `translate(${offsetX}px, ${offsetY}px)` }}
            data-testid="level-bubble"
          />
        )}
      </div>
      <p className={styles.readout} data-testid="level-readout">
        {rawTilt === null ? '計測中…' : `前後 ${tilt.frontBackDeg.toFixed(1)}° / 左右 ${tilt.leftRightDeg.toFixed(1)}°`}
      </p>
      <Button onClick={handleCalibrate} data-testid="level-calibrate" disabled={rawTilt === null}>
        ここを基準にする
      </Button>
    </div>
  );
}
