import React, { useEffect, useRef, useState } from "react";
import {
  Eraser,
  Eye,
  EyeOff,
  Highlighter,
  Layers,
  MousePointerClick,
  Pencil,
  PenTool,
  RotateCcw,
  Sparkles,
  SquareDashedBottom,
  Trash2,
  X,
} from "lucide-react";
import type { FlashcardDraftInput, OcclusionRect } from "../types";

export interface InkStrokePoint {
  x: number; // normalized 0..1
  y: number; // normalized 0..1
  p?: number; // stylus pressure 0..1
}

export interface InkStroke {
  id: string;
  tool: "pen" | "highlighter";
  color: string;
  width: number; // SVG 0..1000 viewBox units
  points: InkStrokePoint[];
}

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
  /** Optional persistence key (when set, auto-saves & restores tape + stylus ink per slide/plate) */
  persistenceKey?: string;
  children: React.ReactNode;
}

type ToolMode = "draw" | "pen" | "highlighter" | "eraser" | "study";

const PEN_COLORS = [
  { id: "ink", label: "Deep Ink", hex: "#1e293b" },
  { id: "crimson", label: "Clinical Red", hex: "#dc2626" },
  { id: "cobalt", label: "Vessel Blue", hex: "#2563eb" },
  { id: "emerald", label: "Path Emerald", hex: "#059669" },
] as const;

const HIGHLIGHTER_COLORS = [
  { id: "yellow", label: "Sunbeam", hex: "#fde047" },
  { id: "mint", label: "Mint", hex: "#6ee7b7" },
  { id: "pink", label: "Rose", hex: "#f9a8d4" },
  { id: "sky", label: "Cyan", hex: "#7dd3fc" },
] as const;

const ANNOT_STORAGE_PREFIX = "mm_doc_annot_v1_";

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

function buildSmoothSvgPath(points: InkStrokePoint[]): string {
  if (points.length === 0) return "";
  if (points.length === 1) {
    const x = (points[0].x * 1000).toFixed(1);
    const y = (points[0].y * 1000).toFixed(1);
    return `M ${x} ${y} L ${(Number(x) + 0.5).toFixed(1)} ${y}`;
  }
  let d = `M ${(points[0].x * 1000).toFixed(1)} ${(points[0].y * 1000).toFixed(1)}`;
  for (let i = 1; i < points.length - 1; i++) {
    const xc = (((points[i].x + points[i + 1].x) / 2) * 1000).toFixed(1);
    const yc = (((points[i].y + points[i + 1].y) / 2) * 1000).toFixed(1);
    d += ` Q ${(points[i].x * 1000).toFixed(1)} ${(points[i].y * 1000).toFixed(1)} ${xc} ${yc}`;
  }
  const last = points[points.length - 1];
  d += ` L ${(last.x * 1000).toFixed(1)} ${(last.y * 1000).toFixed(1)}`;
  return d;
}

