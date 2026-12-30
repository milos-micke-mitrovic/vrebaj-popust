import { useMemo, useSyncExternalStore } from "react";

const KEY = "vrebajpopust_saved_filters";
const CHANGE_EVENT = "saved-filters-changed";
const MAX = 30;

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange); // changed in another tab
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

const read = () => localStorage.getItem(KEY) ?? "[]";

function parse(raw: string): string[] {
  try {
    const list: unknown = JSON.parse(raw);
    return Array.isArray(list) ? list.filter((q): q is string => typeof q === "string" && q !== "") : [];
  } catch {
    return [];
  }
}

function write(list: string[]) {
  localStorage.setItem(KEY, JSON.stringify(list.slice(0, MAX)));
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

/** Filters saved from the deals list (query strings, newest first), kept in this browser. */
export function useSavedFilters() {
  const raw = useSyncExternalStore(subscribe, read, () => "[]");
  const savedFilters = useMemo(() => parse(raw), [raw]);
  return {
    savedFilters,
    toggleFilter: (query: string) =>
      write(savedFilters.includes(query) ? savedFilters.filter((q) => q !== query) : [query, ...savedFilters]),
    clearFilters: () => write([]),
  };
}
