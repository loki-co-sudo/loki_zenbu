import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTheme, type ThemeMode } from '@/app/theme';
import { clearAll, exportAll, importAll, useHydrated } from '@/shared/storage/persist';
import { HydrationPending } from '@/shared/ui/HydrationPending';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { SECRETS, buildSecretEntries } from '@/shared/secrets/secrets';
import { useSecrets } from '@/shared/secrets/secretsStore';
import { useTransformMode } from '@/shared/secrets/transformMode';
import { INITIAL_RAPID_TAP_STATE, recordRapidTap, type RapidTapState } from '@/shared/secrets/rapidTaps';
import { useLongPress } from '@/shared/secrets/useLongPress';
import { STATUS_CARD_IDS, STATUS_CARD_LABELS, useHomeStatusSettings } from '@/app/homeStatusSettings';
import styles from './SettingsPage.module.css';
import home from './HomePage.module.css';

const MODES: { value: ThemeMode; label: string }[] = [
  { value: 'system', label: '端末に合わせる' },
  { value: 'dark', label: 'ダーク' },
  { value: 'light', label: 'ライト' },
];

/** T-703「変身」: 見出しをこれだけ長押しすると発動する。 */
const TRANSFORM_LONG_PRESS_MS = 600;
const TRANSFORM_DURATION_MS = 5000;

/** T-704「化かし合い」: バージョン表記をこの回数・時間内に連続タップすると発動する。 */
const DARK_MODE_TAP_REQUIRED_TAPS = 3;
const DARK_MODE_TAP_WINDOW_MS = 1200;

