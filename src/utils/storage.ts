import {
  addDays,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  parseISO,
  startOfMonth,
  startOfWeek,
  subDays,
} from 'date-fns';
import {
  DailyHabitLog,
  DayEntry,
  DiaryState,
  HourlyFeelingSlot,
  InteractionChannel,
  MonthlyHabit,
  MoodImpact,
  MoodScore,
  PersonStat,
} from '../types/diary';
import {
  createEmptyEntry,
  createEmptyState,
  stripDemoSeedData,
  toDateKey,
} from '../data/seedData';

export const STORAGE_KEY = 'daybook_diary_state_v1';

/**
 * Safely migrates v1 single-habit-per-month snapshots to v2 multi-habit arrays
 * so existing local diary entries are never lost.
 */
function normalizeDiaryState(raw: unknown): DiaryState {
  if (!raw || typeof raw !== 'object') {
    return createEmptyState();
  }
  const parsed = raw as {
    entries?: Record<string, Partial<DayEntry>>;
    monthlyHabits?: Record<string, MonthlyHabit[] | Partial<MonthlyHabit>>;
    weeklyReflections?: DiaryState['weeklyReflections'];
  };

  const normalizedHabits: Record<string, MonthlyHabit[]> = {};
  const legacyPrimaryHabitIdByMonth: Record<string, string> = {};

  if (parsed.monthlyHabits && typeof parsed.monthlyHabits === 'object') {
    Object.entries(parsed.monthlyHabits).forEach(([monthKey, value]) => {
      if (Array.isArray(value)) {
        normalizedHabits[monthKey] = value
          .filter((h) => h && typeof h.title === 'string' && h.title.trim().length > 0)
          .map((h, idx) => ({
            id: h.id || `habit-${monthKey}-${idx}`,
            monthKey: h.monthKey || monthKey,
            title: h.title,
            intention: h.intention ?? '',
            cue: h.cue ?? '',
          }));
      } else if (value && typeof value === 'object' && typeof value.title === 'string') {
        const legacyId = value.id || `legacy-${monthKey}`;
        normalizedHabits[monthKey] = [
          {
            id: legacyId,
            monthKey: value.monthKey || monthKey,
            title: value.title,
            intention: value.intention ?? '',
            cue: value.cue ?? '',
          },
        ];
        legacyPrimaryHabitIdByMonth[monthKey] = legacyId;
      }
    });
  }

  const normalizedEntries: Record<string, DayEntry> = {};
  if (parsed.entries && typeof parsed.entries === 'object') {
    Object.entries(parsed.entries).forEach(([dateKey, entry]) => {
      if (!entry || typeof entry !== 'object') return;
      const monthKey = dateKey.slice(0, 7);
      const habitLogs: Record<string, DailyHabitLog> =
        entry.habitLogs && typeof entry.habitLogs === 'object' ? { ...entry.habitLogs } : {};

      // Migrate legacy single-habit status/note to the first habit of that month if not already migrated
      const legacyStatus = entry.habitStatus;
      const legacyNote = entry.habitNote ?? '';
      if (
        (legacyStatus && legacyStatus !== 'unmarked') ||
        legacyNote.trim().length > 0
      ) {
        const fallbackId =
          legacyPrimaryHabitIdByMonth[monthKey] ?? normalizedHabits[monthKey]?.[0]?.id;
        if (fallbackId && !habitLogs[fallbackId]) {
          habitLogs[fallbackId] = {
            status: legacyStatus ?? 'unmarked',
            note: legacyNote,
          };
        }
      }

      const rawGratitudes = Array.isArray(entry.gratitudes) ? entry.gratitudes : [];
      const gratitudes: [string, string, string, string, string] = [
        typeof rawGratitudes[0] === 'string' ? rawGratitudes[0] : '',
        typeof rawGratitudes[1] === 'string' ? rawGratitudes[1] : '',
        typeof rawGratitudes[2] === 'string' ? rawGratitudes[2] : '',
        typeof rawGratitudes[3] === 'string' ? rawGratitudes[3] : '',
        typeof rawGratitudes[4] === 'string' ? rawGratitudes[4] : '',
      ];

      const hourlyFeelings: Record<string, HourlyFeelingSlot> = {};
      if (entry.hourlyFeelings && typeof entry.hourlyFeelings === 'object') {
        Object.entries(entry.hourlyFeelings).forEach(([hourKey, slot]) => {
          if (!/^\d{2}$/.test(hourKey) || !slot || typeof slot !== 'object') return;
          const list = Array.isArray(slot.feelings)
            ? slot.feelings.filter((f): f is string => typeof f === 'string' && f.trim().length > 0).slice(0, 20)
            : [];
          const note = typeof slot.note === 'string' ? slot.note.slice(0, 1000) : '';
          if (list.length > 0 || note.trim().length > 0) {
            hourlyFeelings[hourKey] = note ? { feelings: list, note } : { feelings: list };
          }
        });
      }

      const hourlyThoughts: Record<string, string> = {};
      if (entry.hourlyThoughts && typeof entry.hourlyThoughts === 'object') {
        Object.entries(entry.hourlyThoughts).forEach(([hourKey, text]) => {
          if (!/^\d{2}$/.test(hourKey) || typeof text !== 'string') return;
          if (text.length > 0) {
            hourlyThoughts[hourKey] = text.slice(0, 3000);
          }
        });
      }

      const normalizedComms = Array.isArray(entry.communications)
        ? entry.communications
            .filter((c) => c && typeof c.personName === 'string')
            .map((c) => ({
              ...c,
              feelingsDuring: Array.isArray(c.feelingsDuring)
                ? c.feelingsDuring.filter((f): f is string => typeof f === 'string' && f.trim().length > 0).slice(0, 20)
                : [],
              feelingsAfter: Array.isArray(c.feelingsAfter)
                ? c.feelingsAfter.filter((f): f is string => typeof f === 'string' && f.trim().length > 0).slice(0, 20)
                : [],
            }))
        : [];

      const normalizedTasks = Array.isArray(entry.tasks)
        ? entry.tasks
            .filter((t) => t && typeof t.text === 'string')
            .map((t) => {
              const priority =
                t.priority === 'high' || t.priority === 'medium' || t.priority === 'low'
                  ? t.priority
                  : undefined;
              return priority ? { ...t, priority } : { ...t };
            })
        : [];

      normalizedEntries[dateKey] = {
        date: entry.date || dateKey,
        mood: entry.mood ?? null,
        tasks: normalizedTasks,
        communications: normalizedComms,
        gratitudes,
        habitLogs,
        hourlyFeelings,
        hourlyThoughts,
        journalNote: typeof entry.journalNote === 'string' ? entry.journalNote : '',
        updatedAt: typeof entry.updatedAt === 'string' ? entry.updatedAt : new Date().toISOString(),
      };
    });
  }

  return stripDemoSeedData({
    entries: normalizedEntries,
    monthlyHabits: normalizedHabits,
    weeklyReflections:
      parsed.weeklyReflections && typeof parsed.weeklyReflections === 'object'
        ? parsed.weeklyReflections
        : {},
    version: 3,
  });
}

