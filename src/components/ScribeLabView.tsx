import React, { useState, useEffect, useRef } from "react";
import {
  FileText,
  Sparkles,
  Save,
  Plus,
  Trash2,
  BookOpen,
  CheckCircle2,
  Download,
  Search,
  PenTool,
  Eraser,
  RotateCcw,
  Type,
  Undo2,
  PanelLeft,
  X,
} from "lucide-react";
import type { CourseId, CourseResourceKind, SpecificTermPeriod, UserProfile } from "../types";
import { getAllCourses, getAllTerms, getCourseMeta } from "../data/seedData";

export interface ScribeNote {
  id: string;
  title: string;
  courseId: CourseId;
  termPeriod: SpecificTermPeriod;
  kind: CourseResourceKind;
  content: string;
  canvasDataUrl?: string;
  updatedAt: number;
}

interface ScribeLabViewProps {
  profile: UserProfile;
  notes: ScribeNote[];
  onSaveNotes: (notes: ScribeNote[]) => void;
  onSaveToVaultOrCourse: (
    title: string,
    content: string,
    courseId: CourseId,
    termPeriod: SpecificTermPeriod,
    kind: CourseResourceKind
  ) => void;
  onSendToNotebook: (title: string, content: string, canvasImageDataUrl?: string) => void;
}

