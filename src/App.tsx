import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { parseISO, subDays } from 'date-fns';
import { onAuthStateChanged, User } from 'firebase/auth';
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
import { auth, signInWithGoogle, signOutUser } from './firebase';
import {
  deleteDayEntryFromCloud,
  deleteHabitFromCloud,
  ensureUserProfile,
  fetchUserDiary,
  migrateLocalDiaryToCloud,
  saveDayEntryToCloud,
  saveHabitToCloud,
  saveReflectionToCloud,
  subscribeUserDiary,
} from './services/firestoreSync';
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
import { hasDayContent, MoveDayStrategy } from './components/MoveDayModal';
import { PaletteModal } from './components/PaletteModal';

function mergeDayEntries(source: DayEntry, target: DayEntry, targetDateKey: string): DayEntry {
  const existingTaskKeys = new Set(target.tasks.map((t) => `${t.text.toLowerCase()}|${t.timeOfDay}`));
  const mergedTasks = [
    ...target.tasks,
    ...source.tasks.filter((t) => !existingTaskKeys.has(`${t.text.toLowerCase()}|${t.timeOfDay}`)),
  ];

  const existingCommIds = new Set(target.communications.map((c) => c.id));
  const mergedComms = [
    ...target.communications,
    ...source.communications.filter((c) => !existingCommIds.has(c.id)),
  ];

  const mergedGratitudes: [string, string, string, string, string] = [...target.gratitudes] as [
    string,
    string,
    string,
    string,
    string,
  ];
  const freeGratitudes = source.gratitudes.map((g) => g.trim()).filter(Boolean);
  let fIdx = 0;
  for (let i = 0; i < 5 && fIdx < freeGratitudes.length; i += 1) {
    if (!mergedGratitudes[i].trim()) {
      mergedGratitudes[i] = freeGratitudes[fIdx];
      fIdx += 1;
    }
  }
  const extraGratNote = freeGratitudes.slice(fIdx);

  const mergedFeelings = { ...(target.hourlyFeelings ?? {}) };
  Object.entries(source.hourlyFeelings ?? {}).forEach(([hour, slot]) => {
    const existing = mergedFeelings[hour];
    if (!existing) {
      mergedFeelings[hour] = slot;
    } else {
      const unique = Array.from(new Set([...existing.feelings, ...slot.feelings]));
      const note = [existing.note, slot.note].filter((n) => n && n.trim()).join('\n');
      mergedFeelings[hour] = note ? { feelings: unique, note } : { feelings: unique };
    }
  });

  const mergedThoughts = { ...(target.hourlyThoughts ?? {}) };
  Object.entries(source.hourlyThoughts ?? {}).forEach(([hour, text]) => {
    if (!mergedThoughts[hour]?.trim()) {
      mergedThoughts[hour] = text;
    } else if (text.trim() && mergedThoughts[hour].trim() !== text.trim()) {
      mergedThoughts[hour] = `${mergedThoughts[hour]}\n${text}`;
    }
  });

  const mergedHabits = { ...target.habitLogs };
  Object.entries(source.habitLogs ?? {}).forEach(([hId, log]) => {
    if (!mergedHabits[hId] || mergedHabits[hId].status === 'unmarked') {
      mergedHabits[hId] = log;
    }
  });

  const noteParts = [
    target.journalNote.trim(),
    source.journalNote.trim(),
    extraGratNote.length > 0 ? extraGratNote.join('\n') : '',
  ].filter(Boolean);

  return {
    date: targetDateKey,
    mood: target.mood ?? source.mood,
    tasks: mergedTasks,
    communications: mergedComms,
    gratitudes: mergedGratitudes,
    habitLogs: mergedHabits,
    hourlyFeelings: mergedFeelings,
    hourlyThoughts: mergedThoughts,
    journalNote: noteParts.join('\n\n'),
    updatedAt: new Date().toISOString(),
  };
}

