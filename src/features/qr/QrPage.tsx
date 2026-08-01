import { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@/shared/ui/Button';
import { EmptyState } from '@/shared/ui/EmptyState';
import { buildQrMatrix, hasBarcodeDetector, type QrMatrix } from './qrEngine';
import styles from './QrPage.module.css';

const QUIET_ZONE_MODULES = 4;
const CANVAS_DISPLAY_SIZE = 264;

type Tab = 'generate' | 'scan';

export default function QrPage() {
  const [tab, setTab] = useState<Tab>('generate');

  return (
    <div className={styles.page}>
      <div className={styles.tabs} role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'generate'}
          className={styles.tab}
          onClick={() => setTab('generate')}
          data-testid="qr-tab-generate"
        >
          生成
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'scan'}
          className={styles.tab}
          onClick={() => setTab('scan')}
          data-testid="qr-tab-scan"
        >
          読み取り
        </button>
      </div>

      {tab === 'generate' ? <GenerateTab /> : <ScanTab />}
    </div>
  );
}

function drawMatrix(canvas: HTMLCanvasElement, matrix: QrMatrix): string {
  const size = matrix.length;
  const totalModules = size + QUIET_ZONE_MODULES * 2;
  const dpr = window.devicePixelRatio || 1;
  canvas.width = CANVAS_DISPLAY_SIZE * dpr;
  canvas.height = CANVAS_DISPLAY_SIZE * dpr;

  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, CANVAS_DISPLAY_SIZE, CANVAS_DISPLAY_SIZE);

  const cellSize = CANVAS_DISPLAY_SIZE / totalModules;
  ctx.fillStyle = '#000000';
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      if (matrix[row]![col]) {
        ctx.fillRect((col + QUIET_ZONE_MODULES) * cellSize, (row + QUIET_ZONE_MODULES) * cellSize, cellSize, cellSize);
      }
    }
  }
  return canvas.toDataURL('image/png');
}

/**
 * QRコードは常に黒地に白(白地に黒)の固定配色で描く。アプリのダークテーマに合わせて
 * 色を変えると、周囲の実物のスキャナーで読めなくなる恐れがあるため(スキャン可能性を
 * 見た目の統一より優先する)。
 */
function GenerateTab() {
  const [text, setText] = useState('');
  const matrix = useMemo(() => buildQrMatrix(text), [text]);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [imgSrc, setImgSrc] = useState<string | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !matrix) {
      setImgSrc(null);
      return;
    }
    setImgSrc(drawMatrix(canvas, matrix));
  }, [matrix]);

  return (
    <div className={styles.card}>
      <label className={styles.field}>
        <span className={styles.fieldLabel}>テキスト / URL</span>
        <textarea
          className={styles.textArea}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="https://example.com"
          data-testid="qr-generate-input"
        />
      </label>

      <canvas ref={canvasRef} className={styles.hiddenCanvas} aria-hidden="true" />

      {text.trim() === '' ? (
        <EmptyState icon="🔳" title="テキストを入力してください" hint="URLでも普通の文章でもQRコードにできます。" />
      ) : imgSrc ? (
        <>
          <img src={imgSrc} alt="生成されたQRコード" className={styles.qrImage} data-testid="qr-generate-image" />
          <p className={styles.hint}>長押しで画像を保存できます。</p>
        </>
      ) : (
        <p className={styles.hint} data-testid="qr-generate-error">
          QRコードを作れませんでした(文字数が多すぎます)。
        </p>
      )}
    </div>
  );
}

type ScanStatus = 'unsupported' | 'idle' | 'starting' | 'scanning' | 'denied' | 'found';

function ScanTab() {
  const [status, setStatus] = useState<ScanStatus>(() => (hasBarcodeDetector() ? 'idle' : 'unsupported'));
  const [result, setResult] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const detectorRef = useRef<BarcodeDetector | null>(null);

  const stopCamera = () => {
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  };

  useEffect(() => stopCamera, []);

  const loop = async () => {
    const video = videoRef.current;
    const detector = detectorRef.current;
    if (!video || !detector) return;
    try {
      const barcodes = await detector.detect(video);
      const first = barcodes[0];
      if (first?.rawValue) {
        setResult(first.rawValue);
        setStatus('found');
        stopCamera();
        return;
      }
    } catch {
      // 1フレームぶんの検出失敗は無視して続ける。
    }
    rafRef.current = requestAnimationFrame(loop);
  };

  const handleStart = async () => {
    setStatus('starting');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      detectorRef.current = new BarcodeDetector({ formats: ['qr_code'] });
      setStatus('scanning');
      rafRef.current = requestAnimationFrame(loop);
    } catch {
      setStatus('denied');
    }
  };

  const handleRetry = () => {
    setResult(null);
    setStatus('idle');
  };

  if (status === 'unsupported') {
    return (
      <div className={styles.card}>
        <p className={styles.hint} data-testid="qr-scan-unsupported">
          この端末では読み取りは使えません。生成タブをお使いください。
        </p>
      </div>
    );
  }

  if (status === 'found' && result) {
    const isUrl = /^https?:\/\//i.test(result);
    return (
      <div className={styles.card}>
        <p className={styles.fieldLabel}>読み取り結果</p>
        <p className={styles.resultText} data-testid="qr-scan-result">
          {result}
        </p>
        <div className={styles.resultActions}>
          <Button onClick={() => void navigator.clipboard?.writeText(result)}>コピー</Button>
          {isUrl ? (
            <Button variant="primary" onClick={() => window.open(result, '_blank', 'noopener')}>
              開く
            </Button>
          ) : null}
        </div>
        <Button onClick={handleRetry} data-testid="qr-scan-retry">
          もう一度読み取る
        </Button>
      </div>
    );
  }

  return (
    <div className={styles.card}>
      {status === 'idle' ? (
        <Button variant="primary" block onClick={handleStart} data-testid="qr-scan-start">
          カメラを起動
        </Button>
      ) : null}
      {status === 'starting' ? <p className={styles.hint}>起動中…</p> : null}
      {status === 'denied' ? (
        <>
          <p className={styles.hint} data-testid="qr-scan-denied">
            カメラを使うには許可が必要です。
          </p>
          <Button onClick={handleStart}>もう一度試す</Button>
        </>
      ) : null}
      <video
        ref={videoRef}
        className={styles.video}
        playsInline
        muted
        style={{ display: status === 'scanning' ? 'block' : 'none' }}
      />
    </div>
  );
}
