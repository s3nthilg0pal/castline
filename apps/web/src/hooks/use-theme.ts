import { useEffect, useState } from 'react';

export type ThemeMode = 'light' | 'dark' | 'system';
export type ColorPalette = 'hot-wheels' | 'studio';

const THEME_KEY = 'castline.theme';
const PALETTE_KEY = 'castline.palette';

function applyTheme(mode: ThemeMode) {
  if (typeof document === 'undefined') return;
  const prefersDark =
    typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches;
  const isDark = mode === 'dark' || (mode === 'system' && prefersDark);
  document.documentElement.classList.toggle('dark', isDark);
}

function applyPalette(palette: ColorPalette) {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.palette = palette;
}

export function useTheme() {
  const [theme, setThemeState] = useState<ThemeMode>(() => {
    if (typeof localStorage === 'undefined') return 'system';
    const stored = localStorage.getItem(THEME_KEY);
    if (stored === 'light' || stored === 'dark' || stored === 'system') return stored;
    return 'system';
  });

  const [palette, setPaletteState] = useState<ColorPalette>(() => {
    if (typeof localStorage === 'undefined') return 'hot-wheels';
    const stored = localStorage.getItem(PALETTE_KEY);
    if (stored === 'hot-wheels' || stored === 'studio') return stored;
    return 'hot-wheels';
  });

  useEffect(() => {
    applyTheme(theme);
    if (theme === 'system' && typeof window !== 'undefined') {
      const mql = window.matchMedia('(prefers-color-scheme: dark)');
      const handler = () => applyTheme('system');
      mql.addEventListener('change', handler);
      return () => mql.removeEventListener('change', handler);
    }
    return undefined;
  }, [theme]);

  useEffect(() => {
    applyPalette(palette);
  }, [palette]);

  const setTheme = (mode: ThemeMode) => {
    setThemeState(mode);
    try {
      localStorage.setItem(THEME_KEY, mode);
    } catch {
      // Ignore storage errors
    }
  };

  const setPalette = (next: ColorPalette) => {
    setPaletteState(next);
    try {
      localStorage.setItem(PALETTE_KEY, next);
    } catch {
      // Ignore storage errors
    }
  };

  return { theme, setTheme, palette, setPalette };
}
