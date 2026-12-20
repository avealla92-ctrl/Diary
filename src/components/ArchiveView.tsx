import { useMemo, useState } from 'react';
import { format, parseISO } from 'date-fns';
import { ArrowUpRight, Search } from 'lucide-react';
import { DayEntry } from '../types/diary';
import { countFilledGratitudes } from '../utils/storage';
import { getFeelingLabel } from '../data/feelingsCatalog';
import { localizeMood, useLanguage } from '../i18n/LanguageContext';

interface ArchiveViewProps {
  entries: Record<string, DayEntry>;
  onJumpToDay: (dateKey: string) => void;
}

type ArchiveFilter = 'all' | 'high' | 'low' | 'slipped';

function getHabitCounts(entry: DayEntry): { done: number; slipped: number; notes: string[] } {
  const logs = Object.values(entry.habitLogs ?? {});
  let done = 0;
  let slipped = 0;
  const notes: string[] = [];
  for (const log of logs) {
    if (log.status === 'done') done += 1;
    else if (log.status === 'slipped') slipped += 1;
    if (log.note.trim()) notes.push(log.note.trim());
  }
  return { done, slipped, notes };
}

function getHourlyCounts(entry: DayEntry): {
  feelingHours: number;
  thoughtHours: number;
  feelingIds: string[];
  thoughtTexts: string[];
} {
  const feelingIds: string[] = [];
  let feelingHours = 0;
  Object.values(entry.hourlyFeelings ?? {}).forEach((slot) => {
    if (slot && Array.isArray(slot.feelings) && slot.feelings.length > 0) {
      feelingHours += 1;
      feelingIds.push(...slot.feelings);
    }
  });
  const thoughtTexts = Object.values(entry.hourlyThoughts ?? {}).filter(
    (t) => typeof t === 'string' && t.trim().length > 0
  );
  return { feelingHours, thoughtHours: thoughtTexts.length, feelingIds, thoughtTexts };
}

