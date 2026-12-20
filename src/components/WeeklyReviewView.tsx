import { useMemo, useState } from 'react';
import { addWeeks, format, subWeeks } from 'date-fns';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowUpRight, Check, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { DayEntry, HabitStatus, MonthlyHabit, WeeklyReflection } from '../types/diary';
import { toDateKey, toMonthKey } from '../data/seedData';
import {
  computePeopleStats,
  countFilledGratitudes,
  formatSignedImpact,
  getDayHabitLog,
  getWeekDates,
} from '../utils/storage';
import { playClickSound, playUncheckSound } from '../utils/feedback';
import {
  localizeChannel,
  localizeImpact,
  localizeMood,
  useLanguage,
} from '../i18n/LanguageContext';
import { getFeelingLabel } from '../data/feelingsCatalog';
import { useTheme } from '../context/ThemeContext';

interface WeeklyReviewViewProps {
  weekStart: Date;
  onChangeWeek: (nextMonday: Date) => void;
  entries: Record<string, DayEntry>;
  monthlyHabits: Record<string, MonthlyHabit[]>;
  reflection?: WeeklyReflection;
  onUpdateReflection: (weekStartKey: string, patch: Partial<WeeklyReflection>) => void;
  onSetDayHabit: (dateKey: string, habitId: string, status: HabitStatus) => void;
  onJumpToDay: (dateKey: string) => void;
  onOpenPeople: () => void;
}

