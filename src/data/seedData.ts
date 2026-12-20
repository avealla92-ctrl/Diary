import { format, startOfMonth, subDays, isBefore, isSameDay } from 'date-fns';
import {
  DailyHabitLog,
  DayEntry,
  DiaryState,
  HabitStatus,
  MonthlyHabit,
  MoodScore,
} from '../types/diary';

export const HABIT_PRESETS: Array<{ title: string; intention: string; cue: string }> = [
  {
    title: "Don't over share",
    intention: 'Pause before volunteering personal details; share what feels earned and keep quiet energy for myself.',
    cue: 'Take one slow breath before answering personal questions.',
  },
  {
    title: 'Pause before replying',
    intention: 'Wait ten minutes on reactive messages so responses reflect calm clarity instead of urgency.',
    cue: 'Draft the reply mentally before opening the chat thread.',
  },
  {
    title: 'No screens after 10 pm',
    intention: 'Give my mind a quiet hour of reading or stretching before sleep.',
    cue: 'Charge my phone across the room at 9:55 pm.',
  },
  {
    title: '20-minute outdoor walk',
    intention: 'Step outside without podcasts once a day to notice the light and reset my mood.',
    cue: 'Put on shoes right after lunch.',
  },
  {
    title: 'Single-task mornings',
    intention: 'Finish one meaningful block of work before checking email or group messages.',
    cue: 'Keep notifications muted until 10:30 am.',
  },
  {
    title: 'Ask one curious question',
    intention: 'Listen more deeply in conversations instead of rushing to give advice.',
    cue: 'Follow up with "What felt most important about that?"',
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
    journalNote: '',
    updatedAt: new Date().toISOString(),
  };
}

