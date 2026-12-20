import { useEffect, useMemo, useState } from 'react';
import { Check, Plus, Search, X } from 'lucide-react';
import {
  ALL_FEELINGS,
  FEELING_GROUPS,
  FeelingCategory,
  FeelingTone,
  loadCustomFeelings,
  saveCustomFeelings,
} from '../data/feelingsCatalog';
import { useLanguage } from '../i18n/LanguageContext';
import { playClickSound, playUncheckSound } from '../utils/feedback';

interface FeelingPickerModalProps {
  open: boolean;
  title: string;
  subtitle?: string;
  selected: string[];
  onChange: (next: string[]) => void;
  onClose: () => void;
}

function getToneClasses(tone: FeelingTone, isSelected: boolean): string {
  if (!isSelected) {
    return 'bg-surface-subtle/50 border-line text-ink-secondary hover:text-ink hover:bg-surface-subtle hover:border-line-strong';
  }
  if (tone === 'positive') return 'bg-spruce-soft border-spruce/45 text-spruce font-medium';
  if (tone === 'heavy') return 'bg-rose-soft border-rose-muted/45 text-rose-muted font-medium';
  return 'bg-surface-hover border-line-strong text-ink font-medium';
}

export function FeelingPickerModal({
  open,
  title,
  subtitle,
  selected,
  onChange,
  onClose,
}: FeelingPickerModalProps) {
  const { lang, isRu } = useLanguage();
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | FeelingCategory>('all');
  const [customFeelings, setCustomFeelings] = useState<string[]>(() => loadCustomFeelings());
  const [newFeeling, setNewFeeling] = useState('');

  useEffect(() => {
    if (!open) return;
    setCustomFeelings(loadCustomFeelings());
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const queryLower = search.trim().toLowerCase();

  const visibleGroups = useMemo(() => {
    return FEELING_GROUPS.filter((g) => categoryFilter === 'all' || g.category === categoryFilter)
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

  const filteredCustomFeelings = useMemo(() => {
    if (categoryFilter !== 'all') return [];
    return customFeelings.filter((f) => !queryLower || f.toLowerCase().includes(queryLower));
  }, [customFeelings, categoryFilter, queryLower]);

  const totalMatches =
    filteredCustomFeelings.length + visibleGroups.reduce((s, g) => s + g.items.length, 0);

  if (!open) return null;

  const toggle = (id: string) => {
    const exists = selected.includes(id);
    if (exists) {
      playUncheckSound();
      onChange(selected.filter((x) => x !== id));
    } else {
      playClickSound();
      onChange([...selected, id]);
    }
  };

  const handleAddCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newFeeling.trim();
    if (!trimmed) return;
    if (!customFeelings.some((f) => f.toLowerCase() === trimmed.toLowerCase())) {
      const updated = [trimmed, ...customFeelings];
      setCustomFeelings(updated);
      saveCustomFeelings(updated);
    }
    if (!selected.includes(trimmed)) {
      playClickSound();
      onChange([...selected, trimmed]);
    }
    setNewFeeling('');
  };

  const handleDone = () => {
    playClickSound();
    setSearch('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-[3px] sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={handleDone}
    >
      <div
        className="w-full sm:max-w-md h-[84vh] sm:h-[82vh] max-h-[760px] paper-float rounded-t-3xl sm:rounded-2xl overflow-hidden flex flex-col animate-[karmaSlideIn_180ms_cubic-bezier(0.16,1,0.3,1)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-5 pb-3.5 border-b border-line shrink-0 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-0.5 min-w-0">
              {subtitle && (
                <p className="text-xs text-ink-muted truncate">{subtitle}</p>
              )}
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
                  ? `Найти из ${ALL_FEELINGS.length + customFeelings.length} чувств…`
                  : `Search ${ALL_FEELINGS.length + customFeelings.length} feelings…`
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
            {FEELING_GROUPS.map((group) => {
              const active = categoryFilter === group.category;
              return (
                <button
                  key={group.category}
                  type="button"
                  onClick={() => setCategoryFilter(group.category)}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? group.tone === 'heavy'
                        ? 'bg-rose-soft text-rose-muted'
                        : group.tone === 'positive'
                          ? 'bg-spruce-soft text-spruce'
                          : 'bg-surface-hover text-ink'
                      : 'text-ink-secondary hover:bg-surface-subtle hover:text-ink'
                  }`}
                >
                  {isRu ? group.shortRu : group.shortEn}
                </button>
              );
            })}
          </div>

          {/* Add custom feeling */}
          <form onSubmit={handleAddCustom} className="flex gap-1.5">
            <input
              type="text"
              value={newFeeling}
              onChange={(e) => setNewFeeling(e.target.value)}
              placeholder={isRu ? 'Добавить своё чувство…' : 'Add a custom feeling…'}
              className="flex-1 min-w-0 text-xs text-ink placeholder:text-ink-muted bg-canvas border border-line rounded-xl px-3 py-2 focus:bg-surface focus:border-spruce outline-none"
            />
            <button
              type="submit"
              className="px-3 py-2 rounded-xl bg-surface-subtle border border-line text-ink hover:bg-surface-hover cursor-pointer shrink-0"
              aria-label={isRu ? 'Добавить своё чувство' : 'Add custom feeling'}
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>

        {/* Scrollable Feelings Column */}
        <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4 space-y-5">
          {totalMatches === 0 ? (
            <p className="text-xs text-ink-muted text-center py-6">
              {isRu
                ? 'Ничего не найдено. Добавьте своё чувство строкой выше.'
                : 'No matches found. You can add it above.'}
            </p>
          ) : (
            <>
              {filteredCustomFeelings.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-ink">
                    {isRu ? 'Мои чувства' : 'My feelings'}
                  </p>
                  <div className="flex flex-col gap-1">
                    {filteredCustomFeelings.map((name) => {
                      const isSel = selected.includes(name);
                      return (
                        <button
                          key={name}
                          type="button"
                          onClick={() => toggle(name)}
                          className={`w-full text-left px-3.5 py-2.5 rounded-xl border text-[13px] flex items-center justify-between gap-2 cursor-pointer ${getToneClasses(
                            'calm',
                            isSel
                          )}`}
                        >
                          <span className="truncate">{name}</span>
                          {isSel && <Check className="w-3.5 h-3.5 shrink-0" strokeWidth={2.5} />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {visibleGroups.map((group) => (
                <div key={group.category} className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-2 sticky top-0 bg-surface/95 backdrop-blur-sm py-1 -mx-1 px-1">
                    <p
                      className={`text-xs font-semibold ${
                        group.tone === 'heavy'
                          ? 'text-rose-muted'
                          : group.tone === 'positive'
                            ? 'text-spruce'
                            : 'text-ink'
                      }`}
                    >
                      {isRu ? group.labelRu : group.labelEn}
                    </p>
                    <span className="text-[11px] text-ink-muted font-mono tabular-nums">
                      {group.items.length}
                    </span>
                  </div>
                  <div className="flex flex-col gap-1">
                    {group.items.map((item) => {
                      const isSel = selected.includes(item.id);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => toggle(item.id)}
                          className={`w-full text-left px-3.5 py-2.5 rounded-xl border text-[13px] flex items-center justify-between gap-2 cursor-pointer active:scale-[0.99] ${getToneClasses(
                            item.tone,
                            isSel
                          )}`}
                        >
                          <span className="truncate">{item[lang]}</span>
                          {isSel && <Check className="w-3.5 h-3.5 shrink-0" strokeWidth={2.5} />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </>
          )}
        </div>

        {/* Pinned Footer with Done */}
        <div className="p-4 px-5 border-t border-line bg-surface shrink-0 flex items-center justify-between gap-3">
          <p className="text-xs font-mono tabular-nums text-ink-secondary">
            {selected.length === 0
              ? isRu
                ? 'Ничего не выбрано'
                : 'None selected'
              : isRu
                ? `Выбрано: ${selected.length}`
                : `${selected.length} selected`}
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
