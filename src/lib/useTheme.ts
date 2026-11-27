"use client";

import { useSyncExternalStore, useCallback, useEffect } from "react";

const THEME_EVENT = "portfolio-theme-change";

function getThemeSnapshot(): boolean {
  if (typeof window === "undefined") return true;
  const savedTheme = localStorage.getItem("portfolio-theme");
  if (savedTheme === "light") return false;
  if (savedTheme === "dark") return true;
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

function getServerThemeSnapshot(): boolean {
  return true;
}

function subscribeTheme(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = () => callback();
  window.addEventListener("storage", handler);
  window.addEventListener(THEME_EVENT, handler);
  return () => {
    window.removeEventListener("storage", handler);
    window.removeEventListener(THEME_EVENT, handler);
  };
}

export function useTheme() {
  const isDarkMode = useSyncExternalStore(
    subscribeTheme,
    getThemeSnapshot,
    getServerThemeSnapshot
  );

  // Sync DOM class whenever theme snapshot changes
  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  }, [isDarkMode]);

  const setIsDarkMode = useCallback((next: boolean | ((prev: boolean) => boolean)) => {
    const current = getThemeSnapshot();
    const resolved = typeof next === "function" ? next(current) : next;
    localStorage.setItem("portfolio-theme", resolved ? "dark" : "light");
    if (resolved) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
    window.dispatchEvent(new Event(THEME_EVENT));
  }, []);

  const toggleTheme = useCallback(() => {
    setIsDarkMode((prev) => !prev);
  }, [setIsDarkMode]);

  return { isDarkMode, setIsDarkMode, toggleTheme };
}

export function useIsClient(): boolean {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
}
