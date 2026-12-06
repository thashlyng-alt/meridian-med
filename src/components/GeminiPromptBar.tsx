// src/components/GeminiPromptBar.tsx
import React, { useState } from 'react';
import { ArrowUp, Sparkles, BookOpen, FileText } from 'lucide-react';

interface Props {
  onSend: (message: string) => void;
  activeSources: number;
  onToggleSources?: () => void;
}

const QUICK_PROMPTS = [
  'Generate Clinical Pearls',
  'Differential Diagnosis Table',
  'Summarize Ashraaf Chapter',
  'Create 5 High-Yield MCQs',
];

export const GeminiPromptBar: React.FC<Props> = ({ onSend, activeSources, onToggleSources }) => {
  const [input, setInput] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    onSend(input);
    setInput('');
  };

  return (
    <div className="sticky bottom-5 w-full max-w-3xl mx-auto px-4 z-30">
      {/* Gemini Suggestion Chips */}
      <div className="flex items-center gap-1.5 mb-2 overflow-x-auto no-scrollbar py-1">
        {QUICK_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            onClick={() => onSend(prompt)}
            className="flex-shrink-0 text-xs px-3 py-1 rounded-full bg-[var(--bg-surface)]/90 backdrop-blur-md border border-[var(--border-dim)] hover:border-[var(--color-accent)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-all cursor-pointer shadow-sm"
          >
            {prompt}
          </button>
        ))}
      </div>

      {/* Floating Glass Pill */}
      <form
        onSubmit={handleSubmit}
        className="flex flex-col p-2 rounded-2xl sm:rounded-3xl bg-[var(--bg-surface)]/85 backdrop-blur-2xl border border-[var(--border-bright)] shadow-[0_12px_40px_rgba(0,0,0,0.35)] focus-within:ring-2 focus-within:ring-[var(--color-accent)] transition-all"
      >
        {/* NotebookLM Active Source Pill */}
        <div className="flex items-center justify-between px-3 pt-1 pb-1 text-xs">
          <button
            type="button"
            onClick={onToggleSources}
            className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-dim)] text-[var(--text-primary)] hover:border-[var(--color-accent)] cursor-pointer transition"
          >
            <BookOpen className="w-3.5 h-3.5 text-[var(--color-accent)]" />
            <span className="font-medium text-[11px]">
              {activeSources > 0 ? `${activeSources} Sources Active` : 'Grounded to Vault'}
            </span>
          </button>

          <span className="text-[10px] text-[var(--text-muted)] tracking-wider uppercase font-mono">
            Meridian AI 3.0
          </span>
        </div>

        {/* Input Field & Submit */}
        <div className="flex items-center gap-2 px-2 pt-1">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about surgical steps, criteria, doses, or your lecture notes..."
            className="w-full bg-transparent border-none text-[var(--text-primary)] placeholder-[var(--text-muted)] text-sm focus:outline-none py-1.5"
          />
          <button
            type="submit"
            disabled={!input.trim()}
            className="p-2 rounded-full bg-[var(--color-accent)] text-white disabled:opacity-30 disabled:cursor-not-allowed hover:brightness-110 active:scale-95 transition shadow-lg shadow-[var(--accent-glow)]"
          >
            <ArrowUp className="w-4 h-4 stroke-[2.5]" />
          </button>
        </div>
      </form>
    </div>
  );
};
