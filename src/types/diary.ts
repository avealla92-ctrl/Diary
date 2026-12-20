export type ViewId = 'today' | 'habit' | 'people' | 'weekly' | 'archive';

export type TimeOfDay = 'anytime' | 'morning' | 'afternoon' | 'evening';

export interface DailyTask {
  id: string;
  text: string;
  completed: boolean;
  timeOfDay: TimeOfDay;
  createdAt: string;
}

export type InteractionChannel = 'In person' | 'Call' | 'Video' | 'Message' | 'Email';

export type MoodImpact = -2 | -1 | 0 | 1 | 2;

export interface CommunicationEntry {
  id: string;
  personName: string;
  channel: InteractionChannel;
  durationMinutes: number;
  moodImpact: MoodImpact;
  note: string;
}

export type HabitStatus = 'done' | 'slipped' | 'unmarked';

export type MoodScore = 1 | 2 | 3 | 4 | 5;

export interface DailyHabitLog {
  status: HabitStatus;
  note: string;
}

export interface DayEntry {
  date: string; // YYYY-MM-DD
  mood: MoodScore | null;
  tasks: DailyTask[];
  communications: CommunicationEntry[];
  gratitudes: [string, string, string, string, string];
  habitLogs: Record<string, DailyHabitLog>; // keyed by MonthlyHabit.id
  // Legacy single-habit fields kept optional for backward-compatible migration
  habitStatus?: HabitStatus;
  habitNote?: string;
  journalNote: string;
  updatedAt: string;
}

export interface MonthlyHabit {
  id: string;
  monthKey: string; // YYYY-MM
  title: string;
  intention: string;
  cue: string;
}

export interface WeeklyReflection {
  weekStart: string; // YYYY-MM-DD (Monday)
  highlights: string;
  energyDrain: string;
  nextWeekFocus: string;
  updatedAt: string;
}

export interface DiaryState {
  entries: Record<string, DayEntry>;
  monthlyHabits: Record<string, MonthlyHabit[]>;
  weeklyReflections: Record<string, WeeklyReflection>;
  version: number;
}

export interface PersonStat {
  name: string;
  totalMinutes: number;
  interactions: number;
  avgMoodImpact: number;
  sharePercent: number;
  topChannel: InteractionChannel;
  lastDate: string;
  records: Array<CommunicationEntry & { date: string }>;
}
