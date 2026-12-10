import React from "react";
import { TrendingUp, Activity, Award, BookOpen, CheckCircle2, Clock, ShieldCheck, Zap } from "lucide-react";

export const MasteryAnalyticsView: React.FC = () => {
  const domains = [
    { name: "Cardiovascular System", mastery: 88, cardsDue: 12, status: "High Mastery" },
    { name: "Pulmonary & Respiratory", mastery: 74, cardsDue: 24, status: "Review Recommended" },
    { name: "Neurology & Neurosurgery", mastery: 82, cardsDue: 8, status: "Strong" },
    { name: "Pharmacology & Autonomics", mastery: 65, cardsDue: 35, status: "Focus Area" },
    { name: "Pathology & Pathophysiology", mastery: 90, cardsDue: 5, status: "Excellent" },
    { name: "Obstetrics & Gynecology", mastery: 78, cardsDue: 15, status: "Stable" },
  ];

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-8 animate-fadeIn">
      {/* Header */}
      <div className="border-b border-[var(--border-color)] pb-6">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium bg-[var(--color-accent-soft)] text-[var(--color-accent)] mb-2">
          <Activity className="w-3.5 h-3.5" />
          <span>Spaced Repetition & Retention Analytics</span>
        </div>
        <h1 className="text-2xl font-bold text-[var(--text-primary)]">Clinical Mastery & Forgetting Curve Dashboard</h1>
        <p className="text-sm text-[var(--text-secondary)] mt-1">Track memory retention velocity, spaced repetition intervals, and domain-specific readiness.</p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-color)] p-5 shadow-sm space-y-2">
          <div className="flex items-center justify-between text-[var(--text-secondary)]">
            <span className="text-xs font-semibold uppercase tracking-wider">Overall Retention</span>
            <TrendingUp className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-3xl font-bold font-mono text-[var(--text-primary)]">82.4%</div>
          <div className="text-xs text-emerald-600 font-medium">+4.2% from last week</div>
        </div>

        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-color)] p-5 shadow-sm space-y-2">
          <div className="flex items-center justify-between text-[var(--text-secondary)]">
            <span className="text-xs font-semibold uppercase tracking-wider">Active Cards Due</span>
            <Clock className="w-4 h-4 text-[var(--color-accent)]" />
          </div>
          <div className="text-3xl font-bold font-mono text-[var(--text-primary)]">99</div>
          <div className="text-xs text-[var(--text-secondary)]">Scheduled for today</div>
        </div>

        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-color)] p-5 shadow-sm space-y-2">
          <div className="flex items-center justify-between text-[var(--text-secondary)]">
            <span className="text-xs font-semibold uppercase tracking-wider">Study Streak</span>
            <Zap className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-3xl font-bold font-mono text-[var(--text-primary)]">14 Days</div>
          <div className="text-xs text-amber-600 font-medium">Consistent daily review</div>
        </div>

        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-color)] p-5 shadow-sm space-y-2">
          <div className="flex items-center justify-between text-[var(--text-secondary)]">
            <span className="text-xs font-semibold uppercase tracking-wider">Exam Readiness</span>
            <ShieldCheck className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-3xl font-bold font-mono text-[var(--text-primary)]">Tier 1</div>
          <div className="text-xs text-emerald-600 font-medium">Distinction level pacing</div>
        </div>
      </div>

      {/* Domain Mastery List */}
      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-color)] p-6 shadow-sm space-y-6">
        <h2 className="text-lg font-bold text-[var(--text-primary)]">Medical Domain Mastery Breakdown</h2>
        <div className="space-y-4">
          {domains.map((dom, i) => (
            <div key={i} className="space-y-2 p-4 rounded-xl border border-[var(--border-color)] bg-[var(--surface-hover)]">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <BookOpen className="w-4 h-4 text-[var(--color-accent)]" />
                  <span className="text-sm font-semibold text-[var(--text-primary)]">{dom.name}</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs font-medium px-2.5 py-0.5 rounded-full bg-[var(--color-accent-soft)] text-[var(--color-accent)]">
                    {dom.status}
                  </span>
                  <span className="text-sm font-mono font-bold text-[var(--text-primary)]">{dom.mastery}%</span>
                </div>
              </div>
              <div className="w-full bg-[var(--border-color)] h-2 rounded-full overflow-hidden">
                <div
                  className="bg-[var(--color-accent)] h-full rounded-full transition-all duration-500"
                  style={{ width: `${dom.mastery}%` }}
                />
              </div>
              <div className="flex justify-between text-xs text-[var(--text-secondary)] pt-1">
                <span>Cards Due: {dom.cardsDue}</span>
                <span>Algorithm Interval: 14d avg</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
