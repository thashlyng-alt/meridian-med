// src/components/ThemeModal.tsx
import React from 'react';
import { useTheme, ThemeName, AccentHue } from '../ThemeContext';
import { Palette, X, Moon, Sun, BookOpen, Sparkles, Check } from 'lucide-react';

const THEMES: { id: ThemeName; name: string; desc: string; icon: any }[] = [
  { id: 'thea-obsidian', name: 'Thea Obsidian', desc: 'Minimal dark graphite inspired by surgical workspaces', icon: Moon },
  { id: 'notebook-slate', name: 'NotebookLM Slate', desc: 'Deep slate blue optimized for extensive study', icon: BookOpen },
  { id: 'claude-warm', name: 'Claude Warm Ivory', desc: 'Editorial warm paper feel, soft on reading eyes', icon: Sun },
  { id: 'gemini-astral', name: 'Gemini Astral', desc: 'Iridescent frosted glass & cosmic cobalt', icon: Sparkles },
];

const ACCENTS: { id: AccentHue; color: string; name: string }[] = [
  { id: 'cyan', color: '#06b6d4', name: 'Surgical Cyan' },
  { id: 'indigo', color: '#6366f1', name: 'Deep Indigo' },
  { id: 'emerald', color: '#10b981', name: 'Clinical Emerald' },
  { id: 'amber', color: '#d97706', name: 'Warm Terracotta' },
  { id: 'rose', color: '#f43f5e', name: 'Ruby Rose' },
  { id: 'violet', color: '#8b5cf6', name: 'Electric Violet' },
];

export const ThemeModal: React.FC<{ isOpen: boolean; onClose: () => void }> = ({ isOpen, onClose }) => {
  const { theme, accent, setTheme, setAccent } = useTheme();

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-md rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-bright)] p-6 shadow-2xl">
        <div className="flex items-center justify-between pb-4 border-b border-[var(--border-dim)]">
          <div className="flex items-center gap-2">
            <Palette className="w-5 h-5 text-[var(--color-accent)]" />
            <h2 className="text-base font-semibold text-[var(--text-primary)]">Interface Theme</h2>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-[var(--bg-elevated)] text-[var(--text-muted)] cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Theme List */}
        <div className="mt-4 space-y-2">
          {THEMES.map((t) => {
            const Icon = t.icon;
            const active = theme === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setTheme(t.id)}
                className={`w-full flex items-start gap-3 p-3 rounded-2xl text-left border cursor-pointer transition ${
                  active ? 'border-[var(--color-accent)] bg-[var(--color-accent)]/10' : 'border-[var(--border-dim)] hover:bg-[var(--bg-elevated)]'
                }`}
              >
                <div className={`p-2 rounded-xl ${active ? 'bg-[var(--color-accent)] text-white' : 'bg-white/5 text-[var(--text-muted)]'}`}>
                  <Icon className="w-4 h-4" />
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[var(--text-primary)]">{t.name}</span>
                    {active && <Check className="w-3.5 h-3.5 text-[var(--color-accent)]" />}
                  </div>
                  <p className="text-[11px] text-[var(--text-muted)] mt-0.5">{t.desc}</p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Accent Colors */}
        <div className="mt-5 pt-4 border-t border-[var(--border-dim)]">
          <label className="text-xs font-medium text-[var(--text-primary)] block mb-2.5">Accent Color</label>
          <div className="flex items-center justify-between">
            {ACCENTS.map((a) => (
              <button
                key={a.id}
                onClick={() => setAccent(a.id)}
                style={{ backgroundColor: a.color }}
                className={`w-7 h-7 rounded-full transition-transform cursor-pointer relative flex items-center justify-center ${
                  accent === a.id ? 'scale-125 ring-2 ring-white ring-offset-2 ring-offset-[var(--bg-surface)]' : 'hover:scale-110 opacity-70'
                }`}
                title={a.name}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
