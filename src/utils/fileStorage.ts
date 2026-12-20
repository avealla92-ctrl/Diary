import { DiaryState } from '../types/diary';

export type StorageMode = 'browser' | 'file';

export const STORAGE_MODE_KEY = 'daybook_storage_mode_v1';
const HANDLE_DB_NAME = 'daybook_file_handle_db_v1';
const HANDLE_STORE_NAME = 'handles';
const HANDLE_KEY = 'diary_backup_file';

export interface FileSystemPermissionDescriptor {
  mode?: 'read' | 'readwrite';
}

export interface FileHandleLike {
  name: string;
  getFile(): Promise<File>;
  createWritable(): Promise<{
    write(data: string): Promise<void>;
    close(): Promise<void>;
  }>;
  queryPermission?(descriptor?: FileSystemPermissionDescriptor): Promise<PermissionState>;
  requestPermission?(descriptor?: FileSystemPermissionDescriptor): Promise<PermissionState>;
}

type FilePickerWindow = Window & {
  showSaveFilePicker?: (options?: {
    suggestedName?: string;
    types?: Array<{
      description?: string;
      accept: Record<string, string[]>;
    }>;
  }) => Promise<FileHandleLike>;
  showOpenFilePicker?: (options?: {
    multiple?: boolean;
    types?: Array<{
      description?: string;
      accept: Record<string, string[]>;
    }>;
  }) => Promise<FileHandleLike[]>;
};

export function isFileSystemAccessSupported(): boolean {
  if (typeof window === 'undefined') return false;
  const win = window as FilePickerWindow;
  return (
    typeof win.showSaveFilePicker === 'function' &&
    typeof win.showOpenFilePicker === 'function'
  );
}

export function loadStorageMode(): StorageMode | null {
  try {
    const raw = localStorage.getItem(STORAGE_MODE_KEY);
    if (raw === 'browser' || raw === 'file') return raw;
  } catch {
    // Ignore storage errors
  }
  return null;
}

export function saveStorageMode(mode: StorageMode): void {
  try {
    localStorage.setItem(STORAGE_MODE_KEY, mode);
  } catch {
    // Ignore storage errors
  }
}

function openHandleDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(HANDLE_DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(HANDLE_STORE_NAME)) {
        db.createObjectStore(HANDLE_STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB'));
  });
}

export async function savePersistedFileHandle(handle: FileHandleLike): Promise<void> {
  try {
    const db = await openHandleDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(HANDLE_STORE_NAME, 'readwrite');
      tx.objectStore(HANDLE_STORE_NAME).put(handle, HANDLE_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to persist handle'));
    });
    db.close();
  } catch {
    // Gracefully ignore if browser blocks IndexedDB
  }
}

export async function loadPersistedFileHandle(): Promise<FileHandleLike | null> {
  try {
    const db = await openHandleDb();
    const handle = await new Promise<FileHandleLike | null>((resolve, reject) => {
      const tx = db.transaction(HANDLE_STORE_NAME, 'readonly');
      const req = tx.objectStore(HANDLE_STORE_NAME).get(HANDLE_KEY);
      req.onsuccess = () => resolve((req.result as FileHandleLike | undefined) ?? null);
      req.onerror = () => reject(req.error ?? new Error('Failed to load handle'));
    });
    db.close();
    return handle;
  } catch {
    return null;
  }
}

export async function clearPersistedFileHandle(): Promise<void> {
  try {
    const db = await openHandleDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(HANDLE_STORE_NAME, 'readwrite');
      tx.objectStore(HANDLE_STORE_NAME).delete(HANDLE_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to delete handle'));
    });
    db.close();
  } catch {
    // Ignore errors
  }
}

export async function checkHandleReadWritePermission(
  handle: FileHandleLike
): Promise<PermissionState> {
  if (typeof handle.queryPermission !== 'function') return 'granted';
  try {
    return await handle.queryPermission({ mode: 'readwrite' });
  } catch {
    return 'prompt';
  }
}

export async function requestHandleReadWritePermission(
  handle: FileHandleLike
): Promise<PermissionState> {
  if (typeof handle.requestPermission !== 'function') return 'granted';
  try {
    return await handle.requestPermission({ mode: 'readwrite' });
  } catch {
    return 'denied';
  }
}

export async function pickNewDiaryFile(): Promise<FileHandleLike> {
  const win = window as FilePickerWindow;
  if (!win.showSaveFilePicker) {
    throw new DOMException('File picker unsupported', 'NotSupportedError');
  }
  return win.showSaveFilePicker({
    suggestedName: 'daybook-history.json',
    types: [
      {
        description: 'Daybook JSON storage',
        accept: { 'application/json': ['.json'] },
      },
    ],
  });
}

export async function pickExistingDiaryFile(): Promise<FileHandleLike> {
  const win = window as FilePickerWindow;
  if (!win.showOpenFilePicker) {
    throw new DOMException('File picker unsupported', 'NotSupportedError');
  }
  const [handle] = await win.showOpenFilePicker({
    multiple: false,
    types: [
      {
        description: 'Daybook JSON storage',
        accept: { 'application/json': ['.json'] },
      },
    ],
  });
  return handle;
}

export async function writeDiaryToFile(handle: FileHandleLike, state: DiaryState): Promise<void> {
  const writable = await handle.createWritable();
  await writable.write(JSON.stringify(state, null, 2));
  await writable.close();
}

export async function readDiaryTextFromFile(handle: FileHandleLike): Promise<string> {
  const file = await handle.getFile();
  return file.text();
}

export function classifyFileError(err: unknown): 'aborted' | 'blocked' | 'unsupported' | 'failed' {
  if (err && typeof err === 'object' && 'name' in err) {
    const name = String((err as { name?: unknown }).name);
    if (name === 'AbortError') return 'aborted';
    if (name === 'SecurityError' || name === 'NotAllowedError') return 'blocked';
    if (name === 'NotSupportedError') return 'unsupported';
  }
  return 'failed';
}
