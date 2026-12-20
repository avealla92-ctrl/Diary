import { useRef, useState } from 'react';
import {
  Check,
  Download,
  FolderOpen,
  HardDrive,
  RefreshCw,
  Smartphone,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { DiaryState } from '../types/diary';
import { exportDiaryJson, parseImportedDiary } from '../utils/storage';
import { isFileSystemAccessSupported, StorageMode } from '../utils/fileStorage';
import { useLanguage } from '../i18n/LanguageContext';

interface StorageActionResult {
  ok: boolean;
  error?: string;
}

interface DataBackupModalProps {
  open: boolean;
  onClose: () => void;
  state: DiaryState;
  storageMode: StorageMode;
  connectedFileName: string | null;
  filePermissionNeeded: boolean;
  fileLastSavedAt: string | null;
  fileSyncError: string | null;
  onSwitchToBrowserCache: () => void;
  onCreateStorageFile: () => Promise<StorageActionResult>;
  onOpenStorageFile: () => Promise<StorageActionResult>;
  onReconnectFile: () => Promise<StorageActionResult>;
  onSaveFileNow: () => Promise<StorageActionResult>;
  onDisconnectFile: () => Promise<void>;
  onReplaceState: (next: DiaryState) => void;
  onClearAll: () => void;
}

export function DataBackupModal({
  open,
  onClose,
  state,
  storageMode,
  connectedFileName,
  filePermissionNeeded,
  fileLastSavedAt,
  fileSyncError,
  onSwitchToBrowserCache,
  onCreateStorageFile,
  onOpenStorageFile,
  onReconnectFile,
  onSaveFileNow,
  onDisconnectFile,
  onReplaceState,
  onClearAll,
}: DataBackupModalProps) {
  const { isRu } = useLanguage();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);

  if (!open) return null;

  const fsSupported = isFileSystemAccessSupported();
  const entryCount = Object.keys(state.entries).length;
  const totalComms = Object.values(state.entries).reduce(
    (sum, entry) => sum + entry.communications.length,
    0
  );

  const runAction = async (
    key: string,
    fn: () => Promise<StorageActionResult>,
    successText?: string
  ) => {
    setMessage(null);
    setBusyAction(key);
    try {
      const res = await fn();
      if (res.ok && successText) {
        setMessage({ kind: 'success', text: successText });
      } else if (!res.ok && res.error) {
        setMessage({ kind: 'error', text: res.error });
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseImportedDiary(text);
      if (!parsed) {
        setMessage({
          kind: 'error',
          text: isRu
            ? 'Этот файл не похож на резервную копию Daybook.'
            : 'That file does not look like a valid Daybook backup.',
        });
        return;
      }
      onReplaceState(parsed);
      setMessage({
        kind: 'success',
        text: isRu
          ? `Импортировано дней: ${Object.keys(parsed.entries).length}.`
          : `Imported ${Object.keys(parsed.entries).length} daily entries.`,
      });
    } catch {
      setMessage({
        kind: 'error',
        text: isRu ? 'Не удалось прочитать выбранный файл.' : 'Could not read the selected file.',
      });
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/35 backdrop-blur-[4px] sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="backup-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg max-h-[90vh] overflow-y-auto paper-float rounded-t-3xl sm:rounded-2xl p-6 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="backup-title"
              className="font-serif text-[26px] font-semibold tracking-[-0.015em] text-ink leading-tight"
            >
              {isRu ? 'Хранилище и копия' : 'Storage & backup'}
            </h2>
            <p className="text-xs text-ink-muted mt-1 font-mono tabular-nums">
              {isRu
                ? `${entryCount} дн. · ${totalComms} диалогов`
                : `${entryCount} days stored · ${totalComms} conversations logged`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-ink-muted hover:text-ink hover:bg-surface-subtle cursor-pointer"
            aria-label={isRu ? 'Закрыть' : 'Close'}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Storage mode chooser */}
        <div className="space-y-2.5">
          <p className="text-xs font-medium text-ink-secondary">
            {isRu ? 'Куда сохранять историю дневника' : 'Where to save diary history'}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                onSwitchToBrowserCache();
                setMessage({
                  kind: 'success',
                  text: isRu
                    ? 'Включено сохранение в кэш браузера.'
                    : 'Switched to browser cache storage.',
                });
              }}
              className={`text-left rounded-xl border p-3.5 space-y-1 cursor-pointer transition-colors ${
                storageMode === 'browser'
                  ? 'bg-spruce-soft/75 border-spruce/40 text-ink'
                  : 'bg-surface-subtle/40 border-line hover:border-line-strong text-ink-secondary'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink">
                  <Smartphone className="w-3.5 h-3.5 text-spruce" />
                  {isRu ? 'Кэш браузера' : 'Browser cache'}
                </span>
                {storageMode === 'browser' && (
                  <Check className="w-3.5 h-3.5 text-spruce" strokeWidth={2.5} />
                )}
              </div>
              <p className="text-[11px] text-ink-muted leading-snug">
                {isRu
                  ? 'Автоматически на этом устройстве, без настройки.'
                  : 'Automatic on this device, zero setup.'}
              </p>
            </button>

            <button
              type="button"
              onClick={() => {
                if (storageMode === 'file' && connectedFileName) return;
                if (fsSupported) {
                  void runAction(
                    'create',
                    onCreateStorageFile,
                    isRu ? 'Файл подключён — автосохранение активно.' : 'File connected — auto-save is active.'
                  );
                } else {
                  setMessage({
                    kind: 'error',
                    text: isRu
                      ? 'Этот браузер не поддерживает прямую запись в папку. Используйте «Экспорт копии (JSON)» ниже.'
                      : 'This browser does not support direct folder writes. Use Export backup (JSON) below.',
                  });
                }
              }}
              className={`text-left rounded-xl border p-3.5 space-y-1 cursor-pointer transition-colors ${
                storageMode === 'file'
                  ? 'bg-spruce-soft/75 border-spruce/40 text-ink'
                  : 'bg-surface-subtle/40 border-line hover:border-line-strong text-ink-secondary'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink">
                  <HardDrive className="w-3.5 h-3.5 text-spruce" />
                  {isRu ? 'В файл' : 'Direct file'}
                </span>
                {storageMode === 'file' && (
                  <Check className="w-3.5 h-3.5 text-spruce" strokeWidth={2.5} />
                )}
              </div>
              <p className="text-[11px] text-ink-muted leading-snug">
                {isRu
                  ? 'Прямо в ваш JSON-файл в выбранной папке.'
                  : 'Straight into a JSON file in your folder.'}
              </p>
            </button>
          </div>

          {/* Connected file panel */}
          {storageMode === 'file' && connectedFileName ? (
            <div className="rounded-xl border border-line bg-surface-subtle/60 px-3.5 py-3 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 space-y-0.5">
                  <p className="text-xs font-semibold text-ink truncate font-mono">
                    {connectedFileName}
                  </p>
                  <p className="text-[11px] text-ink-muted">
                    {filePermissionNeeded
                      ? isRu
                        ? 'Подтвердите доступ, чтобы продолжить автосохранение в этот файл.'
                        : 'Confirm access to resume auto-saving to this file.'
                      : fileLastSavedAt
                        ? isRu
                          ? `Сохранено в файл: ${fileLastSavedAt} (и зеркалится в кэш)`
                          : `Saved to file at ${fileLastSavedAt} (mirrored in cache)`
                        : isRu
                          ? 'Подключён — изменения автоматически пишутся в файл.'
                          : 'Connected — changes auto-save to this file.'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {filePermissionNeeded ? (
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() =>
                      void runAction(
                        'reconnect',
                        onReconnectFile,
                        isRu ? 'Доступ подтверждён, файл синхронизирован.' : 'Access granted and file synced.'
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-spruce text-on-spruce hover:bg-spruce-hover cursor-pointer disabled:opacity-60"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>{isRu ? 'Подтвердить доступ' : 'Reconnect file'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() =>
                      void runAction(
                        'save',
                        onSaveFileNow,
                        isRu ? 'История записана в файл.' : 'Saved to file.'
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-surface border border-line text-ink hover:bg-surface-hover cursor-pointer disabled:opacity-60"
                  >
                    <HardDrive className="w-3.5 h-3.5 text-spruce" />
                    <span>{isRu ? 'Сохранить сейчас' : 'Save now'}</span>
                  </button>
                )}

                {fsSupported && (
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() =>
                      void runAction(
                        'open',
                        onOpenStorageFile,
                        isRu ? 'Открыт и подключён выбранный файл.' : 'Opened and linked selected file.'
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-ink-secondary hover:text-ink hover:bg-surface cursor-pointer disabled:opacity-60"
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                    <span>{isRu ? 'Сменить файл' : 'Change file'}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    void onDisconnectFile();
                    setMessage({
                      kind: 'success',
                      text: isRu
                        ? 'Файл отключён. Записи сохраняются в кэш браузера.'
                        : 'File disconnected. Saving to browser cache.',
                    });
                  }}
                  className="text-xs text-ink-muted hover:text-rose-muted cursor-pointer ml-auto"
                >
                  {isRu ? 'Отключить' : 'Disconnect'}
                </button>
              </div>
            </div>
          ) : fsSupported ? (
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() =>
                  void runAction(
                    'create',
                    onCreateStorageFile,
                    isRu ? 'Файл создан — автосохранение активно.' : 'File created — auto-save active.'
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-surface-subtle border border-line text-ink hover:bg-surface-hover cursor-pointer disabled:opacity-60"
              >
                <HardDrive className="w-3.5 h-3.5 text-spruce" />
                <span>{isRu ? 'Создать файл хранения' : 'Create storage file'}</span>
              </button>
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() =>
                  void runAction(
                    'open',
                    onOpenStorageFile,
                    isRu ? 'Файл открыт и подключён.' : 'File opened and linked.'
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-ink-secondary hover:text-ink hover:bg-surface-subtle cursor-pointer disabled:opacity-60"
              >
                <FolderOpen className="w-3.5 h-3.5" />
                <span>{isRu ? 'Открыть существующий файл' : 'Open existing file'}</span>
              </button>
            </div>
          ) : null}
        </div>

        {(message || fileSyncError) && (
          <div
            className={`text-xs px-3 py-2.5 rounded-lg border leading-relaxed ${
              message?.kind === 'success' && !fileSyncError
                ? 'bg-spruce-soft border-spruce/20 text-spruce'
                : 'bg-rose-soft border-rose-muted/20 text-rose-muted'
            }`}
          >
            {fileSyncError ?? message?.text}
          </div>
        )}

        <div className="divide-y divide-line border-t border-b border-line">
          <button
            type="button"
            onClick={() => {
              exportDiaryJson(state);
              setMessage({
                kind: 'success',
                text: isRu ? 'Резервная копия скачана в JSON.' : 'Backup downloaded as JSON.',
              });
            }}
            className="w-full flex items-center justify-between py-3.5 text-left hover:text-spruce cursor-pointer"
          >
            <span className="flex items-center gap-3 text-sm font-medium text-ink">
              <Download className="w-4 h-4 text-ink-muted" />
              {isRu ? 'Экспорт копии (JSON)' : 'Export backup (JSON)'}
            </span>
            <span className="text-xs text-ink-muted">{isRu ? 'Скачать' : 'Download'}</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-full flex items-center justify-between py-3.5 text-left hover:text-spruce cursor-pointer"
          >
            <span className="flex items-center gap-3 text-sm font-medium text-ink">
              <Upload className="w-4 h-4 text-ink-muted" />
              {isRu ? 'Импорт копии (JSON)' : 'Import backup (JSON)'}
            </span>
            <span className="text-xs text-ink-muted">{isRu ? 'Выбрать файл' : 'Choose file'}</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleFileChange}
            className="hidden"
          />

          <div className="py-3.5">
            {confirmClear ? (
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs text-rose-muted">
                  {isRu ? 'Удалить все записи на устройстве?' : 'Erase every entry on this device?'}
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="px-2.5 py-1 text-xs font-medium text-ink-secondary hover:text-ink cursor-pointer"
                  >
                    {isRu ? 'Отмена' : 'Cancel'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClearAll();
                      setConfirmClear(false);
                      setMessage({
                        kind: 'success',
                        text: isRu ? 'Все записи на устройстве очищены.' : 'All entries cleared.',
                      });
                    }}
                    className="px-3 py-1.5 rounded-xl text-xs font-medium bg-rose-muted text-on-rose hover:opacity-90 cursor-pointer"
                  >
                    {isRu ? 'Очистить всё' : 'Erase all'}
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="w-full flex items-center justify-between text-left cursor-pointer"
              >
                <span className="flex items-center gap-3 text-sm font-medium text-rose-muted">
                  <Trash2 className="w-4 h-4" />
                  {isRu ? 'Очистить все данные' : 'Clear all diary data'}
                </span>
                <span className="text-xs text-ink-muted">{isRu ? 'С нуля' : 'Fresh start'}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
