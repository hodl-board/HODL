const memoryStorage = new Map<string, string>();

export function readOnlineSyncStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key) ?? memoryStorage.get(key) ?? null;
  } catch {
    return memoryStorage.get(key) ?? null;
  }
}

export function writeOnlineSyncStorage(key: string, value: string): void {
  memoryStorage.set(key, value);
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Module memory prevents repeat requests while this page is open.
  }
}
