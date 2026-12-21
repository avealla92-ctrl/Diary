import { useEffect, useMemo, useState } from 'react';
import { format, parseISO } from 'date-fns';
import { ArrowRightLeft, X } from 'lucide-react';
import { DayEntry } from '../types/diary';
import { useLanguage } from '../i18n/LanguageContext';

export type MoveDayStrategy = 'merge' | 'swap' | 'replace';

interface MoveDayModalProps {
  open: boolean;
  sourceDateKey: string;
  sourceEntry: DayEntry;
  existingEntries: Record<string, DayEntry>;
  onMoveDay: (fromDateKey: string, toDateKey: string, strategy: MoveDayStrategy) => void;
  onClose: () => void;
}

export function hasDayContent(entry: DayEntry | undefined): boolean {
  if (!entry) return false;
  return (
    entry.mood !== null ||
    entry.tasks.length > 0 ||
    entry.communications.length > 0 ||
    entry.gratitudes.some((g) => g.trim().length > 0) ||
    Object.values(entry.habitLogs ?? {}).some(
      (log) => log.status !== 'unmarked' || log.note.trim().length > 0
    ) ||
    Object.keys(entry.hourlyFeelings ?? {}).length > 0 ||
    Object.keys(entry.hourlyThoughts ?? {}).length > 0 ||
    entry.journalNote.trim().length > 0
  );
}

