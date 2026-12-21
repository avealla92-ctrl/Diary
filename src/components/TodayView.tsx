import { useCallback, useEffect, useRef, useState } from 'react';
import { addDays, format, parseISO, subDays } from 'date-fns';
import {
  ArrowDownLeft,
  ArrowRightLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Flag,
  ListPlus,
  Pencil,
  Plus,
  Trash2,
  Volume2,
  VolumeX,
  X,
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
  TaskPriority,
  TimeOfDay,
} from '../types/diary';
import { toDateKey } from '../data/seedData';
import { countFilledGratitudes, getDayHabitLog, makeId } from '../utils/storage';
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
import { FeelingPickerModal } from './FeelingPickerModal';
import { TaskSuggestionsModal } from './TaskSuggestionsModal';
import { hasDayContent, MoveDayModal, MoveDayStrategy } from './MoveDayModal';
import { getFeelingLabel, getFeelingTone } from '../data/feelingsCatalog';
import {
  localizeChannel,
  localizeImpact,
  localizeMood,
  localizePriority,
  localizeTimeSlot,
  useLanguage,
} from '../i18n/LanguageContext';

interface TodayViewProps {
  dateKey: string;
  entry: DayEntry;
  previousDayTasks: DailyTask[];
  monthHabits: MonthlyHabit[];
  knownPeople: string[];
  allEntries: Record<string, DayEntry>;
  onChangeDate: (dateKey: string) => void;
  onUpdateEntry: (updater: (current: DayEntry) => DayEntry) => void;
  onSetDayHabit: (habitId: string, status: HabitStatus, note?: string) => void;
  onMoveDay: (fromDateKey: string, toDateKey: string, strategy: MoveDayStrategy) => void;
  onOpenHabitSetup: () => void;
}

const MOOD_SCORES: MoodScore[] = [1, 2, 3, 4, 5];
const IMPACT_VALUES: MoodImpact[] = [-2, -1, 0, 1, 2];
const CHANNELS: InteractionChannel[] = ['In person', 'Call', 'Video', 'Message', 'Email'];
const TIME_SLOTS: TimeOfDay[] = ['anytime', 'morning', 'afternoon', 'evening'];
const TASK_PRIORITIES: TaskPriority[] = ['high', 'medium', 'low'];
const PRIORITY_RANK: Record<TaskPriority, number> = { high: 0, medium: 1, low: 2 };

function getTaskPriority(task: DailyTask): TaskPriority {
  return task.priority ?? 'medium';
}

function getNextPriority(curr: TaskPriority): TaskPriority {
  if (curr === 'medium') return 'high';
  if (curr === 'high') return 'low';
  return 'medium';
}

