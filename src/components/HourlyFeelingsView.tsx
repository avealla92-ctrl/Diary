import { useEffect, useMemo, useState } from 'react';
import { addDays, format, parseISO, subDays } from 'date-fns';
import { Check, ChevronLeft, ChevronRight, Moon, Plus, Search, X } from 'lucide-react';
import { DayEntry, HourlyFeelingSlot } from '../types/diary';
import { toDateKey } from '../data/seedData';
import {
  ALL_FEELINGS,
  FEELING_GROUPS,
  FeelingCategory,
  FeelingTone,
  getFeelingLabel,
  getFeelingTone,
  loadCustomFeelings,
  saveCustomFeelings,
} from '../data/feelingsCatalog';
import { useLanguage } from '../i18n/LanguageContext';
import { playClickSound, playUncheckSound } from '../utils/feedback';

interface HourlyFeelingsViewProps {
  dateKey: string;
  entry: DayEntry;
  onChangeDate: (dateKey: string) => void;
  onUpdateEntry: (updater: (current: DayEntry) => DayEntry) => void;
}

const DAY_HOURS = Array.from({ length: 18 }, (_, i) => String(i + 6).padStart(2, '0')); // 06..23
const NIGHT_HOURS = Array.from({ length: 6 }, (_, i) => String(i).padStart(2, '0')); // 00..05

function getDefaultActiveHour(dateKey: string): string {
  const todayKey = toDateKey(new Date());
  if (dateKey === todayKey) {
    return String(new Date().getHours()).padStart(2, '0');
  }
  return '09';
}

function getToneClasses(tone: FeelingTone, selected: boolean): string {
  if (!selected) {
    return 'bg-surface-subtle/50 border-line text-ink-secondary hover:text-ink hover:bg-surface-subtle hover:border-line-strong';
  }
  if (tone === 'positive') return 'bg-spruce-soft border-spruce/45 text-spruce font-medium';
  if (tone === 'heavy') return 'bg-rose-soft border-rose-muted/45 text-rose-muted font-medium';
  return 'bg-surface-hover border-line-strong text-ink font-medium';
}

function getChipClasses(tone: FeelingTone): string {
  if (tone === 'positive') return 'bg-spruce-soft text-spruce border-spruce/25';
  if (tone === 'heavy') return 'bg-rose-soft text-rose-muted border-rose-muted/25';
  return 'bg-surface-subtle text-ink border-line';
}

