import React, { useState, useEffect, useRef } from "react";
import {
  FileText,
  Sparkles,
  Save,
  Plus,
  Trash2,
  BookOpen,
  Calendar,
  CheckCircle2,
  Copy,
  Download,
  Share2,
  Search,
  PenTool,
  Clock,
  Layers,
  Eraser,
  RotateCcw,
  Palette,
  Type,
} from "lucide-react";
import type { CourseId, CourseResourceKind, SpecificTermPeriod, UserProfile } from "../types";
import { getAllCourses, getAllTerms, getCourseMeta, getTermMeta } from "../data/seedData";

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
  onSendToNotebook: (title: string, content: string) => void;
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

  const [activeNoteId, setActiveNoteId] = useState<string>(
    notes[0]?.id || ""
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [summarizing, setSummarizing] = useState(false);
  const [editorMode, setEditorMode] = useState<"text" | "canvas">("text");

  const activeNote =
    notes.find((n) => n.id === activeNoteId) || notes[0] || null;

  const [titleInput, setTitleInput] = useState(activeNote?.title || "");
  const [courseInput, setCourseInput] = useState<CourseId>(activeNote?.courseId || courses[0]?.id || "biomedical");
  const [termInput, setTermInput] = useState<SpecificTermPeriod>(activeNote?.termPeriod || "Sem 5");
  const [kindInput, setKindInput] = useState<CourseResourceKind>(activeNote?.kind || "lecture_notes");
  const [contentInput, setContentInput] = useState(activeNote?.content || "");
  const [canvasDataUrl, setCanvasDataUrl] = useState<string>(activeNote?.canvasDataUrl || "");

  // Pen / Stylus Canvas state
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [penColor, setPenColor] = useState("#1e293b"); // dark slate / ink
  const [penWidth, setPenWidth] = useState(3);
  const [isEraser, setIsEraser] = useState(false);
  const [paperStyle, setPaperStyle] = useState<"lined" | "grid" | "blank">("lined");

  useEffect(() => {
    if (activeNote) {
      setTitleInput(activeNote.title);
      setCourseInput(activeNote.courseId);
      setTermInput(activeNote.termPeriod);
      setKindInput(activeNote.kind || "lecture_notes");
      setContentInput(activeNote.content);
      setCanvasDataUrl(activeNote.canvasDataUrl || "");
    }
  }, [activeNoteId]);

  // Load existing canvas drawing when switching to canvas mode or note
  useEffect(() => {
    if (editorMode === "canvas" && canvasRef.current) {
      const canvas = canvasRef.current;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      
      // Match canvas display size to backing store
      const rect = canvas.getBoundingClientRect();
      if (canvas.width !== rect.width || canvas.height !== rect.height) {
        canvas.width = rect.width || 800;
        canvas.height = rect.height || 600;
      }

      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      if (activeNote?.canvasDataUrl) {
        const img = new Image();
        img.onload = () => {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0);
        };
        img.src = activeNote.canvasDataUrl;
      } else {
        redrawCanvasBackground(ctx, canvas.width, canvas.height, paperStyle);
      }
    }
  }, [editorMode, activeNoteId, paperStyle]);

  const redrawCanvasBackground = (ctx: CanvasRenderingContext2D, width: number, height: number, style: "lined" | "grid" | "blank") => {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);

    if (style === "lined") {
      ctx.strokeStyle = "#e2e8f0";
      ctx.lineWidth = 1;
      const step = 32;
      for (let y = step; y < height; y += step) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }
    } else if (style === "grid") {
      ctx.strokeStyle = "#f1f5f9";
      ctx.lineWidth = 1;
      const step = 28;
      for (let x = step; x < width; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }
      for (let y = step; y < height; y += step) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }
    }
  };

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg(null), 3500);
  };

  const handleCreateNew = () => {
    const id = `scribe-${Date.now()}`;
    const newNote: ScribeNote = {
      id,
      title: "New Lecture Scribe & Pen Note",
      courseId: courses[0]?.id || "biomedical",
      termPeriod: "Sem 5",
      kind: "lecture_notes",
      content: `# Lecture Title\n\n## Core Concepts\n- \n\n## Clinical Pearls & Examination Traps\n- \n`,
      updatedAt: Date.now(),
    };
    onSaveNotes([newNote, ...notes]);
    setActiveNoteId(id);
    showToast("Created new scribe note");
  };

  const handleSaveActive = () => {
    if (!activeNote) return;
    let updatedCanvas = canvasDataUrl;
    if (canvasRef.current) {
      updatedCanvas = canvasRef.current.toDataURL("image/png");
      setCanvasDataUrl(updatedCanvas);
    }

    const updated = notes.map((n) =>
      n.id === activeNote.id
        ? {
            ...n,
            title: titleInput.trim() || "Untitled Note",
            courseId: courseInput,
            termPeriod: termInput,
            kind: kindInput,
            content: contentInput,
            canvasDataUrl: updatedCanvas,
            updatedAt: Date.now(),
          }
        : n
    );
    onSaveNotes(updated);
    showToast("Changes saved successfully");
  };

  const handleDeleteActive = (id: string) => {
    const next = notes.filter((n) => n.id !== id);
    onSaveNotes(next);
    if (activeNoteId === id && next.length > 0) {
      setActiveNoteId(next[0].id);
    }
    showToast("Deleted scribe note");
  };

  // Stylus / Pen Drawing Handlers (Optimized with Palm Rejection & Pressure Smoothing for Lenovo Tab 11)
  const lastPointRef = useRef<{ x: number; y: number; pressure: number } | null>(null);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType === "touch") return; // Palm rejection for touch inputs

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const pressure = e.pressure > 0 ? e.pressure : 0.5;
    setIsDrawing(true);

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    lastPointRef.current = { x, y, pressure };

    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.strokeStyle = isEraser ? "#ffffff" : penColor;
    ctx.lineWidth = isEraser ? penWidth * 6 : Math.max(1, penWidth * pressure);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    if (e.pointerType === "touch") return; // Palm rejection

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

    ctx.quadraticCurveTo(last.x, last.y, midX, midY);
    ctx.strokeStyle = isEraser ? "#ffffff" : penColor;
    ctx.lineWidth = isEraser ? penWidth * 6 : Math.max(1, penWidth * smoothedPressure);
    ctx.stroke();

    lastPointRef.current = { x, y, pressure: smoothedPressure };
  };

  const handlePointerUp = () => {
    if (!isDrawing) return;
    setIsDrawing(false);
    lastPointRef.current = null;
    if (canvasRef.current) {
      setCanvasDataUrl(canvasRef.current.toDataURL("image/png"));
      handleSaveActive();
    }
  };

  const handleClearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    redrawCanvasBackground(ctx, canvas.width, canvas.height, paperStyle);
    setCanvasDataUrl(canvas.toDataURL("image/png"));
    handleSaveActive();
    showToast("Cleared canvas sketch");
  };

  const handleAutoSummarize = async () => {
    if (!contentInput.trim() && !canvasDataUrl) {
      showToast("Add note text or drawings for AI summarization.");
      return;
    }
    if (!navigator.onLine) {
      showToast("Check connection for AI summarization.");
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
          content: (contentInput + "\n[Includes Handwritten Stylus Annotations]").slice(0, 20000),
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
      handleSaveActive();
      showToast("Scribe note enriched with AI summary & pearls!");
    } catch (err: any) {
      showToast(err?.message || "AI summary failed");
    } finally {
      setSummarizing(false);
    }
  };

  const filteredNotes = notes.filter((n) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      n.title.toLowerCase().includes(q) ||
      n.content.toLowerCase().includes(q)
    );
  });

  return (
    <div className="flex-1 flex flex-col lg:flex-row h-full bg-[var(--bg-canvas)] text-[var(--text-primary)] overflow-hidden relative">
      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl bg-[var(--color-accent)] text-white text-xs font-semibold shadow-lg flex items-center gap-2 animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Left Sidebar: Notes Index */}
      <aside className="w-full lg:w-80 shrink-0 border-b lg:border-b-0 lg:border-r border-[var(--border-dim)] bg-[var(--bg-surface)] flex flex-col h-full overflow-hidden">
        <div className="p-4 border-b border-[var(--border-dim)] space-y-3 shrink-0">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-xl bg-[var(--color-accent-soft)] text-[var(--color-accent)] flex items-center justify-center">
                <PenTool className="w-4 h-4" />
              </div>
              <h2 className="font-display text-sm font-semibold">
                Live Scribing Lab
              </h2>
            </div>
            <button
              type="button"
              onClick={handleCreateNew}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[var(--color-accent)] text-white text-xs font-medium hover:brightness-110 transition-all cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              New Note
            </button>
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
            <div className="p-6 text-center text-xs text-[var(--text-muted)]">
              No scribe notes yet. Click &ldquo;New Note&rdquo; above to start scribing or sketching with your tablet pen!
            </div>
          ) : (
            filteredNotes.map((n) => {
              const isSelected = n.id === activeNoteId;
              const meta = getCourseMeta(n.courseId, profile);
              return (
                <div
                  key={n.id}
                  onClick={() => setActiveNoteId(n.id)}
                  role="button"
                  tabIndex={0}
                  className={`group p-3 rounded-xl border cursor-pointer transition-all space-y-1 ${
                    isSelected
                      ? "bg-[var(--color-accent-soft)] border-[var(--color-accent)] shadow-xs"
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
                      className="opacity-0 group-hover:opacity-100 p-1 text-[var(--text-muted)] hover:text-red-600 transition-opacity cursor-pointer"
                      title="Delete note"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                  <h3 className="font-display text-xs font-semibold text-[var(--text-primary)] truncate">
                    {n.title || "Untitled Note"}
                  </h3>
                  <p className="text-[10px] text-[var(--text-muted)] line-clamp-1">
                    {n.content.replace(/#+/g, "").trim() || (n.canvasDataUrl ? "Handwritten sketch note" : "Empty note...")}
                  </p>
                </div>
              );
            })
          )}
        </div>
      </aside>

      {/* Right Main Editor */}
      <main className="flex-1 flex flex-col h-full overflow-hidden bg-[var(--bg-canvas)]">
        {activeNote ? (
          <div className="flex-1 flex flex-col h-full overflow-y-auto p-4 sm:p-6 space-y-4 max-w-5xl mx-auto w-full">
            {/* Top Toolbar */}
            <div className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-xs">
              <div className="flex flex-wrap items-center gap-2.5 flex-1">
                <input
                  type="text"
                  value={titleInput}
                  onChange={(e) => setTitleInput(e.target.value)}
                  placeholder="Lecture Title..."
                  className="font-display text-base sm:text-lg font-bold bg-transparent outline-none border-b border-transparent focus:border-[var(--color-accent)] text-[var(--text-primary)] flex-1 min-w-[200px]"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <select
                  value={courseInput}
                  onChange={(e) => setCourseInput(e.target.value as CourseId)}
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
                  onChange={(e) => setTermInput(e.target.value)}
                  className="px-2.5 py-1.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-xs font-medium"
                >
                  {terms.map((t) => (
                    <option key={t.id} value={t.short}>
                      {t.short}
                    </option>
                  ))}
                </select>

                {/* Mode Switcher: Text vs Canvas */}
                <div className="inline-flex rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] p-0.5">
                  <button
                    type="button"
                    onClick={() => setEditorMode("text")}
                    className={`inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-medium transition cursor-pointer ${
                      editorMode === "text"
                        ? "bg-[var(--color-accent)] text-white shadow-xs"
                        : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    <Type className="w-3.5 h-3.5" />
                    <span>Text</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditorMode("canvas")}
                    className={`inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-medium transition cursor-pointer ${
                      editorMode === "canvas"
                        ? "bg-[var(--color-accent)] text-white shadow-xs"
                        : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    <PenTool className="w-3.5 h-3.5" />
                    <span>Pen / Stylus</span>
                  </button>
                </div>

                <button
                  type="button"
                  disabled={summarizing}
                  onClick={() => void handleAutoSummarize()}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-[var(--border-bright)] bg-[var(--bg-elevated)] text-xs font-semibold text-[var(--color-accent)] hover:border-[var(--color-accent)] transition-colors cursor-pointer disabled:opacity-50"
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
                    onSaveToVaultOrCourse(titleInput, contentInput, courseInput, termInput, kindInput);
                    showToast("Saved note into Course Vault & Library!");
                  }}
                  className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-[var(--color-accent)] text-white text-xs font-semibold hover:brightness-110 transition-all cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  Save Note
                </button>

                <button
                  type="button"
                  onClick={() => {
                    handleSaveActive();
                    onSendToNotebook(titleInput, contentInput);
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--color-accent)] cursor-pointer"
                  title="Send directly into Study Chat as an active source"
                >
                  <BookOpen className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                  Study Chat
                </button>
              </div>
            </div>

            {/* Editor Area: Text vs Stylus Canvas */}
            {editorMode === "text" ? (
              <div className="flex-1 flex flex-col rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-4 sm:p-6 shadow-xs min-h-[480px]">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-[var(--border-dim)] text-xs text-[var(--text-muted)]">
                  <span>Free-Note Scribing Canvas · Markdown &amp; Pearls supported</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setContentInput((prev) => `${prev}\n\n## Clinical Pearls\n- `);
                      }}
                      className="hover:text-[var(--text-primary)] font-medium cursor-pointer"
                    >
                      + Pearl Header
                    </button>
                    <span>·</span>
                    <button
                      type="button"
                      onClick={() => {
                        setContentInput((prev) => `${prev}\n\n## High-Yield Examiner Traps\n- `);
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
                    setContentInput(e.target.value);
                    handleSaveActive();
                  }}
                  placeholder="Type your lecture notes, ward round pearls, or tutorial observations here in real-time..."
                  className="flex-1 w-full bg-transparent resize-none outline-none font-mono text-xs sm:text-sm leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                />
              </div>
            ) : (
              <div className="flex-1 flex flex-col rounded-2xl border border-[var(--border-dim)] bg-white shadow-xs overflow-hidden min-h-[520px]">
                {/* Stylus / Pen Toolbar */}
                <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-[var(--bg-surface)] border-b border-[var(--border-dim)] text-xs">
                  <div className="flex items-center gap-3">
                    <span className="font-semibold text-[var(--text-secondary)]">Stylus Pen / Tablet Mode</span>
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

                  <div className="flex flex-wrap items-center gap-3">
                    <label className="flex items-center gap-1.5 text-[var(--text-secondary)] font-medium">
                      <span>Size:</span>
                      <input
                        type="range"
                        min="1"
                        max="12"
                        value={penWidth}
                        onChange={(e) => setPenWidth(Number(e.target.value))}
                        className="w-20 accent-[var(--color-accent)] cursor-pointer"
                      />
                    </label>

                    <button
                      type="button"
                      onClick={() => setIsEraser((v) => !v)}
                      className={`inline-flex items-center gap-1 px-3 py-1 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                        isEraser
                          ? "bg-amber-100 border-amber-400 text-amber-800"
                          : "border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[var(--color-accent)]"
                      }`}
                    >
                      <Eraser className="w-3.5 h-3.5" />
                      <span>{isEraser ? "Eraser Active" : "Eraser"}</span>
                    </button>

                    <select
                      value={paperStyle}
                      onChange={(e) => setPaperStyle(e.target.value as "lined" | "grid" | "blank")}
                      className="px-2.5 py-1 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-xs font-medium cursor-pointer"
                    >
                      <option value="lined">Lined Paper</option>
                      <option value="grid">Grid Paper</option>
                      <option value="blank">Blank Sheet</option>
                    </select>

                    <button
                      type="button"
                      onClick={handleClearCanvas}
                      className="inline-flex items-center gap-1 px-3 py-1 rounded-xl border border-red-200 bg-red-50 text-xs font-semibold text-red-700 hover:bg-red-100 transition cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Clear Canvas</span>
                    </button>
                  </div>
                </div>

                {/* Drawing Canvas (Optimized for Lenovo Tab 11 Active Stylus & Touch) */}
                <div className="flex-1 relative cursor-crosshair bg-white w-full h-[550px]">
                  <canvas
                    ref={canvasRef}
                    onPointerDown={handlePointerDown}
                    onPointerMove={handlePointerMove}
                    onPointerUp={handlePointerUp}
                    onPointerLeave={handlePointerUp}
                    className="absolute inset-0 w-full h-full touch-none select-none"
                  />
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-xs text-[var(--text-muted)] space-y-3">
            <PenTool className="w-8 h-8 text-[var(--color-accent)] opacity-60" />
            <p>Select a scribe note from the sidebar or click &ldquo;New Note&rdquo; to begin scribing.</p>
          </div>
        )}
      </main>
    </div>
  );
};
