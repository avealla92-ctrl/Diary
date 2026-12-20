import { useCallback, useEffect, useRef, useState } from 'react';
import { addDays, format, parseISO, subDays } from 'date-fns';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
  ArrowDownLeft,
  Pencil,
  X,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  CommunicationEntry,
  DailyTask,
  DayEntry,
  HabitStatus,
  InteractionChannel,
  MonthlyHabit,
  MoodImpact,
  MoodScore,
  TimeOfDay,
} from '../types/diary';
import { toDateKey } from '../data/seedData';
import {
  countFilledGratitudes,
  formatDuration,
  getDayHabitLog,
  getImpactLabel,
  getMoodLabel,
  makeId,
} from '../utils/storage';
import {
  isSoundEnabled,
  playBlockCompleteSound,
  playClickSound,
  playDayCompleteSound,
  playUncheckSound,
  setSoundEnabled,
} from '../utils/feedback';
import { KarmaBlockId, KarmaInsight, pickKarmaInsight } from '../data/vedicInsights';
import { KarmaInsightCard } from './KarmaInsightCard';

interface TodayViewProps {
  dateKey: string;
  entry: DayEntry;
  previousDayTasks: DailyTask[];
  monthHabits: MonthlyHabit[];
  knownPeople: string[];
  onChangeDate: (dateKey: string) => void;
  onUpdateEntry: (updater: (current: DayEntry) => DayEntry) => void;
  onSetDayHabit: (habitId: string, status: HabitStatus, note?: string) => void;
  onOpenHabitSetup: () => void;
}

const MOOD_OPTIONS: Array<{ score: MoodScore; label: string }> = [
  { score: 1, label: 'Rough' },
  { score: 2, label: 'Low' },
  { score: 3, label: 'Steady' },
  { score: 4, label: 'Good' },
  { score: 5, label: 'Great' },
];

const IMPACT_OPTIONS: Array<{ value: MoodImpact; short: string; label: string }> = [
  { value: -2, short: '-2', label: 'Draining' },
  { value: -1, short: '-1', label: 'Tense' },
  { value: 0, short: '0', label: 'Neutral' },
  { value: 1, short: '+1', label: 'Energizing' },
  { value: 2, short: '+2', label: 'Uplifting' },
];

const CHANNELS: InteractionChannel[] = ['In person', 'Call', 'Video', 'Message', 'Email'];

const TIME_SLOTS: Array<{ value: TimeOfDay; label: string }> = [
  { value: 'anytime', label: 'Anytime' },
  { value: 'morning', label: 'Morning' },
  { value: 'afternoon', label: 'Afternoon' },
  { value: 'evening', label: 'Evening' },
];