export function HourlyFeelingsView({
  dateKey,
  entry,
  onChangeDate,
  onUpdateEntry,
}: HourlyFeelingsViewProps) {
  const { lang, dateLocale, isRu } = useLanguage();
  const parsedDate = parseISO(dateKey);
  const todayKey = toDateKey(new Date());
  const isToday = dateKey === todayKey;
  const nowHourKey = String(new Date().getHours()).padStart(2, '0');

  const [selectedHour, setSelectedHour] = useState<string>(() => getDefaultActiveHour(dateKey));
  const [panelOpen, setPanelOpen] = useState<boolean>(false);
  const [showNightHours, setShowNightHours] = useState<boolean>(() => {
    const h = new Date().getHours();
    return h < 6 || NIGHT_HOURS.some((nh) => (entry.hourlyFeelings?.[nh]?.feelings?.length ?? 0) > 0);
  });
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | FeelingCategory>('all');
  const [customFeelings, setCustomFeelings] = useState<string[]>(() => loadCustomFeelings());
  const [newFeeling, setNewFeeling] = useState('');

  useEffect(() => {
    setSelectedHour(getDefaultActiveHour(dateKey));
  }, [dateKey]);

  // Close feelings column on Escape
  useEffect(() => {
    if (!panelOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPanelOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [panelOpen]);

  const visibleHours = useMemo(
    () => (showNightHours ? [...NIGHT_HOURS, ...DAY_HOURS] : DAY_HOURS),
    [showNightHours]
  );

  const hourlyMap = entry.hourlyFeelings ?? {};
  const activeSlot: HourlyFeelingSlot = hourlyMap[selectedHour] ?? { feelings: [], note: '' };

  const loggedHoursCount = useMemo(
    () =>
      Object.values(hourlyMap).filter((slot) => slot && slot.feelings && slot.feelings.length > 0)
        .length,
    [hourlyMap]
  );

  const totalFeelingsCount = useMemo(
    () => Object.values(hourlyMap).reduce((sum, slot) => sum + (slot?.feelings?.length ?? 0), 0),
    [hourlyMap]
  );

  const topFeeling = useMemo(() => {
    const counts = new Map<string, number>();
    Object.values(hourlyMap).forEach((slot) => {
      (slot?.feelings ?? []).forEach((f) => {
        counts.set(f, (counts.get(f) ?? 0) + 1);
      });
    });
    let bestId: string | null = null;
    let bestCount = 0;
    counts.forEach((count, id) => {
      if (count > bestCount) {
        bestId = id;
        bestCount = count;
      }
    });
    return bestId ? { label: getFeelingLabel(bestId, lang), count: bestCount } : null;
  }, [hourlyMap, lang]);

  const toggleFeeling = (hourKey: string, feelingId: string) => {
    const current = hourlyMap[hourKey]?.feelings ?? [];
    const exists = current.includes(feelingId);
    if (exists) playUncheckSound();
    else playClickSound();

    onUpdateEntry((curr) => {
      const prevMap = curr.hourlyFeelings ?? {};
      const slot = prevMap[hourKey] ?? { feelings: [], note: '' };
      const nextList = exists
        ? slot.feelings.filter((f) => f !== feelingId)
        : [...slot.feelings, feelingId];
      const nextMap = { ...prevMap };
      if (nextList.length === 0 && !(slot.note ?? '').trim()) {
        delete nextMap[hourKey];
      } else {
        nextMap[hourKey] = {
          feelings: nextList,
          ...(slot.note ? { note: slot.note } : {}),
        };
      }
      return { ...curr, hourlyFeelings: nextMap };
    });
  };

  const handleNoteChange = (hourKey: string, note: string) => {
    onUpdateEntry((curr) => {
      const prevMap = curr.hourlyFeelings ?? {};
      const slot = prevMap[hourKey] ?? { feelings: [] };
      const nextMap = { ...prevMap };
      if (slot.feelings.length === 0 && !note.trim()) {
        delete nextMap[hourKey];
      } else {
        nextMap[hourKey] = {
          feelings: slot.feelings,
          ...(note ? { note } : {}),
        };
      }
      return { ...curr, hourlyFeelings: nextMap };
    });
  };

  const handleAddCustomFeeling = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newFeeling.trim();
    if (!trimmed) return;
    if (!customFeelings.some((f) => f.toLowerCase() === trimmed.toLowerCase())) {
      const updated = [trimmed, ...customFeelings];
      setCustomFeelings(updated);
      saveCustomFeelings(updated);
    }
    if (!activeSlot.feelings.includes(trimmed)) {
      toggleFeeling(selectedHour, trimmed);
    }
    setNewFeeling('');
  };

  const handleRemoveCustomFeeling = (name: string) => {
    const updated = customFeelings.filter((f) => f !== name);
    setCustomFeelings(updated);
    saveCustomFeelings(updated);
  };

  const handleSelectHour = (hourKey: string) => {
    setSelectedHour(hourKey);
    setPanelOpen(true);
  };

  const handleDone = () => {
    playClickSound();
    setPanelOpen(false);
    setSearch('');
  };

  const queryLower = search.trim().toLowerCase();

  const visibleGroups = useMemo(() => {
    return FEELING_GROUPS.filter(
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

  const filteredCustomFeelings = useMemo(() => {
    if (categoryFilter !== 'all') return [];
    return customFeelings.filter((f) => !queryLower || f.toLowerCase().includes(queryLower));
  }, [customFeelings, categoryFilter, queryLower]);

  const totalMatches =
    filteredCustomFeelings.length + visibleGroups.reduce((s, g) => s + g.items.length, 0);

  // Shared Feelings Column Panel content (used inside sticky desktop panel and mobile bottom sheet)
  const panelContent = (
    <div className="flex flex-col h-full min-h-0">
      {/* Panel Header */}
      <div className="p-5 pb-3.5 border-b border-line shrink-0 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-0.5 min-w-0">
            <p className="text-xs text-ink-muted font-mono tabular-nums">
              {isRu ? `Час ${selectedHour}:00` : `Hour ${selectedHour}:00`} ·{' '}
              {ALL_FEELINGS.length + customFeelings.length}
            </p>
            <h2 className="font-serif text-[25px] font-semibold tracking-[-0.015em] text-ink leading-tight">
              {isRu ? 'Столбик чувств' : 'Feelings column'}
            </h2>
          </div>
          <button
            type="button"
            onClick={handleDone}
            aria-label={isRu ? 'Закрыть столбик' : 'Close feelings column'}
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

        {/* Category Filter Tabs */}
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
        <form onSubmit={handleAddCustomFeeling} className="flex gap-1.5">
          <input
            type="text"
            value={newFeeling}
            onChange={(e) => setNewFeeling(e.target.value)}
            placeholder={isRu ? 'Добавить своё чувство…' : 'Add a custom feeling…'}
            className="flex-1 min-w-0 text-xs text-ink placeholder:text-ink-muted bg-canvas border border-line rounded-xl px-3 py-2 focus:bg-surface focus:border-spruce outline-none"
          />
          <button
            type="submit"
            className="px-3 py-2 rounded-xl bg-surface-subtle border border-line text-ink hover:bg-surface-hover cursor-pointer shrink-0 inline-flex items-center gap-1 text-xs font-medium"
            aria-label={isRu ? 'Добавить своё чувство' : 'Add custom feeling'}
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </form>
      </div>

      {/* Scrollable Vertical Column of Feelings */}
      <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4 space-y-5">
        {totalMatches === 0 ? (
          <p className="text-xs text-ink-muted text-center py-6">
            {isRu
              ? 'Ничего не найдено. Вы можете добавить это чувство строкой выше.'
              : 'No matches found. You can add it as a custom feeling above.'}
          </p>
        ) : (
          <>
            {filteredCustomFeelings.length > 0 && (
              <div className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="text-xs font-semibold text-ink">
                    {isRu ? 'Мои чувства' : 'My feelings'}
                  </p>
                  <span className="text-[11px] text-ink-muted font-mono tabular-nums">
                    {filteredCustomFeelings.length}
                  </span>
                </div>
                <div className="flex flex-col gap-1">
                  {filteredCustomFeelings.map((name) => {
                    const selected = activeSlot.feelings.includes(name);
                    return (
                      <div key={name} className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => toggleFeeling(selectedHour, name)}
                          className={`flex-1 text-left px-3 py-2.5 rounded-xl border text-[13px] flex items-center justify-between cursor-pointer active:scale-[0.99] ${getToneClasses(
                            'calm',
                            selected
                          )}`}
                        >
                          <span>{name}</span>
                          {selected && <Check className="w-3.5 h-3.5 shrink-0" strokeWidth={2.5} />}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveCustomFeeling(name)}
                          className="p-2 text-ink-muted hover:text-rose-muted cursor-pointer shrink-0"
                          aria-label={isRu ? `Удалить ${name}` : `Remove ${name}`}
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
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
                    const selected = activeSlot.feelings.includes(item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => toggleFeeling(selectedHour, item.id)}
                        className={`w-full text-left px-3.5 py-2.5 rounded-xl border text-[13px] flex items-center justify-between gap-2 cursor-pointer active:scale-[0.99] ${getToneClasses(
                          item.tone,
                          selected
                        )}`}
                      >
                        <span className="truncate">{item[lang]}</span>
                        {selected && <Check className="w-3.5 h-3.5 shrink-0" strokeWidth={2.5} />}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </>
        )}
      </div>

      {/* Pinned Footer with Done Button */}
      <div className="p-4 px-5 border-t border-line bg-surface shrink-0 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-mono tabular-nums text-ink-secondary">
            {activeSlot.feelings.length === 0
              ? isRu
                ? 'Ничего не выбрано'
                : 'None selected'
              : isRu
                ? `Выбрано: ${activeSlot.feelings.length}`
                : `${activeSlot.feelings.length} selected`}
          </p>
          <p className="text-[11px] text-ink-muted font-mono tabular-nums">{selectedHour}:00</p>
        </div>

        <button
          type="button"
          onClick={handleDone}
          className="inline-flex items-center justify-center gap-1.5 px-6 py-2.5 rounded-xl bg-spruce text-on-spruce text-sm font-semibold hover:bg-spruce-hover cursor-pointer whitespace-nowrap shrink-0 active:scale-[0.98]"
        >
          <Check className="w-4 h-4" strokeWidth={2.25} />
          <span>{isRu ? 'Готово' : 'Done'}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-line">
        <div>
          <p className="text-xs text-ink-muted font-mono tabular-nums">
            {format(parsedDate, 'EEEE', { locale: dateLocale })}
            {isToday ? (isRu ? ' · Сегодня' : ' · Today') : ''}
            {' · '}
            {isRu ? `${loggedHoursCount} ч отмечено` : `${loggedHoursCount}h logged`}
          </p>
          <h1 className="font-serif text-[38px] sm:text-[44px] font-semibold tracking-[-0.02em] text-ink mt-1 leading-[1.08]">
            {isRu ? 'Почасовка чувств' : 'Hourly feelings'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowNightHours((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium border cursor-pointer whitespace-nowrap ${
              showNightHours
                ? 'bg-spruce-soft border-spruce/30 text-spruce'
                : 'paper-card text-ink-secondary hover:text-ink'
            }`}
          >
            <Moon className="w-3.5 h-3.5" />
            <span>{showNightHours ? (isRu ? '24 часа' : '24 hours') : '06:00–23:00'}</span>
          </button>

          <div className="flex items-center paper-card rounded-xl p-0.5">
            <button
              type="button"
              onClick={() => onChangeDate(toDateKey(subDays(parsedDate, 1)))}
              className="p-2 rounded-lg text-ink-secondary hover:text-ink hover:bg-surface-subtle cursor-pointer"
              aria-label={isRu ? 'Предыдущий день' : 'Previous day'}
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <input
              type="date"
              value={dateKey}
              onChange={(e) => e.target.value && onChangeDate(e.target.value)}
              className="text-xs font-mono tabular-nums text-ink px-2 py-1 bg-transparent border-0 focus:outline-none cursor-pointer"
              aria-label={isRu ? 'Выбрать дату' : 'Select date'}
            />
            <button
              type="button"
              onClick={() => onChangeDate(toDateKey(addDays(parsedDate, 1)))}
              className="p-2 rounded-lg text-ink-secondary hover:text-ink hover:bg-surface-subtle cursor-pointer"
              aria-label={isRu ? 'Следующий день' : 'Next day'}
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          {!isToday && (
            <button
              type="button"
              onClick={() => onChangeDate(todayKey)}
              className="px-3.5 py-2 rounded-xl text-xs font-medium paper-card text-ink-secondary hover:text-ink cursor-pointer whitespace-nowrap"
            >
              {isRu ? 'Сегодня' : 'Today'}
            </button>
          )}
        </div>
      </div>

      {/* Quiet Summary Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-3 paper-card rounded-2xl divide-y sm:divide-y-0 sm:divide-x divide-line overflow-hidden">
        <div className="p-5 sm:px-6 space-y-1">
          <p className="text-xs text-ink-muted">{isRu ? 'Заполнено часов' : 'Hours logged'}</p>
          <p className="text-2xl font-mono font-medium tabular-nums text-ink">
            {loggedHoursCount}
            <span className="text-sm text-ink-muted"> / {visibleHours.length}</span>
          </p>
        </div>
        <div className="p-5 sm:px-6 space-y-1">
          <p className="text-xs text-ink-muted">{isRu ? 'Всего отметок' : 'Feelings noted'}</p>
          <p className="text-2xl font-mono font-medium tabular-nums text-ink">
            {totalFeelingsCount}
          </p>
        </div>
        <div className="p-5 sm:px-6 space-y-1">
          <p className="text-xs text-ink-muted">{isRu ? 'Самое частое чувство' : 'Most frequent'}</p>
          <p className="font-serif text-[23px] font-semibold text-spruce truncate leading-tight">
            {topFeeling ? `${topFeeling.label} (${topFeeling.count})` : isRu ? 'Пока пусто' : 'None yet'}
          </p>
        </div>
      </section>

      {/* Main layout: Hourly timeline expands full-width when column is closed */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Hourly Rows */}
        <section
          className={`${
            panelOpen ? 'lg:col-span-7' : 'lg:col-span-12'
          } paper-card rounded-2xl divide-y divide-line overflow-hidden`}
        >
          {visibleHours.map((hourKey) => {
            const slot = hourlyMap[hourKey];
            const feelings = slot?.feelings ?? [];
            const note = slot?.note ?? '';
            const isSelected = panelOpen && selectedHour === hourKey;
            const isCurrent = isToday && nowHourKey === hourKey;

            return (
              <div
                key={hourKey}
                onClick={() => handleSelectHour(hourKey)}
                className={`p-4 sm:px-6 cursor-pointer transition-colors ${
                  isSelected ? 'bg-spruce-soft/45' : 'hover:bg-surface-subtle/50'
                }`}
              >
                <div className="flex items-start gap-4">
                  <div className="w-16 shrink-0 pt-0.5">
                    <span
                      className={`text-sm font-mono tabular-nums ${
                        isSelected
                          ? 'text-spruce font-semibold'
                          : isCurrent
                            ? 'text-ink font-semibold underline underline-offset-4 decoration-spruce'
                            : 'text-ink-muted'
                      }`}
                    >
                      {hourKey}:00
                    </span>
                  </div>

                  <div className="flex-1 min-w-0 space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        {feelings.length === 0 ? (
                          <p className="text-xs text-ink-muted/85 py-0.5">
                            {isRu
                              ? 'Нажмите, чтобы выбрать чувства из столбика'
                              : 'Tap to choose feelings from the column'}
                          </p>
                        ) : (
                          <div className="flex flex-wrap gap-1.5">
                            {feelings.map((fId) => {
                              const tone = getFeelingTone(fId);
                              return (
                                <button
                                  key={fId}
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    toggleFeeling(hourKey, fId);
                                  }}
                                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs cursor-pointer ${getChipClasses(
                                    tone
                                  )}`}
                                  title={isRu ? 'Нажмите, чтобы убрать' : 'Click to remove'}
                                >
                                  <span>{getFeelingLabel(fId, lang)}</span>
                                  <X className="w-3 h-3 opacity-65" />
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSelectHour(hourKey);
                        }}
                        aria-label={isRu ? `Добавить чувства на ${hourKey}:00` : `Add feelings for ${hourKey}:00`}
                        className="p-1.5 rounded-lg text-ink-muted hover:text-spruce hover:bg-spruce-soft cursor-pointer shrink-0"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {(isSelected || note.trim().length > 0) && (
                      <input
                        type="text"
                        value={note}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => handleNoteChange(hourKey, e.target.value)}
                        placeholder={
                          isRu ? 'Короткое пояснение к этому часу…' : 'Short note for this hour…'
                        }
                        className="w-full text-xs text-ink placeholder:text-ink-muted/70 bg-transparent border-b border-line focus:border-spruce py-1 outline-none"
                      />
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </section>

        {/* Desktop Sticky Collapsible Feelings Column */}
        {panelOpen && (
          <aside
            aria-label={isRu ? 'Столбик чувств' : 'Feelings column'}
            className="hidden lg:flex lg:col-span-5 lg:sticky lg:top-6 h-[calc(100vh-3rem)] paper-card rounded-2xl overflow-hidden flex-col"
          >
            {panelContent}
          </aside>
        )}
      </div>

      {/* Mobile Bottom Sheet Drawer when an hour is selected */}
      {panelOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex flex-col justify-end bg-black/40 backdrop-blur-[2px]"
          onClick={handleDone}
          role="dialog"
          aria-modal="true"
          aria-label={isRu ? 'Столбик чувств' : 'Feelings column'}
        >
          <div
            className="paper-float rounded-t-3xl h-[84vh] w-full overflow-hidden flex flex-col animate-[karmaSlideIn_190ms_cubic-bezier(0.16,1,0.3,1)]"
            onClick={(e) => e.stopPropagation()}
          >
            {panelContent}
          </div>
        </div>
      )}
    </div>
  );
}
