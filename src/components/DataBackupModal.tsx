import { useRef, useState } from 'react';
import { Download, Smartphone, Trash2, Upload, X } from 'lucide-react';
import { DiaryState } from '../types/diary';
import { exportDiaryJson, parseImportedDiary } from '../utils/storage';
import { useLanguage } from '../i18n/LanguageContext';

interface DataBackupModalProps {
  open: boolean;
  onClose: () => void;
  state: DiaryState;
  onReplaceState: (next: DiaryState) => void;
  onClearAll: () => void;
}

export function DataBackupModal({
  open,
  onClose,
  state,
  onReplaceState,
  onClearAll,
}: DataBackupModalProps) {
  const { isRu } = useLanguage();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 backdrop-blur-[4px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="backup-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md paper-float rounded-2xl p-6 space-y-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="backup-title" className="font-serif text-[26px] font-semibold tracking-[-0.015em] text-ink leading-tight">
              {isRu ? 'Данные и резервная копия' : 'Data & backup'}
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

        <div className="rounded-lg border border-line bg-surface-subtle px-3.5 py-3 flex items-start gap-2.5">
          <Smartphone className="w-4 h-4 text-spruce shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="text-xs font-medium text-ink">
              {isRu
                ? 'Все записи хранятся только на этом устройстве'
                : 'All entries stay strictly on this device'}
            </p>
            <p className="text-xs text-ink-secondary leading-relaxed">
              {isRu
                ? 'Ничего не отправляется на серверы и аккаунт не нужен. Чтобы не потерять дневник при очистке браузера или перенести его на другой телефон, сохраняйте JSON-копию ниже.'
                : 'Nothing is sent to any server and no account is required. Export a JSON backup anytime to keep a safe copy or move your diary to another device.'}
            </p>
          </div>
        </div>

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
