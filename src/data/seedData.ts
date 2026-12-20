import { format } from 'date-fns';
import { DayEntry, DiaryState } from '../types/diary';

export const HABIT_PRESETS: Array<{
  titleEn: string;
  titleRu: string;
  intentionEn: string;
  intentionRu: string;
  cueEn: string;
  cueRu: string;
}> = [
  {
    titleEn: "Don't over share",
    titleRu: 'Не рассказывать лишнего',
    intentionEn:
      'Pause before volunteering personal details; share what feels earned and keep quiet energy for myself.',
    intentionRu:
      'Делать паузу перед тем, как делиться личным; говорить там, где есть настоящее доверие.',
    cueEn: 'Take one slow breath before answering personal questions.',
    cueRu: 'Один медленный вдох перед ответом на личный вопрос.',
  },
  {
    titleEn: 'Pause before replying',
    titleRu: 'Пауза перед ответом',
    intentionEn:
      'Wait ten minutes on reactive messages so responses reflect calm clarity instead of urgency.',
    intentionRu:
      'Подождать десять минут на эмоциональные сообщения, чтобы отвечать спокойно и ясно.',
    cueEn: 'Draft the reply mentally before opening the chat thread.',
    cueRu: 'Сначала сформулировать ответ в голове, потом открывать чат.',
  },
  {
    titleEn: 'No screens after 10 pm',
    titleRu: 'Без экранов после 22:00',
    intentionEn: 'Give my mind a quiet hour of reading or stretching before sleep.',
    intentionRu: 'Дать уму тихий час с книгой или растяжкой перед сном.',
    cueEn: 'Charge my phone across the room at 9:55 pm.',
    cueRu: 'Поставить телефон на зарядку вдали от кровати в 21:55.',
  },
  {
    titleEn: '20-minute outdoor walk',
    titleRu: 'Прогулка 20 минут',
    intentionEn: 'Step outside without podcasts once a day to notice the light and reset my mood.',
    intentionRu: 'Выходить на улицу раз в день без подкастов, чтобы перезагрузить состояние.',
    cueEn: 'Put on shoes right after lunch.',
    cueRu: 'Надеть обувь сразу после обеда.',
  },
  {
    titleEn: 'Single-task mornings',
    titleRu: 'Одно дело с утра',
    intentionEn:
      'Finish one meaningful block of work before checking email or group messages.',
    intentionRu: 'Завершить один важный блок до проверки почты и чатов.',
    cueEn: 'Keep notifications muted until 10:30 am.',
    cueRu: 'Держать уведомления выключенными до 10:30.',
  },
  {
    titleEn: 'Ask one curious question',
    titleRu: 'Один искренний вопрос',
    intentionEn: 'Listen more deeply in conversations instead of rushing to give advice.',
    intentionRu: 'Слушать глубже в разговорах вместо спешки давать советы.',
    cueEn: 'Follow up with "What felt most important about that?"',
    cueRu: 'Спросить: «Что в этом было самым важным для тебя?»',
  },
];

export function toDateKey(date: Date): string {
  return format(date, 'yyyy-MM-dd');
}

export function toMonthKey(date: Date): string {
  return format(date, 'yyyy-MM');
}

export function createEmptyEntry(dateKey: string): DayEntry {
  return {
    date: dateKey,
    mood: null,
    tasks: [],
    communications: [],
    gratitudes: ['', '', '', '', ''],
    habitLogs: {},
    hourlyFeelings: {},
    hourlyThoughts: {},
    journalNote: '',
    updatedAt: new Date().toISOString(),
  };
}

export function createEmptyState(): DiaryState {
  return {
    entries: {},
    monthlyHabits: {},
    weeklyReflections: {},
    version: 3,
  };
}

const KNOWN_SEED_JOURNAL_NOTES = new Set([
  'A steady start. Clearing my desk first thing changed the whole pace of the morning.',
  'Bit foggy after lunch, but stayed patient with myself and got the essentials wrapped.',
  'One of those rare crisp days where everything clicks without forcing it.',
  'Focused energy through noon. Good reminder that keeping a few details private protects peace.',
  'Felt stretched thin today. Notice how quickly over-sharing leaves me second-guessing myself.',
  'Rebounded nicely from yesterday. Simplicity in schedule and speech works wonders.',
  'Good momentum all afternoon. Had a short honest realization about who brings lightness into my week.',
  'Practiced shorter calls today and ended the evening feeling spacious instead of drained.',
  'Slow morning, clear head, warm lunch with Sam. Ready for the week ahead.',
  'Good morning energy. Taking a quiet pause midday to check tasks and write gratitudes.',
]);

