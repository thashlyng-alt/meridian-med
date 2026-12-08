import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Calendar,
  CalendarPlus,
  CheckCircle2,
  Circle,
  Download,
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
  ExamMilestone,
  ExamTrack,
  NotebookSource,
  StudyTask,
  StudyTaskCategory,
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
  onAddTask: (task: Omit<StudyTask, "id">) => void;
  onToggleTask: (id: string) => void;
  onDeleteTask: (id: string) => void;
  onReplaceTasks: (tasks: Omit<StudyTask, "id">[]) => void;
  onMarkSynced: (id: string) => void;
  onAddExam: (exam: Omit<ExamMilestone, "id">) => void;
  onDeleteExam: (id: string) => void;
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
  onAddTask,
  onToggleTask,
  onDeleteTask,
  onReplaceTasks,
  onMarkSynced,
  onAddExam,
  onDeleteExam,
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

  // Explicit Confirmation Dialog before Calendar/Tasks mutation
  const [pendingSyncTask, setPendingSyncTask] = useState<{
    task: StudyTask;
    target: "calendar" | "tasks";
  } | null>(null);

  const timetableFileRef = useRef<HTMLInputElement>(null);
  const notesFileRef = useRef<HTMLInputElement>(null);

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

  const upcomingExams = useMemo(
    () =>
      exams
        .map((ex) => ({ ...ex, daysLeft: getDaysUntil(ex.date) }))
        .filter((ex) => ex.daysLeft >= 0)
        .sort((a, b) => a.daysLeft - b.daysLeft)
        .slice(0, 4),
    [exams]
  );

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
              onClick={() => setShowBuilder((v) => !v)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--color-accent)] text-white text-sm font-medium hover:brightness-110 transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              Upload Timetable & Notes
            </button>

            <button
              onClick={() => downloadStudyIcs(tasks)}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-surface)] text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-4 h-4 text-[var(--color-accent)]" />
              Export .ics Calendar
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
                className="flex-1 min-w-[180px] px-3 py-2 rounded-xl bg-[#F8FAFD] dark:bg-[#131314] text-sm outline-none"
              />
              <input
                type="time"
                value={quickTime}
                onChange={(e) => setQuickTime(e.target.value)}
                className="px-2.5 py-2 rounded-xl bg-[#F8FAFD] dark:bg-[#131314] text-xs font-mono tabular-nums"
              />
              <input
                type="number"
                min={10}
                max={180}
                step={5}
                value={quickDuration}
                onChange={(e) => setQuickDuration(Number(e.target.value))}
                className="w-16 px-2.5 py-2 rounded-xl bg-[#F8FAFD] dark:bg-[#131314] text-xs font-mono tabular-nums"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-[#0B57D0] dark:bg-[#A8C7FA] text-white dark:text-[#041E49] text-xs font-medium whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Add
              </button>
            </form>

            {/* Task List */}
            <div className="rounded-2xl border border-[#DDE3EA] dark:border-[#333537] bg-white dark:bg-[#1E1F20] divide-y divide-[#E9EEF6] dark:divide-[#282A2C]">
              {tasks.length === 0 ? (
                <div className="p-8 text-center text-sm text-[#5F6368]">
                  No study tasks yet. Upload your timetable above or add a light task!
                </div>
              ) : (
                tasks.map((task) => (
                  <div
                    key={task.id}
                    className={`p-4 flex items-start justify-between gap-3 transition-colors ${
                      task.completed ? "opacity-65 bg-[#F8FAFD] dark:bg-[#18191B]" : ""
                    }`}
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <button
                        onClick={() => onToggleTask(task.id)}
                        aria-label="Toggle task completion"
                        className="mt-0.5 text-[#0B57D0] dark:text-[#A8C7FA] shrink-0"
                      >
                        {task.completed ? (
                          <CheckCircle2 className="w-5 h-5" />
                        ) : (
                          <Circle className="w-5 h-5 text-[#80868B]" />
                        )}
                      </button>

                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#5F6368] dark:text-[#9AA0A6]">
                          <span className="font-mono tabular-nums text-[#1F1F1F] dark:text-[#E3E3E3] font-medium">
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
                              ? "line-through text-[#5F6368]"
                              : "text-[#1F1F1F] dark:text-[#E3E3E3]"
                          }`}
                        >
                          {task.title}
                        </p>

                        {task.gentleTip && (
                          <p className="text-xs text-[#444746] dark:text-[#C4C7C5]">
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
                            className="p-1.5 rounded-lg text-[#0B57D0] dark:text-[#A8C7FA] hover:bg-[#F0F4F9] dark:hover:bg-[#282A2C]"
                          >
                            <CalendarPlus className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() =>
                              setPendingSyncTask({ task, target: "tasks" })
                            }
                            title="Add to Google Tasks"
                            className="p-1.5 rounded-lg text-[#0B57D0] dark:text-[#A8C7FA] hover:bg-[#F0F4F9] dark:hover:bg-[#282A2C]"
                          >
                            <ListTodo className="w-4 h-4" />
                          </button>
                        </>
                      )}
                      <button
                        onClick={() => onDeleteTask(task.id)}
                        aria-label="Delete task"
                        className="p-1.5 rounded-lg text-[#5F6368] hover:text-red-600 dark:hover:text-red-400"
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
            <div className="rounded-2xl border border-[#DDE3EA] dark:border-[#333537] bg-white dark:bg-[#1E1F20] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-[#0B57D0] dark:text-[#A8C7FA]" />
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
                    className="inline-flex items-center gap-1 text-xs text-[#5F6368] hover:text-[#1F1F1F] dark:hover:text-white"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Sign out
                  </button>
                )}
              </div>

              {!workspaceUser ? (
                <div className="space-y-3">
                  <p className="text-xs text-[#444746] dark:text-[#C4C7C5] leading-relaxed">
                    Connect your Google account to view today&apos;s calendar events and send suggested study tasks straight to Google Calendar & Google Tasks.
                  </p>

                  {isWorkspaceConfigured ? (
                    <button
                      onClick={handleGoogleSignIn}
                      className="inline-flex items-center gap-3 px-4 py-2.5 rounded-full border border-[#747775] bg-white text-[#1F1F1F] text-sm font-medium hover:bg-[#F8FAFD] transition-colors"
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
                    <div className="rounded-xl bg-[#F0F4F9] dark:bg-[#282A2C] p-3 text-xs text-[#444746] dark:text-[#C4C7C5] leading-relaxed">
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
                  <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6]">
                    Signed in as {workspaceUser.email}
                  </p>

                  {wsLoading && (
                    <div className="flex items-center gap-2 text-xs text-[#5F6368]">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Syncing with Google...
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-[#1F1F1F] dark:text-[#E3E3E3]">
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
                          className="text-[11px] font-medium text-[#0B57D0] dark:text-[#A8C7FA] hover:underline"
                        >
                          Plan around these
                        </button>
                      )}
                    </div>
                    {calEvents.length === 0 ? (
                      <p className="text-xs text-[#5F6368]">No events scheduled today.</p>
                    ) : (
                      <ul className="space-y-1 text-xs text-[#444746] dark:text-[#C4C7C5]">
                        {calEvents.slice(0, 5).map((ev) => (
                          <li key={ev.id} className="truncate">
                            · {ev.summary}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="space-y-1.5 pt-2 border-t border-[#E9EEF6] dark:border-[#282A2C]">
                    <p className="text-xs font-semibold text-[#1F1F1F] dark:text-[#E3E3E3]">
                      Google Tasks ({googleTasks.length})
                    </p>
                    {googleTasks.length === 0 ? (
                      <p className="text-xs text-[#5F6368]">No Google Tasks found.</p>
                    ) : (
                      <ul className="space-y-1 text-xs text-[#444746] dark:text-[#C4C7C5]">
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
            <div className="rounded-2xl border border-[#DDE3EA] dark:border-[#333537] bg-white dark:bg-[#1E1F20] p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-semibold">
                  Upcoming Goals
                </h2>
                <button
                  onClick={() => setShowAddExam((v) => !v)}
                  className="text-xs font-medium text-[#0B57D0] dark:text-[#A8C7FA]"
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
                  className="space-y-2 pt-2 border-t border-[#E9EEF6] dark:border-[#282A2C]"
                >
                  <input
                    type="text"
                    required
                    value={examName}
                    onChange={(e) => setExamName(e.target.value)}
                    placeholder="e.g., Anatomy Practical"
                    className="w-full px-3 py-2 rounded-xl border border-[#DDE3EA] dark:border-[#333537] bg-[#F8FAFD] dark:bg-[#131314] text-xs"
                  />
                  <div className="flex gap-2">
                    <input
                      type="date"
                      required
                      value={examDate}
                      onChange={(e) => setExamDate(e.target.value)}
                      className="flex-1 px-3 py-2 rounded-xl border border-[#DDE3EA] dark:border-[#333537] bg-[#F8FAFD] dark:bg-[#131314] text-xs font-mono"
                    />
                    <button
                      type="submit"
                      className="px-3.5 py-2 rounded-xl bg-[#0B57D0] dark:bg-[#A8C7FA] text-white dark:text-[#041E49] text-xs font-medium"
                    >
                      Save
                    </button>
                  </div>
                </form>
              )}

              <div className="divide-y divide-[#E9EEF6] dark:divide-[#282A2C]">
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
                        <span className="font-mono text-xs tabular-nums text-[#0B57D0] dark:text-[#A8C7FA]">
                          {days >= 0 ? `${days}d away` : "Completed"}
                        </span>
                        <button
                          onClick={() => onDeleteExam(exam.id)}
                          aria-label="Remove goal"
                          className="p-1 text-[#5F6368] hover:text-red-600"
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
          <div className="w-full max-w-md rounded-3xl border border-[#DDE3EA] dark:border-[#333537] bg-white dark:bg-[#1E1F20] p-6 space-y-4 shadow-xl">
            <h3 className="font-display text-lg font-semibold">
              {pendingSyncTask.target === "calendar"
                ? "Add Study Block to Google Calendar?"
                : "Add Study Task to Google Tasks?"}
            </h3>
            <p className="text-sm text-[#444746] dark:text-[#C4C7C5] leading-relaxed">
              This will create a new{" "}
              {pendingSyncTask.target === "calendar"
                ? `calendar event at ${pendingSyncTask.task.suggestedTime} (${pendingSyncTask.task.durationMinutes} min)`
                : "task item"}{" "}
              for <strong>{pendingSyncTask.task.title}</strong> in your Google account.
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setPendingSyncTask(null)}
                className="px-4 py-2 rounded-xl text-xs font-medium text-[#444746] dark:text-[#C4C7C5]"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmSync}
                className="px-4 py-2 rounded-xl bg-[#0B57D0] dark:bg-[#A8C7FA] text-white dark:text-[#041E49] text-xs font-medium"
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
