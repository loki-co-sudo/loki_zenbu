import { useEffect } from 'react';
import { ToolScreen } from '@/app/layout/ToolScreen';
import { HydrationPending } from '@/shared/ui/HydrationPending';
import { useHydrated } from '@/shared/storage/persist';
import { SECRETS, buildSecretEntries, difficultyStars, isCollectionComplete } from '@/shared/secrets/secrets';
import { useSecrets } from '@/shared/secrets/secretsStore';
import { useTransformMode } from '@/shared/secrets/transformMode';
import styles from './SecretsPage.module.css';

/** T-717「図鑑コンプリート」: 全発見時、締めの演出として「変身」を長めに借りる。 */
const COLLECTION_COMPLETE_TRANSFORM_MS = 8000;
const COLLECTION_COMPLETE_MESSAGE =
  '全ての正体を見抜いたか。ロキも、もう隠れる場所が無いようだ。';
const COLLECTION_COMPLETE_ID = 'collection-complete';

/**
 * 「見つけた隠し要素」専用画面(T-701系)。以前は設定画面に埋め込みだったが、
 * 「設定画面からボタンを押したら専用画面に飛ぶように」というユーザー要望
 * (2026-08-04)を受けて分離した。図鑑コンプリートの演出トリガー(useEffect)も
 * 表示している画面と揃える形でここに移した。
 */
export default function SecretsPage() {
  const discoveredIds = useSecrets((s) => s.discoveredIds);
  const secretsHydrated = useHydrated(useSecrets);
  const secretEntries = buildSecretEntries(SECRETS, discoveredIds);
  const discoveredCount = secretEntries.filter((e) => e.discovered).length;

  const discoverSecret = useSecrets((s) => s.discoverSecret);
  const collectionCompleteEnabled = useSecrets((s) => s.isSecretEnabled(COLLECTION_COMPLETE_ID));
  const collectionComplete = isCollectionComplete(SECRETS, discoveredIds, COLLECTION_COMPLETE_ID);
  const activateTransform = useTransformMode((s) => s.activate);

  useEffect(() => {
    // discoveredIds に既に含まれていれば「お祝い済み」なので、再訪問のたびに
    // 演出を出し直さない(一度だけの立ち上がりで発動させる)。
    if (!collectionComplete || !collectionCompleteEnabled) return;
    if (discoveredIds.includes(COLLECTION_COMPLETE_ID)) return;
    discoverSecret(COLLECTION_COMPLETE_ID);
    activateTransform(COLLECTION_COMPLETE_TRANSFORM_MS);
  }, [collectionComplete, collectionCompleteEnabled, discoveredIds, discoverSecret, activateTransform]);

  return (
    <ToolScreen title="見つけた隠し要素">
      <div className={styles.page}>
        {secretsHydrated ? (
          SECRETS.length === 0 ? (
            <p className={styles.note} data-testid="secrets-empty">
              まだありません。
            </p>
          ) : (
            <>
              <p className={styles.note} data-testid="secrets-progress">
                {discoveredCount} / {SECRETS.length} 発見
              </p>
              {collectionComplete && collectionCompleteEnabled ? (
                <p className={styles.collectionComplete} data-testid="secrets-complete-banner">
                  {COLLECTION_COMPLETE_MESSAGE}
                </p>
              ) : null}
              <ul className={styles.secretList} data-testid="secret-list">
                {secretEntries.map((entry) => (
                  <li key={entry.id} className={styles.secretRow} data-testid="secret-row" data-discovered={entry.discovered}>
                    <div className={styles.secretRowHead}>
                      {entry.discovered ? (
                        <span className={styles.secretName}>{entry.name}</span>
                      ) : (
                        <span className={styles.secretUnknown}>???</span>
                      )}
                      <span
                        className={styles.secretDifficulty}
                        data-testid="secret-difficulty"
                        aria-label={`発見難易度 ${entry.difficulty} / 5`}
                      >
                        {difficultyStars(entry.difficulty)}
                      </span>
                    </div>
                    {entry.discovered ? <span className={styles.secretDesc}>{entry.description}</span> : null}
                  </li>
                ))}
              </ul>
            </>
          )
        ) : (
          <HydrationPending />
        )}
      </div>
    </ToolScreen>
  );
}
