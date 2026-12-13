import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Layers,
  Loader2,
  Send,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import type { GraysApi } from "../hooks/useGraysIndex";
import type { FlashcardDraftInput } from "../types";
import { OcclusionCanvasOverlay } from "./OcclusionCanvasOverlay";
import { renderGraysPage } from "../utils/graysBook";
import { formatBytes } from "../utils/fileVault";
import { queryVariants } from "../utils/graysSearch";

interface GroundedCitation {
  page: number;
  quote: string;
  note: string;
}

interface GroundedGraysResponse {
  title: string;
  answer: string;
  relationsSummary?: string;
  dangerZones?: string[];
  citations?: GroundedCitation[];
  missingInfo?: string;
}

/* ------------------------------------------------------------------ */
/* 1. Upload / status card                                            */
/* ------------------------------------------------------------------ */

export const GraysUploadCard: React.FC<{ grays: GraysApi }> = ({ grays }) => {
  const { status, meta, progress, error, ingest, remove } = grays;
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);

  const pick = (files: FileList | File[] | null | undefined) => {
    const f = files && files.length > 0 ? files[0] : null;
    if (f) void ingest(f);
  };

  const pct =
    progress && progress.total > 0 ? Math.min(100, Math.round((progress.done / progress.total) * 100)) : 0;

  return (
    <div className="rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] p-3 space-y-2">
      <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-primary)]">
        <BookOpen className="w-3.5 h-3.5 text-[var(--color-accent)]" />
        <span>Your Anatomy Textbook (stays on this device)</span>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="hidden"
        onChange={(e) => {
          pick(e.target.files);
          e.target.value = "";
        }}
      />

      {status === "loading" && (
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            {progress
              ? `Reading page ${progress.done} of ${progress.total}… keep this tab open`
              : "Preparing textbook search…"}
          </div>
          {progress && (
            <div className="h-1.5 rounded-full bg-[var(--bg-canvas)] overflow-hidden">
              <div className="h-full bg-[var(--color-accent)] transition-all" style={{ width: `${pct}%` }} />
            </div>
          )}
        </div>
      )}

      {status === "ready" && meta && (
        <div className="space-y-1.5">
          <p className="text-xs text-[var(--text-primary)] truncate">{meta.fileName}</p>
          <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
            {meta.numPages} pages · {meta.pagesWithText} searchable · {formatBytes(meta.sizeBytes)}
          </p>
          {meta.mostlyScanned && (
            <p className="text-[11px] text-amber-700 dark:text-amber-300">
              Most pages have no selectable text (image scan), so search will miss a lot. A text-based PDF works
              much better.
            </p>
          )}
          <div className="flex items-center gap-1.5 pt-0.5">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--color-accent-soft)] text-[11px] font-medium text-[var(--color-accent)]"
            >
              <Upload className="w-3 h-3" /> Replace
            </button>
            {confirmRemove ? (
              <button
                type="button"
                onClick={() => {
                  setConfirmRemove(false);
                  void remove();
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-medium"
              >
                <Trash2 className="w-3 h-3" /> Tap again to delete from this device
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmRemove(true)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--border-dim)] text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                <Trash2 className="w-3 h-3" /> Remove
              </button>
            )}
          </div>
        </div>
      )}

      {(status === "empty" || status === "error") && (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            pick(e.dataTransfer.files);
          }}
          className={`w-full rounded-xl border-2 border-dashed px-3 py-4 text-center text-[11px] transition-colors ${
            dragOver
              ? "border-[var(--color-accent)] bg-[var(--color-accent-soft)]"
              : "border-[var(--border-dim)] text-[var(--text-muted)]"
          }`}
        >
          <Upload className="w-4 h-4 mx-auto mb-1 text-[var(--color-accent)]" />
          Drop your Anatomy Textbook PDF here, or tap to choose it.
          <span className="block mt-0.5 text-[10px] opacity-80">
            Read once in your browser (a large book takes a minute or two). Never uploaded anywhere.
          </span>
        </button>
      )}

      {error && (
        <div className="p-2 rounded-lg bg-rose-50 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-800/40 text-[11px] text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* 2. "Where is this in your textbook?" + Grounded AI Q&A               */
/* ------------------------------------------------------------------ */

export const GraysPagesPanel: React.FC<{
  grays: GraysApi;
  structureName: string;
  pinLabel?: string;
  onOpenPage: (page: number) => void;
}> = ({ grays, structureName, pinLabel, onOpenPage }) => {
  const { status, search, getExcerpts } = grays;
  const queries = useMemo(() => queryVariants(structureName, pinLabel), [structureName, pinLabel]);
  const hits = useMemo(() => (status === "ready" ? search(queries, 5) : []), [status, search, queries]);

  const [question, setQuestion] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [grounded, setGrounded] = useState<GroundedGraysResponse | null>(null);

  useEffect(() => {
    setGrounded(null);
    setAiError(null);
    setQuestion("");
  }, [structureName, pinLabel]);

  const askGrounded = async (
    mode: "qa" | "danger_zones" | "relations",
    customQuestion?: string
  ) => {
    const bundle = getExcerpts(queries);
    if (!bundle.excerpts.length) {
      setAiError(`No matching textbook pages found for "${structureName}".`);
      return;
    }

    const qText =
      (customQuestion ?? question).trim() ||
      (mode === "danger_zones"
        ? `What are the surgical danger zones, neurovascular risks, and clinical correlates for ${structureName}?`
        : mode === "relations"
        ? `Describe the anatomical borders, course, and relations of ${structureName}.`
        : `Summarize the key surgical anatomy of ${structureName} from these pages.`);

    setAiLoading(true);
    setAiError(null);
    try {
      const resp = await fetch("/api/ai/grays-grounded", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: qText,
          structureName,
          excerpts: bundle.excerpts,
          mode,
        }),
      });
      const data = (await resp.json()) as GroundedGraysResponse & { error?: string };
      if (!resp.ok) throw new Error(data.error || "Unable to get grounded answer.");
      setGrounded(data);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : "Grounded AI request failed.");
    } finally {
      setAiLoading(false);
    }
  };

  if (status === "empty") {
    return (
      <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
        Add your Anatomy PDF to see exact pages &amp; ask strictly page-cited questions.
      </p>
    );
  }
  if (status === "loading") {
    return (
      <p className="text-[11px] text-[var(--text-muted)] flex items-center gap-1.5">
        <Loader2 className="w-3 h-3 animate-spin" /> Preparing textbook search…
      </p>
    );
  }
  if (status === "error") return null;

  return (
    <div className="space-y-2">
      <span className="text-[11px] font-semibold text-[var(--text-primary)]">
        In your Anatomy Textbook
      </span>

      {hits.length === 0 ? (
        <p className="text-[11px] text-[var(--text-muted)]">
          No pages matched “{structureName}” in your copy.
        </p>
      ) : (
        <>
          <ul className="space-y-1 max-h-36 overflow-y-auto pr-0.5">
            {hits.map((h) => (
              <li key={h.page}>
                <button
                  type="button"
                  onClick={() => onOpenPage(h.page)}
                  className="w-full text-left rounded-lg border border-[var(--border-dim)] hover:border-[var(--color-accent)] px-2 py-1.5 transition-colors"
                >
                  <span className="text-[11px] font-semibold text-[var(--color-accent)] tabular-nums">
                    PDF p. {h.page}
                    {h.phraseMatches > 0 ? "" : " (related)"}
                  </span>
                  <span className="block text-[11px] text-[var(--text-muted)] line-clamp-2">
                    {h.snippet}
                  </span>
                </button>
              </li>
            ))}
          </ul>

          {/* Strictly Grounded Textbook Q&A */}
          <div className="rounded-xl border border-[var(--border-dim)] bg-[var(--color-accent-soft)] p-2.5 space-y-2">
            <div className="flex items-center justify-between gap-1">
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[var(--color-accent)]">
                <Sparkles className="w-3 h-3" />
                Ask Textbook (Cited Pages Only)
              </span>
              {grounded && (
                <button
                  type="button"
                  onClick={() => setGrounded(null)}
                  className="text-[10px] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  Clear
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-1">
              <button
                type="button"
                disabled={aiLoading}
                onClick={() => void askGrounded("qa")}
                className="px-2 py-1 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-dim)] text-[10px] font-medium text-[var(--text-primary)] hover:border-[var(--color-accent)] disabled:opacity-50"
              >
                Summarize
              </button>
              <button
                type="button"
                disabled={aiLoading}
                onClick={() => void askGrounded("relations")}
                className="px-2 py-1 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-dim)] text-[10px] font-medium text-[var(--text-primary)] hover:border-[var(--color-accent)] disabled:opacity-50"
              >
                Relations
              </button>
              <button
                type="button"
                disabled={aiLoading}
                onClick={() => void askGrounded("danger_zones")}
                className="px-2 py-1 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-dim)] text-[10px] font-medium text-[var(--text-primary)] hover:border-[var(--color-accent)] disabled:opacity-50"
              >
                Danger Zones
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!question.trim() || aiLoading) return;
                void askGrounded("qa", question);
              }}
              className="flex items-center gap-1"
            >
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Ask from these textbook pages..."
                className="flex-1 min-w-0 px-2.5 py-1 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-surface)] text-[11px] text-[var(--text-primary)] outline-none focus:border-[var(--color-accent)]"
              />
              <button
                type="submit"
                disabled={aiLoading || !question.trim()}
                aria-label="Ask grounded textbook AI"
                className="p-1.5 rounded-lg bg-[var(--color-accent)] text-white disabled:opacity-40"
              >
                {aiLoading ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <Send className="w-3 h-3" />
                )}
              </button>
            </form>

            {aiError && (
              <p className="text-[11px] text-rose-600 dark:text-rose-300">{aiError}</p>
            )}

            {grounded && (
              <div className="space-y-2 pt-1 border-t border-[var(--border-dim)] max-h-52 overflow-y-auto pr-0.5">
                <p className="text-[11px] text-[var(--text-primary)] leading-relaxed whitespace-pre-line">
                  {grounded.answer}
                </p>

                {grounded.relationsSummary &&
                  !/not (specified|covered)/i.test(grounded.relationsSummary) && (
                    <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                      <strong className="text-[var(--text-primary)]">
                        Relations:{" "}
                      </strong>
                      {grounded.relationsSummary}
                    </p>
                  )}

                {Array.isArray(grounded.dangerZones) &&
                  grounded.dangerZones.length > 0 && (
                    <div className="rounded-lg bg-amber-50/90 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/40 p-2 space-y-1">
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-800 dark:text-amber-300">
                        <AlertTriangle className="w-3 h-3" />
                        Danger Zones (from excerpts)
                      </span>
                      {grounded.dangerZones.map((dz, i) => (
                        <p
                          key={i}
                          className="text-[11px] text-amber-900 dark:text-amber-200/90"
                        >
                          · {dz}
                        </p>
                      ))}
                    </div>
                  )}

                {Array.isArray(grounded.citations) &&
                  grounded.citations.length > 0 && (
                    <div className="space-y-1">
                      <span className="text-[10px] font-semibold text-[var(--text-muted)]">
                        Citations (tap to view page)
                      </span>
                      <div className="space-y-1">
                        {grounded.citations.map((c, idx) => (
                          <button
                            key={`${c.page}-${idx}`}
                            type="button"
                            onClick={() => onOpenPage(c.page)}
                            className="w-full text-left rounded-lg bg-[var(--bg-surface)] border border-[var(--border-dim)] hover:border-[var(--color-accent)] px-2 py-1 transition-colors"
                          >
                            <span className="inline-block text-[10px] font-semibold text-[var(--color-accent)] tabular-nums">
                              PDF p. {c.page}
                            </span>
                            {c.quote && (
                              <span className="block text-[10px] italic text-[var(--text-muted)] line-clamp-2">
                                “{c.quote}”
                              </span>
                            )}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                {grounded.missingInfo &&
                  !/^none$/i.test(grounded.missingInfo.trim()) && (
                    <p className="text-[10px] text-[var(--text-muted)]">
                      Note: {grounded.missingInfo}
                    </p>
                  )}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* 3. Page viewer: the book's own plate/figure, rendered from your PDF */
/* ------------------------------------------------------------------ */

export const GraysPageViewer: React.FC<{
  grays: GraysApi;
  page: number;
  onClose: () => void;
  onSaveCardsToRecall?: (
    title: string,
    specialty: string,
    cards: FlashcardDraftInput[],
    skipNavigate?: boolean
  ) => void;
}> = ({ grays, page, onClose, onSaveCardsToRecall }) => {
  const total = grays.meta?.numPages ?? page;
  const [current, setCurrent] = useState(page);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [occlusionOn, setOcclusionOn] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => setCurrent(page), [page]);

  const go = (n: number) => setCurrent(Math.min(total, Math.max(1, n)));

  useEffect(() => {
    let cancelled = false;
    const canvas = canvasRef.current;
    if (!canvas) return;
    setLoading(true);
    setErr("");
    const width = Math.max(280, Math.min(wrapRef.current?.clientWidth ?? 800, 900) - 8);
    renderGraysPage(current, canvas, width)
      .then(() => {
        if (!cancelled) setLoading(false);
      })
      .catch((e) => {
        if (cancelled) return;
        setErr(e instanceof Error ? e.message : "Could not draw this page.");
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [current]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight") setCurrent((c) => Math.min(total, c + 1));
      else if (e.key === "ArrowLeft") setCurrent((c) => Math.max(1, c - 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, total]);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black/70 backdrop-blur-sm" onClick={onClose}>
      <div
        className="mx-auto my-3 flex w-[96vw] max-w-[960px] flex-1 flex-col overflow-hidden rounded-2xl bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-dim)] shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-[var(--border-dim)]">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => go(current - 1)}
              disabled={current <= 1}
              title="Previous page"
              className="p-1.5 rounded-lg bg-[var(--bg-elevated)] disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <label className="text-[11px] text-[var(--text-muted)] flex items-center gap-1 tabular-nums">
              PDF p.
              <input
                type="number"
                min={1}
                max={total}
                value={current}
                onChange={(e) => go(Number(e.target.value) || 1)}
                className="w-16 px-1.5 py-0.5 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-xs text-[var(--text-primary)] tabular-nums"
              />
              of {total}
            </label>
            <button
              type="button"
              onClick={() => go(current + 1)}
              disabled={current >= total}
              title="Next page"
              className="p-1.5 rounded-lg bg-[var(--bg-elevated)] disabled:opacity-40 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setOcclusionOn((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer ${
                occlusionOn
                  ? "bg-amber-500/20 border-amber-500 text-amber-700 dark:text-amber-300"
                  : "bg-[var(--bg-elevated)] border-[var(--border-dim)] text-[var(--text-primary)] hover:border-[var(--color-accent)]"
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              {occlusionOn ? "Occlusion Tape On" : "Occlusion Tape"}
            </button>
            <button
              type="button"
              onClick={onClose}
              title="Close"
              className="p-1.5 rounded-lg hover:bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div ref={wrapRef} className="relative flex-1 overflow-auto p-3 bg-[var(--bg-canvas)] flex flex-col items-center">
          {loading && !err && (
            <div className="absolute inset-x-0 top-6 z-10 flex justify-center text-[11px] text-[var(--text-muted)]">
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-dim)] px-3 py-1 shadow">
                <Loader2 className="w-3.5 h-3.5 animate-spin" /> Drawing page…
              </span>
            </div>
          )}
          {err && <p className="p-3 text-xs text-rose-600 dark:text-rose-300">{err}</p>}
          <OcclusionCanvasOverlay
            enabled={occlusionOn && !loading && !err}
            sourceTitle={`Gray's Anatomy · PDF p.${current}`}
            specialty="Anatomy & Dissection"
            resetKey={current}
            captureImageDataUrl={() => {
              const canvas = canvasRef.current;
              if (!canvas || canvas.width === 0) return null;
              return canvas.toDataURL("image/jpeg", 0.85);
            }}
            onSaveCardsToRecall={onSaveCardsToRecall}
          >
            <canvas key={current} ref={canvasRef} className="mx-auto block bg-white shadow" />
          </OcclusionCanvasOverlay>
        </div>
      </div>
    </div>
  );
};