export function MoveDayModal({
  open,
  sourceDateKey,
  sourceEntry,
  existingEntries,
  onMoveDay,
  onClose,
}: MoveDayModalProps) {
  const { dateLocale, isRu } = useLanguage();
  const [targetDateKey, setTargetDateKey] = useState(sourceDateKey);
  const [strategy, setStrategy] = useState<MoveDayStrategy>('merge');

  useEffect(() => {
    if (!open) return;
    setTargetDateKey(sourceDateKey);
    setStrategy('merge');
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, sourceDateKey, onClose]);

  const targetEntry = existingEntries[targetDateKey];
  const sameDate = targetDateKey === sourceDateKey;
  const targetHasData = !sameDate && hasDayContent(targetEntry);
  const sourceHasData = hasDayContent(sourceEntry);

  const summaryParts = useMemo(() => {
    const parts: string[] = [];
    if (sourceEntry.mood !== null) {
      parts.push(isRu ? `настроение (${sourceEntry.mood}/5)` : `mood (${sourceEntry.mood}/5)`);
    }
    if (sourceEntry.tasks.length > 0) {
      parts.push(
        isRu ? `задач: ${sourceEntry.tasks.length}` : `${sourceEntry.tasks.length} tasks`
      );
    }
    if (sourceEntry.communications.length > 0) {
      parts.push(
        isRu
          ? `диалогов: ${sourceEntry.communications.length}`
          : `${sourceEntry.communications.length} chats`
      );
    }
    const gratCount = sourceEntry.gratitudes.filter((g) => g.trim().length > 0).length;
    if (gratCount > 0) {
      parts.push(isRu ? `благодарн.: ${gratCount}` : `${gratCount} gratitudes`);
    }
    const feelingsCount = Object.keys(sourceEntry.hourlyFeelings ?? {}).length;
    if (feelingsCount > 0) {
      parts.push(isRu ? `часов чувств: ${feelingsCount}` : `${feelingsCount} feeling hrs`);
    }
    const thoughtsCount = Object.keys(sourceEntry.hourlyThoughts ?? {}).length;
    if (thoughtsCount > 0) {
      parts.push(isRu ? `часов мыслей: ${thoughtsCount}` : `${thoughtsCount} thought hrs`);
    }
    const habitCount = Object.values(sourceEntry.habitLogs ?? {}).filter(
      (l) => l.status !== 'unmarked' || l.note.trim().length > 0
    ).length;
    if (habitCount > 0) {
      parts.push(isRu ? `привычек: ${habitCount}` : `${habitCount} habits`);
    }
    if (sourceEntry.journalNote.trim().length > 0) {
      parts.push(isRu ? 'заметка дня' : 'daily note');
    }
    return parts;
  }, [sourceEntry, isRu]);

  if (!open) return null;

  const formatDate = (key: string) => {
    try {
      return format(parseISO(key), isRu ? 'd MMMM yyyy' : 'MMMM d, yyyy', { locale: dateLocale });
    } catch {
      return key;
    }
  };

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetDateKey || sameDate || !sourceHasData) return;
    onMoveDay(sourceDateKey, targetDateKey, targetHasData ? strategy : 'replace');
    onClose();
  };

  const options: Array<{ id: MoveDayStrategy; titleRu: string; titleEn: string; descRu: string; descEn: string }> = [
    {
      id: 'merge',
      titleRu: 'Объединить записи',
      titleEn: 'Merge entries',
      descRu: 'Сохранить всё с обеих дат: добавить задачи, диалоги, чувства и заметки вместе.',
      descEn: 'Keep everything from both days and combine tasks, chats, feelings, and notes.',
    },
    {
      id: 'swap',
      titleRu: 'Поменять местами',
      titleEn: 'Swap days',
      descRu: 'Поменять содержимое выбранных дат друг с другом, ничего не удаляя.',
      descEn: 'Swap contents of the two dates without losing anything.',
    },
    {
      id: 'replace',
      titleRu: 'Заменить целевой день',
      titleEn: 'Replace target date',
      descRu: 'Перезаписать записи целевой даты данными текущего дня.',
      descEn: 'Overwrite the target date with the current day’s data.',
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-[4px] sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="move-day-title"
      onClick={onClose}
    >
      <form
        onSubmit={handleConfirm}
        className="w-full sm:max-w-md paper-float rounded-t-3xl sm:rounded-2xl p-6 space-y-5 animate-[karmaSlideIn_180ms_cubic-bezier(0.16,1,0.3,1)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <h2
              id="move-day-title"
              className="font-serif text-[25px] font-semibold tracking-[-0.015em] text-ink leading-tight"
            >
              {isRu ? 'Перенести на другую дату' : 'Move entry to another date'}
            </h2>
            <p className="text-xs text-ink-muted font-mono tabular-nums">
              {isRu ? `Из: ${formatDate(sourceDateKey)}` : `From: ${formatDate(sourceDateKey)}`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isRu ? 'Закрыть' : 'Close'}
            className="p-1.5 rounded-lg text-ink-muted hover:text-ink hover:bg-surface-subtle cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {!sourceHasData ? (
          <p className="text-sm text-ink-muted py-2">
            {isRu
              ? 'За этот день пока нет записей для переноса.'
              : 'This day has no entries to move yet.'}
          </p>
        ) : (
          <>
            <div className="rounded-xl border border-line bg-surface-subtle/60 px-3.5 py-3 space-y-1">
              <p className="text-[11px] font-medium text-ink-muted">
                {isRu ? 'Что будет перенесено' : 'What will move'}
              </p>
              <p className="text-xs text-ink leading-relaxed">{summaryParts.join(' · ')}</p>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="move-target-date" className="text-xs font-medium text-ink-secondary block">
                {isRu ? 'Новая дата' : 'Target date'}
              </label>
              <input
                id="move-target-date"
                type="date"
                required
                value={targetDateKey}
                onChange={(e) => e.target.value && setTargetDateKey(e.target.value)}
                className="w-full text-sm font-mono tabular-nums text-ink bg-canvas border border-line rounded-xl px-3.5 py-2.5 focus:bg-surface focus:border-spruce outline-none cursor-pointer"
              />
            </div>

            {targetHasData && (
              <div className="space-y-2">
                <p className="text-xs font-medium text-rose-muted">
                  {isRu
                    ? `На дату ${formatDate(targetDateKey)} уже есть записи. Что сделать?`
                    : `${formatDate(targetDateKey)} already has entries. Choose how to proceed:`}
                </p>
                <div className="space-y-1.5">
                  {options.map((opt) => {
                    const active = strategy === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setStrategy(opt.id)}
                        className={`w-full text-left rounded-xl border px-3.5 py-2.5 space-y-0.5 cursor-pointer transition-colors ${
                          active
                            ? 'bg-spruce-soft/75 border-spruce/40 text-ink'
                            : 'bg-surface border-line hover:border-line-strong text-ink-secondary'
                        }`}
                      >
                        <p className="text-xs font-semibold text-ink">
                          {isRu ? opt.titleRu : opt.titleEn}
                        </p>
                        <p className="text-[11px] text-ink-muted leading-snug">
                          {isRu ? opt.descRu : opt.descEn}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        )}

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-xl text-xs font-medium text-ink-secondary hover:text-ink hover:bg-surface-subtle cursor-pointer"
          >
            {isRu ? 'Отмена' : 'Cancel'}
          </button>
          <button
            type="submit"
            disabled={!sourceHasData || sameDate || !targetDateKey}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-spruce text-on-spruce hover:bg-spruce-hover cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <ArrowRightLeft className="w-3.5 h-3.5" />
            <span>
              {targetHasData && strategy === 'swap'
                ? isRu
                  ? 'Поменять местами'
                  : 'Swap days'
                : isRu
                  ? 'Перенести'
                  : 'Move entry'}
            </span>
          </button>
        </div>
      </form>
    </div>
  );
}
