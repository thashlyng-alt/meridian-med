import React, { useMemo, useState } from "react";
import {
  Activity,
  ArrowRight,
  BookOpen,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  Flame,
  Layers,
  MessageSquarePlus,
  Stethoscope,
  Target,
  TrendingUp,
} from "lucide-react";
import type {
  ClinicalCase,
  ExamMilestone,
  FlashcardDeck,
  SavedQuiz,
  StudyStats,
  WeakSpotTopic,
  WorkspaceView,
} from "../types";
import type { OsceAttempt } from "./OsceSimulatorView";
import { BODY_SYSTEMS } from "../data/seedData";

interface MasteryAnalyticsViewProps {
  decks: FlashcardDeck[];
  cases: ClinicalCase[];
  exams: ExamMilestone[];
  weakSpots: WeakSpotTopic[];
  studyStats: StudyStats;
  quizzes: SavedQuiz[];
  osceAttempts: OsceAttempt[];
  onJumpToView: (view: WorkspaceView) => void;
  onOpenDeck?: (deckId: string) => void;
  onOpenCase?: (caseId: string) => void;
  onResolveWeakSpot?: (id: string) => void;
  onStudyWeakSpot?: (topic: string) => void;
}

function getDaysUntil(isoDate: string): number {
  const target = new Date(isoDate + "T00:00:00");
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export const MasteryAnalyticsView: React.FC<MasteryAnalyticsViewProps> = ({
  decks,
  cases,
  exams,
  weakSpots,
  studyStats,
  quizzes,
  osceAttempts,
  onJumpToView,
  onOpenDeck,
  onOpenCase,
  onResolveWeakSpot,
  onStudyWeakSpot,
}) => {
  const [chartMetric, setChartMetric] = useState<"minutes" | "questions">("minutes");
  const now = Date.now();

  const recallStats = useMemo(() => {
    let totalCards = 0;
    let dueCards = 0;
    let matureCards = 0;
    let learningCards = 0;
    let newCards = 0;
    let totalReviews = 0;
    let easeSum = 0;
    let intervalSum = 0;

    decks.forEach((d) => {
      d.cards.forEach((c) => {
        totalCards++;
        if (c.nextReviewAt <= now) dueCards++;
        if (c.reviews === 0) newCards++;
        else if (c.intervalDays >= 7) matureCards++;
        else learningCards++;

        totalReviews += c.reviews;
        easeSum += c.easeFactor;
        intervalSum += c.intervalDays;
      });
    });

    const reviewedCards = totalCards - newCards;
    const maturityPct =
      totalCards > 0 ? Math.round((matureCards / totalCards) * 100) : 0;
    const avgEase =
      totalCards > 0 ? (easeSum / totalCards).toFixed(2) : "2.50";
    const avgInterval =
      totalCards > 0 ? Math.round(intervalSum / totalCards) : 1;

    // Retention proxy: fraction of reviewed cards holding healthy ease (>= 2.1)
    let strongReviewed = 0;
    decks.forEach((d) => {
      d.cards.forEach((c) => {
        if (c.reviews > 0 && c.easeFactor >= 2.1) strongReviewed++;
      });
    });
    const retentionPct =
      reviewedCards > 0 ? Math.round((strongReviewed / reviewedCards) * 100) : 0;

    return {
      totalCards,
      dueCards,
      matureCards,
      learningCards,
      newCards,
      reviewedCards,
      totalReviews,
      maturityPct,
      avgEase,
      avgInterval,
      retentionPct,
    };
  }, [decks, now]);

  const caseObjectiveStats = useMemo(() => {
    let totalLos = 0;
    let masteredLos = 0;
    cases.forEach((c) => {
      c.learningObjectives.forEach((lo) => {
        totalLos++;
        if (lo.mastered) masteredLos++;
      });
    });
    const pct = totalLos > 0 ? Math.round((masteredLos / totalLos) * 100) : 0;
    return { totalLos, masteredLos, pct };
  }, [cases]);

  const quizStats = useMemo(() => {
    const attempted = quizzes.filter((q) => q.bestScore && q.bestScore.total > 0);
    if (attempted.length === 0) return { attemptedCount: 0, avgPct: null as number | null };
    const sumPct = attempted.reduce(
      (acc, q) => acc + ((q.bestScore!.earned / q.bestScore!.total) * 100),
      0
    );
    return {
      attemptedCount: attempted.length,
      avgPct: Math.round(sumPct / attempted.length),
    };
  }, [quizzes]);

  const osceStats = useMemo(() => {
    if (osceAttempts.length === 0) return { count: 0, avgPct: null as number | null };
    const sum = osceAttempts.reduce((acc, a) => acc + a.scorePct, 0);
    return {
      count: osceAttempts.length,
      avgPct: Math.round(sum / osceAttempts.length),
    };
  }, [osceAttempts]);

  const sevenDayHistory = useMemo(() => {
    const days: Array<{
      dateKey: string;
      shortDay: string;
      studyMinutes: number;
      questionsAnswered: number;
      pomodorosCompleted: number;
    }> = [];

    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateKey = d.toISOString().slice(0, 10);
      const stat = studyStats.dailyHistory?.[dateKey];
      const shortDay =
        i === 0
          ? "Today"
          : d.toLocaleDateString(undefined, { weekday: "short" });
      days.push({
        dateKey,
        shortDay,
        studyMinutes: stat?.studyMinutes || 0,
        questionsAnswered: stat?.questionsAnswered || 0,
        pomodorosCompleted: stat?.pomodorosCompleted || 0,
      });
    }

    const totalWeekMinutes = days.reduce((a, b) => a + b.studyMinutes, 0);
    const totalWeekQuestions = days.reduce((a, b) => a + b.questionsAnswered, 0);
    const maxMinutes = Math.max(15, ...days.map((d) => d.studyMinutes));
    const maxQuestions = Math.max(5, ...days.map((d) => d.questionsAnswered));

    return {
      days,
      totalWeekMinutes,
      totalWeekQuestions,
      maxMinutes,
      maxQuestions,
    };
  }, [studyStats]);

  const nearestExam = useMemo(() => {
    return exams
      .map((ex) => ({ ...ex, daysLeft: getDaysUntil(ex.date) }))
      .filter((ex) => ex.daysLeft >= 0)
      .sort((a, b) => a.daysLeft - b.daysLeft)[0];
  }, [exams]);

  const activeWeakSpots = useMemo(() => {
    return weakSpots
      .filter((w) => !w.resolved)
      .sort((a, b) => b.missCount - a.missCount || b.lastSeenAt - a.lastSeenAt);
  }, [weakSpots]);

  // Domain / System Mastery Breakdown built directly from user's cases + flashcard decks
  const domainRows = useMemo(() => {
    const rows: Array<{
      id: string;
      name: string;
      caseCount: number;
      loMastered: number;
      loTotal: number;
      deckCards: number;
      cardsDue: number;
      avgIntervalDays: number;
      masteryPct: number;
      firstCaseId?: string;
      firstDeckId?: string;
    }> = [];

    BODY_SYSTEMS.filter((s) => s.id !== "all").forEach((sys) => {
      const matchedCases = cases.filter((c) => c.systemTag === sys.id);
      const keywords = sys.name.toLowerCase().split(/[\s&,/]+/).filter((k: string) => k.length > 3);
      const matchedDecks = decks.filter((d) => {
        const hay = `${d.title} ${d.specialty}`.toLowerCase();
        return hay.includes(sys.id.toLowerCase()) || keywords.some((kw: string) => hay.includes(kw));
      });

      if (matchedCases.length === 0 && matchedDecks.length === 0) return;

      let loMastered = 0;
      let loTotal = 0;
      matchedCases.forEach((c) => {
        c.learningObjectives.forEach((lo) => {
          loTotal++;
          if (lo.mastered) loMastered++;
        });
      });

      let deckCards = 0;
      let cardsDue = 0;
      let matureOrStrong = 0;
      let intervalSum = 0;

      matchedDecks.forEach((d) => {
        d.cards.forEach((c) => {
          deckCards++;
          if (c.nextReviewAt <= now) cardsDue++;
          if (c.intervalDays >= 7 || (c.reviews > 0 && c.easeFactor >= 2.2)) {
            matureOrStrong++;
          }
          intervalSum += c.intervalDays;
        });
      });

      const loPct = loTotal > 0 ? (loMastered / loTotal) * 100 : null;
      const cardPct = deckCards > 0 ? (matureOrStrong / deckCards) * 100 : null;

      let masteryPct = 0;
      if (loPct !== null && cardPct !== null) masteryPct = Math.round(loPct * 0.6 + cardPct * 0.4);
      else if (loPct !== null) masteryPct = Math.round(loPct);
      else if (cardPct !== null) masteryPct = Math.round(cardPct);

      rows.push({
        id: sys.id,
        name: sys.name,
        caseCount: matchedCases.length,
        loMastered,
        loTotal,
        deckCards,
        cardsDue,
        avgIntervalDays: deckCards > 0 ? Math.round(intervalSum / deckCards) : 0,
        masteryPct,
        firstCaseId: matchedCases[0]?.id,
        firstDeckId: matchedDecks[0]?.id,
      });
    });

    return rows.sort((a, b) => b.cardsDue - a.cardsDue || a.masteryPct - b.masteryPct);
  }, [cases, decks, now]);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 py-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[var(--border-dim)]">
        <div>
          <p className="text-xs font-medium text-[var(--color-accent)]">
            Live Progress &amp; Spaced Repetition Telemetry
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[var(--text-primary)] mt-1">
            Clinical Mastery &amp; Retention Analytics
          </h1>
          <p className="text-sm text-[var(--text-muted)] mt-1">
            Real-time roll-up across your {decks.length} recall decks, {cases.length} clinical cases, quizzes, and OSCE logs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onJumpToView("recall")}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--color-accent)] text-white text-xs font-semibold hover:brightness-110 transition whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Layers className="w-3.5 h-3.5" />
            Review {recallStats.dueCards} Due Cards
          </button>
          <button
            type="button"
            onClick={() => onJumpToView("cases")}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition whitespace-nowrap shrink-0 cursor-pointer"
          >
            Open Cases &amp; LOs
          </button>
        </div>
      </div>

      {/* Top 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>Recall Retention Health</span>
            <TrendingUp className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-3xl font-bold font-mono tabular-nums text-[var(--text-primary)]">
            {recallStats.reviewedCards > 0 ? `${recallStats.retentionPct}%` : "—"}
          </div>
          <p className="text-xs text-[var(--text-muted)] tabular-nums">
            {recallStats.reviewedCards > 0
              ? `${recallStats.matureCards} mature · ${recallStats.avgEase} avg ease`
              : "Rate your first cards to track retention"}
          </p>
        </div>

        <div className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>Active Cards Due</span>
            <Clock className="w-4 h-4 text-[var(--color-accent)]" />
          </div>
          <div className="text-3xl font-bold font-mono tabular-nums text-[var(--text-primary)]">
            {recallStats.dueCards}
          </div>
          <p className="text-xs text-[var(--text-muted)] tabular-nums">
            {recallStats.totalCards} total cards across {decks.length} decks
          </p>
        </div>

        <div className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>Study Streak</span>
            <Flame className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-3xl font-bold font-mono tabular-nums text-[var(--text-primary)]">
            {studyStats.currentStreakDays}d
          </div>
          <p className="text-xs text-[var(--text-muted)] tabular-nums">
            Best: {studyStats.bestStreakDays}d · {studyStats.totalPomodoros} focus blocks
          </p>
        </div>

        <div className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>Learning Objectives</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-3xl font-bold font-mono tabular-nums text-[var(--text-primary)]">
            {caseObjectiveStats.pct}%
          </div>
          <p className="text-xs text-[var(--text-muted)] tabular-nums">
            {caseObjectiveStats.masteredLos} / {caseObjectiveStats.totalLos} LOs mastered
            {nearestExam ? ` · ${nearestExam.daysLeft}d to ${nearestExam.name}` : ""}
          </p>
        </div>
      </div>

      {/* 7-Day Study Activity & Card Maturity Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-7 rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
                7-Day Study Velocity
              </h2>
              <p className="text-xs text-[var(--text-muted)] tabular-nums">
                {sevenDayHistory.totalWeekMinutes} study mins · {sevenDayHistory.totalWeekQuestions} MCQs this week
              </p>
            </div>
            <div className="inline-flex items-center p-1 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)]">
              <button
                type="button"
                onClick={() => setChartMetric("minutes")}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium transition cursor-pointer ${
                  chartMetric === "minutes"
                    ? "bg-[var(--color-accent)] text-white"
                    : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                }`}
              >
                Minutes
              </button>
              <button
                type="button"
                onClick={() => setChartMetric("questions")}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium transition cursor-pointer ${
                  chartMetric === "questions"
                    ? "bg-[var(--color-accent)] text-white"
                    : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                }`}
              >
                Questions
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-2 items-end h-36 pt-2">
            {sevenDayHistory.days.map((day) => {
              const value =
                chartMetric === "minutes" ? day.studyMinutes : day.questionsAnswered;
              const maxVal =
                chartMetric === "minutes"
                  ? sevenDayHistory.maxMinutes
                  : sevenDayHistory.maxQuestions;
              const barPct = value > 0 ? Math.max(10, Math.round((value / maxVal) * 100)) : 4;
              return (
                <div key={day.dateKey} className="flex flex-col items-center gap-1.5 h-full justify-end">
                  <span className="text-[10px] font-mono tabular-nums text-[var(--text-muted)]">
                    {value > 0 ? value : "0"}
                  </span>
                  <div className="w-full max-w-[38px] flex-1 flex items-end">
                    <div
                      className={`w-full rounded-t-lg transition-all duration-300 ${
                        value > 0
                          ? "bg-[var(--color-accent)]"
                          : "bg-[var(--border-dim)]/70"
                      }`}
                      style={{ height: `${barPct}%` }}
                      title={`${day.dateKey}: ${day.studyMinutes} mins, ${day.questionsAnswered} questions`}
                    />
                  </div>
                  <span className="text-[10.5px] font-medium text-[var(--text-muted)]">
                    {day.shortDay}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        {/* Card Maturity & Exam / Assessment Snapshot */}
        <section className="lg:col-span-5 rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-5 space-y-4">
          <div>
            <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
              Memory State &amp; Assessments
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Spaced-repetition maturity and recorded exam/OSCE averages
            </p>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[var(--text-muted)]">Card Pipeline ({recallStats.totalCards} cards)</span>
              <span className="font-mono tabular-nums font-medium text-[var(--text-primary)]">
                {recallStats.maturityPct}% mature
              </span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-[var(--bg-elevated)] overflow-hidden flex">
              {recallStats.totalCards > 0 && (
                <>
                  <div
                    className="bg-emerald-500 h-full"
                    style={{ width: `${(recallStats.matureCards / recallStats.totalCards) * 100}%` }}
                    title={`Mature (>=7d): ${recallStats.matureCards}`}
                  />
                  <div
                    className="bg-[var(--color-accent)] h-full"
                    style={{ width: `${(recallStats.learningCards / recallStats.totalCards) * 100}%` }}
                    title={`Learning: ${recallStats.learningCards}`}
                  />
                  <div
                    className="bg-[var(--border-bright)] h-full"
                    style={{ width: `${(recallStats.newCards / recallStats.totalCards) * 100}%` }}
                    title={`New: ${recallStats.newCards}`}
                  />
                </>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-3 text-[11px] text-[var(--text-muted)] tabular-nums">
              <span>Mature (&ge;7d): <strong className="text-[var(--text-primary)]">{recallStats.matureCards}</strong></span>
              <span aria-hidden="true">·</span>
              <span>Learning: <strong className="text-[var(--text-primary)]">{recallStats.learningCards}</strong></span>
              <span aria-hidden="true">·</span>
              <span>Unseen: <strong className="text-[var(--text-primary)]">{recallStats.newCards}</strong></span>
            </div>
          </div>

          <div className="pt-2 border-t border-[var(--border-dim)] grid grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-[var(--bg-elevated)] space-y-1">
              <div className="flex items-center justify-between text-[var(--text-muted)]">
                <span>Quiz Average</span>
                <Activity className="w-3.5 h-3.5 text-[var(--color-accent)]" />
              </div>
              <p className="font-mono text-lg font-bold tabular-nums text-[var(--text-primary)]">
                {quizStats.avgPct !== null ? `${quizStats.avgPct}%` : "—"}
              </p>
              <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                {quizStats.attemptedCount} completed quiz{quizStats.attemptedCount === 1 ? "" : "zes"}
              </p>
            </div>

            <div className="p-3 rounded-xl bg-[var(--bg-elevated)] space-y-1">
              <div className="flex items-center justify-between text-[var(--text-muted)]">
                <span>OSCE Average</span>
                <Stethoscope className="w-3.5 h-3.5 text-emerald-500" />
              </div>
              <p className="font-mono text-lg font-bold tabular-nums text-[var(--text-primary)]">
                {osceStats.avgPct !== null ? `${osceStats.avgPct}%` : "—"}
              </p>
              <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                {osceStats.count} recorded station{osceStats.count === 1 ? "" : "s"}
              </p>
            </div>
          </div>

          {nearestExam && (
            <div className="pt-2 border-t border-[var(--border-dim)] flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 text-[var(--text-muted)]">
                <CalendarClock className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                Next milestone: <strong className="text-[var(--text-primary)]">{nearestExam.name}</strong>
              </span>
              <span className="font-mono font-semibold tabular-nums text-[var(--color-accent)]">
                {nearestExam.daysLeft}d left
              </span>
            </div>
          )}
        </section>
      </div>

      {/* System / Domain Mastery Breakdown */}
      <section className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
              Body System &amp; Curriculum Mastery
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Combines Learning Objectives completed in Cases with Active Recall deck strength per system
            </p>
          </div>
          <span className="text-xs text-[var(--text-muted)] tabular-nums">
            {domainRows.length} active systems
          </span>
        </div>

        {domainRows.length === 0 ? (
          <div className="py-8 text-center text-sm text-[var(--text-muted)]">
            Add clinical cases or flashcard decks to populate system-by-system mastery tracking.
          </div>
        ) : (
          <div className="divide-y divide-[var(--border-dim)]">
            {domainRows.map((dom) => (
              <div key={dom.id} className="py-3.5 first:pt-0 last:pb-0 space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <BookOpen className="w-4 h-4 text-[var(--color-accent)] shrink-0" />
                    <span className="text-sm font-semibold text-[var(--text-primary)] truncate">
                      {dom.name}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--text-muted)] tabular-nums">
                    {dom.loTotal > 0 && (
                      <span>
                        LOs: <strong className="text-[var(--text-primary)]">{dom.loMastered}/{dom.loTotal}</strong>
                      </span>
                    )}
                    {dom.deckCards > 0 && (
                      <>
                        {dom.loTotal > 0 && <span aria-hidden="true">·</span>}
                        <span>
                          Cards due: <strong className="text-[var(--color-accent)]">{dom.cardsDue}</strong>/{dom.deckCards}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>Avg interval: {dom.avgIntervalDays}d</span>
                      </>
                    )}
                    <span className="font-mono font-bold text-sm text-[var(--text-primary)]">
                      {dom.masteryPct}%
                    </span>
                    {dom.firstDeckId && onOpenDeck ? (
                      <button
                        type="button"
                        onClick={() => onOpenDeck(dom.firstDeckId!)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[var(--color-accent)] hover:underline cursor-pointer"
                      >
                        Drill <ArrowRight className="w-3 h-3" />
                      </button>
                    ) : dom.firstCaseId && onOpenCase ? (
                      <button
                        type="button"
                        onClick={() => onOpenCase(dom.firstCaseId!)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[var(--color-accent)] hover:underline cursor-pointer"
                      >
                        Open Case <ArrowRight className="w-3 h-3" />
                      </button>
                    ) : null}
                  </div>
                </div>

                <div className="w-full bg-[var(--bg-elevated)] h-2 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      dom.masteryPct >= 75
                        ? "bg-emerald-500"
                        : dom.masteryPct >= 40
                        ? "bg-[var(--color-accent)]"
                        : "bg-amber-500"
                    }`}
                    style={{ width: `${Math.max(dom.masteryPct, 3)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Active Weak-Spot Action Queue */}
      <section className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-semibold text-[var(--text-primary)] flex items-center gap-2">
              <Target className="w-4 h-4 text-amber-500" />
              Active Weak Spots ({activeWeakSpots.length})
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Topics flagged from missed quiz questions, flashcards, or MedArcade rounds
            </p>
          </div>
          {activeWeakSpots.length > 0 && (
            <button
              type="button"
              onClick={() => onJumpToView("study_lab")}
              className="text-xs font-medium text-[var(--color-accent)] hover:underline cursor-pointer"
            >
              Practice in Study Lab
            </button>
          )}
        </div>

        {activeWeakSpots.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)] py-3">
            No unresolved weak spots logged right now. Keep testing yourself in Study Lab and Active Recall.
          </p>
        ) : (
          <div className="divide-y divide-[var(--border-dim)]">
            {activeWeakSpots.slice(0, 8).map((spot) => (
              <div
                key={spot.id}
                className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-semibold text-[var(--text-primary)]">
                      {spot.topic}
                    </span>
                    <span aria-hidden="true" className="text-[var(--text-muted)]">·</span>
                    <span className="font-mono tabular-nums text-amber-600 dark:text-amber-300">
                      {spot.missCount}x missed
                    </span>
                    <span aria-hidden="true" className="text-[var(--text-muted)]">·</span>
                    <span className="text-[var(--text-muted)] capitalize">
                      {spot.source}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--text-muted)] truncate">
                    {spot.detail}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {onStudyWeakSpot && (
                    <button
                      type="button"
                      onClick={() => onStudyWeakSpot(spot.topic)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-xs font-medium text-[var(--text-primary)] hover:border-[var(--color-accent)] cursor-pointer whitespace-nowrap"
                    >
                      <MessageSquarePlus className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                      Explain
                    </button>
                  )}
                  {onResolveWeakSpot && (
                    <button
                      type="button"
                      onClick={() => onResolveWeakSpot(spot.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--border-dim)] text-xs font-medium text-[var(--text-muted)] hover:border-emerald-500 hover:text-emerald-600 dark:hover:text-emerald-300 cursor-pointer whitespace-nowrap"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Mastered
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
