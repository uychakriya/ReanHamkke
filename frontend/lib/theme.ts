"use client";

import { useCallback, useSyncExternalStore } from "react";

export type ThemeChoice = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

export const THEME_STORAGE_KEY = "rh.theme";

/**
 * Runs inline in <head> before first paint so the page never flashes the wrong theme.
 * Keep it dependency-free and in sync with `applyTheme` below.
 */
export const themeInitScript = `(function(){try{var c=localStorage.getItem("${THEME_STORAGE_KEY}");var d=c==="dark"||(c!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches);var r=document.documentElement;r.classList.toggle("dark",d);r.style.colorScheme=d?"dark":"light";}catch(e){}})();`;

const listeners = new Set<() => void>();
const media = () => window.matchMedia("(prefers-color-scheme: dark)");

function readChoice(): ThemeChoice {
  try {
    const v = localStorage.getItem(THEME_STORAGE_KEY);
    return v === "light" || v === "dark" ? v : "system";
  } catch {
    return "system";
  }
}

function resolve(choice: ThemeChoice): ResolvedTheme {
  if (choice === "system") return media().matches ? "dark" : "light";
  return choice;
}

function applyTheme(theme: ResolvedTheme) {
  const root = document.documentElement;
  root.classList.toggle("dark", theme === "dark");
  root.style.colorScheme = theme;
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  const mq = media();
  // Follow the OS setting while the user hasn't picked a theme.
  const onSystem = () => {
    if (readChoice() === "system") applyTheme(resolve("system"));
    onChange();
  };
  // Keep tabs in sync.
  const onStorage = (e: StorageEvent) => {
    if (e.key !== THEME_STORAGE_KEY) return;
    applyTheme(resolve(readChoice()));
    onChange();
  };
  mq.addEventListener("change", onSystem);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(onChange);
    mq.removeEventListener("change", onSystem);
    window.removeEventListener("storage", onStorage);
  };
}

export function useTheme() {
  const resolved = useSyncExternalStore<ResolvedTheme | null>(
    subscribe,
    () => resolve(readChoice()),
    () => null, // unknown on the server; the toggle renders a neutral placeholder
  );

  const setTheme = useCallback((choice: ThemeChoice) => {
    try {
      if (choice === "system") localStorage.removeItem(THEME_STORAGE_KEY);
      else localStorage.setItem(THEME_STORAGE_KEY, choice);
    } catch {
      /* storage unavailable: still switch for this page view */
    }
    applyTheme(resolve(choice));
    listeners.forEach((l) => l());
  }, []);

  return { resolvedTheme: resolved, setTheme };
}
