import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  CommunicationEntry,
  DailyHabitLog,
  DailyTask,
  DayEntry,
  DiaryState,
  HourlyFeelingSlot,
  MonthlyHabit,
  MoodScore,
  WeeklyReflection,
} from '../types/diary';
import { stripDemoSeedData } from '../data/seedData';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_RE = /^\d{4}-\d{2}$/;
const ID_RE = /^[a-zA-Z0-9_-]+$/;

function clampStr(value: string, max: number): string {
  return (value ?? '').slice(0, max);
}

function sanitizeId(raw: string, fallbackPrefix: string): string {
  const cleaned = (raw ?? '').replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  if (cleaned.length > 0 && ID_RE.test(cleaned)) return cleaned;
  return `${fallbackPrefix}-${Date.now()}`.slice(0, 128);
}

function sanitizeMood(mood: MoodScore | null): MoodScore | null {
  if (mood === null) return null;
  const n = Math.round(Number(mood));
  if (n >= 1 && n <= 5) return n as MoodScore;
  return null;
}

function sanitizeTasks(tasks: DailyTask[]): DailyTask[] {
  return tasks.slice(0, 50).map((t) => {
    const out: DailyTask = {
      id: sanitizeId(t.id, 'task'),
      text: clampStr(t.text, 500),
      completed: Boolean(t.completed),
      timeOfDay: t.timeOfDay || 'anytime',
      createdAt: clampStr(t.createdAt || new Date().toISOString(), 64),
    };
    if (t.priority === 'high' || t.priority === 'medium' || t.priority === 'low') {
      out.priority = t.priority;
    }
    return out;
  });
}

function sanitizeFeelingIds(list: string[] | undefined): string[] {
  if (!Array.isArray(list)) return [];
  return list
    .filter((f): f is string => typeof f === 'string' && f.trim().length > 0)
    .map((f) => clampStr(f.trim(), 80))
    .slice(0, 20);
}

function sanitizeComms(comms: CommunicationEntry[]): CommunicationEntry[] {
  return comms.slice(0, 50).map((c) => {
    const out: CommunicationEntry = {
      id: sanitizeId(c.id, 'comm'),
      personName: clampStr(c.personName, 120),
      channel: c.channel,
      moodImpact: Math.max(
        -2,
        Math.min(2, Math.round(Number(c.moodImpact) || 0))
      ) as CommunicationEntry['moodImpact'],
      feelingsDuring: sanitizeFeelingIds(c.feelingsDuring),
      feelingsAfter: sanitizeFeelingIds(c.feelingsAfter),
      note: clampStr(c.note, 1000),
    };
    if (typeof c.durationMinutes === 'number' && Number.isFinite(c.durationMinutes)) {
      out.durationMinutes = Math.max(1, Math.min(1440, Math.round(c.durationMinutes)));
    }
    return out;
  });
}

function sanitizeGratitudes(
  gratitudes: [string, string, string, string, string]
): [string, string, string, string, string] {
  return [
    clampStr(gratitudes[0] ?? '', 500),
    clampStr(gratitudes[1] ?? '', 500),
    clampStr(gratitudes[2] ?? '', 500),
    clampStr(gratitudes[3] ?? '', 500),
    clampStr(gratitudes[4] ?? '', 500),
  ];
}

function sanitizeHabitLogs(logs: Record<string, DailyHabitLog>): Record<string, DailyHabitLog> {
  const entries = Object.entries(logs ?? {}).slice(0, 30);
  const out: Record<string, DailyHabitLog> = {};
  for (const [k, v] of entries) {
    if (!v || typeof v !== 'object') continue;
    out[k.slice(0, 128)] = {
      status: v.status === 'done' || v.status === 'slipped' ? v.status : 'unmarked',
      note: clampStr(v.note ?? '', 500),
    };
  }
  return out;
}

