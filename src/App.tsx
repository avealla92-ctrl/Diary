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
  parseImportedDiary,
  parseStorageEventValue,
  saveDiaryState,
  STORAGE_KEY,
} from './utils/storage';
import {
  checkHandleReadWritePermission,
  classifyFileError,
  clearPersistedFileHandle,
  FileHandleLike,
  loadPersistedFileHandle,
  loadStorageMode,
  pickExistingDiaryFile,
  pickNewDiaryFile,
  readDiaryTextFromFile,
  requestHandleReadWritePermission,
  savePersistedFileHandle,
  saveStorageMode,
  StorageMode,
  writeDiaryToFile,
} from './utils/fileStorage';
import { useLanguage } from './i18n/LanguageContext';
import { Sidebar } from './components/Sidebar';
import { TodayView } from './components/TodayView';
import { HourlyFeelingsView } from './components/HourlyFeelingsView';
import { HourlyThoughtsView } from './components/HourlyThoughtsView';
import { MonthlyHabitView } from './components/MonthlyHabitView';
import { PeopleView } from './components/PeopleView';
import { WeeklyReviewView } from './components/WeeklyReviewView';
import { ArchiveView } from './components/ArchiveView';
import { DataBackupModal } from './components/DataBackupModal';
import { StorageChoiceModal } from './components/StorageChoiceModal';
import { PaletteModal } from './components/PaletteModal';

