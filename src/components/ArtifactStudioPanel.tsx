// src/components/ArtifactStudioPanel.tsx
import React from 'react';
import { X, Copy, Download, Bookmark, Sparkles, Check } from 'lucide-react';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  type: 'summary' | 'flashcards' | 'clinical-case' | 'table';
  content: string;
}

export const ArtifactStudioPanel: React.FC<Props> = ({ isOpen, onClose, title, type, content }) => {
  const [copied, setCopied] = React.useState(false);

  if (!isOpen) return null;

  const handleCopy = () => {
    navigator.clipboard.writeText(content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <aside className="w-full md:w-[440px] lg:w-[500px] h-full flex flex-col bg-[var(--bg-surface)] border-l border-[var(--border-dim)] shadow-2xl transition-all duration-300 z-40">
      {/* Claude-style Artifact Header */}
      <div className="flex items-center justify-between px-5 py-3.5 border-b border-[var(--border-dim)] bg-[var(--bg-elevated)]/40">
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-[var(--color-accent)]/15 text-[var(--color-accent)] font-semibold">
            {type}
          </span>
          <h3 className="text-sm font-semibold text-[var(--text-primary)] truncate max-w-[200px]">
            {title}
          </h3>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={handleCopy}
            className="p-1.5 rounded-lg hover:bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition cursor-pointer"
            title="Copy Content"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
          </button>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Artifact Content Canvas */}
      <div className="flex-1 overflow-y-auto p-6 font-sans text-sm text-[var(--text-primary)] leading-relaxed space-y-4">
        <div className="whitespace-pre-wrap">{content}</div>
      </div>
    </aside>
  );
};