export function WeeklyReviewView({
  weekStart,
  onChangeWeek,
  entries,
  monthlyHabits,
  reflection,
  onUpdateReflection,
  onSetDayHabit,
  onJumpToDay,
  onOpenPeople,
}: WeeklyReviewViewProps) {
  const { lang, dateLocale, isRu } = useLanguage();
  const { isDark, effectiveColors } = useTheme();
  const chartColors = {
    grid: effectiveColors.grid,
    axis: effectiveColors.inkMuted,
    xLabel: effectiveColors.inkSecondary,
    accent: effectiveColors.accent,
    dotFill: effectiveColors.surface,
    barMuted: effectiveColors.barMuted,
    cursor: effectiveColors.cursor,
  };
  const [imgFailed, setImgFailed] = useState(false);

  const weekDates = useMemo(() => getWeekDates(weekStart), [weekStart]);
  const weekKeys = useMemo(() => weekDates.map((d) => toDateKey(d)), [weekDates]);
  const weekStartKey = weekKeys[0];
  const weekEndDate = weekDates[6];
  const activeHabits = useMemo(() => {
    const endList = monthlyHabits[toMonthKey(weekEndDate)];
    if (endList && endList.length > 0) return endList;
    return monthlyHabits[toMonthKey(weekStart)] ?? [];
  }, [monthlyHabits, weekEndDate, weekStart]);

  const daySeries = useMemo(() => {
    return weekDates.map((d) => {
      const key = toDateKey(d);
      const entry = entries[key];
      const totalTasks = entry?.tasks.length ?? 0;
      const doneTasks = entry?.tasks.filter((t) => t.completed).length ?? 0;
      const gratitudes = entry ? countFilledGratitudes(entry) : 0;
      const mood = entry?.mood ?? null;
      return {
        dateKey: key,
        dayShort: format(d, 'EEE', { locale: dateLocale }),
        dateLabel: format(d, isRu ? 'd MMM' : 'MMM d', { locale: dateLocale }),
        mood,
        doneTasks,
        remainingTasks: Math.max(0, totalTasks - doneTasks),
        totalTasks,
        gratitudes,
      };
    });
  }, [weekDates, entries, dateLocale, isRu]);

  const loggedMoods = daySeries.filter((d) => d.mood !== null) as Array<
    (typeof daySeries)[number] & { mood: number }
  >;
  const avgMood =
    loggedMoods.length > 0
      ? loggedMoods.reduce((sum, d) => sum + d.mood, 0) / loggedMoods.length
      : null;

  const totalTasks = daySeries.reduce((sum, d) => sum + d.totalTasks, 0);
  const doneTasks = daySeries.reduce((sum, d) => sum + d.doneTasks, 0);
  const taskPercent = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;

  const totalGratitudes = daySeries.reduce((sum, d) => sum + d.gratitudes, 0);
  const habitGoalTotal = activeHabits.length * 7;
  let habitDoneCount = 0;
  let habitSlippedCount = 0;
  activeHabits.forEach((h) => {
    weekKeys.forEach((key) => {
      const st = getDayHabitLog(entries[key], h.id).status;
      if (st === 'done') habitDoneCount += 1;
      else if (st === 'slipped') habitSlippedCount += 1;
    });
  });

  const weeklyTopFeeling = useMemo(() => {
    const counts = new Map<string, number>();
    weekKeys.forEach((k) => {
      const slots = entries[k]?.hourlyFeelings ?? {};
      Object.values(slots).forEach((slot) => {
        (slot?.feelings ?? []).forEach((f) => counts.set(f, (counts.get(f) ?? 0) + 1));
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
  }, [entries, weekKeys, lang]);

  const peopleStats = useMemo(() => computePeopleStats(entries, weekKeys), [entries, weekKeys]);
  const totalInteractions = peopleStats.reduce((sum, p) => sum + p.interactions, 0);

  const mostFrequentPerson = peopleStats[0] ?? null;
  const bestEnergyPerson = useMemo(() => {
    if (peopleStats.length === 0) return null;
    return [...peopleStats].sort((a, b) => b.avgMoodImpact - a.avgMoodImpact)[0];
  }, [peopleStats]);
  const drainingPerson = useMemo(() => {
    const negs = peopleStats.filter((p) => p.avgMoodImpact < 0);
    if (negs.length === 0) return null;
    return negs.sort((a, b) => a.avgMoodImpact - b.avgMoodImpact)[0];
  }, [peopleStats]);

  const summaryNote = useMemo(() => {
    const parts: string[] = [];
    if (avgMood !== null) {
      parts.push(
        isRu
          ? `Среднее настроение за неделю: ${avgMood.toFixed(1)} из 5 (${localizeMood(
              avgMood,
              lang
            ).toLowerCase()}) по ${loggedMoods.length} дн.`
          : `Average mood sat at ${avgMood.toFixed(1)} out of 5 (${localizeMood(
              avgMood,
              lang
            ).toLowerCase()}) across ${loggedMoods.length} logged ${
              loggedMoods.length === 1 ? 'day' : 'days'
            }.`
      );
    }
    if (weeklyTopFeeling) {
      parts.push(
        isRu
          ? `Самое частое чувство в почасовке: ${weeklyTopFeeling.label.toLowerCase()} (${weeklyTopFeeling.count}).`
          : `Most frequent hourly feeling: ${weeklyTopFeeling.label.toLowerCase()} (${weeklyTopFeeling.count}).`
      );
    }
    if (mostFrequentPerson) {
      parts.push(
        isRu
          ? `Чаще всего на этой неделе вы общались с ${mostFrequentPerson.name} (диалогов: ${mostFrequentPerson.interactions}).`
          : `You spoke most often with ${mostFrequentPerson.name} (${mostFrequentPerson.interactions} ${
              mostFrequentPerson.interactions === 1 ? 'conversation' : 'conversations'
            }).`
      );
    }
    if (bestEnergyPerson && drainingPerson && bestEnergyPerson.name !== drainingPerson.name) {
      parts.push(
        isRu
          ? `Разговоры с ${bestEnergyPerson.name} заряжали сильнее всего, а общение с ${drainingPerson.name} забирало энергию.`
          : `Conversations with ${bestEnergyPerson.name} felt most uplifting, while time with ${drainingPerson.name} tended to weigh on your mood.`
      );
    } else if (bestEnergyPerson && bestEnergyPerson.avgMoodImpact > 0) {
      parts.push(
        isRu
          ? `Общение с ${bestEnergyPerson.name} лучше всего поддерживало настроение.`
          : `Interactions with ${bestEnergyPerson.name} had the strongest positive lift on your energy.`
      );
    }
    if (parts.length === 0) {
      return isRu
        ? 'Добавляйте настроение, задачи, благодарности, чувства и диалоги — здесь появится ваша личная сводка недели.'
        : 'Add daily moods, tasks, gratitudes, feelings, and conversations to build your weekly summary.';
    }
    return parts.join(' ');
  }, [avgMood, loggedMoods.length, weeklyTopFeeling, mostFrequentPerson, bestEnergyPerson, drainingPerson, isRu, lang]);

  const weekLabel = isRu
    ? `${format(weekStart, 'd MMM', { locale: dateLocale })} – ${format(weekEndDate, 'd MMM yyyy', {
        locale: dateLocale,
      })}`
    : `${format(weekStart, 'MMM d', { locale: dateLocale })} – ${format(
        weekEndDate,
        'MMM d, yyyy',
        { locale: dateLocale }
      )}`;

  return (
    <div className="space-y-6">
      {/* Editorial Banner */}
      <section className="relative rounded-2xl overflow-hidden border border-line min-h-[208px] flex items-end bg-[#101917] shadow-[0_14px_34px_-20px_rgba(12,24,20,0.28)]">
        {!imgFailed && (
          <img
            src="/src/assets/images/weekly_cover_mineral_1797806360446.jpg"
            alt={isRu ? 'Открытый дневник на матовом каменном столе у окна' : 'Open linen journal on honed slate desk by fluted glass window'}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="absolute inset-0 w-full h-full object-cover"
          />
        )}
        <div
          className="absolute inset-0 bg-gradient-to-t from-[#091210]/85 via-[#091210]/40 to-[#091210]/15"
          aria-hidden="true"
        />

        <div className="relative z-10 w-full p-6 sm:p-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs text-white/80 font-medium">{isRu ? 'Итоги недели' : 'Weekly review'}</p>
            <h1 className="font-serif text-[36px] sm:text-[44px] font-semibold tracking-[-0.02em] text-white leading-[1.08]">
              {weekLabel}
            </h1>
          </div>

          <div className="flex items-center bg-black/25 backdrop-blur-md border border-white/20 rounded-xl p-0.5 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => onChangeWeek(subWeeks(weekStart, 1))}
              className="p-2 rounded-md text-white hover:bg-white/20 cursor-pointer"
              aria-label={isRu ? 'Предыдущая неделя' : 'Previous week'}
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-2.5 text-xs font-mono tabular-nums text-white whitespace-nowrap">
              {format(weekStart, isRu ? 'd MMM' : 'MMM d', { locale: dateLocale })}
            </span>
            <button
              type="button"
              onClick={() => onChangeWeek(addWeeks(weekStart, 1))}
              className="p-2 rounded-md text-white hover:bg-white/20 cursor-pointer"
              aria-label={isRu ? 'Следующая неделя' : 'Next week'}
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {/* Brief synthesis */}
      <p className="text-sm text-ink-secondary leading-relaxed max-w-3xl px-1">{summaryNote}</p>

      {/* 4-column metric strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 paper-card rounded-2xl overflow-hidden">
        <div className="p-5 border-b border-r lg:border-b-0 border-line">
          <p className="text-xs text-ink-muted">{isRu ? 'Среднее настроение' : 'Average mood'}</p>
          <p className="text-2xl font-mono font-medium tabular-nums text-ink mt-1.5">
            {avgMood !== null ? avgMood.toFixed(1) : '—'}
            {avgMood !== null && <span className="text-sm text-ink-muted"> / 5</span>}
          </p>
          <p className="text-xs text-ink-muted mt-1">
            {avgMood !== null
              ? `${localizeMood(avgMood, lang)} · ${loggedMoods.length} ${isRu ? 'дн.' : 'days'}`
              : isRu
                ? 'Не отмечено'
                : 'Not logged'}
          </p>
        </div>

        <div className="p-5 border-b lg:border-b-0 lg:border-r border-line">
          <p className="text-xs text-ink-muted">{isRu ? 'Задачи выполнены' : 'Tasks completed'}</p>
          <p className="text-2xl font-mono font-medium tabular-nums text-ink mt-1.5">
            {doneTasks}
            <span className="text-sm text-ink-muted"> / {totalTasks}</span>
          </p>
          <p className="text-xs text-ink-muted mt-1 font-mono tabular-nums">
            {totalTasks > 0
              ? isRu
                ? `${taskPercent}% готово`
                : `${taskPercent}% done`
              : isRu
                ? 'Задач пока нет'
                : 'No tasks logged'}
          </p>
        </div>

        <div className="p-5 border-r border-line">
          <p className="text-xs text-ink-muted">{isRu ? 'Благодарности' : 'Gratitudes written'}</p>
          <p className="text-2xl font-mono font-medium tabular-nums text-ink mt-1.5">
            {totalGratitudes}
            <span className="text-sm text-ink-muted"> / 35</span>
          </p>
          <p className="text-xs text-ink-muted mt-1 font-mono tabular-nums">
            {isRu
              ? `${Math.round((totalGratitudes / 35) * 100)}% цели недели`
              : `${Math.round((totalGratitudes / 35) * 100)}% of weekly goal`}
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs text-ink-muted">{isRu ? 'Привычки месяца' : 'Monthly habits'}</p>
          <p className="text-2xl font-mono font-medium tabular-nums text-spruce mt-1.5">
            {habitDoneCount}
            <span className="text-sm text-ink-muted"> / {habitGoalTotal}</span>
          </p>
          <p className="text-xs text-ink-muted mt-1 truncate font-mono tabular-nums">
            {activeHabits.length === 0
              ? isRu
                ? 'Привычки не заданы'
                : 'No habits set'
              : habitSlippedCount > 0
                ? isRu
                  ? `срывов: ${habitSlippedCount} · активных: ${activeHabits.length}`
                  : `${habitSlippedCount} slipped · ${activeHabits.length} active`
                : isRu
                  ? `активных: ${activeHabits.length}`
                  : `${activeHabits.length} active`}
          </p>
        </div>
      </section>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <section className="lg:col-span-7 paper-card rounded-2xl p-6 space-y-4">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="font-serif text-[26px] font-semibold tracking-[-0.015em] text-ink leading-tight">
              {isRu ? 'Динамика настроения' : 'Mood trend'}
            </h2>
            <span className="text-xs text-ink-muted">
              {isRu ? '1 Тяжело – 5 Отлично' : '1 Rough – 5 Great'}
            </span>
          </div>
          <div className="h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={daySeries} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="moodFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={chartColors.accent} stopOpacity={isDark ? 0.28 : 0.2} />
                    <stop offset="95%" stopColor={chartColors.accent} stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} vertical={false} />
                <XAxis
                  dataKey="dayShort"
                  tick={{ fontSize: 12, fill: chartColors.xLabel }}
                  axisLine={{ stroke: chartColors.grid }}
                  tickLine={false}
                />
                <YAxis
                  domain={[1, 5]}
                  ticks={[1, 2, 3, 4, 5]}
                  tick={{ fontSize: 11, fill: chartColors.axis, fontFamily: 'JetBrains Mono' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const d = payload[0].payload as (typeof daySeries)[number];
                    return (
                      <div className="paper-float rounded-xl px-3.5 py-2.5 text-xs space-y-0.5">
                        <p className="font-medium text-ink capitalize">
                          {d.dayShort}, {d.dateLabel}
                        </p>
                        <p className="text-spruce font-mono tabular-nums">
                          {isRu ? 'Настроение' : 'Mood'}:{' '}
                          {d.mood !== null ? `${d.mood}/5 (${localizeMood(d.mood, lang)})` : '—'}
                        </p>
                        <p className="text-ink-secondary font-mono tabular-nums">
                          {isRu ? 'Задачи' : 'Tasks'}: {d.doneTasks}/{d.totalTasks} ·{' '}
                          {isRu ? 'Благ.' : 'Grat.'}: {d.gratitudes}/5
                        </p>
                      </div>
                    );
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="mood"
                  stroke={chartColors.accent}
                  strokeWidth={2}
                  fill="url(#moodFill)"
                  connectNulls
                  dot={{ r: 4, fill: chartColors.dotFill, stroke: chartColors.accent, strokeWidth: 2 }}
                  activeDot={{ r: 5, fill: chartColors.accent }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="lg:col-span-5 paper-card rounded-2xl p-6 space-y-4">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="font-serif text-[26px] font-semibold tracking-[-0.015em] text-ink leading-tight">
              {isRu ? 'Задачи по дням' : 'Tasks by day'}
            </h2>
            <span className="text-xs text-ink-muted">
              {isRu ? 'Выполнено / открыто' : 'Completed vs open'}
            </span>
          </div>
          <div className="h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={daySeries} margin={{ top: 10, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} vertical={false} />
                <XAxis
                  dataKey="dayShort"
                  tick={{ fontSize: 12, fill: chartColors.xLabel }}
                  axisLine={{ stroke: chartColors.grid }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: chartColors.axis, fontFamily: 'JetBrains Mono' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: chartColors.cursor }}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const d = payload[0].payload as (typeof daySeries)[number];
                    return (
                      <div className="paper-float rounded-xl px-3.5 py-2.5 text-xs space-y-0.5">
                        <p className="font-medium text-ink capitalize">
                          {d.dayShort}, {d.dateLabel}
                        </p>
                        <p className="font-mono tabular-nums text-spruce">
                          {isRu ? 'Готово' : 'Done'}: {d.doneTasks}
                        </p>
                        <p className="font-mono tabular-nums text-ink-muted">
                          {isRu ? 'Открыто' : 'Open'}: {d.remainingTasks}
                        </p>
                      </div>
                    );
                  }}
                />
                <Bar dataKey="doneTasks" stackId="a" fill={chartColors.accent} radius={[0, 0, 3, 3]} barSize={24} />
                <Bar
                  dataKey="remainingTasks"
                  stackId="a"
                  fill={chartColors.barMuted}
                  radius={[5, 5, 0, 0]}
                  barSize={24}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* People & Habits Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <section className="lg:col-span-7 paper-card rounded-2xl p-6 space-y-4">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <h2 className="font-serif text-[26px] font-semibold tracking-[-0.015em] text-ink leading-tight">
                {isRu ? 'Люди на этой неделе' : 'People this week'}
              </h2>
              <p className="text-xs text-ink-muted mt-0.5 font-mono tabular-nums">
                {isRu
                  ? `диалогов: ${totalInteractions} · чел.: ${peopleStats.length}`
                  : `${totalInteractions} talks across ${peopleStats.length} ${
                      peopleStats.length === 1 ? 'person' : 'people'
                    }`}
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenPeople}
              className="inline-flex items-center gap-1 text-xs font-medium text-spruce hover:underline cursor-pointer whitespace-nowrap"
            >
              <span>{isRu ? 'Весь разбор' : 'Full analysis'}</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {peopleStats.length === 0 ? (
            <p className="text-sm text-ink-muted py-4 border-t border-line">
              {isRu
                ? 'За эту неделю разговоров пока не записано.'
                : 'No conversations recorded during this week.'}
            </p>
          ) : (
            <ul className="divide-y divide-line border-t border-line">
              {peopleStats.slice(0, 6).map((person) => {
                const impactColor =
                  person.avgMoodImpact >= 0.35
                    ? 'text-spruce'
                    : person.avgMoodImpact <= -0.35
                      ? 'text-rose-muted'
                      : 'text-ink-muted';
                return (
                  <li
                    key={person.name}
                    className="py-3 flex items-center justify-between gap-4 text-sm"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <p className="font-medium text-ink truncate">{person.name}</p>
                      <p className="text-xs text-ink-muted">
                        {person.interactions} {isRu ? 'разг.' : person.interactions === 1 ? 'talk' : 'talks'} ·{' '}
                        {localizeChannel(person.topChannel, lang)}
                      </p>
                      {(person.topFeelingsAfter.length > 0 || person.topFeelingsDuring.length > 0) && (
                        <p className="text-[11px] text-ink-secondary truncate">
                          {(person.topFeelingsAfter.length > 0
                            ? person.topFeelingsAfter
                            : person.topFeelingsDuring
                          )
                            .map((id) => getFeelingLabel(id, lang))
                            .join(', ')}
                        </p>
                      )}
                    </div>
                    <div className="text-right shrink-0 space-y-0.5">
                      <p className={`text-xs font-medium ${impactColor}`}>
                        <span className="font-mono tabular-nums">
                          {formatSignedImpact(person.avgMoodImpact)}
                        </span>{' '}
                        {localizeImpact(person.avgMoodImpact, lang)}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="lg:col-span-5 paper-card rounded-2xl p-6 space-y-4">
          <div>
            <h2 className="font-serif text-[26px] font-semibold tracking-[-0.015em] text-ink leading-tight">
              {isRu ? 'Привычки недели' : 'Habits this week'}
            </h2>
            <p className="text-xs text-ink-muted mt-0.5">
              {isRu
                ? 'Нажмите на день, чтобы переключить статус'
                : 'Tap any day to toggle held steady or slipped'}
            </p>
          </div>

          {activeHabits.length === 0 ? (
            <p className="text-sm text-ink-muted py-3">
              {isRu
                ? 'Для этого месяца привычки пока не добавлены.'
                : 'No habits configured for this month yet.'}
            </p>
          ) : (
            <div className="space-y-4">
              {activeHabits.map((habit) => {
                const weekDone = weekKeys.filter(
                  (k) => getDayHabitLog(entries[k], habit.id).status === 'done'
                ).length;
                return (
                  <div key={habit.id} className="space-y-2">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-xs font-medium text-ink truncate">{habit.title}</span>
                      <span className="text-xs font-mono tabular-nums text-ink-muted shrink-0">
                        {weekDone}/7
                      </span>
                    </div>
                    <div className="grid grid-cols-7 gap-1.5">
                      {daySeries.map((day) => {
                        const status = getDayHabitLog(entries[day.dateKey], habit.id).status;
                        const nextStatus: HabitStatus =
                          status === 'unmarked'
                            ? 'done'
                            : status === 'done'
                              ? 'slipped'
                              : 'unmarked';
                        const boxClass =
                          status === 'done'
                            ? 'bg-spruce text-on-spruce border-spruce'
                            : status === 'slipped'
                              ? 'bg-rose-soft text-rose-muted border-rose-muted/40'
                              : 'bg-canvas text-ink-secondary border-line hover:border-line-strong';
                        return (
                          <button
                            key={day.dateKey}
                            type="button"
                            onClick={() => {
                              if (nextStatus === 'done') playClickSound();
                              else playUncheckSound();
                              onSetDayHabit(day.dateKey, habit.id, nextStatus);
                            }}
                            className={`flex flex-col items-center justify-center py-2 rounded-lg border cursor-pointer gap-0.5 active:scale-95 ${boxClass}`}
                            aria-label={`${habit.title} ${day.dateLabel}: ${status}`}
                          >
                            <span className="text-[10px] font-medium uppercase">
                              {day.dayShort.slice(0, 2)}
                            </span>
                            <span className="h-3.5 flex items-center justify-center">
                              {status === 'done' && <Check className="w-3 h-3" strokeWidth={2.5} />}
                              {status === 'slipped' && <X className="w-3 h-3" strokeWidth={2.5} />}
                              {status === 'unmarked' && (
                                <span className="text-[10px] font-mono tabular-nums opacity-70">
                                  {format(new Date(`${day.dateKey}T12:00:00`), 'd')}
                                </span>
                              )}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Gratitude completion bar */}
          <div className="pt-3 border-t border-line space-y-2">
            <div className="flex items-baseline justify-between text-xs">
              <span className="text-ink-secondary font-medium">
                {isRu ? 'Благодарности недели' : 'Weekly gratitudes'}
              </span>
              <span className="font-mono tabular-nums text-ink-muted">{totalGratitudes} / 35</span>
            </div>
            <div className="grid grid-cols-7 gap-1.5">
              {daySeries.map((day) => (
                <button
                  key={day.dateKey}
                  type="button"
                  onClick={() => onJumpToDay(day.dateKey)}
                  title={`${day.dateLabel}: ${day.gratitudes}/5`}
                  className="text-center space-y-1 cursor-pointer group"
                >
                  <div className="h-1.5 bg-surface-subtle rounded-full overflow-hidden">
                    <div
                      className="h-full bg-spruce origin-left"
                      style={{ transform: `scaleX(${day.gratitudes / 5})` }}
                    />
                  </div>
                  <span className="block text-[11px] font-mono tabular-nums text-ink-muted group-hover:text-spruce">
                    {day.gratitudes}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Weekly Reflection Prompts */}
      <section className="paper-card rounded-2xl p-6 space-y-5">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="font-serif text-[26px] font-semibold tracking-[-0.015em] text-ink leading-tight">
            {isRu ? 'Рефлексия недели' : 'Weekly reflection'}
          </h2>
          <span className="text-xs text-ink-muted">
            {isRu ? 'Сохраняется автоматически' : 'Saved automatically'}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="space-y-2">
            <label htmlFor="ref-highlights" className="text-xs font-medium text-ink-secondary block">
              {isRu ? 'Главное и маленькие победы' : 'Highlights & small wins'}
            </label>
            <textarea
              id="ref-highlights"
              rows={4}
              value={reflection?.highlights ?? ''}
              onChange={(e) => onUpdateReflection(weekStartKey, { highlights: e.target.value })}
              placeholder={
                isRu
                  ? 'Что давало опору, радость или чувство завершённости?'
                  : 'What felt steady, proud, or worth remembering?'
              }
              className="w-full text-sm text-ink placeholder:text-ink-muted bg-canvas border border-line rounded-lg p-3 resize-y focus:bg-surface focus:border-spruce outline-none"
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="ref-drain" className="text-xs font-medium text-ink-secondary block">
              {isRu ? 'Что забирало энергию' : 'What drained my energy'}
            </label>
            <textarea
              id="ref-drain"
              rows={4}
              value={reflection?.energyDrain ?? ''}
              onChange={(e) => onUpdateReflection(weekStartKey, { energyDrain: e.target.value })}
              placeholder={
                isRu
                  ? 'Ситуации, привычки или разговоры, после которых было тяжело…'
                  : 'Situations, habits, or conversations that felt heavy...'
              }
              className="w-full text-sm text-ink placeholder:text-ink-muted bg-canvas border border-line rounded-lg p-3 resize-y focus:bg-surface focus:border-spruce outline-none"
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="ref-focus" className="text-xs font-medium text-ink-secondary block">
              {isRu ? 'Фокус на следующую неделю' : 'Intention for next week'}
            </label>
            <textarea
              id="ref-focus"
              rows={4}
              value={reflection?.nextWeekFocus ?? ''}
              onChange={(e) => onUpdateReflection(weekStartKey, { nextWeekFocus: e.target.value })}
              placeholder={
                isRu
                  ? 'Одно мягкое намерение или граница на новую неделю…'
                  : 'One gentle boundary or focus to carry forward...'
              }
              className="w-full text-sm text-ink placeholder:text-ink-muted bg-canvas border border-line rounded-lg p-3 resize-y focus:bg-surface focus:border-spruce outline-none"
            />
          </div>
        </div>
      </section>
    </div>
  );
}
