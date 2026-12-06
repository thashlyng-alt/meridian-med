import React, { useState } from 'react';
import { ChevronDown, ChevronRight, Sparkles, Brain, CheckCircle2 } from 'lucide-react';

interface ThinkingBlockProps {
  reasoning: string;
  isStreaming?: boolean;
}

export const ThinkingBlock: React.FC<ThinkingBlockProps> = ({ reasoning, isStreaming }) => {
  const [isOpen, setIsOpen] = useState(true);

  if (!reasoning && !isStreaming) return null;

  return (
    <div className="mb-4 rounded-2xl border border-blue-100 dark:border-blue-900/40 bg-gradient-to-b from-blue-50/50 via-white to-transparent dark:from-blue-950/20 dark:via-[#1a1c1e] dark:to-transparent overflow-hidden shadow-sm transition-all duration-300">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center justify-between px-4 py-2.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-blue-50/50 dark:hover:bg-blue-900/20 transition-colors"
      >
        <div className="flex items-center gap-2">
          {isStreaming ? (
            <div className="relative flex items-center justify-center">
              <span className="animate-ping absolute inline-flex h-3 w-3 rounded-full bg-blue-400 opacity-75"></span>
              <Sparkles className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 animate-spin" style={{ animationDuration: '3s' }} />
            </div>
          ) : (
            <Brain className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
          )}

          <span className="font-semibold tracking-wide">
            {isStreaming ? (
              <span className="bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 dark:from-blue-400 dark:to-purple-400 bg-clip-text text-transparent animate-pulse">
                Thinking & Synthesizing SA Guidelines...
              </span>
            ) : (
              <span className="text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                Clinical Reasoning Trace <CheckCircle2 className="w-3 h-3 text-emerald-500 inline" />
              </span>
            )}
          </span>
        </div>

        <div className="flex items-center gap-1 text-slate-400">
          <span className="text-[10px] uppercase font-mono tracking-wider">{isOpen ? 'Hide' : 'Show'}</span>
          {isOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
        </div>
      </button>

      {isOpen && (
        <div className="px-4 pb-3.5 pt-1 text-xs text-slate-600 dark:text-slate-300 font-sans border-t border-blue-50 dark:border-blue-900/20 leading-relaxed space-y-1.5">
          {reasoning ? (
            <div className="whitespace-pre-line pl-2 border-l-2 border-blue-400 dark:border-blue-600/60 font-mono text-[11px] leading-5">
              {reasoning}
            </div>
          ) : (
            <div className="flex items-center gap-2 text-slate-400 italic py-1">
              <div className="w-2 h-2 rounded-full bg-blue-500 animate-ping" />
              Formulating pathophysiological mechanisms and SA STG cross-checks...
            </div>
          )}
        </div>
      )}
    </div>
  );
};
