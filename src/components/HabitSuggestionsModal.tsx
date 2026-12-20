import { useEffect, useMemo, useState } from 'react';
import { Check, Plus, Search, X } from 'lucide-react';
import { MonthlyHabit } from '../types/diary';
import {
  ALL_HABIT_SUGGESTIONS,
  HABIT_SUGGESTION_GROUPS,
  HabitSuggestionCategory,
  HabitSuggestionItem,
} from '../data/habitSuggestions';
import { useLanguage } from '../i18n/LanguageContext';
import { playClickSound } from '../utils/feedback';

interface HabitSuggestionsModalProps {
  open: boolean;
  existingHabits: MonthlyHabit[];
  onAddSuggestion: (item: HabitSuggestionItem) => void;
  onClose: () => void;
}

export function HabitSuggestionsModal({
  open,
  existingHabits,
  onAddSuggestion,
  onClose,
}: HabitSuggestionsModalProps) {
  const { isRu } = useLanguage();
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | HabitSuggestionCategory>('all');

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const queryLower = search.trim().toLowerCase();

  const existingTitles = useMemo(() => {
    return new Set(existingHabits.map((h) => h.title.trim().toLowerCase()));
  }, [existingHabits]);

  const isAlreadyAdded = (item: HabitSuggestionItem) => {
    return (
      existingTitles.has(item.titleRu.trim().toLowerCase()) ||
      existingTitles.has(item.titleEn.trim().toLowerCase())
    );
  };

  const visibleGroups = useMemo(() => {
    return HABIT_SUGGESTION_GROUPS.filter(
      (g) => categoryFilter === 'all' || g.category === categoryFilter
    )
      .map((group) => {
        const items = group.items.filter((item) => {
          if (!queryLower) return true;
          return (
            item.titleRu.toLowerCase().includes(queryLower) ||
            item.titleEn.toLowerCase().includes(queryLower) ||
            item.intentionRu.toLowerCase().includes(queryLower) ||
            item.intentionEn.toLowerCase().includes(queryLower)
          );
        });
        return { ...group, items };
      })
      .filter((g) => g.items.length > 0);
  }, [categoryFilter, queryLower]);

  const addedCount = useMemo(() => {
    return ALL_HABIT_SUGGESTIONS.filter(
      (item) =>
        existingTitles.has(item.titleRu.trim().toLowerCase()) ||
        existingTitles.has(item.titleEn.trim().toLowerCase())
    ).length;
  }, [existingTitles]);

  const totalMatches = visibleGroups.reduce((s, g) => s + g.items.length, 0);

  if (!open) return null;

  const handlePick = (item: HabitSuggestionItem) => {
    if (isAlreadyAdded(item)) return;
    playClickSound();
    onAddSuggestion(item);
  };

  const handleDone = () => {
    playClickSound();
    setSearch('');
    onClose();
  };

  const title = isRu ? 'Идеи привычек месяца' : 'Monthly habit ideas';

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
                  ? 'Нажмите, чтобы добавить привычку на этот месяц'
                  : 'Tap any idea to add it to this month'}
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
                  ? `Найти из ${ALL_HABIT_SUGGESTIONS.length} идей…`
                  : `Search ${ALL_HABIT_SUGGESTIONS.length} habit ideas…`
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

          {/* Category filter tabs */}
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
            {HABIT_SUGGESTION_GROUPS.map((group) => {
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
        </div>

        {/* Scrollable Habit Ideas */}
        <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4 space-y-5">
          {totalMatches === 0 ? (
            <p className="text-xs text-ink-muted text-center py-8">
              {isRu
                ? 'По этому запросу ничего не найдено.'
                : 'No habit ideas match your search.'}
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
                <div className="flex flex-col gap-1.5">
                  {group.items.map((item) => {
                    const added = isAlreadyAdded(item);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handlePick(item)}
                        disabled={added}
                        className={`w-full text-left px-3.5 py-2.5 rounded-xl border transition-colors flex items-start justify-between gap-3 ${
                          added
                            ? 'bg-spruce-soft/75 border-spruce/35 text-spruce cursor-default'
                            : 'bg-surface-subtle/50 border-line text-ink hover:bg-surface-subtle hover:border-line-strong cursor-pointer active:scale-[0.99]'
                        }`}
                      >
                        <div className="min-w-0 space-y-0.5">
                          <p className="text-[13px] font-medium leading-snug">
                            {isRu ? item.titleRu : item.titleEn}
                          </p>
                          <p
                            className={`text-[11.5px] leading-snug ${
                              added ? 'text-spruce/80' : 'text-ink-muted'
                            }`}
                          >
                            {isRu ? item.intentionRu : item.intentionEn}
                          </p>
                        </div>
                        <span className="mt-0.5 shrink-0">
                          {added ? (
                            <Check className="w-4 h-4 text-spruce" strokeWidth={2.5} />
                          ) : (
                            <Plus className="w-4 h-4 text-ink-muted" />
                          )}
                        </span>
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
            {addedCount === 0
              ? isRu
                ? 'Выбирайте привычки по душе'
                : 'Choose habits that fit you'
              : isRu
                ? `Добавлено из идей: ${addedCount}`
                : `Added from ideas: ${addedCount}`}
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
