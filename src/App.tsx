import { useEffect, useMemo, useRef, useState } from 'react';
import { parseISO, subDays } from 'date-fns';
import {
  CommunicationEntry,
  DayEntry,
  DiaryState,
  HabitStatus,
  MonthlyHabit,
  ViewId,
  WeeklyReflection,
} from './types/diary';
import { createEmptyEntry, createEmptyState, toDateKey, toMonthKey } from './data/seedData';
import {
  getAllKnownPeople,
  getDayHabitLog,
  getWeekStartMonday,
  loadDiaryState,
  parseStorageEventValue,
  saveDiaryState,
  STORAGE_KEY,
} from './utils/storage';
import { Sidebar } from './components/Sidebar';
import { TodayView } from './components/TodayView';
import { HourlyFeelingsView } from './components/HourlyFeelingsView';
import { HourlyThoughtsView } from './components/HourlyThoughtsView';
import { MonthlyHabitView } from './components/MonthlyHabitView';
import { PeopleView } from './components/PeopleView';
import { WeeklyReviewView } from './components/WeeklyReviewView';
import { ArchiveView } from './components/ArchiveView';
import { DataBackupModal } from './components/DataBackupModal';
import { PaletteModal } from './components/PaletteModal';

export default function App() {
  const [state, setState] = useState<DiaryState>(() => loadDiaryState());
  const [activeView, setActiveView] = useState<ViewId>('today');
  const [selectedDateKey, setSelectedDateKey] = useState<string>(() => toDateKey(new Date()));
  const [habitMonthDate, setHabitMonthDate] = useState<Date>(() => new Date());
  const [weekStart, setWeekStart] = useState<Date>(() => getWeekStartMonday(new Date()));
  const [backupOpen, setBackupOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);

  const skipNextLocalSaveRef = useRef(false);

  // Persist all diary data directly on the user's device via localStorage
  useEffect(() => {
    if (skipNextLocalSaveRef.current) {
      skipNextLocalSaveRef.current = false;
      return;
    }
    saveDiaryState(state);
  }, [state]);

  // Keep multiple open tabs on the same device & address live-synced
  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEY || event.storageArea !== window.localStorage) return;
      const incoming = parseStorageEventValue(event.newValue);
      if (!incoming) return;
      skipNextLocalSaveRef.current = true;
      setState(incoming);
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const todayKey = toDateKey(new Date());
  const currentMonthKey = toMonthKey(new Date());
  const currentMonthHabits = state.monthlyHabits[currentMonthKey] ?? [];
  const todayHabitsDone = currentMonthHabits.filter(
    (h) => getDayHabitLog(state.entries[todayKey], h.id).status === 'done'
  ).length;

  const selectedEntry = state.entries[selectedDateKey] ?? createEmptyEntry(selectedDateKey);
  const selectedMonthKey = toMonthKey(parseISO(selectedDateKey));
  const selectedMonthHabits = state.monthlyHabits[selectedMonthKey] ?? [];

  const yesterdayKey = toDateKey(subDays(parseISO(selectedDateKey), 1));
  const previousDayTasks = state.entries[yesterdayKey]?.tasks ?? [];

  const knownPeople = useMemo(() => getAllKnownPeople(state.entries), [state.entries]);

  const handleUpdateEntry = (dateKey: string, updater: (current: DayEntry) => DayEntry) => {
    setState((prev) => {
      const current = prev.entries[dateKey] ?? createEmptyEntry(dateKey);
      const updated: DayEntry = {
        ...updater(current),
        date: dateKey,
        updatedAt: new Date().toISOString(),
      };
      return {
        ...prev,
        entries: {
          ...prev.entries,
          [dateKey]: updated,
        },
      };
    });
  };

  const handleSetDayHabit = (
    dateKey: string,
    habitId: string,
    status: HabitStatus,
    note?: string
  ) => {
    handleUpdateEntry(dateKey, (curr) => {
      const existing = curr.habitLogs[habitId] ?? { status: 'unmarked', note: '' };
      return {
        ...curr,
        habitLogs: {
          ...curr.habitLogs,
          [habitId]: {
            status,
            note: note !== undefined ? note : existing.note,
          },
        },
      };
    });
  };

  const handleAddHabit = (monthKey: string, habit: MonthlyHabit) => {
    setState((prev) => {
      const existing = prev.monthlyHabits[monthKey] ?? [];
      return {
        ...prev,
        monthlyHabits: {
          ...prev.monthlyHabits,
          [monthKey]: [...existing, habit],
        },
      };
    });
  };

  const handleUpdateHabit = (monthKey: string, habit: MonthlyHabit) => {
    setState((prev) => {
      const existing = prev.monthlyHabits[monthKey] ?? [];
      return {
        ...prev,
        monthlyHabits: {
          ...prev.monthlyHabits,
          [monthKey]: existing.map((h) => (h.id === habit.id ? habit : h)),
        },
      };
    });
  };

  const handleDeleteHabit = (monthKey: string, habitId: string) => {
    setState((prev) => {
      const existing = prev.monthlyHabits[monthKey] ?? [];
      return {
        ...prev,
        monthlyHabits: {
          ...prev.monthlyHabits,
          [monthKey]: existing.filter((h) => h.id !== habitId),
        },
      };
    });
  };

  const handleAddConversation = (dateKey: string, comm: CommunicationEntry) => {
    handleUpdateEntry(dateKey, (curr) => ({
      ...curr,
      communications: [...curr.communications, comm],
    }));
  };

  const handleUpdateReflection = (weekStartKey: string, patch: Partial<WeeklyReflection>) => {
    setState((prev) => {
      const existing = prev.weeklyReflections[weekStartKey] ?? {
        weekStart: weekStartKey,
        highlights: '',
        energyDrain: '',
        nextWeekFocus: '',
        updatedAt: new Date().toISOString(),
      };
      const updated: WeeklyReflection = {
        ...existing,
        ...patch,
        updatedAt: new Date().toISOString(),
      };
      return {
        ...prev,
        weeklyReflections: {
          ...prev.weeklyReflections,
          [weekStartKey]: updated,
        },
      };
    });
  };

  const handleJumpToDay = (dateKey: string) => {
    setSelectedDateKey(dateKey);
    setActiveView('today');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectView = (view: ViewId) => {
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen text-ink flex flex-col lg:flex-row">
      <Sidebar
        activeView={activeView}
        onSelectView={handleSelectView}
        currentMonthHabits={currentMonthHabits}
        todayHabitsDone={todayHabitsDone}
        onOpenBackup={() => setBackupOpen(true)}
        onOpenPalette={() => setPaletteOpen(true)}
      />

      <main className="flex-1 min-w-0 px-4 sm:px-8 lg:px-12 py-6 sm:py-9 pb-24 lg:pb-12">
        <div key={activeView} className="max-w-[1060px] mx-auto space-y-6 animate-view-enter">
          {activeView === 'today' && (
            <TodayView
              dateKey={selectedDateKey}
              entry={selectedEntry}
              previousDayTasks={previousDayTasks}
              monthHabits={selectedMonthHabits}
              knownPeople={knownPeople}
              onChangeDate={setSelectedDateKey}
              onUpdateEntry={(updater) => handleUpdateEntry(selectedDateKey, updater)}
              onSetDayHabit={(habitId, status, note) =>
                handleSetDayHabit(selectedDateKey, habitId, status, note)
              }
              onOpenHabitSetup={() => {
                setHabitMonthDate(parseISO(selectedDateKey));
                handleSelectView('habit');
              }}
            />
          )}

          {activeView === 'feelings' && (
            <HourlyFeelingsView
              dateKey={selectedDateKey}
              entry={selectedEntry}
              onChangeDate={setSelectedDateKey}
              onUpdateEntry={(updater) => handleUpdateEntry(selectedDateKey, updater)}
            />
          )}

          {activeView === 'thoughts' && (
            <HourlyThoughtsView
              dateKey={selectedDateKey}
              entry={selectedEntry}
              onChangeDate={setSelectedDateKey}
              onUpdateEntry={(updater) => handleUpdateEntry(selectedDateKey, updater)}
            />
          )}

          {activeView === 'habit' && (
            <MonthlyHabitView
              monthDate={habitMonthDate}
              onChangeMonth={setHabitMonthDate}
              habits={state.monthlyHabits[toMonthKey(habitMonthDate)] ?? []}
              entries={state.entries}
              onAddHabit={handleAddHabit}
              onUpdateHabit={handleUpdateHabit}
              onDeleteHabit={handleDeleteHabit}
              onSetDayHabit={handleSetDayHabit}
              onJumpToDay={handleJumpToDay}
            />
          )}

          {activeView === 'people' && (
            <PeopleView
              entries={state.entries}
              knownPeople={knownPeople}
              onAddConversation={handleAddConversation}
              onJumpToDay={handleJumpToDay}
            />
          )}

          {activeView === 'weekly' && (
            <WeeklyReviewView
              weekStart={weekStart}
              onChangeWeek={setWeekStart}
              entries={state.entries}
              monthlyHabits={state.monthlyHabits}
              reflection={state.weeklyReflections[toDateKey(weekStart)]}
              onUpdateReflection={handleUpdateReflection}
              onSetDayHabit={(dateKey, habitId, status) =>
                handleSetDayHabit(dateKey, habitId, status)
              }
              onJumpToDay={handleJumpToDay}
              onOpenPeople={() => handleSelectView('people')}
            />
          )}

          {activeView === 'archive' && (
            <ArchiveView entries={state.entries} onJumpToDay={handleJumpToDay} />
          )}
        </div>
      </main>

      <DataBackupModal
        open={backupOpen}
        onClose={() => setBackupOpen(false)}
        state={state}
        onReplaceState={(next) => setState(next)}
        onClearAll={() => setState(createEmptyState())}
      />

      <PaletteModal open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </div>
  );
}
