// src/context/ThemeContext.tsx
import React, { createContext, useContext, useEffect, useState } from 'react';

export type ThemeName = 'thea-obsidian' | 'notebook-slate' | 'claude-warm' | 'gemini-astral';
export type AccentHue = 'cyan' | 'indigo' | 'amber' | 'emerald' | 'rose' | 'violet';

interface ThemeContextType {
  theme: ThemeName;
  accent: AccentHue;
  setTheme: (t: ThemeName) => void;
  setAccent: (a: AccentHue) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setTheme] = useState<ThemeName>(
    () => (localStorage.getItem('mm_theme') as ThemeName) || 'thea-obsidian'
  );
  const [accent, setAccent] = useState<AccentHue>(
    () => (localStorage.getItem('mm_accent') as AccentHue) || 'cyan'
  );

  useEffect(() => {
    localStorage.setItem('mm_theme', theme);
    localStorage.setItem('mm_accent', accent);

    const root = document.documentElement;
    root.setAttribute('data-theme', theme);
    root.setAttribute('data-accent', accent);
  }, [theme, accent]);

  return (
    <ThemeContext.Provider value={{ theme, accent, setTheme, setAccent }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
  return ctx;
};