export function TodayView({
  dateKey,
  entry,
  previousDayTasks,
  monthHabits,
  knownPeople,
  allEntries,
  onChangeDate,
  onUpdateEntry,
  onSetDayHabit,
  onMoveDay,
  onOpenHabitSetup,
}: TodayViewProps) {
  const { lang, dateLocale, isRu } = useLanguage();

  const [newTaskText, setNewTaskText] = useState('');
  const [newTaskSlot, setNewTaskSlot] = useState<TimeOfDay>('anytime');
  const [newTaskPriority, setNewTaskPriority] = useState<TaskPriority>('medium');
  const [taskPriorityFilter, setTaskPriorityFilter] = useState<'all' | TaskPriority>('all');
  const [showTaskIdeas, setShowTaskIdeas] = useState(false);
  const [showMoveDayModal, setShowMoveDayModal] = useState(false);

  const [showCommForm, setShowCommForm] = useState(false);
  const [editingCommId, setEditingCommId] = useState<string | null>(null);
  const [commPerson, setCommPerson] = useState('');
  const [commChannel, setCommChannel] = useState<InteractionChannel>('In person');
  const [commImpact, setCommImpact] = useState<MoodImpact>(1);
  const [commFeelingsDuring, setCommFeelingsDuring] = useState<string[]>([]);
  const [commFeelingsAfter, setCommFeelingsAfter] = useState<string[]>([]);
  const [feelingPickerTarget, setFeelingPickerTarget] = useState<'during' | 'after' | null>(null);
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

  const habitsDoneCount = monthHabits.filter(
    (h) => getDayHabitLog(entry, h.id).status === 'done'
  ).length;
  const habitsRemaining = monthHabits.length - habitsDoneCount;

  const moodRemaining = entry.mood === null ? 1 : 0;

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
  if (moodRemaining > 0) remainingParts.push(isRu ? '1 настроение' : '1 mood');
  if (tasksRemaining > 0) {
    remainingParts.push(
      isRu
        ? `${tasksRemaining} задач`
        : `${tasksRemaining} ${tasksRemaining === 1 ? 'task' : 'tasks'}`
    );
  }
  if (habitsRemaining > 0) {
    remainingParts.push(
      isRu
        ? `${habitsRemaining} привыч.`
        : `${habitsRemaining} ${habitsRemaining === 1 ? 'habit' : 'habits'}`
    );
  }
  if (gratitudesRemaining > 0) {
    remainingParts.push(
      isRu
        ? `${gratitudesRemaining} благодарн.`
        : `${gratitudesRemaining} ${gratitudesRemaining === 1 ? 'gratitude' : 'gratitudes'}`
    );
  }

  const triggerPop = (key: string) => {
    setPoppedKey(key);
    window.setTimeout(() => {
      setPoppedKey((curr) => (curr === key ? null : curr));
    }, 240);
  };

  const showKarma = useCallback(
    (blockId: KarmaBlockId) => {
      const picked = pickKarmaInsight(blockId, lang);
      setActiveKarma({ blockId, insight: picked.insight, index: picked.index });
      if (blockId === 'dayComplete') {
        playDayCompleteSound();
      } else {
        playBlockCompleteSound();
      }
    },
    [lang]
  );

  const handleNextInsight = useCallback(() => {
    setActiveKarma((curr) => {
      if (!curr) return null;
      const picked = pickKarmaInsight(curr.blockId, lang, curr.index);
      return { blockId: curr.blockId, insight: picked.insight, index: picked.index };
    });
  }, [lang]);

  const handleCloseKarma = useCallback(() => {
    setActiveKarma(null);
  }, []);

  const prevRef = useRef({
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

  const handleAddTaskDirect = useCallback(
    (text: string, timeOfDay: TimeOfDay, priority: TaskPriority = 'medium') => {
      const trimmed = text.trim();
      if (!trimmed) return;
      onUpdateEntry((curr) => ({
        ...curr,
        tasks: [
          ...curr.tasks,
          {
            id: makeId('task'),
            text: trimmed,
            completed: false,
            timeOfDay,
            priority,
            createdAt: new Date().toISOString(),
          },
        ],
      }));
    },
    [onUpdateEntry]
  );

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskText.trim()) return;
    handleAddTaskDirect(newTaskText, newTaskSlot, newTaskPriority);
    setNewTaskText('');
  };

  const handleCycleTaskPriority = (taskId: string) => {
    playClickSound();
    onUpdateEntry((curr) => ({
      ...curr,
      tasks: curr.tasks.map((t) => {
        if (t.id !== taskId) return t;
        return { ...t, priority: getNextPriority(getTaskPriority(t)) };
      }),
    }));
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
          priority: t.priority ?? 'medium',
          createdAt: new Date().toISOString(),
        }));
      return { ...curr, tasks: [...curr.tasks, ...additions] };
    });
  };

  const priorityCounts: Record<TaskPriority, number> = { high: 0, medium: 0, low: 0 };
  for (const t of entry.tasks) {
    priorityCounts[getTaskPriority(t)] += 1;
  }

  const visibleTasks = entry.tasks
    .map((task, idx) => ({ task, idx }))
    .filter(({ task }) => taskPriorityFilter === 'all' || getTaskPriority(task) === taskPriorityFilter)
    .sort((a, b) => {
      if (a.task.completed !== b.task.completed) return a.task.completed ? 1 : -1;
      const rankDiff = PRIORITY_RANK[getTaskPriority(a.task)] - PRIORITY_RANK[getTaskPriority(b.task)];
      if (rankDiff !== 0) return rankDiff;
      return a.idx - b.idx;
    })
    .map(({ task }) => task);

  const resetCommForm = () => {
    setCommPerson('');
    setCommChannel('In person');
    setCommImpact(1);
    setCommFeelingsDuring([]);
    setCommFeelingsAfter([]);
    setFeelingPickerTarget(null);
    setCommNote('');
    setEditingCommId(null);
    setShowCommForm(false);
  };

  const handleStartEditComm = (comm: CommunicationEntry) => {
    setEditingCommId(comm.id);
    setCommPerson(comm.personName);
    setCommChannel(comm.channel);
    setCommImpact(comm.moodImpact);
    setCommFeelingsDuring(comm.feelingsDuring ?? []);
    setCommFeelingsAfter(comm.feelingsAfter ?? []);
    setCommNote(comm.note);
    setShowCommForm(true);
  };

  const handleSubmitComm = (e: React.FormEvent) => {
    e.preventDefault();
    const person = commPerson.trim();
    if (!person) return;

    if (editingCommId) {
      onUpdateEntry((curr) => ({
        ...curr,
        communications: curr.communications.map((c) =>
          c.id === editingCommId
            ? {
                ...c,
                personName: person,
                channel: commChannel,
                moodImpact: commImpact,
                feelingsDuring: commFeelingsDuring,
                feelingsAfter: commFeelingsAfter,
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
            moodImpact: commImpact,
            feelingsDuring: commFeelingsDuring,
            feelingsAfter: commFeelingsAfter,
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

  const gratitudePlaceholders = isRu
    ? [
        'Тихий момент или небольшая доброта…',
        'Что-то о здоровье или доме…',
        'Человек, которому вы благодарны…',
        'То, что облегчило сегодняшний день…',
        'Ещё одна важная мелочь дня…',
      ]
    : [
        'A quiet moment or small kindness...',
        'Something about your health or home...',
        'A person you appreciated...',
        'Something that made today easier...',
        'One more thing worth noticing...',
      ];

  return (
    <div className="space-y-6">
      {/* Date header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-line">
        <div>
          <p className="text-xs text-ink-muted font-mono tabular-nums capitalize">
            {format(parsedDate, 'EEEE', { locale: dateLocale })}
            {isToday ? (isRu ? ' · Сегодня' : ' · Today') : ''}
            {' · '}
            {isRu
              ? `${completedCount}/${entry.tasks.length} задач`
              : `${completedCount}/${entry.tasks.length} tasks`}
            {' · '}
            {isRu ? `${gratitudeCount}/5 благодарн.` : `${gratitudeCount}/5 gratitudes`}
          </p>
          <h1 className="font-serif text-[38px] sm:text-[44px] font-semibold tracking-[-0.02em] text-ink mt-1 leading-[1.08]">
            {format(parsedDate, isRu ? 'd MMMM yyyy' : 'MMMM d, yyyy', { locale: dateLocale })}
          </h1>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center paper-card rounded-xl p-0.5">
            <button
              type="button"
              onClick={() => onChangeDate(toDateKey(subDays(parsedDate, 1)))}
              className="p-2 rounded-lg text-ink-secondary hover:text-ink hover:bg-surface-subtle cursor-pointer"
              aria-label={isRu ? 'Предыдущий день' : 'Previous day'}
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <input
              type="date"
              value={dateKey}
              onChange={(e) => e.target.value && onChangeDate(e.target.value)}
              className="text-xs font-mono tabular-nums text-ink px-2 py-1 bg-transparent border-0 focus:outline-none cursor-pointer"
              aria-label={isRu ? 'Выбрать дату' : 'Select date'}
            />
            <button
              type="button"
              onClick={() => onChangeDate(toDateKey(addDays(parsedDate, 1)))}
              className="p-2 rounded-lg text-ink-secondary hover:text-ink hover:bg-surface-subtle cursor-pointer"
              aria-label={isRu ? 'Следующий день' : 'Next day'}
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          {hasDayContent(entry) && (
            <button
              type="button"
              onClick={() => setShowMoveDayModal(true)}
              title={isRu ? 'Перенести записи на другую дату' : 'Move entry to another date'}
              aria-label={isRu ? 'Перенести записи на другую дату' : 'Move entry to another date'}
              className="p-2.5 rounded-xl paper-card text-ink-secondary hover:text-spruce hover:bg-surface-subtle cursor-pointer shrink-0"
            >
              <ArrowRightLeft className="w-4 h-4" />
            </button>
          )}
          {!isToday && (
            <button
              type="button"
              onClick={() => onChangeDate(todayKey)}
              className="px-3.5 py-2 rounded-xl text-xs font-medium paper-card text-ink-secondary hover:text-ink hover:bg-surface-subtle whitespace-nowrap cursor-pointer"
            >
              {isRu ? 'Сегодня' : 'Today'}
            </button>
          )}
        </div>
      </div>

      {/* Daily Completion Progress Bar */}
      <section className="paper-card rounded-2xl px-6 py-4.5 space-y-3">
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0 space-y-0.5">
            <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
              <span className="text-[13.5px] font-semibold text-ink">
                {totalRemaining === 0
                  ? isRu
                    ? 'День полностью завершён'
                    : 'Day fully complete'
                  : isRu
                    ? `Осталось до завершения: ${totalRemaining}`
                    : `${totalRemaining} left to complete the day`}
              </span>
              <span className="text-xs font-mono tabular-nums text-spruce font-medium">
                {Math.round(overallProgress * 100)}%
              </span>
            </div>
            <p className="text-xs text-ink-muted font-mono tabular-nums">
              {totalRemaining === 0
                ? isRu
                  ? `${completedItems}/${totalItems} выполнено · гармоничный день`
                  : `${completedItems}/${totalItems} completed · balanced day`
                : isRu
                  ? `${completedItems}/${totalItems} готово · Осталось: ${remainingParts.join(' · ')}`
                  : `${completedItems}/${totalItems} done · Left: ${remainingParts.join(' · ')}`}
            </p>
          </div>
          <button
            type="button"
            onClick={handleToggleSound}
            aria-label={
              soundOn
                ? isRu
                  ? 'Выключить звуки'
                  : 'Mute completion sounds'
                : isRu
                  ? 'Включить звуки'
                  : 'Enable completion sounds'
            }
            title={soundOn ? (isRu ? 'Звук включён' : 'Sound on') : isRu ? 'Звук выключен' : 'Sound muted'}
            className="p-2 rounded-xl text-ink-muted hover:text-ink hover:bg-surface-subtle shrink-0 cursor-pointer"
          >
            {soundOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>
        </div>

        <div className="h-1.5 w-full bg-surface-subtle rounded-full overflow-hidden">
          <div
            className="h-full bg-spruce rounded-full transition-transform duration-300 ease-out origin-left"
            style={{ transform: `scaleX(${overallProgress})` }}
          />
        </div>
      </section>

      {/* Mood & Habits Check-In Strip */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-5 paper-card rounded-2xl p-6 space-y-4">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-[13.5px] font-semibold text-ink">
              {isRu ? 'Как ощущался этот день?' : 'How did today feel?'}
            </h2>
            <span className="text-xs text-ink-muted font-mono tabular-nums">
              {entry.mood
                ? `${entry.mood}/5 · ${localizeMood(entry.mood, lang)}`
                : isRu
                  ? 'осталось: 1'
                  : '1 left'}
            </span>
          </div>
          <div
            className="grid grid-cols-5 gap-1.5"
            role="group"
            aria-label={isRu ? 'Настроение дня' : 'Daily mood'}
          >
            {MOOD_SCORES.map((score) => {
              const selected = entry.mood === score;
              return (
                <button
                  key={score}
                  type="button"
                  onClick={() => {
                    if (selected) {
                      playUncheckSound();
                    } else if (entry.mood !== null) {
                      playClickSound();
                    }
                    triggerPop(`mood-${score}`);
                    onUpdateEntry((curr) => ({
                      ...curr,
                      mood: curr.mood === score ? null : score,
                    }));
                  }}
                  className={`flex flex-col items-center justify-center py-3 px-1 rounded-xl border text-center cursor-pointer active:scale-95 ${
                    poppedKey === `mood-${score}` ? 'animate-check-pop' : ''
                  } ${
                    selected
                      ? score <= 2
                        ? 'bg-rose-soft border-rose-muted/40 text-rose-muted'
                        : score === 3
                          ? 'bg-surface-subtle border-line-strong text-ink'
                          : 'bg-spruce-soft border-spruce/40 text-spruce'
                      : 'bg-surface-subtle/50 border-transparent text-ink-secondary hover:bg-surface-subtle hover:text-ink'
                  }`}
                >
                  <span className="text-sm font-mono font-medium tabular-nums">{score}</span>
                  <span className="text-[11px] mt-0.5 whitespace-nowrap">
                    {localizeMood(score, lang)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-7 paper-card rounded-2xl p-6 space-y-3.5">
          <div className="flex items-baseline justify-between gap-2">
            <div className="flex items-baseline gap-2 min-w-0">
              <h2 className="text-sm font-semibold text-ink">
                {isRu ? 'Привычки месяца' : 'Monthly habits'}
              </h2>
              {monthHabits.length > 0 && (
                <span className="text-xs text-ink-muted font-mono tabular-nums">
                  {habitsRemaining === 0
                    ? `${habitsDoneCount}/${monthHabits.length} · ${isRu ? 'Всё выполнено' : 'All steady'}`
                    : `${habitsDoneCount}/${monthHabits.length} · ${
                        isRu ? `осталось: ${habitsRemaining}` : `${habitsRemaining} left`
                      }`}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={onOpenHabitSetup}
              className="inline-flex items-center gap-1 text-xs font-medium text-spruce hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>
                {monthHabits.length === 0
                  ? isRu
                    ? 'Добавить привычку'
                    : 'Add habit'
                  : isRu
                    ? 'Управлять'
                    : 'Manage habits'}
              </span>
            </button>
          </div>

          {monthHabits.length === 0 ? (
            <p className="text-xs text-ink-muted py-2">
              {isRu
                ? 'На этот месяц привычки ещё не заданы. Добавьте одну или несколько для ежедневного трекинга.'
                : 'No habits set for this month yet. Add one or more habits to track each day.'}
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
                          className={`py-1.5 px-3 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer active:scale-95 ${
                            poppedKey === `habit-${habit.id}` ? 'animate-check-pop' : ''
                          } ${
                            log.status === 'done'
                              ? 'bg-spruce text-on-spruce border-spruce'
                              : 'bg-surface-subtle/60 border-line text-ink-secondary hover:border-line-strong hover:text-ink'
                          }`}
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>{isRu ? 'Удержано' : 'Held steady'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleHabitStatus(habit.id, 'slipped')}
                          className={`py-1.5 px-3 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                            log.status === 'slipped'
                              ? 'bg-rose-soft text-rose-muted border-rose-muted/40'
                              : 'bg-surface-subtle/60 border-line text-ink-secondary hover:border-line-strong hover:text-ink'
                          }`}
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>{isRu ? 'Срыв' : 'Slipped'}</span>
                        </button>
                      </div>
                    </div>
                    <input
                      type="text"
                      value={log.note}
                      onChange={(e) => onSetDayHabit(habit.id, log.status, e.target.value)}
                      placeholder={
                        isRu
                          ? `Заметка к «${habit.title}» (необязательно)…`
                          : `Optional note for "${habit.title}"...`
                      }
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
        <div className="lg:col-span-7 space-y-5">
          {/* Daily Tasks */}
          <section className="paper-card rounded-2xl p-6 space-y-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h2 className="font-serif text-[26px] font-semibold tracking-[-0.015em] text-ink leading-tight">
                  {isRu ? 'Задачи дня' : 'Daily tasks'}
                </h2>
                <p className="text-xs text-ink-muted mt-0.5 font-mono tabular-nums">
                  {entry.tasks.length === 0
                    ? isRu
                      ? '0 задач'
                      : '0 tasks'
                    : tasksRemaining === 0
                      ? isRu
                        ? `${completedCount} из ${entry.tasks.length} · Всё готово`
                        : `${completedCount} of ${entry.tasks.length} · All done`
                      : isRu
                        ? `${completedCount} из ${entry.tasks.length} · осталось: ${tasksRemaining}`
                        : `${completedCount} of ${entry.tasks.length} · ${tasksRemaining} left`}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {openYesterdayTasks.length > 0 && (
                  <button
                    type="button"
                    onClick={handleCarryOverYesterday}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-spruce hover:underline whitespace-nowrap cursor-pointer"
                  >
                    <ArrowDownLeft className="w-3.5 h-3.5" />
                    <span>
                      {isRu
                        ? `Перенести со вчера (${openYesterdayTasks.length})`
                        : `Carry over ${openYesterdayTasks.length} from yesterday`}
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowTaskIdeas(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-surface-subtle text-ink hover:bg-line/70 whitespace-nowrap cursor-pointer"
                >
                  <ListPlus className="w-3.5 h-3.5" />
                  <span>{isRu ? 'Идеи задач' : 'Task ideas'}</span>
                </button>
              </div>
            </div>

            <form onSubmit={handleAddTask} className="space-y-2">
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={newTaskText}
                  onChange={(e) => setNewTaskText(e.target.value)}
                  placeholder={
                    isRu
                      ? 'Например: протереть стол, помыть пол, ответить другу…'
                      : 'e.g. wipe the table, mop the floor, text a friend...'
                  }
                  className="flex-1 text-sm text-ink placeholder:text-ink-muted bg-canvas border border-line rounded-lg px-3.5 py-2.5 focus:bg-surface focus:border-spruce outline-none"
                />
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-spruce text-on-spruce text-sm font-medium hover:bg-spruce-hover whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>{isRu ? 'Добавить' : 'Add'}</span>
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div
                  className="inline-flex items-center gap-1"
                  role="group"
                  aria-label={isRu ? 'Приоритет новой задачи' : 'New task priority'}
                >
                  {TASK_PRIORITIES.map((priority) => {
                    const active = newTaskPriority === priority;
                    return (
                      <button
                        key={priority}
                        type="button"
                        onClick={() => setNewTaskPriority(priority)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
                          active
                            ? priority === 'high'
                              ? 'bg-rose-soft border-rose-muted/40 text-rose-muted'
                              : priority === 'low'
                                ? 'bg-surface-subtle border-line-strong text-ink'
                                : 'bg-spruce-soft border-spruce/35 text-spruce'
                            : 'bg-transparent border-line text-ink-secondary hover:bg-surface-subtle hover:text-ink'
                        }`}
                      >
                        <Flag
                          className="w-3 h-3"
                          fill={active && priority === 'high' ? 'currentColor' : 'none'}
                        />
                        <span>{localizePriority(priority, lang)}</span>
                      </button>
                    );
                  })}
                </div>
                <select
                  value={newTaskSlot}
                  onChange={(e) => setNewTaskSlot(e.target.value as TimeOfDay)}
                  aria-label={isRu ? 'Время дня' : 'Time of day'}
                  className="text-xs text-ink-secondary bg-canvas border border-line rounded-lg px-2.5 py-1.5 focus:bg-surface focus:border-spruce outline-none cursor-pointer sm:ml-auto"
                >
                  {TIME_SLOTS.map((slot) => (
                    <option key={slot} value={slot}>
                      {localizeTimeSlot(slot, lang)}
                    </option>
                  ))}
                </select>
              </div>
            </form>

            {entry.tasks.length === 0 ? (
              <div className="py-4 border-t border-line space-y-2.5">
                <p className="text-sm text-ink-muted">
                  {isRu
                    ? 'На этот день задачи пока не добавлены. Запишите только то, что действительно важно — или выберите из готовых идей.'
                    : 'No tasks written for this day yet. Keep the list focused on what truly matters — or pick from ready-made ideas.'}
                </p>
                <button
                  type="button"
                  onClick={() => setShowTaskIdeas(true)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-spruce hover:underline cursor-pointer"
                >
                  <ListPlus className="w-3.5 h-3.5" />
                  <span>
                    {isRu
                      ? 'Выбрать из идей: дом, работа, общение, о себе'
                      : 'Browse ideas: home, work, people, self-care'}
                  </span>
                </button>
              </div>
            ) : (
              <div className="space-y-2 border-t border-line pt-3">
                {/* Compact priority filter strip */}
                {(priorityCounts.high > 0 || priorityCounts.low > 0 || taskPriorityFilter !== 'all') && (
                  <div className="flex items-center gap-1 overflow-x-auto pb-1">
                    <button
                      type="button"
                      onClick={() => setTaskPriorityFilter('all')}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap cursor-pointer ${
                        taskPriorityFilter === 'all'
                          ? 'bg-surface-hover text-ink'
                          : 'text-ink-muted hover:text-ink hover:bg-surface-subtle'
                      }`}
                    >
                      {isRu ? `Все (${entry.tasks.length})` : `All (${entry.tasks.length})`}
                    </button>
                    {TASK_PRIORITIES.map((priority) => {
                      const active = taskPriorityFilter === priority;
                      const count = priorityCounts[priority];
                      if (count === 0 && !active) return null;
                      return (
                        <button
                          key={priority}
                          type="button"
                          onClick={() => setTaskPriorityFilter(priority)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap cursor-pointer ${
                            active
                              ? priority === 'high'
                                ? 'bg-rose-soft text-rose-muted'
                                : priority === 'low'
                                  ? 'bg-surface-hover text-ink'
                                  : 'bg-spruce-soft text-spruce'
                              : 'text-ink-muted hover:text-ink hover:bg-surface-subtle'
                          }`}
                        >
                          <Flag
                            className="w-2.5 h-2.5"
                            fill={priority === 'high' ? 'currentColor' : 'none'}
                          />
                          <span>
                            {localizePriority(priority, lang)} ({count})
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {visibleTasks.length === 0 ? (
                  <p className="text-xs text-ink-muted py-3">
                    {isRu
                      ? 'Задач с таким приоритетом пока нет.'
                      : 'No tasks with this priority yet.'}
                  </p>
                ) : (
                  <ul className="space-y-1">
                    {visibleTasks.map((task) => {
                      const priority = getTaskPriority(task);
                      const isHighOpen = priority === 'high' && !task.completed;
                      const isLowOpen = priority === 'low' && !task.completed;
                      return (
                        <li
                          key={task.id}
                          className={`group flex items-start gap-3 py-2.5 px-2.5 -mx-2.5 rounded-xl transition-colors ${
                            isHighOpen
                              ? 'bg-rose-soft/35'
                              : 'hover:bg-surface-subtle/50'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => handleToggleTask(task.id)}
                            aria-label={task.text}
                            className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 cursor-pointer active:scale-90 ${
                              poppedKey === task.id ? 'animate-check-pop' : ''
                            } ${
                              task.completed
                                ? 'bg-spruce border-spruce text-on-spruce'
                                : isHighOpen
                                  ? 'bg-surface border-rose-muted/65 hover:border-rose-muted'
                                  : 'bg-surface border-line-strong hover:border-spruce'
                            }`}
                          >
                            {task.completed && <Check className="w-3.5 h-3.5" strokeWidth={2.5} />}
                          </button>
                          <div className="flex-1 min-w-0">
                            <p
                              className={`text-sm leading-snug ${
                                task.completed
                                  ? 'line-through text-ink-muted'
                                  : isHighOpen
                                    ? 'text-ink font-medium'
                                    : isLowOpen
                                      ? 'text-ink-secondary'
                                      : 'text-ink'
                              }`}
                            >
                              {task.text}
                            </p>
                            {(task.timeOfDay !== 'anytime' || priority !== 'medium') && (
                              <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] mt-0.5">
                                {priority === 'high' && (
                                  <span
                                    className={`inline-flex items-center gap-1 font-medium ${
                                      task.completed ? 'text-ink-muted' : 'text-rose-muted'
                                    }`}
                                  >
                                    <Flag className="w-2.5 h-2.5" fill="currentColor" />
                                    {localizePriority('high', lang)}
                                  </span>
                                )}
                                {priority === 'low' && (
                                  <span className="inline-flex items-center gap-1 text-ink-muted">
                                    <Flag className="w-2.5 h-2.5" />
                                    {localizePriority('low', lang)}
                                  </span>
                                )}
                                {task.timeOfDay !== 'anytime' && (
                                  <span className="text-ink-muted">
                                    {localizeTimeSlot(task.timeOfDay, lang)}
                                  </span>
                                )}
                              </p>
                            )}
                          </div>
                          <div className="flex items-center gap-0.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleCycleTaskPriority(task.id)}
                              title={
                                isRu
                                  ? `Приоритет: ${localizePriority(priority, lang)} (нажмите, чтобы сменить)`
                                  : `Priority: ${localizePriority(priority, lang)} (tap to change)`
                              }
                              aria-label={
                                isRu
                                  ? `Сменить приоритет задачи «${task.text}»`
                                  : `Change priority for "${task.text}"`
                              }
                              className={`p-1.5 rounded-md cursor-pointer transition-opacity ${
                                priority === 'high'
                                  ? 'text-rose-muted hover:bg-rose-soft opacity-100'
                                  : priority === 'low'
                                    ? 'text-ink-muted hover:text-ink hover:bg-surface-subtle opacity-100'
                                    : 'text-ink-muted hover:text-spruce hover:bg-spruce-soft opacity-100 sm:opacity-0 sm:group-hover:opacity-100'
                              }`}
                            >
                              <Flag
                                className="w-3.5 h-3.5"
                                fill={priority === 'high' ? 'currentColor' : 'none'}
                              />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteTask(task.id)}
                              aria-label={isRu ? 'Удалить задачу' : 'Delete task'}
                              className="p-1.5 rounded-md text-ink-muted opacity-100 sm:opacity-0 sm:group-hover:opacity-100 hover:text-rose-muted hover:bg-rose-soft cursor-pointer shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            )}
          </section>

          {/* People Spoken With */}
          <section className="paper-card rounded-2xl p-6 space-y-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h2 className="font-serif text-[26px] font-semibold tracking-[-0.015em] text-ink leading-tight">
                  {isRu ? 'С кем я общалась' : 'People I spoke with'}
                </h2>
                <p className="text-xs text-ink-muted mt-0.5 font-mono tabular-nums">
                  {isRu
                    ? `диалогов: ${entry.communications.length}`
                    : `${entry.communications.length} ${
                        entry.communications.length === 1 ? 'conversation' : 'conversations'
                      }`}
                </p>
              </div>
              {!showCommForm && (
                <button
                  type="button"
                  onClick={() => setShowCommForm(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-surface-subtle text-ink hover:bg-line/70 whitespace-nowrap cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{isRu ? 'Записать диалог' : 'Log conversation'}</span>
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
                      {isRu ? 'Человек' : 'Person'}
                    </label>
                    <input
                      id="comm-person"
                      list="known-people-list"
                      type="text"
                      required
                      value={commPerson}
                      onChange={(e) => setCommPerson(e.target.value)}
                      placeholder={isRu ? 'Имя' : 'Name'}
                      className="w-full text-sm text-ink placeholder:text-ink-muted bg-canvas border border-line rounded-lg px-3 py-2 focus:bg-surface focus:border-spruce outline-none"
                    />
                    <datalist id="known-people-list">
                      {knownPeople.map((name) => (
                        <option key={name} value={name} />
                      ))}
                    </datalist>
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="comm-channel" className="text-xs font-medium text-ink-secondary">
                      {isRu ? 'Формат' : 'Channel'}
                    </label>
                    <select
                      id="comm-channel"
                      value={commChannel}
                      onChange={(e) => setCommChannel(e.target.value as InteractionChannel)}
                      className="w-full text-sm text-ink bg-canvas border border-line rounded-lg px-2.5 py-2 focus:bg-surface focus:border-spruce outline-none"
                    >
                      {CHANNELS.map((ch) => (
                        <option key={ch} value={ch}>
                          {localizeChannel(ch, lang)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {knownPeople.length > 0 && !editingCommId && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs text-ink-muted mr-1">
                      {isRu ? 'Недавние:' : 'Recent:'}
                    </span>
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
                    {isRu
                      ? 'Как это общение повлияло на настроение?'
                      : 'How did this interaction affect your mood?'}
                  </span>
                  <div className="grid grid-cols-5 gap-1.5">
                    {IMPACT_VALUES.map((val) => {
                      const active = commImpact === val;
                      const short = val > 0 ? `+${val}` : String(val);
                      return (
                        <button
                          key={val}
                          type="button"
                          onClick={() => setCommImpact(val)}
                          className={`py-2 px-1 rounded-lg border text-center cursor-pointer ${
                            active
                              ? val < 0
                                ? 'bg-rose-soft border-rose-muted/40 text-rose-muted'
                                : val === 0
                                  ? 'bg-surface-subtle border-line-strong text-ink'
                                  : 'bg-spruce-soft border-spruce/40 text-spruce'
                              : 'bg-surface border-line text-ink-secondary hover:border-line-strong'
                          }`}
                        >
                          <span className="block text-xs font-mono font-medium tabular-nums">
                            {short}
                          </span>
                          <span className="block text-[10px] truncate">
                            {localizeImpact(val, lang)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Feelings during and after conversation */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <span className="text-xs font-medium text-ink-secondary block">
                      {isRu ? 'Чувства во время общения' : 'Feelings during'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setFeelingPickerTarget('during')}
                      className="w-full text-left text-xs text-ink-secondary bg-canvas border border-line rounded-xl px-3 py-2.5 hover:border-line-strong hover:text-ink cursor-pointer flex items-center justify-between gap-2"
                    >
                      <span className="truncate">
                        {commFeelingsDuring.length === 0
                          ? isRu
                            ? 'Выбрать чувства…'
                            : 'Choose feelings…'
                          : isRu
                            ? `Выбрано: ${commFeelingsDuring.length}`
                            : `${commFeelingsDuring.length} selected`}
                      </span>
                      <Plus className="w-3.5 h-3.5 shrink-0 text-ink-muted" />
                    </button>
                    {commFeelingsDuring.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-0.5">
                        {commFeelingsDuring.map((fId) => {
                          const tone = getFeelingTone(fId);
                          return (
                            <button
                              key={fId}
                              type="button"
                              onClick={() =>
                                setCommFeelingsDuring((prev) => prev.filter((x) => x !== fId))
                              }
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] cursor-pointer ${
                                tone === 'positive'
                                  ? 'bg-spruce-soft text-spruce border-spruce/25'
                                  : tone === 'heavy'
                                    ? 'bg-rose-soft text-rose-muted border-rose-muted/25'
                                    : 'bg-surface-subtle text-ink border-line'
                              }`}
                            >
                              <span>{getFeelingLabel(fId, lang)}</span>
                              <X className="w-2.5 h-2.5 opacity-65" />
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <span className="text-xs font-medium text-ink-secondary block">
                      {isRu ? 'Чувства после общения' : 'Feelings after'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setFeelingPickerTarget('after')}
                      className="w-full text-left text-xs text-ink-secondary bg-canvas border border-line rounded-xl px-3 py-2.5 hover:border-line-strong hover:text-ink cursor-pointer flex items-center justify-between gap-2"
                    >
                      <span className="truncate">
                        {commFeelingsAfter.length === 0
                          ? isRu
                            ? 'Выбрать чувства…'
                            : 'Choose feelings…'
                          : isRu
                            ? `Выбрано: ${commFeelingsAfter.length}`
                            : `${commFeelingsAfter.length} selected`}
                      </span>
                      <Plus className="w-3.5 h-3.5 shrink-0 text-ink-muted" />
                    </button>
                    {commFeelingsAfter.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-0.5">
                        {commFeelingsAfter.map((fId) => {
                          const tone = getFeelingTone(fId);
                          return (
                            <button
                              key={fId}
                              type="button"
                              onClick={() =>
                                setCommFeelingsAfter((prev) => prev.filter((x) => x !== fId))
                              }
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] cursor-pointer ${
                                tone === 'positive'
                                  ? 'bg-spruce-soft text-spruce border-spruce/25'
                                  : tone === 'heavy'
                                    ? 'bg-rose-soft text-rose-muted border-rose-muted/25'
                                    : 'bg-surface-subtle text-ink border-line'
                              }`}
                            >
                              <span>{getFeelingLabel(fId, lang)}</span>
                              <X className="w-2.5 h-2.5 opacity-65" />
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="comm-note" className="text-xs font-medium text-ink-secondary">
                    {isRu ? 'Заметка (необязательно)' : 'Note (optional)'}
                  </label>
                  <input
                    id="comm-note"
                    type="text"
                    value={commNote}
                    onChange={(e) => setCommNote(e.target.value)}
                    placeholder={
                      isRu
                        ? 'Что запомнилось или как вы себя чувствовали после…'
                        : 'What stood out or how you felt afterward...'
                    }
                    className="w-full text-sm text-ink placeholder:text-ink-muted bg-canvas border border-line rounded-lg px-3 py-2 focus:bg-surface focus:border-spruce outline-none"
                  />
                </div>

                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={resetCommForm}
                    className="px-3.5 py-2 rounded-lg text-xs font-medium text-ink-secondary hover:text-ink hover:bg-surface-subtle cursor-pointer"
                  >
                    {isRu ? 'Отмена' : 'Cancel'}
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl text-xs font-medium bg-spruce text-on-spruce hover:bg-spruce-hover cursor-pointer"
                  >
                    {editingCommId
                      ? isRu
                        ? 'Сохранить'
                        : 'Save changes'
                      : isRu
                        ? 'Добавить'
                        : 'Save conversation'}
                  </button>
                </div>
              </form>
            )}

            {entry.communications.length === 0 ? (
              <p className="text-sm text-ink-muted py-4 border-t border-line">
                {isRu
                  ? 'За этот день диалогов пока нет. Отмечайте, с кем вы общались и как это влияло на состояние.'
                  : 'No conversations logged for this day. Track who you talk to and how each exchange leaves you feeling.'}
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
                            {localizeChannel(comm.channel, lang)}
                          </span>
                        </div>
                        <p className={`text-xs font-medium ${impactColor}`}>
                          <span className="font-mono tabular-nums">
                            {comm.moodImpact > 0 ? `+${comm.moodImpact}` : comm.moodImpact}
                          </span>{' '}
                          {localizeImpact(comm.moodImpact, lang)}
                        </p>
                        {((comm.feelingsDuring?.length ?? 0) > 0 ||
                          (comm.feelingsAfter?.length ?? 0) > 0) && (
                          <div className="text-xs text-ink-secondary space-y-0.5 pt-0.5">
                            {(comm.feelingsDuring?.length ?? 0) > 0 && (
                              <p>
                                <span className="text-ink-muted">
                                  {isRu ? 'Во время: ' : 'During: '}
                                </span>
                                {(comm.feelingsDuring ?? [])
                                  .map((id) => getFeelingLabel(id, lang))
                                  .join(', ')}
                              </p>
                            )}
                            {(comm.feelingsAfter?.length ?? 0) > 0 && (
                              <p>
                                <span className="text-ink-muted">
                                  {isRu ? 'После: ' : 'After: '}
                                </span>
                                {(comm.feelingsAfter ?? [])
                                  .map((id) => getFeelingLabel(id, lang))
                                  .join(', ')}
                              </p>
                            )}
                          </div>
                        )}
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
                          aria-label={isRu ? 'Изменить' : 'Edit'}
                          className="p-1.5 rounded-md text-ink-muted hover:text-ink hover:bg-surface-subtle cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteComm(comm.id)}
                          aria-label={isRu ? 'Удалить' : 'Delete'}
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

        {/* Right column: Five Gratitudes + Daily Note */}
        <div className="lg:col-span-5 space-y-5">
          <section className="paper-card rounded-2xl p-6 space-y-5">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="font-serif text-[26px] font-semibold tracking-[-0.015em] text-ink leading-tight">
                {isRu ? 'Пять благодарностей' : 'Five gratitudes'}
              </h2>
              <span className="text-xs text-ink-muted font-mono tabular-nums">
                {isRu ? `${gratitudeCount} из 5` : `${gratitudeCount} of 5`}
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
                    placeholder={gratitudePlaceholders[idx]}
                    aria-label={isRu ? `Благодарность ${idx + 1}` : `Gratitude ${idx + 1}`}
                    className="flex-1 text-sm text-ink placeholder:text-ink-muted/70 bg-transparent border-b border-line focus:border-spruce py-2 outline-none"
                  />
                </div>
              ))}
            </div>

            <div className="pt-2">
              <div className="h-1 w-full bg-surface-subtle rounded-full overflow-hidden">
                <div
                  className="h-full bg-spruce transition-transform duration-200 origin-left"
                  style={{ transform: `scaleX(${gratitudeCount / 5})` }}
                />
              </div>
              <p className="text-xs text-ink-muted mt-2">
                {gratitudeCount === 5
                  ? isRu
                    ? 'Все пять благодарностей записаны.'
                    : 'All five recorded for today.'
                  : isRu
                    ? `Осталось записать: ${5 - gratitudeCount}.`
                    : `${5 - gratitudeCount} remaining to complete today's page.`}
              </p>
            </div>
          </section>

          <section className="paper-card rounded-2xl p-6 space-y-3">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="font-serif text-[26px] font-semibold tracking-[-0.015em] text-ink leading-tight">
                {isRu ? 'Заметка дня' : 'Daily note'}
              </h2>
              <span className="text-xs text-ink-muted">
                {isRu ? 'Автосохранение' : 'Auto-saved'}
              </span>
            </div>
            <textarea
              value={entry.journalNote}
              onChange={(e) =>
                onUpdateEntry((curr) => ({ ...curr, journalNote: e.target.value }))
              }
              rows={6}
              placeholder={
                isRu
                  ? 'Пишите свободно о том, как прошёл день, что вы заметили или что сейчас на душе…'
                  : 'Write freely about how today unfolded, patterns you noticed, or anything on your mind...'
              }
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

      <FeelingPickerModal
        open={feelingPickerTarget !== null}
        title={
          feelingPickerTarget === 'during'
            ? isRu
              ? 'Чувства во время общения'
              : 'Feelings during'
            : isRu
              ? 'Чувства после общения'
              : 'Feelings after'
        }
        subtitle={commPerson.trim() || (isRu ? 'К этому человеку' : 'Toward this person')}
        selected={feelingPickerTarget === 'during' ? commFeelingsDuring : commFeelingsAfter}
        onChange={(next) => {
          if (feelingPickerTarget === 'during') setCommFeelingsDuring(next);
          else if (feelingPickerTarget === 'after') setCommFeelingsAfter(next);
        }}
        onClose={() => setFeelingPickerTarget(null)}
      />

      <TaskSuggestionsModal
        open={showTaskIdeas}
        existingTasks={entry.tasks}
        defaultTimeSlot={newTaskSlot}
        defaultPriority={newTaskPriority}
        onAddTask={handleAddTaskDirect}
        onRemoveTaskById={handleDeleteTask}
        onClose={() => setShowTaskIdeas(false)}
      />

      <MoveDayModal
        open={showMoveDayModal}
        sourceDateKey={dateKey}
        sourceEntry={entry}
        existingEntries={allEntries}
        onMoveDay={onMoveDay}
        onClose={() => setShowMoveDayModal(false)}
      />
    </div>
  );
}
