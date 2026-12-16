import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Calendar,
  CalendarClock,
  CalendarPlus,
  CheckCircle2,
  Circle,
  Download,
  FileText,
  ListTodo,
  Loader2,
  LogOut,
  Plus,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import type { User } from "firebase/auth";
import type {
  ClinicalCase,
  ExamMilestone,
  ExamTrack,
  FlashcardDeck,
  NotebookSource,
  StudyTask,
  StudyTaskCategory,
  WeakSpotTopic,
} from "../types";
import {
  createCalendarStudyEvent,
  createGoogleTask,
  downloadStudyIcs,
  fetchGoogleTasks,
  fetchTodayCalendarEvents,
  getCachedToken,
  initWorkspaceAuth,
  isWorkspaceConfigured,
  signInWithGoogleWorkspace,
  signOutWorkspace,
  type GoogleCalendarEventItem,
  type GoogleTaskItem,
} from "../utils/googleWorkspace";
import { FileDropzone } from "./FileDropzone";
import { extractAnyFile } from "../utils/fileVault";


interface StudyPlannerProps {
  tasks: StudyTask[];
  exams: ExamMilestone[];
  sources: NotebookSource[];
  track: ExamTrack;
  decks?: FlashcardDeck[];
  cases?: ClinicalCase[];
  weakSpots?: WeakSpotTopic[];
  onAddTask: (task: Omit<StudyTask, "id">) => void;
  onToggleTask: (id: string) => void;
  onDeleteTask: (id: string) => void;
  onReplaceTasks: (tasks: Omit<StudyTask, "id">[]) => void;
  onMarkSynced: (id: string) => void;
  onAddExam: (exam: Omit<ExamMilestone, "id">) => void;
  onDeleteExam: (id: string) => void;
  onOpenTimetable?: () => void;
}

const CATEGORY_LABELS: Record<StudyTaskCategory, string> = {
  lecture_review: "Lecture Review",
  recall: "Active Recall",
  qbank: "Practice Questions",
  anatomy_lab: "3D & Histology Lab",
  rest: "Rest & Recharge",
};

