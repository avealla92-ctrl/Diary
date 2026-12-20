import { useMemo, useState } from 'react';
import { format, parseISO } from 'date-fns';
import { Search, ArrowUpRight } from 'lucide-react';
import { DayEntry } from '../types/diary';
import { countFilledGratitudes, getMoodLabel } from '../utils/storage';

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

export function ArchiveView({ entries, onJumpToDay }: ArchiveViewProps) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<ArchiveFilter>('all');

  const sortedEntries = useMemo(() => {
    return Object.values(entries)
      .filter((entry) => {
        const { done, slipped, notes } = getHabitCounts(entry);
        const hasContent =
          entry.mood !== null ||
          entry.tasks.length > 0 ||
          entry.communications.length > 0 ||
          entry.journalNote.trim().length > 0 ||
          notes.length > 0 ||
          countFilledGratitudes(entry) > 0 ||
          done > 0 ||
          slipped > 0;
        return hasContent;
      })
      .sort((a, b) => (a.date < b.date ? 1 : -1));
  }, [entries]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sortedEntries.filter((entry) => {
      const { slipped, notes } = getHabitCounts(entry);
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
        entry.communications.some(
          (c) => c.personName.toLowerCase().includes(q) || c.note.toLowerCase().includes(q)
        )
      );
    });
  }, [sortedEntries, search, filter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-line">
        <div>
          <p className="text-xs text-ink-muted font-mono tabular-nums">
            {sortedEntries.length} saved {sortedEntries.length === 1 ? 'page' : 'pages'}
          </p>
          <h1 className="font-serif text-3xl sm:text-[34px] font-medium tracking-tight text-ink mt-1 leading-tight">
            Archive
          </h1>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-3.5 h-3.5 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search notes, gratitudes, people..."
            className="w-full text-sm text-ink placeholder:text-ink-muted bg-surface border border-line rounded-lg pl-9 pr-3 py-2 focus:border-spruce outline-none"
          />
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-surface border border-line rounded-lg w-fit">
        {(
          [
            { id: 'all', label: 'All pages' },
            { id: 'high', label: 'Good mood (4–5)' },
            { id: 'low', label: 'Low mood (1–2)' },
            { id: 'slipped', label: 'Habit slipped' },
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
        <div className="bg-surface border border-line rounded-xl p-10 text-center space-y-2">
          <p className="font-serif text-xl text-ink">No matching pages</p>
          <p className="text-sm text-ink-secondary">
            Try clearing your search or switching to another filter.
          </p>
        </div>
      ) : (
        <section className="bg-surface border border-line rounded-xl divide-y divide-line overflow-hidden">
          {filtered.map((entry) => {
            const parsed = parseISO(entry.date);
            const completedTasks = entry.tasks.filter((t) => t.completed).length;
            const gratitudesCount = countFilledGratitudes(entry);
            const { done, slipped, notes } = getHabitCounts(entry);
            const snippet =
              entry.journalNote.trim() ||
              entry.gratitudes.find((g) => g.trim()) ||
              notes[0] ||
              '';
            const moodTone =
              entry.mood !== null && entry.mood >= 4
                ? 'text-spruce'
                : entry.mood !== null && entry.mood <= 2
                  ? 'text-rose-muted'
                  : 'text-ink-muted';

            return (
              <button
                key={entry.date}
                type="button"
                onClick={() => onJumpToDay(entry.date)}
                className="w-full text-left p-5 sm:px-6 flex flex-col sm:flex-row sm:items-start justify-between gap-4 hover:bg-canvas/70 cursor-pointer group"
              >
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                    <span className="font-serif text-lg font-medium text-ink group-hover:text-spruce">
                      {format(parsed, 'EEEE, MMMM d, yyyy')}
                    </span>
                    {entry.mood !== null && (
                      <span className={`text-xs font-medium ${moodTone}`}>
                        <span className="font-mono tabular-nums">{entry.mood}/5</span>{' '}
                        {getMoodLabel(entry.mood)}
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-ink-muted font-mono tabular-nums">
                    Tasks {completedTasks}/{entry.tasks.length} · Gratitudes {gratitudesCount}/5
                    {(done > 0 || slipped > 0) &&
                      ` · Habits ${done} steady${slipped > 0 ? `, ${slipped} slipped` : ''}`}
                    {entry.communications.length > 0 &&
                      ` · ${entry.communications.map((c) => c.personName).join(', ')}`}
                  </p>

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
