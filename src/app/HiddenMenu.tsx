import { useState } from 'react';
import { Button } from '@/shared/ui/Button';
import { SECRETS } from '@/shared/secrets/secrets';
import { useSecrets } from '@/shared/secrets/secretsStore';
import { needsShakePermissionRequest, requestShakePermission } from '@/shared/secrets/shakeDetector';
import styles from './HiddenMenu.module.css';

type ShakePermission = 'idle' | 'granted' | 'denied' | 'unsupported';

/**
 * ロゴを5回連続タップすると開く裏メニュー(T-701)。各隠し要素のON/OFFを切り替えられる。
 * 本人が仕込んだと分かるように、既定は全部ON。
 */
export function HiddenMenu({ onClose }: { onClose: () => void }) {
  const disabledIds = useSecrets((s) => s.disabledIds);
  const toggle = useSecrets((s) => s.toggleSecretEnabled);
  const tricksterIconChancePercent = useSecrets((s) => s.tricksterIconChancePercent);
  const setTricksterIconChancePercent = useSecrets((s) => s.setTricksterIconChancePercent);
  const [shakePermission, setShakePermission] = useState<ShakePermission>('idle');

  const handleRequestShakePermission = async () => {
    const result = await requestShakePermission();
    setShakePermission(result);
  };

  return (
    <div className={styles.overlay} role="dialog" aria-label="いたずら設定" data-testid="hidden-menu">
      <div className={styles.panel}>
        <h2 className={styles.title}>いたずら設定</h2>
        {SECRETS.length === 0 ? (
          <p className={styles.note}>まだ隠し要素がありません。</p>
        ) : (
          <ul className={styles.list} data-testid="hidden-menu-list">
            {SECRETS.map((s) => (
              <li key={s.id} className={styles.row}>
                <label className={styles.rowLabel}>
                  <input
                    type="checkbox"
                    checked={!disabledIds.includes(s.id)}
                    onChange={() => toggle(s.id)}
                    data-testid={`hidden-menu-toggle-${s.id}`}
                  />
                  <span>{s.name}</span>
                </label>
                {s.id === 'trickster-icon' ? (
                  <label className={styles.percentLabel}>
                    発生確率
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={tricksterIconChancePercent}
                      onChange={(e) => setTricksterIconChancePercent(Number(e.target.value))}
                      className={styles.percentInput}
                      data-testid="hidden-menu-trickster-icon-chance"
                    />
                    %
                  </label>
                ) : null}
                {s.id === 'shake' && needsShakePermissionRequest() ? (
                  <p className={styles.percentLabel}>
                    {shakePermission === 'granted' ? (
                      '有効になっています'
                    ) : (
                      <Button
                        variant="secondary"
                        onClick={handleRequestShakePermission}
                        data-testid="hidden-menu-shake-permission"
                      >
                        {shakePermission === 'denied' ? '許可されませんでした(再試行)' : 'センサーを有効にする'}
                      </Button>
                    )}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        )}
        <Button variant="primary" block onClick={onClose} data-testid="hidden-menu-close">
          閉じる
        </Button>
      </div>
    </div>
  );
}