function getDaysUntil(isoDate: string): number {
  const target = new Date(isoDate + "T00:00:00");
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.ceil(
    (target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
  );
}

export const StudyPlanner: React.FC<StudyPlannerProps> = ({
  tasks,
  exams,
  sources,
  track,
  decks = [],
  cases = [],
  weakSpots = [],
  onAddTask,
  onToggleTask,
  onDeleteTask,
  onReplaceTasks,
  onMarkSynced,
  onAddExam,
  onDeleteExam,
  onOpenTimetable,
}) => {
  // Upload Lecture Notes & Timetable Planner State
  const [showBuilder, setShowBuilder] = useState(false);
  const [timetableText, setTimetableText] = useState("");
  const [lectureNotesText, setLectureNotesText] = useState("");
  const [energyPref, setEnergyPref] = useState<"rested" | "steady" | "tired">(
    "steady"
  );
  const [planning, setPlanning] = useState(false);
  const [planError, setPlanError] = useState<string | null>(null);
  const [buddyNote, setBuddyNote] = useState<string | null>(
    "Small steady steps beat marathon cramming. Pick one task below whenever you have a free pocket of focus."
  );

  // Quick add manual task
  const [quickTitle, setQuickTitle] = useState("");
  const [quickTime, setQuickTime] = useState("18:00");
  const [quickDuration, setQuickDuration] = useState(30);

  // Add exam
  const [showAddExam, setShowAddExam] = useState(false);
  const [examName, setExamName] = useState("");
  const [examDate, setExamDate] = useState("");

  // Google Workspace Auth & Data
  const [workspaceUser, setWorkspaceUser] = useState<User | null>(null);
  const [calEvents, setCalEvents] = useState<GoogleCalendarEventItem[]>([]);
  const [googleTasks, setGoogleTasks] = useState<GoogleTaskItem[]>([]);
  const [wsLoading, setWsLoading] = useState(false);
  const [wsError, setWsError] = useState<string | null>(null);

  // Task filter ("all" | "pending") & category filter
  const [taskFilter, setTaskFilter] = useState<"all" | "pending">("all");
  const [categoryFilter, setCategoryFilter] = useState<"all" | StudyTaskCategory>("all");

  // Explicit Confirmation Dialog before Calendar/Tasks mutation
  const [pendingSyncTask, setPendingSyncTask] = useState<{
    task: StudyTask;
    target: "calendar" | "tasks";
  } | null>(null);

  const timetableFileRef = useRef<HTMLInputElement>(null);
  const notesFileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!pendingSyncTask) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPendingSyncTask(null);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [pendingSyncTask]);

  useEffect(() => {
    return initWorkspaceAuth(
      (user, token) => {
        setWorkspaceUser(user);
        refreshWorkspaceData(token);
      },
      () => {
        setWorkspaceUser(null);
      }
    );
  }, []);

  const refreshWorkspaceData = async (token: string) => {
    setWsLoading(true);
    setWsError(null);
    try {
      const [events, gTasks] = await Promise.all([
        fetchTodayCalendarEvents(token),
        fetchGoogleTasks(token),
      ]);
      setCalEvents(events);
      setGoogleTasks(gTasks);
    } catch (err) {
      setWsError(
        err instanceof Error ? err.message : "Could not load Google data."
      );
    } finally {
      setWsLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setWsError(null);
    try {
      const res = await signInWithGoogleWorkspace();
      if (res) {
        setWorkspaceUser(res.user);
        await refreshWorkspaceData(res.accessToken);
      }
    } catch (err) {
      setWsError(
        err instanceof Error ? err.message : "Google sign-in cancelled."
      );
    }
  };

  const handleConfirmSync = async () => {
    if (!pendingSyncTask) return;
    const token = getCachedToken();
    if (!token) {
      setPendingSyncTask(null);
      return;
    }
    setWsLoading(true);
    try {
      if (pendingSyncTask.target === "calendar") {
        await createCalendarStudyEvent(token, pendingSyncTask.task);
      } else {
        await createGoogleTask(token, pendingSyncTask.task);
      }
      onMarkSynced(pendingSyncTask.task.id);
      await refreshWorkspaceData(token);
    } catch (err) {
      setWsError(err instanceof Error ? err.message : "Sync failed.");
    } finally {
      setWsLoading(false);
      setPendingSyncTask(null);
    }
  };

  const handleReadFile = (
    e: React.ChangeEvent<HTMLInputElement>,
    setter: (val: string) => void
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setter(String(reader.result || "").slice(0, 20000));
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const handleUseNotebookSources = () => {
    const combined = sources
      .filter((s) => s.selected)
      .map((s) => `${s.title}:\n${s.content.slice(0, 1200)}`)
      .join("\n\n");
    setLectureNotesText(combined || "General med school review");
  };

  const handleGenerateSuggestions = async (e: React.FormEvent) => {
    e.preventDefault();
    setPlanning(true);
    setPlanError(null);
    try {
      const resp = await fetch("/api/ai/parse-schedule", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          timetableText,
          lectureNotesText,
          exams,
          energyPreference: energyPref,
          track,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || "Could not build suggestions.");

      if (Array.isArray(data.tasks)) {
        onReplaceTasks(
          data.tasks.map((t: Omit<StudyTask, "id" | "completed">) => ({
            ...t,
            completed: false,
          }))
        );
      }
      if (data.encouragementNote) {
        setBuddyNote(data.encouragementNote);
      }
      setShowBuilder(false);
    } catch (err) {
      setPlanError(
        err instanceof Error ? err.message : "Failed to parse schedule."
      );
    } finally {
      setPlanning(false);
    }
  };

  const handleQuickAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickTitle.trim()) return;
    onAddTask({
      title: quickTitle.trim(),
      category: "lecture_review",
      dayLabel: "Today",
      suggestedTime: quickTime,
      durationMinutes: Number(quickDuration) || 30,
      completed: false,
    });
    setQuickTitle("");
  };

  const doneCount = useMemo(
    () => tasks.filter((t) => t.completed).length,
    [tasks]
  );

  const pendingCount = tasks.length - doneCount;

  const visibleTasks = useMemo(
    () =>
      tasks.filter((t) => {
        if (taskFilter === "pending" && t.completed) return false;
        if (categoryFilter !== "all" && t.category !== categoryFilter) return false;
        return true;
      }),
    [tasks, taskFilter, categoryFilter]
  );

  const handleExportMarkdownPlan = () => {
    const lines: string[] = [
      `# Study Plan (${track.toUpperCase()})`,
      `Generated: ${new Date().toLocaleDateString()}`,
      "",
    ];
    if (exams.length > 0) {
      lines.push("## Exam Milestones");
      exams.forEach((ex) => {
        const d = getDaysUntil(ex.date);
        lines.push(`- **${ex.name}** — ${ex.date} (${d >= 0 ? `${d} days remaining` : "completed"})`);
      });
      lines.push("");
    }
    lines.push("## Scheduled Tasks");
    tasks.forEach((t) => {
      lines.push(
        `- [${t.completed ? "x" : " "}] **${t.dayLabel} ${t.suggestedTime}** (${t.durationMinutes}m · ${CATEGORY_LABELS[t.category]}) — ${t.title}`
      );
      if (t.gentleTip) {
        lines.push(`  - Note: ${t.gentleTip}`);
      }
    });
    const blob = new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `study-plan-${new Date().toISOString().slice(0, 10)}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleClearCompleted = () => {
    tasks.filter((t) => t.completed).forEach((t) => onDeleteTask(t.id));
  };

  const upcomingExams = useMemo(
    () =>
      exams
        .map((ex) => ({ ...ex, daysLeft: getDaysUntil(ex.date) }))
        .filter((ex) => ex.daysLeft >= 0)
        .sort((a, b) => a.daysLeft - b.daysLeft)
        .slice(0, 4),
    [exams]
  );

  const recallPacing = useMemo(() => {
    const now = Date.now();
    const dueCardsCount = decks.reduce(
      (sum, d) => sum + d.cards.filter((c) => c.nextReviewAt <= now).length,
      0
    );
    const unresolvedWeakCount = weakSpots.filter((w) => !w.resolved).length;
    const nearest = upcomingExams[0] || null;
    const horizon = nearest ? Math.min(14, Math.max(1, nearest.daysLeft)) : 7;
    const crunchBonus = nearest && nearest.daysLeft <= 7 ? 10 : 0;
    const recommendedCards = Math.min(
      80,
      Math.max(15, Math.ceil((dueCardsCount + unresolvedWeakCount * 2) / horizon) + crunchBonus)
    );
    const estimatedMinutes = Math.min(50, Math.max(15, Math.round(recommendedCards * 0.75)));
    const todayRecallScheduled = tasks.some(
      (t) => !t.completed && t.category === "recall" && t.dayLabel.toLowerCase() === "today"
    );
    return {
      dueCardsCount,
      unresolvedWeakCount,
      nearest,
      recommendedCards,
      estimatedMinutes,
      todayRecallScheduled,
    };
  }, [decks, weakSpots, upcomingExams, tasks]);

  const handleBuildCountdownPlan = () => {
    const nearest = upcomingExams[0];
    const spanDays = nearest ? Math.min(7, Math.max(2, nearest.daysLeft)) : 5;
    const dayLabelForOffset = (offset: number) =>
      offset === 0 ? "Today" : offset === 1 ? "Tomorrow" : `Day +${offset}`;
    const existingTitles = new Set(tasks.map((t) => t.title.toLowerCase().trim()));
    const candidates: Array<Omit<StudyTask, "id">> = [];
    const now = Date.now();

    // 1. Active weak spots -> targeted QBank/review blocks
    weakSpots
      .filter((w) => !w.resolved)
      .sort((a, b) => b.missCount - a.missCount)
      .slice(0, 4)
      .forEach((w, idx) => {
        candidates.push({
          title: `Weak Spot Drill: ${w.topic}`,
          category: "qbank",
          dayLabel: dayLabelForOffset(idx % spanDays),
          suggestedTime: idx % 2 === 0 ? "17:30" : "19:00",
          durationMinutes: 25,
          gentleTip: `Missed ${w.missCount}x — do 5 targeted SBA MCQs & review explanation.`,
          completed: false,
        });
      });

    // 2. Decks with due cards -> Active Recall sprints
    decks
      .map((d) => ({
        deck: d,
        dueCount: d.cards.filter((c) => c.nextReviewAt <= now).length,
      }))
      .filter((x) => x.dueCount > 0)
      .sort((a, b) => b.dueCount - a.dueCount)
      .slice(0, 4)
      .forEach(({ deck, dueCount }, idx) => {
        candidates.push({
          title: `Active Recall: ${deck.title} (${dueCount} due)`,
          category: "recall",
          dayLabel: dayLabelForOffset((idx + 1) % spanDays),
          suggestedTime: "08:30",
          durationMinutes: 20,
          gentleTip: "Keep momentum light with a 10-card gentle sprint first.",
          completed: false,
        });
      });

    // 3. Cases with unmastered learning objectives
    cases
      .map((c) => ({
        c,
        openLos: c.learningObjectives.filter((o) => !o.mastered),
      }))
      .filter((x) => x.openLos.length > 0)
      .slice(0, 4)
      .forEach(({ c, openLos }, idx) => {
        candidates.push({
          title: `Case Review: ${c.title} (${openLos.length} open LOs)`,
          category: "lecture_review",
          dayLabel: dayLabelForOffset(idx % spanDays),
          suggestedTime: "15:30",
          durationMinutes: 35,
          gentleTip: `Focus on: ${openLos[0]?.text.slice(0, 90)}`,
          completed: false,
        });
      });

    // Fallback if everything is empty
    if (candidates.length === 0) {
      candidates.push(
        {
          title: nearest
            ? `Mixed Revision Block for ${nearest.name}`
            : "Timed Mock Paper & Memo Review",
          category: "qbank",
          dayLabel: "Today",
          suggestedTime: "18:00",
          durationMinutes: 35,
          gentleTip: "Run a quick block in Tailored Exam Studio and flag tricky questions.",
          completed: false,
        },
        {
          title: "Calm Walk & Evening Memory Consolidation",
          category: "rest",
          dayLabel: "Tomorrow",
          suggestedTime: "20:00",
          durationMinutes: 20,
          gentleTip: "Sleep & recovery cement high-yield pathways.",
          completed: false,
        }
      );
    }

    const added = candidates.filter(
      (c) => !existingTitles.has(c.title.toLowerCase().trim())
    );
    if (added.length === 0) {
      setBuddyNote(
        "Your countdown revision blocks are already in your checklist—check off tasks as you go or clear completed items first."
      );
      return;
    }

    added.forEach((task) => onAddTask(task));
    setBuddyNote(
      nearest
        ? `Scheduled ${added.length} balanced revision blocks across the next ${spanDays} days leading into "${nearest.name}".`
        : `Scheduled ${added.length} balanced revision blocks from your due flashcards, weak spots, and cases.`
    );
  };

  return (
    <div className="flex-1 overflow-y-auto bg-[var(--bg-canvas)] text-[var(--text-primary)] px-4 sm:px-8 py-6">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Friendly Study Buddy Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-[var(--border-dim)]">
          <div className="space-y-1">
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[var(--text-primary)]">
              Study Buddy Planner & Tasks
            </h1>
            <p className="text-sm text-[var(--text-muted)]">
              <span className="font-mono tabular-nums font-medium text-[var(--color-accent)]">
                {doneCount}/{tasks.length}
              </span>{" "}
              tasks checked off today · Flexible suggestions built around your classes
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleBuildCountdownPlan}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-[var(--color-accent)]/35 bg-[var(--color-accent-soft)] text-[var(--color-accent)] text-sm font-semibold hover:brightness-95 transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              <CalendarClock className="w-4 h-4" />
              Auto-Build Countdown Plan
            </button>

            <button
              onClick={() => setShowBuilder((v) => !v)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--color-accent)] text-white text-sm font-medium hover:brightness-110 transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              Upload Timetable & Notes
            </button>

            {onOpenTimetable && (
              <button
                type="button"
                onClick={onOpenTimetable}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-surface)] text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Calendar className="w-4 h-4 text-[var(--color-accent)]" />
                Weekly Timetable
              </button>
            )}

            <button
              onClick={() => downloadStudyIcs(tasks)}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-surface)] text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-4 h-4 text-[var(--color-accent)]" />
              Export .ics Calendar
            </button>

            <button
              onClick={handleExportMarkdownPlan}
              disabled={tasks.length === 0}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-surface)] text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              <FileText className="w-4 h-4 text-[var(--color-accent)]" />
              Export .md Plan
            </button>
          </div>
        </div>

        {/* Compact Upcoming Exam Countdown Strip */}
        {upcomingExams.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {upcomingExams.map((ex) => (
              <div
                key={ex.id}
                className="rounded-xl border border-[var(--border-dim)] bg-[var(--bg-surface)] px-3.5 py-2.5 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[var(--text-primary)] truncate">
                    {ex.name}
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)]">
                    {ex.date}
                  </div>
                </div>
                <span
                  className={`text-xs font-mono font-bold tabular-nums whitespace-nowrap shrink-0 px-2 py-0.5 rounded-lg ${
                    ex.daysLeft <= 7
                      ? "bg-amber-500/15 text-amber-600 dark:text-amber-300"
                      : "bg-[var(--color-accent-soft)] text-[var(--color-accent)]"
                  }`}
                >
                  {ex.daysLeft === 0
                    ? "Today"
                    : ex.daysLeft === 1
                    ? "1d left"
                    : `${ex.daysLeft}d left`}
                </span>
              </div>
            ))}
          </div>
        )}

        {/* Adaptive Daily Active Recall Pacing Guidance */}
        {(recallPacing.nearest || recallPacing.dueCardsCount > 0 || recallPacing.unresolvedWeakCount > 0) && (
          <div className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="space-y-0.5">
              <div className="font-semibold text-[var(--text-primary)]">
                Adaptive Recall Pacing:{" "}
                <span className="font-mono tabular-nums text-[var(--color-accent)]">
                  {recallPacing.recommendedCards} cards/day (~{recallPacing.estimatedMinutes} min)
                </span>
              </div>
              <p className="text-[11px] text-[var(--text-muted)]">
                {recallPacing.nearest
                  ? `Tuned for ${recallPacing.nearest.name} (${recallPacing.nearest.daysLeft === 0 ? "today" : `${recallPacing.nearest.daysLeft}d left`}) · `
                  : ""}
                <span className="font-mono tabular-nums">{recallPacing.dueCardsCount}</span> due flashcards &middot;{" "}
                <span className="font-mono tabular-nums">{recallPacing.unresolvedWeakCount}</span> active weak spots
              </p>
            </div>
            {recallPacing.todayRecallScheduled ? (
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 whitespace-nowrap shrink-0">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Today&apos;s Recall Scheduled
              </span>
            ) : (
              <button
                type="button"
                onClick={() =>
                  onAddTask({
                    title: `Daily Adaptive Recall (${recallPacing.recommendedCards} cards)`,
                    category: "recall",
                    dayLabel: "Today",
                    suggestedTime: "08:30",
                    durationMinutes: recallPacing.estimatedMinutes,
                    gentleTip: recallPacing.nearest
                      ? `Countdown sprint for ${recallPacing.nearest.name}`
                      : "Clear due spaced-repetition queue & weak spots.",
                    completed: false,
                  })
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--color-accent)]/40 bg-[var(--color-accent-soft)] text-[var(--color-accent)] font-semibold hover:brightness-95 transition cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Today&apos;s Recall Block
              </button>
            )}
          </div>
        )}

        {/* Study Buddy Encouragement Banner */}
        {buddyNote && (
          <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-dim)] px-5 py-3.5 text-sm text-[var(--text-primary)] leading-relaxed">
            <span className="font-medium text-[var(--color-accent)]">
              Study Buddy Note:{" "}
            </span>
            {buddyNote}
          </div>
        )}

        {/* Upload Timetable & Lecture Notes Panel */}
        {showBuilder && (
          <form
            onSubmit={handleGenerateSuggestions}
            className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
                  Upload Your Timetable & Lecture Notes
                </h2>
                <p className="text-xs text-[var(--text-muted)]">
                  We&apos;ll suggest realistic study pockets, when to review what, and gentle task checklists.
                </p>
              </div>
              <button
                type="button"
                onClick={handleUseNotebookSources}
                className="text-xs font-medium text-[var(--color-accent)] hover:underline cursor-pointer"
              >
                Import from active Notebook sources
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-xs font-semibold block text-[var(--text-primary)]">
                  1. Class / Rotation Timetable (Drop File or Paste)
                </label>
                <FileDropzone
                  compact
                  title="Drop timetable (.txt, .csv, .ics, .md)"
                  subtitle="Extracts schedule directly into the planner"
                  onFilesSelected={async (files) => {
                    if (files.length > 0) {
                      const file = files[0];
                      const parsed = await extractAnyFile(file, { maxPdfPages: 10 });
                      setTimetableText((parsed.fullText || parsed.previewText).slice(0, 10000));
                    }
                  }}
                />
                <textarea
                  rows={4}
                  value={timetableText}
                  onChange={(e) => setTimetableText(e.target.value)}
                  placeholder="e.g., 09:00-11:00 Cardio Lecture, 13:00-15:00 Anatomy Lab, free after 15:30..."
                  className="w-full rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] p-3 text-xs outline-none focus:border-[var(--color-accent)]"
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-semibold block text-[var(--text-primary)]">
                  2. Lecture Notes / Topics to Cover (Drop File or Paste)
                </label>
                <FileDropzone
                  compact
                  title="Drop lecture notes or syllabus (.pdf, .docx, .txt)"
                  subtitle="Extracts topics into study block planner"
                  onFilesSelected={async (files) => {
                    if (files.length > 0) {
                      const file = files[0];
                      const parsed = await extractAnyFile(file, { maxPdfPages: 25 });
                      setLectureNotesText((parsed.fullText || parsed.previewText).slice(0, 12000));
                    }
                  }}
                />
                <textarea
                  rows={4}
                  value={lectureNotesText}
                  onChange={(e) => setLectureNotesText(e.target.value)}
                  placeholder="Paste today's lecture outline, slide summary, or topics you want to cover..."
                  className="w-full rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] p-3 text-xs outline-none focus:border-[var(--color-accent)]"
                />
              </div>
            </div>


            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs">
                <span className="text-[var(--text-muted)]">
                  How are you feeling today?
                </span>
                <select
                  value={energyPref}
                  onChange={(e) =>
                    setEnergyPref(
                      e.target.value as "rested" | "steady" | "tired"
                    )
                  }
                  className="px-2.5 py-1.5 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                >
                  <option value="rested">Fresh & Rested</option>
                  <option value="steady">Steady Pace</option>
                  <option value="tired">Low Battery / Post-Clinic</option>
                </select>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowBuilder(false)}
                  className="px-3.5 py-2 rounded-xl text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={planning}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--color-accent)] text-white text-xs font-medium disabled:opacity-60 cursor-pointer"
                >
                  {planning && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  {planning ? "Building Gentle Plan..." : "Suggest Study Plan"}
                </button>
              </div>
            </div>

            {planError && (
              <p className="text-xs text-red-600 dark:text-red-400">
                {planError}
              </p>
            )}
          </form>
        )}

        {/* Main 2-Column Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left 7 cols: Gentle Task Completer Checklist */}
          <div className="lg:col-span-7 space-y-4">
            {/* Quick Add Task Bar */}
            <form
              onSubmit={handleQuickAdd}
              className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-3 flex flex-wrap sm:flex-nowrap items-center gap-2"
            >
              <input
                type="text"
                value={quickTitle}
                onChange={(e) => setQuickTitle(e.target.value)}
                placeholder="Add a quick study task..."
                className="flex-1 min-w-[180px] px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-sm outline-none focus:border-[var(--color-accent)]"
              />
              <input
                type="time"
                value={quickTime}
                onChange={(e) => setQuickTime(e.target.value)}
                className="px-2.5 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-[var(--text-primary)] text-xs font-mono tabular-nums"
              />
              <input
                type="number"
                min={10}
                max={180}
                step={5}
                value={quickDuration}
                onChange={(e) => setQuickDuration(Number(e.target.value))}
                className="w-16 px-2.5 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-[var(--text-primary)] text-xs font-mono tabular-nums"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-[var(--color-accent)] hover:brightness-110 text-white text-xs font-medium whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add
              </button>
            </form>

            {/* Task List Toolbar */}
            {tasks.length > 0 && (
              <div className="space-y-2 px-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
                    <span className="font-mono tabular-nums font-medium text-[var(--text-primary)]">
                      {pendingCount} pending
                    </span>
                    {doneCount > 0 && (
                      <span>· {doneCount} completed</span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="inline-flex rounded-xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-0.5 text-xs">
                      <button
                        type="button"
                        onClick={() => setTaskFilter("all")}
                        className={`px-2.5 py-1 rounded-lg font-medium transition-colors cursor-pointer whitespace-nowrap ${
                          taskFilter === "all"
                            ? "bg-[var(--color-accent)] text-white"
                            : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                        }`}
                      >
                        All ({tasks.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setTaskFilter("pending")}
                        className={`px-2.5 py-1 rounded-lg font-medium transition-colors cursor-pointer whitespace-nowrap ${
                          taskFilter === "pending"
                            ? "bg-[var(--color-accent)] text-white"
                            : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                        }`}
                      >
                        Pending ({pendingCount})
                      </button>
                    </div>

                    {doneCount > 0 && (
                      <button
                        type="button"
                        onClick={handleClearCompleted}
                        className="px-2.5 py-1 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-muted)] hover:text-red-600 dark:hover:text-red-400 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        Clear completed
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setCategoryFilter("all")}
                    className={`px-2.5 py-1 rounded-lg border font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      categoryFilter === "all"
                        ? "border-[var(--color-accent)] bg-[var(--color-accent-soft)] text-[var(--color-accent)]"
                        : "border-[var(--border-dim)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    All Categories
                  </button>
                  {(Object.keys(CATEGORY_LABELS) as StudyTaskCategory[]).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategoryFilter(cat)}
                      className={`px-2.5 py-1 rounded-lg border font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        categoryFilter === cat
                          ? "border-[var(--color-accent)] bg-[var(--color-accent-soft)] text-[var(--color-accent)]"
                          : "border-[var(--border-dim)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      {CATEGORY_LABELS[cat]}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Task List */}
            <div className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] divide-y divide-[var(--border-dim)]">
              {tasks.length === 0 ? (
                <div className="p-8 text-center text-sm text-[var(--text-muted)]">
                  No study tasks yet. Upload your timetable above or add a light task!
                </div>
              ) : visibleTasks.length === 0 ? (
                <div className="p-8 text-center space-y-2">
                  <p className="text-sm text-[var(--text-muted)]">
                    All caught up! Everything on your list is checked off.
                  </p>
                  <button
                    type="button"
                    onClick={() => setTaskFilter("all")}
                    className="text-xs font-medium text-[var(--color-accent)] hover:underline cursor-pointer"
                  >
                    Show completed tasks
                  </button>
                </div>
              ) : (
                visibleTasks.map((task) => (
                  <div
                    key={task.id}
                    className={`p-4 flex items-start justify-between gap-3 transition-colors ${
                      task.completed ? "opacity-65 bg-[var(--bg-elevated)]" : ""
                    }`}
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <button
                        onClick={() => onToggleTask(task.id)}
                        aria-label="Toggle task completion"
                        className="mt-0.5 text-[var(--color-accent)] shrink-0 cursor-pointer"
                      >
                        {task.completed ? (
                          <CheckCircle2 className="w-5 h-5" />
                        ) : (
                          <Circle className="w-5 h-5 text-[var(--text-muted)]" />
                        )}
                      </button>

                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                          <span className="font-mono tabular-nums text-[var(--text-primary)] font-medium">
                            {task.dayLabel} · {task.suggestedTime}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {task.durationMinutes} min
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{CATEGORY_LABELS[task.category]}</span>
                        </div>

                        <p
                          className={`text-sm sm:text-[15px] font-medium ${
                            task.completed
                              ? "line-through text-[var(--text-muted)]"
                              : "text-[var(--text-primary)]"
                          }`}
                        >
                          {task.title}
                        </p>

                        {task.gentleTip && (
                          <p className="text-xs text-[var(--text-muted)]">
                            {task.gentleTip}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {workspaceUser && !task.completed && (
                        <>
                          <button
                            onClick={() =>
                              setPendingSyncTask({ task, target: "calendar" })
                            }
                            title="Add to Google Calendar"
                            className="p-1.5 rounded-lg text-[var(--color-accent)] hover:bg-[var(--bg-elevated)] cursor-pointer"
                          >
                            <CalendarPlus className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() =>
                              setPendingSyncTask({ task, target: "tasks" })
                            }
                            title="Add to Google Tasks"
                            className="p-1.5 rounded-lg text-[var(--color-accent)] hover:bg-[var(--bg-elevated)] cursor-pointer"
                          >
                            <ListTodo className="w-4 h-4" />
                          </button>
                        </>
                      )}
                      <button
                        onClick={() => onDeleteTask(task.id)}
                        aria-label="Delete task"
                        className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Right 5 cols: Google Calendar & Tasks + Exam Goals */}
          <div className="lg:col-span-5 space-y-5">
            {/* Google Calendar & Tasks Integration Card */}
            <div className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-[var(--color-accent)]" />
                  <h2 className="font-display text-base font-semibold">
                    Google Calendar & Tasks
                  </h2>
                </div>
                {workspaceUser && (
                  <button
                    onClick={() => {
                      signOutWorkspace();
                      setWorkspaceUser(null);
                    }}
                    className="inline-flex items-center gap-1 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Sign out
                  </button>
                )}
              </div>

              {!workspaceUser ? (
                <div className="space-y-3">
                  <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                    Connect your Google account to view today&apos;s calendar events and send suggested study tasks straight to Google Calendar & Google Tasks.
                  </p>

                  {isWorkspaceConfigured ? (
                    <button
                      onClick={handleGoogleSignIn}
                      className="inline-flex items-center gap-3 px-4 py-2.5 rounded-full border border-[#747775] bg-white text-[#1F1F1F] text-sm font-medium hover:bg-[#F8FAFD] transition-colors cursor-pointer"
                    >
                      <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
                        <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                        <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                        <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                        <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                      </svg>
                      Sign in with Google
                    </button>
                  ) : (
                    <div className="rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] p-3 text-xs text-[var(--text-muted)] leading-relaxed">
                      Accept the Google Calendar & Tasks card in the workspace prompt to enable live Google sign-in, or use <strong>Export .ics Calendar</strong> above right away!
                    </div>
                  )}

                  {wsError && (
                    <p className="text-xs text-red-600 dark:text-red-400">
                      {wsError}
                    </p>
                  )}
                </div>
              ) : (
                <div className="space-y-4">
                  <p className="text-xs text-[var(--text-muted)]">
                    Signed in as {workspaceUser.email}
                  </p>

                  {wsLoading && (
                    <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Syncing with Google...
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-[var(--text-primary)]">
                        Today&apos;s Google Calendar ({calEvents.length})
                      </p>
                      {calEvents.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            const formatted = calEvents
                              .map((ev) => `${ev.start} – ${ev.end}: ${ev.summary}`)
                              .join("\n");
                            setTimetableText(formatted);
                            setShowBuilder(true);
                          }}
                          className="text-[11px] font-medium text-[var(--color-accent)] hover:underline cursor-pointer"
                        >
                          Plan around these
                        </button>
                      )}
                    </div>
                    {calEvents.length === 0 ? (
                      <p className="text-xs text-[var(--text-muted)]">No events scheduled today.</p>
                    ) : (
                      <ul className="space-y-1 text-xs text-[var(--text-muted)]">
                        {calEvents.slice(0, 5).map((ev) => (
                          <li key={ev.id} className="truncate">
                            · {ev.summary}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="space-y-1.5 pt-2 border-t border-[var(--border-dim)]">
                    <p className="text-xs font-semibold text-[var(--text-primary)]">
                      Google Tasks ({googleTasks.length})
                    </p>
                    {googleTasks.length === 0 ? (
                      <p className="text-xs text-[var(--text-muted)]">No Google Tasks found.</p>
                    ) : (
                      <ul className="space-y-1 text-xs text-[var(--text-muted)]">
                        {googleTasks.slice(0, 5).map((gt) => (
                          <li key={gt.id} className="truncate">
                            {gt.status === "completed" ? "✓" : "○"} {gt.title}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Goal Milestones */}
            <div className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-semibold">
                  Upcoming Goals
                </h2>
                <button
                  onClick={() => setShowAddExam((v) => !v)}
                  className="text-xs font-medium text-[var(--color-accent)] cursor-pointer"
                >
                  {showAddExam ? "Close" : "+ Add Goal"}
                </button>
              </div>

              {showAddExam && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!examName.trim() || !examDate) return;
                    onAddExam({ name: examName.trim(), date: examDate, track });
                    setExamName("");
                    setExamDate("");
                    setShowAddExam(false);
                  }}
                  className="space-y-2 pt-2 border-t border-[var(--border-dim)]"
                >
                  <input
                    type="text"
                    required
                    value={examName}
                    onChange={(e) => setExamName(e.target.value)}
                    placeholder="e.g., Anatomy Practical"
                    className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-[var(--text-primary)] text-xs"
                  />
                  <div className="flex gap-2">
                    <input
                      type="date"
                      required
                      value={examDate}
                      onChange={(e) => setExamDate(e.target.value)}
                      className="flex-1 px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-[var(--text-primary)] text-xs font-mono"
                    />
                    <button
                      type="submit"
                      className="px-3.5 py-2 rounded-xl bg-[var(--color-accent)] hover:brightness-110 text-white text-xs font-medium cursor-pointer"
                    >
                      Save
                    </button>
                  </div>
                </form>
              )}

              <div className="divide-y divide-[var(--border-dim)]">
                {exams.map((exam) => {
                  const days = getDaysUntil(exam.date);
                  return (
                    <div
                      key={exam.id}
                      className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-2"
                    >
                      <span className="text-sm font-medium truncate">
                        {exam.name}
                      </span>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono text-xs tabular-nums text-[var(--color-accent)]">
                          {days >= 0 ? `${days}d away` : "Completed"}
                        </span>
                        <button
                          onClick={() => onDeleteExam(exam.id)}
                          aria-label="Remove goal"
                          className="p-1 text-[var(--text-muted)] hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Explicit Confirmation Modal Before Workspace Mutation */}
      {pendingSyncTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] text-[var(--text-primary)] p-6 space-y-4">
            <h3 className="font-display text-lg font-semibold">
              {pendingSyncTask.target === "calendar"
                ? "Add Study Block to Google Calendar?"
                : "Add Study Task to Google Tasks?"}
            </h3>
            <p className="text-sm text-[var(--text-muted)] leading-relaxed">
              This will create a new{" "}
              {pendingSyncTask.target === "calendar"
                ? `calendar event at ${pendingSyncTask.task.suggestedTime} (${pendingSyncTask.task.durationMinutes} min)`
                : "task item"}{" "}
              for <strong>{pendingSyncTask.task.title}</strong> in your Google account.
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setPendingSyncTask(null)}
                className="px-4 py-2 rounded-xl text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmSync}
                className="px-4 py-2 rounded-xl bg-[var(--color-accent)] hover:brightness-110 text-white text-xs font-medium cursor-pointer"
              >
                Confirm & Add
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
