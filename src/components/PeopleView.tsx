import { Fragment, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ChevronDown, ChevronUp, Search, Plus } from 'lucide-react';
import {
  CommunicationEntry,
  DayEntry,
  InteractionChannel,
  MoodImpact,
} from '../types/diary';
import { toDateKey } from '../data/seedData';
import {
  computePeopleStats,
  formatDuration,
  formatShortDate,
  formatSignedImpact,
  getDateKeysForRange,
  getImpactLabel,
  makeId,
} from '../utils/storage';

interface PeopleViewProps {
  entries: Record<string, DayEntry>;
  knownPeople: string[];
  onAddConversation: (dateKey: string, comm: CommunicationEntry) => void;
  onJumpToDay: (dateKey: string) => void;
}

const CHANNELS: InteractionChannel[] = ['In person', 'Call', 'Video', 'Message', 'Email'];

const IMPACT_OPTIONS: Array<{ value: MoodImpact; label: string }> = [
  { value: -2, label: '-2 Draining' },
  { value: -1, label: '-1 Tense' },
  { value: 0, label: '0 Neutral' },
  { value: 1, label: '+1 Energizing' },
  { value: 2, label: '+2 Uplifting' },
];

export function PeopleView({
  entries,
  knownPeople,
  onAddConversation,
  onJumpToDay,
}: PeopleViewProps) {
  const [range, setRange] = useState<'7d' | '30d' | 'all'>('30d');
  const [search, setSearch] = useState('');
  const [expandedName, setExpandedName] = useState<string | null>(null);
  const [showQuickLog, setShowQuickLog] = useState(false);

  const [logDate, setLogDate] = useState(() => toDateKey(new Date()));
  const [logPerson, setLogPerson] = useState('');
  const [logChannel, setLogChannel] = useState<InteractionChannel>('Call');
  const [logDuration, setLogDuration] = useState('25');
  const [logImpact, setLogImpact] = useState<MoodImpact>(1);
  const [logNote, setLogNote] = useState('');

  const dateKeys = useMemo(() => getDateKeysForRange(range), [range]);
  const allStats = useMemo(() => computePeopleStats(entries, dateKeys), [entries, dateKeys]);

  const filteredStats = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return allStats;
    return allStats.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.topChannel.toLowerCase().includes(q) ||
        s.records.some((r) => r.note.toLowerCase().includes(q))
    );
  }, [allStats, search]);

  const totalMinutes = allStats.reduce((sum, p) => sum + p.totalMinutes, 0);
  const totalInteractions = allStats.reduce((sum, p) => sum + p.interactions, 0);
  const weightedImpact =
    totalInteractions > 0
      ? allStats.reduce((sum, p) => sum + p.avgMoodImpact * p.interactions, 0) / totalInteractions
      : 0;

  const mostTimePerson = allStats[0] ?? null;
  const mostUplifting = useMemo(() => {
    if (allStats.length === 0) return null;
    return [...allStats].sort((a, b) => b.avgMoodImpact - a.avgMoodImpact)[0];
  }, [allStats]);
  const mostDraining = useMemo(() => {
    const negatives = allStats.filter((p) => p.avgMoodImpact < 0);
    if (negatives.length === 0) return null;
    return negatives.sort((a, b) => a.avgMoodImpact - b.avgMoodImpact)[0];
  }, [allStats]);

  const chartData = allStats.slice(0, 8).map((p) => ({
    name: p.name,
    minutes: p.totalMinutes,
    impact: Number(p.avgMoodImpact.toFixed(1)),
    impactLabel: getImpactLabel(p.avgMoodImpact),
  }));

  const handleQuickLog = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = logPerson.trim();
    if (!clean) return;
    onAddConversation(logDate, {
      id: makeId('comm'),
      personName: clean,
      channel: logChannel,
      durationMinutes: Math.max(1, Math.min(1440, parseInt(logDuration, 10) || 20)),
      moodImpact: logImpact,
      note: logNote.trim(),
    });
    setLogPerson('');
    setLogNote('');
    setLogDuration('25');
    setShowQuickLog(false);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-line">
        <div>
          <p className="text-xs text-ink-muted">Communication &amp; mood impact</p>
          <h1 className="font-serif text-3xl sm:text-[34px] font-medium tracking-tight text-ink mt-1 leading-tight">
            People
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center bg-surface border border-line rounded-lg p-1 gap-0.5">
            {(
              [
                { id: '7d', label: '7 days' },
                { id: '30d', label: '30 days' },
                { id: 'all', label: 'All time' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setRange(item.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer ${
                  range === item.id
                    ? 'bg-spruce-soft text-spruce'
                    : 'text-ink-secondary hover:text-ink'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setShowQuickLog((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-spruce text-white hover:bg-spruce-hover whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Log conversation</span>
          </button>
        </div>
      </div>

      {/* Inline Quick Log */}
      {showQuickLog && (
        <form
          onSubmit={handleQuickLog}
          className="bg-surface border border-line rounded-xl p-6 space-y-4"
        >
          <h2 className="font-serif text-lg font-medium text-ink">Log a conversation</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <input
              type="date"
              value={logDate}
              onChange={(e) => e.target.value && setLogDate(e.target.value)}
              className="text-xs font-mono tabular-nums text-ink bg-canvas border border-line rounded-lg px-3 py-2 focus:bg-surface focus:border-spruce outline-none"
            />
            <input
              list="people-view-datalist"
              type="text"
              required
              value={logPerson}
              onChange={(e) => setLogPerson(e.target.value)}
              placeholder="Person's name"
              className="text-sm text-ink placeholder:text-ink-muted bg-canvas border border-line rounded-lg px-3 py-2 focus:bg-surface focus:border-spruce outline-none"
            />
            <datalist id="people-view-datalist">
              {knownPeople.map((p) => (
                <option key={p} value={p} />
              ))}
            </datalist>
            <select
              value={logChannel}
              onChange={(e) => setLogChannel(e.target.value as InteractionChannel)}
              className="text-sm text-ink bg-canvas border border-line rounded-lg px-3 py-2 focus:bg-surface focus:border-spruce outline-none"
            >
              {CHANNELS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <input
              type="number"
              min={1}
              max={1440}
              value={logDuration}
              onChange={(e) => setLogDuration(e.target.value)}
              placeholder="Minutes"
              className="text-sm font-mono tabular-nums text-ink bg-canvas border border-line rounded-lg px-3 py-2 focus:bg-surface focus:border-spruce outline-none"
            />
            <select
              value={logImpact}
              onChange={(e) => setLogImpact(Number(e.target.value) as MoodImpact)}
              className="text-sm text-ink bg-canvas border border-line rounded-lg px-3 py-2 focus:bg-surface focus:border-spruce outline-none"
            >
              {IMPACT_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={logNote}
              onChange={(e) => setLogNote(e.target.value)}
              placeholder="Short note on the conversation (optional)"
              className="flex-1 text-sm text-ink placeholder:text-ink-muted bg-canvas border border-line rounded-lg px-3 py-2 focus:bg-surface focus:border-spruce outline-none"
            />
            <div className="flex items-center gap-2 justify-end">
              <button
                type="button"
                onClick={() => setShowQuickLog(false)}
                className="px-3.5 py-2 rounded-lg text-xs font-medium text-ink-secondary hover:bg-surface-subtle cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg text-xs font-medium bg-spruce text-white hover:bg-spruce-hover cursor-pointer"
              >
                Save
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Brief Analysis Strip */}
      <section className="grid grid-cols-1 md:grid-cols-3 bg-surface border border-line rounded-xl divide-y md:divide-y-0 md:divide-x divide-line">
        <div className="p-5 space-y-1">
          <p className="text-xs text-ink-muted">Most time spent with</p>
          <p className="font-serif text-xl font-medium text-ink">
            {mostTimePerson ? mostTimePerson.name : 'No logs yet'}
          </p>
          {mostTimePerson && (
            <p className="text-xs text-ink-secondary font-mono tabular-nums">
              {formatDuration(mostTimePerson.totalMinutes)} · {Math.round(mostTimePerson.sharePercent)}% of time
            </p>
          )}
        </div>
        <div className="p-5 space-y-1">
          <p className="text-xs text-ink-muted">Most uplifting energy</p>
          <p className="font-serif text-xl font-medium text-spruce">
            {mostUplifting ? mostUplifting.name : 'No logs yet'}
          </p>
          {mostUplifting && (
            <p className="text-xs text-ink-secondary font-mono tabular-nums">
              {formatSignedImpact(mostUplifting.avgMoodImpact)} avg · {getImpactLabel(mostUplifting.avgMoodImpact)}
            </p>
          )}
        </div>
        <div className="p-5 space-y-1">
          <p className="text-xs text-ink-muted">Watch your energy with</p>
          <p className="font-serif text-xl font-medium text-ink">
            {mostDraining ? (
              <span className="text-rose-muted">{mostDraining.name}</span>
            ) : (
              'All balanced'
            )}
          </p>
          <p className="text-xs text-ink-secondary font-mono tabular-nums">
            {mostDraining
              ? `${formatSignedImpact(mostDraining.avgMoodImpact)} avg · ${getImpactLabel(mostDraining.avgMoodImpact)}`
              : totalInteractions > 0
                ? `${formatSignedImpact(weightedImpact)} overall avg mood impact`
                : 'Log conversations to compare'}
          </p>
        </div>
      </section>

      {allStats.length === 0 ? (
        <div className="bg-surface border border-line rounded-xl p-10 text-center space-y-3">
          <p className="font-serif text-xl text-ink">No conversations in this window</p>
          <p className="text-sm text-ink-secondary max-w-md mx-auto">
            Log who you talked with and how each exchange affected your mood to see clear patterns
            here.
          </p>
          <button
            type="button"
            onClick={() => setShowQuickLog(true)}
            className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium bg-spruce text-white hover:bg-spruce-hover cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Log first conversation</span>
          </button>
        </div>
      ) : (
        <>
          {/* Horizontal Bar Chart */}
          <section className="bg-surface border border-line rounded-xl p-6 space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h2 className="font-serif text-xl font-medium text-ink">
                  Time spent &amp; mood impact
                </h2>
                <p className="text-xs text-ink-muted mt-0.5 font-mono tabular-nums">
                  {formatDuration(totalMinutes)} across {totalInteractions} conversations
                </p>
              </div>
              <div className="flex items-center gap-4 text-xs text-ink-muted">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-spruce" />
                  Positive
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-ink-muted" />
                  Neutral
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-rose-muted" />
                  Draining
                </span>
              </div>
            </div>

            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={chartData}
                  layout="vertical"
                  margin={{ top: 4, right: 24, bottom: 4, left: 16 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E6EC" horizontal={false} />
                  <XAxis
                    type="number"
                    tick={{ fontSize: 11, fill: '#64748B', fontFamily: 'IBM Plex Mono' }}
                    tickFormatter={(v) => `${v}m`}
                    axisLine={{ stroke: '#E2E6EC' }}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={105}
                    tick={{ fontSize: 12, fill: '#0F172A' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: '#F0F2F5' }}
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const d = payload[0].payload as {
                        name: string;
                        minutes: number;
                        impact: number;
                        impactLabel: string;
                      };
                      return (
                        <div className="bg-surface border border-line rounded-lg px-3 py-2 text-xs shadow-sm">
                          <p className="font-medium text-ink">{d.name}</p>
                          <p className="text-ink-secondary font-mono tabular-nums mt-0.5">
                            {formatDuration(d.minutes)} total
                          </p>
                          <p
                            className={`font-mono tabular-nums mt-0.5 ${
                              d.impact > 0
                                ? 'text-spruce'
                                : d.impact < 0
                                  ? 'text-rose-muted'
                                  : 'text-ink-muted'
                            }`}
                          >
                            {formatSignedImpact(d.impact)} · {d.impactLabel}
                          </p>
                        </div>
                      );
                    }}
                  />
                  <Bar dataKey="minutes" radius={[0, 4, 4, 0]} barSize={20}>
                    {chartData.map((entry) => (
                      <Cell
                        key={entry.name}
                        fill={
                          entry.impact >= 0.35
                            ? '#1D5C4E'
                            : entry.impact <= -0.35
                              ? '#B84A4A'
                              : '#64748B'
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* Directory Table */}
          <section className="bg-surface border border-line rounded-xl overflow-hidden">
            <div className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-line">
              <h2 className="font-serif text-xl font-medium text-ink">Breakdown by person</h2>
              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter people or notes..."
                  className="w-full text-xs text-ink placeholder:text-ink-muted bg-canvas border border-line rounded-lg pl-8 pr-3 py-2 focus:bg-surface focus:border-spruce outline-none"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-line text-xs text-ink-muted font-medium">
                    <th className="py-3 pl-6 pr-3 font-medium">Person</th>
                    <th className="py-3 px-3 font-medium text-right">Time</th>
                    <th className="py-3 px-3 font-medium text-right hidden sm:table-cell">Share</th>
                    <th className="py-3 px-3 font-medium text-right hidden md:table-cell">Logs</th>
                    <th className="py-3 px-3 font-medium hidden md:table-cell">Primary channel</th>
                    <th className="py-3 px-3 font-medium text-right">Mood impact</th>
                    <th className="py-3 pl-3 pr-6 font-medium text-right w-10">
                      <span className="sr-only">Expand</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {filteredStats.map((person) => {
                    const isExpanded = expandedName === person.name;
                    const impactColor =
                      person.avgMoodImpact >= 0.35
                        ? 'text-spruce'
                        : person.avgMoodImpact <= -0.35
                          ? 'text-rose-muted'
                          : 'text-ink-muted';
                    return (
                      <Fragment key={person.name}>
                        <tr
                          onClick={() => setExpandedName(isExpanded ? null : person.name)}
                          className="hover:bg-canvas/70 cursor-pointer"
                        >
                          <td className="py-3.5 pl-6 pr-3 text-sm font-medium text-ink">
                            {person.name}
                          </td>
                          <td className="py-3.5 px-3 text-xs font-mono tabular-nums text-ink text-right whitespace-nowrap">
                            {formatDuration(person.totalMinutes)}
                          </td>
                          <td className="py-3.5 px-3 text-xs font-mono tabular-nums text-ink-muted text-right hidden sm:table-cell whitespace-nowrap">
                            {Math.round(person.sharePercent)}%
                          </td>
                          <td className="py-3.5 px-3 text-xs font-mono tabular-nums text-ink-muted text-right hidden md:table-cell whitespace-nowrap">
                            {person.interactions}
                          </td>
                          <td className="py-3.5 px-3 text-xs text-ink-secondary hidden md:table-cell whitespace-nowrap">
                            {person.topChannel}
                          </td>
                          <td
                            className={`py-3.5 px-3 text-xs font-medium text-right whitespace-nowrap ${impactColor}`}
                          >
                            <span className="font-mono tabular-nums">
                              {formatSignedImpact(person.avgMoodImpact)}
                            </span>{' '}
                            <span className="hidden sm:inline">
                              {getImpactLabel(person.avgMoodImpact)}
                            </span>
                          </td>
                          <td className="py-3.5 pl-2 pr-5 text-right">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setExpandedName(isExpanded ? null : person.name);
                              }}
                              aria-label={
                                isExpanded
                                  ? `Collapse ${person.name} history`
                                  : `Expand ${person.name} history`
                              }
                              className="p-1 text-ink-muted hover:text-ink cursor-pointer"
                            >
                              {isExpanded ? (
                                <ChevronUp className="w-4 h-4" />
                              ) : (
                                <ChevronDown className="w-4 h-4" />
                              )}
                            </button>
                          </td>
                        </tr>

                        {isExpanded && (
                          <tr className="bg-canvas/60">
                            <td colSpan={7} className="px-6 py-4 space-y-3">
                              <p className="text-xs text-ink-muted">
                                Recent interactions · Last spoken {formatShortDate(person.lastDate)}
                              </p>
                              <ul className="divide-y divide-line">
                                {person.records.map((rec) => (
                                  <li
                                    key={`${rec.date}-${rec.id}`}
                                    className="py-2.5 flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 text-xs"
                                  >
                                    <div className="space-y-0.5 min-w-0">
                                      <div className="flex flex-wrap items-baseline gap-2">
                                        <button
                                          type="button"
                                          onClick={() => onJumpToDay(rec.date)}
                                          className="font-mono tabular-nums text-spruce hover:underline cursor-pointer"
                                        >
                                          {formatShortDate(rec.date)}
                                        </button>
                                        <span className="text-ink-muted">
                                          {rec.channel} · {formatDuration(rec.durationMinutes)}
                                        </span>
                                      </div>
                                      {rec.note && (
                                        <p className="text-ink-secondary leading-relaxed">
                                          {rec.note}
                                        </p>
                                      )}
                                    </div>
                                    <span
                                      className={`font-mono tabular-nums shrink-0 ${
                                        rec.moodImpact > 0
                                          ? 'text-spruce'
                                          : rec.moodImpact < 0
                                            ? 'text-rose-muted'
                                            : 'text-ink-muted'
                                      }`}
                                    >
                                      {rec.moodImpact > 0 ? `+${rec.moodImpact}` : rec.moodImpact}{' '}
                                      {getImpactLabel(rec.moodImpact)}
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