export default function App() {
  const { isRu } = useLanguage();
  const [state, setState] = useState<DiaryState>(() => loadDiaryState());
  const [activeView, setActiveView] = useState<ViewId>('today');
  const [selectedDateKey, setSelectedDateKey] = useState<string>(() => toDateKey(new Date()));
  const [habitMonthDate, setHabitMonthDate] = useState<Date>(() => new Date());
  const [weekStart, setWeekStart] = useState<Date>(() => getWeekStartMonday(new Date()));
  const [backupOpen, setBackupOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);

  const [storageMode, setStorageMode] = useState<StorageMode>(() => loadStorageMode() ?? 'browser');
  const [showStorageChoice, setShowStorageChoice] = useState<boolean>(() => loadStorageMode() === null);
  const [connectedFileName, setConnectedFileName] = useState<string | null>(null);
  const [filePermissionNeeded, setFilePermissionNeeded] = useState(false);
  const [fileLastSavedAt, setFileLastSavedAt] = useState<string | null>(null);
  const [fileSyncError, setFileSyncError] = useState<string | null>(null);

  const fileHandleRef = useRef<FileHandleLike | null>(null);
  const fileWriteTimerRef = useRef<number | null>(null);
  const skipNextLocalSaveRef = useRef(false);
  const stateRef = useRef<DiaryState>(state);
  stateRef.current = state;

  const formatTimeNow = () =>
    new Date().toLocaleTimeString(isRu ? 'ru-RU' : 'en-US', {
      hour: '2-digit',
      minute: '2-digit',
    });

  // Restore saved file handle if the user previously chose direct file storage
  useEffect(() => {
    let cancelled = false;
    const restoreHandle = async () => {
      if (loadStorageMode() !== 'file') return;
      const handle = await loadPersistedFileHandle();
      if (!handle || cancelled) return;
      fileHandleRef.current = handle;
      setConnectedFileName(handle.name);
      const perm = await checkHandleReadWritePermission(handle);
      if (cancelled) return;
      if (perm === 'granted') {
        setFilePermissionNeeded(false);
        const currentEntries = Object.keys(stateRef.current.entries).length;
        if (currentEntries === 0) {
          try {
            const text = await readDiaryTextFromFile(handle);
            const parsed = parseImportedDiary(text);
            if (parsed && !cancelled) {
              setState(parsed);
            }
          } catch {
            // Keep browser state if file cannot be read yet
          }
        }
      } else {
        setFilePermissionNeeded(true);
      }
    };
    void restoreHandle();
    return () => {
      cancelled = true;
    };
  }, []);

  // Persist all diary data directly on the user's device via localStorage (always mirrored as safety net)
  useEffect(() => {
    if (skipNextLocalSaveRef.current) {
      skipNextLocalSaveRef.current = false;
      return;
    }
    saveDiaryState(state);

    if (storageMode !== 'file' || !fileHandleRef.current || filePermissionNeeded) {
      return;
    }

    if (fileWriteTimerRef.current !== null) {
      window.clearTimeout(fileWriteTimerRef.current);
    }

    fileWriteTimerRef.current = window.setTimeout(async () => {
      fileWriteTimerRef.current = null;
      const handle = fileHandleRef.current;
      if (!handle) return;
      try {
        await writeDiaryToFile(handle, state);
        setFileLastSavedAt(formatTimeNow());
        setFileSyncError(null);
      } catch (err) {
        const kind = classifyFileError(err);
        if (kind === 'blocked') {
          setFilePermissionNeeded(true);
        } else {
          setFileSyncError(
            isRu
              ? 'Не удалось записать изменения в файл. Записи сохранены в кэш браузера.'
              : 'Could not write to the file. Changes are safely saved in browser cache.'
          );
        }
      }
    }, 600);

    return () => {
      if (fileWriteTimerRef.current !== null) {
        window.clearTimeout(fileWriteTimerRef.current);
      }
    };
  }, [state, storageMode, filePermissionNeeded, isRu]);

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

  const fileErrorMessage = (err: unknown): string | undefined => {
    const kind = classifyFileError(err);
    if (kind === 'aborted') return undefined;
    if (kind === 'blocked') {
      return isRu
        ? 'Браузер ограничил прямой доступ к папке в этом окне. Выберите «Кэш браузера» или скачайте JSON-копию в разделе «Хранилище и копия».'
        : 'The browser blocked direct folder access in this window. Choose browser cache or export a JSON backup in Storage & backup.';
    }
    if (kind === 'unsupported') {
      return isRu
        ? 'Этот браузер не поддерживает прямую запись в файл. Выберите «Кэш браузера».'
        : 'This browser does not support direct file writes. Choose browser cache instead.';
    }
    return isRu ? 'Не удалось подключить файл.' : 'Could not connect the file.';
  };

  const handleChooseBrowserCache = () => {
    saveStorageMode('browser');
    setStorageMode('browser');
    setShowStorageChoice(false);
    setFileSyncError(null);
  };

  const handleCreateStorageFile = async (): Promise<{ ok: boolean; error?: string }> => {
    try {
      const handle = await pickNewDiaryFile();
      await writeDiaryToFile(handle, stateRef.current);
      await savePersistedFileHandle(handle);
      fileHandleRef.current = handle;
      setConnectedFileName(handle.name);
      setFilePermissionNeeded(false);
      setFileLastSavedAt(formatTimeNow());
      setFileSyncError(null);
      saveStorageMode('file');
      setStorageMode('file');
      setShowStorageChoice(false);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: fileErrorMessage(err) };
    }
  };

  const handleOpenStorageFile = async (): Promise<{ ok: boolean; error?: string }> => {
    try {
      const handle = await pickExistingDiaryFile();
      const perm = await requestHandleReadWritePermission(handle);
      if (perm !== 'granted') {
        return {
          ok: false,
          error: isRu
            ? 'Нужно разрешение на запись, чтобы сохранять историю в этот файл.'
            : 'Write permission is needed to auto-save to this file.',
        };
      }
      const text = await readDiaryTextFromFile(handle);
      const parsed = parseImportedDiary(text);
      if (!parsed) {
        return {
          ok: false,
          error: isRu
            ? 'Этот файл не похож на резервную копию Daybook.'
            : 'That file does not look like a valid Daybook backup.',
        };
      }
      await savePersistedFileHandle(handle);
      fileHandleRef.current = handle;
      setConnectedFileName(handle.name);
      setFilePermissionNeeded(false);
      setFileLastSavedAt(formatTimeNow());
      setFileSyncError(null);
      saveStorageMode('file');
      setStorageMode('file');
      setShowStorageChoice(false);
      setState(parsed);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: fileErrorMessage(err) };
    }
  };

  const handleReconnectFile = async (): Promise<{ ok: boolean; error?: string }> => {
    const handle = fileHandleRef.current;
    if (!handle) return handleOpenStorageFile();
    try {
      const perm = await requestHandleReadWritePermission(handle);
      if (perm !== 'granted') {
        return {
          ok: false,
          error: isRu ? 'Доступ к файлу не подтверждён.' : 'File access was not granted.',
        };
      }
      await writeDiaryToFile(handle, stateRef.current);
      setFilePermissionNeeded(false);
      setFileLastSavedAt(formatTimeNow());
      setFileSyncError(null);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: fileErrorMessage(err) };
    }
  };

  const handleSaveFileNow = async (): Promise<{ ok: boolean; error?: string }> => {
    const handle = fileHandleRef.current;
    if (!handle) return handleCreateStorageFile();
    try {
      await writeDiaryToFile(handle, stateRef.current);
      setFilePermissionNeeded(false);
      setFileLastSavedAt(formatTimeNow());
      setFileSyncError(null);
      return { ok: true };
    } catch (err) {
      const kind = classifyFileError(err);
      if (kind === 'blocked') setFilePermissionNeeded(true);
      return { ok: false, error: fileErrorMessage(err) };
    }
  };

  const handleDisconnectFile = async () => {
    await clearPersistedFileHandle();
    fileHandleRef.current = null;
    setConnectedFileName(null);
    setFilePermissionNeeded(false);
    setFileLastSavedAt(null);
    setFileSyncError(null);
    saveStorageMode('browser');
    setStorageMode('browser');
  };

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
        storageMode={storageMode}
        connectedFileName={connectedFileName}
        filePermissionNeeded={filePermissionNeeded}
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
        storageMode={storageMode}
        connectedFileName={connectedFileName}
        filePermissionNeeded={filePermissionNeeded}
        fileLastSavedAt={fileLastSavedAt}
        fileSyncError={fileSyncError}
        onSwitchToBrowserCache={handleChooseBrowserCache}
        onCreateStorageFile={handleCreateStorageFile}
        onOpenStorageFile={handleOpenStorageFile}
        onReconnectFile={handleReconnectFile}
        onSaveFileNow={handleSaveFileNow}
        onDisconnectFile={handleDisconnectFile}
        onReplaceState={(next) => setState(next)}
        onClearAll={() => setState(createEmptyState())}
      />

      <StorageChoiceModal
        open={showStorageChoice}
        onChooseBrowserCache={handleChooseBrowserCache}
        onCreateFile={handleCreateStorageFile}
        onOpenExistingFile={handleOpenStorageFile}
        onDismiss={handleChooseBrowserCache}
      />

      <PaletteModal open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </div>
  );
}
