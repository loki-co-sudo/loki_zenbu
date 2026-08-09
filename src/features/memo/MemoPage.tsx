import { useEffect, useRef, useState } from 'react';
import { Button } from '@/shared/ui/Button';
import { EmptyState } from '@/shared/ui/EmptyState';
import { shareResult } from '@/shared/share/share';
import {
  allTags,
  filterByTags,
  parseTagsInput,
  searchMemos,
  sortByUpdated,
  titleOf,
  useMemos,
} from './memoStore';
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
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [draftTags, setDraftTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [shareStatus, setShareStatus] = useState<'shared' | 'copied' | 'failed' | undefined>(undefined);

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

  const openEditor = (id: string, body: string, tags: string[]) => {
    setEditingId(id);
    setDraft(body);
    setDraftTags(tags);
    setTagInput('');
    setShareStatus(undefined);
  };

  const handleShare = async () => {
    const result = await shareResult(draft);
    setShareStatus(result);
  };

  const handleNew = () => {
    const id = create();
    openEditor(id, '', []);
  };

  const scheduleSave = (id: string, body: string, tags: string[]) => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => update(id, body, tags), SAVE_DEBOUNCE_MS);
  };

  const handleDraftChange = (value: string) => {
    setDraft(value);
    if (editingId) scheduleSave(editingId, value, draftTags);
  };

  const commitTagInput = () => {
    const parsed = parseTagsInput(tagInput);
    if (parsed.length === 0) {
      setTagInput('');
      return;
    }
    const next = [...draftTags];
    for (const t of parsed) if (!next.includes(t)) next.push(t);
    setDraftTags(next);
    setTagInput('');
    if (editingId) scheduleSave(editingId, draft, next);
  };

  const handleTagInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      commitTagInput();
    } else if (e.key === 'Backspace' && tagInput === '' && draftTags.length > 0) {
      const next = draftTags.slice(0, -1);
      setDraftTags(next);
      if (editingId) scheduleSave(editingId, draft, next);
    }
  };

  const handleRemoveTag = (tag: string) => {
    const next = draftTags.filter((t) => t !== tag);
    setDraftTags(next);
    if (editingId) scheduleSave(editingId, draft, next);
  };

  const toggleTagFilter = (tag: string) => {
    setSelectedTags((prev) => (prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]));
  };

  const closeEditor = () => {
    if (!editingId) return;
    if (timerRef.current) clearTimeout(timerRef.current);
    const pending = parseTagsInput(tagInput).filter((t) => !draftTags.includes(t));
    const finalTags = pending.length > 0 ? [...draftTags, ...pending] : draftTags;
    if (draft.trim() === '') {
      remove(editingId);
    } else {
      update(editingId, draft, finalTags);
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
          <div className={styles.editorActions}>
            <button
              type="button"
              className={styles.shareButton}
              onClick={handleShare}
              disabled={draft.trim() === ''}
              aria-label="共有"
              data-testid="memo-share"
            >
              共有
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
        </div>
        {shareStatus ? (
          <p className={styles.shareNote} data-testid="memo-share-note">
            {shareStatus === 'copied' ? 'コピーしました' : null}
            {shareStatus === 'shared' ? '共有しました' : null}
            {shareStatus === 'failed' ? '共有できませんでした' : null}
          </p>
        ) : null}
        <div className={styles.tagBar} data-testid="memo-tag-bar">
          {draftTags.map((tag) => (
            <button
              key={tag}
              type="button"
              className={styles.tagChip}
              onClick={() => handleRemoveTag(tag)}
              aria-label={`タグ「${tag}」を削除`}
              data-testid="memo-tag-chip"
            >
              #{tag} ✕
            </button>
          ))}
          <input
            type="text"
            className={styles.tagInput}
            value={tagInput}
            onChange={(e) => setTagInput(e.target.value)}
            onKeyDown={handleTagInputKeyDown}
            onBlur={commitTagInput}
            placeholder="タグを追加(Enterで確定)"
            aria-label="タグを追加"
            data-testid="memo-tag-input"
          />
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

  const visible = sortByUpdated(filterByTags(searchMemos(items, search), selectedTags));
  const tags = allTags(items);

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

      {tags.length > 0 ? (
        <div className={styles.filterBar} data-testid="memo-tag-filter-bar">
          {tags.map((tag) => (
            <button
              key={tag}
              type="button"
              className={styles.filterChip}
              aria-pressed={selectedTags.includes(tag)}
              onClick={() => toggleTagFilter(tag)}
              data-testid="memo-tag-filter"
            >
              #{tag}
            </button>
          ))}
        </div>
      ) : null}

      {items.length === 0 ? (
        <div {...emptyStateLongPress} data-testid="memo-empty-state">
          {lokasennaLine ? (
            <EmptyState icon="📝" title={lokasennaLine} />
          ) : (
            <EmptyState icon="📝" title="メモはまだありません" hint="「+ 新規」から書き始められます。" />
          )}
        </div>
      ) : visible.length === 0 ? (
        <EmptyState icon="🔍" title="見つかりません" hint="検索語やタグの絞り込みを変えてみてください。" />
      ) : (
        <ul className={styles.list} data-testid="memo-list">
          {visible.map((m) => (
            <li key={m.id}>
              <button
                type="button"
                className={styles.card}
                onClick={() => openEditor(m.id, m.body, m.tags)}
                data-testid="memo-card"
              >
                <span className={styles.cardTitle}>{titleOf(m.body)}</span>
                {m.tags.length > 0 ? (
                  <span className={styles.cardTags} data-testid="memo-card-tags">
                    {m.tags.map((t) => `#${t}`).join(' ')}
                  </span>
                ) : null}
                <span className={styles.cardMeta}>{formatUpdatedAt(m.updatedAt)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