const KNOWN_SEED_GRATITUDES = new Set([
  'Crisp morning air on my walk to the corner bakery',
  'A warm cup of roasted green tea before opening my laptop',
  'Finishing my reading notes without rushing',
  'Clean linen sheets ready for tonight',
  'Maya remembering to ask about my doctor appointment',
  'Quiet twenty minutes reading by the window',
  'Leftover soup saving me from cooking late',
  'Friendly nod from the neighbor walking their dog',
  'Finishing a tricky spreadsheet cleanly',
  'Listening to an old favorite album on headphones',
  'Unexpected hour of afternoon sunshine on the balcony',
  'Laughing so hard with Elena over dinner',
  'Strong legs on my evening walk',
  'A clean inbox before 5 pm',
  'Remembering how far I have come since last winter',
  'First sip of filter coffee at the kitchen table',
  'Library book hold finally arriving',
  'Supportive note from Mom checking in gently',
  'Getting all laundry folded the same evening',
  'Quiet rain hitting the window around 9 pm',
  'Taking an unscheduled twenty-minute nap after work',
  'Warm shower resetting a stressful afternoon',
  'Sam bringing home fresh oranges',
  'Saying no to a late evening meeting',
  'My body signaling clearly when I need rest',
  'Sleeping a full eight hours',
  'Gentle encouragement from David on a tight deadline',
  'Fresh notebook ink gliding smoothly',
  'Cooking a proper breakfast instead of rushing',
  'Evening quiet with zero phone notifications',
  'Crisp frost on the rooftops at sunrise',
  'Uninterrupted two-hour focus block',
  'Elena sharing a podcast that genuinely resonated',
  'Hot lemon ginger tea after my walk',
  'Feeling proud of holding my calm',
  'Ending a phone call kindly right when I needed to',
  'Homemade oat pancakes with berries',
  'Cozy wool socks on a chilly afternoon',
  'Smooth transit ride with a window seat',
  'Progress on my personal finances sheet',
  'No alarm clock waking me up naturally',
  'Sunbeams across the wooden floor',
  'Slow homemade lunch with Sam',
  'Feeling physically rested in my neck and shoulders',
  'Keeping steady with my monthly habits all weekend',
  'Quiet house for the first hour of the morning',
  'Freshly brewed green tea while writing this page',
  'A clear shortlist of priorities instead of a huge list',
]);

const SEED_HABIT_ID_RE = /^habit-\d{4}-\d{2}-(overshare|walk)$/;

/**
 * Strips previously seeded demo items while keeping everything the user added themselves.
 */
export function stripDemoSeedData(state: DiaryState): DiaryState {
  const cleanedHabits: DiaryState['monthlyHabits'] = {};
  Object.entries(state.monthlyHabits).forEach(([monthKey, list]) => {
    const filtered = list.filter((h) => !SEED_HABIT_ID_RE.test(h.id));
    if (filtered.length > 0) cleanedHabits[monthKey] = filtered;
  });

  const cleanedEntries: DiaryState['entries'] = {};
  Object.entries(state.entries).forEach(([dateKey, entry]) => {
    const tasks = entry.tasks.filter((t) => !t.id.startsWith('seed-task-'));
    const communications = entry.communications.filter((c) => !c.id.startsWith('seed-comm-'));
    const habitLogs: DayEntry['habitLogs'] = {};
    Object.entries(entry.habitLogs ?? {}).forEach(([hId, log]) => {
      if (!SEED_HABIT_ID_RE.test(hId)) habitLogs[hId] = log;
    });
    const gratitudes: [string, string, string, string, string] = [
      KNOWN_SEED_GRATITUDES.has(entry.gratitudes[0]) ? '' : entry.gratitudes[0],
      KNOWN_SEED_GRATITUDES.has(entry.gratitudes[1]) ? '' : entry.gratitudes[1],
      KNOWN_SEED_GRATITUDES.has(entry.gratitudes[2]) ? '' : entry.gratitudes[2],
      KNOWN_SEED_GRATITUDES.has(entry.gratitudes[3]) ? '' : entry.gratitudes[3],
      KNOWN_SEED_GRATITUDES.has(entry.gratitudes[4]) ? '' : entry.gratitudes[4],
    ];
    const journalNote = KNOWN_SEED_JOURNAL_NOTES.has(entry.journalNote.trim())
      ? ''
      : entry.journalNote;

    // Clear mood only when the entire day came solely from the seeded demo entry
    const wasPureSeedDay =
      KNOWN_SEED_JOURNAL_NOTES.has(entry.journalNote.trim()) &&
      tasks.length === 0 &&
      communications.length === 0 &&
      Object.keys(habitLogs).length === 0 &&
      gratitudes.every((g) => !g.trim()) &&
      Object.keys(entry.hourlyFeelings ?? {}).length === 0 &&
      Object.keys(entry.hourlyThoughts ?? {}).length === 0;

    const mood = wasPureSeedDay ? null : entry.mood;

    const hasAnyContent =
      mood !== null ||
      tasks.length > 0 ||
      communications.length > 0 ||
      gratitudes.some((g) => g.trim().length > 0) ||
      Object.keys(habitLogs).length > 0 ||
      Object.keys(entry.hourlyFeelings ?? {}).length > 0 ||
      Object.keys(entry.hourlyThoughts ?? {}).length > 0 ||
      journalNote.trim().length > 0;

    if (hasAnyContent) {
      cleanedEntries[dateKey] = {
        ...entry,
        mood,
        tasks,
        communications,
        gratitudes,
        habitLogs,
        hourlyFeelings: entry.hourlyFeelings ?? {},
        hourlyThoughts: entry.hourlyThoughts ?? {},
        journalNote,
      };
    }
  });

  return {
    entries: cleanedEntries,
    monthlyHabits: cleanedHabits,
    weeklyReflections: state.weeklyReflections,
    version: 3,
  };
}
