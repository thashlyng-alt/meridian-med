import React, { useMemo, useState } from "react";
import {
  Check,
  Code2,
  Copy,
  Download,
  Eye,
  Maximize2,
  Minimize2,
  RotateCcw,
  Sparkles,
  X,
} from "lucide-react";

export interface ArtifactItem {
  id: string;
  title: string;
  artifactType: string;
  summary?: string;
  code: string;
  createdAt?: number;
}

interface ArtifactStudioPanelProps {
  isOpen: boolean;
  onClose: () => void;
  artifacts: ArtifactItem[];
  activeId: string | null;
  onSelectArtifact: (id: string) => void;
  darkMode?: boolean;
}

function buildSandboxedDocument(rawCode: string, darkMode: boolean): string {
  const trimmed = (rawCode || "").trim();
  const themeVars = darkMode
    ? `
      :root {
        --bg: #0e121b;
        --surface: #151b28;
        --text: #e2e8f0;
        --muted: #94a3b8;
        --border: rgba(255,255,255,0.12);
        --accent: #38bdf8;
        --accent-soft: rgba(56,189,248,0.14);
        color-scheme: dark;
      }
    `
    : `
      :root {
        --bg: #f8fafd;
        --surface: #ffffff;
        --text: #1f242d;
        --muted: #5f6368;
        --border: #dde3ea;
        --accent: #0b57d0;
        --accent-soft: rgba(11,87,208,0.10);
        color-scheme: light;
      }
    `;

  const baseCss = `
    <style>
      ${themeVars}
      *, *::before, *::after { box-sizing: border-box; }
      html, body {
        margin: 0;
        padding: 14px;
        background: var(--bg);
        color: var(--text);
        font-family: "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        font-size: 13.5px;
        line-height: 1.55;
      }
      button, input, select, textarea {
        font-family: inherit;
        color: var(--text);
      }
      button {
        cursor: pointer;
      }
      svg { max-width: 100%; height: auto; }
      .card {
        background: var(--surface);
        border: 1px solid var(--border);
        border-radius: 14px;
        padding: 14px;
      }
    </style>
  `;

  if (/<html[\s>]/i.test(trimmed)) {
    if (/<\/head>/i.test(trimmed)) {
      return trimmed.replace(/<\/head>/i, `${baseCss}</head>`);
    }
    return `${baseCss}${trimmed}`;
  }

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
${baseCss}
</head>
<body>
${trimmed}
</body>
</html>`;
}

export const ArtifactStudioPanel: React.FC<ArtifactStudioPanelProps> = ({
  isOpen,
  onClose,
  artifacts,
  activeId,
  onSelectArtifact,
  darkMode = false,
}) => {
  const [viewMode, setViewMode] = useState<"preview" | "code">("preview");
  const [copied, setCopied] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [reloadNonce, setReloadNonce] = useState(0);

  const activeArtifact = useMemo(
    () => artifacts.find((a) => a.id === activeId) || artifacts[0] || null,
    [artifacts, activeId]
  );

  const srcDoc = useMemo(() => {
    if (!activeArtifact) return "";
    return buildSandboxedDocument(activeArtifact.code, darkMode);
  }, [activeArtifact, darkMode]);

  if (!isOpen || !activeArtifact) return null;

  const handleCopy = () => {
    navigator.clipboard.writeText(activeArtifact.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDownload = () => {
    const doc = buildSandboxedDocument(activeArtifact.code, false);
    const blob = new Blob([doc], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${activeArtifact.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "") || "meridian-artifact"}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <aside
      className={
        expanded
          ? "fixed inset-4 z-50 flex flex-col rounded-3xl bg-white dark:bg-[#0E121B] border border-[#DDE3EA] dark:border-white/15 shadow-2xl overflow-hidden"
          : "w-full lg:w-[460px] xl:w-[520px] shrink-0 h-full flex flex-col bg-white dark:bg-[#0E121B] lg:rounded-3xl border border-[#E3E9F2] dark:border-white/10 shadow-xl overflow-hidden"
      }
    >
      {/* Header */}
      <div className="px-4 py-3 border-b border-[#E9EEF6] dark:border-white/10 bg-[#F4F7FC] dark:bg-[#11151F] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex items-center gap-1 text-[10px] font-mono uppercase px-2 py-0.5 rounded-md bg-violet-500/15 text-violet-700 dark:text-violet-300 font-semibold shrink-0">
            <Sparkles className="w-3 h-3" />
            {activeArtifact.artifactType || "Artifact"}
          </span>
          <h3 className="font-display text-xs sm:text-sm font-semibold text-[#1F1F1F] dark:text-white truncate">
            {activeArtifact.title}
          </h3>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <div className="flex items-center p-0.5 rounded-lg bg-[#E4EBF5] dark:bg-white/10 mr-1">
            <button
              type="button"
              onClick={() => setViewMode("preview")}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium transition cursor-pointer ${
                viewMode === "preview"
                  ? "bg-white dark:bg-[#1E293B] text-[#0B57D0] dark:text-cyan-300 shadow-2xs"
                  : "text-[#5F6368] dark:text-slate-300"
              }`}
            >
              <Eye className="w-3 h-3" />
              Preview
            </button>
            <button
              type="button"
              onClick={() => setViewMode("code")}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium transition cursor-pointer ${
                viewMode === "code"
                  ? "bg-white dark:bg-[#1E293B] text-[#0B57D0] dark:text-cyan-300 shadow-2xs"
                  : "text-[#5F6368] dark:text-slate-300"
              }`}
            >
              <Code2 className="w-3 h-3" />
              Code
            </button>
          </div>

          <button
            type="button"
            onClick={() => setReloadNonce((n) => n + 1)}
            title="Reset Interactive State"
            className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-[#5F6368] dark:text-slate-300 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleCopy}
            title="Copy Code"
            className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-[#5F6368] dark:text-slate-300 cursor-pointer"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-emerald-500" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
          </button>
          <button
            type="button"
            onClick={handleDownload}
            title="Download Interactive HTML"
            className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-[#5F6368] dark:text-slate-300 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setExpanded((e) => !e)}
            title={expanded ? "Restore Split Pane" : "Fullscreen Canvas"}
            className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-[#5F6368] dark:text-slate-300 cursor-pointer"
          >
            {expanded ? (
              <Minimize2 className="w-3.5 h-3.5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
          </button>
          <button
            type="button"
            onClick={onClose}
            title="Close Artifact Canvas"
            className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-[#5F6368] dark:text-slate-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Artifact Version / History Switcher */}
      {artifacts.length > 1 && (
        <div className="px-3 py-1.5 border-b border-[#E9EEF6] dark:border-white/10 bg-[#FAFBFD] dark:bg-[#11151F]/60 flex items-center gap-1.5 overflow-x-auto">
          {artifacts.map((art, idx) => (
            <button
              key={art.id}
              type="button"
              onClick={() => onSelectArtifact(art.id)}
              className={`shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-medium transition cursor-pointer ${
                art.id === activeArtifact.id
                  ? "bg-[#D3E3FD] dark:bg-cyan-500/20 text-[#041E49] dark:text-cyan-300"
                  : "bg-[#F0F4F9] dark:bg-white/5 text-[#5F6368] dark:text-slate-400 hover:text-[#1F1F1F] dark:hover:text-white"
              }`}
            >
              v{artifacts.length - idx}: {art.title.slice(0, 22)}
            </button>
          ))}
        </div>
      )}

      {activeArtifact.summary && (
        <div className="px-4 py-2 border-b border-[#E9EEF6] dark:border-white/10 text-[11.5px] text-[#5F6368] dark:text-slate-400 bg-[#FAFBFD] dark:bg-[#0E121B]">
          {activeArtifact.summary}
        </div>
      )}

      {/* Body */}
      <div className="flex-1 min-h-0 overflow-hidden bg-[#F8FAFD] dark:bg-[#0E121B]">
        {viewMode === "preview" ? (
          <iframe
            key={`${activeArtifact.id}-${reloadNonce}-${darkMode ? "dark" : "light"}`}
            title={activeArtifact.title}
            sandbox="allow-scripts"
            srcDoc={srcDoc}
            className="w-full h-full border-0"
          />
        ) : (
          <pre className="w-full h-full overflow-auto p-4 text-[11.5px] font-mono text-[#1F242D] dark:text-slate-200 leading-relaxed whitespace-pre-wrap">
            {activeArtifact.code}
          </pre>
        )}
      </div>
    </aside>
  );
};
