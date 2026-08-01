import { useEffect, useMemo, useRef, useState } from 'react';
import { EmptyState } from '@/shared/ui/EmptyState';
import { buildQrMatrix, type QrMatrix } from './qrEngine';
import styles from './QrPage.module.css';

const QUIET_ZONE_MODULES = 4;
const CANVAS_DISPLAY_SIZE = 264;

/**
 * 読み取り(カメラでのスキャン)は元々 `BarcodeDetector` があれば使う設計だったが、
 * iOS Safari が一貫して未対応と判明したため削除した(ADR-0016)。生成のみを提供する。
 */
export default function QrPage() {
  return (
    <div className={styles.page}>
      <GenerateTab />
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