export const OcclusionCanvasOverlay: React.FC<OcclusionCanvasOverlayProps> = ({
  enabled,
  sourceTitle,
  specialty = "Anatomy & Diagrams",
  captureImageDataUrl,
  onSaveCardsToRecall,
  resetKey,
  persistenceKey,
  children,
}) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const lastResetRef = useRef<string | number | undefined>(resetKey);

  const [rects, setRects] = useState<OcclusionRect[]>([]);
  const [strokes, setStrokes] = useState<InkStroke[]>([]);
  const [historyStack, setHistoryStack] = useState<Array<"rect" | "stroke">>([]);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [mode, setMode] = useState<ToolMode>("draw");
  const [penColor, setPenColor] = useState<string>(PEN_COLORS[1].hex);
  const [highlighterColor, setHighlighterColor] = useState<string>(HIGHLIGHTER_COLORS[0].hex);
  const [penWidth, setPenWidth] = useState<number>(3.5);
  const [editingRectId, setEditingRectId] = useState<string | null>(null);
  const [labelDraft, setLabelDraft] = useState("");
  const [savingCards, setSavingCards] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [loadedKey, setLoadedKey] = useState<string | undefined>(undefined);

  const [draftRect, setDraftRect] = useState<{
    startX: number;
    startY: number;
    curX: number;
    curY: number;
  } | null>(null);

  const [draftStroke, setDraftStroke] = useState<InkStroke | null>(null);
  const erasingRef = useRef(false);

  // Load saved annotations when persistenceKey changes, or reset on resetKey change
  useEffect(() => {
    if (persistenceKey) {
      try {
        const raw = localStorage.getItem(`${ANNOT_STORAGE_PREFIX}${persistenceKey}`);
        if (raw) {
          const parsed = JSON.parse(raw) as {
            rects?: OcclusionRect[];
            strokes?: InkStroke[];
          };
          setRects(Array.isArray(parsed.rects) ? parsed.rects : []);
          setStrokes(Array.isArray(parsed.strokes) ? parsed.strokes : []);
        } else {
          setRects([]);
          setStrokes([]);
        }
      } catch {
        setRects([]);
        setStrokes([]);
      }
      setRevealedIds({});
      setEditingRectId(null);
      setStatusMsg(null);
      setHistoryStack([]);
      setLoadedKey(persistenceKey);
      lastResetRef.current = resetKey;
      return;
    }

    if (lastResetRef.current !== resetKey) {
      lastResetRef.current = resetKey;
      setRects([]);
      setStrokes([]);
      setHistoryStack([]);
      setRevealedIds({});
      setEditingRectId(null);
      setStatusMsg(null);
    }
  }, [resetKey, persistenceKey]);

  // Persist tape & stylus ink cleanly to localStorage when persistenceKey is active
  useEffect(() => {
    if (!persistenceKey || loadedKey !== persistenceKey) return;
    try {
      if (rects.length === 0 && strokes.length === 0) {
        localStorage.removeItem(`${ANNOT_STORAGE_PREFIX}${persistenceKey}`);
      } else {
        localStorage.setItem(
          `${ANNOT_STORAGE_PREFIX}${persistenceKey}`,
          JSON.stringify({ rects, strokes })
        );
      }
    } catch {
      // Ignore storage quota issues
    }
  }, [rects, strokes, persistenceKey, loadedKey]);

  const getNormalizedCoords = (clientX: number, clientY: number) => {
    const el = stageRef.current;
    if (!el) return { x: 0, y: 0 };
    const box = el.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (clientX - box.left) / Math.max(1, box.width)));
    const y = Math.min(1, Math.max(0, (clientY - box.top) / Math.max(1, box.height)));
    return { x, y };
  };

  const eraseStrokeNearPoint = (pt: { x: number; y: number }) => {
    const hitRadius = 0.024;
    setStrokes((prev) => {
      const next = prev.filter(
        (s) =>
          !s.points.some(
            (p) => Math.hypot(p.x - pt.x, p.y - pt.y) <= hitRadius
          )
      );
      return next.length === prev.length ? prev : next;
    });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!enabled || mode === "study") return;
    if ((e.target as HTMLElement).closest("[data-occlusion-control='true']")) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getNormalizedCoords(e.clientX, e.clientY);

    if (mode === "draw") {
      setDraftRect({ startX: pt.x, startY: pt.y, curX: pt.x, curY: pt.y });
      return;
    }

    if (mode === "eraser") {
      erasingRef.current = true;
      eraseStrokeNearPoint(pt);
      return;
    }

    if (mode === "pen" || mode === "highlighter") {
      const pressure = e.pointerType === "pen" && e.pressure > 0 ? e.pressure : 0.6;
      const baseWidth = mode === "highlighter" ? 20 : penWidth * (0.75 + pressure * 0.55);
      setDraftStroke({
        id: `ink-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        tool: mode,
        color: mode === "highlighter" ? highlighterColor : penColor,
        width: Number(baseWidth.toFixed(1)),
        points: [{ x: pt.x, y: pt.y, p: pressure }],
      });
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (draftRect) {
      const pt = getNormalizedCoords(e.clientX, e.clientY);
      setDraftRect((prev) => (prev ? { ...prev, curX: pt.x, curY: pt.y } : null));
      return;
    }
    if (erasingRef.current && mode === "eraser") {
      const pt = getNormalizedCoords(e.clientX, e.clientY);
      eraseStrokeNearPoint(pt);
      return;
    }
    if (draftStroke) {
      const pt = getNormalizedCoords(e.clientX, e.clientY);
      setDraftStroke((prev) => {
        if (!prev) return null;
        const last = prev.points[prev.points.length - 1];
        if (last && Math.hypot(last.x - pt.x, last.y - pt.y) < 0.002) {
          return prev;
        }
        return {
          ...prev,
          points: [
            ...prev.points,
            {
              x: pt.x,
              y: pt.y,
              p: e.pointerType === "pen" && e.pressure > 0 ? e.pressure : 0.6,
            },
          ],
        };
      });
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore if not captured
    }

    if (erasingRef.current) {
      erasingRef.current = false;
      return;
    }

    if (draftStroke) {
      const finalized = draftStroke;
      setDraftStroke(null);
      if (finalized.points.length >= 1) {
        setStrokes((prev) => [...prev, finalized]);
        setHistoryStack((prev) => [...prev, "stroke"]);
        setStatusMsg(null);
      }
      return;
    }

    if (!draftRect) return;
    const x = Math.min(draftRect.startX, draftRect.curX);
    const y = Math.min(draftRect.startY, draftRect.curY);
    const w = Math.abs(draftRect.curX - draftRect.startX);
    const h = Math.abs(draftRect.curY - draftRect.startY);
    setDraftRect(null);

    if (w < 0.025 || h < 0.015) return;

    const id = `occ-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setRects((prev) => [...prev, { id, x, y, w, h }]);
    setHistoryStack((prev) => [...prev, "rect"]);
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
    const last = historyStack[historyStack.length - 1];
    if (last === "stroke" || (!last && strokes.length > 0 && rects.length === 0)) {
      setStrokes((prev) => prev.slice(0, -1));
      setHistoryStack((prev) => prev.slice(0, -1));
      return;
    }
    if (last === "rect" || rects.length > 0) {
      setRects((prev) => prev.slice(0, -1));
      setHistoryStack((prev) => prev.slice(0, -1));
      return;
    }
    if (strokes.length > 0) {
      setStrokes((prev) => prev.slice(0, -1));
    }
  };

  const handleClear = () => {
    setRects([]);
    setStrokes([]);
    setHistoryStack([]);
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
  const hasAnyAnnotations = rects.length > 0 || strokes.length > 0;
  const activeCursor =
    !enabled || mode === "study"
      ? "default"
      : mode === "eraser"
      ? "cell"
      : "crosshair";

  return (
    <div className="flex flex-col items-center w-full gap-2.5">
      {enabled && (
        <div
          data-occlusion-control="true"
          className="w-full rounded-xl border border-[var(--border-dim)] bg-[var(--bg-surface)] px-3 py-2 space-y-2 text-xs shadow-sm"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Primary FreeNotes + Occlusion Tool Switcher */}
            <div className="flex flex-wrap items-center gap-1.5">
              <div className="inline-flex flex-wrap rounded-lg border border-[var(--border-dim)] bg-[var(--bg-elevated)] p-0.5">
                <button
                  type="button"
                  onClick={() => setMode("draw")}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                    mode === "draw"
                      ? "bg-[var(--color-accent)] text-white"
                      : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <SquareDashedBottom className="w-3 h-3" />
                  Tape
                </button>
                <button
                  type="button"
                  onClick={() => setMode("pen")}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                    mode === "pen"
                      ? "bg-[var(--color-accent)] text-white"
                      : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <PenTool className="w-3 h-3" />
                  Pen
                </button>
                <button
                  type="button"
                  onClick={() => setMode("highlighter")}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                    mode === "highlighter"
                      ? "bg-[var(--color-accent)] text-white"
                      : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <Highlighter className="w-3 h-3" />
                  Highlight
                </button>
                <button
                  type="button"
                  onClick={() => setMode("eraser")}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                    mode === "eraser"
                      ? "bg-rose-600 text-white"
                      : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <Eraser className="w-3 h-3" />
                  Erase Ink
                </button>
                <button
                  type="button"
                  onClick={() => setMode("study")}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                    mode === "study"
                      ? "bg-[var(--color-accent)] text-white"
                      : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <MousePointerClick className="w-3 h-3" />
                  Tap / Peek
                </button>
              </div>

              <span className="text-[11px] text-[var(--text-muted)] tabular-nums px-1">
                {rects.length} tape · {strokes.length} ink
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                disabled={rects.length === 0 || hiddenCount === 0}
                onClick={handleRevealOne}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[11px] font-medium text-[var(--text-primary)] hover:border-[var(--color-accent)] disabled:opacity-40 cursor-pointer"
              >
                <Eye className="w-3 h-3 text-[var(--color-accent)]" />
                Reveal 1
              </button>
              <button
                type="button"
                disabled={rects.length === 0}
                onClick={handleHideAll}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[11px] font-medium text-[var(--text-primary)] hover:border-[var(--color-accent)] disabled:opacity-40 cursor-pointer"
              >
                <EyeOff className="w-3 h-3" />
                Hide All
              </button>
              <button
                type="button"
                disabled={rects.length === 0}
                onClick={handleRevealAll}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[11px] font-medium text-[var(--text-primary)] hover:border-[var(--color-accent)] disabled:opacity-40 cursor-pointer"
              >
                Reveal All
              </button>
              <button
                type="button"
                disabled={!hasAnyAnnotations}
                onClick={handleUndo}
                title="Undo last strip or stroke"
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-[var(--border-dim)] text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:opacity-40 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                Undo
              </button>
              <button
                type="button"
                disabled={!hasAnyAnnotations}
                onClick={handleClear}
                title="Clear all annotations on this page"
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
                  {savingCards ? (
                    <Sparkles className="w-3 h-3 animate-spin" />
                  ) : (
                    <Layers className="w-3 h-3" />
                  )}
                  {savingCards ? "Saving..." : `Make Cards (${rects.length})`}
                </button>
              )}
            </div>
          </div>

          {/* Pen & Highlighter Palette Strip */}
          {(mode === "pen" || mode === "highlighter") && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-[var(--border-dim)] text-[11px]">
              <div className="flex items-center gap-2">
                <span className="text-[var(--text-muted)] font-medium">
                  {mode === "pen" ? "Stylus Pen Ink:" : "Highlighter Ink:"}
                </span>
                <div className="flex items-center gap-1.5">
                  {(mode === "pen" ? PEN_COLORS : HIGHLIGHTER_COLORS).map((c) => {
                    const active =
                      (mode === "pen" ? penColor : highlighterColor) === c.hex;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() =>
                          mode === "pen"
                            ? setPenColor(c.hex)
                            : setHighlighterColor(c.hex)
                        }
                        title={c.label}
                        className={`w-5 h-5 rounded-full border-2 transition-transform cursor-pointer ${
                          active
                            ? "border-[var(--text-primary)] scale-110"
                            : "border-transparent hover:scale-105"
                        }`}
                        style={{ backgroundColor: c.hex }}
                      />
                    );
                  })}
                </div>
              </div>

              {mode === "pen" && (
                <div className="flex items-center gap-1.5">
                  <span className="text-[var(--text-muted)]">Tip:</span>
                  {[
                    { label: "Fine", val: 2.2 },
                    { label: "Medium", val: 3.8 },
                    { label: "Bold", val: 6.2 },
                  ].map((sz) => (
                    <button
                      key={sz.label}
                      type="button"
                      onClick={() => setPenWidth(sz.val)}
                      className={`px-2 py-0.5 rounded-md border text-[10px] font-medium cursor-pointer ${
                        penWidth === sz.val
                          ? "bg-[var(--color-accent-soft)] border-[var(--color-accent)] text-[var(--color-accent)]"
                          : "border-[var(--border-dim)] text-[var(--text-muted)]"
                      }`}
                    >
                      {sz.label}
                    </button>
                  ))}
                </div>
              )}

              {persistenceKey && (
                <span className="text-[10px] text-emerald-700 dark:text-emerald-300 font-medium">
                  Auto-saved to page
                </span>
              )}
            </div>
          )}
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

      {/* Diagram Container with Touch + Stylus Ink + Occlusion Stage */}
      <div
        ref={stageRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        style={{
          touchAction: enabled && mode !== "study" ? "none" : "auto",
          cursor: activeCursor,
        }}
        className="relative inline-block max-w-full select-none"
      >
        {children}

        {/* FreeNotes Vector Ink & Translucent Highlighter SVG Layer */}
        {(strokes.length > 0 || draftStroke) && (
          <svg
            viewBox="0 0 1000 1000"
            preserveAspectRatio="none"
            className="absolute inset-0 w-full h-full pointer-events-none"
          >
            {strokes.map((s) => (
              <path
                key={s.id}
                d={buildSmoothSvgPath(s.points)}
                fill="none"
                stroke={s.color}
                strokeWidth={s.width}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeOpacity={s.tool === "highlighter" ? 0.38 : 0.92}
                style={{
                  mixBlendMode: s.tool === "highlighter" ? "multiply" : "normal",
                }}
              />
            ))}
            {draftStroke && (
              <path
                d={buildSmoothSvgPath(draftStroke.points)}
                fill="none"
                stroke={draftStroke.color}
                strokeWidth={draftStroke.width}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeOpacity={draftStroke.tool === "highlighter" ? 0.38 : 0.92}
                style={{
                  mixBlendMode: draftStroke.tool === "highlighter" ? "multiply" : "normal",
                }}
              />
            )}
          </svg>
        )}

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

      {enabled && !hasAnyAnnotations && (
        <p className="text-[11px] text-[var(--text-muted)] text-center">
          Switch between <strong>Tape</strong> (image occlusion), <strong>Pen</strong> (stylus ink), and <strong>Highlight</strong> — drag across labels or ink directly onto slides.
        </p>
      )}
    </div>
  );
};