export function loadDiaryState(): DiaryState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const empty = createEmptyState();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(empty));
      return empty;
    }
    const normalized = normalizeDiaryState(JSON.parse(raw));
    localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
    return normalized;
  } catch {
    return createEmptyState();
  }
}

export function saveDiaryState(state: DiaryState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function exportDiaryJson(state: DiaryState): void {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `daybook-backup-${format(new Date(), 'yyyy-MM-dd')}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export function parseImportedDiary(jsonText: string): DiaryState | null {
  try {
    const parsed = JSON.parse(jsonText) as Partial<DiaryState>;
    if (!parsed || typeof parsed !== 'object' || !parsed.entries) {
      return null;
    }
    return normalizeDiaryState(parsed);
  } catch {
    return null;
  }
}

export function parseStorageEventValue(raw: string | null): DiaryState | null {
  if (!raw) return null;
  return parseImportedDiary(raw);
}

export function getOrCreateEntry(state: DiaryState, dateKey: string): DayEntry {
  return state.entries[dateKey] ?? createEmptyEntry(dateKey);
}

export function getDayHabitLog(entry: DayEntry | undefined, habitId: string): DailyHabitLog {
  if (!entry || !habitId) return { status: 'unmarked', note: '' };
  return entry.habitLogs[habitId] ?? { status: 'unmarked', note: '' };
}

export function getMoodLabel(mood: MoodScore | number | null): string {
  if (mood === null) return 'Not logged';
  const rounded = Math.round(mood);
  switch (rounded) {
    case 1:
      return 'Rough';
    case 2:
      return 'Low';
    case 3:
      return 'Steady';
    case 4:
      return 'Good';
    case 5:
      return 'Great';
    default:
      return 'Steady';
  }
}

export function getImpactLabel(impact: MoodImpact | number): string {
  if (impact >= 1.25) return 'Uplifting';
  if (impact >= 0.35) return 'Energizing';
  if (impact <= -1.25) return 'Draining';
  if (impact <= -0.35) return 'Tense';
  return 'Neutral';
}

export function formatSignedImpact(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  if (rounded > 0) return `+${rounded.toFixed(1)}`;
  return rounded.toFixed(1);
}

export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return mins === 0 ? `${hrs}h` : `${hrs}h ${mins}m`;
}

export function getWeekStartMonday(date: Date): Date {
  return startOfWeek(date, { weekStartsOn: 1 });
}

export function getWeekDates(weekStart: Date): Date[] {
  return eachDayOfInterval({
    start: weekStart,
    end: addDays(weekStart, 6),
  });
}

export function getMonthCalendarDates(monthDate: Date): Date[] {
  const start = startOfWeek(startOfMonth(monthDate), { weekStartsOn: 1 });
  const end = endOfWeek(endOfMonth(monthDate), { weekStartsOn: 1 });
  return eachDayOfInterval({ start, end });
}

export function countFilledGratitudes(entry: DayEntry): number {
  return entry.gratitudes.filter((g) => g.trim().length > 0).length;
}

export function getAllKnownPeople(entries: Record<string, DayEntry>): string[] {
  const names = new Set<string>();
  Object.values(entries).forEach((entry) => {
    entry.communications.forEach((comm) => {
      const clean = comm.personName.trim();
      if (clean) names.add(clean);
    });
  });
  return Array.from(names).sort((a, b) => a.localeCompare(b));
}

export function computePeopleStats(
  entries: Record<string, DayEntry>,
  dateKeys?: string[]
): PersonStat[] {
  const allowed = dateKeys ? new Set(dateKeys) : null;
  const map = new Map<
    string,
    {
      name: string;
      interactions: number;
      impactSum: number;
      channelCounts: Record<InteractionChannel, number>;
      duringCounts: Map<string, number>;
      afterCounts: Map<string, number>;
      lastDate: string;
      records: Array<{ date: string } & DayEntry['communications'][number]>;
    }
  >();

  let grandTotalInteractions = 0;

  Object.values(entries).forEach((entry) => {
    if (allowed && !allowed.has(entry.date)) return;
    entry.communications.forEach((comm) => {
      const cleanName = comm.personName.trim();
      if (!cleanName) return;
      const key = cleanName.toLowerCase();
      let current = map.get(key);
      if (!current) {
        current = {
          name: cleanName,
          interactions: 0,
          impactSum: 0,
          channelCounts: {
            'In person': 0,
            Call: 0,
            Video: 0,
            Message: 0,
            Email: 0,
          },
          duringCounts: new Map(),
          afterCounts: new Map(),
          lastDate: entry.date,
          records: [],
        };
        map.set(key, current);
      }
      current.interactions += 1;
      current.impactSum += comm.moodImpact;
      current.channelCounts[comm.channel] += 1;
      (comm.feelingsDuring ?? []).forEach((f) => {
        current!.duringCounts.set(f, (current!.duringCounts.get(f) ?? 0) + 1);
      });
      (comm.feelingsAfter ?? []).forEach((f) => {
        current!.afterCounts.set(f, (current!.afterCounts.get(f) ?? 0) + 1);
      });
      if (entry.date > current.lastDate) {
        current.lastDate = entry.date;
      }
      current.records.push({ ...comm, date: entry.date });
      grandTotalInteractions += 1;
    });
  });

  const topFromMap = (counts: Map<string, number>, limit = 3): string[] =>
    Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit)
      .map(([id]) => id);

  const stats: PersonStat[] = Array.from(map.values()).map((item) => {
    const channelEntries = Object.entries(item.channelCounts) as Array<
      [InteractionChannel, number]
    >;
    channelEntries.sort((a, b) => b[1] - a[1]);
    return {
      name: item.name,
      interactions: item.interactions,
      avgMoodImpact: item.interactions > 0 ? item.impactSum / item.interactions : 0,
      sharePercent: grandTotalInteractions > 0 ? (item.interactions / grandTotalInteractions) * 100 : 0,
      topChannel: channelEntries[0][0],
      lastDate: item.lastDate,
      topFeelingsDuring: topFromMap(item.duringCounts),
      topFeelingsAfter: topFromMap(item.afterCounts),
      records: item.records.sort((a, b) => (a.date < b.date ? 1 : -1)),
    };
  });

  return stats.sort((a, b) => b.interactions - a.interactions);
}

export function getDateKeysForRange(range: '7d' | '30d' | 'all'): string[] | undefined {
  if (range === 'all') return undefined;
  const days = range === '7d' ? 7 : 30;
  const today = new Date();
  const keys: string[] = [];
  for (let i = 0; i < days; i += 1) {
    keys.push(toDateKey(subDays(today, i)));
  }
  return keys;
}

export function computeMonthHabitStats(
  entries: Record<string, DayEntry>,
  monthDate: Date,
  habitId: string
): {
  done: number;
  slipped: number;
  unmarked: number;
  daysElapsed: number;
  adherencePercent: number;
  currentStreak: number;
  bestStreak: number;
} {
  const start = startOfMonth(monthDate);
  const end = endOfMonth(monthDate);
  const allDays = eachDayOfInterval({ start, end });
  const todayKey = toDateKey(new Date());

  let done = 0;
  let slipped = 0;
  let unmarked = 0;
  let daysElapsed = 0;
  let runningStreak = 0;
  let bestStreak = 0;

  for (const day of allDays) {
    const key = toDateKey(day);
    const status = getDayHabitLog(entries[key], habitId).status;
    const isPastOrToday = key <= todayKey;

    if (isPastOrToday) {
      daysElapsed += 1;
      if (status === 'done') done += 1;
      else if (status === 'slipped') slipped += 1;
      else unmarked += 1;
    }

    if (status === 'done') {
      runningStreak += 1;
      if (runningStreak > bestStreak) bestStreak = runningStreak;
    } else if (isPastOrToday && status === 'slipped') {
      runningStreak = 0;
    } else if (isPastOrToday && key < todayKey) {
      runningStreak = 0;
    }
  }

  let currentStreak = 0;
  const anchorEndKey = toDateKey(end) < todayKey ? toDateKey(end) : todayKey;
  const elapsedDays = allDays.filter((d) => toDateKey(d) <= anchorEndKey).reverse();
  for (let i = 0; i < elapsedDays.length; i += 1) {
    const key = toDateKey(elapsedDays[i]);
    const status = getDayHabitLog(entries[key], habitId).status;
    if (status === 'done') {
      currentStreak += 1;
    } else if (i === 0 && status === 'unmarked' && key === todayKey) {
      continue;
    } else {
      break;
    }
  }

  const tracked = done + slipped;
  const adherencePercent = tracked > 0 ? Math.round((done / tracked) * 100) : 0;

  return {
    done,
    slipped,
    unmarked,
    daysElapsed,
    adherencePercent,
    currentStreak,
    bestStreak,
  };
}

export function formatShortDate(dateKey: string): string {
  try {
    return format(parseISO(dateKey), 'MMM d');
  } catch {
    return dateKey;
  }
}

export function formatLongDate(dateKey: string): string {
  try {
    return format(parseISO(dateKey), 'EEEE, MMMM d, yyyy');
  } catch {
    return dateKey;
  }
}

export function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}
