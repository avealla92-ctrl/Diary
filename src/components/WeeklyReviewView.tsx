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
import { Check, ChevronLeft, ChevronRight, X, ArrowUpRight } from 'lucide-react';
import { DayEntry, HabitStatus, MonthlyHabit, WeeklyReflection } from '../types/diary';
import { toDateKey, toMonthKey } from '../data/seedData';
import {
  computePeopleStats,
  countFilledGratitudes,
  formatDuration,
  formatSignedImpact,
  getDayHabitLog,
  getImpactLabel,
  getMoodLabel,
  getWeekDates,
} from '../utils/storage';
import { playClickSound, playUncheckSound } from '../utils/feedback';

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
      const commMins = entry
        ? entry.communications.reduce((sum, c) => sum + c.durationMinutes, 0)
        : 0;
      return {
        dateKey: key,
        dayShort: format(d, 'EEE'),
        dateLabel: format(d, 'MMM d'),
        mood,
        doneTasks,
        remainingTasks: Math.max(0, totalTasks - doneTasks),
        totalTasks,
        gratitudes,
        commMins,
      };
    });
  }, [weekDates, entries]);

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

  const peopleStats = useMemo(() => computePeopleStats(entries, weekKeys), [entries, weekKeys]);
  const totalCommMinutes = peopleStats.reduce((sum, p) => sum + p.totalMinutes, 0);

  const mostTimePerson = peopleStats[0] ?? null;
  const bestEnergyPerson = useMemo(() => {
    if (peopleStats.length === 0) return null;
    return [...peopleStats].sort((a, b) => b.avgMoodImpact - a.avgMoodImpact)[0];
  }, [peopleStats]);
  const drainingPerson = useMemo(() => {
    const negs = peopleStats.filter((p) => p.avgMoodImpact < 0);
    if (negs.length === 0) return null;
    return negs.sort((a, b) => a.avgMoodImpact - b.avgMoodImpact)[0];
  }, [peopleStats]);

  // Brief natural-language summary
  const summaryNote = useMemo(() => {
    const parts: string[] = [];
    if (avgMood !== null) {
      parts.push(
        `Average mood sat at ${avgMood.toFixed(1)} out of 5 (${getMoodLabel(avgMood).toLowerCase()}) across ${loggedMoods.length} logged ${loggedMoods.length === 1 ? 'day' : 'days'}.`
      );
    }
    if (mostTimePerson) {
      parts.push(
        `You spent the most time talking with ${mostTimePerson.name} (${formatDuration(mostTimePerson.totalMinutes)}).`
      );
    }
    if (bestEnergyPerson && drainingPerson && bestEnergyPerson.name !== drainingPerson.name) {
      parts.push(
        `Conversations with ${bestEnergyPerson.name} felt most uplifting, while time with ${drainingPerson.name} tended to weigh on your mood.`
      );
    } else if (bestEnergyPerson && bestEnergyPerson.avgMoodImpact > 0) {
      parts.push(
        `Interactions with ${bestEnergyPerson.name} had the strongest positive lift on your energy.`
      );
    }
    if (parts.length === 0) {
      return 'Add daily moods, tasks, gratitudes, and conversations to build your weekly summary.';
    }
    return parts.join(' ');
  }, [avgMood, loggedMoods.length, mostTimePerson, bestEnergyPerson, drainingPerson]);

  const weekLabel = `${format(weekStart, 'MMM d')} – ${format(weekEndDate, 'MMM d, yyyy')}`;

  return (
    <div className="space-y-6">
      {/* Editorial Banner with Scrim */}
      <section className="relative rounded-xl overflow-hidden border border-line min-h-[188px] flex items-end bg-ink">
        {!imgFailed && (
          <img
            src="/src/assets/images/diary_weekly_cover_1797778391306.jpg"
            alt="Open linen notebook and green tea mug on a calm stone desk"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="absolute inset-0 w-full h-full object-cover"
          />
        )}
        <div
          className="absolute inset-0 bg-gradient-to-t from-[#0F172A]/85 via-[#0F172A]/45 to-[#0F172A]/20"
          aria-hidden="true"
        />

        <div className="relative z-10 w-full p-6 sm:p-7 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-xs text-white/80">Weekly review</p>
            <h1 className="font-serif text-3xl sm:text-[34px] font-medium tracking-tight text-white leading-tight">
              {weekLabel}
            </h1>
          </div>

          <div className="flex items-center bg-white/15 backdrop-blur-sm border border-white/25 rounded-lg p-0.5 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => onChangeWeek(subWeeks(weekStart, 1))}
              className="p-2 rounded-md text-white hover:bg-white/20 cursor-pointer"
              aria-label="Previous week"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-2.5 text-xs font-mono tabular-nums text-white whitespace-nowrap">
              {format(weekStart, 'MMM d')}
            </span>
            <button
              type="button"
              onClick={() => onChangeWeek(addWeeks(weekStart, 1))}
              className="p-2 rounded-md text-white hover:bg-white/20 cursor-pointer"
              aria-label="Next week"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {/* Brief written synthesis */}
      <p className="text-sm text-ink-secondary leading-relaxed max-w-3xl px-1">{summaryNote}</p>

      {/* 4-column metric strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 bg-surface border border-line rounded-xl overflow-hidden">
        <div className="p-5 border-b border-r lg:border-b-0 border-line">
          <p className="text-xs text-ink-muted">Average mood</p>
          <p className="text-2xl font-mono font-medium tabular-nums text-ink mt-1.5">
            {avgMood !== null ? avgMood.toFixed(1) : '—'}
            {avgMood !== null && <span className="text-sm text-ink-muted"> / 5</span>}
          </p>
          <p className="text-xs text-ink-muted mt-1">
            {avgMood !== null ? `${getMoodLabel(avgMood)} · ${loggedMoods.length} days` : 'Not logged'}
          </p>
        </div>

        <div className="p-5 border-b lg:border-b-0 lg:border-r border-line">
          <p className="text-xs text-ink-muted">Tasks completed</p>
          <p className="text-2xl font-mono font-medium tabular-nums text-ink mt-1.5">
            {doneTasks}
            <span className="text-sm text-ink-muted"> / {totalTasks}</span>
          </p>
          <p className="text-xs text-ink-muted mt-1 font-mono tabular-nums">
            {totalTasks > 0 ? `${taskPercent}% done` : 'No tasks logged'}
          </p>
        </div>

        <div className="p-5 border-r border-line">
          <p className="text-xs text-ink-muted">Gratitudes written</p>
          <p className="text-2xl font-mono font-medium tabular-nums text-ink mt-1.5">
            {totalGratitudes}
            <span className="text-sm text-ink-muted"> / 35</span>
          </p>
          <p className="text-xs text-ink-muted mt-1 font-mono tabular-nums">
            {Math.round((totalGratitudes / 35) * 100)}% of weekly goal
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs text-ink-muted">Monthly habits</p>
          <p className="text-2xl font-mono font-medium tabular-nums text-spruce mt-1.5">
            {habitDoneCount}
            <span className="text-sm text-ink-muted"> / {habitGoalTotal}</span>
          </p>
          <p className="text-xs text-ink-muted mt-1 truncate font-mono tabular-nums">
            {activeHabits.length === 0
              ? 'No habits set'
              : habitSlippedCount > 0
                ? `${habitSlippedCount} slipped · ${activeHabits.length} ${activeHabits.length === 1 ? 'habit' : 'habits'}`
                : `${activeHabits.length} ${activeHabits.length === 1 ? 'habit' : 'habits'} active`}
          </p>
        </div>
      </section>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Mood Trend Line/Area Chart */}
        <section className="lg:col-span-7 bg-surface border border-line rounded-xl p-6 space-y-4">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="font-serif text-xl font-medium text-ink">Mood trend</h2>
            <span className="text-xs text-ink-muted">1 Rough – 5 Great</span>
          </div>
          <div className="h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={daySeries} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="moodFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#1D5C4E" stopOpacity={0.18} />
                    <stop offset="95%" stopColor="#1D5C4E" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E6EC" vertical={false} />
                <XAxis
                  dataKey="dayShort"
                  tick={{ fontSize: 12, fill: '#475569' }}
                  axisLine={{ stroke: '#E2E6EC' }}
                  tickLine={false}
                />
                <YAxis
                  domain={[1, 5]}
                  ticks={[1, 2, 3, 4, 5]}
                  tick={{ fontSize: 11, fill: '#64748B', fontFamily: 'IBM Plex Mono' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const d = payload[0].payload as (typeof daySeries)[number];
                    return (
                      <div className="bg-surface border border-line rounded-lg px-3 py-2 text-xs shadow-sm space-y-0.5">
                        <p className="font-medium text-ink">
                          {d.dayShort}, {d.dateLabel}
                        </p>
                        <p className="text-spruce font-mono tabular-nums">
                          Mood: {d.mood !== null ? `${d.mood}/5 (${getMoodLabel(d.mood)})` : '—'}
                        </p>
                        <p className="text-ink-secondary font-mono tabular-nums">
                          Tasks: {d.doneTasks}/{d.totalTasks} · Gratitudes: {d.gratitudes}/5
                        </p>
                      </div>
                    );
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="mood"
                  stroke="#1D5C4E"
                  strokeWidth={2}
                  fill="url(#moodFill)"
                  connectNulls
                  dot={{ r: 4, fill: '#FFFFFF', stroke: '#1D5C4E', strokeWidth: 2 }}
                  activeDot={{ r: 5, fill: '#1D5C4E' }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Daily Task Completion Bar Chart */}
        <section className="lg:col-span-5 bg-surface border border-line rounded-xl p-6 space-y-4">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="font-serif text-xl font-medium text-ink">Tasks by day</h2>
            <span className="text-xs text-ink-muted">Completed vs open</span>
          </div>
          <div className="h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={daySeries} margin={{ top: 10, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E6EC" vertical={false} />
                <XAxis
                  dataKey="dayShort"
                  tick={{ fontSize: 12, fill: '#475569' }}
                  axisLine={{ stroke: '#E2E6EC' }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: '#64748B', fontFamily: 'IBM Plex Mono' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: '#F0F2F5' }}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const d = payload[0].payload as (typeof daySeries)[number];
                    return (
                      <div className="bg-surface border border-line rounded-lg px-3 py-2 text-xs shadow-sm space-y-0.5">
                        <p className="font-medium text-ink">
                          {d.dayShort}, {d.dateLabel}
                        </p>
                        <p className="font-mono tabular-nums text-spruce">Done: {d.doneTasks}</p>
                        <p className="font-mono tabular-nums text-ink-muted">
                          Open: {d.remainingTasks}
                        </p>
                      </div>
                    );
                  }}
                />
                <Bar dataKey="doneTasks" stackId="a" fill="#1D5C4E" radius={[0, 0, 2, 2]} barSize={24} />
                <Bar
                  dataKey="remainingTasks"
                  stackId="a"
                  fill="#DCE1E8"
                  radius={[3, 3, 0, 0]}
                  barSize={24}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Habit Week Row + People Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* People & Mood Impact */}
        <section className="lg:col-span-7 bg-surface border border-line rounded-xl p-6 space-y-4">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <h2 className="font-serif text-xl font-medium text-ink">People this week</h2>
              <p className="text-xs text-ink-muted mt-0.5 font-mono tabular-nums">
                {formatDuration(totalCommMinutes)} across {peopleStats.length}{' '}
                {peopleStats.length === 1 ? 'person' : 'people'}
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenPeople}
              className="inline-flex items-center gap-1 text-xs font-medium text-spruce hover:underline cursor-pointer whitespace-nowrap"
            >
              <span>Full analysis</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {peopleStats.length === 0 ? (
            <p className="text-sm text-ink-muted py-4 border-t border-line">
              No conversations recorded during this week.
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
                    <div className="min-w-0">
                      <p className="font-medium text-ink truncate">{person.name}</p>
                      <p className="text-xs text-ink-muted">
                        {person.interactions}{' '}
                        {person.interactions === 1 ? 'talk' : 'talks'} · {person.topChannel}
                      </p>
                    </div>
                    <div className="text-right shrink-0 space-y-0.5">
                      <p className="text-xs font-mono tabular-nums text-ink">
                        {formatDuration(person.totalMinutes)}
                      </p>
                      <p className={`text-xs font-medium ${impactColor}`}>
                        <span className="font-mono tabular-nums">
                          {formatSignedImpact(person.avgMoodImpact)}
                        </span>{' '}
                        {getImpactLabel(person.avgMoodImpact)}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Weekly Habit Strip */}
        <section className="lg:col-span-5 bg-surface border border-line rounded-xl p-6 space-y-4">
          <div>
            <h2 className="font-serif text-xl font-medium text-ink">
              Habits this week
            </h2>
            <p className="text-xs text-ink-muted mt-0.5">
              Tap any day to toggle held steady or slipped
            </p>
          </div>

          {activeHabits.length === 0 ? (
            <p className="text-sm text-ink-muted py-3">
              No habits configured for this month yet.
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
                            ? 'bg-spruce text-white border-spruce'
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
                            aria-label={`${habit.title} on ${day.dateLabel}: ${status}`}
                          >
                            <span className="text-[10px] font-medium">{day.dayShort[0]}</span>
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
              <span className="text-ink-secondary font-medium">Weekly gratitudes</span>
              <span className="font-mono tabular-nums text-ink-muted">{totalGratitudes} / 35</span>
            </div>
            <div className="grid grid-cols-7 gap-1.5">
              {daySeries.map((day) => (
                <button
                  key={day.dateKey}
                  type="button"
                  onClick={() => onJumpToDay(day.dateKey)}
                  title={`${day.dateLabel}: ${day.gratitudes}/5 gratitudes`}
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
      <section className="bg-surface border border-line rounded-xl p-6 space-y-5">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="font-serif text-xl font-medium text-ink">Weekly reflection</h2>
          <span className="text-xs text-ink-muted">Saved automatically</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="space-y-2">
            <label htmlFor="ref-highlights" className="text-xs font-medium text-ink-secondary block">
              Highlights &amp; small wins
            </label>
            <textarea
              id="ref-highlights"
              rows={4}
              value={reflection?.highlights ?? ''}
              onChange={(e) => onUpdateReflection(weekStartKey, { highlights: e.target.value })}
              placeholder="What felt steady, proud, or worth remembering?"
              className="w-full text-sm text-ink placeholder:text-ink-muted bg-canvas border border-line rounded-lg p-3 resize-y focus:bg-surface focus:border-spruce outline-none"
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="ref-drain" className="text-xs font-medium text-ink-secondary block">
              What drained my energy
            </label>
            <textarea
              id="ref-drain"
              rows={4}
              value={reflection?.energyDrain ?? ''}
              onChange={(e) => onUpdateReflection(weekStartKey, { energyDrain: e.target.value })}
              placeholder="Situations, habits, or conversations that felt heavy..."
              className="w-full text-sm text-ink placeholder:text-ink-muted bg-canvas border border-line rounded-lg p-3 resize-y focus:bg-surface focus:border-spruce outline-none"
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="ref-focus" className="text-xs font-medium text-ink-secondary block">
              Intention for next week
            </label>
            <textarea
              id="ref-focus"
              rows={4}
              value={reflection?.nextWeekFocus ?? ''}
              onChange={(e) => onUpdateReflection(weekStartKey, { nextWeekFocus: e.target.value })}
              placeholder="One gentle boundary or focus to carry forward..."
              className="w-full text-sm text-ink placeholder:text-ink-muted bg-canvas border border-line rounded-lg p-3 resize-y focus:bg-surface focus:border-spruce outline-none"
            />
          </div>
        </div>
      </section>
    </div>
  );
}
