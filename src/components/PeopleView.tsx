import { Fragment, useMemo, useState } from 'react';
import { format, parseISO } from 'date-fns';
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
import { ChevronDown, ChevronUp, Plus, Search } from 'lucide-react';
import {
  CommunicationEntry,
  DayEntry,
  InteractionChannel,
  MoodImpact,
} from '../types/diary';
import { toDateKey } from '../data/seedData';
import {
  computePeopleStats,
  formatSignedImpact,
  getDateKeysForRange,
  makeId,
} from '../utils/storage';
import {
  localizeChannel,
  localizeImpact,
  useLanguage,
} from '../i18n/LanguageContext';
import { useTheme } from '../context/ThemeContext';
import { FeelingPickerModal } from './FeelingPickerModal';
import { getFeelingLabel, getFeelingTone } from '../data/feelingsCatalog';

interface PeopleViewProps {
  entries: Record<string, DayEntry>;
  knownPeople: string[];
  onAddConversation: (dateKey: string, comm: CommunicationEntry) => void;
  onJumpToDay: (dateKey: string) => void;
}

const CHANNELS: InteractionChannel[] = ['In person', 'Call', 'Video', 'Message', 'Email'];

export function PeopleView({
  entries,
  knownPeople,
  onAddConversation,
  onJumpToDay,
}: PeopleViewProps) {
  const { lang, dateLocale, isRu } = useLanguage();
  const { isDark, effectiveColors } = useTheme();
  const chartColors = {
    grid: effectiveColors.grid,
    axis: effectiveColors.inkMuted,
    label: effectiveColors.ink,
    cursor: effectiveColors.cursor,
    positive: effectiveColors.accent,
    negative: isDark ? '#E07A82' : '#A93F48',
    neutral: effectiveColors.inkMuted,
  };
  const [range, setRange] = useState<'7d' | '30d' | 'all'>('30d');
  const [search, setSearch] = useState('');
  const [expandedName, setExpandedName] = useState<string | null>(null);
  const [showQuickLog, setShowQuickLog] = useState(false);

  const [logDate, setLogDate] = useState(() => toDateKey(new Date()));
  const [logPerson, setLogPerson] = useState('');
  const [logChannel, setLogChannel] = useState<InteractionChannel>('Call');
  const [logImpact, setLogImpact] = useState<MoodImpact>(1);
  const [logFeelingsDuring, setLogFeelingsDuring] = useState<string[]>([]);
  const [logFeelingsAfter, setLogFeelingsAfter] = useState<string[]>([]);
  const [pickerTarget, setPickerTarget] = useState<'during' | 'after' | null>(null);
  const [logNote, setLogNote] = useState('');

  const formatShort = (key: string) => {
    try {
      return format(parseISO(key), isRu ? 'd MMM' : 'MMM d', { locale: dateLocale });
    } catch {
      return key;
    }
  };

  const dateKeys = useMemo(() => getDateKeysForRange(range), [range]);
  const allStats = useMemo(() => computePeopleStats(entries, dateKeys), [entries, dateKeys]);

  const filteredStats = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return allStats;
    return allStats.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        localizeChannel(s.topChannel, lang).toLowerCase().includes(q) ||
        s.records.some(
          (r) =>
            r.note.toLowerCase().includes(q) ||
            (r.feelingsDuring ?? []).some((id) => getFeelingLabel(id, lang).toLowerCase().includes(q)) ||
            (r.feelingsAfter ?? []).some((id) => getFeelingLabel(id, lang).toLowerCase().includes(q))
        )
    );
  }, [allStats, search, lang]);

  const totalInteractions = allStats.reduce((sum, p) => sum + p.interactions, 0);
  const weightedImpact =
    totalInteractions > 0
      ? allStats.reduce((sum, p) => sum + p.avgMoodImpact * p.interactions, 0) / totalInteractions
      : 0;

  const mostFrequentPerson = allStats[0] ?? null;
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
    interactions: p.interactions,
    impact: Number(p.avgMoodImpact.toFixed(1)),
    impactLabel: localizeImpact(p.avgMoodImpact, lang),
  }));

  const impactOptions: Array<{ value: MoodImpact; label: string }> = [
    { value: -2, label: `-2 ${localizeImpact(-2, lang)}` },
    { value: -1, label: `-1 ${localizeImpact(-1, lang)}` },
    { value: 0, label: `0 ${localizeImpact(0, lang)}` },
    { value: 1, label: `+1 ${localizeImpact(1, lang)}` },
    { value: 2, label: `+2 ${localizeImpact(2, lang)}` },
  ];

  const handleQuickLog = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = logPerson.trim();
    if (!clean) return;
    onAddConversation(logDate, {
      id: makeId('comm'),
      personName: clean,
      channel: logChannel,
      moodImpact: logImpact,
      feelingsDuring: logFeelingsDuring,
      feelingsAfter: logFeelingsAfter,
      note: logNote.trim(),
    });
    setLogPerson('');
    setLogNote('');
    setLogFeelingsDuring([]);
    setLogFeelingsAfter([]);
    setShowQuickLog(false);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-line">
        <div>
          <p className="text-xs text-ink-muted">
            {isRu ? 'Общение и влияние на состояние' : 'Communication & mood impact'}
          </p>
          <h1 className="font-serif text-[38px] sm:text-[44px] font-semibold tracking-[-0.02em] text-ink mt-1 leading-[1.08]">
            {isRu ? 'Люди' : 'People'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center paper-card rounded-xl p-1 gap-0.5">
            {(
              [
                { id: '7d', label: isRu ? '7 дней' : '7 days' },
                { id: '30d', label: isRu ? '30 дней' : '30 days' },
                { id: 'all', label: isRu ? 'Всё время' : 'All time' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setRange(item.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer ${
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
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium bg-spruce text-on-spruce hover:bg-spruce-hover whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{isRu ? 'Добавить общение' : 'Log conversation'}</span>
          </button>
        </div>
      </div>

      {/* Inline Quick Log */}
      {showQuickLog && (
        <form
          onSubmit={handleQuickLog}
          className="paper-card rounded-2xl p-6 space-y-4"
        >
          <h2 className="font-serif text-lg font-medium text-ink">
            {isRu ? 'Записать общение' : 'Log a conversation'}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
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
              placeholder={isRu ? 'Имя человека' : "Person's name"}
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
                  {localizeChannel(c, lang)}
                </option>
              ))}
            </select>
            <select
              value={logImpact}
              onChange={(e) => setLogImpact(Number(e.target.value) as MoodImpact)}
              className="text-sm text-ink bg-canvas border border-line rounded-lg px-3 py-2 focus:bg-surface focus:border-spruce outline-none"
            >
              {impactOptions.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <button
                type="button"
                onClick={() => setPickerTarget('during')}
                className="w-full text-left text-xs text-ink-secondary bg-canvas border border-line rounded-xl px-3 py-2.5 hover:border-line-strong hover:text-ink cursor-pointer flex items-center justify-between gap-2"
              >
                <span className="truncate">
                  {logFeelingsDuring.length === 0
                    ? isRu
                      ? 'Чувства во время общения…'
                      : 'Feelings during…'
                    : isRu
                      ? `Во время: выбрано ${logFeelingsDuring.length}`
                      : `During: ${logFeelingsDuring.length} selected`}
                </span>
                <Plus className="w-3.5 h-3.5 shrink-0 text-ink-muted" />
              </button>
              {logFeelingsDuring.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {logFeelingsDuring.map((fId) => {
                    const tone = getFeelingTone(fId);
                    return (
                      <button
                        key={fId}
                        type="button"
                        onClick={() => setLogFeelingsDuring((p) => p.filter((x) => x !== fId))}
                        className={`text-[11px] px-2 py-0.5 rounded-md border cursor-pointer ${
                          tone === 'positive'
                            ? 'bg-spruce-soft text-spruce border-spruce/25'
                            : tone === 'heavy'
                              ? 'bg-rose-soft text-rose-muted border-rose-muted/25'
                              : 'bg-surface-subtle text-ink border-line'
                        }`}
                      >
                        {getFeelingLabel(fId, lang)} ×
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <button
                type="button"
                onClick={() => setPickerTarget('after')}
                className="w-full text-left text-xs text-ink-secondary bg-canvas border border-line rounded-xl px-3 py-2.5 hover:border-line-strong hover:text-ink cursor-pointer flex items-center justify-between gap-2"
              >
                <span className="truncate">
                  {logFeelingsAfter.length === 0
                    ? isRu
                      ? 'Чувства после общения…'
                      : 'Feelings after…'
                    : isRu
                      ? `После: выбрано ${logFeelingsAfter.length}`
                      : `After: ${logFeelingsAfter.length} selected`}
                </span>
                <Plus className="w-3.5 h-3.5 shrink-0 text-ink-muted" />
              </button>
              {logFeelingsAfter.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {logFeelingsAfter.map((fId) => {
                    const tone = getFeelingTone(fId);
                    return (
                      <button
                        key={fId}
                        type="button"
                        onClick={() => setLogFeelingsAfter((p) => p.filter((x) => x !== fId))}
                        className={`text-[11px] px-2 py-0.5 rounded-md border cursor-pointer ${
                          tone === 'positive'
                            ? 'bg-spruce-soft text-spruce border-spruce/25'
                            : tone === 'heavy'
                              ? 'bg-rose-soft text-rose-muted border-rose-muted/25'
                              : 'bg-surface-subtle text-ink border-line'
                        }`}
                      >
                        {getFeelingLabel(fId, lang)} ×
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={logNote}
              onChange={(e) => setLogNote(e.target.value)}
              placeholder={
                isRu
                  ? 'Короткая заметка об общении (необязательно)'
                  : 'Short note on the conversation (optional)'
              }
              className="flex-1 text-sm text-ink placeholder:text-ink-muted bg-canvas border border-line rounded-lg px-3 py-2 focus:bg-surface focus:border-spruce outline-none"
            />
            <div className="flex items-center gap-2 justify-end">
              <button
                type="button"
                onClick={() => setShowQuickLog(false)}
                className="px-3.5 py-2 rounded-lg text-xs font-medium text-ink-secondary hover:bg-surface-subtle cursor-pointer"
              >
                {isRu ? 'Отмена' : 'Cancel'}
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl text-xs font-medium bg-spruce text-on-spruce hover:bg-spruce-hover cursor-pointer"
              >
                {isRu ? 'Сохранить' : 'Save'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Brief Analysis Strip */}
      <section className="grid grid-cols-1 md:grid-cols-3 paper-card rounded-2xl divide-y md:divide-y-0 md:divide-x divide-line overflow-hidden">
        <div className="p-5 space-y-1">
          <p className="text-xs text-ink-muted">
            {isRu ? 'Чаще всего общались' : 'Most frequent'}
          </p>
          <p className="font-serif text-xl font-medium text-ink">
            {mostFrequentPerson ? mostFrequentPerson.name : isRu ? 'Пока нет записей' : 'No logs yet'}
          </p>
          {mostFrequentPerson && (
            <p className="text-xs text-ink-secondary font-mono tabular-nums">
              {isRu ? `диалогов: ${mostFrequentPerson.interactions}` : `${mostFrequentPerson.interactions} talks`} ·{' '}
              {Math.round(mostFrequentPerson.sharePercent)}%
            </p>
          )}
        </div>
        <div className="p-5 space-y-1">
          <p className="text-xs text-ink-muted">
            {isRu ? 'Самое светлое общение' : 'Most uplifting energy'}
          </p>
          <p className="font-serif text-xl font-medium text-spruce">
            {mostUplifting ? mostUplifting.name : isRu ? 'Пока нет записей' : 'No logs yet'}
          </p>
          {mostUplifting && (
            <p className="text-xs text-ink-secondary font-mono tabular-nums">
              {formatSignedImpact(mostUplifting.avgMoodImpact)} ·{' '}
              {localizeImpact(mostUplifting.avgMoodImpact, lang)}
            </p>
          )}
        </div>
        <div className="p-5 space-y-1">
          <p className="text-xs text-ink-muted">
            {isRu ? 'Берегите энергию с' : 'Watch your energy with'}
          </p>
          <p className="font-serif text-xl font-medium text-ink">
            {mostDraining ? (
              <span className="text-rose-muted">{mostDraining.name}</span>
            ) : isRu ? (
              'Всё спокойно'
            ) : (
              'All balanced'
            )}
          </p>
          <p className="text-xs text-ink-secondary font-mono tabular-nums">
            {mostDraining
              ? `${formatSignedImpact(mostDraining.avgMoodImpact)} · ${localizeImpact(
                  mostDraining.avgMoodImpact,
                  lang
                )}`
              : totalInteractions > 0
                ? `${formatSignedImpact(weightedImpact)} ${isRu ? 'в среднем' : 'overall avg'}`
                : isRu
                  ? 'Добавьте диалоги для сравнения'
                  : 'Log conversations to compare'}
          </p>
        </div>
      </section>

      {allStats.length === 0 ? (
        <div className="paper-card rounded-2xl p-10 text-center space-y-3">
          <p className="font-serif text-2xl font-semibold text-ink">
            {isRu ? 'За этот период диалогов нет' : 'No conversations in this window'}
          </p>
          <p className="text-sm text-ink-secondary max-w-md mx-auto">
            {isRu
              ? 'Отмечайте, с кем вы общались и как разговор повлиял на ваше настроение — здесь появится наглядная картина.'
              : 'Log who you talked with and how each exchange affected your mood to see clear patterns here.'}
          </p>
          <button
            type="button"
            onClick={() => setShowQuickLog(true)}
            className="mt-2 inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-medium bg-spruce text-on-spruce hover:bg-spruce-hover cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{isRu ? 'Записать первый диалог' : 'Log first conversation'}</span>
          </button>
        </div>
      ) : (
        <>
          {/* Horizontal Bar Chart */}
          <section className="paper-card rounded-2xl p-6 space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h2 className="font-serif text-[26px] font-semibold tracking-[-0.015em] text-ink leading-tight">
                  {isRu ? 'Частота общения и влияние на настроение' : 'Conversations & mood impact'}
                </h2>
                <p className="text-xs text-ink-muted mt-0.5 font-mono tabular-nums">
                  {isRu
                    ? `диалогов: ${totalInteractions}`
                    : `${totalInteractions} ${totalInteractions === 1 ? 'conversation' : 'conversations'}`}
                </p>
              </div>
              <div className="flex items-center gap-4 text-xs text-ink-muted">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-spruce" />
                  {isRu ? 'В плюс' : 'Positive'}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-ink-muted" />
                  {isRu ? 'Нейтрально' : 'Neutral'}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-rose-muted" />
                  {isRu ? 'Выматывает' : 'Draining'}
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
                  <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} horizontal={false} />
                  <XAxis
                    type="number"
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: chartColors.axis, fontFamily: 'JetBrains Mono' }}
                    axisLine={{ stroke: chartColors.grid }}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={105}
                    tick={{ fontSize: 12, fill: chartColors.label }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: chartColors.cursor }}
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const d = payload[0].payload as {
                        name: string;
                        interactions: number;
                        impact: number;
                        impactLabel: string;
                      };
                      return (
                        <div className="paper-float rounded-xl px-3.5 py-2.5 text-xs">
                          <p className="font-medium text-ink">{d.name}</p>
                          <p className="text-ink-secondary font-mono tabular-nums mt-0.5">
                            {isRu ? `Диалогов: ${d.interactions}` : `${d.interactions} talks`}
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
                  <Bar dataKey="interactions" radius={[0, 6, 6, 0]} barSize={20}>
                    {chartData.map((entry) => (
                      <Cell
                        key={entry.name}
                        fill={
                          entry.impact >= 0.35
                            ? chartColors.positive
                            : entry.impact <= -0.35
                              ? chartColors.negative
                              : chartColors.neutral
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* Directory Table */}
          <section className="paper-card rounded-2xl overflow-hidden">
            <div className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-line">
              <h2 className="font-serif text-[26px] font-semibold tracking-[-0.015em] text-ink leading-tight">
                {isRu ? 'Разбор по людям' : 'Breakdown by person'}
              </h2>
              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={isRu ? 'Поиск людей или заметок…' : 'Filter people or notes...'}
                  className="w-full text-xs text-ink placeholder:text-ink-muted bg-canvas border border-line rounded-lg pl-8 pr-3 py-2 focus:bg-surface focus:border-spruce outline-none"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-line text-xs text-ink-muted font-medium">
                    <th className="py-3 pl-6 pr-3 font-medium">{isRu ? 'Человек' : 'Person'}</th>
                    <th className="py-3 px-3 font-medium text-right">{isRu ? 'Диалогов' : 'Talks'}</th>
                    <th className="py-3 px-3 font-medium text-right hidden sm:table-cell">
                      {isRu ? 'Доля' : 'Share'}
                    </th>
                    <th className="py-3 px-3 font-medium hidden md:table-cell">
                      {isRu ? 'Формат' : 'Primary channel'}
                    </th>
                    <th className="py-3 px-3 font-medium text-right">
                      {isRu ? 'Влияние' : 'Mood impact'}
                    </th>
                    <th className="py-3 pl-3 pr-6 font-medium text-right w-10">
                      <span className="sr-only">{isRu ? 'Раскрыть' : 'Expand'}</span>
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
                            {person.interactions}
                          </td>
                          <td className="py-3.5 px-3 text-xs font-mono tabular-nums text-ink-muted text-right hidden sm:table-cell whitespace-nowrap">
                            {Math.round(person.sharePercent)}%
                          </td>
                          <td className="py-3.5 px-3 text-xs text-ink-secondary hidden md:table-cell whitespace-nowrap">
                            {localizeChannel(person.topChannel, lang)}
                          </td>
                          <td
                            className={`py-3.5 px-3 text-xs font-medium text-right whitespace-nowrap ${impactColor}`}
                          >
                            <span className="font-mono tabular-nums">
                              {formatSignedImpact(person.avgMoodImpact)}
                            </span>{' '}
                            <span className="hidden sm:inline">
                              {localizeImpact(person.avgMoodImpact, lang)}
                            </span>
                          </td>
                          <td className="py-3.5 pl-2 pr-5 text-right">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setExpandedName(isExpanded ? null : person.name);
                              }}
                              aria-label={isExpanded ? 'Collapse' : 'Expand'}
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
                            <td colSpan={6} className="px-6 py-4 space-y-3">
                              <p className="text-xs text-ink-muted">
                                {isRu
                                  ? `Последние встречи · последний раз: ${formatShort(person.lastDate)}`
                                  : `Recent interactions · Last spoken ${formatShort(person.lastDate)}`}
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
                                          {formatShort(rec.date)}
                                        </button>
                                        <span className="text-ink-muted">
                                          {localizeChannel(rec.channel, lang)}
                                        </span>
                                      </div>
                                      {(rec.feelingsDuring?.length ?? 0) > 0 && (
                                        <p className="text-ink-secondary">
                                          <span className="text-ink-muted">
                                            {isRu ? 'Во время: ' : 'During: '}
                                          </span>
                                          {(rec.feelingsDuring ?? [])
                                            .map((id) => getFeelingLabel(id, lang))
                                            .join(', ')}
                                        </p>
                                      )}
                                      {(rec.feelingsAfter?.length ?? 0) > 0 && (
                                        <p className="text-ink-secondary">
                                          <span className="text-ink-muted">
                                            {isRu ? 'После: ' : 'After: '}
                                          </span>
                                          {(rec.feelingsAfter ?? [])
                                            .map((id) => getFeelingLabel(id, lang))
                                            .join(', ')}
                                        </p>
                                      )}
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
                                      {localizeImpact(rec.moodImpact, lang)}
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

      <FeelingPickerModal
        open={pickerTarget !== null}
        title={
          pickerTarget === 'during'
            ? isRu
              ? 'Чувства во время общения'
              : 'Feelings during'
            : isRu
              ? 'Чувства после общения'
              : 'Feelings after'
        }
        subtitle={logPerson.trim() || (isRu ? 'К этому человеку' : 'Toward this person')}
        selected={pickerTarget === 'during' ? logFeelingsDuring : logFeelingsAfter}
        onChange={(next) => {
          if (pickerTarget === 'during') setLogFeelingsDuring(next);
          else if (pickerTarget === 'after') setLogFeelingsAfter(next);
        }}
        onClose={() => setPickerTarget(null)}
      />
    </div>
  );
}
