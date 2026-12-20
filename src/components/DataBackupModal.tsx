import { useRef, useState } from 'react';
import { User } from 'firebase/auth';
import { Cloud, CloudOff, Download, RefreshCw, RotateCcw, Trash2, Upload, X } from 'lucide-react';
import { DiaryState } from '../types/diary';
import { exportDiaryJson, parseImportedDiary } from '../utils/storage';

interface DataBackupModalProps {
  open: boolean;
  onClose: () => void;
  state: DiaryState;
  user?: User | null;
  syncState?: 'local' | 'loading' | 'saving' | 'synced' | 'error';
  onForceSync?: () => Promise<void>;
  onReplaceState: (next: DiaryState) => void;
  onRestoreSample: () => void;
  onClearAll: () => void;
}

const SYNC_LABELS: Record<'local' | 'loading' | 'saving' | 'synced' | 'error', string> = {
  local: 'Saved locally',
  loading: 'Syncing...',
  saving: 'Saving to cloud...',
  synced: 'Cloud synced (live)',
  error: 'Sync issue',
};

export function DataBackupModal({
  open,
  onClose,
  state,
  user = null,
  syncState = 'local',
  onForceSync,
  onReplaceState,
  onRestoreSample,
  onClearAll,
}: DataBackupModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const [confirmAction, setConfirmAction] = useState<'clear' | 'sample' | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  if (!open) return null;

  const entryCount = Object.keys(state.entries).length;
  const totalComms = Object.values(state.entries).reduce(
    (sum, entry) => sum + entry.communications.length,
    0
  );

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseImportedDiary(text);
      if (!parsed) {
        setMessage({ kind: 'error', text: 'That file does not look like a valid Daybook backup.' });
        return;
      }
      onReplaceState(parsed);
      setMessage({
        kind: 'success',
        text: `Imported ${Object.keys(parsed.entries).length} daily entries.`,
      });
    } catch {
      setMessage({ kind: 'error', text: 'Could not read the selected file.' });
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/30 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="backup-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-surface border border-line rounded-xl p-6 space-y-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="backup-title" className="font-serif text-xl font-medium text-ink">
              Data &amp; backup
            </h2>
            <p className="text-xs text-ink-muted mt-1 font-mono tabular-nums">
              {entryCount} days stored · {totalComms} conversations logged
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-ink-muted hover:text-ink hover:bg-surface-subtle cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="rounded-lg border border-line bg-surface-subtle px-3.5 py-3 flex items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            {user ? (
              <Cloud className="w-4 h-4 text-spruce shrink-0 mt-0.5" />
            ) : (
              <CloudOff className="w-4 h-4 text-ink-muted shrink-0 mt-0.5" />
            )}
            <div className="min-w-0">
              <p className="text-xs font-medium text-ink truncate">
                {user
                  ? user.email || user.displayName || 'Signed in with Google'
                  : 'Not signed in — browser local storage only'}
              </p>
              <p
                className={`text-[11px] mt-0.5 font-mono ${
                  syncState === 'error' ? 'text-rose-muted' : 'text-ink-muted'
                }`}
              >
                {SYNC_LABELS[syncState]}
              </p>
            </div>
          </div>
          {user && onForceSync && (
            <button
              type="button"
              disabled={refreshing || syncState === 'loading'}
              onClick={async () => {
                setRefreshing(true);
                setMessage(null);
                try {
                  await onForceSync();
                  setMessage({ kind: 'success', text: 'Synced latest entries from cloud.' });
                } catch {
                  setMessage({ kind: 'error', text: 'Could not refresh from cloud right now.' });
                } finally {
                  setRefreshing(false);
                }
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-line bg-surface text-xs font-medium text-ink hover:border-spruce/40 hover:text-spruce disabled:opacity-60 shrink-0 cursor-pointer whitespace-nowrap"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${refreshing || syncState === 'loading' ? 'animate-spin' : ''}`}
              />
              Sync now
            </button>
          )}
        </div>

        <p className="text-xs text-ink-secondary leading-relaxed">
          Browser local storage is separate per URL. Sign in with the same Google account to sync
          live across tabs, devices, and saved shortcuts.
        </p>

        {message && (
          <div
            className={`text-xs px-3 py-2.5 rounded-lg border ${
              message.kind === 'success'
                ? 'bg-spruce-soft border-spruce/20 text-spruce'
                : 'bg-rose-soft border-rose-muted/20 text-rose-muted'
            }`}
          >
            {message.text}
          </div>
        )}

        <div className="divide-y divide-line border-t border-b border-line">
          <button
            type="button"
            onClick={() => {
              exportDiaryJson(state);
              setMessage({ kind: 'success', text: 'Backup downloaded as JSON.' });
            }}
            className="w-full flex items-center justify-between py-3.5 text-left hover:text-spruce cursor-pointer"
          >
            <span className="flex items-center gap-3 text-sm font-medium text-ink">
              <Download className="w-4 h-4 text-ink-muted" />
              Export backup (JSON)
            </span>
            <span className="text-xs text-ink-muted">Download</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-full flex items-center justify-between py-3.5 text-left hover:text-spruce cursor-pointer"
          >
            <span className="flex items-center gap-3 text-sm font-medium text-ink">
              <Upload className="w-4 h-4 text-ink-muted" />
              Import backup (JSON)
            </span>
            <span className="text-xs text-ink-muted">Choose file</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleFileChange}
            className="hidden"
          />

          <div className="py-3.5">
            {confirmAction === 'sample' ? (
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs text-ink-secondary">Replace entries with sample week?</span>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setConfirmAction(null)}
                    className="px-2.5 py-1 text-xs font-medium text-ink-secondary hover:text-ink cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onRestoreSample();
                      setConfirmAction(null);
                      setMessage({ kind: 'success', text: 'Sample diary entries restored.' });
                    }}
                    className="px-3 py-1.5 rounded-lg text-xs font-medium bg-spruce text-white hover:bg-spruce-hover cursor-pointer"
                  >
                    Restore
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmAction('sample')}
                className="w-full flex items-center justify-between text-left cursor-pointer"
              >
                <span className="flex items-center gap-3 text-sm font-medium text-ink">
                  <RotateCcw className="w-4 h-4 text-ink-muted" />
                  Load sample entries
                </span>
                <span className="text-xs text-ink-muted">Reset demo</span>
              </button>
            )}
          </div>

          <div className="py-3.5">
            {confirmAction === 'clear' ? (
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs text-rose-muted">Erase every diary entry?</span>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setConfirmAction(null)}
                    className="px-2.5 py-1 text-xs font-medium text-ink-secondary hover:text-ink cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClearAll();
                      setConfirmAction(null);
                      setMessage({ kind: 'success', text: 'All local entries cleared.' });
                    }}
                    className="px-3 py-1.5 rounded-lg text-xs font-medium bg-rose-muted text-white hover:opacity-90 cursor-pointer"
                  >
                    Erase all
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmAction('clear')}
                className="w-full flex items-center justify-between text-left cursor-pointer"
              >
                <span className="flex items-center gap-3 text-sm font-medium text-rose-muted">
                  <Trash2 className="w-4 h-4" />
                  Clear all diary data
                </span>
                <span className="text-xs text-ink-muted">Fresh start</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
