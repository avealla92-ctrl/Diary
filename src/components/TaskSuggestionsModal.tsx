import { useEffect, useMemo, useState } from 'react';
import { Check, Plus, Search, X } from 'lucide-react';
import { DailyTask, TaskPriority, TimeOfDay } from '../types/diary';
import {
  ALL_TASK_SUGGESTIONS,
  TASK_SUGGESTION_GROUPS,
  TaskSuggestionCategory,
  TaskSuggestionItem,
} from '../data/taskSuggestions';
import { localizePriority, localizeTimeSlot, useLanguage } from '../i18n/LanguageContext';
import { playClickSound, playUncheckSound } from '../utils/feedback';

interface TaskSuggestionsModalProps {
  open: boolean;
  existingTasks: DailyTask[];
  defaultTimeSlot: TimeOfDay;
  defaultPriority: TaskPriority;
  onAddTask: (text: string, timeOfDay: TimeOfDay, priority: TaskPriority) => void;
  onRemoveTaskById: (taskId: string) => void;
  onClose: () => void;
}

export function TaskSuggestionsModal({
  open,
  existingTasks,
  defaultTimeSlot,
  defaultPriority,
  onAddTask,
  onRemoveTaskById,
  onClose,
}: TaskSuggestionsModalProps) {
  const { lang, isRu } = useLanguage();
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | TaskSuggestionCategory>('all');
  const [slotOverride, setSlotOverride] = useState<'auto' | TimeOfDay>(
    defaultTimeSlot === 'anytime' ? 'auto' : defaultTimeSlot
  );
  const [selectedPriority, setSelectedPriority] = useState<TaskPriority>(defaultPriority);

  useEffect(() => {
    if (!open) return;
    setSlotOverride(defaultTimeSlot === 'anytime' ? 'auto' : defaultTimeSlot);
    setSelectedPriority(defaultPriority);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, defaultTimeSlot, defaultPriority, onClose]);

  const queryLower = search.trim().toLowerCase();

  const existingByLower = useMemo(() => {
    const map = new Map<string, DailyTask>();
    for (const task of existingTasks) {
      map.set(task.text.trim().toLowerCase(), task);
    }
    return map;
  }, [existingTasks]);

  const visibleGroups = useMemo(() => {
    return TASK_SUGGESTION_GROUPS.filter(
      (g) => categoryFilter === 'all' || g.category === categoryFilter
    )
      .map((group) => {
        const items = group.items.filter((item) => {
          if (!queryLower) return true;
          return (
            item.ru.toLowerCase().includes(queryLower) ||
            item.en.toLowerCase().includes(queryLower)
          );
        });
        return { ...group, items };
      })
      .filter((g) => g.items.length > 0);
  }, [categoryFilter, queryLower]);

  const matchedCount = useMemo(() => {
    let count = 0;
    for (const item of ALL_TASK_SUGGESTIONS) {
      if (
        existingByLower.has(item.ru.toLowerCase()) ||
        existingByLower.has(item.en.toLowerCase())
      ) {
        count += 1;
      }
    }
    return count;
  }, [existingByLower]);

  const totalMatches = visibleGroups.reduce((s, g) => s + g.items.length, 0);

  if (!open) return null;

  const findExisting = (item: TaskSuggestionItem): DailyTask | undefined => {
    return (
      existingByLower.get(item.ru.toLowerCase()) ??
      existingByLower.get(item.en.toLowerCase())
    );
  };

  const handleToggle = (item: TaskSuggestionItem) => {
    const existing = findExisting(item);
    if (existing) {
      if (existing.completed) return;
      playUncheckSound();
      onRemoveTaskById(existing.id);
      return;
    }
    playClickSound();
    const targetSlot: TimeOfDay = slotOverride === 'auto' ? item.suggestedSlot : slotOverride;
    onAddTask(item[lang], targetSlot, selectedPriority);
  };

  const handleDone = () => {
    playClickSound();
    setSearch('');
    onClose();
  };

  const title = isRu ? 'Идеи задач на день' : 'Daily task ideas';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-[3px] sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={handleDone}
    >
      <div
        className="w-full sm:max-w-lg h-[84vh] sm:h-[82vh] max-h-[760px] paper-float rounded-t-3xl sm:rounded-2xl overflow-hidden flex flex-col animate-[karmaSlideIn_180ms_cubic-bezier(0.16,1,0.3,1)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-5 pb-3.5 border-b border-line shrink-0 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-0.5 min-w-0">
              <p className="text-xs text-ink-muted">
                {isRu
                  ? 'Нажмите на дело, чтобы добавить его на сегодня'
                  : 'Tap any suggestion to add it to today'}
              </p>
              <h3 className="font-serif text-[24px] font-semibold tracking-[-0.015em] text-ink leading-tight">
                {title}
              </h3>
            </div>
            <button
              type="button"
              onClick={handleDone}
              aria-label={isRu ? 'Закрыть' : 'Close'}
              className="p-2 rounded-xl text-ink-muted hover:text-ink hover:bg-surface-subtle cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Search */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                isRu
                  ? `Найти из ${ALL_TASK_SUGGESTIONS.length} идей…`
                  : `Search ${ALL_TASK_SUGGESTIONS.length} task ideas…`
              }
              className="w-full text-xs text-ink placeholder:text-ink-muted bg-canvas border border-line rounded-xl pl-8 pr-8 py-2.5 focus:bg-surface focus:border-spruce outline-none"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label={isRu ? 'Очистить поиск' : 'Clear search'}
                className="p-1 text-ink-muted hover:text-ink absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Category filter tabs + time slot selector */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1 overflow-x-auto pb-0.5 -mx-1 px-1">
              <button
                type="button"
                onClick={() => setCategoryFilter('all')}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                  categoryFilter === 'all'
                    ? 'bg-spruce-soft text-spruce'
                    : 'text-ink-secondary hover:bg-surface-subtle hover:text-ink'
                }`}
              >
                {isRu ? 'Все' : 'All'}
              </button>
              {TASK_SUGGESTION_GROUPS.map((group) => {
                const active = categoryFilter === group.category;
                return (
                  <button
                    key={group.category}
                    type="button"
                    onClick={() => setCategoryFilter(group.category)}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-spruce-soft text-spruce'
                        : 'text-ink-secondary hover:bg-surface-subtle hover:text-ink'
                    }`}
                  >
                    {isRu ? group.shortRu : group.shortEn}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <select
                value={selectedPriority}
                onChange={(e) => setSelectedPriority(e.target.value as TaskPriority)}
                aria-label={isRu ? 'Приоритет для новых задач' : 'Priority for added tasks'}
                className="text-[11px] text-ink-secondary bg-canvas border border-line rounded-lg px-2 py-1.5 focus:bg-surface focus:border-spruce outline-none cursor-pointer shrink-0"
              >
                <option value="high">{localizePriority('high', lang)}</option>
                <option value="medium">{localizePriority('medium', lang)}</option>
                <option value="low">{localizePriority('low', lang)}</option>
              </select>
              <select
                value={slotOverride}
                onChange={(e) => setSlotOverride(e.target.value as 'auto' | TimeOfDay)}
                aria-label={isRu ? 'Время дня для новых задач' : 'Time of day for added tasks'}
                className="text-[11px] text-ink-secondary bg-canvas border border-line rounded-lg px-2 py-1.5 focus:bg-surface focus:border-spruce outline-none cursor-pointer shrink-0"
              >
                <option value="auto">{isRu ? 'Время: авто' : 'Time: auto'}</option>
                <option value="anytime">{localizeTimeSlot('anytime', lang)}</option>
                <option value="morning">{localizeTimeSlot('morning', lang)}</option>
                <option value="afternoon">{localizeTimeSlot('afternoon', lang)}</option>
                <option value="evening">{localizeTimeSlot('evening', lang)}</option>
              </select>
            </div>
          </div>
        </div>

        {/* Scrollable Suggestions List */}
        <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4 space-y-5">
          {totalMatches === 0 ? (
            <p className="text-xs text-ink-muted text-center py-8">
              {isRu
                ? 'По этому запросу ничего не найдено.'
                : 'No task suggestions match your search.'}
            </p>
          ) : (
            visibleGroups.map((group) => (
              <div key={group.category} className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-2 sticky top-0 bg-surface/95 backdrop-blur-sm py-1 -mx-1 px-1">
                  <p className="text-xs font-semibold text-ink">
                    {isRu ? group.labelRu : group.labelEn}
                  </p>
                  <span className="text-[11px] text-ink-muted font-mono tabular-nums">
                    {group.items.length}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {group.items.map((item) => {
                    const existing = findExisting(item);
                    const isAdded = Boolean(existing);
                    const isCompleted = Boolean(existing?.completed);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleToggle(item)}
                        disabled={isCompleted}
                        className={`w-full text-left px-3 py-2.5 rounded-xl border text-[12.5px] leading-snug flex items-center justify-between gap-2 transition-colors ${
                          isCompleted
                            ? 'bg-spruce-soft/60 border-spruce/25 text-ink-muted cursor-default'
                            : isAdded
                              ? 'bg-spruce-soft border-spruce/45 text-spruce font-medium cursor-pointer active:scale-[0.99]'
                              : 'bg-surface-subtle/50 border-line text-ink-secondary hover:text-ink hover:bg-surface-subtle hover:border-line-strong cursor-pointer active:scale-[0.99]'
                        }`}
                      >
                        <span className={isCompleted ? 'line-through' : ''}>{item[lang]}</span>
                        {isAdded ? (
                          <Check className="w-3.5 h-3.5 shrink-0 text-spruce" strokeWidth={2.5} />
                        ) : (
                          <Plus className="w-3.5 h-3.5 shrink-0 opacity-45" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Pinned Footer with Done */}
        <div className="p-4 px-5 border-t border-line bg-surface shrink-0 flex items-center justify-between gap-3">
          <p className="text-xs font-mono tabular-nums text-ink-secondary">
            {matchedCount === 0
              ? isRu
                ? 'Выбирайте любые пункты'
                : 'Pick any items you like'
              : isRu
                ? `В списке сегодня: ${matchedCount}`
                : `In today's list: ${matchedCount}`}
          </p>
          <button
            type="button"
            onClick={handleDone}
            className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-xl bg-spruce text-on-spruce text-sm font-semibold hover:bg-spruce-hover cursor-pointer whitespace-nowrap shrink-0"
          >
            <Check className="w-4 h-4" strokeWidth={2.25} />
            <span>{isRu ? 'Готово' : 'Done'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
