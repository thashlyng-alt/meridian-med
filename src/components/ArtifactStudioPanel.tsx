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
          ? "fixed inset-4 z-50 flex flex-col rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-dim)] shadow-2xl overflow-hidden"
          : "w-full lg:w-[460px] xl:w-[520px] shrink-0 h-full flex flex-col bg-[var(--bg-surface)] lg:rounded-3xl border border-[var(--border-dim)] shadow-xl overflow-hidden"
      }
    >
      {/* Header */}
      <div className="px-4 py-3 border-b border-[var(--border-dim)] bg-[var(--bg-elevated)] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex items-center gap-1 text-[11px] font-mono text-[var(--color-accent)] font-semibold shrink-0">
            <Sparkles className="w-3 h-3" />
            {activeArtifact.artifactType || "Artifact"} ·
          </span>
          <h3 className="font-display text-xs sm:text-sm font-semibold text-[var(--text-primary)] truncate">
            {activeArtifact.title}
          </h3>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <div className="flex items-center p-0.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-dim)] mr-1">
            <button
              type="button"
              onClick={() => setViewMode("preview")}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium transition cursor-pointer ${
                viewMode === "preview"
                  ? "bg-[var(--color-accent-soft)] text-[var(--color-accent)] shadow-2xs"
                  : "text-[var(--text-muted)]"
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
                  ? "bg-[var(--color-accent-soft)] text-[var(--color-accent)] shadow-2xs"
                  : "text-[var(--text-muted)]"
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
            className="p-1.5 rounded-lg hover:bg-[var(--bg-surface)] text-[var(--text-muted)] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleCopy}
            title="Copy Code"
            className="p-1.5 rounded-lg hover:bg-[var(--bg-surface)] text-[var(--text-muted)] cursor-pointer"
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
            className="p-1.5 rounded-lg hover:bg-[var(--bg-surface)] text-[var(--text-muted)] cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setExpanded((e) => !e)}
            title={expanded ? "Restore Split Pane" : "Fullscreen Canvas"}
            className="p-1.5 rounded-lg hover:bg-[var(--bg-surface)] text-[var(--text-muted)] cursor-pointer"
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
            className="p-1.5 rounded-lg hover:bg-[var(--bg-surface)] text-[var(--text-muted)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Artifact Version / History Switcher */}
      {artifacts.length > 1 && (
        <div className="px-3 py-1.5 border-b border-[var(--border-dim)] bg-[var(--bg-elevated)] flex items-center gap-1.5 overflow-x-auto">
          {artifacts.map((art, idx) => (
            <button
              key={art.id}
              type="button"
              onClick={() => onSelectArtifact(art.id)}
              className={`shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-medium transition cursor-pointer ${
                art.id === activeArtifact.id
                  ? "bg-[var(--color-accent-soft)] text-[var(--color-accent)] font-semibold"
                  : "bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              }`}
            >
              v{artifacts.length - idx}: {art.title.slice(0, 22)}
            </button>
          ))}
        </div>
      )}

      {activeArtifact.summary && (
        <div className="px-4 py-2 border-b border-[var(--border-dim)] text-[11.5px] text-[var(--text-muted)] bg-[var(--bg-elevated)]">
          {activeArtifact.summary}
        </div>
      )}

      {/* Body */}
      <div className="flex-1 min-h-0 overflow-hidden bg-[var(--bg-canvas)]">
        {viewMode === "preview" ? (
          <iframe
            key={`${activeArtifact.id}-${reloadNonce}-${darkMode ? "dark" : "light"}`}
            title={activeArtifact.title}
            sandbox="allow-scripts"
            srcDoc={srcDoc}
            className="w-full h-full border-0"
          />
        ) : (
          <pre className="w-full h-full overflow-auto p-4 text-[11.5px] font-mono text-[var(--text-primary)] leading-relaxed whitespace-pre-wrap">
            {activeArtifact.code}
          </pre>
        )}
      </div>
    </aside>
  );
};