function sanitizeHourlyFeelings(
  slots: Record<string, HourlyFeelingSlot> | undefined
): Record<string, HourlyFeelingSlot> {
  const out: Record<string, HourlyFeelingSlot> = {};
  if (!slots || typeof slots !== 'object') return out;
  Object.entries(slots)
    .slice(0, 24)
    .forEach(([hourKey, slot]) => {
      if (!/^\d{2}$/.test(hourKey) || !slot || typeof slot !== 'object') return;
      const feelings = Array.isArray(slot.feelings)
        ? slot.feelings
            .filter((f): f is string => typeof f === 'string' && f.trim().length > 0)
            .map((f) => clampStr(f.trim(), 80))
            .slice(0, 20)
        : [];
      const note = typeof slot.note === 'string' ? clampStr(slot.note, 1000) : '';
      if (feelings.length > 0 || note.trim().length > 0) {
        out[hourKey] = note ? { feelings, note } : { feelings };
      }
    });
  return out;
}

function sanitizeHourlyThoughts(
  thoughts: Record<string, string> | undefined
): Record<string, string> {
  const out: Record<string, string> = {};
  if (!thoughts || typeof thoughts !== 'object') return out;
  Object.entries(thoughts)
    .slice(0, 24)
    .forEach(([hourKey, text]) => {
      if (!/^\d{2}$/.test(hourKey) || typeof text !== 'string') return;
      if (text.length > 0) {
        out[hourKey] = clampStr(text, 3000);
      }
    });
  return out;
}

