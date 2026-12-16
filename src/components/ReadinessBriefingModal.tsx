import React, { useEffect, useMemo } from "react";
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Flame,
  Layers,
  Stethoscope,
  Target,
  X,
} from "lucide-react";
import { useFocusTimer } from "../FocusTimerContext";
import type {
  ExamMilestone,
  FlashcardDeck,
  StudyStats,
  StudyTask,
  UserProfile,
  WeakSpotTopic,
  WorkspaceView,
} from "../types";

interface ReadinessBriefingModalProps {
  isOpen: boolean;
  onClose: () => void;
  profile: UserProfile;
  decks: FlashcardDeck[];
  tasks: StudyTask[];
  exams: ExamMilestone[];
  weakSpots: WeakSpotTopic[];
  studyStats: StudyStats;
  onJumpToView: (view: WorkspaceView, studyLabTab?: "quiz" | "exam_sim" | "focus_stats") => void;
  onScheduleWeakSpot?: (topic: string, detail: string) => void;
}

function getDaysUntil(isoDate: string): number {
  const target = new Date(isoDate + "T00:00:00");
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export const ReadinessBriefingModal: React.FC<ReadinessBriefingModalProps> = ({
  isOpen,
  onClose,
  profile,
  decks,
  tasks,
  exams,
  weakSpots,
  studyStats,
  onJumpToView,
  onScheduleWeakSpot,
}) => {
  const {
    timerMode,
    secondsRemaining,
    isTimerRunning,
    switchTimerMode,
    setIsTimerRunning,
    formatTimer,
  } = useFocusTimer();

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  const metrics = useMemo(() => {
    const now = Date.now();
    let totalCards = 0;
    let dueCards = 0;
    let matureCards = 0;
    decks.forEach((d) => {
      d.cards.forEach((c) => {
        totalCards++;
        if (c.nextReviewAt <= now) dueCards++;
        if (c.intervalDays >= 7) matureCards++;
      });
    });

    const pendingTasks = tasks.filter((t) => !t.completed).length;
    const completedTasks = tasks.length - pendingTasks;
    const activeWeak = weakSpots.filter((w) => !w.resolved);
    const nearestExam = exams
      .map((ex) => ({ ...ex, daysLeft: getDaysUntil(ex.date) }))
      .filter((ex) => ex.daysLeft >= 0)
      .sort((a, b) => a.daysLeft - b.daysLeft)[0];

    const todayKey = new Date().toISOString().slice(0, 10);
    const todayStat = studyStats.dailyHistory?.[todayKey];

    return {
      totalCards,
      dueCards,
      matureCards,
      pendingTasks,
      completedTasks,
      activeWeak,
      nearestExam,
      todayMinutes: todayStat?.studyMinutes || 0,
      todayQuestions: todayStat?.questionsAnswered || 0,
    };
  }, [decks, tasks, exams, weakSpots, studyStats]);

  if (!isOpen) return null;

  const greetingName = profile.salutation
    ? `${profile.salutation} ${profile.preferredName}`
    : profile.preferredName || "Doctor";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-5 border-b border-[var(--border-dim)] flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[var(--color-accent)]">
              Morning Rounds · Study Readiness Briefing
            </p>
            <h2 className="font-display text-xl font-semibold text-[var(--text-primary)] mt-0.5">
              Ready for a focused session, {greetingName}
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              Streak: <span className="font-mono font-semibold text-[var(--text-primary)] tabular-nums">{studyStats.currentStreakDays}d</span> ·{" "}
              Today: <span className="font-mono font-semibold text-[var(--text-primary)] tabular-nums">{metrics.todayMinutes} min</span> ·{" "}
              <span className="font-mono font-semibold text-[var(--text-primary)] tabular-nums">{metrics.todayQuestions} MCQs</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close briefing"
            className="p-2 rounded-xl text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Metrics Grid */}
        <div className="p-6 space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-canvas)]">
              <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                <span>Due Cards</span>
                <Layers className="w-3.5 h-3.5 text-[var(--color-accent)]" />
              </div>
              <div className="text-2xl font-bold font-mono tabular-nums mt-1 text-[var(--text-primary)]">
                {metrics.dueCards}
              </div>
              <p className="text-[11px] text-[var(--text-muted)] mt-0.5 tabular-nums">
                {metrics.matureCards}/{metrics.totalCards} mature
              </p>
            </div>

            <div className="p-3.5 rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-canvas)]">
              <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                <span>Weak Spots</span>
                <Target className="w-3.5 h-3.5 text-amber-500" />
              </div>
              <div className="text-2xl font-bold font-mono tabular-nums mt-1 text-[var(--text-primary)]">
                {metrics.activeWeak.length}
              </div>
              <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                {metrics.activeWeak[0]?.topic.slice(0, 22) || "All cleared"}
              </p>
            </div>

            <div className="p-3.5 rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-canvas)]">
              <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                <span>Today&apos;s Tasks</span>
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
              </div>
              <div className="text-2xl font-bold font-mono tabular-nums mt-1 text-[var(--text-primary)]">
                {metrics.pendingTasks}
              </div>
              <p className="text-[11px] text-[var(--text-muted)] mt-0.5 tabular-nums">
                {metrics.completedTasks} done
              </p>
            </div>

            <div className="p-3.5 rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-canvas)]">
              <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                <span>Next Exam</span>
                <CalendarClock className="w-3.5 h-3.5 text-[var(--color-accent)]" />
              </div>
              <div className="text-2xl font-bold font-mono tabular-nums mt-1 text-[var(--text-primary)]">
                {metrics.nearestExam ? `${metrics.nearestExam.daysLeft}d` : "—"}
              </div>
              <p className="text-[11px] text-[var(--text-muted)] mt-0.5 truncate">
                {metrics.nearestExam ? metrics.nearestExam.name : "No upcoming dates"}
              </p>
            </div>
          </div>

          {/* Today's Gentle 3-Step Plan */}
          <div className="rounded-2xl border border-[var(--color-accent)]/25 bg-[var(--color-accent-soft)]/50 p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold text-[var(--color-accent)]">
                Today&apos;s Gentle 3-Step Plan
              </h3>
              <span className="text-[11px] text-[var(--text-muted)]">
                Low-stress pace · ~35 min total
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onJumpToView("recall");
                }}
                className="p-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-dim)] hover:border-[var(--color-accent)] text-left transition-colors cursor-pointer"
              >
                <div className="text-[11px] font-semibold text-[var(--color-accent)]">1. Warm-Up Recall</div>
                <p className="text-[11px] text-[var(--text-primary)] mt-0.5 font-medium">
                  {metrics.dueCards > 0
                    ? `Gentle 10-card sprint (${metrics.dueCards} due)`
                    : "Quick 5-card confidence check"}
                </p>
              </button>

              <div className="p-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-dim)] hover:border-[var(--color-accent)] text-left transition-colors flex flex-col justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onJumpToView("study_lab", metrics.activeWeak.length > 0 ? "quiz" : "exam_sim");
                  }}
                  className="text-left cursor-pointer"
                >
                  <div className="text-[11px] font-semibold text-[var(--color-accent)]">2. Target One Gap</div>
                  <p className="text-[11px] text-[var(--text-primary)] mt-0.5 font-medium truncate">
                    {metrics.activeWeak[0]?.topic
                      ? `Review: ${metrics.activeWeak[0].topic}`
                      : metrics.nearestExam
                      ? `Prep for ${metrics.nearestExam.name}`
                      : "3–5 short practice MCQs"}
                  </p>
                </button>
                {onScheduleWeakSpot && metrics.activeWeak[0] && (
                  <button
                    type="button"
                    onClick={() => {
                      const topWeak = metrics.activeWeak[0];
                      onScheduleWeakSpot(topWeak.topic, topWeak.detail);
                      onClose();
                      onJumpToView("planner");
                    }}
                    className="text-[10px] font-semibold text-[var(--color-accent)] hover:underline text-left cursor-pointer"
                  >
                    + Schedule 20m drill in Planner
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onJumpToView("planner");
                }}
                className="p-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-dim)] hover:border-[var(--color-accent)] text-left transition-colors cursor-pointer"
              >
                <div className="text-[11px] font-semibold text-[var(--color-accent)]">3. Lock In Schedule</div>
                <p className="text-[11px] text-[var(--text-primary)] mt-0.5 font-medium">
                  Check today&apos;s tasks &amp; weekly timetable
                </p>
              </button>
            </div>
          </div>

          {/* Suggested High-Yield Actions */}
          <div className="space-y-2">
            <h3 className="text-xs font-semibold text-[var(--text-muted)]">
              Recommended Next Actions
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onJumpToView("recall");
                }}
                className="flex items-center justify-between gap-3 p-3.5 rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] hover:border-[var(--color-accent)] text-left transition-colors cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                    <Flame className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                    <span>Clear Due Flashcards</span>
                  </div>
                  <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                    {metrics.dueCards > 0
                      ? `${metrics.dueCards} spaced-repetition cards waiting`
                      : "Practice cram mode or build a new deck"}
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-[var(--color-accent)] shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onJumpToView("study_lab", "exam_sim");
                }}
                className="flex items-center justify-between gap-3 p-3.5 rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] hover:border-[var(--color-accent)] text-left transition-colors cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                    <Target className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                    <span>Run Timed SBA Block</span>
                  </div>
                  <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                    Simulate board/UCT exam timing & track topic accuracy
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-[var(--color-accent)] shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onJumpToView("osce_sim");
                }}
                className="flex items-center justify-between gap-3 p-3.5 rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] hover:border-[var(--color-accent)] text-left transition-colors cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                    <Stethoscope className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                    <span>7-Min OSCE Station Drill</span>
                  </div>
                  <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                    Practice standardized history, labs & examiner checklist
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-[var(--color-accent)] shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => {
                  if (timerMode !== "focus" || secondsRemaining === 0) {
                    switchTimerMode("focus");
                  }
                  setIsTimerRunning(true);
                  onClose();
                }}
                className="flex items-center justify-between gap-3 p-3.5 rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] hover:border-[var(--color-accent)] text-left transition-colors cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                    <CalendarClock className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                    <span>
                      {isTimerRunning && timerMode === "focus"
                        ? `Focus Running · ${formatTimer(secondsRemaining)}`
                        : "Start 25m Focus Timer"}
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                    {isTimerRunning && timerMode === "focus"
                      ? "Timer is active in the top bar while you study"
                      : "Starts a 25m Pomodoro right in your top bar"}
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-[var(--color-accent)] shrink-0" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
