import { useSyncExternalStore } from "react";

export type Locale = "es" | "en";

const STORAGE_KEY = "aire:locale";
let current: Locale = "es";
let hydrated = false;
const listeners = new Set<() => void>();

export function getLocale(): Locale {
  if (typeof window !== "undefined" && !hydrated) {
    hydrated = true;
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === "en" || saved === "es") current = saved;
    } catch {
      // Ignore storage errors (private mode / blocked storage).
    }
  }
  return current;
}

export function setLocale(next: Locale): void {
  hydrated = true;
  if (next === current) return;
  current = next;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore storage errors.
    }
    if (typeof document !== "undefined") {
      document.documentElement.lang = next;
    }
  }
  for (const notify of listeners) notify();
}

function subscribe(notify: () => void): () => void {
  listeners.add(notify);
  if (typeof window === "undefined") {
    return () => {
      listeners.delete(notify);
    };
  }
  const onStorage = (e: StorageEvent) => {
    if (e.key !== STORAGE_KEY) return;
    const next: Locale = e.newValue === "en" ? "en" : "es";
    if (next === current) return;
    current = next;
    if (typeof document !== "undefined") {
      document.documentElement.lang = next;
    }
    for (const listener of listeners) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(notify);
    window.removeEventListener("storage", onStorage);
  };
}

export function useLocale(): Locale {
  return useSyncExternalStore(subscribe, getLocale, () => "es");
}
