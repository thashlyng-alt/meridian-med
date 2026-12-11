import React, { useEffect } from 'react';
import { useTheme, ThemeName, AccentHue } from '../ThemeContext';
import { Palette, X, Moon, Sun, Leaf, Heart, Cloud, BookOpen, Check } from 'lucide-react';

const THEMES: {
  id: ThemeName;
  name: string;
  desc: string;
  mode: 'Light · Cozy' | 'Dark · Night';
  previewBg: string;
  previewCard: string;
  previewDot: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    id: 'matcha-cute',
    name: 'Matcha Blossom',
    desc: 'Creamy oat canvas & soft sage tones built to calm exam nerves',
    mode: 'Light · Cozy',
    previewBg: '#F6FAF6',
    previewCard: '#FFFFFF',
    previewDot: '#2E9E73',
    icon: Leaf,
  },
  {
    id: 'rose-oat',
    name: 'Rosewater & Oat',
    desc: 'Warm blush-petal warmth with gentle espresso contrast',
    mode: 'Light · Cozy',
    previewBg: '#FDF7F6',
    previewCard: '#FFFFFF',
    previewDot: '#E15B78',
    icon: Heart,
  },
  {
    id: 'lavender-mist',
    name: 'Lavender Cloud',
    desc: 'Soft dreamy periwinkle mist for long reading sessions',
    mode: 'Light · Cozy',
    previewBg: '#F6F5FC',
    previewCard: '#FFFFFF',
    previewDot: '#8B6CE8',
    icon: Cloud,
  },
  {
    id: 'claude-warm',
    name: 'Warm Paper Ivory',
    desc: 'Quiet editorial cream paper, super gentle on tired eyes',
    mode: 'Light · Cozy',
    previewBg: '#FAF8F5',
    previewCard: '#FFFFFF',
    previewDot: '#D9822B',
    icon: Sun,
  },
  {
    id: 'thea-obsidian',
    name: 'Studio Obsidian',
    desc: 'Neutral low-glare charcoal engineered for focused study',
    mode: 'Dark · Night',
    previewBg: '#131416',
    previewCard: '#1B1D22',
    previewDot: '#5C95F5',
    icon: Moon,
  },
  {
    id: 'notebook-slate',
    name: 'Midnight Study Slate',
    desc: 'Deep calm indigo-slate for focused evening study',
    mode: 'Dark · Night',
    previewBg: '#0F172A',
    previewCard: '#1E293B',
    previewDot: '#5B6EE1',
    icon: BookOpen,
  },
];

const ACCENTS: { id: AccentHue; color: string; name: string }[] = [
  { id: 'studio', color: '#5C95F5', name: 'Studio Blue' },
  { id: 'sage', color: '#2E9E73', name: 'Matcha Sage' },
  { id: 'rose', color: '#E15B78', name: 'Blush Rose' },
  { id: 'lavender', color: '#8B6CE8', name: 'Soft Lavender' },
  { id: 'indigo', color: '#5B6EE1', name: 'Periwinkle' },
  { id: 'cyan', color: '#0EA5B7', name: 'Sky Teal' },
  { id: 'amber', color: '#D9822B', name: 'Warm Honey' },
];

export const ThemeModal: React.FC<{ isOpen: boolean; onClose: () => void }> = ({ isOpen, onClose }) => {
  const { theme, accent, setTheme, setAccent } = useTheme();

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-bright)] p-6 shadow-2xl max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between pb-4 border-b border-[var(--border-dim)]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl flex items-center justify-center bg-[var(--color-accent-soft)] text-[var(--color-accent)]">
              <Palette className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
                Cozy Themes & Colors
              </h2>
              <p className="text-[11px] text-[var(--text-muted)]">
                Pick a palette that feels gentle and calming for your study session
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close theme customizer"
            className="p-1.5 rounded-xl hover:bg-[var(--bg-elevated)] text-[var(--text-muted)] cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Theme Cards */}
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {THEMES.map((t) => {
            const Icon = t.icon;
            const active = theme === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTheme(t.id)}
                className={`w-full flex flex-col gap-2.5 p-3.5 rounded-2xl text-left border cursor-pointer transition-all ${
                  active
                    ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)] shadow-xs'
                    : 'border-[var(--border-dim)] bg-[var(--bg-elevated)]/60 hover:border-[var(--border-bright)]'
                }`}
              >
                <div className="flex items-center justify-between w-full">
                  <div className="flex items-center gap-2">
                    <div
                      className="w-7 h-7 rounded-xl flex items-center justify-center border border-black/5 dark:border-white/10"
                      style={{ backgroundColor: t.previewBg, color: t.previewDot }}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </div>
                    <span className="text-xs font-semibold text-[var(--text-primary)]">
                      {t.name}
                    </span>
                  </div>
                  {active ? (
                    <span className="w-5 h-5 rounded-full bg-[var(--color-accent)] text-white flex items-center justify-center shrink-0">
                      <Check className="w-3 h-3" />
                    </span>
                  ) : (
                    <div
                      className="flex items-center gap-1 p-1 rounded-lg border border-black/10 dark:border-white/10"
                      style={{ backgroundColor: t.previewBg }}
                    >
                      <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: t.previewCard }} />
                      <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: t.previewDot }} />
                    </div>
                  )}
                </div>
                <p className="text-[11px] text-[var(--text-muted)] leading-snug">
                  {t.desc}
                </p>
                <span className="text-[10px] font-medium text-[var(--text-muted)]">
                  {t.mode}
                </span>
              </button>
            );
          })}
        </div>

        {/* Accent Colors */}
        <div className="mt-5 pt-4 border-t border-[var(--border-dim)]">
          <div className="flex items-center justify-between mb-3">
            <label className="text-xs font-semibold text-[var(--text-primary)]">
              Accent Color
            </label>
            <span className="text-[11px] text-[var(--text-muted)]">
              {ACCENTS.find((a) => a.id === accent)?.name}
            </span>
          </div>
          <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
            {ACCENTS.map((a) => {
              const selected = accent === a.id;
              return (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => setAccent(a.id)}
                  className={`flex flex-col items-center gap-1.5 p-2 rounded-2xl border transition-all cursor-pointer ${
                    selected
                      ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)]'
                      : 'border-[var(--border-dim)] hover:bg-[var(--bg-elevated)]'
                  }`}
                  title={a.name}
                >
                  <span
                    className={`w-6 h-6 rounded-full shadow-xs flex items-center justify-center transition-transform ${
                      selected ? 'scale-110' : ''
                    }`}
                    style={{ backgroundColor: a.color }}
                  >
                    {selected && <Check className="w-3 h-3 text-white" />}
                  </span>
                  <span className="text-[10px] font-medium text-[var(--text-primary)] truncate w-full text-center">
                    {a.name.split(' ')[1] || a.name}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
