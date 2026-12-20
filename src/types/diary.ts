export type Language = 'ru' | 'en';

export type ViewId =
  | 'today'
  | 'feelings'
  | 'thoughts'
  | 'habit'
  | 'people'
  | 'weekly'
  | 'archive';

export type TimeOfDay = 'anytime' | 'morning' | 'afternoon' | 'evening';

export type TaskPriority = 'high' | 'medium' | 'low';

export interface DailyTask {
  id: string;
  text: string;
  completed: boolean;
  timeOfDay: TimeOfDay;
  priority?: TaskPriority;
  createdAt: string;
}

export type InteractionChannel = 'In person' | 'Call' | 'Video' | 'Message' | 'Email';

export type MoodImpact = -2 | -1 | 0 | 1 | 2;

export interface CommunicationEntry {
  id: string;
  personName: string;
  channel: InteractionChannel;
  durationMinutes?: number;
  moodImpact: MoodImpact;
  feelingsDuring?: string[];
  feelingsAfter?: string[];
  note: string;
}

export type HabitStatus = 'done' | 'slipped' | 'unmarked';

export type MoodScore = 1 | 2 | 3 | 4 | 5;

export interface DailyHabitLog {
  status: HabitStatus;
  note: string;
}

export interface HourlyFeelingSlot {
  feelings: string[]; // Built-in feeling IDs or custom feeling strings
  note?: string;
}

export interface DayEntry {
  date: string; // YYYY-MM-DD
  mood: MoodScore | null;
  tasks: DailyTask[];
  communications: CommunicationEntry[];
  gratitudes: [string, string, string, string, string];
  habitLogs: Record<string, DailyHabitLog>; // keyed by MonthlyHabit.id
  hourlyFeelings: Record<string, HourlyFeelingSlot>; // keyed by hour "00".."23"
  hourlyThoughts: Record<string, string>; // keyed by hour "00".."23"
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
  interactions: number;
  avgMoodImpact: number;
  sharePercent: number;
  topChannel: InteractionChannel;
  lastDate: string;
  topFeelingsDuring: string[];
  topFeelingsAfter: string[];
  records: Array<CommunicationEntry & { date: string }>;
}
