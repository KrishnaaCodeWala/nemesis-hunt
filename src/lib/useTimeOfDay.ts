"use client";

import { useCallback, useSyncExternalStore } from "react";
import { TimeOfDay, loadTimeOfDay, saveTimeOfDay } from "./scenery";

/**
 * The time-of-day setting, read from localStorage.
 *
 * `useSyncExternalStore` rather than `useState` + an effect: localStorage is
 * external state, and reading it in an effect means a setState on mount (a
 * cascading render, and a lint error). This also keeps the server snapshot
 * pinned to "day" so hydration can't mismatch, and syncs every mounted screen
 * — including another tab, via the storage event.
 */

const listeners = new Set<() => void>();
let cached: TimeOfDay | null = null;

function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = () => {
    cached = null;
    cb();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

function getSnapshot(): TimeOfDay {
  if (cached === null) cached = loadTimeOfDay();
  return cached;
}

function getServerSnapshot(): TimeOfDay {
  return "day";
}

export function useTimeOfDay(): [TimeOfDay, (t: TimeOfDay) => void] {
  const value = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const set = useCallback((t: TimeOfDay) => {
    cached = t;
    saveTimeOfDay(t);
    listeners.forEach((l) => l());
  }, []);
  return [value, set];
}
