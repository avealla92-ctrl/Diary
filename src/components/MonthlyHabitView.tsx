import { useEffect, useState } from 'react';
import { addMonths, format, isSameMonth, subMonths } from 'date-fns';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  X,
  ArrowUpRight,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { DayEntry, HabitStatus, MonthlyHabit } from '../types/diary';
import { HABIT_PRESETS, toDateKey, toMonthKey } from '../data/seedData';
import {
  computeMonthHabitStats,
  formatLongDate,
  getDayHabitLog,
  getMonthCalendarDates,
  makeId,
} from '../utils/storage';
import { playClickSound, playUncheckSound } from '../utils/feedback';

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

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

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
  const monthKey = toMonthKey(monthDate);
  const todayKey = toDateKey(new Date());
  const calendarDates = getMonthCalendarDates(monthDate);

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
  const [imgFailed, setImgFailed] = useState(false);

  // Keep activeHabitId valid when switching months or adding/removing habits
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

  const unusedPresets = HABIT_PRESETS.filter(
    (p) => !habits.some((h) => h.title.toLowerCase() === p.title.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-line">
        <div>
          <p className="text-xs text-ink-muted font-mono tabular-nums">
            {habits.length} {habits.length === 1 ? 'habit' : 'habits'} tracked
          </p>
          <h1 className="font-serif text-3xl sm:text-[34px] font-medium tracking-tight text-ink mt-1 leading-tight">
            {format(monthDate, 'MMMM yyyy')}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <div className="flex items-center bg-surface border border-line rounded-lg p-0.5">
            <button
              type="button"
              onClick={() => handleMonthSwitch(subMonths(monthDate, 1))}
              className="p-2 rounded-md text-ink-secondary hover:text-ink hover:bg-surface-subtle cursor-pointer"
              aria-label="Previous month"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-3 text-xs font-mono tabular-nums text-ink whitespace-nowrap">
              {format(monthDate, 'MMM yyyy')}
            </span>
            <button
              type="button"
              onClick={() => handleMonthSwitch(addMonths(monthDate, 1))}
              className="p-2 rounded-md text-ink-secondary hover:text-ink hover:bg-surface-subtle cursor-pointer"
              aria-label="Next month"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={openAddForm}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-spruce text-white hover:bg-spruce-hover whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add habit</span>
          </button>
        </div>
      </div>

      {/* Habit selector tabs (when 1+ habits exist) */}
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
                  {hStats.done}d
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Editorial Habit Spotlight / Add or Edit Form */}
      <section className="bg-surface border border-line rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-4 relative min-h-[190px] bg-surface-subtle">
          {!imgFailed ? (
            <img
              src="/src/assets/images/habit_month_still_1797778391285.jpg"
              alt="Eucalyptus sprig in a matte stoneware vase"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover lg:absolute lg:inset-0"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center p-6 text-center text-xs text-ink-muted bg-gradient-to-br from-spruce-soft to-surface-subtle">
              Deliberate habits, practiced calmly each day.
            </div>
          )}
        </div>

        <div className="lg:col-span-8 p-6 sm:p-7 flex flex-col justify-between">
          {formMode !== 'closed' ? (
            <form onSubmit={handleSave} className="space-y-4">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="font-serif text-xl font-medium text-ink">
                  {formMode === 'edit'
                    ? 'Edit habit'
                    : `Add a habit for ${format(monthDate, 'MMMM')}`}
                </h2>
                {habits.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setFormMode('closed')}
                    className="text-xs text-ink-muted hover:text-ink cursor-pointer"
                  >
                    Cancel
                  </button>
                )}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="habit-title" className="text-xs font-medium text-ink-secondary">
                  Habit focus
                </label>
                <input
                  id="habit-title"
                  type="text"
                  required
                  value={draftTitle}
                  onChange={(e) => setDraftTitle(e.target.value)}
                  placeholder="e.g., Don't over share, Read 20 pages, No caffeine after 2 pm"
                  className="w-full text-sm text-ink placeholder:text-ink-muted bg-canvas border border-line rounded-lg px-3.5 py-2.5 focus:bg-surface focus:border-spruce outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label htmlFor="habit-intention" className="text-xs font-medium text-ink-secondary">
                    Why this matters
                  </label>
                  <input
                    id="habit-intention"
                    type="text"
                    value={draftIntention}
                    onChange={(e) => setDraftIntention(e.target.value)}
                    placeholder="What calm or growth this protects..."
                    className="w-full text-sm text-ink placeholder:text-ink-muted bg-canvas border border-line rounded-lg px-3.5 py-2 focus:bg-surface focus:border-spruce outline-none"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="habit-cue" className="text-xs font-medium text-ink-secondary">
                    Daily reminder cue
                  </label>
                  <input
                    id="habit-cue"
                    type="text"
                    value={draftCue}
                    onChange={(e) => setDraftCue(e.target.value)}
                    placeholder="e.g., Pause one breath before answering"
                    className="w-full text-sm text-ink placeholder:text-ink-muted bg-canvas border border-line rounded-lg px-3.5 py-2 focus:bg-surface focus:border-spruce outline-none"
                  />
                </div>
              </div>

              {(unusedPresets.length > 0 || formMode === 'edit') && (
                <div className="space-y-2 pt-1">
                  <span className="text-xs text-ink-muted block">Or start from an example:</span>
                  <div className="flex flex-wrap gap-1.5">
                    {(formMode === 'add' ? unusedPresets : HABIT_PRESETS).map((preset) => (
                      <button
                        key={preset.title}
                        type="button"
                        onClick={() => {
                          setDraftTitle(preset.title);
                          setDraftIntention(preset.intention);
                          setDraftCue(preset.cue);
                        }}
                        className={`text-xs px-2.5 py-1.5 rounded-md border cursor-pointer ${
                          draftTitle === preset.title
                            ? 'bg-spruce-soft border-spruce/30 text-spruce font-medium'
                            : 'bg-surface border-line text-ink-secondary hover:text-ink'
                        }`}
                      >
                        {preset.title}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg text-sm font-medium bg-spruce text-white hover:bg-spruce-hover cursor-pointer"
                >
                  {formMode === 'edit' ? 'Save changes' : 'Add habit'}
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-2 min-w-0">
                  <p className="text-xs text-ink-muted">Selected habit</p>
                  <h2 className="font-serif text-2xl sm:text-3xl font-medium text-ink leading-tight">
                    {activeHabit?.title || 'No habit chosen yet'}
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
                      <span>Edit</span>
                    </button>

                    {confirmDeleteId === activeHabit.id ? (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleConfirmDelete(activeHabit.id)}
                          className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-rose-muted text-white hover:opacity-90 cursor-pointer whitespace-nowrap"
                        >
                          Remove
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-1.5 text-xs text-ink-muted hover:text-ink cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(activeHabit.id)}
                        className="p-1.5 rounded-lg text-ink-muted hover:text-rose-muted hover:bg-rose-soft cursor-pointer"
                        aria-label={`Remove ${activeHabit.title}`}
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
                  Daily cue: <span className="text-ink-secondary">{activeHabit.cue}</span>
                </p>
              )}
            </div>
          )}
        </div>
      </section>

      {activeHabit && stats && (
        <>
          {/* 4-column summary strip for selected habit */}
          <section className="grid grid-cols-2 lg:grid-cols-4 bg-surface border border-line rounded-xl overflow-hidden">
            <div className="p-5 border-b border-r lg:border-b-0 border-line">
              <p className="text-xs text-ink-muted">Days held steady</p>
              <p className="text-2xl font-mono font-medium tabular-nums text-spruce mt-1.5">
                {stats.done}
              </p>
              <p className="text-xs text-ink-muted mt-1 font-mono tabular-nums">
                of {stats.daysElapsed} elapsed
              </p>
            </div>
            <div className="p-5 border-b lg:border-b-0 lg:border-r border-line">
              <p className="text-xs text-ink-muted">Slipped days</p>
              <p className="text-2xl font-mono font-medium tabular-nums text-ink mt-1.5">
                {stats.slipped}
              </p>
              <p className="text-xs text-ink-muted mt-1 font-mono tabular-nums">
                {stats.unmarked} unmarked
              </p>
            </div>
            <div className="p-5 border-r border-line">
              <p className="text-xs text-ink-muted">Current streak</p>
              <p className="text-2xl font-mono font-medium tabular-nums text-ink mt-1.5">
                {stats.currentStreak}d
              </p>
              <p className="text-xs text-ink-muted mt-1 font-mono tabular-nums">
                Best {stats.bestStreak}d
              </p>
            </div>
            <div className="p-5">
              <p className="text-xs text-ink-muted">Adherence</p>
              <p className="text-2xl font-mono font-medium tabular-nums text-ink mt-1.5">
                {stats.done + stats.slipped > 0 ? `${stats.adherencePercent}%` : '—'}
              </p>
              <p className="text-xs text-ink-muted mt-1">Tracked days</p>
            </div>
          </section>

          {/* Calendar + Selected Day Detail */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <section className="lg:col-span-8 bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-serif text-xl font-medium text-ink">
                  {activeHabit.title}
                </h2>
                <div className="flex items-center gap-4 text-xs text-ink-muted">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-spruce" />
                    Held steady
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-rose-muted" />
                    Slipped
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-surface-subtle border border-line" />
                    Unmarked
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-7 gap-1.5 text-center">
                {WEEKDAYS.map((day) => (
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

                  let cellStyle = 'bg-canvas text-ink-secondary border-line hover:border-line-strong';
                  if (!inMonth) {
                    cellStyle = 'bg-transparent text-ink-muted/40 border-transparent';
                  } else if (status === 'done') {
                    cellStyle = 'bg-spruce text-white border-spruce';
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
                      aria-label={`${formatLongDate(key)}: ${
                        status === 'done' ? 'Held steady' : status === 'slipped' ? 'Slipped' : 'Unmarked'
                      }`}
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
            <section className="lg:col-span-4 bg-surface border border-line rounded-xl p-6 space-y-5">
              <div className="space-y-1">
                <p className="text-xs text-ink-muted font-mono tabular-nums">Selected day</p>
                <h3 className="font-serif text-lg font-medium text-ink">
                  {formatLongDate(selectedDayKey)}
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
                  className={`w-full py-2.5 px-3.5 rounded-lg border text-sm font-medium flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] ${
                    selectedLog.status === 'done'
                      ? 'bg-spruce text-white border-spruce'
                      : 'bg-surface border-line text-ink hover:border-spruce'
                  }`}
                >
                  <Check className="w-4 h-4" />
                  <span>Held steady</span>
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
                  <span>Slipped today</span>
                </button>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="selected-habit-note"
                  className="text-xs font-medium text-ink-secondary"
                >
                  Daily reflection
                </label>
                <textarea
                  id="selected-habit-note"
                  rows={4}
                  value={selectedLog.note}
                  onChange={(e) =>
                    onSetDayHabit(selectedDayKey, activeHabit.id, selectedLog.status, e.target.value)
                  }
                  placeholder="What triggered a slip or helped you stay grounded?"
                  className="w-full text-sm text-ink placeholder:text-ink-muted bg-canvas border border-line rounded-lg p-3 resize-y focus:bg-surface focus:border-spruce outline-none"
                />
              </div>

              <div className="pt-3 border-t border-line">
                <button
                  type="button"
                  onClick={() => onJumpToDay(selectedDayKey)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-spruce hover:underline cursor-pointer"
                >
                  <span>Open full diary page</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </section>
          </div>

          {/* All Habits Overview Table when 2+ habits exist */}
          {habits.length > 1 && (
            <section className="bg-surface border border-line rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-line flex items-baseline justify-between gap-2">
                <h2 className="font-serif text-xl font-medium text-ink">All habits this month</h2>
                <span className="text-xs text-ink-muted font-mono tabular-nums">
                  {habits.length} total
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-line text-xs text-ink-muted font-medium">
                      <th className="py-3 pl-6 pr-3 font-medium">Habit</th>
                      <th className="py-3 px-3 font-medium text-right">Held steady</th>
                      <th className="py-3 px-3 font-medium text-right">Slipped</th>
                      <th className="py-3 px-3 font-medium text-right hidden sm:table-cell">
                        Streak
                      </th>
                      <th className="py-3 pl-3 pr-6 font-medium text-right">Adherence</th>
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
                            {hs.currentStreak}d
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
    </div>
  );
}
