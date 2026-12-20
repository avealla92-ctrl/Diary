import { useState } from 'react';
import { Check, FolderOpen, HardDrive, Smartphone, X } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { isFileSystemAccessSupported } from '../utils/fileStorage';

interface StorageChoiceModalProps {
  open: boolean;
  onChooseBrowserCache: () => void;
  onCreateFile: () => Promise<{ ok: boolean; error?: string }>;
  onOpenExistingFile: () => Promise<{ ok: boolean; error?: string }>;
  onDismiss: () => void;
}

export function StorageChoiceModal({
  open,
  onChooseBrowserCache,
  onCreateFile,
  onOpenExistingFile,
  onDismiss,
}: StorageChoiceModalProps) {
  const { isRu } = useLanguage();
  const [busy, setBusy] = useState<'create' | 'open' | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const fsSupported = isFileSystemAccessSupported();

  const handleCreate = async () => {
    setError(null);
    setBusy('create');
    try {
      const result = await onCreateFile();
      if (!result.ok && result.error) setError(result.error);
    } finally {
      setBusy(null);
    }
  };

  const handleOpen = async () => {
    setError(null);
    setBusy('open');
    try {
      const result = await onOpenExistingFile();
      if (!result.ok && result.error) setError(result.error);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-[4px] sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="storage-choice-title"
      onClick={onDismiss}
    >
      <div
        className="w-full sm:max-w-lg paper-float rounded-t-3xl sm:rounded-2xl p-6 space-y-5 animate-[karmaSlideIn_180ms_cubic-bezier(0.16,1,0.3,1)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <h2
              id="storage-choice-title"
              className="font-serif text-[26px] font-semibold tracking-[-0.015em] text-ink leading-tight"
            >
              {isRu ? 'Где хранить историю дневника?' : 'Where should your diary be saved?'}
            </h2>
            <p className="text-xs text-ink-secondary leading-relaxed">
              {isRu
                ? 'Ничего не отправляется на серверы — все записи остаются только у вас. Если не уверены, выберите кэш браузера: поменять решение можно в любой момент.'
                : 'Nothing leaves your device. If you are not sure yet, choose browser cache — you can switch to a file anytime.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onDismiss}
            aria-label={isRu ? 'Закрыть' : 'Close'}
            className="p-1.5 rounded-lg text-ink-muted hover:text-ink hover:bg-surface-subtle cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {error && (
          <div className="text-xs px-3 py-2.5 rounded-xl border bg-rose-soft border-rose-muted/25 text-rose-muted leading-relaxed">
            {error}
          </div>
        )}

        <div className="space-y-3">
          {/* Option 1: Direct file storage */}
          <div className="rounded-2xl border border-line bg-surface-subtle/50 p-4 space-y-3">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-xl bg-spruce-soft text-spruce shrink-0">
                <HardDrive className="w-4 h-4" strokeWidth={1.8} />
              </div>
              <div className="min-w-0 space-y-1">
                <h3 className="text-sm font-semibold text-ink">
                  {isRu ? 'В файл на устройстве' : 'Save directly to a file'}
                </h3>
                <p className="text-xs text-ink-secondary leading-relaxed">
                  {isRu
                    ? 'История автоматически записывается в ваш JSON-файл в выбранной папке. Записи не пропадут даже при очистке кэша браузера.'
                    : 'Auto-saves straight into a JSON file in a folder you choose. Safe even if browser cache is cleared.'}
                </p>
              </div>
            </div>

            {fsSupported ? (
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={handleCreate}
                  disabled={busy !== null}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-spruce text-on-spruce hover:bg-spruce-hover cursor-pointer disabled:opacity-60"
                >
                  <HardDrive className="w-3.5 h-3.5" />
                  <span>
                    {busy === 'create'
                      ? isRu
                        ? 'Открываем…'
                        : 'Opening…'
                      : isRu
                        ? 'Создать файл хранения'
                        : 'Create storage file'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={handleOpen}
                  disabled={busy !== null}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium border border-line bg-surface text-ink hover:bg-surface-hover cursor-pointer disabled:opacity-60"
                >
                  <FolderOpen className="w-3.5 h-3.5 text-ink-muted" />
                  <span>{isRu ? 'Открыть существующий' : 'Open existing file'}</span>
                </button>
              </div>
            ) : (
              <p className="text-[11.5px] text-ink-muted leading-relaxed">
                {isRu
                  ? 'Этот браузер не даёт сайтам писать напрямую в папку. Вы можете сохранять в кэш браузера и скачивать JSON-копию в разделе «Данные и копия».'
                  : 'This browser does not support direct folder writes. You can use browser cache and download JSON backups anytime in Data & backup.'}
              </p>
            )}
          </div>

          {/* Option 2: Browser cache (easy default) */}
          <button
            type="button"
            onClick={onChooseBrowserCache}
            disabled={busy !== null}
            className="w-full text-left rounded-2xl border border-line hover:border-spruce/45 bg-surface p-4 flex items-start justify-between gap-3 cursor-pointer transition-colors"
          >
            <div className="flex items-start gap-3 min-w-0">
              <div className="p-2 rounded-xl bg-surface-subtle text-ink shrink-0">
                <Smartphone className="w-4 h-4" strokeWidth={1.8} />
              </div>
              <div className="min-w-0 space-y-1">
                <h3 className="text-sm font-semibold text-ink">
                  {isRu ? 'В кэш браузера' : 'Save in browser cache'}
                </h3>
                <p className="text-xs text-ink-secondary leading-relaxed">
                  {isRu
                    ? 'Работает сразу без настройки файла. Удобно, если вы не уверены — позже всегда можно подключить файл.'
                    : 'Works immediately with zero setup. Great if you are unsure — you can connect a file anytime later.'}
                </p>
              </div>
            </div>
            <span className="mt-1 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-spruce-soft text-spruce text-[11px] font-medium whitespace-nowrap shrink-0">
              <Check className="w-3 h-3" strokeWidth={2.5} />
              {isRu ? 'Выбрать' : 'Choose'}
            </span>
          </button>
        </div>

        <p className="text-[11px] text-ink-muted text-center">
          {isRu
            ? 'Изменить способ хранения можно в любой момент в меню «Данные и копия».'
            : 'You can change this anytime in Data & backup.'}
        </p>
      </div>
    </div>
  );
}
