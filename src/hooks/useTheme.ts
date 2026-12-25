import { useCallback, useEffect, useSyncExternalStore } from 'react';

export type ThemePreference = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

const STORAGE_KEY = 'timelarp:theme';
const LIGHT_THEME_COLOR = '#FFFBF5';
const DARK_THEME_COLOR = '#0B0A0A';

const listeners = new Set<() => void>();

function readPreference(): ThemePreference {
  if (typeof window === 'undefined') return 'light';
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === 'light' || raw === 'dark' || raw === 'system') return raw;
  } catch {
    /* ignore storage restrictions */
  }
  return 'light';
}

function systemPrefersDark(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function resolveTheme(pref: ThemePreference): ResolvedTheme {
  if (pref === 'system') return systemPrefersDark() ? 'dark' : 'light';
  return pref;
}

export function applyTheme(pref: ThemePreference) {
  if (typeof document === 'undefined') return;
  const resolved = resolveTheme(pref);
  document.documentElement.dataset.theme = resolved;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', resolved === 'dark' ? DARK_THEME_COLOR : LIGHT_THEME_COLOR);
  }
}

let currentPreference: ThemePreference = readPreference();

function emit() {
  applyTheme(currentPreference);
  listeners.forEach((listener) => listener());
}

export function setThemePreference(next: ThemePreference) {
  currentPreference = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, next);
  } catch {
    /* ignore storage restrictions */
  }
  emit();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): ThemePreference {
  return currentPreference;
}

function getServerSnapshot(): ThemePreference {
  return 'light';
}

let globalBound = false;
function ensureGlobalListeners() {
  if (globalBound || typeof window === 'undefined') return;
  globalBound = true;
  applyTheme(currentPreference);
  const media = window.matchMedia?.('(prefers-color-scheme: dark)');
  media?.addEventListener('change', () => {
    if (currentPreference === 'system') emit();
  });
  window.addEventListener('storage', (event) => {
    if (event.key === STORAGE_KEY) {
      currentPreference = readPreference();
      emit();
    }
  });
}

export function useTheme() {
  useEffect(() => {
    ensureGlobalListeners();
  }, []);

  const preference = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const resolved = resolveTheme(preference);

  const toggle = useCallback(() => {
    const next: ThemePreference = resolveTheme(currentPreference) === 'dark' ? 'light' : 'dark';
    setThemePreference(next);
  }, []);

  return {
    preference,
    resolved,
    isDark: resolved === 'dark',
    setTheme: setThemePreference,
    toggle,
  };
}