export const ScribeLabView: React.FC<ScribeLabViewProps> = ({
  profile,
  notes,
  onSaveNotes,
  onSaveToVaultOrCourse,
  onSendToNotebook,
}) => {
  const courses = getAllCourses(profile);
  const terms = getAllTerms(profile);

  const [activeNoteId, setActiveNoteId] = useState<string>(notes[0]?.id || "");
  const [searchQuery, setSearchQuery] = useState("");
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [summarizing, setSummarizing] = useState(false);
  const [editorMode, setEditorMode] = useState<"text" | "canvas">("text");
  const [mobileListOpen, setMobileListOpen] = useState(false);

  const activeNote = notes.find((n) => n.id === activeNoteId) || notes[0] || null;

  const [titleInput, setTitleInput] = useState(activeNote?.title || "");
  const [courseInput, setCourseInput] = useState<CourseId>(
    activeNote?.courseId || courses[0]?.id || "biomedical"
  );
  const [termInput, setTermInput] = useState<SpecificTermPeriod>(
    activeNote?.termPeriod || "Sem 5"
  );
  const [kindInput, setKindInput] = useState<CourseResourceKind>(
    activeNote?.kind || "lecture_notes"
  );
  const [contentInput, setContentInput] = useState(activeNote?.content || "");
  const [canvasDataUrl, setCanvasDataUrl] = useState<string>(
    activeNote?.canvasDataUrl || ""
  );

  // Pen / Stylus Canvas state (Transparent ink layer over crisp CSS paper)
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const canvasWrapRef = useRef<HTMLDivElement | null>(null);
  const undoStackRef = useRef<string[]>([]);
  const [canUndo, setCanUndo] = useState(false);
  const [isDrawing, setIsDrawing] = useState(false);
  const [penColor, setPenColor] = useState("#1e293b");
  const [penWidth, setPenWidth] = useState(3);
  const [isEraser, setIsEraser] = useState(false);
  const [paperStyle, setPaperStyle] = useState<"lined" | "grid" | "blank">("lined");
  const lastPointRef = useRef<{ x: number; y: number; pressure: number } | null>(null);

  useEffect(() => {
    if (activeNote) {
      setTitleInput(activeNote.title);
      setCourseInput(activeNote.courseId);
      setTermInput(activeNote.termPeriod);
      setKindInput(activeNote.kind || "lecture_notes");
      setContentInput(activeNote.content);
      setCanvasDataUrl(activeNote.canvasDataUrl || "");
      undoStackRef.current = [];
      setCanUndo(false);
    }
  }, [activeNoteId]);

  const drawDataUrlOntoCanvas = (dataUrl: string) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (!dataUrl) return;
    const img = new Image();
    img.onload = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      ctx.restore();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    img.src = dataUrl;
  };

  // Initialize high-DPI transparent canvas when switching into pen mode or changing note
  useEffect(() => {
    if (editorMode !== "canvas") return;
    const canvas = canvasRef.current;
    const wrap = canvasWrapRef.current;
    if (!canvas || !wrap) return;

    const syncSizeAndLoad = () => {
      const rect = wrap.getBoundingClientRect();
      if (rect.width < 10 || rect.height < 10) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.round(rect.width * dpr);
      const targetH = Math.round(rect.height * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      drawDataUrlOntoCanvas(canvasDataUrl || activeNote?.canvasDataUrl || "");
    };

    syncSizeAndLoad();
    window.addEventListener("resize", syncSizeAndLoad);
    return () => window.removeEventListener("resize", syncSizeAndLoad);
  }, [editorMode, activeNoteId]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg(null), 3200);
  };

  const handleSaveActive = (overrides?: {
    title?: string;
    courseId?: CourseId;
    termPeriod?: SpecificTermPeriod;
    kind?: CourseResourceKind;
    content?: string;
    canvasDataUrl?: string;
  }) => {
    if (!activeNote) return;
    const nextCanvas =
      overrides?.canvasDataUrl !== undefined
        ? overrides.canvasDataUrl
        : editorMode === "canvas" && canvasRef.current
        ? canvasRef.current.toDataURL("image/png")
        : canvasDataUrl;

    if (overrides?.canvasDataUrl !== undefined || (editorMode === "canvas" && canvasRef.current)) {
      setCanvasDataUrl(nextCanvas);
    }

    const updated = notes.map((n) =>
      n.id === activeNote.id
        ? {
            ...n,
            title: (overrides?.title ?? titleInput).trim() || "Untitled Note",
            courseId: overrides?.courseId ?? courseInput,
            termPeriod: overrides?.termPeriod ?? termInput,
            kind: overrides?.kind ?? kindInput,
            content: overrides?.content ?? contentInput,
            canvasDataUrl: nextCanvas,
            updatedAt: Date.now(),
          }
        : n
    );
    onSaveNotes(updated);
  };

  const handleCreateNew = () => {
    const id = `scribe-${Date.now()}`;
    const newNote: ScribeNote = {
      id,
      title: "New Lecture Scribe & Pen Note",
      courseId: courses[0]?.id || "biomedical",
      termPeriod: "Sem 5",
      kind: "lecture_notes",
      content: "# Lecture Title\n\n## Core Concepts\n- \n\n## Clinical Pearls & Exam Traps\n- \n",
      updatedAt: Date.now(),
    };
    onSaveNotes([newNote, ...notes]);
    setActiveNoteId(id);
    setMobileListOpen(false);
    showToast("Created new scribe note");
  };

  const handleDeleteActive = (id: string) => {
    const next = notes.filter((n) => n.id !== id);
    onSaveNotes(next);
    if (activeNoteId === id && next.length > 0) {
      setActiveNoteId(next[0].id);
    } else if (next.length === 0) {
      setActiveNoteId("");
    }
    showToast("Deleted scribe note");
  };

  // Stylus / Pen Drawing Handlers (Palm Rejection + Pressure Smoothing for Lenovo Tab 11)
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType === "touch") return; // Palm rejection for touch inputs

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      /* ignore capture errors */
    }

    // Push snapshot for Undo
    undoStackRef.current = [...undoStackRef.current.slice(-24), canvas.toDataURL("image/png")];
    setCanUndo(true);

    const pressure = e.pressure > 0 ? e.pressure : 0.5;
    setIsDrawing(true);

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    lastPointRef.current = { x, y, pressure };

    ctx.save();
    ctx.globalCompositeOperation = isEraser ? "destination-out" : "source-over";
    ctx.globalAlpha = !isEraser && penColor === "#fde047" ? 0.35 : 1;
    ctx.strokeStyle = penColor;
    ctx.lineWidth = isEraser ? penWidth * 5.5 : Math.max(1.2, penWidth * (0.65 + pressure * 0.85));
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 0.01, y + 0.01);
    ctx.stroke();
    ctx.restore();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    if (e.pointerType === "touch") return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const rawPressure = e.pressure > 0 ? e.pressure : 0.5;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const last = lastPointRef.current || { x, y, pressure: rawPressure };
    const smoothedPressure = last.pressure * 0.35 + rawPressure * 0.65;
    const midX = (last.x + x) / 2;
    const midY = (last.y + y) / 2;

    ctx.save();
    ctx.globalCompositeOperation = isEraser ? "destination-out" : "source-over";
    ctx.globalAlpha = !isEraser && penColor === "#fde047" ? 0.35 : 1;
    ctx.strokeStyle = penColor;
    ctx.lineWidth = isEraser
      ? penWidth * 5.5
      : Math.max(1.2, penWidth * (0.65 + smoothedPressure * 0.85));
    ctx.beginPath();
    ctx.moveTo(last.x, last.y);
    ctx.quadraticCurveTo(last.x, last.y, midX, midY);
    ctx.stroke();
    ctx.restore();

    lastPointRef.current = { x, y, pressure: smoothedPressure };
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    setIsDrawing(false);
    lastPointRef.current = null;
    try {
      canvasRef.current?.releasePointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    if (canvasRef.current) {
      const url = canvasRef.current.toDataURL("image/png");
      setCanvasDataUrl(url);
      handleSaveActive({ canvasDataUrl: url });
    }
  };

  const handleUndoStroke = () => {
    const stack = undoStackRef.current;
    if (stack.length === 0) return;
    const prevUrl = stack[stack.length - 1];
    undoStackRef.current = stack.slice(0, -1);
    setCanUndo(undoStackRef.current.length > 0);
    setCanvasDataUrl(prevUrl);
    drawDataUrlOntoCanvas(prevUrl);
    handleSaveActive({ canvasDataUrl: prevUrl });
  };

  const handleClearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    undoStackRef.current = [...undoStackRef.current.slice(-24), canvas.toDataURL("image/png")];
    setCanUndo(true);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
    setCanvasDataUrl("");
    handleSaveActive({ canvasDataUrl: "" });
    showToast("Cleared canvas sketch");
  };

  const buildCompositeCanvasDataUrl = (): string => {
    const canvas = canvasRef.current;
    if (!canvas) return canvasDataUrl;
    const exportCanvas = document.createElement("canvas");
    exportCanvas.width = canvas.width;
    exportCanvas.height = canvas.height;
    const ectx = exportCanvas.getContext("2d");
    if (!ectx) return canvasDataUrl;
    ectx.fillStyle = "#ffffff";
    ectx.fillRect(0, 0, exportCanvas.width, exportCanvas.height);

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (paperStyle === "lined") {
      ectx.strokeStyle = "#e2e8f0";
      ectx.lineWidth = dpr;
      const step = 32 * dpr;
      for (let y = step; y < exportCanvas.height; y += step) {
        ectx.beginPath();
        ectx.moveTo(0, y);
        ectx.lineTo(exportCanvas.width, y);
        ectx.stroke();
      }
    } else if (paperStyle === "grid") {
      ectx.strokeStyle = "#eef2f6";
      ectx.lineWidth = dpr;
      const step = 28 * dpr;
      for (let x = step; x < exportCanvas.width; x += step) {
        ectx.beginPath();
        ectx.moveTo(x, 0);
        ectx.lineTo(x, exportCanvas.height);
        ectx.stroke();
      }
      for (let y = step; y < exportCanvas.height; y += step) {
        ectx.beginPath();
        ectx.moveTo(0, y);
        ectx.lineTo(exportCanvas.width, y);
        ectx.stroke();
      }
    }
    ectx.drawImage(canvas, 0, 0);
    return exportCanvas.toDataURL("image/png");
  };

  const handleDownloadSketchPng = () => {
    const url = editorMode === "canvas" ? buildCompositeCanvasDataUrl() : canvasDataUrl;
    if (!url) {
      showToast("Draw on the Pen canvas first before downloading.");
      return;
    }
    const link = document.createElement("a");
    link.href = url;
    link.download = `${(titleInput || "scribe-sketch").replace(/[^a-zA-Z0-9_-]+/g, "-")}.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    showToast("Downloaded handwritten sketch PNG");
  };

  const handleAutoSummarize = async () => {
    if (!contentInput.trim() && !canvasDataUrl) {
      showToast("Add note text or drawings for AI polishing.");
      return;
    }
    if (!navigator.onLine) {
      showToast("Check connection for AI polishing.");
      return;
    }
    setSummarizing(true);
    try {
      const resp = await fetch("/api/ai/past-paper-summary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: titleInput,
          category: "lecture_notes",
          subjectTag: getCourseMeta(courseInput, profile).shortTitle,
          content: (contentInput + (canvasDataUrl ? "\n[Includes Handwritten Stylus Notes]" : "")).slice(0, 20000),
          profile,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data?.error || "Summarization failed");

      const enriched = [
        contentInput,
        "\n\n---",
        "## AI High-Yield Summary & Exam Blueprint",
        data.summary || "",
        data.blueprintNotes ? `\n\n**Blueprint:**\n${data.blueprintNotes}` : "",
      ].join("\n");

      setContentInput(enriched);
      handleSaveActive({ content: enriched });
      setEditorMode("text");
      showToast("Scribe note enriched with AI summary & pearls!");
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "AI summary failed");
    } finally {
      setSummarizing(false);
    }
  };

  const filteredNotes = notes.filter((n) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q);
  });

  const paperBackgroundStyle: React.CSSProperties =
    paperStyle === "lined"
      ? {
          backgroundColor: "#ffffff",
          backgroundImage: "linear-gradient(to bottom, transparent 31px, #e2e8f0 32px)",
          backgroundSize: "100% 32px",
        }
      : paperStyle === "grid"
      ? {
          backgroundColor: "#ffffff",
          backgroundImage:
            "linear-gradient(to right, #eef2f6 1px, transparent 1px), linear-gradient(to bottom, #eef2f6 1px, transparent 1px)",
          backgroundSize: "28px 28px",
        }
      : { backgroundColor: "#ffffff" };

  return (
    <div className="flex-1 flex flex-col lg:flex-row h-full min-h-0 bg-[var(--bg-canvas)] text-[var(--text-primary)] overflow-hidden relative">
      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl bg-[var(--color-accent)] text-white text-xs font-semibold shadow-lg flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Left Sidebar: Notes Index (Drawer on phones/portrait tablets, fixed column on lg+) */}
      <aside
        className={`${
          mobileListOpen
            ? "fixed inset-y-0 left-0 z-40 w-72 shadow-2xl flex"
            : "hidden"
        } lg:static lg:z-auto lg:w-72 lg:shadow-none lg:flex shrink-0 border-r border-[var(--border-dim)] bg-[var(--bg-surface)] flex-col h-full overflow-hidden`}
      >
        <div className="p-3.5 border-b border-[var(--border-dim)] space-y-2.5 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-7 h-7 rounded-xl bg-[var(--color-accent-soft)] text-[var(--color-accent)] flex items-center justify-center shrink-0">
                <PenTool className="w-4 h-4" />
              </div>
              <h2 className="font-display text-sm font-semibold truncate">
                Live Scribing Lab
              </h2>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleCreateNew}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[var(--color-accent)] text-white text-xs font-medium hover:brightness-110 transition-all cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                New
              </button>
              <button
                type="button"
                onClick={() => setMobileListOpen(false)}
                aria-label="Close notes list"
                className="lg:hidden p-1.5 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search scribe notes & sketches..."
              className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-xs outline-none focus:border-[var(--color-accent)]"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {filteredNotes.length === 0 ? (
            <div className="p-6 text-center text-xs text-[var(--text-muted)] space-y-2">
              <p>No scribe notes yet. Tap New to write or sketch with your tablet pen.</p>
            </div>
          ) : (
            filteredNotes.map((n) => {
              const isSelected = n.id === activeNote?.id;
              const meta = getCourseMeta(n.courseId, profile);
              return (
                <div
                  key={n.id}
                  onClick={() => {
                    setActiveNoteId(n.id);
                    setMobileListOpen(false);
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setActiveNoteId(n.id);
                      setMobileListOpen(false);
                    }
                  }}
                  className={`group p-3 rounded-xl border cursor-pointer transition-all space-y-1 ${
                    isSelected
                      ? "bg-[var(--color-accent-soft)] border-[var(--color-accent)]"
                      : "bg-[var(--bg-elevated)] border-[var(--border-dim)] hover:border-[var(--color-accent)]/40"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10.5px] font-semibold text-[var(--color-accent)] truncate">
                      {meta.shortTitle}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteActive(n.id);
                      }}
                      className="opacity-70 lg:opacity-0 group-hover:opacity-100 p-1 text-[var(--text-muted)] hover:text-red-600 transition-opacity cursor-pointer"
                      title="Delete note"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                  <h3 className="font-display text-xs font-semibold text-[var(--text-primary)] truncate">
                    {n.title || "Untitled Note"}
                  </h3>
                  <p className="text-[10px] text-[var(--text-muted)] line-clamp-1">
                    {n.content.replace(/#+/g, "").trim() ||
                      (n.canvasDataUrl ? "Handwritten sketch note" : "Empty note...")}
                  </p>
                </div>
              );
            })
          )}
        </div>
      </aside>

      {mobileListOpen && (
        <div
          onClick={() => setMobileListOpen(false)}
          className="fixed inset-0 z-30 bg-black/40 lg:hidden"
        />
      )}

      {/* Right Main Editor */}
      <main className="flex-1 flex flex-col min-h-0 overflow-hidden bg-[var(--bg-canvas)]">
        {activeNote ? (
          <div className="flex-1 flex flex-col min-h-0 overflow-y-auto p-3 sm:p-5 space-y-3 max-w-5xl mx-auto w-full">
            {/* Top Toolbar */}
            <div className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-3 sm:p-4 flex flex-col gap-3 shrink-0">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setMobileListOpen(true)}
                  className="lg:hidden inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-xs font-medium shrink-0 cursor-pointer"
                >
                  <PanelLeft className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                  <span>Notes ({notes.length})</span>
                </button>
                <input
                  type="text"
                  value={titleInput}
                  onChange={(e) => {
                    const val = e.target.value;
                    setTitleInput(val);
                    handleSaveActive({ title: val });
                  }}
                  placeholder="Lecture Title..."
                  className="font-display text-base sm:text-lg font-bold bg-transparent outline-none border-b border-transparent focus:border-[var(--color-accent)] text-[var(--text-primary)] flex-1 min-w-0"
                />
                <button
                  type="button"
                  onClick={handleCreateNew}
                  className="lg:hidden inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[var(--color-accent)] text-white text-xs font-medium shrink-0 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={courseInput}
                    onChange={(e) => {
                      const val = e.target.value as CourseId;
                      setCourseInput(val);
                      handleSaveActive({ courseId: val });
                    }}
                    className="px-2.5 py-1.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-xs font-medium"
                  >
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.shortTitle}
                      </option>
                    ))}
                  </select>

                  <select
                    value={termInput}
                    onChange={(e) => {
                      const val = e.target.value;
                      setTermInput(val);
                      handleSaveActive({ termPeriod: val });
                    }}
                    className="px-2.5 py-1.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-xs font-medium"
                  >
                    {terms.map((t) => (
                      <option key={t.id} value={t.short}>
                        {t.short}
                      </option>
                    ))}
                  </select>

                  {/* Mode Switcher: Text vs Pen Canvas */}
                  <div className="inline-flex rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] p-0.5">
                    <button
                      type="button"
                      onClick={() => setEditorMode("text")}
                      className={`inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-medium transition cursor-pointer whitespace-nowrap ${
                        editorMode === "text"
                          ? "bg-[var(--color-accent)] text-white"
                          : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      <Type className="w-3.5 h-3.5" />
                      <span>Text</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditorMode("canvas")}
                      className={`inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-medium transition cursor-pointer whitespace-nowrap ${
                        editorMode === "canvas"
                          ? "bg-[var(--color-accent)] text-white"
                          : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      <PenTool className="w-3.5 h-3.5" />
                      <span>Pen / Stylus</span>
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={summarizing}
                    onClick={() => void handleAutoSummarize()}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-[var(--border-bright)] bg-[var(--bg-elevated)] text-xs font-semibold text-[var(--color-accent)] hover:border-[var(--color-accent)] transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                    title="Enrich notes with AI clinical pearls and exam summaries"
                  >
                    {summarizing ? (
                      <span className="w-3.5 h-3.5 animate-spin rounded-full border-2 border-[var(--color-accent)] border-t-transparent" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5" />
                    )}
                    AI Polish
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      handleSaveActive();
                      onSaveToVaultOrCourse(
                        titleInput,
                        contentInput,
                        courseInput,
                        termInput,
                        kindInput
                      );
                      showToast("Saved note into Courses & Past Papers!");
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[var(--color-accent)] text-white text-xs font-semibold hover:brightness-110 transition-all cursor-pointer whitespace-nowrap"
                  >
                    <Save className="w-3.5 h-3.5" />
                    Save to Course
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const latestSketch =
                        editorMode === "canvas" && canvasRef.current
                          ? buildCompositeCanvasDataUrl()
                          : canvasDataUrl;
                      handleSaveActive();
                      onSendToNotebook(
                        titleInput || "Scribe Note",
                        contentInput,
                        latestSketch || undefined
                      );
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--color-accent)] cursor-pointer whitespace-nowrap"
                    title="Send typed notes & handwritten sketch directly into Study Chat"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                    Ask Study Chat
                  </button>
                </div>
              </div>
            </div>

            {/* Editor Area: Text vs Stylus Canvas */}
            {editorMode === "text" ? (
              <div className="flex-1 flex flex-col rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-4 sm:p-5 min-h-[420px]">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-[var(--border-dim)] text-xs text-[var(--text-muted)]">
                  <span>Typed Notes · Auto-saves as you type</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const next = `${contentInput}\n\n## Clinical Pearls\n- `;
                        setContentInput(next);
                        handleSaveActive({ content: next });
                      }}
                      className="hover:text-[var(--text-primary)] font-medium cursor-pointer"
                    >
                      + Pearl Header
                    </button>
                    <span>·</span>
                    <button
                      type="button"
                      onClick={() => {
                        const next = `${contentInput}\n\n## High-Yield Exam Traps\n- `;
                        setContentInput(next);
                        handleSaveActive({ content: next });
                      }}
                      className="hover:text-[var(--text-primary)] font-medium cursor-pointer"
                    >
                      + Trap Header
                    </button>
                  </div>
                </div>

                <textarea
                  value={contentInput}
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    setContentInput(nextVal);
                    handleSaveActive({ content: nextVal });
                  }}
                  placeholder="Type your lecture notes, ward round pearls, or tutorial observations here..."
                  className="flex-1 w-full bg-transparent resize-none outline-none font-mono text-xs sm:text-sm leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                />
              </div>
            ) : (
              <div className="flex-1 flex flex-col rounded-2xl border border-[var(--border-dim)] bg-white overflow-hidden min-h-[500px]">
                {/* Stylus / Pen Toolbar */}
                <div className="flex flex-wrap items-center justify-between gap-2.5 p-2.5 sm:p-3 bg-[var(--bg-surface)] border-b border-[var(--border-dim)] text-xs shrink-0">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span className="font-medium text-[var(--text-muted)]">
                      Pen (Palm Rejection On)
                    </span>
                    <div className="flex items-center gap-1.5">
                      {[
                        { label: "Ink Dark", hex: "#1e293b" },
                        { label: "Royal Blue", hex: "#2563eb" },
                        { label: "Crimson", hex: "#dc2626" },
                        { label: "Emerald", hex: "#059669" },
                        { label: "Highlighter", hex: "#fde047" },
                      ].map((c) => (
                        <button
                          key={c.hex}
                          type="button"
                          onClick={() => {
                            setPenColor(c.hex);
                            setIsEraser(false);
                          }}
                          className={`w-6 h-6 rounded-full border transition-transform cursor-pointer ${
                            penColor === c.hex && !isEraser
                              ? "scale-110 ring-2 ring-[var(--color-accent)]"
                              : "border-gray-300 hover:scale-105"
                          }`}
                          style={{ backgroundColor: c.hex }}
                          title={c.label}
                        />
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <label className="flex items-center gap-1.5 text-[var(--text-muted)] font-medium">
                      <span>Size</span>
                      <input
                        type="range"
                        min="1"
                        max="12"
                        value={penWidth}
                        onChange={(e) => setPenWidth(Number(e.target.value))}
                        className="w-16 sm:w-20 accent-[var(--color-accent)] cursor-pointer"
                      />
                    </label>

                    <button
                      type="button"
                      onClick={() => setIsEraser((v) => !v)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-medium transition cursor-pointer whitespace-nowrap ${
                        isEraser
                          ? "bg-amber-100 border-amber-400 text-amber-900"
                          : "border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[var(--color-accent)]"
                      }`}
                    >
                      <Eraser className="w-3.5 h-3.5" />
                      <span>{isEraser ? "Eraser On" : "Eraser"}</span>
                    </button>

                    <button
                      type="button"
                      disabled={!canUndo}
                      onClick={handleUndoStroke}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-xs font-medium text-[var(--text-primary)] hover:border-[var(--color-accent)] disabled:opacity-40 cursor-pointer whitespace-nowrap"
                    >
                      <Undo2 className="w-3.5 h-3.5" />
                      <span>Undo</span>
                    </button>

                    <select
                      value={paperStyle}
                      onChange={(e) => setPaperStyle(e.target.value as "lined" | "grid" | "blank")}
                      className="px-2.5 py-1 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-xs font-medium cursor-pointer"
                    >
                      <option value="lined">Lined Paper</option>
                      <option value="grid">Grid Paper</option>
                      <option value="blank">Blank Sheet</option>
                    </select>

                    <button
                      type="button"
                      onClick={handleDownloadSketchPng}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-xs font-medium text-[var(--text-primary)] hover:border-[var(--color-accent)] cursor-pointer whitespace-nowrap"
                      title="Save handwritten page as PNG"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>PNG</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleClearCanvas}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-red-200 bg-red-50 text-xs font-medium text-red-700 hover:bg-red-100 transition cursor-pointer whitespace-nowrap"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Clear</span>
                    </button>
                  </div>
                </div>

                {/* Drawing Canvas (Optimized for Lenovo Tab 11 Active Stylus) */}
                <div
                  ref={canvasWrapRef}
                  style={paperBackgroundStyle}
                  className="flex-1 relative cursor-crosshair w-full min-h-[460px]"
                >
                  <canvas
                    ref={canvasRef}
                    onPointerDown={handlePointerDown}
                    onPointerMove={handlePointerMove}
                    onPointerUp={handlePointerUp}
                    onPointerCancel={handlePointerUp}
                    className="absolute inset-0 w-full h-full touch-none select-none"
                  />
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-xs text-[var(--text-muted)] space-y-3">
            <PenTool className="w-8 h-8 text-[var(--color-accent)] opacity-60" />
            <p>Create your first note to type or write with your Lenovo Tab 11 pen.</p>
            <button
              type="button"
              onClick={handleCreateNew}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--color-accent)] text-white text-xs font-semibold hover:brightness-110 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              New Scribe Note
            </button>
          </div>
        )}
      </main>
    </div>
  );
};
