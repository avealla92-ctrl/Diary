import { useEffect, useState } from 'react';
import { addMonths, format, isSameMonth, parseISO, subMonths } from 'date-fns';
import {
  ArrowUpRight,
  Check,
  ChevronLeft,
  ChevronRight,
  ListPlus,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { DayEntry, HabitStatus, MonthlyHabit } from '../types/diary';
import { toDateKey, toMonthKey } from '../data/seedData';
import { ALL_HABIT_SUGGESTIONS, HabitSuggestionItem } from '../data/habitSuggestions';
import {
  computeMonthHabitStats,
  getDayHabitLog,
  getMonthCalendarDates,
  makeId,
} from '../utils/storage';
import { playClickSound, playUncheckSound } from '../utils/feedback';
import { HabitSuggestionsModal } from './HabitSuggestionsModal';
import { useLanguage } from '../i18n/LanguageContext';

interface MonthlyHabitViewProps {
  monthDate: Date;
  onChangeMonth: (next: Date) => void;
  habits: MonthlyHabit[];
  entries: Record<string, DayEntry>;
  onAddHabit: (monthKey: string, habit: MonthlyHabit) => void;
  onUpdateHabit: (monthKey: string, habit: MonthlyHabit) => void;
  onDeleteHabit: (monthKey: string, habitId: string) => void;
  onSetDayHabit: (dateKey: string, habitId: string, status: HabitStatus, note?: string) => void;
  onJumpToDay: (dateKey: string) => void;
}

const WEEKDAYS_EN = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const WEEKDAYS_RU = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

export function MonthlyHabitView({
  monthDate,
  onChangeMonth,
  habits,
  entries,
  onAddHabit,
  onUpdateHabit,
  onDeleteHabit,
  onSetDayHabit,
  onJumpToDay,
}: MonthlyHabitViewProps) {
  const { dateLocale, isRu } = useLanguage();
  const monthKey = toMonthKey(monthDate);
  const todayKey = toDateKey(new Date());
  const calendarDates = getMonthCalendarDates(monthDate);
  const weekdays = isRu ? WEEKDAYS_RU : WEEKDAYS_EN;

  const [activeHabitId, setActiveHabitId] = useState<string>(habits[0]?.id ?? '');
  const [selectedDayKey, setSelectedDayKey] = useState<string>(() => {
    return isSameMonth(new Date(), monthDate) ? todayKey : `${monthKey}-01`;
  });
  const [formMode, setFormMode] = useState<'closed' | 'add' | 'edit'>(
    habits.length === 0 ? 'add' : 'closed'
  );
  const [draftTitle, setDraftTitle] = useState('');
  const [draftIntention, setDraftIntention] = useState('');
  const [draftCue, setDraftCue] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [showIdeasModal, setShowIdeasModal] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    if (habits.length === 0) {
      setActiveHabitId('');
      setFormMode('add');
    } else if (!habits.some((h) => h.id === activeHabitId)) {
      setActiveHabitId(habits[0].id);
    }
  }, [habits, activeHabitId]);

  const activeHabit = habits.find((h) => h.id === activeHabitId) ?? habits[0];
  const stats = activeHabit
    ? computeMonthHabitStats(entries, monthDate, activeHabit.id)
    : null;

  const selectedLog = activeHabit
    ? getDayHabitLog(entries[selectedDayKey], activeHabit.id)
    : { status: 'unmarked' as HabitStatus, note: '' };

  const formatDayLabel = (key: string) => {
    try {
      return format(parseISO(key), isRu ? 'EEEE, d MMMM yyyy' : 'EEEE, MMMM d, yyyy', {
        locale: dateLocale,
      });
    } catch {
      return key;
    }
  };

  const openAddForm = () => {
    setDraftTitle('');
    setDraftIntention('');
    setDraftCue('');
    setConfirmDeleteId(null);
    setFormMode('add');
  };

  const openEditForm = () => {
    if (!activeHabit) return;
    setDraftTitle(activeHabit.title);
    setDraftIntention(activeHabit.intention);
    setDraftCue(activeHabit.cue);
    setConfirmDeleteId(null);
    setFormMode('edit');
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const title = draftTitle.trim();
    if (!title) return;

    if (formMode === 'edit' && activeHabit) {
      onUpdateHabit(monthKey, {
        ...activeHabit,
        title,
        intention: draftIntention.trim(),
        cue: draftCue.trim(),
      });
    } else {
      const newHabit: MonthlyHabit = {
        id: makeId('habit'),
        monthKey,
        title,
        intention: draftIntention.trim(),
        cue: draftCue.trim(),
      };
      onAddHabit(monthKey, newHabit);
      setActiveHabitId(newHabit.id);
    }
    setFormMode('closed');
    setDraftTitle('');
    setDraftIntention('');
    setDraftCue('');
  };

  const handleMonthSwitch = (nextDate: Date) => {
    onChangeMonth(nextDate);
    const nextMonthKey = toMonthKey(nextDate);
    setSelectedDayKey(isSameMonth(new Date(), nextDate) ? todayKey : `${nextMonthKey}-01`);
    setConfirmDeleteId(null);
    setFormMode('closed');
  };

  const handleConfirmDelete = (habitId: string) => {
    onDeleteHabit(monthKey, habitId);
    setConfirmDeleteId(null);
    setFormMode('closed');
  };

  const handleAddSuggestion = (item: HabitSuggestionItem) => {
    const newHabit: MonthlyHabit = {
      id: makeId('habit'),
      monthKey,
      title: isRu ? item.titleRu : item.titleEn,
      intention: isRu ? item.intentionRu : item.intentionEn,
      cue: isRu ? item.cueRu : item.cueEn,
    };
    onAddHabit(monthKey, newHabit);
    setActiveHabitId(newHabit.id);
    setFormMode('closed');
  };

  const QUICK_STARTER_IDS = new Set([
    'hab_read_20',
    'hab_walk',
    'hab_sport',
    'hab_yoga',
    'hab_meditation',
    'hab_study_20',
    'hab_stretch',
  ]);

  const quickPresets = ALL_HABIT_SUGGESTIONS.filter((item) => QUICK_STARTER_IDS.has(item.id));
  const unusedPresets = quickPresets.filter((p) => {
    const title = isRu ? p.titleRu : p.titleEn;
    return !habits.some(
      (h) =>
        h.title.toLowerCase() === title.toLowerCase() ||
        h.title.toLowerCase() === p.titleEn.toLowerCase() ||
        h.title.toLowerCase() === p.titleRu.toLowerCase()
    );
  });

  const dayUnit = isRu ? 'д' : 'd';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-line">
        <div>
          <p className="text-xs text-ink-muted font-mono tabular-nums">
            {isRu
              ? `Привычек: ${habits.length}`
              : `${habits.length} ${habits.length === 1 ? 'habit' : 'habits'} tracked`}
          </p>
          <h1 className="font-serif text-[38px] sm:text-[44px] font-semibold tracking-[-0.02em] text-ink mt-1 leading-[1.08] capitalize">
            {format(monthDate, 'LLLL yyyy', { locale: dateLocale })}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <div className="flex items-center paper-card rounded-xl p-0.5">
            <button
              type="button"
              onClick={() => handleMonthSwitch(subMonths(monthDate, 1))}
              className="p-2 rounded-lg text-ink-secondary hover:text-ink hover:bg-surface-subtle cursor-pointer"
              aria-label={isRu ? 'Предыдущий месяц' : 'Previous month'}
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-3 text-xs font-mono tabular-nums text-ink whitespace-nowrap capitalize">
              {format(monthDate, 'LLL yyyy', { locale: dateLocale })}
            </span>
            <button
              type="button"
              onClick={() => handleMonthSwitch(addMonths(monthDate, 1))}
              className="p-2 rounded-lg text-ink-secondary hover:text-ink hover:bg-surface-subtle cursor-pointer"
              aria-label={isRu ? 'Следующий месяц' : 'Next month'}
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => setShowIdeasModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium bg-surface-subtle text-ink hover:bg-line/70 whitespace-nowrap cursor-pointer"
          >
            <ListPlus className="w-3.5 h-3.5" />
            <span>{isRu ? 'Идеи привычек' : 'Habit ideas'}</span>
          </button>
          <button
            type="button"
            onClick={openAddForm}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium bg-spruce text-on-spruce hover:bg-spruce-hover whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{isRu ? 'Добавить привычку' : 'Add habit'}</span>
          </button>
        </div>
      </div>

      {/* Habit selector tabs */}
      {habits.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {habits.map((h) => {
            const selected = activeHabit?.id === h.id && formMode !== 'add';
            const hStats = computeMonthHabitStats(entries, monthDate, h.id);
            return (
              <button
                key={h.id}
                type="button"
                onClick={() => {
                  setActiveHabitId(h.id);
                  setConfirmDeleteId(null);
                  if (formMode === 'add') setFormMode('closed');
                }}
                className={`px-3.5 py-2 rounded-lg border text-xs font-medium inline-flex items-center gap-2 whitespace-nowrap cursor-pointer ${
                  selected
                    ? 'bg-spruce-soft border-spruce/35 text-spruce'
                    : 'bg-surface border-line text-ink-secondary hover:text-ink hover:border-line-strong'
                }`}
              >
                <span className="truncate max-w-[180px]">{h.title}</span>
                <span className="font-mono tabular-nums text-[11px] opacity-80">
                  {hStats.done}
                  {dayUnit}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Editorial Habit Spotlight / Add or Edit Form */}
      <section className="paper-card rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-4 relative min-h-[210px] bg-surface-subtle">
          {!imgFailed ? (
            <img
              src="/src/assets/images/habit_still_mineral_1797806360999.jpg"
              alt={isRu ? 'Веточка эвкалипта в матовой керамической вазе' : 'Eucalyptus sprig in a matte mineral stoneware vase'}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover lg:absolute lg:inset-0"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center p-6 text-center text-xs text-ink-muted bg-gradient-to-br from-spruce-soft to-surface-subtle">
              {isRu
                ? 'Осознанные привычки — шаг за шагом каждый день.'
                : 'Deliberate habits, practiced calmly each day.'}
            </div>
          )}
        </div>

        <div className="lg:col-span-8 p-6 sm:p-7 flex flex-col justify-between">
          {formMode !== 'closed' ? (
            <form onSubmit={handleSave} className="space-y-4">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="font-serif text-[26px] font-semibold tracking-[-0.015em] text-ink leading-tight">
                  {formMode === 'edit'
                    ? isRu
                      ? 'Редактировать привычку'
                      : 'Edit habit'
                    : isRu
                      ? `Новая привычка на ${format(monthDate, 'LLLL', { locale: dateLocale })}`
                      : `Add a habit for ${format(monthDate, 'MMMM', { locale: dateLocale })}`}
                </h2>
                {habits.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setFormMode('closed')}
                    className="text-xs text-ink-muted hover:text-ink cursor-pointer"
                  >
                    {isRu ? 'Отмена' : 'Cancel'}
                  </button>
                )}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="habit-title" className="text-xs font-medium text-ink-secondary">
                  {isRu ? 'Название привычки' : 'Habit focus'}
                </label>
                <input
                  id="habit-title"
                  type="text"
                  required
                  value={draftTitle}
                  onChange={(e) => setDraftTitle(e.target.value)}
                  placeholder={
                    isRu
                      ? 'Например: Читать 20 минут, Йога, Медитация…'
                      : 'e.g., Read 20 minutes, Yoga, Meditation...'
                  }
                  className="w-full text-sm text-ink placeholder:text-ink-muted bg-canvas border border-line rounded-lg px-3.5 py-2.5 focus:bg-surface focus:border-spruce outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label htmlFor="habit-intention" className="text-xs font-medium text-ink-secondary">
                    {isRu ? 'Зачем это важно' : 'Why this matters'}
                  </label>
                  <input
                    id="habit-intention"
                    type="text"
                    value={draftIntention}
                    onChange={(e) => setDraftIntention(e.target.value)}
                    placeholder={
                      isRu
                        ? 'Какое спокойствие или рост это даёт…'
                        : 'What calm or growth this protects...'
                    }
                    className="w-full text-sm text-ink placeholder:text-ink-muted bg-canvas border border-line rounded-lg px-3.5 py-2 focus:bg-surface focus:border-spruce outline-none"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="habit-cue" className="text-xs font-medium text-ink-secondary">
                    {isRu ? 'Ежедневное напоминание' : 'Daily reminder cue'}
                  </label>
                  <input
                    id="habit-cue"
                    type="text"
                    value={draftCue}
                    onChange={(e) => setDraftCue(e.target.value)}
                    placeholder={
                      isRu
                        ? 'Например: Один вдох перед ответом'
                        : 'e.g., Pause one breath before answering'
                    }
                    className="w-full text-sm text-ink placeholder:text-ink-muted bg-canvas border border-line rounded-lg px-3.5 py-2 focus:bg-surface focus:border-spruce outline-none"
                  />
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="text-xs text-ink-muted">
                    {isRu ? 'Популярные идеи:' : 'Popular ideas:'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowIdeasModal(true)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-spruce hover:underline cursor-pointer"
                  >
                    <ListPlus className="w-3.5 h-3.5" />
                    <span>
                      {isRu
                        ? `Все идеи (${ALL_HABIT_SUGGESTIONS.length})`
                        : `All ideas (${ALL_HABIT_SUGGESTIONS.length})`}
                    </span>
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(formMode === 'add' ? unusedPresets : quickPresets).map((preset) => {
                    const title = isRu ? preset.titleRu : preset.titleEn;
                    const intention = isRu ? preset.intentionRu : preset.intentionEn;
                    const cue = isRu ? preset.cueRu : preset.cueEn;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          setDraftTitle(title);
                          setDraftIntention(intention);
                          setDraftCue(cue);
                        }}
                        className={`text-xs px-2.5 py-1.5 rounded-md border cursor-pointer ${
                          draftTitle === title
                            ? 'bg-spruce-soft border-spruce/30 text-spruce font-medium'
                            : 'bg-surface border-line text-ink-secondary hover:text-ink'
                        }`}
                      >
                        {title}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl text-sm font-medium bg-spruce text-on-spruce hover:bg-spruce-hover cursor-pointer"
                >
                  {formMode === 'edit'
                    ? isRu
                      ? 'Сохранить'
                      : 'Save changes'
                    : isRu
                      ? 'Добавить привычку'
                      : 'Add habit'}
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-2 min-w-0">
                  <p className="text-xs text-ink-muted">
                    {isRu ? 'Выбранная привычка' : 'Selected habit'}
                  </p>
                  <h2 className="font-serif text-2xl sm:text-3xl font-medium text-ink leading-tight">
                    {activeHabit?.title || (isRu ? 'Привычка не выбрана' : 'No habit chosen yet')}
                  </h2>
                </div>

                {activeHabit && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={openEditForm}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-surface-subtle text-ink-secondary hover:text-ink whitespace-nowrap cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>{isRu ? 'Изменить' : 'Edit'}</span>
                    </button>

                    {confirmDeleteId === activeHabit.id ? (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleConfirmDelete(activeHabit.id)}
                          className="px-2.5 py-1.5 rounded-xl text-xs font-medium bg-rose-muted text-on-rose hover:opacity-90 cursor-pointer whitespace-nowrap"
                        >
                          {isRu ? 'Удалить' : 'Remove'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-1.5 text-xs text-ink-muted hover:text-ink cursor-pointer"
                        >
                          {isRu ? 'Отмена' : 'Cancel'}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(activeHabit.id)}
                        className="p-1.5 rounded-lg text-ink-muted hover:text-rose-muted hover:bg-rose-soft cursor-pointer"
                        aria-label={
                          isRu ? `Удалить ${activeHabit.title}` : `Remove ${activeHabit.title}`
                        }
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                )}
              </div>

              {activeHabit?.intention && (
                <p className="text-sm text-ink-secondary leading-relaxed max-w-2xl">
                  {activeHabit.intention}
                </p>
              )}

              {activeHabit?.cue && (
                <p className="text-xs text-ink-muted pt-3 border-t border-line">
                  {isRu ? 'Напоминание: ' : 'Daily cue: '}
                  <span className="text-ink-secondary">{activeHabit.cue}</span>
                </p>
              )}
            </div>
          )}
        </div>
      </section>

      {activeHabit && stats && (
        <>
          {/* 4-column summary strip */}
          <section className="grid grid-cols-2 lg:grid-cols-4 paper-card rounded-2xl overflow-hidden">
            <div className="p-5 border-b border-r lg:border-b-0 border-line">
              <p className="text-xs text-ink-muted">{isRu ? 'Дней выполнено' : 'Days held steady'}</p>
              <p className="text-2xl font-mono font-medium tabular-nums text-spruce mt-1.5">
                {stats.done}
              </p>
              <p className="text-xs text-ink-muted mt-1 font-mono tabular-nums">
                {isRu ? `из ${stats.daysElapsed} прошедших` : `of ${stats.daysElapsed} elapsed`}
              </p>
            </div>
            <div className="p-5 border-b lg:border-b-0 lg:border-r border-line">
              <p className="text-xs text-ink-muted">{isRu ? 'Срывы' : 'Slipped days'}</p>
              <p className="text-2xl font-mono font-medium tabular-nums text-ink mt-1.5">
                {stats.slipped}
              </p>
              <p className="text-xs text-ink-muted mt-1 font-mono tabular-nums">
                {isRu ? `не отмечено: ${stats.unmarked}` : `${stats.unmarked} unmarked`}
              </p>
            </div>
            <div className="p-5 border-r border-line">
              <p className="text-xs text-ink-muted">{isRu ? 'Текущая серия' : 'Current streak'}</p>
              <p className="text-2xl font-mono font-medium tabular-nums text-ink mt-1.5">
                {stats.currentStreak}
                {dayUnit}
              </p>
              <p className="text-xs text-ink-muted mt-1 font-mono tabular-nums">
                {isRu ? `Лучшая: ${stats.bestStreak}д` : `Best ${stats.bestStreak}d`}
              </p>
            </div>
            <div className="p-5">
              <p className="text-xs text-ink-muted">{isRu ? 'Стабильность' : 'Adherence'}</p>
              <p className="text-2xl font-mono font-medium tabular-nums text-ink mt-1.5">
                {stats.done + stats.slipped > 0 ? `${stats.adherencePercent}%` : '—'}
              </p>
              <p className="text-xs text-ink-muted mt-1">
                {isRu ? 'Отмеченные дни' : 'Tracked days'}
              </p>
            </div>
          </section>

          {/* Calendar + Selected Day Detail */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            <section className="lg:col-span-8 paper-card rounded-2xl p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-serif text-[26px] font-semibold tracking-[-0.015em] text-ink leading-tight">{activeHabit.title}</h2>
                <div className="flex items-center gap-4 text-xs text-ink-muted">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-spruce" />
                    {isRu ? 'Удержано' : 'Held steady'}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-rose-muted" />
                    {isRu ? 'Срыв' : 'Slipped'}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-surface-subtle border border-line" />
                    {isRu ? 'Пусто' : 'Unmarked'}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-7 gap-1.5 text-center">
                {weekdays.map((day) => (
                  <div key={day} className="text-[11px] font-medium text-ink-muted py-1">
                    {day}
                  </div>
                ))}

                {calendarDates.map((dateObj) => {
                  const key = toDateKey(dateObj);
                  const inMonth = isSameMonth(dateObj, monthDate);
                  const isSelected = key === selectedDayKey;
                  const isTodayCell = key === todayKey;
                  const status = getDayHabitLog(entries[key], activeHabit.id).status;

                  let cellStyle =
                    'bg-canvas text-ink-secondary border-line hover:border-line-strong';
                  if (!inMonth) {
                    cellStyle = 'bg-transparent text-ink-muted/40 border-transparent';
                  } else if (status === 'done') {
                    cellStyle = 'bg-spruce text-on-spruce border-spruce';
                  } else if (status === 'slipped') {
                    cellStyle = 'bg-rose-soft text-rose-muted border-rose-muted/40';
                  }

                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        setSelectedDayKey(key);
                        if (!inMonth) onChangeMonth(dateObj);
                      }}
                      aria-label={`${formatDayLabel(key)}: ${status}`}
                      className={`aspect-square rounded-lg border flex flex-col items-center justify-center gap-0.5 cursor-pointer relative ${cellStyle} ${
                        isSelected ? 'ring-2 ring-spruce ring-offset-1' : ''
                      }`}
                    >
                      <span
                        className={`text-xs font-mono tabular-nums ${
                          isTodayCell ? 'font-semibold underline underline-offset-2' : ''
                        }`}
                      >
                        {format(dateObj, 'd')}
                      </span>
                      {inMonth && status === 'done' && (
                        <Check className="w-3 h-3 opacity-90" strokeWidth={2.5} />
                      )}
                      {inMonth && status === 'slipped' && (
                        <X className="w-3 h-3 opacity-90" strokeWidth={2.5} />
                      )}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Selected Day Editor */}
            <section className="lg:col-span-4 paper-card rounded-2xl p-6 space-y-5">
              <div className="space-y-1">
                <p className="text-xs text-ink-muted font-mono tabular-nums">
                  {isRu ? 'Выбранный день' : 'Selected day'}
                </p>
                <h3 className="font-serif text-lg font-medium text-ink capitalize">
                  {formatDayLabel(selectedDayKey)}
                </h3>
              </div>

              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    const next = selectedLog.status === 'done' ? 'unmarked' : 'done';
                    if (next === 'done') playClickSound();
                    else playUncheckSound();
                    onSetDayHabit(selectedDayKey, activeHabit.id, next);
                  }}
                  className={`w-full py-2.5 px-3.5 rounded-xl border text-sm font-medium flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] ${
                    selectedLog.status === 'done'
                      ? 'bg-spruce text-on-spruce border-spruce'
                      : 'bg-surface border-line text-ink hover:border-spruce'
                  }`}
                >
                  <Check className="w-4 h-4" />
                  <span>{isRu ? 'Удержано' : 'Held steady'}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onSetDayHabit(
                      selectedDayKey,
                      activeHabit.id,
                      selectedLog.status === 'slipped' ? 'unmarked' : 'slipped'
                    )
                  }
                  className={`w-full py-2.5 px-3.5 rounded-lg border text-sm font-medium flex items-center justify-center gap-2 cursor-pointer ${
                    selectedLog.status === 'slipped'
                      ? 'bg-rose-soft text-rose-muted border-rose-muted/40'
                      : 'bg-surface border-line text-ink hover:border-rose-muted/40'
                  }`}
                >
                  <X className="w-4 h-4" />
                  <span>{isRu ? 'Сегодня срыв' : 'Slipped today'}</span>
                </button>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="selected-habit-note"
                  className="text-xs font-medium text-ink-secondary"
                >
                  {isRu ? 'Заметка к дню' : 'Daily reflection'}
                </label>
                <textarea
                  id="selected-habit-note"
                  rows={4}
                  value={selectedLog.note}
                  onChange={(e) =>
                    onSetDayHabit(selectedDayKey, activeHabit.id, selectedLog.status, e.target.value)
                  }
                  placeholder={
                    isRu
                      ? 'Что помогло удержаться или что спровоцировало срыв?'
                      : 'What triggered a slip or helped you stay grounded?'
                  }
                  className="w-full text-sm text-ink placeholder:text-ink-muted bg-canvas border border-line rounded-lg p-3 resize-y focus:bg-surface focus:border-spruce outline-none"
                />
              </div>

              <div className="pt-3 border-t border-line">
                <button
                  type="button"
                  onClick={() => onJumpToDay(selectedDayKey)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-spruce hover:underline cursor-pointer"
                >
                  <span>{isRu ? 'Открыть страницу дня' : 'Open full diary page'}</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </section>
          </div>

          {/* Overview Table */}
          {habits.length > 1 && (
            <section className="paper-card rounded-2xl overflow-hidden">
              <div className="px-6 py-4 border-b border-line flex items-baseline justify-between gap-2">
                <h2 className="font-serif text-[26px] font-semibold tracking-[-0.015em] text-ink leading-tight">
                  {isRu ? 'Все привычки месяца' : 'All habits this month'}
                </h2>
                <span className="text-xs text-ink-muted font-mono tabular-nums">
                  {isRu ? `всего: ${habits.length}` : `${habits.length} total`}
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-line text-xs text-ink-muted font-medium">
                      <th className="py-3 pl-6 pr-3 font-medium">
                        {isRu ? 'Привычка' : 'Habit'}
                      </th>
                      <th className="py-3 px-3 font-medium text-right">
                        {isRu ? 'Удержано' : 'Held steady'}
                      </th>
                      <th className="py-3 px-3 font-medium text-right">
                        {isRu ? 'Срывы' : 'Slipped'}
                      </th>
                      <th className="py-3 px-3 font-medium text-right hidden sm:table-cell">
                        {isRu ? 'Серия' : 'Streak'}
                      </th>
                      <th className="py-3 pl-3 pr-6 font-medium text-right">
                        {isRu ? 'Стабильность' : 'Adherence'}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {habits.map((h) => {
                      const hs = computeMonthHabitStats(entries, monthDate, h.id);
                      const isActive = h.id === activeHabit.id;
                      return (
                        <tr
                          key={h.id}
                          onClick={() => setActiveHabitId(h.id)}
                          className={`cursor-pointer hover:bg-canvas/70 ${
                            isActive ? 'bg-spruce-soft/40' : ''
                          }`}
                        >
                          <td className="py-3.5 pl-6 pr-3 text-sm font-medium text-ink">
                            {h.title}
                          </td>
                          <td className="py-3.5 px-3 text-xs font-mono tabular-nums text-spruce text-right whitespace-nowrap">
                            {hs.done}
                          </td>
                          <td className="py-3.5 px-3 text-xs font-mono tabular-nums text-ink-secondary text-right whitespace-nowrap">
                            {hs.slipped}
                          </td>
                          <td className="py-3.5 px-3 text-xs font-mono tabular-nums text-ink-muted text-right hidden sm:table-cell whitespace-nowrap">
                            {hs.currentStreak}
                            {dayUnit}
                          </td>
                          <td className="py-3.5 pl-3 pr-6 text-xs font-mono tabular-nums text-ink text-right whitespace-nowrap">
                            {hs.done + hs.slipped > 0 ? `${hs.adherencePercent}%` : '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </>
      )}
      <HabitSuggestionsModal
        open={showIdeasModal}
        existingHabits={habits}
        onAddSuggestion={handleAddSuggestion}
        onClose={() => setShowIdeasModal(false)}
      />
    </div>
  );
}