function mergeDiaryStates(localState: DiaryState, cloudState: DiaryState): DiaryState {
  const entries: Record<string, DayEntry> = { ...localState.entries };
  Object.entries(cloudState.entries).forEach(([dateKey, cloudEntry]) => {
    entries[dateKey] = cloudEntry;
  });

  const monthlyHabits: Record<string, MonthlyHabit[]> = { ...localState.monthlyHabits };
  Object.entries(cloudState.monthlyHabits).forEach(([monthKey, cloudList]) => {
    const localList = monthlyHabits[monthKey] ?? [];
    const seen = new Set(cloudList.map((h) => h.id));
    monthlyHabits[monthKey] = [...cloudList, ...localList.filter((h) => !seen.has(h.id))];
  });

  const weeklyReflections: Record<string, WeeklyReflection> = {
    ...localState.weeklyReflections,
    ...cloudState.weeklyReflections,
  };

  return {
    entries,
    monthlyHabits,
    weeklyReflections,
    version: 3,
  };
}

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
  const [connectedFileName, setConnectedFileName] = useState<string | null>(null);
  const [filePermissionNeeded, setFilePermissionNeeded] = useState(false);
  const [fileLastSavedAt, setFileLastSavedAt] = useState<string | null>(null);
  const [fileSyncError, setFileSyncError] = useState<string | null>(null);

  const [cloudUser, setCloudUser] = useState<User | null>(null);
  const [cloudAuthReady, setCloudAuthReady] = useState(false);
  const [cloudSyncing, setCloudSyncing] = useState(false);
  const [cloudLastSyncedAt, setCloudLastSyncedAt] = useState<string | null>(null);
  const [cloudError, setCloudError] = useState<string | null>(null);

  const fileHandleRef = useRef<FileHandleLike | null>(null);
  const fileWriteTimerRef = useRef<number | null>(null);
  const skipNextLocalSaveRef = useRef(false);
  const stateRef = useRef<DiaryState>(state);
  stateRef.current = state;

  const knownEntryIdsRef = useRef<Set<string>>(new Set());
  const knownHabitIdsRef = useRef<Set<string>>(new Set());
  const knownReflectionIdsRef = useRef<Set<string>>(new Set());
  const pendingEntryTimersRef = useRef<Map<string, number>>(new Map());
  const pendingReflectionTimersRef = useRef<Map<string, number>>(new Map());

  const formatTimeNow = useCallback(
    () =>
      new Date().toLocaleTimeString(isRu ? 'ru-RU' : 'en-US', {
        hour: '2-digit',
        minute: '2-digit',
      }),
    [isRu]
  );

  const describeCloudError = useCallback(
    (err: unknown): string => {
      const code =
        err && typeof err === 'object' && 'code' in err && typeof err.code === 'string'
          ? err.code
          : '';
      const rawMessage = err instanceof Error ? err.message : String(err);
      let detail = rawMessage;
      if (rawMessage.startsWith('{')) {
        try {
          const parsed = JSON.parse(rawMessage) as { error?: string };
          if (parsed?.error) detail = parsed.error;
        } catch {
          // keep raw message
        }
      }
      const combined = `${code} ${detail}`.toLowerCase();
      console.error('Cloud/Auth error:', code || 'unknown', err);

      if (combined.includes('quota exceeded')) {
        return isRu
          ? 'Достигнут бесплатный дневной лимит облака. Лимит обновится завтра; локальная копия в безопасности.'
          : 'Daily free cloud quota exceeded. It resets tomorrow; your local copy is safe.';
      }
      if (combined.includes('unauthorized-domain')) {
        const host = typeof window !== 'undefined' ? window.location.hostname : '';
        return isRu
          ? `Этот адрес (${host || 'текущий домен'}) не добавлен в разрешённые домены Firebase Authentication (Authorized domains). Добавьте его в настройках Firebase Console или откройте приложение по основному адресу.`
          : `This domain (${host || 'current host'}) is not listed under Firebase Authentication Authorized domains. Add it in Firebase Console or open the app from the main URL.`;
      }
      if (combined.includes('operation-not-allowed')) {
        return isRu
          ? 'Вход через Google не включён в настройках Firebase Authentication (Sign-in method → Google).'
          : 'Google sign-in is not enabled in Firebase Authentication (Sign-in method → Google).';
      }
      if (combined.includes('popup-blocked')) {
        return isRu
          ? 'Браузер заблокировал окно входа Google. Разрешите всплывающие окна или откройте приложение в отдельной вкладке.'
          : 'Browser blocked the Google sign-in popup. Allow popups or open the app in a separate tab.';
      }
      if (combined.includes('popup-closed-by-user')) {
        return isRu
          ? 'Окно входа Google закрылось до завершения. Если вы открываете сайт внутри встроенного окна или с телефона, попробуйте открыть его в отдельной вкладке браузера.'
          : 'The Google sign-in window closed before finishing. If you are inside an embedded frame or on mobile, try opening the app in a separate browser tab.';
      }
      if (combined.includes('cancelled-popup-request')) {
        return isRu
          ? 'Запрос входа уже был открыт — подождите секунду и нажмите «Войти через Google» ещё раз.'
          : 'A sign-in popup was already opened — wait a moment and click Sign in with Google again.';
      }
      if (combined.includes('network-request-failed')) {
        return isRu
          ? 'Нет связи с сервером входа Google. Проверьте интернет, VPN или блокировщик рекламы.'
          : 'Could not reach Google sign-in servers. Check your internet connection, VPN, or ad blocker.';
      }
      if (
        combined.includes('web-storage-unsupported') ||
        combined.includes('unsupported-persistence-type')
      ) {
        return isRu
          ? 'Браузер запрещает сохранение сессии (часто в режиме инкогнито или во встроенном окне). Откройте приложение в обычной вкладке.'
          : 'Browser storage is blocked (common in private mode or embedded frames). Open the app in a regular tab.';
      }
      if (
        combined.includes('missing or insufficient permissions') ||
        combined.includes('permission-denied')
      ) {
        return isRu
          ? 'Аккаунт найден, но база данных отклонила доступ (permission-denied). Проверьте правила безопасности и подтверждение email.'
          : 'Signed in, but the database denied access (permission-denied). Check security rules and email verification.';
      }
      if (combined.includes('invalid-api-key') || combined.includes('configuration-not-found')) {
        return isRu
          ? `Ошибка конфигурации Firebase (${code || detail.slice(0, 80)}).`
          : `Firebase configuration error (${code || detail.slice(0, 80)}).`;
      }
      const tag = code || detail.slice(0, 80);
      return isRu
        ? `Не удалось войти или синхронизировать облако${tag ? ` (${tag})` : ''}. Записи сохранены на устройстве.`
        : `Could not sign in or sync with cloud${tag ? ` (${tag})` : ''}. Your entries are safely stored on this device.`;
    },
    [isRu]
  );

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

  // Firebase Auth readiness gate & live Firestore subscription
  useEffect(() => {
    let unsubFirestore: (() => void) | null = null;
    let cancelled = false;

    const unsubAuth = onAuthStateChanged(
      auth,
      async (user) => {
        if (unsubFirestore) {
          unsubFirestore();
          unsubFirestore = null;
        }
        setCloudUser(user);
        setCloudAuthReady(true);

        if (!user) {
          knownEntryIdsRef.current = new Set();
          knownHabitIdsRef.current = new Set();
          knownReflectionIdsRef.current = new Set();
          setCloudSyncing(false);
          setCloudLastSyncedAt(null);
          return;
        }

        setCloudSyncing(true);
        setCloudError(null);
        try {
          await ensureUserProfile(user);
          const loaded = await fetchUserDiary(user.uid);
          if (cancelled) return;

          knownEntryIdsRef.current = loaded.knownEntryIds;
          knownHabitIdsRef.current = loaded.knownHabitIds;
          knownReflectionIdsRef.current = loaded.knownReflectionIds;

          // Safely upload any local-only records that don't yet exist on the account
          await migrateLocalDiaryToCloud(user.uid, stateRef.current, {
            knownEntryIds: knownEntryIdsRef.current,
            knownHabitIds: knownHabitIdsRef.current,
            knownReflectionIds: knownReflectionIdsRef.current,
          });
          if (cancelled) return;

          setState((prev) => mergeDiaryStates(prev, loaded.state));
          setCloudLastSyncedAt(formatTimeNow());

          // Live sync across devices
          unsubFirestore = subscribeUserDiary(user.uid, {
            onEntries: (entries, docIds) => {
              knownEntryIdsRef.current = docIds;
              setState((prev) => ({ ...prev, entries }));
              setCloudLastSyncedAt(formatTimeNow());
            },
            onHabits: (monthlyHabits, docIds) => {
              knownHabitIdsRef.current = docIds;
              setState((prev) => ({ ...prev, monthlyHabits }));
            },
            onReflections: (weeklyReflections, docIds) => {
              knownReflectionIdsRef.current = docIds;
              setState((prev) => ({ ...prev, weeklyReflections }));
            },
            onError: (err) => {
              setCloudError(describeCloudError(err));
            },
          });
        } catch (err) {
          if (!cancelled) {
            setCloudError(describeCloudError(err));
          }
        } finally {
          if (!cancelled) setCloudSyncing(false);
        }
      },
      (err) => {
        if (!cancelled) {
          setCloudAuthReady(true);
          setCloudError(describeCloudError(err));
        }
      }
    );

    return () => {
      cancelled = true;
      unsubAuth();
      if (unsubFirestore) unsubFirestore();
      pendingEntryTimersRef.current.forEach((timerId) => window.clearTimeout(timerId));
      pendingEntryTimersRef.current.clear();
      pendingReflectionTimersRef.current.forEach((timerId) => window.clearTimeout(timerId));
      pendingReflectionTimersRef.current.clear();
    };
  }, [describeCloudError, formatTimeNow]);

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
  }, [state, storageMode, filePermissionNeeded, isRu, formatTimeNow]);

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

  const scheduleCloudEntrySave = useCallback(
    (entry: DayEntry) => {
      if (!cloudUser) return;
      const uid = cloudUser.uid;
      const existingTimer = pendingEntryTimersRef.current.get(entry.date);
      if (existingTimer !== undefined) {
        window.clearTimeout(existingTimer);
      }
      const timerId = window.setTimeout(async () => {
        pendingEntryTimersRef.current.delete(entry.date);
        try {
          const exists = knownEntryIdsRef.current.has(entry.date);
          await saveDayEntryToCloud(uid, entry, exists);
          knownEntryIdsRef.current.add(entry.date);
          setCloudLastSyncedAt(formatTimeNow());
          setCloudError(null);
        } catch (err) {
          setCloudError(describeCloudError(err));
        }
      }, 1200);
      pendingEntryTimersRef.current.set(entry.date, timerId);
    },
    [cloudUser, describeCloudError, formatTimeNow]
  );

  const scheduleCloudReflectionSave = useCallback(
    (reflection: WeeklyReflection) => {
      if (!cloudUser) return;
      const uid = cloudUser.uid;
      const existingTimer = pendingReflectionTimersRef.current.get(reflection.weekStart);
      if (existingTimer !== undefined) {
        window.clearTimeout(existingTimer);
      }
      const timerId = window.setTimeout(async () => {
        pendingReflectionTimersRef.current.delete(reflection.weekStart);
        try {
          const exists = knownReflectionIdsRef.current.has(reflection.weekStart);
          await saveReflectionToCloud(uid, reflection, exists);
          knownReflectionIdsRef.current.add(reflection.weekStart);
          setCloudLastSyncedAt(formatTimeNow());
          setCloudError(null);
        } catch (err) {
          setCloudError(describeCloudError(err));
        }
      }, 1200);
      pendingReflectionTimersRef.current.set(reflection.weekStart, timerId);
    },
    [cloudUser, describeCloudError, formatTimeNow]
  );

  const fileErrorMessage = (err: unknown): string | undefined => {
    const kind = classifyFileError(err);
    if (kind === 'aborted') return undefined;
    if (kind === 'blocked') {
      return isRu
        ? 'Браузер ограничил прямой доступ к папке в этом окне. Используйте облако или скачайте JSON-копию.'
        : 'The browser blocked direct folder access in this window. Use cloud sync or export a JSON backup.';
    }
    if (kind === 'unsupported') {
      return isRu
        ? 'Этот браузер не поддерживает прямую запись в файл.'
        : 'This browser does not support direct file writes.';
    }
    return isRu ? 'Не удалось подключить файл.' : 'Could not connect the file.';
  };

  const handleChooseBrowserCache = () => {
    saveStorageMode('browser');
    setStorageMode('browser');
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

  const handleSignInCloud = async (): Promise<{ ok: boolean; error?: string }> => {
    setCloudError(null);
    try {
      await signInWithGoogle();
      return { ok: true };
    } catch (err) {
      const msg = describeCloudError(err);
      setCloudError(msg);
      return { ok: false, error: msg };
    }
  };

  const handleSignOutCloud = async () => {
    setCloudError(null);
    try {
      await signOutUser();
    } catch (err) {
      setCloudError(describeCloudError(err));
    }
  };

  const handleSyncCloudNow = async (): Promise<{ ok: boolean; error?: string }> => {
    if (!cloudUser) return { ok: false };
    setCloudSyncing(true);
    setCloudError(null);
    try {
      await migrateLocalDiaryToCloud(cloudUser.uid, stateRef.current, {
        knownEntryIds: knownEntryIdsRef.current,
        knownHabitIds: knownHabitIdsRef.current,
        knownReflectionIds: knownReflectionIdsRef.current,
      });
      // Push all currently modified entries too
      const entries = Object.values(stateRef.current.entries);
      for (const entry of entries) {
        const exists = knownEntryIdsRef.current.has(entry.date);
        await saveDayEntryToCloud(cloudUser.uid, entry, exists);
        knownEntryIdsRef.current.add(entry.date);
      }
      setCloudLastSyncedAt(formatTimeNow());
      return { ok: true };
    } catch (err) {
      const msg = describeCloudError(err);
      setCloudError(msg);
      return { ok: false, error: msg };
    } finally {
      setCloudSyncing(false);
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
      scheduleCloudEntrySave(updated);
      return {
        ...prev,
        entries: {
          ...prev.entries,
          [dateKey]: updated,
        },
      };
    });
  };

  const handleMoveDay = (fromDateKey: string, toDateKey: string, strategy: MoveDayStrategy) => {
    if (fromDateKey === toDateKey) return;
    const source = stateRef.current.entries[fromDateKey];
    if (!source || !hasDayContent(source)) return;
    const target = stateRef.current.entries[toDateKey];

    let nextSource: DayEntry | null = null;
    let nextTarget: DayEntry;

    if (strategy === 'swap' && target && hasDayContent(target)) {
      nextTarget = { ...source, date: toDateKey, updatedAt: new Date().toISOString() };
      nextSource = { ...target, date: fromDateKey, updatedAt: new Date().toISOString() };
    } else if (strategy === 'merge' && target && hasDayContent(target)) {
      nextTarget = mergeDayEntries(source, target, toDateKey);
      nextSource = null;
    } else {
      nextTarget = { ...source, date: toDateKey, updatedAt: new Date().toISOString() };
      nextSource = null;
    }

    setState((prev) => {
      const nextEntries = { ...prev.entries };
      nextEntries[toDateKey] = nextTarget;
      if (nextSource) {
        nextEntries[fromDateKey] = nextSource;
      } else {
        delete nextEntries[fromDateKey];
      }
      return { ...prev, entries: nextEntries };
    });

    setSelectedDateKey(toDateKey);

    // Sync move cleanly with Firestore if signed in
    if (cloudUser) {
      const uid = cloudUser.uid;
      void (async () => {
        try {
          await saveDayEntryToCloud(uid, nextTarget, knownEntryIdsRef.current.has(toDateKey));
          knownEntryIdsRef.current.add(toDateKey);
          if (nextSource) {
            await saveDayEntryToCloud(uid, nextSource, knownEntryIdsRef.current.has(fromDateKey));
            knownEntryIdsRef.current.add(fromDateKey);
          } else if (knownEntryIdsRef.current.has(fromDateKey)) {
            await deleteDayEntryFromCloud(uid, fromDateKey);
            knownEntryIdsRef.current.delete(fromDateKey);
          }
          setCloudLastSyncedAt(formatTimeNow());
        } catch (err) {
          setCloudError(describeCloudError(err));
        }
      })();
    }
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
    if (cloudUser) {
      void saveHabitToCloud(cloudUser.uid, habit, false)
        .then(() => {
          knownHabitIdsRef.current.add(habit.id);
          setCloudLastSyncedAt(formatTimeNow());
        })
        .catch((err) => setCloudError(describeCloudError(err)));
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
    if (cloudUser) {
      const exists = knownHabitIdsRef.current.has(habit.id);
      void saveHabitToCloud(cloudUser.uid, habit, exists)
        .then(() => {
          knownHabitIdsRef.current.add(habit.id);
          setCloudLastSyncedAt(formatTimeNow());
        })
        .catch((err) => setCloudError(describeCloudError(err)));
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
    if (cloudUser && knownHabitIdsRef.current.has(habitId)) {
      void deleteHabitFromCloud(cloudUser.uid, habitId)
        .then(() => {
          knownHabitIdsRef.current.delete(habitId);
          setCloudLastSyncedAt(formatTimeNow());
        })
        .catch((err) => setCloudError(describeCloudError(err)));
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
      scheduleCloudReflectionSave(updated);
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
        cloudUserEmail={cloudUser?.email ?? null}
        cloudSyncing={cloudSyncing}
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
              allEntries={state.entries}
              onChangeDate={setSelectedDateKey}
              onUpdateEntry={(updater) => handleUpdateEntry(selectedDateKey, updater)}
              onSetDayHabit={(habitId, status, note) =>
                handleSetDayHabit(selectedDateKey, habitId, status, note)
              }
              onMoveDay={handleMoveDay}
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
        cloudUser={
          cloudUser
            ? {
                email: cloudUser.email,
                displayName: cloudUser.displayName,
                photoURL: cloudUser.photoURL,
              }
            : null
        }
        cloudAuthReady={cloudAuthReady}
        cloudSyncing={cloudSyncing}
        cloudLastSyncedAt={cloudLastSyncedAt}
        cloudError={cloudError}
        onSignInCloud={handleSignInCloud}
        onSignOutCloud={handleSignOutCloud}
        onSyncCloudNow={handleSyncCloudNow}
        onSwitchToBrowserCache={handleChooseBrowserCache}
        onCreateStorageFile={handleCreateStorageFile}
        onOpenStorageFile={handleOpenStorageFile}
        onReconnectFile={handleReconnectFile}
        onSaveFileNow={handleSaveFileNow}
        onDisconnectFile={handleDisconnectFile}
        onReplaceState={(next) => {
          setState(next);
          if (cloudUser) {
            void migrateLocalDiaryToCloud(cloudUser.uid, next, {
              knownEntryIds: knownEntryIdsRef.current,
              knownHabitIds: knownHabitIdsRef.current,
              knownReflectionIds: knownReflectionIdsRef.current,
            }).catch((err) => setCloudError(describeCloudError(err)));
          }
        }}
        onClearAll={() => setState(createEmptyState())}
      />

      <PaletteModal open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </div>
  );
}