export async function ensureUserProfile(user: User): Promise<void> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    const displayName = clampStr(user.displayName || 'Daybook User', 120);
    const email = clampStr(user.email || '', 254);
    const photoURL = user.photoURL ? clampStr(user.photoURL, 512) : undefined;

    if (!snap.exists()) {
      const payload: Record<string, unknown> = {
        uid: user.uid,
        displayName,
        email,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (photoURL) payload.photoURL = photoURL;
      await setDoc(ref, payload);
    } else {
      const existing = snap.data();
      if (existing.displayName !== displayName || existing.email !== email) {
        const patch: Record<string, unknown> = {
          displayName,
          email,
          updatedAt: serverTimestamp(),
        };
        if (photoURL) patch.photoURL = photoURL;
        await updateDoc(ref, patch);
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export interface LoadedCloudDiary {
  state: DiaryState;
  knownEntryIds: Set<string>;
  knownHabitIds: Set<string>;
  knownReflectionIds: Set<string>;
}

function mapEntryDoc(docId: string, data: Record<string, unknown>): DayEntry {
  const dateKey = typeof data.date === 'string' ? data.date : docId;
  const rawGratitudes = Array.isArray(data.gratitudes) ? data.gratitudes : [];
  return {
    date: dateKey,
    mood: sanitizeMood((data.mood ?? null) as MoodScore | null),
    tasks: Array.isArray(data.tasks) ? sanitizeTasks(data.tasks as DailyTask[]) : [],
    communications: Array.isArray(data.communications)
      ? sanitizeComms(data.communications as CommunicationEntry[])
      : [],
    gratitudes: sanitizeGratitudes([
      typeof rawGratitudes[0] === 'string' ? rawGratitudes[0] : '',
      typeof rawGratitudes[1] === 'string' ? rawGratitudes[1] : '',
      typeof rawGratitudes[2] === 'string' ? rawGratitudes[2] : '',
      typeof rawGratitudes[3] === 'string' ? rawGratitudes[3] : '',
      typeof rawGratitudes[4] === 'string' ? rawGratitudes[4] : '',
    ]),
    habitLogs:
      data.habitLogs && typeof data.habitLogs === 'object'
        ? (data.habitLogs as Record<string, DailyHabitLog>)
        : {},
    hourlyFeelings: sanitizeHourlyFeelings(
      data.hourlyFeelings as Record<string, HourlyFeelingSlot> | undefined
    ),
    hourlyThoughts: sanitizeHourlyThoughts(
      data.hourlyThoughts as Record<string, string> | undefined
    ),
    journalNote: typeof data.journalNote === 'string' ? data.journalNote : '',
    updatedAt: new Date().toISOString(),
  };
}

function mapHabitDoc(docId: string, data: Record<string, unknown>): MonthlyHabit | null {
  const monthKey = String(data.monthKey || '');
  if (!MONTH_RE.test(monthKey)) return null;
  return {
    id: String(data.id || docId),
    monthKey,
    title: String(data.title || ''),
    intention: String(data.intention || ''),
    cue: String(data.cue || ''),
  };
}

function mapReflectionDoc(docId: string, data: Record<string, unknown>): WeeklyReflection {
  const weekStart = String(data.weekStart || docId);
  return {
    weekStart,
    highlights: String(data.highlights || ''),
    energyDrain: String(data.energyDrain || ''),
    nextWeekFocus: String(data.nextWeekFocus || ''),
    updatedAt: new Date().toISOString(),
  };
}

export async function fetchUserDiary(uid: string): Promise<LoadedCloudDiary> {
  const entriesPath = `users/${uid}/entries`;
  const habitsPath = `users/${uid}/habits`;
  const reflectionsPath = `users/${uid}/reflections`;

  const entries: Record<string, DayEntry> = {};
  const monthlyHabits: Record<string, MonthlyHabit[]> = {};
  const weeklyReflections: Record<string, WeeklyReflection> = {};
  const knownEntryIds = new Set<string>();
  const knownHabitIds = new Set<string>();
  const knownReflectionIds = new Set<string>();

  try {
    const entriesQuery = query(
      collection(db, entriesPath),
      where('ownerId', '==', uid),
      limit(180)
    );
    const entriesSnap = await getDocs(entriesQuery);
    entriesSnap.forEach((docSnap) => {
      const mapped = mapEntryDoc(docSnap.id, docSnap.data());
      knownEntryIds.add(docSnap.id);
      entries[mapped.date] = mapped;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, entriesPath);
  }

  try {
    const habitsQuery = query(
      collection(db, habitsPath),
      where('ownerId', '==', uid),
      limit(60)
    );
    const habitsSnap = await getDocs(habitsQuery);
    habitsSnap.forEach((docSnap) => {
      const habit = mapHabitDoc(docSnap.id, docSnap.data());
      if (!habit) return;
      knownHabitIds.add(docSnap.id);
      if (!monthlyHabits[habit.monthKey]) monthlyHabits[habit.monthKey] = [];
      monthlyHabits[habit.monthKey].push(habit);
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, habitsPath);
  }

  try {
    const refQuery = query(
      collection(db, reflectionsPath),
      where('ownerId', '==', uid),
      limit(60)
    );
    const refSnap = await getDocs(refQuery);
    refSnap.forEach((docSnap) => {
      const reflection = mapReflectionDoc(docSnap.id, docSnap.data());
      knownReflectionIds.add(docSnap.id);
      weeklyReflections[reflection.weekStart] = reflection;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, reflectionsPath);
  }

  const cleaned = stripDemoSeedData({
    entries,
    monthlyHabits,
    weeklyReflections,
    version: 3,
  });

  return {
    state: cleaned,
    knownEntryIds,
    knownHabitIds,
    knownReflectionIds,
  };
}

export interface SubscribeUserDiaryCallbacks {
  onEntries: (entries: Record<string, DayEntry>, docIds: Set<string>) => void;
  onHabits: (monthlyHabits: Record<string, MonthlyHabit[]>, docIds: Set<string>) => void;
  onReflections: (weeklyReflections: Record<string, WeeklyReflection>, docIds: Set<string>) => void;
  onError?: (error: unknown) => void;
}

export function subscribeUserDiary(
  uid: string,
  callbacks: SubscribeUserDiaryCallbacks
): () => void {
  const entriesPath = `users/${uid}/entries`;
  const habitsPath = `users/${uid}/habits`;
  const reflectionsPath = `users/${uid}/reflections`;

  const reportError = (error: unknown, path: string) => {
    try {
      handleFirestoreError(error, OperationType.LIST, path);
    } catch (wrapped) {
      callbacks.onError?.(wrapped);
    }
  };

  const unsubEntries = onSnapshot(
    query(collection(db, entriesPath), where('ownerId', '==', uid), limit(180)),
    (snap) => {
      if (snap.metadata.hasPendingWrites) return;
      const entries: Record<string, DayEntry> = {};
      const docIds = new Set<string>();
      snap.forEach((docSnap) => {
        const mapped = mapEntryDoc(docSnap.id, docSnap.data());
        docIds.add(docSnap.id);
        entries[mapped.date] = mapped;
      });
      const cleaned = stripDemoSeedData({
        entries,
        monthlyHabits: {},
        weeklyReflections: {},
        version: 3,
      });
      callbacks.onEntries(cleaned.entries, docIds);
    },
    (error) => reportError(error, entriesPath)
  );

  const unsubHabits = onSnapshot(
    query(collection(db, habitsPath), where('ownerId', '==', uid), limit(60)),
    (snap) => {
      if (snap.metadata.hasPendingWrites) return;
      const monthlyHabits: Record<string, MonthlyHabit[]> = {};
      const docIds = new Set<string>();
      snap.forEach((docSnap) => {
        const habit = mapHabitDoc(docSnap.id, docSnap.data());
        if (!habit) return;
        docIds.add(docSnap.id);
        if (!monthlyHabits[habit.monthKey]) monthlyHabits[habit.monthKey] = [];
        monthlyHabits[habit.monthKey].push(habit);
      });
      const cleaned = stripDemoSeedData({
        entries: {},
        monthlyHabits,
        weeklyReflections: {},
        version: 3,
      });
      callbacks.onHabits(cleaned.monthlyHabits, docIds);
    },
    (error) => reportError(error, habitsPath)
  );

  const unsubReflections = onSnapshot(
    query(collection(db, reflectionsPath), where('ownerId', '==', uid), limit(60)),
    (snap) => {
      if (snap.metadata.hasPendingWrites) return;
      const weeklyReflections: Record<string, WeeklyReflection> = {};
      const docIds = new Set<string>();
      snap.forEach((docSnap) => {
        const reflection = mapReflectionDoc(docSnap.id, docSnap.data());
        docIds.add(docSnap.id);
        weeklyReflections[reflection.weekStart] = reflection;
      });
      callbacks.onReflections(weeklyReflections, docIds);
    },
    (error) => reportError(error, reflectionsPath)
  );

  return () => {
    unsubEntries();
    unsubHabits();
    unsubReflections();
  };
}

export async function saveDayEntryToCloud(
  uid: string,
  entry: DayEntry,
  existsInCloud: boolean
): Promise<void> {
  if (!DATE_RE.test(entry.date)) return;
  const path = `users/${uid}/entries/${entry.date}`;
  const ref = doc(db, 'users', uid, 'entries', entry.date);
  const mutablePayload = {
    mood: sanitizeMood(entry.mood),
    tasks: sanitizeTasks(entry.tasks),
    communications: sanitizeComms(entry.communications),
    gratitudes: sanitizeGratitudes(entry.gratitudes),
    habitLogs: sanitizeHabitLogs(entry.habitLogs),
    hourlyFeelings: sanitizeHourlyFeelings(entry.hourlyFeelings),
    hourlyThoughts: sanitizeHourlyThoughts(entry.hourlyThoughts),
    journalNote: clampStr(entry.journalNote, 15000),
    updatedAt: serverTimestamp(),
  };

  try {
    if (existsInCloud) {
      await updateDoc(ref, mutablePayload);
    } else {
      await setDoc(ref, {
        ownerId: uid,
        date: entry.date,
        ...mutablePayload,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(
      error,
      existsInCloud ? OperationType.UPDATE : OperationType.CREATE,
      path
    );
  }
}

export async function deleteDayEntryFromCloud(uid: string, dateKey: string): Promise<void> {
  if (!DATE_RE.test(dateKey)) return;
  const path = `users/${uid}/entries/${dateKey}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'entries', dateKey));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveHabitToCloud(
  uid: string,
  habit: MonthlyHabit,
  existsInCloud: boolean
): Promise<void> {
  const safeId = sanitizeId(habit.id, 'habit');
  if (!MONTH_RE.test(habit.monthKey)) return;
  const path = `users/${uid}/habits/${safeId}`;
  const ref = doc(db, 'users', uid, 'habits', safeId);

  try {
    if (existsInCloud) {
      await updateDoc(ref, {
        title: clampStr(habit.title.trim() || 'Habit', 160),
        intention: clampStr(habit.intention, 500),
        cue: clampStr(habit.cue, 300),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        id: safeId,
        monthKey: habit.monthKey,
        title: clampStr(habit.title.trim() || 'Habit', 160),
        intention: clampStr(habit.intention, 500),
        cue: clampStr(habit.cue, 300),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(
      error,
      existsInCloud ? OperationType.UPDATE : OperationType.CREATE,
      path
    );
  }
}

export async function deleteHabitFromCloud(uid: string, habitId: string): Promise<void> {
  const safeId = sanitizeId(habitId, 'habit');
  const path = `users/${uid}/habits/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'habits', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveReflectionToCloud(
  uid: string,
  reflection: WeeklyReflection,
  existsInCloud: boolean
): Promise<void> {
  if (!DATE_RE.test(reflection.weekStart)) return;
  const path = `users/${uid}/reflections/${reflection.weekStart}`;
  const ref = doc(db, 'users', uid, 'reflections', reflection.weekStart);

  try {
    if (existsInCloud) {
      await updateDoc(ref, {
        highlights: clampStr(reflection.highlights, 6000),
        energyDrain: clampStr(reflection.energyDrain, 6000),
        nextWeekFocus: clampStr(reflection.nextWeekFocus, 6000),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        weekStart: reflection.weekStart,
        highlights: clampStr(reflection.highlights, 6000),
        energyDrain: clampStr(reflection.energyDrain, 6000),
        nextWeekFocus: clampStr(reflection.nextWeekFocus, 6000),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(
      error,
      existsInCloud ? OperationType.UPDATE : OperationType.CREATE,
      path
    );
  }
}

export async function migrateLocalDiaryToCloud(
  uid: string,
  localState: DiaryState,
  known: {
    knownEntryIds: Set<string>;
    knownHabitIds: Set<string>;
    knownReflectionIds: Set<string>;
  }
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];

    Object.values(localState.monthlyHabits).forEach((list) => {
      list.slice(0, 30).forEach((habit) => {
        const safeId = sanitizeId(habit.id, 'habit');
        if (!MONTH_RE.test(habit.monthKey) || known.knownHabitIds.has(safeId)) return;
        const ref = doc(db, 'users', uid, 'habits', safeId);
        ops.push((batch) =>
          batch.set(ref, {
            ownerId: uid,
            id: safeId,
            monthKey: habit.monthKey,
            title: clampStr(habit.title.trim() || 'Habit', 160),
            intention: clampStr(habit.intention, 500),
            cue: clampStr(habit.cue, 300),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        );
        known.knownHabitIds.add(safeId);
      });
    });

    Object.values(localState.entries)
      .slice(-90)
      .forEach((entry) => {
        if (!DATE_RE.test(entry.date) || known.knownEntryIds.has(entry.date)) return;
        const ref = doc(db, 'users', uid, 'entries', entry.date);
        ops.push((batch) =>
          batch.set(ref, {
            ownerId: uid,
            date: entry.date,
            mood: sanitizeMood(entry.mood),
            tasks: sanitizeTasks(entry.tasks),
            communications: sanitizeComms(entry.communications),
            gratitudes: sanitizeGratitudes(entry.gratitudes),
            habitLogs: sanitizeHabitLogs(entry.habitLogs),
            hourlyFeelings: sanitizeHourlyFeelings(entry.hourlyFeelings),
            hourlyThoughts: sanitizeHourlyThoughts(entry.hourlyThoughts),
            journalNote: clampStr(entry.journalNote, 15000),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        );
        known.knownEntryIds.add(entry.date);
      });

    Object.values(localState.weeklyReflections)
      .slice(-20)
      .forEach((refDoc) => {
        if (!DATE_RE.test(refDoc.weekStart) || known.knownReflectionIds.has(refDoc.weekStart)) {
          return;
        }
        const ref = doc(db, 'users', uid, 'reflections', refDoc.weekStart);
        ops.push((batch) =>
          batch.set(ref, {
            ownerId: uid,
            weekStart: refDoc.weekStart,
            highlights: clampStr(refDoc.highlights, 6000),
            energyDrain: clampStr(refDoc.energyDrain, 6000),
            nextWeekFocus: clampStr(refDoc.nextWeekFocus, 6000),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        );
        known.knownReflectionIds.add(refDoc.weekStart);
      });

    // Commit in safe batches of <= 400
    for (let i = 0; i < ops.length; i += 400) {
      const batch = writeBatch(db);
      ops.slice(i, i + 400).forEach((fn) => fn(batch));
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
