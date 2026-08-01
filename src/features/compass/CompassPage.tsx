import { useEffect, useRef, useState } from 'react';
import { Button } from '@/shared/ui/Button';
import { needsExplicitPermission, requestSensorPermission, type SensorEventCtor } from '@/shared/device/motionPermission';
import { useSecrets } from '@/shared/secrets/secretsStore';
import {
  cardinalOf,
  headingFromEvent,
  isTrueNorth,
  TRUE_NORTH_LINE,
  TRUE_NORTH_LINE_DURATION_MS,
} from './compassEngine';
import styles from './CompassPage.module.css';

type Status = 'idle' | 'requesting' | 'granted' | 'denied' | 'unsupported';

function getCtor(): (typeof DeviceOrientationEvent & SensorEventCtor) | undefined {
  return typeof DeviceOrientationEvent !== 'undefined' ? (DeviceOrientationEvent as typeof DeviceOrientationEvent & SensorEventCtor) : undefined;
}

export default function CompassPage() {
  const [status, setStatus] = useState<Status>('idle');
  const [heading, setHeading] = useState<number | null>(null);
  const [northLine, setNorthLine] = useState<string | null>(null);
  const listenerRef = useRef<((e: DeviceOrientationEvent) => void) | null>(null);
  const northTriggeredRef = useRef(false);
  const northLineTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (listenerRef.current) {
        window.removeEventListener('deviceorientationabsolute', listenerRef.current);
        window.removeEventListener('deviceorientation', listenerRef.current);
      }
      if (northLineTimerRef.current) clearTimeout(northLineTimerRef.current);
    };
  }, []);

  const startListening = () => {
    let received = false;
    const handler = (e: DeviceOrientationEvent) => {
      const h = headingFromEvent(e);
      if (h !== null) {
        received = true;
        setHeading(h);

        // T-716(ユーザー提案): 真北を向いた瞬間だけ一言を出す。向いたままの間に
        // 何度も出さないよう、離れて戻ってくるまでは再発動しない(立ち上がりのみ)。
        if (isTrueNorth(h)) {
          if (!northTriggeredRef.current) {
            northTriggeredRef.current = true;
            const secrets = useSecrets.getState();
            if (secrets.isSecretEnabled('true-north')) {
              secrets.discoverSecret('true-north');
              setNorthLine(TRUE_NORTH_LINE);
              if (northLineTimerRef.current) clearTimeout(northLineTimerRef.current);
              northLineTimerRef.current = setTimeout(() => setNorthLine(null), TRUE_NORTH_LINE_DURATION_MS);
            }
          }
        } else {
          northTriggeredRef.current = false;
        }
      }
    };
    listenerRef.current = handler;
    // 通常の `deviceorientation` の `alpha` は「起動時の向き」を基準にした相対値の
    // ことがあり、真の方角と一致しない端末がある(Android Chrome で顕著)。
    // `deviceorientationabsolute` が使える場合はそちらを優先する
    // (`alpha` が磁北基準であることが保証される)。iOS は `deviceorientationabsolute`
    // が無いが、`webkitCompassHeading`(`compassEngine.ts` 側で優先利用)で
    // 元から磁北基準の値が取れるため、`deviceorientation` のままでよい。
    const preferAbsolute = 'ondeviceorientationabsolute' in window;
    window.addEventListener(preferAbsolute ? 'deviceorientationabsolute' : 'deviceorientation', handler as EventListener);
    if (preferAbsolute) {
      // `deviceorientationabsolute` はプロパティとして生えていても、磁気センサーが無い
      // 機種では一度も発火しないことがある。「動かないのに動くように見える」
      // (CLAUDE.md フェーズ5)を避けるため、一定時間たっても計測できていなければ
      // 通常の `deviceorientation` にもフォールバックする。
      window.setTimeout(() => {
        if (!received) window.addEventListener('deviceorientation', handler as EventListener);
      }, 2000);
    }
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
      {northLine ? (
        <p className={styles.northLine} data-testid="compass-true-north-line">
          {northLine}
        </p>
      ) : null}
    </div>
  );
}
