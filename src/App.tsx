import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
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
import { createEmptyEntry, createSeedState, toDateKey, toMonthKey } from './data/seedData';
import {
  getAllKnownPeople,
  getDayHabitLog,
  getWeekStartMonday,
  loadDiaryState,
  parseStorageEventValue,
  saveDiaryState,
  STORAGE_KEY,
} from './utils/storage';
import { auth, signInWithGoogle, signOutUser } from './firebase';
import {
  deleteHabitFromCloud,
  ensureUserProfile,
  fetchUserDiary,
  migrateLocalDiaryToCloud,
  saveDayEntryToCloud,
  saveHabitToCloud,
  saveReflectionToCloud,
  subscribeUserDiary,
} from './services/firestoreSync';
import { Sidebar } from './components/Sidebar';
import { TodayView } from './components/TodayView';
import { MonthlyHabitView } from './components/MonthlyHabitView';
import { PeopleView } from './components/PeopleView';
import { WeeklyReviewView } from './components/WeeklyReviewView';
import { ArchiveView } from './components/ArchiveView';
import { DataBackupModal } from './components/DataBackupModal';

export default function App() {
  const [state, setState] = useState<DiaryState>(() => loadDiaryState());
  const [activeView, setActiveView] = useState<ViewId>('today');
  const [selectedDateKey, setSelectedDateKey] = useState<string>(() => toDateKey(new Date()));
  const [habitMonthDate, setHabitMonthDate] = useState<Date>(() => new Date());
  const [weekStart, setWeekStart] = useState<Date>(() => getWeekStartMonday(new Date()));
  const [backupOpen, setBackupOpen] = useState(false);

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [syncState, setSyncState] = useState<'local' | 'loading' | 'saving' | 'synced' | 'error'>(
    'local'
  );
  const [authError, setAuthError] = useState<string | null>(null);
  const [pendingLocalImport, setPendingLocalImport] = useState<DiaryState | null>(null);
  const [importingLocal, setImportingLocal] = useState(false);

  const knownCloudRef = useRef<{
    knownEntryIds: Set<string>;
    knownHabitIds: Set<string>;
    knownReflectionIds: Set<string>;
  }>({
    knownEntryIds: new Set(),
    knownHabitIds: new Set(),
    knownReflectionIds: new Set(),
  });

  const entryTimersRef = useRef<Map<string, number>>(new Map());
  const reflectionTimersRef = useRef<Map<string, number>>(new Map());
  const pendingHabitIdsRef = useRef<Set<string>>(new Set());
  const skipNextLocalSaveRef = useRef(false);
  const userRef = useRef<User | null>(null);
  userRef.current = user;

  // Keep localStorage synced as a resilient offline cache without echoing storage events back
  useEffect(() => {
    if (skipNextLocalSaveRef.current) {
      skipNextLocalSaveRef.current = false;
      return;
    }
    saveDiaryState(state);
  }, [state]);

  // Live sync across tabs on the same origin when working in local-only mode
  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEY || event.storageArea !== window.localStorage) return;
      if (userRef.current) return;
      const incoming = parseStorageEventValue(event.newValue);
      if (!incoming) return;
      skipNextLocalSaveRef.current = true;
      setState(incoming);
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  // Auth readiness gate & initial cloud load
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      // Clear pending debounced timers on auth switch
      entryTimersRef.current.forEach((t) => window.clearTimeout(t));
      entryTimersRef.current.clear();
      reflectionTimersRef.current.forEach((t) => window.clearTimeout(t));
      reflectionTimersRef.current.clear();

      setUser(nextUser);
      setAuthReady(true);
      setAuthError(null);

      if (!nextUser) {
        knownCloudRef.current = {
          knownEntryIds: new Set(),
          knownHabitIds: new Set(),
          knownReflectionIds: new Set(),
        };
        setPendingLocalImport(null);
        setSyncState('local');
        return;
      }

      setSyncState('loading');
      const localSnapshot = loadDiaryState();

      try {
        await ensureUserProfile(nextUser);
        const cloud = await fetchUserDiary(nextUser.uid);
        knownCloudRef.current = {
          knownEntryIds: cloud.knownEntryIds,
          knownHabitIds: cloud.knownHabitIds,
          knownReflectionIds: cloud.knownReflectionIds,
        };

        const cloudHasData =
          cloud.knownEntryIds.size > 0 ||
          cloud.knownHabitIds.size > 0 ||
          cloud.knownReflectionIds.size > 0;
        const localHasData =
          Object.keys(localSnapshot.entries).length > 0 ||
          Object.values(localSnapshot.monthlyHabits).some((arr) => arr.length > 0);

        if (cloudHasData) {
          setState(cloud.state);
          setPendingLocalImport(null);
        } else if (localHasData) {
          // Offer one-click import instead of writing blindly on mount
          setPendingLocalImport(localSnapshot);
          setState(cloud.state);
        } else {
          setState(cloud.state);
          setPendingLocalImport(null);
        }
        setSyncState('synced');
      } catch (err) {
        console.error('Failed to load cloud diary:', err);
        setSyncState('error');
        setAuthError(
          'Не удалось загрузить данные из облака. Пока продолжаем сохранять локально.'
        );
      }
    });

    return () => unsubscribe();
  }, []);

  // Real-time cloud sync across tabs, devices, and origins when signed into Firebase
  useEffect(() => {
    if (!authReady || !user || pendingLocalImport) return;
    const unsubscribe = subscribeUserDiary(user.uid, {
      onEntries: (remoteEntries, docIds) => {
        knownCloudRef.current.knownEntryIds = docIds;
        setState((prev) => {
          const nextEntries: Record<string, DayEntry> = { ...remoteEntries };
          // Preserve entries that currently have unsaved local edits in this tab
          entryTimersRef.current.forEach((_timer, dateKey) => {
            if (prev.entries[dateKey]) {
              nextEntries[dateKey] = prev.entries[dateKey];
            }
          });
          return { ...prev, entries: nextEntries };
        });
      },
      onHabits: (remoteHabits, docIds) => {
        knownCloudRef.current.knownHabitIds = docIds;
        if (pendingHabitIdsRef.current.size > 0) return;
        setState((prev) => ({
          ...prev,
          monthlyHabits: remoteHabits,
        }));
      },
      onReflections: (remoteReflections, docIds) => {
        knownCloudRef.current.knownReflectionIds = docIds;
        setState((prev) => {
          const nextReflections: Record<string, WeeklyReflection> = { ...remoteReflections };
          reflectionTimersRef.current.forEach((_timer, weekStartKey) => {
            if (prev.weeklyReflections[weekStartKey]) {
              nextReflections[weekStartKey] = prev.weeklyReflections[weekStartKey];
            }
          });
          return { ...prev, weeklyReflections: nextReflections };
        });
      },
      onError: () => {
        setSyncState('error');
      },
    });

    return () => unsubscribe();
  }, [authReady, user, pendingLocalImport]);

  const handleForceSync = useCallback(async () => {
    const activeUser = userRef.current;
    if (!activeUser) return;
    setSyncState('loading');
    try {
      const cloud = await fetchUserDiary(activeUser.uid);
      knownCloudRef.current = {
        knownEntryIds: cloud.knownEntryIds,
        knownHabitIds: cloud.knownHabitIds,
        knownReflectionIds: cloud.knownReflectionIds,
      };
      setState((prev) => {
        const nextEntries: Record<string, DayEntry> = { ...cloud.state.entries };
        entryTimersRef.current.forEach((_timer, dateKey) => {
          if (prev.entries[dateKey]) {
            nextEntries[dateKey] = prev.entries[dateKey];
          }
        });
        const nextReflections: Record<string, WeeklyReflection> = {
          ...cloud.state.weeklyReflections,
        };
        reflectionTimersRef.current.forEach((_timer, weekStartKey) => {
          if (prev.weeklyReflections[weekStartKey]) {
            nextReflections[weekStartKey] = prev.weeklyReflections[weekStartKey];
          }
        });
        return {
          ...cloud.state,
          entries: nextEntries,
          weeklyReflections: nextReflections,
        };
      });
      setSyncState('synced');
    } catch (err) {
      console.error('Manual cloud refresh failed:', err);
      setSyncState('error');
      throw err;
    }
  }, []);

  const scheduleEntrySync = useCallback((entry: DayEntry) => {
    const activeUser = userRef.current;
    if (!activeUser) return;

    const existingTimer = entryTimersRef.current.get(entry.date);
    if (existingTimer !== undefined) {
      window.clearTimeout(existingTimer);
    }

    setSyncState('saving');
    const timer = window.setTimeout(async () => {
      entryTimersRef.current.delete(entry.date);
      const u = userRef.current;
      if (!u) return;
      const exists = knownCloudRef.current.knownEntryIds.has(entry.date);
      try {
        await saveDayEntryToCloud(u.uid, entry, exists);
        knownCloudRef.current.knownEntryIds.add(entry.date);
        setSyncState('synced');
      } catch (err) {
        console.error('Cloud entry sync failed:', err);
        setSyncState('error');
      }
    }, 850);

    entryTimersRef.current.set(entry.date, timer);
  }, []);

  const scheduleReflectionSync = useCallback((reflection: WeeklyReflection) => {
    const activeUser = userRef.current;
    if (!activeUser) return;

    const existingTimer = reflectionTimersRef.current.get(reflection.weekStart);
    if (existingTimer !== undefined) {
      window.clearTimeout(existingTimer);
    }

    setSyncState('saving');
    const timer = window.setTimeout(async () => {
      reflectionTimersRef.current.delete(reflection.weekStart);
      const u = userRef.current;
      if (!u) return;
      const exists = knownCloudRef.current.knownReflectionIds.has(reflection.weekStart);
      try {
        await saveReflectionToCloud(u.uid, reflection, exists);
        knownCloudRef.current.knownReflectionIds.add(reflection.weekStart);
        setSyncState('synced');
      } catch (err) {
        console.error('Cloud reflection sync failed:', err);
        setSyncState('error');
      }
    }, 900);

    reflectionTimersRef.current.set(reflection.weekStart, timer);
  }, []);

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      console.error('Google sign-in failed:', err);
      setAuthError('Не удалось войти через Google. Проверьте, что всплывающие окна разрешены.');
    }
  };

  const handleSignOut = async () => {
    try {
      await signOutUser();
    } catch (err) {
      console.error('Sign-out failed:', err);
    }
  };

  const handleImportLocalToCloud = async () => {
    if (!user || !pendingLocalImport) return;
    setImportingLocal(true);
    setSyncState('saving');
    try {
      await migrateLocalDiaryToCloud(user.uid, pendingLocalImport, knownCloudRef.current);
      setState(pendingLocalImport);
      setPendingLocalImport(null);
      setSyncState('synced');
    } catch (err) {
      console.error('Local-to-cloud migration failed:', err);
      setSyncState('error');
      setAuthError('Не удалось перенести локальные записи. Попробуйте ещё раз позже.');
    } finally {
      setImportingLocal(false);
    }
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
      scheduleEntrySync(updated);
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
    if (user) {
      setSyncState('saving');
      pendingHabitIdsRef.current.add(habit.id);
      saveHabitToCloud(user.uid, habit, false)
        .then(() => {
          knownCloudRef.current.knownHabitIds.add(habit.id);
          setSyncState('synced');
        })
        .catch(() => setSyncState('error'))
        .finally(() => {
          pendingHabitIdsRef.current.delete(habit.id);
        });
    }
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
    if (user) {
      setSyncState('saving');
      pendingHabitIdsRef.current.add(habit.id);
      const exists = knownCloudRef.current.knownHabitIds.has(habit.id);
      saveHabitToCloud(user.uid, habit, exists)
        .then(() => {
          knownCloudRef.current.knownHabitIds.add(habit.id);
          setSyncState('synced');
        })
        .catch(() => setSyncState('error'))
        .finally(() => {
          pendingHabitIdsRef.current.delete(habit.id);
        });
    }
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
    if (user && knownCloudRef.current.knownHabitIds.has(habitId)) {
      setSyncState('saving');
      pendingHabitIdsRef.current.add(habitId);
      deleteHabitFromCloud(user.uid, habitId)
        .then(() => {
          knownCloudRef.current.knownHabitIds.delete(habitId);
          setSyncState('synced');
        })
        .catch(() => setSyncState('error'))
        .finally(() => {
          pendingHabitIdsRef.current.delete(habitId);
        });
    }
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
      scheduleReflectionSync(updated);
      return {
        ...prev,
        weeklyReflections: {
          ...prev.weeklyReflections,
          [weekStartKey]: updated,
        },
      };
    });
  };

  const handleReplaceState = (next: DiaryState) => {
    setState(next);
    if (user) {
      setSyncState('saving');
      migrateLocalDiaryToCloud(user.uid, next, knownCloudRef.current)
        .then(() => setSyncState('synced'))
        .catch(() => setSyncState('error'));
    }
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
    <div className="min-h-screen bg-canvas text-ink flex flex-col lg:flex-row">
      <Sidebar
        activeView={activeView}
        onSelectView={handleSelectView}
        currentMonthHabits={currentMonthHabits}
        todayHabitsDone={todayHabitsDone}
        onOpenBackup={() => setBackupOpen(true)}
        user={user}
        authReady={authReady}
        syncState={syncState}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
      />

      <main className="flex-1 min-w-0 px-4 sm:px-8 lg:px-12 py-6 sm:py-9 pb-24 lg:pb-12">
        <div className="max-w-5xl mx-auto space-y-5">
          {authError && (
            <div className="bg-rose-soft border border-rose-muted/30 rounded-xl px-4 py-3 text-xs text-rose-muted flex items-center justify-between gap-3">
              <span>{authError}</span>
              <button
                type="button"
                onClick={() => setAuthError(null)}
                className="underline shrink-0 cursor-pointer"
              >
                Закрыть
              </button>
            </div>
          )}

          {pendingLocalImport && user && (
            <div className="bg-surface border border-spruce/35 rounded-xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-0.5">
                <p className="text-sm font-medium text-ink">
                  Найдены локальные записи ({Object.keys(pendingLocalImport.entries).length} дн.)
                </p>
                <p className="text-xs text-ink-secondary">
                  Перенести их в ваш облачный аккаунт Firebase, чтобы ничего не потерялось?
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setPendingLocalImport(null)}
                  className="px-3 py-2 rounded-lg text-xs font-medium text-ink-secondary hover:bg-surface-subtle cursor-pointer whitespace-nowrap"
                >
                  Начать пусто
                </button>
                <button
                  type="button"
                  disabled={importingLocal}
                  onClick={handleImportLocalToCloud}
                  className="px-4 py-2 rounded-lg text-xs font-medium bg-spruce text-white hover:bg-spruce-hover disabled:opacity-60 cursor-pointer whitespace-nowrap"
                >
                  {importingLocal ? 'Переносим...' : 'Перенести в облако'}
                </button>
              </div>
            </div>
          )}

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
        user={user}
        syncState={syncState}
        onForceSync={handleForceSync}
        onReplaceState={handleReplaceState}
        onRestoreSample={() => handleReplaceState(createSeedState())}
        onClearAll={() =>
          setState({
            entries: {},
            monthlyHabits: {},
            weeklyReflections: {},
            version: 2,
          })
        }
      />
    </div>
  );
}
