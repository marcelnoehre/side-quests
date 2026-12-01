import { useCallback, useEffect, useRef, useState } from "react";
import { fullKey, load, remove, save } from "./storage";

type Updater<T> = T | ((prev: T) => T);

/**
 * State backed by a localStorage key. Reads are validated, writes never throw, and
 * changes made in another tab are picked up via the `storage` event. Passing
 * `undefined` to the setter removes the key and returns to the fallback.
 */
export function useStored<T>(
  key: string,
  validate: (v: unknown) => v is T,
  fallback: () => T,
): [T, (next: Updater<T> | undefined) => void] {
  const [state, setState] = useState(() => ({
    key,
    value: load(key, validate) ?? fallback(),
  }));

  // Key changed (e.g. another project opened): reload synchronously during render.
  let current = state;
  if (state.key !== key) {
    current = { key, value: load(key, validate) ?? fallback() };
    setState(current);
  }

  const latest = useRef(current);
  useEffect(() => {
    latest.current = current;
  });

  const set = useCallback(
    (next: Updater<T> | undefined) => {
      if (next === undefined) {
        remove(key);
        setState({ key, value: fallback() });
        return;
      }
      const prev =
        latest.current.key === key
          ? latest.current.value
          : (load(key, validate) ?? fallback());
      const value =
        typeof next === "function" ? (next as (p: T) => T)(prev) : next;
      latest.current = { key, value };
      save(key, value);
      setState({ key, value });
    },
    // fallback/validate are expected to be stable module-level functions or cheap.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key],
  );

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== null && e.key !== fullKey(key)) return;
      setState({ key, value: load(key, validate) ?? fallback() });
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return [current.value, set];
}