export function TodayView({
  dateKey,
  entry,
  previousDayTasks,
  monthHabits,
  knownPeople,
  onChangeDate,
  onUpdateEntry,
  onSetDayHabit,
  onOpenHabitSetup,
}: TodayViewProps) {
  const [newTaskText, setNewTaskText] = useState('');
  const [newTaskSlot, setNewTaskSlot] = useState<TimeOfDay>('anytime');

  const [showCommForm, setShowCommForm] = useState(false);
  const [editingCommId, setEditingCommId] = useState<string | null>(null);
  const [commPerson, setCommPerson] = useState('');
  const [commChannel, setCommChannel] = useState<InteractionChannel>('In person');
  const [commDuration, setCommDuration] = useState('25');
  const [commImpact, setCommImpact] = useState<MoodImpact>(1);
  const [commNote, setCommNote] = useState('');

  const [soundOn, setSoundOn] = useState<boolean>(() => isSoundEnabled());
  const [activeKarma, setActiveKarma] = useState<{
    blockId: KarmaBlockId;
    insight: KarmaInsight;
    index: number;
  } | null>(null);
  const [poppedKey, setPoppedKey] = useState<string | null>(null);

  const parsedDate = parseISO(dateKey);
  const todayKey = toDateKey(new Date());
  const isToday = dateKey === todayKey;

  const completedCount = entry.tasks.filter((t) => t.completed).length;
  const tasksRemaining = entry.tasks.length - completedCount;
  const gratitudeCount = countFilledGratitudes(entry);
  const gratitudesRemaining = Math.max(0, 5 - gratitudeCount);
  const totalCommMinutes = entry.communications.reduce((s, c) => s + c.durationMinutes, 0);

  const habitsDoneCount = monthHabits.filter(
    (h) => getDayHabitLog(entry, h.id).status === 'done'
  ).length;
  const habitsRemaining = monthHabits.length - habitsDoneCount;

  const moodRemaining = entry.mood === null ? 1 : 0;

  // Overall daily progress metrics
  const totalItems = 1 + entry.tasks.length + monthHabits.length + 5;
  const completedItems =
    (entry.mood !== null ? 1 : 0) + completedCount + habitsDoneCount + gratitudeCount;
  const totalRemaining = Math.max(0, totalItems - completedItems);
  const overallProgress = totalItems > 0 ? completedItems / totalItems : 0;

  const moodDone = entry.mood !== null;
  const tasksDone = entry.tasks.length > 0 && completedCount === entry.tasks.length;
  const habitsDone = monthHabits.length > 0 && habitsDoneCount === monthHabits.length;
  const gratitudesDone = gratitudeCount === 5;
  const allBlocksDone =
    moodDone &&
    gratitudesDone &&
    (entry.tasks.length === 0 || tasksDone) &&
    (monthHabits.length === 0 || habitsDone);

  const remainingParts: string[] = [];
  if (moodRemaining > 0) remainingParts.push('1 mood');
  if (tasksRemaining > 0) {
    remainingParts.push(`${tasksRemaining} ${tasksRemaining === 1 ? 'task' : 'tasks'}`);
  }
  if (habitsRemaining > 0) {
    remainingParts.push(`${habitsRemaining} ${habitsRemaining === 1 ? 'habit' : 'habits'}`);
  }
  if (gratitudesRemaining > 0) {
    remainingParts.push(
      `${gratitudesRemaining} ${gratitudesRemaining === 1 ? 'gratitude' : 'gratitudes'}`
    );
  }

  const triggerPop = (key: string) => {
    setPoppedKey(key);
    window.setTimeout(() => {
      setPoppedKey((curr) => (curr === key ? null : curr));
    }, 240);
  };

  const showKarma = useCallback((blockId: KarmaBlockId) => {
    const picked = pickKarmaInsight(blockId);
    setActiveKarma({ blockId, insight: picked.insight, index: picked.index });
    if (blockId === 'dayComplete') {
      playDayCompleteSound();
    } else {
      playBlockCompleteSound();
    }
  }, []);

  const handleNextInsight = useCallback(() => {
    setActiveKarma((curr) => {
      if (!curr) return null;
      const picked = pickKarmaInsight(curr.blockId, curr.index);
      return { blockId: curr.blockId, insight: picked.insight, index: picked.index };
    });
  }, []);

  const handleCloseKarma = useCallback(() => {
    setActiveKarma(null);
  }, []);

  // Track previous completion states per dateKey so switching days never fires false popups
  const prevRef = useRef<{
    dateKey: string;
    moodDone: boolean;
    tasksDone: boolean;
    habitsDone: boolean;
    gratitudesDone: boolean;
    allBlocksDone: boolean;
  }>({
    dateKey,
    moodDone,
    tasksDone,
    habitsDone,
    gratitudesDone,
    allBlocksDone,
  });

  const gratitudeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const prev = prevRef.current;
    if (prev.dateKey !== dateKey) {
      if (gratitudeTimerRef.current !== null) {
        window.clearTimeout(gratitudeTimerRef.current);
        gratitudeTimerRef.current = null;
      }
      prevRef.current = {
        dateKey,
        moodDone,
        tasksDone,
        habitsDone,
        gratitudesDone,
        allBlocksDone,
      };
      return;
    }

    const newlyMood = !prev.moodDone && moodDone;
    const newlyTasks = !prev.tasksDone && tasksDone;
    const newlyHabits = !prev.habitsDone && habitsDone;
    const newlyGratitudes = !prev.gratitudesDone && gratitudesDone;
    const newlyAll = !prev.allBlocksDone && allBlocksDone;

    prevRef.current = {
      dateKey,
      moodDone,
      tasksDone,
      habitsDone,
      gratitudesDone,
      allBlocksDone,
    };

    if (newlyAll) {
      if (gratitudeTimerRef.current !== null) {
        window.clearTimeout(gratitudeTimerRef.current);
        gratitudeTimerRef.current = null;
      }
      showKarma('dayComplete');
      return;
    }

    if (newlyTasks) {
      showKarma('tasks');
    } else if (newlyHabits) {
      showKarma('habits');
    } else if (newlyMood) {
      showKarma('mood');
    } else if (newlyGratitudes) {
      // Short pause so user finishes typing the 5th line before the chime & card appear
      if (gratitudeTimerRef.current !== null) {
        window.clearTimeout(gratitudeTimerRef.current);
      }
      gratitudeTimerRef.current = window.setTimeout(() => {
        gratitudeTimerRef.current = null;
        showKarma('gratitudes');
      }, 800);
    } else if (!gratitudesDone && gratitudeTimerRef.current !== null) {
      window.clearTimeout(gratitudeTimerRef.current);
      gratitudeTimerRef.current = null;
    }
  }, [dateKey, moodDone, tasksDone, habitsDone, gratitudesDone, allBlocksDone, showKarma]);

  useEffect(() => {
    return () => {
      if (gratitudeTimerRef.current !== null) {
        window.clearTimeout(gratitudeTimerRef.current);
      }
    };
  }, []);

  const handleToggleSound = () => {
    const next = !soundOn;
    setSoundOn(next);
    setSoundEnabled(next);
    if (next) playClickSound();
  };

  const openYesterdayTasks = previousDayTasks.filter((t) => !t.completed);

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newTaskText.trim();
    if (!trimmed) return;
    onUpdateEntry((curr) => ({
      ...curr,
      tasks: [
        ...curr.tasks,
        {
          id: makeId('task'),
          text: trimmed,
          completed: false,
          timeOfDay: newTaskSlot,
          createdAt: new Date().toISOString(),
        },
      ],
    }));
    setNewTaskText('');
  };

  const handleToggleTask = (taskId: string) => {
    const task = entry.tasks.find((t) => t.id === taskId);
    const willComplete = task ? !task.completed : false;
    if (willComplete) {
      const willFinishAll = entry.tasks.length > 0 && completedCount + 1 === entry.tasks.length;
      if (!willFinishAll) playClickSound();
      triggerPop(taskId);
    } else {
      playUncheckSound();
    }
    onUpdateEntry((curr) => ({
      ...curr,
      tasks: curr.tasks.map((t) => (t.id === taskId ? { ...t, completed: !t.completed } : t)),
    }));
  };

  const handleDeleteTask = (taskId: string) => {
    onUpdateEntry((curr) => ({
      ...curr,
      tasks: curr.tasks.filter((t) => t.id !== taskId),
    }));
  };

  const handleCarryOverYesterday = () => {
    if (openYesterdayTasks.length === 0) return;
    onUpdateEntry((curr) => {
      const existingLower = new Set(curr.tasks.map((t) => t.text.toLowerCase()));
      const additions = openYesterdayTasks
        .filter((t) => !existingLower.has(t.text.toLowerCase()))
        .map((t) => ({
          id: makeId('task'),
          text: t.text,
          completed: false,
          timeOfDay: t.timeOfDay,
          createdAt: new Date().toISOString(),
        }));
      return { ...curr, tasks: [...curr.tasks, ...additions] };
    });
  };

  const resetCommForm = () => {
    setCommPerson('');
    setCommChannel('In person');
    setCommDuration('25');
    setCommImpact(1);
    setCommNote('');
    setEditingCommId(null);
    setShowCommForm(false);
  };

  const handleStartEditComm = (comm: CommunicationEntry) => {
    setEditingCommId(comm.id);
    setCommPerson(comm.personName);
    setCommChannel(comm.channel);
    setCommDuration(String(comm.durationMinutes));
    setCommImpact(comm.moodImpact);
    setCommNote(comm.note);
    setShowCommForm(true);
  };

  const handleSubmitComm = (e: React.FormEvent) => {
    e.preventDefault();
    const person = commPerson.trim();
    if (!person) return;
    const durationNum = Math.max(1, Math.min(1440, parseInt(commDuration, 10) || 15));

    if (editingCommId) {
      onUpdateEntry((curr) => ({
        ...curr,
        communications: curr.communications.map((c) =>
          c.id === editingCommId
            ? {
                ...c,
                personName: person,
                channel: commChannel,
                durationMinutes: durationNum,
                moodImpact: commImpact,
                note: commNote.trim(),
              }
            : c
        ),
      }));
    } else {
      onUpdateEntry((curr) => ({
        ...curr,
        communications: [
          ...curr.communications,
          {
            id: makeId('comm'),
            personName: person,
            channel: commChannel,
            durationMinutes: durationNum,
            moodImpact: commImpact,
            note: commNote.trim(),
          },
        ],
      }));
    }
    resetCommForm();
  };

  const handleDeleteComm = (commId: string) => {
    onUpdateEntry((curr) => ({
      ...curr,
      communications: curr.communications.filter((c) => c.id !== commId),
    }));
  };

  const handleGratitudeChange = (index: number, value: string) => {
    onUpdateEntry((curr) => {
      const next: [string, string, string, string, string] = [...curr.gratitudes] as [
        string,
        string,
        string,
        string,
        string,
      ];
      next[index] = value;
      return { ...curr, gratitudes: next };
    });
  };

  const handleToggleHabitStatus = (habitId: string, target: HabitStatus) => {
    const current = getDayHabitLog(entry, habitId);
    const nextStatus: HabitStatus = current.status === target ? 'unmarked' : target;
    if (nextStatus === 'done') {
      const willFinishAll =
        monthHabits.length > 0 &&
        current.status !== 'done' &&
        habitsDoneCount + 1 === monthHabits.length;
      if (!willFinishAll) playClickSound();
      triggerPop(`habit-${habitId}`);
    } else {
      playUncheckSound();
    }
    onSetDayHabit(habitId, nextStatus);
  };

  return (
    <div className="space-y-6">
      {/* Date header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-line">
        <div>
          <p className="text-xs text-ink-muted font-mono tabular-nums">
            {format(parsedDate, 'EEEE')}
            {isToday ? ' · Today' : ''}
            {' · '}
            {completedCount}/{entry.tasks.length} tasks
            {' · '}
            {gratitudeCount}/5 gratitudes
          </p>
          <h1 className="font-serif text-3xl sm:text-[34px] font-medium tracking-tight text-ink mt-1 leading-tight">
            {format(parsedDate, 'MMMM d, yyyy')}
          </h1>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center bg-surface border border-line rounded-lg p-0.5">
            <button
              type="button"
              onClick={() => onChangeDate(toDateKey(subDays(parsedDate, 1)))}
              className="p-2 rounded-md text-ink-secondary hover:text-ink hover:bg-surface-subtle cursor-pointer"
              aria-label="Previous day"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <input
              type="date"
              value={dateKey}
              onChange={(e) => e.target.value && onChangeDate(e.target.value)}
              className="text-xs font-mono tabular-nums text-ink px-2 py-1 bg-transparent border-0 focus:outline-none cursor-pointer"
              aria-label="Select date"
            />
            <button
              type="button"
              onClick={() => onChangeDate(toDateKey(addDays(parsedDate, 1)))}
              className="p-2 rounded-md text-ink-secondary hover:text-ink hover:bg-surface-subtle cursor-pointer"
              aria-label="Next day"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          {!isToday && (
            <button
              type="button"
              onClick={() => onChangeDate(todayKey)}
              className="px-3.5 py-2 rounded-lg text-xs font-medium bg-surface border border-line text-ink-secondary hover:text-ink hover:bg-surface-subtle whitespace-nowrap cursor-pointer"
            >
              Today
            </button>
          )}
        </div>
      </div>

      {/* Daily Completion Progress Bar */}
      <section className="bg-surface border border-line rounded-xl px-5 py-4 space-y-2.5">
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0 space-y-0.5">
            <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
              <span className="text-sm font-semibold text-ink">
                {totalRemaining === 0
                  ? 'День полностью завершён'
                  : `Осталось до завершения: ${totalRemaining}`}
              </span>
              <span className="text-xs font-mono tabular-nums text-spruce font-medium">
                {Math.round(overallProgress * 100)}%
              </span>
            </div>
            <p className="text-xs text-ink-muted font-mono tabular-nums">
              {totalRemaining === 0
                ? `${completedItems}/${totalItems} completed · balanced day`
                : `${completedItems}/${totalItems} done · Left: ${remainingParts.join(' · ')}`}
            </p>
          </div>
          <button
            type="button"
            onClick={handleToggleSound}
            aria-label={soundOn ? 'Mute completion sounds' : 'Enable completion sounds'}
            title={soundOn ? 'Sound on' : 'Sound muted'}
            className="p-2 rounded-lg text-ink-muted hover:text-ink hover:bg-surface-subtle shrink-0 cursor-pointer"
          >
            {soundOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>
        </div>

        <div className="h-1.5 w-full bg-surface-subtle rounded-full overflow-hidden">
          <div
            className="h-full bg-spruce transition-transform duration-300 ease-out origin-left"
            style={{ transform: `scaleX(${overallProgress})` }}
          />
        </div>
      </section>

      {/* Mood & Habits Check-In Strip */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Daily Mood */}
        <div className="lg:col-span-5 bg-surface border border-line rounded-xl p-5 space-y-3.5">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-sm font-semibold text-ink">How did today feel?</h2>
            <span className="text-xs text-ink-muted font-mono tabular-nums">
              {entry.mood ? `${entry.mood}/5 · ${getMoodLabel(entry.mood)}` : '1 left'}
            </span>
          </div>
          <div className="grid grid-cols-5 gap-1.5" role="group" aria-label="Daily mood">
            {MOOD_OPTIONS.map((option) => {
              const selected = entry.mood === option.score;
              return (
                <button
                  key={option.score}
                  type="button"
                  onClick={() => {
                    if (selected) {
                      playUncheckSound();
                    } else if (entry.mood !== null) {
                      playClickSound();
                    }
                    triggerPop(`mood-${option.score}`);
                    onUpdateEntry((curr) => ({
                      ...curr,
                      mood: curr.mood === option.score ? null : option.score,
                    }));
                  }}
                  className={`flex flex-col items-center justify-center py-2.5 px-1 rounded-lg border text-center cursor-pointer active:scale-95 ${
                    poppedKey === `mood-${option.score}` ? 'animate-check-pop' : ''
                  } ${
                    selected
                      ? option.score <= 2
                        ? 'bg-rose-soft border-rose-muted/40 text-rose-muted'
                        : option.score === 3
                          ? 'bg-surface-subtle border-line-strong text-ink'
                          : 'bg-spruce-soft border-spruce/40 text-spruce'
                      : 'bg-surface border-line text-ink-secondary hover:border-line-strong hover:text-ink'
                  }`}
                >
                  <span className="text-sm font-mono font-medium tabular-nums">
                    {option.score}
                  </span>
                  <span className="text-[11px] mt-0.5 whitespace-nowrap">{option.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Monthly Habits check-in */}
        <div className="lg:col-span-7 bg-surface border border-line rounded-xl p-5 space-y-3">
          <div className="flex items-baseline justify-between gap-2">
            <div className="flex items-baseline gap-2 min-w-0">
              <h2 className="text-sm font-semibold text-ink">Monthly habits</h2>
              {monthHabits.length > 0 && (
                <span className="text-xs text-ink-muted font-mono tabular-nums">
                  {habitsRemaining === 0
                    ? `${habitsDoneCount}/${monthHabits.length} · All steady`
                    : `${habitsDoneCount}/${monthHabits.length} · ${habitsRemaining} left`}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={onOpenHabitSetup}
              className="inline-flex items-center gap-1 text-xs font-medium text-spruce hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{monthHabits.length === 0 ? 'Add habit' : 'Manage habits'}</span>
            </button>
          </div>

          {monthHabits.length === 0 ? (
            <p className="text-xs text-ink-muted py-2">
              No habits set for this month yet. Add one or more habits to track each day.
            </p>
          ) : (
            <ul className="divide-y divide-line">
              {monthHabits.map((habit) => {
                const log = getDayHabitLog(entry, habit.id);
                return (
                  <li key={habit.id} className="py-2.5 first:pt-1 last:pb-0 space-y-2">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <span className="text-sm font-medium text-ink truncate">{habit.title}</span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleToggleHabitStatus(habit.id, 'done')}
                          className={`py-1.5 px-3 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer active:scale-95 ${
                            poppedKey === `habit-${habit.id}` ? 'animate-check-pop' : ''
                          } ${
                            log.status === 'done'
                              ? 'bg-spruce text-white border-spruce'
                              : 'bg-surface border-line text-ink-secondary hover:border-line-strong hover:text-ink'
                          }`}
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Held steady</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleHabitStatus(habit.id, 'slipped')}
                          className={`py-1.5 px-3 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                            log.status === 'slipped'
                              ? 'bg-rose-soft text-rose-muted border-rose-muted/40'
                              : 'bg-surface border-line text-ink-secondary hover:border-line-strong hover:text-ink'
                          }`}
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>Slipped</span>
                        </button>
                      </div>
                    </div>
                    <input
                      type="text"
                      value={log.note}
                      onChange={(e) => onSetDayHabit(habit.id, log.status, e.target.value)}
                      placeholder={`Optional note for "${habit.title}"...`}
                      aria-label={`Daily note for ${habit.title}`}
                      className="w-full text-xs text-ink placeholder:text-ink-muted/80 bg-transparent border-b border-line focus:border-spruce py-1 outline-none"
                    />
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>

      {/* Main 2-column writing workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left column: Daily Tasks + People Spoken With */}
        <div className="lg:col-span-7 space-y-5">
          {/* Daily Tasks */}
          <section className="bg-surface border border-line rounded-xl p-6 space-y-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h2 className="font-serif text-xl font-medium text-ink">Daily tasks</h2>
                <p className="text-xs text-ink-muted mt-0.5 font-mono tabular-nums">
                  {entry.tasks.length === 0
                    ? '0 tasks'
                    : tasksRemaining === 0
                      ? `${completedCount} of ${entry.tasks.length} · All done`
                      : `${completedCount} of ${entry.tasks.length} · ${tasksRemaining} left`}
                </p>
              </div>
              {openYesterdayTasks.length > 0 && (
                <button
                  type="button"
                  onClick={handleCarryOverYesterday}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-spruce hover:underline whitespace-nowrap cursor-pointer"
                >
                  <ArrowDownLeft className="w-3.5 h-3.5" />
                  <span>Carry over {openYesterdayTasks.length} from yesterday</span>
                </button>
              )}
            </div>

            <form onSubmit={handleAddTask} className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={newTaskText}
                onChange={(e) => setNewTaskText(e.target.value)}
                placeholder="Add a task for this day..."
                className="flex-1 text-sm text-ink placeholder:text-ink-muted bg-canvas border border-line rounded-lg px-3.5 py-2.5 focus:bg-surface focus:border-spruce outline-none"
              />
              <div className="flex gap-2">
                <select
                  value={newTaskSlot}
                  onChange={(e) => setNewTaskSlot(e.target.value as TimeOfDay)}
                  aria-label="Time of day"
                  className="text-xs text-ink-secondary bg-canvas border border-line rounded-lg px-2.5 py-2.5 focus:bg-surface focus:border-spruce outline-none cursor-pointer"
                >
                  {TIME_SLOTS.map((slot) => (
                    <option key={slot.value} value={slot.value}>
                      {slot.label}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-spruce text-white text-sm font-medium hover:bg-spruce-hover whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add</span>
                </button>
              </div>
            </form>

            {entry.tasks.length === 0 ? (
              <p className="text-sm text-ink-muted py-4 border-t border-line">
                No tasks written for this day yet. Keep the list focused on what truly matters.
              </p>
            ) : (
              <ul className="divide-y divide-line border-t border-line">
                {entry.tasks.map((task) => (
                  <li key={task.id} className="group flex items-start gap-3 py-3">
                    <button
                      type="button"
                      onClick={() => handleToggleTask(task.id)}
                      aria-label={task.completed ? `Mark "${task.text}" incomplete` : `Complete "${task.text}"`}
                      className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 cursor-pointer active:scale-90 ${
                        poppedKey === task.id ? 'animate-check-pop' : ''
                      } ${
                        task.completed
                          ? 'bg-spruce border-spruce text-white'
                          : 'bg-surface border-line-strong hover:border-spruce'
                      }`}
                    >
                      {task.completed && <Check className="w-3.5 h-3.5" strokeWidth={2.5} />}
                    </button>
                    <div className="flex-1 min-w-0">
                      <p
                        className={`text-sm leading-snug ${
                          task.completed ? 'line-through text-ink-muted' : 'text-ink'
                        }`}
                      >
                        {task.text}
                      </p>
                      {task.timeOfDay !== 'anytime' && (
                        <p className="text-xs text-ink-muted mt-0.5 capitalize">{task.timeOfDay}</p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteTask(task.id)}
                      aria-label={`Delete task "${task.text}"`}
                      className="p-1.5 rounded-md text-ink-muted opacity-100 sm:opacity-0 sm:group-hover:opacity-100 hover:text-rose-muted hover:bg-rose-soft cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* People I communicated with */}
          <section className="bg-surface border border-line rounded-xl p-6 space-y-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h2 className="font-serif text-xl font-medium text-ink">
                  People I spoke with
                </h2>
                <p className="text-xs text-ink-muted mt-0.5 font-mono tabular-nums">
                  {entry.communications.length}{' '}
                  {entry.communications.length === 1 ? 'conversation' : 'conversations'} ·{' '}
                  {formatDuration(totalCommMinutes)} total
                </p>
              </div>
              {!showCommForm && (
                <button
                  type="button"
                  onClick={() => setShowCommForm(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-surface-subtle text-ink hover:bg-line/70 whitespace-nowrap cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Log conversation</span>
                </button>
              )}
            </div>

            {showCommForm && (
              <form
                onSubmit={handleSubmitComm}
                className="border-t border-b border-line py-5 space-y-4"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label htmlFor="comm-person" className="text-xs font-medium text-ink-secondary">
                      Person
                    </label>
                    <input
                      id="comm-person"
                      list="known-people-list"
                      type="text"
                      required
                      value={commPerson}
                      onChange={(e) => setCommPerson(e.target.value)}
                      placeholder="Name (e.g., Maya Chen)"
                      className="w-full text-sm text-ink placeholder:text-ink-muted bg-canvas border border-line rounded-lg px-3 py-2 focus:bg-surface focus:border-spruce outline-none"
                    />
                    <datalist id="known-people-list">
                      {knownPeople.map((name) => (
                        <option key={name} value={name} />
                      ))}
                    </datalist>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="space-y-1.5">
                      <label htmlFor="comm-channel" className="text-xs font-medium text-ink-secondary">
                        Channel
                      </label>
                      <select
                        id="comm-channel"
                        value={commChannel}
                        onChange={(e) => setCommChannel(e.target.value as InteractionChannel)}
                        className="w-full text-sm text-ink bg-canvas border border-line rounded-lg px-2.5 py-2 focus:bg-surface focus:border-spruce outline-none"
                      >
                        {CHANNELS.map((ch) => (
                          <option key={ch} value={ch}>
                            {ch}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor="comm-duration" className="text-xs font-medium text-ink-secondary">
                        Minutes
                      </label>
                      <input
                        id="comm-duration"
                        type="number"
                        min={1}
                        max={1440}
                        value={commDuration}
                        onChange={(e) => setCommDuration(e.target.value)}
                        className="w-full text-sm font-mono tabular-nums text-ink bg-canvas border border-line rounded-lg px-3 py-2 focus:bg-surface focus:border-spruce outline-none"
                      />
                    </div>
                  </div>
                </div>

                {knownPeople.length > 0 && !editingCommId && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs text-ink-muted mr-1">Recent:</span>
                    {knownPeople.slice(0, 6).map((person) => (
                      <button
                        key={person}
                        type="button"
                        onClick={() => setCommPerson(person)}
                        className={`text-xs px-2.5 py-1 rounded-md border cursor-pointer ${
                          commPerson === person
                            ? 'bg-spruce-soft border-spruce/30 text-spruce font-medium'
                            : 'bg-surface border-line text-ink-secondary hover:text-ink'
                        }`}
                      >
                        {person}
                      </button>
                    ))}
                  </div>
                )}

                <div className="space-y-1.5">
                  <span className="text-xs font-medium text-ink-secondary block">
                    How did this interaction affect your mood?
                  </span>
                  <div className="grid grid-cols-5 gap-1.5">
                    {IMPACT_OPTIONS.map((opt) => {
                      const active = commImpact === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setCommImpact(opt.value)}
                          className={`py-2 px-1 rounded-lg border text-center cursor-pointer ${
                            active
                              ? opt.value < 0
                                ? 'bg-rose-soft border-rose-muted/40 text-rose-muted'
                                : opt.value === 0
                                  ? 'bg-surface-subtle border-line-strong text-ink'
                                  : 'bg-spruce-soft border-spruce/40 text-spruce'
                              : 'bg-surface border-line text-ink-secondary hover:border-line-strong'
                          }`}
                        >
                          <span className="block text-xs font-mono font-medium tabular-nums">
                            {opt.short}
                          </span>
                          <span className="block text-[11px] truncate">{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="comm-note" className="text-xs font-medium text-ink-secondary">
                    Note (optional)
                  </label>
                  <input
                    id="comm-note"
                    type="text"
                    value={commNote}
                    onChange={(e) => setCommNote(e.target.value)}
                    placeholder="What stood out or how you felt afterward..."
                    className="w-full text-sm text-ink placeholder:text-ink-muted bg-canvas border border-line rounded-lg px-3 py-2 focus:bg-surface focus:border-spruce outline-none"
                  />
                </div>

                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={resetCommForm}
                    className="px-3.5 py-2 rounded-lg text-xs font-medium text-ink-secondary hover:text-ink hover:bg-surface-subtle cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg text-xs font-medium bg-spruce text-white hover:bg-spruce-hover cursor-pointer"
                  >
                    {editingCommId ? 'Save changes' : 'Save conversation'}
                  </button>
                </div>
              </form>
            )}

            {entry.communications.length === 0 ? (
              <p className="text-sm text-ink-muted py-4 border-t border-line">
                No conversations logged for this day. Track who you talk to and how each exchange
                leaves you feeling.
              </p>
            ) : (
              <ul className="divide-y divide-line border-t border-line">
                {entry.communications.map((comm) => {
                  const impactColor =
                    comm.moodImpact > 0
                      ? 'text-spruce'
                      : comm.moodImpact < 0
                        ? 'text-rose-muted'
                        : 'text-ink-muted';
                  return (
                    <li key={comm.id} className="group py-3.5 flex items-start justify-between gap-4">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                          <span className="text-sm font-medium text-ink">{comm.personName}</span>
                          <span className="text-xs text-ink-muted">
                            {comm.channel} ·{' '}
                            <span className="font-mono tabular-nums">
                              {formatDuration(comm.durationMinutes)}
                            </span>
                          </span>
                        </div>
                        <p className={`text-xs font-medium ${impactColor}`}>
                          <span className="font-mono tabular-nums">
                            {comm.moodImpact > 0 ? `+${comm.moodImpact}` : comm.moodImpact}
                          </span>{' '}
                          {getImpactLabel(comm.moodImpact)}
                        </p>
                        {comm.note && (
                          <p className="text-xs text-ink-secondary leading-relaxed pt-0.5">
                            {comm.note}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleStartEditComm(comm)}
                          aria-label={`Edit conversation with ${comm.personName}`}
                          className="p-1.5 rounded-md text-ink-muted hover:text-ink hover:bg-surface-subtle cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteComm(comm.id)}
                          aria-label={`Delete conversation with ${comm.personName}`}
                          className="p-1.5 rounded-md text-ink-muted hover:text-rose-muted hover:bg-rose-soft cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>

        {/* Right column: Five Gratitudes + Journal Note */}
        <div className="lg:col-span-5 space-y-5">
          {/* 5 Gratitudes */}
          <section className="bg-surface border border-line rounded-xl p-6 space-y-5">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="font-serif text-xl font-medium text-ink">Five gratitudes</h2>
              <span className="text-xs text-ink-muted font-mono tabular-nums">
                {gratitudeCount} of 5
              </span>
            </div>

            <div className="space-y-3.5">
              {entry.gratitudes.map((value, idx) => (
                <div key={idx} className="flex items-baseline gap-3">
                  <span className="text-xs font-mono tabular-nums text-ink-muted w-5 shrink-0">
                    0{idx + 1}.
                  </span>
                  <input
                    type="text"
                    value={value}
                    onChange={(e) => handleGratitudeChange(idx, e.target.value)}
                    onBlur={() => {
                      if (gratitudeCount === 5 && gratitudeTimerRef.current !== null) {
                        window.clearTimeout(gratitudeTimerRef.current);
                        gratitudeTimerRef.current = null;
                        showKarma(allBlocksDone ? 'dayComplete' : 'gratitudes');
                      }
                    }}
                    placeholder={
                      idx === 0
                        ? 'A quiet moment or small kindness...'
                        : idx === 1
                          ? 'Something about your health or home...'
                          : idx === 2
                            ? 'A person you appreciated...'
                            : idx === 3
                              ? 'Something that made today easier...'
                              : 'One more thing worth noticing...'
                    }
                    aria-label={`Gratitude ${idx + 1}`}
                    className="flex-1 text-sm text-ink placeholder:text-ink-muted/70 bg-transparent border-b border-line focus:border-spruce py-2 outline-none"
                  />
                </div>
              ))}
            </div>

            {/* Subtle progress bar */}
            <div className="pt-2">
              <div className="h-1 w-full bg-surface-subtle rounded-full overflow-hidden">
                <div
                  className="h-full bg-spruce transition-transform duration-200 origin-left"
                  style={{ transform: `scaleX(${gratitudeCount / 5})` }}
                />
              </div>
              <p className="text-xs text-ink-muted mt-2">
                {gratitudeCount === 5
                  ? 'All five recorded for today.'
                  : `${5 - gratitudeCount} remaining to complete today's page.`}
              </p>
            </div>
          </section>

          {/* Daily Note */}
          <section className="bg-surface border border-line rounded-xl p-6 space-y-3">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="font-serif text-xl font-medium text-ink">Daily note</h2>
              <span className="text-xs text-ink-muted">Saved locally</span>
            </div>
            <textarea
              value={entry.journalNote}
              onChange={(e) =>
                onUpdateEntry((curr) => ({ ...curr, journalNote: e.target.value }))
              }
              rows={6}
              placeholder="Write freely about how today unfolded, patterns you noticed, or anything on your mind..."
              className="w-full text-sm leading-relaxed text-ink placeholder:text-ink-muted/70 bg-canvas border border-line rounded-lg p-3.5 resize-y focus:bg-surface focus:border-spruce outline-none"
            />
          </section>
        </div>
      </div>

      <KarmaInsightCard
        blockId={activeKarma?.blockId ?? null}
        insight={activeKarma?.insight ?? null}
        onNextInsight={handleNextInsight}
        onClose={handleCloseKarma}
      />
    </div>
  );
}
