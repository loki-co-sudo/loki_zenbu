import { useEffect, useRef, useState } from 'react';
import { Button } from '@/shared/ui/Button';
import { needsExplicitPermission, requestSensorPermission, type SensorEventCtor } from '@/shared/device/motionPermission';
import { cardinalOf, headingFromEvent } from './compassEngine';
import styles from './CompassPage.module.css';

type Status = 'idle' | 'requesting' | 'granted' | 'denied' | 'unsupported';

function getCtor(): (typeof DeviceOrientationEvent & SensorEventCtor) | undefined {
  return typeof DeviceOrientationEvent !== 'undefined' ? (DeviceOrientationEvent as typeof DeviceOrientationEvent & SensorEventCtor) : undefined;
}

export default function CompassPage() {
  const [status, setStatus] = useState<Status>('idle');
  const [heading, setHeading] = useState<number | null>(null);
  const listenerRef = useRef<((e: DeviceOrientationEvent) => void) | null>(null);

  useEffect(() => {
    return () => {
      if (listenerRef.current) window.removeEventListener('deviceorientation', listenerRef.current);
    };
  }, []);

  const startListening = () => {
    const handler = (e: DeviceOrientationEvent) => {
      const h = headingFromEvent(e);
      if (h !== null) setHeading(h);
    };
    listenerRef.current = handler;
    window.addEventListener('deviceorientation', handler);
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

  if (status !== 'granted') {
    return (
      <div className={styles.page}>
        <div className={styles.card}>
          <p className={styles.icon} aria-hidden="true">
            🧭
          </p>
          {status === 'unsupported' ? (
            <p className={styles.hint} data-testid="compass-unsupported">
              この端末では方位センサーが使えません。
            </p>
          ) : status === 'denied' ? (
            <p className={styles.hint} data-testid="compass-denied">
              許可が得られませんでした。端末の設定からモーションセンサーへのアクセスを許可してください。
            </p>
          ) : (
            <>
              <p className={styles.hint}>方角を表示するには、モーションセンサーへのアクセス許可が必要です。</p>
              <Button variant="primary" block onClick={handleEnable} data-testid="compass-enable">
                {status === 'requesting' ? '確認中…' : '許可する'}
              </Button>
            </>
          )}
        </div>
      </div>
    );
  }

  const displayHeading = heading ?? 0;

  return (
    <div className={styles.page}>
      <div className={styles.dial} style={{ transform: `rotate(${-displayHeading}deg)` }} data-testid="compass-dial">
        <span className={styles.north}>N</span>
      </div>
      <p className={styles.heading} data-testid="compass-heading">
        {heading === null ? '計測中…' : `${Math.round(displayHeading)}° ${cardinalOf(displayHeading)}`}
      </p>
    </div>
  );
}
