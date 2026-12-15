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

  const activeNote =
    notes.find((n) => n.id === activeNoteId) || notes[0] || null;

  const [titleInput, setTitleInput] = useState(activeNote?.title || "");
  const [courseInput, setCourseInput] = useState<CourseId>(activeNote?.courseId || courses[0]?.id || "biomedical");
  const [termInput, setTermInput] = useState<SpecificTermPeriod>(activeNote?.termPeriod || "Sem 5");
  const [kindInput, setKindInput] = useState<CourseResourceKind>(activeNote?.kind || "lecture_notes");
  const [contentInput, setContentInput] = useState(activeNote?.content || "");

  useEffect(() => {
    if (activeNote) {
      setTitleInput(activeNote.title);
      setCourseInput(activeNote.courseId);
      setTermInput(activeNote.termPeriod);
      setKindInput(activeNote.kind || "lecture_notes");
      setContentInput(activeNote.content);
    }
  }, [activeNoteId]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg(null), 3500);
  };

  const handleCreateNew = () => {
    const id = `scribe-${Date.now()}`;
    const newNote: ScribeNote = {
      id,
      title: "New Lecture Scribe Note",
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
    const updated = notes.map((n) =>
      n.id === activeNote.id
        ? {
            ...n,
            title: titleInput.trim() || "Untitled Note",
            courseId: courseInput,
            termPeriod: termInput,
            kind: kindInput,
            content: contentInput,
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

  const handleAutoSummarize = async () => {
    if (!contentInput.trim() || !navigator.onLine) {
      showToast("Add note text and check connection for AI summarization.");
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
          content: contentInput.slice(0, 20000),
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
              placeholder="Search scribe notes..."
              className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-xs outline-none focus:border-[var(--color-accent)]"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {filteredNotes.length === 0 ? (
            <div className="p-6 text-center text-xs text-[var(--text-muted)]">
              No scribe notes yet. Click &ldquo;New Note&rdquo; above to start typing lecture notes in real time!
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
                    {n.content.replace(/#+/g, "").trim() || "Empty note..."}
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

            {/* Markdown / Live Typing Area */}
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
