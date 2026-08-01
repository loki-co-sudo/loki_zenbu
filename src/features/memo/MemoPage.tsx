import { useEffect, useRef, useState } from 'react';
import { Button } from '@/shared/ui/Button';
import { EmptyState } from '@/shared/ui/EmptyState';
import { searchMemos, sortByUpdated, titleOf, useMemos } from './memoStore';
import { HydrationPending } from '@/shared/ui/HydrationPending';
import { useHydrated } from '@/shared/storage/persist';
import { useSecrets } from '@/shared/secrets/secretsStore';
import { useLongPress } from '@/shared/secrets/useLongPress';
import { LOKASENNA_DURATION_MS, randomLokasennaLine } from '@/shared/secrets/lokasenna';
import styles from './MemoPage.module.css';

const SAVE_DEBOUNCE_MS = 500;

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

function formatUpdatedAt(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function MemoPage() {
  const { items, create, update, remove } = useMemos();
  const [search, setSearch] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [lokasennaLine, setLokasennaLine] = useState<string | null>(null);
  const lokasennaTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      if (lokasennaTimerRef.current) clearTimeout(lokasennaTimerRef.current);
    };
  }, []);

  const hydrated = useHydrated(useMemos);
  const lokasennaEnabled = useSecrets((s) => s.isSecretEnabled('lokasenna'));
  const discoverSecret = useSecrets((s) => s.discoverSecret);
  const emptyStateLongPress = useLongPress(() => {
    if (!lokasennaEnabled) return;
    if (lokasennaTimerRef.current) clearTimeout(lokasennaTimerRef.current);
    setLokasennaLine(randomLokasennaLine());
    discoverSecret('lokasenna');
    lokasennaTimerRef.current = setTimeout(() => setLokasennaLine(null), LOKASENNA_DURATION_MS);
  });

  if (!hydrated) return <HydrationPending />;

  const openEditor = (id: string, body: string) => {
    setEditingId(id);
    setDraft(body);
  };

  const handleNew = () => {
    const id = create();
    openEditor(id, '');
  };

  const scheduleSave = (id: string, body: string) => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => update(id, body), SAVE_DEBOUNCE_MS);
  };

  const handleDraftChange = (value: string) => {
    setDraft(value);
    if (editingId) scheduleSave(editingId, value);
  };

  const closeEditor = () => {
    if (!editingId) return;
    if (timerRef.current) clearTimeout(timerRef.current);
    if (draft.trim() === '') {
      remove(editingId);
    } else {
      update(editingId, draft);
    }
    setEditingId(null);
    setConfirmingDelete(false);
  };

  const handleDelete = () => {
    if (!editingId) return;
    if (timerRef.current) clearTimeout(timerRef.current);
    remove(editingId);
    setEditingId(null);
    setConfirmingDelete(false);
  };

  if (editingId !== null) {
    return (
      <div className={styles.editor}>
        <div className={styles.editorBar}>
          <button type="button" className={styles.backButton} onClick={closeEditor} data-testid="memo-back">
            ← 一覧
          </button>
          <button
            type="button"
            className={styles.deleteButton}
            onClick={() => setConfirmingDelete(true)}
            aria-label="削除"
            data-testid="memo-delete"
          >
            削除
          </button>
        </div>
        <textarea
          className={styles.textarea}
          value={draft}
          onChange={(e) => handleDraftChange(e.target.value)}
          placeholder="メモを入力..."
          autoFocus
          data-testid="memo-textarea"
        />

        {confirmingDelete ? (
          <div className={styles.backdrop} onClick={() => setConfirmingDelete(false)}>
            <div
              className={styles.confirmSheet}
              role="dialog"
              aria-modal="true"
              aria-label="メモを削除しますか"
              onClick={(e) => e.stopPropagation()}
            >
              <p className={styles.confirmText}>このメモを削除しますか？</p>
              <div className={styles.confirmActions}>
                <Button onClick={() => setConfirmingDelete(false)}>キャンセル</Button>
                <Button variant="danger" onClick={handleDelete} data-testid="memo-delete-confirm">
                  削除
                </Button>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    );
  }

  const visible = sortByUpdated(searchMemos(items, search));

  return (
    <div className={styles.page}>
      <div className={styles.toolbar}>
        <input
          type="search"
          inputMode="search"
          className={styles.searchInput}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="メモを検索"
          aria-label="メモを検索"
          data-testid="memo-search"
        />
        <Button variant="primary" onClick={handleNew} data-testid="memo-new">
          + 新規
        </Button>
      </div>

      {items.length === 0 ? (
        <div {...emptyStateLongPress} data-testid="memo-empty-state">
          {lokasennaLine ? (
            <EmptyState icon="📝" title={lokasennaLine} />
          ) : (
            <EmptyState icon="📝" title="メモはまだありません" hint="「+ 新規」から書き始められます。" />
          )}
        </div>
      ) : visible.length === 0 ? (
        <EmptyState icon="🔍" title="見つかりません" hint="検索語を変えてみてください。" />
      ) : (
        <ul className={styles.list} data-testid="memo-list">
          {visible.map((m) => (
            <li key={m.id}>
              <button
                type="button"
                className={styles.card}
                onClick={() => openEditor(m.id, m.body)}
                data-testid="memo-card"
              >
                <span className={styles.cardTitle}>{titleOf(m.body)}</span>
                <span className={styles.cardMeta}>{formatUpdatedAt(m.updatedAt)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