export function ArchiveView({ entries, onJumpToDay }: ArchiveViewProps) {
  const { lang, dateLocale, isRu } = useLanguage();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<ArchiveFilter>('all');

  const sortedEntries = useMemo(() => {
    return Object.values(entries)
      .filter((entry) => {
        const { done, slipped, notes } = getHabitCounts(entry);
        const { feelingHours, thoughtHours } = getHourlyCounts(entry);
        const hasContent =
          entry.mood !== null ||
          entry.tasks.length > 0 ||
          entry.communications.length > 0 ||
          entry.journalNote.trim().length > 0 ||
          notes.length > 0 ||
          countFilledGratitudes(entry) > 0 ||
          done > 0 ||
          slipped > 0 ||
          feelingHours > 0 ||
          thoughtHours > 0;
        return hasContent;
      })
      .sort((a, b) => (a.date < b.date ? 1 : -1));
  }, [entries]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sortedEntries.filter((entry) => {
      const { slipped, notes } = getHabitCounts(entry);
      const { feelingIds, thoughtTexts } = getHourlyCounts(entry);
      if (filter === 'high' && (entry.mood === null || entry.mood < 4)) return false;
      if (filter === 'low' && (entry.mood === null || entry.mood > 2)) return false;
      if (filter === 'slipped' && slipped === 0) return false;

      if (!q) return true;
      return (
        entry.date.includes(q) ||
        entry.journalNote.toLowerCase().includes(q) ||
        notes.some((n) => n.toLowerCase().includes(q)) ||
        entry.tasks.some((t) => t.text.toLowerCase().includes(q)) ||
        entry.gratitudes.some((g) => g.toLowerCase().includes(q)) ||
        feelingIds.some((id) => getFeelingLabel(id, lang).toLowerCase().includes(q)) ||
        thoughtTexts.some((t) => t.toLowerCase().includes(q)) ||
        entry.communications.some(
          (c) =>
            c.personName.toLowerCase().includes(q) ||
            c.note.toLowerCase().includes(q) ||
            (c.feelingsDuring ?? []).some((id) => getFeelingLabel(id, lang).toLowerCase().includes(q)) ||
            (c.feelingsAfter ?? []).some((id) => getFeelingLabel(id, lang).toLowerCase().includes(q))
        )
      );
    });
  }, [sortedEntries, search, filter, lang]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-line">
        <div>
          <p className="text-xs text-ink-muted font-mono tabular-nums">
            {isRu
              ? `Сохранено страниц: ${sortedEntries.length}`
              : `${sortedEntries.length} saved ${sortedEntries.length === 1 ? 'page' : 'pages'}`}
          </p>
          <h1 className="font-serif text-[38px] sm:text-[44px] font-semibold tracking-[-0.02em] text-ink mt-1 leading-[1.08]">
            {isRu ? 'Архив' : 'Archive'}
          </h1>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-3.5 h-3.5 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              isRu
                ? 'Поиск по заметкам, чувствам, мыслям…'
                : 'Search notes, feelings, thoughts…'
            }
            className="w-full text-sm text-ink placeholder:text-ink-muted paper-card rounded-xl pl-9 pr-3 py-2 focus:border-spruce outline-none"
          />
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 paper-card rounded-xl w-fit">
        {(
          [
            { id: 'all', label: isRu ? 'Все дни' : 'All pages' },
            { id: 'high', label: isRu ? 'Хорошее настроение (4–5)' : 'Good mood (4–5)' },
            { id: 'low', label: isRu ? 'Низкое настроение (1–2)' : 'Low mood (1–2)' },
            { id: 'slipped', label: isRu ? 'Срыв привычки' : 'Habit slipped' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer ${
              filter === tab.id
                ? 'bg-spruce-soft text-spruce'
                : 'text-ink-secondary hover:text-ink'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="paper-card rounded-2xl p-10 text-center space-y-2">
          <p className="font-serif text-2xl font-semibold text-ink">
            {sortedEntries.length === 0
              ? isRu
                ? 'Архив пока пуст'
                : 'Your archive is empty'
              : isRu
                ? 'Нет подходящих страниц'
                : 'No matching pages'}
          </p>
          <p className="text-sm text-ink-secondary">
            {sortedEntries.length === 0
              ? isRu
                ? 'Начните заполнять дневник дня, почасовку чувств или мыслей — все дни появятся здесь.'
                : 'Start writing in your daily diary, hourly feelings, or thoughts — every day will appear here.'
              : isRu
                ? 'Попробуйте очистить поиск или выбрать другой фильтр.'
                : 'Try clearing your search or switching to another filter.'}
          </p>
        </div>
      ) : (
        <section className="paper-card rounded-2xl divide-y divide-line overflow-hidden">
          {filtered.map((entry) => {
            const parsed = parseISO(entry.date);
            const completedTasks = entry.tasks.filter((t) => t.completed).length;
            const gratitudesCount = countFilledGratitudes(entry);
            const { done, slipped, notes } = getHabitCounts(entry);
            const { feelingHours, thoughtHours, thoughtTexts } = getHourlyCounts(entry);
            const snippet =
              entry.journalNote.trim() ||
              thoughtTexts[0] ||
              entry.gratitudes.find((g) => g.trim()) ||
              notes[0] ||
              '';
            const moodTone =
              entry.mood !== null && entry.mood >= 4
                ? 'text-spruce'
                : entry.mood !== null && entry.mood <= 2
                  ? 'text-rose-muted'
                  : 'text-ink-muted';

            const statsParts: string[] = [];
            if (entry.tasks.length > 0) {
              statsParts.push(
                isRu
                  ? `Задачи ${completedTasks}/${entry.tasks.length}`
                  : `Tasks ${completedTasks}/${entry.tasks.length}`
              );
            }
            if (gratitudesCount > 0) {
              statsParts.push(
                isRu ? `Благодарности ${gratitudesCount}/5` : `Gratitudes ${gratitudesCount}/5`
              );
            }
            if (done > 0 || slipped > 0) {
              statsParts.push(
                isRu
                  ? `Привычки: ${done}${slipped > 0 ? `, срыв ${slipped}` : ''}`
                  : `Habits ${done} steady${slipped > 0 ? `, ${slipped} slipped` : ''}`
              );
            }
            if (feelingHours > 0) {
              statsParts.push(isRu ? `Чувства: ${feelingHours} ч` : `Feelings ${feelingHours}h`);
            }
            if (thoughtHours > 0) {
              statsParts.push(isRu ? `Мысли: ${thoughtHours} ч` : `Thoughts ${thoughtHours}h`);
            }
            if (entry.communications.length > 0) {
              statsParts.push(entry.communications.map((c) => c.personName).join(', '));
            }

            return (
              <button
                key={entry.date}
                type="button"
                onClick={() => onJumpToDay(entry.date)}
                className="w-full text-left p-5 sm:px-6 flex flex-col sm:flex-row sm:items-start justify-between gap-4 hover:bg-canvas/70 cursor-pointer group"
              >
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                    <span className="font-serif text-[22px] font-semibold text-ink group-hover:text-spruce capitalize leading-tight">
                      {format(parsed, isRu ? 'EEEE, d MMMM yyyy' : 'EEEE, MMMM d, yyyy', {
                        locale: dateLocale,
                      })}
                    </span>
                    {entry.mood !== null && (
                      <span className={`text-xs font-medium ${moodTone}`}>
                        <span className="font-mono tabular-nums">{entry.mood}/5</span>{' '}
                        {localizeMood(entry.mood, lang)}
                      </span>
                    )}
                  </div>

                  {statsParts.length > 0 && (
                    <p className="text-xs text-ink-muted font-mono tabular-nums">
                      {statsParts.join(' · ')}
                    </p>
                  )}

                  {snippet && (
                    <p className="text-sm text-ink-secondary line-clamp-2 leading-relaxed pt-0.5">
                      {snippet}
                    </p>
                  )}
                </div>

                <ArrowUpRight className="w-4 h-4 text-ink-muted group-hover:text-spruce shrink-0 mt-1 hidden sm:block" />
              </button>
            );
          })}
        </section>
      )}
    </div>
  );
}
