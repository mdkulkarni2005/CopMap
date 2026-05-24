"use client";

import { useEffect, useState } from "react";

/**
 * useLocalState — like useState, but the value persists in localStorage
 * across page reloads and navigations. Great for form drafts and
 * "remember my last selection" UX.
 *
 * Usage:
 *   const [name, setName] = useLocalState("draft:newPatrol:name", "");
 */
export function useLocalState<T>(key: string, initial: T): [T, (v: T) => void] {
  // Lazy initialiser — only runs once on mount, reads from localStorage
  const [value, setValue] = useState<T>(() => {
    if (typeof window === "undefined") return initial;
    try {
      const raw = window.localStorage.getItem(key);
      return raw !== null ? (JSON.parse(raw) as T) : initial;
    } catch {
      return initial;
    }
  });

  // Persist on every change
  useEffect(() => {
    try { window.localStorage.setItem(key, JSON.stringify(value)); } catch { /* quota */ }
  }, [key, value]);

  return [value, setValue];
}

// Convenience helper for clearing a draft after successful submit
export function clearLocalState(key: string) {
  try { window.localStorage.removeItem(key); } catch { /* ignore */ }
}
