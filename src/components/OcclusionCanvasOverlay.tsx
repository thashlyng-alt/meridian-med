import React, { useEffect, useRef, useState } from "react";
import {
  Eye,
  EyeOff,
  Layers,
  Pencil,
  RotateCcw,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import type { FlashcardDraftInput, OcclusionRect } from "../types";

interface OcclusionCanvasOverlayProps {
  enabled: boolean;
  sourceTitle: string;
  specialty?: string;
  /** Returns a JPEG data URL of the clean underlying image/diagram (without tape drawn onto the bitmap). */
  captureImageDataUrl: () => string | null | Promise<string | null>;
  onSaveCardsToRecall?: (
    title: string,
    specialty: string,
    cards: FlashcardDraftInput[],
    skipNavigate?: boolean
  ) => void;
  /** Optional key to auto-reset strips when switching PDF page */
  resetKey?: string | number;
  children: React.ReactNode;
}

async function downscaleDataUrlForRecall(
  dataUrl: string,
  maxWidth = 980,
  quality = 0.78
): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const ratio = Math.min(1, maxWidth / Math.max(1, img.width));
      const w = Math.max(1, Math.round(img.width * ratio));
      const h = Math.max(1, Math.round(img.height * ratio));
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(dataUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, w, h);
      const compressed = canvas.toDataURL("image/jpeg", quality);
      canvas.width = 0;
      canvas.height = 0;
      resolve(compressed);
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

export const OcclusionCanvasOverlay: React.FC<OcclusionCanvasOverlayProps> = ({
  enabled,
  sourceTitle,
  specialty = "Anatomy & Diagrams",
  captureImageDataUrl,
  onSaveCardsToRecall,
  resetKey,
  children,
}) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const lastResetRef = useRef<string | number | undefined>(resetKey);

  const [rects, setRects] = useState<OcclusionRect[]>([]);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [mode, setMode] = useState<"draw" | "study">("draw");
  const [editingRectId, setEditingRectId] = useState<string | null>(null);
  const [labelDraft, setLabelDraft] = useState("");
  const [savingCards, setSavingCards] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [draftRect, setDraftRect] = useState<{
    startX: number;
    startY: number;
    curX: number;
    curY: number;
  } | null>(null);

  // Clear temporary tape strips cleanly when navigating pages
  useEffect(() => {
    if (lastResetRef.current !== resetKey) {
      lastResetRef.current = resetKey;
      setRects([]);
      setRevealedIds({});
      setEditingRectId(null);
      setStatusMsg(null);
    }
  }, [resetKey]);

  const getNormalizedCoords = (clientX: number, clientY: number) => {
    const el = stageRef.current;
    if (!el) return { x: 0, y: 0 };
    const box = el.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (clientX - box.left) / Math.max(1, box.width)));
    const y = Math.min(1, Math.max(0, (clientY - box.top) / Math.max(1, box.height)));
    return { x, y };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!enabled || mode !== "draw") return;
    if ((e.target as HTMLElement).closest("[data-occlusion-control='true']")) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getNormalizedCoords(e.clientX, e.clientY);
    setDraftRect({ startX: pt.x, startY: pt.y, curX: pt.x, curY: pt.y });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draftRect) return;
    const pt = getNormalizedCoords(e.clientX, e.clientY);
    setDraftRect((prev) => (prev ? { ...prev, curX: pt.x, curY: pt.y } : null));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draftRect) return;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore if not captured
    }
    const x = Math.min(draftRect.startX, draftRect.curX);
    const y = Math.min(draftRect.startY, draftRect.curY);
    const w = Math.abs(draftRect.curX - draftRect.startX);
    const h = Math.abs(draftRect.curY - draftRect.startY);
    setDraftRect(null);

    // Require minimum drag size so accidental taps don't leave microscopic boxes
    if (w < 0.025 || h < 0.015) return;

    const id = `occ-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setRects((prev) => [...prev, { id, x, y, w, h }]);
    setStatusMsg(null);
  };

  const toggleRevealStrip = (id: string) => {
    setRevealedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleHideAll = () => {
    setRevealedIds({});
    setMode("study");
  };

  const handleRevealAll = () => {
    const next: Record<string, boolean> = {};
    rects.forEach((r) => {
      next[r.id] = true;
    });
    setRevealedIds(next);
  };

  const handleRevealOne = () => {
    const nextHidden = rects.find((r) => !revealedIds[r.id]);
    if (!nextHidden) return;
    setRevealedIds((prev) => ({ ...prev, [nextHidden.id]: true }));
  };

  const handleUndo = () => {
    setRects((prev) => prev.slice(0, -1));
  };

  const handleClear = () => {
    setRects([]);
    setRevealedIds({});
    setEditingRectId(null);
    setStatusMsg(null);
  };

  const handleExportCards = async () => {
    if (!onSaveCardsToRecall || rects.length === 0 || savingCards) return;
    setSavingCards(true);
    setStatusMsg(null);
    try {
      const rawUrl = await captureImageDataUrl();
      if (!rawUrl) {
        setStatusMsg("Could not capture the diagram yet — wait for it to finish loading.");
        return;
      }
      const compressedUrl = await downscaleDataUrlForRecall(rawUrl, 980, 0.78);
      const cards: FlashcardDraftInput[] = rects.map((r, idx) => {
        const cleanLabel = (r.label || "").trim();
        return {
          front: cleanLabel
            ? `${sourceTitle} — Identify occluded structure #${idx + 1} (Tap card or press Space to reveal)`
            : `${sourceTitle} — Recall hidden label #${idx + 1} of ${rects.length}`,
          back: cleanLabel
            ? `Revealed Label #${idx + 1}: ${cleanLabel}`
            : `Structure #${idx + 1} revealed directly on the diagram above.`,
          clinicalPearl:
            rects.length > 1
              ? `Image Occlusion strip ${idx + 1} of ${rects.length} from ${sourceTitle}. Tap surrounding strips to cross-check relations.`
              : `Image Occlusion card created from ${sourceTitle}.`,
          highYieldTag: "Image Occlusion",
          occlusionImageDataUrl: compressedUrl,
          occlusionRects: rects,
          occlusionTargetId: r.id,
        };
      });
      onSaveCardsToRecall(`${sourceTitle} (Occlusion)`, specialty, cards, false);
      setStatusMsg(`Saved ${cards.length} Image Occlusion card${cards.length === 1 ? "" : "s"} to Active Recall!`);
    } finally {
      setSavingCards(false);
    }
  };

  const hiddenCount = rects.filter((r) => !revealedIds[r.id]).length;

  return (
    <div className="flex flex-col items-center w-full gap-2.5">
      {enabled && (
        <div
          data-occlusion-control="true"
          className="w-full rounded-xl border border-[var(--border-dim)] bg-[var(--bg-surface)] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs shadow-sm"
        >
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="inline-flex rounded-lg border border-[var(--border-dim)] bg-[var(--bg-elevated)] p-0.5">
              <button
                type="button"
                onClick={() => setMode("draw")}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                  mode === "draw"
                    ? "bg-[var(--color-accent)] text-white"
                    : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                }`}
              >
                Draw Tape
              </button>
              <button
                type="button"
                onClick={() => setMode("study")}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                  mode === "study"
                    ? "bg-[var(--color-accent)] text-white"
                    : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                }`}
              >
                Test / Tap Tape
              </button>
            </div>

            <span className="text-[11px] text-[var(--text-muted)] tabular-nums px-1">
              {rects.length} strip{rects.length === 1 ? "" : "s"} · {hiddenCount} hidden
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={rects.length === 0 || hiddenCount === 0}
              onClick={handleRevealOne}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[11px] font-medium text-[var(--text-primary)] hover:border-[var(--color-accent)] disabled:opacity-40 cursor-pointer"
            >
              <Eye className="w-3 h-3 text-[var(--color-accent)]" />
              Reveal One
            </button>
            <button
              type="button"
              disabled={rects.length === 0}
              onClick={handleHideAll}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[11px] font-medium text-[var(--text-primary)] hover:border-[var(--color-accent)] disabled:opacity-40 cursor-pointer"
            >
              <EyeOff className="w-3 h-3" />
              Hide All
            </button>
            <button
              type="button"
              disabled={rects.length === 0}
              onClick={handleRevealAll}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[11px] font-medium text-[var(--text-primary)] hover:border-[var(--color-accent)] disabled:opacity-40 cursor-pointer"
            >
              Reveal All
            </button>
            <button
              type="button"
              disabled={rects.length === 0}
              onClick={handleUndo}
              title="Remove last tape strip"
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-[var(--border-dim)] text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:opacity-40 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Undo
            </button>
            <button
              type="button"
              disabled={rects.length === 0}
              onClick={handleClear}
              title="Clear all tape strips"
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-[var(--border-dim)] text-[11px] text-rose-600 dark:text-rose-400 disabled:opacity-40 cursor-pointer"
            >
              <Trash2 className="w-3 h-3" />
              Clear
            </button>
            {onSaveCardsToRecall && (
              <button
                type="button"
                disabled={rects.length === 0 || savingCards}
                onClick={() => void handleExportCards()}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[var(--color-accent)] text-white text-[11px] font-semibold hover:brightness-110 disabled:opacity-40 cursor-pointer"
              >
                {savingCards ? <Sparkles className="w-3 h-3 animate-spin" /> : <Layers className="w-3 h-3" />}
                {savingCards ? "Saving..." : `Make Recall Cards (${rects.length})`}
              </button>
            )}
          </div>
        </div>
      )}

      {enabled && statusMsg && (
        <div className="w-full rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
          {statusMsg}
        </div>
      )}

      {enabled && editingRectId && (
        <form
          data-occlusion-control="true"
          onSubmit={(e) => {
            e.preventDefault();
            setRects((prev) =>
              prev.map((r) => (r.id === editingRectId ? { ...r, label: labelDraft.trim() } : r))
            );
            setEditingRectId(null);
          }}
          className="w-full rounded-xl border border-[var(--color-accent)]/40 bg-[var(--bg-surface)] px-3 py-2 flex flex-wrap items-center gap-2 text-xs"
        >
          <span className="font-semibold text-[var(--color-accent)]">Optional Answer Label:</span>
          <input
            type="text"
            autoFocus
            value={labelDraft}
            onChange={(e) => setLabelDraft(e.target.value)}
            placeholder="e.g., Phrenic nerve (C3–C5)"
            className="flex-1 min-w-[180px] px-2.5 py-1 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)] outline-none focus:border-[var(--color-accent)]"
          />
          <button
            type="submit"
            className="px-3 py-1 rounded-lg bg-[var(--color-accent)] text-white text-[11px] font-semibold cursor-pointer"
          >
            Save Label
          </button>
          <button
            type="button"
            onClick={() => setEditingRectId(null)}
            className="px-2 py-1 text-[11px] text-[var(--text-muted)] cursor-pointer"
          >
            Cancel
          </button>
        </form>
      )}

      {/* Diagram Container with Touch + Pointer Occlusion Stage */}
      <div
        ref={stageRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        style={{
          touchAction: enabled && mode === "draw" ? "none" : "auto",
          cursor: enabled && mode === "draw" ? "crosshair" : "default",
        }}
        className="relative inline-block max-w-full select-none"
      >
        {children}

        {enabled &&
          rects.map((r, idx) => {
            const isRevealed = Boolean(revealedIds[r.id]);
            return (
              <div
                key={r.id}
                data-occlusion-control="true"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleRevealStrip(r.id);
                }}
                style={{
                  left: `${r.x * 100}%`,
                  top: `${r.y * 100}%`,
                  width: `${r.w * 100}%`,
                  height: `${r.h * 100}%`,
                }}
                title={isRevealed ? "Click to cover again" : "Click to peek / reveal"}
                className={`group absolute rounded-md transition-all cursor-pointer flex items-center justify-center ${
                  isRevealed
                    ? "bg-teal-500/15 border-2 border-dashed border-teal-500/75"
                    : "bg-amber-400 dark:bg-amber-500 border-2 border-amber-600/90 shadow-md"
                }`}
              >
                {!isRevealed && (
                  <span className="px-1 text-[10px] font-mono font-bold text-amber-950 truncate pointer-events-none">
                    #{idx + 1}
                    {r.label ? " · ?" : ""}
                  </span>
                )}
                <div className="opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity absolute -top-2.5 right-0 flex items-center gap-0.5">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setEditingRectId(r.id);
                      setLabelDraft(r.label || "");
                    }}
                    title="Add/edit answer label"
                    className="w-5 h-5 rounded-full bg-[var(--bg-surface)] border border-[var(--border-dim)] text-[var(--text-primary)] flex items-center justify-center shadow cursor-pointer"
                  >
                    <Pencil className="w-2.5 h-2.5" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setRects((prev) => prev.filter((item) => item.id !== r.id));
                    }}
                    title="Remove strip"
                    className="w-5 h-5 rounded-full bg-rose-600 text-white flex items-center justify-center shadow cursor-pointer"
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                </div>
              </div>
            );
          })}

        {enabled && draftRect && (
          <div
            style={{
              left: `${Math.min(draftRect.startX, draftRect.curX) * 100}%`,
              top: `${Math.min(draftRect.startY, draftRect.curY) * 100}%`,
              width: `${Math.abs(draftRect.curX - draftRect.startX) * 100}%`,
              height: `${Math.abs(draftRect.curY - draftRect.startY) * 100}%`,
            }}
            className="absolute rounded-md bg-amber-400/70 border-2 border-dashed border-amber-700 pointer-events-none"
          />
        )}
      </div>

      {enabled && rects.length === 0 && (
        <p className="text-[11px] text-[var(--text-muted)] text-center">
          Drag across any anatomical label or box to lay opaque occlusion tape · Tap tape to peek or convert all strips to flashcards.
        </p>
      )}
    </div>
  );
};
