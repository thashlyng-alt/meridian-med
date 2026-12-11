import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

export type ThemeName =
  | 'matcha-cute'
  | 'rose-oat'
  | 'lavender-mist'
  | 'claude-warm'
  | 'thea-obsidian'
  | 'notebook-slate';

export type AccentHue = 'studio' | 'sage' | 'rose' | 'lavender' | 'indigo' | 'cyan' | 'amber';

export const LIGHT_THEMES: ReadonlySet<ThemeName> = new Set([
  'matcha-cute',
  'rose-oat',
  'lavender-mist',
  'claude-warm',
]);

interface ThemeContextType {
  theme: ThemeName;
  accent: AccentHue;
  isDark: boolean;
  setTheme: (t: ThemeName) => void;
  setAccent: (a: AccentHue) => void;
  toggleDarkLight: () => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

const DEFAULT_LIGHT_THEME: ThemeName = 'matcha-cute';
const DEFAULT_DARK_THEME: ThemeName = 'thea-obsidian';

function normalizeStoredTheme(val: string | null): ThemeName {
  if (
    val === 'matcha-cute' ||
    val === 'rose-oat' ||
    val === 'lavender-mist' ||
    val === 'claude-warm' ||
    val === 'thea-obsidian' ||
    val === 'notebook-slate'
  ) {
    return val;
  }
  if (val === 'gemini-astral') return 'notebook-slate';
  return 'matcha-cute';
}

function normalizeStoredAccent(val: string | null): AccentHue {
  if (
    val === 'studio' ||
    val === 'sage' ||
    val === 'rose' ||
    val === 'lavender' ||
    val === 'indigo' ||
    val === 'cyan' ||
    val === 'amber'
  ) {
    return val;
  }
  if (val === 'emerald') return 'sage';
  if (val === 'violet') return 'lavender';
  return 'sage';
}

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setThemeState] = useState<ThemeName>(() =>
    normalizeStoredTheme(localStorage.getItem('mm_theme'))
  );
  const [accent, setAccentState] = useState<AccentHue>(() =>
    normalizeStoredAccent(localStorage.getItem('mm_accent'))
  );
  const [lastLightTheme, setLastLightTheme] = useState<ThemeName>(() =>
    normalizeStoredTheme(localStorage.getItem('mm_last_light_theme') || DEFAULT_LIGHT_THEME)
  );
  const [lastDarkTheme, setLastDarkTheme] = useState<ThemeName>(() => {
    const saved = localStorage.getItem('mm_last_dark_theme');
    return saved === 'notebook-slate' ? 'notebook-slate' : DEFAULT_DARK_THEME;
  });

  const isDark = !LIGHT_THEMES.has(theme);

  const setTheme = useCallback((next: ThemeName) => {
    setThemeState(next);
    if (LIGHT_THEMES.has(next)) {
      setLastLightTheme(next);
      localStorage.setItem('mm_last_light_theme', next);
    } else {
      setLastDarkTheme(next);
      localStorage.setItem('mm_last_dark_theme', next);
    }
  }, []);

  const setAccent = useCallback((next: AccentHue) => {
    setAccentState(next);
  }, []);

  const toggleDarkLight = useCallback(() => {
    setThemeState((prev) => {
      const currentlyLight = LIGHT_THEMES.has(prev);
      const next = currentlyLight ? lastDarkTheme : lastLightTheme;
      return next;
    });
  }, [lastDarkTheme, lastLightTheme]);

  useEffect(() => {
    localStorage.setItem('mm_theme', theme);
    localStorage.setItem('mm_accent', accent);

    const root = document.documentElement;
    root.setAttribute('data-theme', theme);
    root.setAttribute('data-accent', accent);

    if (LIGHT_THEMES.has(theme)) {
      root.classList.remove('dark');
    } else {
      root.classList.add('dark');
    }
  }, [theme, accent]);

  return (
    <ThemeContext.Provider value={{ theme, accent, isDark, setTheme, setAccent, toggleDarkLight }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
  return ctx;
};