export function SettingsPage() {
  const mode = useTheme((s) => s.mode);
  const setMode = useTheme((s) => s.setMode);
  const [message, setMessage] = useState<string | null>(null);
  // マウント直後にタップされると、後から届く IndexedDB の読み込み結果で
  // 選んだ外観が消えることがある。ハイドレーション完了までボタンを出さない(ADR-0011)。
  const themeHydrated = useHydrated(useTheme);

  const statusEnabled = useHomeStatusSettings((s) => s.enabled);
  const setStatusEnabled = useHomeStatusSettings((s) => s.setEnabled);
  const statusHydrated = useHydrated(useHomeStatusSettings);

  const discoveredIds = useSecrets((s) => s.discoveredIds);
  const secretsHydrated = useHydrated(useSecrets);
  const discoveredCount = buildSecretEntries(SECRETS, discoveredIds).filter((e) => e.discovered).length;

  const discoverSecret = useSecrets((s) => s.discoverSecret);
  const transformEnabled = useSecrets((s) => s.isSecretEnabled('transform'));
  const activateTransform = useTransformMode((s) => s.activate);
  const appearanceTitleLongPress = useLongPress(() => {
    if (!transformEnabled) return;
    activateTransform(TRANSFORM_DURATION_MS);
    discoverSecret('transform');
  }, TRANSFORM_LONG_PRESS_MS);

  const darkModeTapEnabled = useSecrets((s) => s.isSecretEnabled('dark-mode-tap'));
  const darkModeTapStateRef = useRef<RapidTapState>(INITIAL_RAPID_TAP_STATE);

  const handleVersionTap = () => {
    if (!darkModeTapEnabled) return;
    const result = recordRapidTap(
      darkModeTapStateRef.current,
      Date.now(),
      DARK_MODE_TAP_REQUIRED_TAPS,
      DARK_MODE_TAP_WINDOW_MS,
    );
    darkModeTapStateRef.current = result.state;
    if (!result.triggered) return;
    // 現在の解決済みテーマ(system指定時も含めて実際に見えている方)を見て、反対に切り替える。
    const resolved = document.documentElement.dataset['theme'];
    setMode(resolved === 'light' ? 'dark' : 'light');
    discoverSecret('dark-mode-tap');
  };

  const handleExport = async () => {
    const data = await exportAll();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `zenbu-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setMessage('バックアップを書き出しました。');
  };

  const handleImport = async (file: File) => {
    try {
      const parsed: unknown = JSON.parse(await file.text());
      if (typeof parsed !== 'object' || parsed === null) throw new Error('形式が不正です');
      await importAll(parsed as Record<string, unknown>);
      setMessage('読み込みました。反映するにはアプリを開き直してください。');
    } catch {
      setMessage('読み込めませんでした。ファイルを確認してください。');
    }
  };

  const handleClear = async () => {
    if (!window.confirm('すべてのデータを削除します。元に戻せません。よろしいですか？')) return;
    await clearAll();
    setMessage('削除しました。アプリを開き直してください。');
  };

  return (
    <div className={home.page}>
      <h1 className={home.logo}>設定</h1>

      <Card>
        <h2 className={styles.groupTitle} {...appearanceTitleLongPress} data-testid="appearance-title">
          外観
        </h2>
        {themeHydrated ? (
          <div className={styles.segmented} role="radiogroup" aria-label="外観">
            {MODES.map((m) => (
              <button
                key={m.value}
                type="button"
                role="radio"
                aria-checked={mode === m.value}
                className={`${styles.segment} ${mode === m.value ? styles.segmentOn : ''}`}
                onClick={() => setMode(m.value)}
              >
                {m.label}
              </button>
            ))}
          </div>
        ) : (
          <HydrationPending />
        )}
      </Card>

      <Card>
        <h2 className={styles.groupTitle}>ホーム画面の表示</h2>
        <p className={styles.note}>ホーム最上部に出す「今の状況」カードを選べます。該当データが無い項目は自動で非表示になります。</p>
        {statusHydrated ? (
          <ul className={styles.toggleList} data-testid="status-card-toggle-list">
            {STATUS_CARD_IDS.map((id) => (
              <li key={id}>
                <label className={styles.toggleRow}>
                  <input
                    type="checkbox"
                    checked={statusEnabled[id]}
                    onChange={(e) => setStatusEnabled(id, e.target.checked)}
                    data-testid={`status-card-toggle-${id}`}
                  />
                  <span>{STATUS_CARD_LABELS[id]}</span>
                </label>
              </li>
            ))}
          </ul>
        ) : (
          <HydrationPending />
        )}
      </Card>

      <Card>
        <h2 className={styles.groupTitle}>データ</h2>
        <p className={styles.note}>
          データはこの端末の中だけに保存されます。サーバーには何も送りません。
          機種変更のときは書き出し／読み込みを使ってください。
        </p>
        <div className={styles.actions}>
          <Button block onClick={handleExport}>
            バックアップを書き出す
          </Button>
          <label className={styles.fileLabel}>
            <span>バックアップを読み込む</span>
            <input
              type="file"
              accept="application/json"
              className="srOnly"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleImport(file);
              }}
            />
          </label>
          <Button block variant="danger" onClick={handleClear}>
            すべてのデータを削除
          </Button>
        </div>
        <Link to="/privacy" className={styles.navRow} data-testid="privacy-page-link">
          <span>プライバシーポリシー</span>
          <span className={styles.navRowHint}>›</span>
        </Link>
      </Card>

      <Card>
        <h2 className={styles.groupTitle}>隠し要素</h2>
        {secretsHydrated ? (
          <Link to="/secrets" className={styles.navRow} data-testid="secrets-page-link">
            <span>見つけた隠し要素</span>
            <span className={styles.navRowHint}>
              {SECRETS.length > 0 ? `${discoveredCount} / ${SECRETS.length} ` : ''}›
            </span>
          </Link>
        ) : (
          <HydrationPending />
        )}
      </Card>

      {message ? (
        <p className={styles.message} role="status">
          {message}
        </p>
      ) : null}

      <p className={styles.version} onClick={handleVersionTap} data-testid="version-text">
        Loki Zenbu v{__APP_VERSION__}
      </p>
    </div>
  );
}
