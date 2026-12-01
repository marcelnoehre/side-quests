import { STORAGE_PREFIX } from "../config";

/**
 * Versioned, validated access to localStorage. Never throws: when storage is
 * unavailable or holds garbage, reads return undefined and writes return false.
 */

function getStore(): Storage | undefined {
  try {
    return globalThis.localStorage ?? undefined;
  } catch {
    return undefined;
  }
}

export const fullKey = (key: string) => STORAGE_PREFIX + key;

export function load<T>(
  key: string,
  validate: (v: unknown) => v is T,
): T | undefined {
  try {
    const raw = getStore()?.getItem(fullKey(key));
    if (raw == null) return undefined;
    const parsed: unknown = JSON.parse(raw);
    return validate(parsed) ? parsed : undefined;
  } catch {
    return undefined;
  }
}

export function save(key: string, value: unknown): boolean {
  try {
    const store = getStore();
    if (!store) return false;
    store.setItem(fullKey(key), JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function remove(key: string): void {
  try {
    getStore()?.removeItem(fullKey(key));
  } catch {
    // ignore
  }
}

/** True when a write round-trips. Used for the "progress won't be saved" banner. */
export function storageAvailable(): boolean {
  const probe = "__probe__";
  try {
    const store = getStore();
    if (!store) return false;
    store.setItem(fullKey(probe), "1");
    store.removeItem(fullKey(probe));
    return true;
  } catch {
    return false;
  }
}