export function createSeedState(): DiaryState {
  const today = new Date();
  const entries: Record<string, DayEntry> = {};
  const monthStart = startOfMonth(today);
  const currentMonthKey = toMonthKey(today);

  const habitOneId = `habit-${currentMonthKey}-overshare`;
  const habitTwoId = `habit-${currentMonthKey}-walk`;

  const monthlyHabits: Record<string, MonthlyHabit[]> = {
    [currentMonthKey]: [
      {
        id: habitOneId,
        monthKey: currentMonthKey,
        title: "Don't over share",
        intention:
          'Keep personal boundaries calm and intentional. Share when there is genuine trust rather than filling silence.',
        cue: 'Pause for one breath before explaining myself in meetings or group chats.',
      },
      {
        id: habitTwoId,
        monthKey: currentMonthKey,
        title: '20-minute outdoor walk',
        intention:
          'Step outside without podcasts once a day to clear my head and keep evening energy steady.',
        cue: 'Put on shoes right after lunch.',
      },
    ],
  };

  // Seed habit status earlier in the current month
  const cursor = new Date(monthStart);
  let dayIdx = 0;
  while (isBefore(cursor, today) && !isSameDay(cursor, today)) {
    const key = toDateKey(cursor);
    const statusOne: HabitStatus = dayIdx % 6 === 4 ? 'slipped' : 'done';
    const statusTwo: HabitStatus = dayIdx % 5 === 2 ? 'slipped' : 'done';
    const habitLogs: Record<string, DailyHabitLog> = {
      [habitOneId]: {
        status: statusOne,
        note:
          statusOne === 'slipped'
            ? 'Shared too much context about weekend plans during a tense check-in.'
            : dayIdx % 3 === 0
              ? 'Kept answers concise and felt much calmer afterward.'
              : '',
      },
      [habitTwoId]: {
        status: statusTwo,
        note: statusTwo === 'slipped' ? 'Heavy rain all afternoon; skipped going out.' : '',
      },
    };
    entries[key] = {
      ...createEmptyEntry(key),
      habitLogs,
    };
    cursor.setDate(cursor.getDate() + 1);
    dayIdx += 1;
  }

  // Detailed diary entries for the last 10 days including today
  const sampleDays: Array<{
    daysAgo: number;
    mood: MoodScore;
    habitStatus: HabitStatus;
    habitNote: string;
    walkStatus: HabitStatus;
    walkNote: string;
    journalNote: string;
    gratitudes: [string, string, string, string, string];
    tasks: Array<{ text: string; completed: boolean; timeOfDay: 'morning' | 'afternoon' | 'evening' | 'anytime' }>;
    comms: Array<{
      personName: string;
      channel: 'In person' | 'Call' | 'Video' | 'Message' | 'Email';
      durationMinutes: number;
      moodImpact: -2 | -1 | 0 | 1 | 2;
      note: string;
    }>;
  }> = [
    {
      daysAgo: 9,
      mood: 4,
      habitStatus: 'done',
      habitNote: 'Listened more during the afternoon call.',
      walkStatus: 'done',
      walkNote: 'Walked past the park after lunch.',
      journalNote: 'A steady start. Clearing my desk first thing changed the whole pace of the morning.',
      gratitudes: [
        'Crisp morning air on my walk to the corner bakery',
        'A warm cup of roasted green tea before opening my laptop',
        'Finishing my reading notes without rushing',
        'Clean linen sheets ready for tonight',
        'Maya remembering to ask about my doctor appointment',
      ],
      tasks: [
        { text: 'Outline quarterly budget notes', completed: true, timeOfDay: 'morning' },
        { text: 'Pick up prescription from pharmacy', completed: true, timeOfDay: 'afternoon' },
        { text: 'Water living room plants', completed: true, timeOfDay: 'evening' },
      ],
      comms: [
        {
          personName: 'Maya Chen',
          channel: 'In person',
          durationMinutes: 45,
          moodImpact: 2,
          note: 'Coffee catch-up before work. Always leave feeling grounded.',
        },
        {
          personName: 'David Park',
          channel: 'Video',
          durationMinutes: 30,
          moodImpact: 1,
          note: 'Clear planning call with zero drama.',
        },
      ],
    },
    {
      daysAgo: 8,
      mood: 3,
      habitStatus: 'done',
      habitNote: 'Resisted venting in the team channel.',
      walkStatus: 'done',
      walkNote: '',
      journalNote: 'Bit foggy after lunch, but stayed patient with myself and got the essentials wrapped.',
      gratitudes: [
        'Quiet twenty minutes reading by the window',
        'Leftover soup saving me from cooking late',
        'Friendly nod from the neighbor walking their dog',
        'Finishing a tricky spreadsheet cleanly',
        'Listening to an old favorite album on headphones',
      ],
      tasks: [
        { text: 'Send invoice follow-up', completed: true, timeOfDay: 'morning' },
        { text: 'Reorganize coat closet', completed: false, timeOfDay: 'evening' },
        { text: 'Prepare questions for Thursday review', completed: true, timeOfDay: 'afternoon' },
      ],
      comms: [
        {
          personName: 'Jordan Ellis',
          channel: 'Call',
          durationMinutes: 40,
          moodImpact: -1,
          note: 'Long venting call about work politics. Felt noticeably tense afterward.',
        },
        {
          personName: 'Sam Rivera',
          channel: 'Message',
          durationMinutes: 15,
          moodImpact: 0,
          note: 'Quick coordination about Saturday grocery run.',
        },
      ],
    },
    {
      daysAgo: 7,
      mood: 5,
      habitStatus: 'done',
      habitNote: 'Felt natural keeping boundaries light and warm.',
      walkStatus: 'done',
      walkNote: 'Bright sunset loop along the river.',
      journalNote: 'One of those rare crisp days where everything clicks without forcing it.',
      gratitudes: [
        'Unexpected hour of afternoon sunshine on the balcony',
        'Laughing so hard with Elena over dinner',
        'Strong legs on my evening walk',
        'A clean inbox before 5 pm',
        'Remembering how far I have come since last winter',
      ],
      tasks: [
        { text: 'Deep work draft for client deck', completed: true, timeOfDay: 'morning' },
        { text: 'Call dentist to confirm cleaning', completed: true, timeOfDay: 'afternoon' },
        { text: 'Cook roasted carrots and lentils', completed: true, timeOfDay: 'evening' },
      ],
      comms: [
        {
          personName: 'Elena Novak',
          channel: 'In person',
          durationMinutes: 95,
          moodImpact: 2,
          note: 'Dinner at the noodle shop. Honest, easy conversation without draining energy.',
        },
        {
          personName: 'David Park',
          channel: 'Email',
          durationMinutes: 10,
          moodImpact: 1,
          note: 'Thoughtful feedback on the draft.',
        },
      ],
    },
    {
      daysAgo: 6,
      mood: 4,
      habitStatus: 'done',
      habitNote: 'Held back personal worry when chatting casually.',
      walkStatus: 'done',
      walkNote: '',
      journalNote: 'Focused energy through noon. Good reminder that keeping a few details private protects peace.',
      gratitudes: [
        'First sip of filter coffee at the kitchen table',
        'Library book hold finally arriving',
        'Supportive note from Mom checking in gently',
        'Getting all laundry folded the same evening',
        'Quiet rain hitting the window around 9 pm',
      ],
      tasks: [
        { text: 'Finalize Monday agenda', completed: true, timeOfDay: 'morning' },
        { text: 'Return overdue parcel', completed: true, timeOfDay: 'afternoon' },
        { text: 'Stretch shoulders for 10 minutes', completed: true, timeOfDay: 'evening' },
        { text: 'Back up laptop photos', completed: false, timeOfDay: 'anytime' },
      ],
      comms: [
        {
          personName: 'Mom',
          channel: 'Call',
          durationMinutes: 35,
          moodImpact: 1,
          note: 'Warm conversation about gardening and holiday recipes.',
        },
        {
          personName: 'Maya Chen',
          channel: 'Message',
          durationMinutes: 20,
          moodImpact: 1,
          note: 'Exchanged book recommendations.',
        },
      ],
    },
    {
      daysAgo: 5,
      mood: 2,
      habitStatus: 'slipped',
      habitNote: 'Over-explained my decision during a call with Jordan and regretted it right after.',
      walkStatus: 'slipped',
      walkNote: 'Too drained after back-to-back calls.',
      journalNote: 'Felt stretched thin today. Notice how quickly over-sharing leaves me second-guessing myself.',
      gratitudes: [
        'Taking an unscheduled twenty-minute nap after work',
        'Warm shower resetting a stressful afternoon',
        'Sam bringing home fresh oranges',
        'Saying no to a late evening meeting',
        'My body signaling clearly when I need rest',
      ],
      tasks: [
        { text: 'Review contract notes', completed: true, timeOfDay: 'morning' },
        { text: 'Respond to pending vendor emails', completed: true, timeOfDay: 'afternoon' },
        { text: 'Go for a 20-minute walk', completed: false, timeOfDay: 'evening' },
      ],
      comms: [
        {
          personName: 'Jordan Ellis',
          channel: 'Call',
          durationMinutes: 55,
          moodImpact: -2,
          note: 'Got pulled into another anxious spiral. Next time keep the call to 15 minutes.',
        },
        {
          personName: 'Sam Rivera',
          channel: 'In person',
          durationMinutes: 40,
          moodImpact: 1,
          note: 'Quiet dinner together, felt safe to unwind.',
        },
      ],
    },
    {
      daysAgo: 4,
      mood: 3,
      habitStatus: 'done',
      habitNote: 'Reset cleanly — gave simple one-sentence answers.',
      walkStatus: 'done',
      walkNote: 'Short brisk lap around the block.',
      journalNote: 'Rebounded nicely from yesterday. Simplicity in schedule and speech works wonders.',
      gratitudes: [
        'Sleeping a full eight hours',
        'Gentle encouragement from David on a tight deadline',
        'Fresh notebook ink gliding smoothly',
        'Cooking a proper breakfast instead of rushing',
        'Evening quiet with zero phone notifications',
      ],
      tasks: [
        { text: 'Wrap presentation revisions', completed: true, timeOfDay: 'morning' },
        { text: 'Grocery run for greens and eggs', completed: true, timeOfDay: 'afternoon' },
        { text: 'Pay electric bill', completed: true, timeOfDay: 'evening' },
      ],
      comms: [
        {
          personName: 'David Park',
          channel: 'Video',
          durationMinutes: 45,
          moodImpact: 1,
          note: 'Productive working session; clear priorities.',
        },
        {
          personName: 'Mom',
          channel: 'Message',
          durationMinutes: 10,
          moodImpact: 0,
          note: 'Shared a quick photo of her winter blooms.',
        },
      ],
    },
    {
      daysAgo: 3,
      mood: 4,
      habitStatus: 'done',
      habitNote: 'Shared thoughtfully with Elena without apologizing for my boundary.',
      walkStatus: 'done',
      walkNote: '',
      journalNote: 'Good momentum all afternoon. Had a short honest realization about who brings lightness into my week.',
      gratitudes: [
        'Crisp frost on the rooftops at sunrise',
        'Uninterrupted two-hour focus block',
        'Elena sharing a podcast that genuinely resonated',
        'Hot lemon ginger tea after my walk',
        'Feeling proud of holding my calm',
      ],
      tasks: [
        { text: 'Draft December reading list', completed: true, timeOfDay: 'morning' },
        { text: 'Schedule car maintenance', completed: true, timeOfDay: 'afternoon' },
        { text: 'Clean kitchen counters before bed', completed: true, timeOfDay: 'evening' },
      ],
      comms: [
        {
          personName: 'Elena Novak',
          channel: 'Call',
          durationMinutes: 50,
          moodImpact: 2,
          note: 'Checked in on creative goals. Uplifting and calm.',
        },
        {
          personName: 'Maya Chen',
          channel: 'Message',
          durationMinutes: 15,
          moodImpact: 1,
          note: 'Confirmed weekend walk plan.',
        },
      ],
    },
    {
      daysAgo: 2,
      mood: 4,
      habitStatus: 'done',
      habitNote: 'Kept a light check-in with Jordan brief and kind.',
      walkStatus: 'done',
      walkNote: 'Park walk with Maya.',
      journalNote: 'Practiced shorter calls today and ended the evening feeling spacious instead of drained.',
      gratitudes: [
        'Ending a phone call kindly right when I needed to',
        'Homemade oat pancakes with berries',
        'Cozy wool socks on a chilly afternoon',
        'Smooth transit ride with a window seat',
        'Progress on my personal finances sheet',
      ],
      tasks: [
        { text: 'Reconcile monthly expenses', completed: true, timeOfDay: 'morning' },
        { text: 'Mail birthday card to cousin', completed: false, timeOfDay: 'afternoon' },
        { text: 'Read 25 pages of novel', completed: true, timeOfDay: 'evening' },
        { text: 'Tidy bedside table', completed: true, timeOfDay: 'evening' },
      ],
      comms: [
        {
          personName: 'Jordan Ellis',
          channel: 'Call',
          durationMinutes: 15,
          moodImpact: 0,
          note: 'Shorter boundary worked! Stayed friendly and neutral.',
        },
        {
          personName: 'Maya Chen',
          channel: 'In person',
          durationMinutes: 70,
          moodImpact: 2,
          note: 'Saturday park walk. Felt genuinely recharged.',
        },
      ],
    },
    {
      daysAgo: 1,
      mood: 5,
      habitStatus: 'done',
      habitNote: 'Shared openly only where it felt steady.',
      walkStatus: 'done',
      walkNote: '',
      journalNote: 'Slow morning, clear head, warm lunch with Sam. Ready for the week ahead.',
      gratitudes: [
        'No alarm clock waking me up naturally',
        'Sunbeams across the wooden floor',
        'Slow homemade lunch with Sam',
        'Feeling physically rested in my neck and shoulders',
        'Keeping steady with my monthly habits all weekend',
      ],
      tasks: [
        { text: 'Prep vegetables for the week', completed: true, timeOfDay: 'afternoon' },
        { text: 'Review calendar for next week', completed: true, timeOfDay: 'evening' },
        { text: 'Iron shirts for Monday', completed: false, timeOfDay: 'evening' },
      ],
      comms: [
        {
          personName: 'Sam Rivera',
          channel: 'In person',
          durationMinutes: 110,
          moodImpact: 2,
          note: 'Sunday afternoon cooking and playing board games.',
        },
        {
          personName: 'Mom',
          channel: 'Video',
          durationMinutes: 30,
          moodImpact: 1,
          note: 'Nice calm catch-up before evening.',
        },
      ],
    },
    {
      daysAgo: 0,
      mood: 4,
      habitStatus: 'done',
      habitNote: 'Stayed measured in morning messages.',
      walkStatus: 'unmarked',
      walkNote: '',
      journalNote: 'Good morning energy. Taking a quiet pause midday to check tasks and write gratitudes.',
      gratitudes: [
        'Quiet house for the first hour of the morning',
        'Freshly brewed green tea while writing this page',
        'A clear shortlist of priorities instead of a huge list',
        '',
        '',
      ],
      tasks: [
        { text: 'Complete weekly reflection notes', completed: true, timeOfDay: 'morning' },
        { text: 'Mail birthday card to cousin', completed: false, timeOfDay: 'afternoon' },
        { text: 'Write project summary before 4 pm', completed: false, timeOfDay: 'afternoon' },
        { text: '30-minute walk before dusk', completed: false, timeOfDay: 'evening' },
      ],
      comms: [
        {
          personName: 'David Park',
          channel: 'Video',
          durationMinutes: 25,
          moodImpact: 1,
          note: 'Short morning sync, everything on track.',
        },
        {
          personName: 'Elena Novak',
          channel: 'Message',
          durationMinutes: 12,
          moodImpact: 2,
          note: 'Encouraging note about the new project.',
        },
      ],
    },
  ];

  for (const s of sampleDays) {
    const date = subDays(today, s.daysAgo);
    const key = toDateKey(date);
    entries[key] = {
      date: key,
      mood: s.mood,
      tasks: s.tasks.map((t, i) => ({
        id: `seed-task-${key}-${i}`,
        text: t.text,
        completed: t.completed,
        timeOfDay: t.timeOfDay,
        createdAt: date.toISOString(),
      })),
      communications: s.comms.map((c, i) => ({
        id: `seed-comm-${key}-${i}`,
        ...c,
      })),
      gratitudes: s.gratitudes,
      habitLogs: {
        [habitOneId]: { status: s.habitStatus, note: s.habitNote },
        [habitTwoId]: { status: s.walkStatus, note: s.walkNote },
      },
      journalNote: s.journalNote,
      updatedAt: date.toISOString(),
    };
  }

  return {
    entries,
    monthlyHabits,
    weeklyReflections: {},
    version: 2,
  };
}
