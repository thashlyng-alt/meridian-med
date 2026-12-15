import React, { useState } from "react";
import {
  Calendar,
  Clock,
  Sparkles,
  CheckCircle2,
  Plus,
  Trash2,
  BookOpen,
  Target,
  ArrowRight,
  TrendingUp,
} from "lucide-react";
import type { UserProfile, StudyTask } from "../types";
import { getAllCourses, getCourseMeta } from "../data/seedData";

export interface TimetableSlot {
  id: string;
  dayOfWeek: "Monday" | "Tuesday" | "Wednesday" | "Thursday" | "Friday" | "Saturday" | "Sunday";
  startTime: string;
  endTime: string;
  title: string;
  location: string;
  courseId: string;
  notes?: string;
}

const INITIAL_TIMETABLE: TimetableSlot[] = [
  {
    id: "tt-1",
    dayOfWeek: "Monday",
    startTime: "08:00",
    endTime: "10:00",
    title: "Biomedical PBL Case Conference & Pathology Lecture",
    location: "Anatomy Building Room 2",
    courseId: "biomedical",
    notes: "Focus on pathophysiology and differential diagnosis.",
  },
  {
    id: "tt-2",
    dayOfWeek: "Monday",
    startTime: "10:30",
    endTime: "13:00",
    title: "Groote Schuur Ward Clerkship & SBAR Handover",
    location: "GSH Ward E2",
    courseId: "badr_clinical",
    notes: "Practice cardiovascular examination & ECG interpretation.",
  },
  {
    id: "tt-3",
    dayOfWeek: "Tuesday",
    startTime: "09:00",
    endTime: "11:30",
    title: "Integrated Health Systems (IHS) Biostats & Public Health",
    location: "PPH Lecture Theatre",
    courseId: "ihs",
    notes: "Review 2x2 contingency tables and odds ratios.",
  },
  {
    id: "tt-4",
    dayOfWeek: "Wednesday",
    startTime: "08:30",
    endTime: "12:00",
    title: "Family Medicine Primary Care Clinic (PHC)",
    location: "Mitchells Plain Community Health Centre",
    courseId: "badr_family",
    notes: "Chronic care management & motivational interviewing.",
  },
  {
    id: "tt-5",
    dayOfWeek: "Thursday",
    startTime: "14:00",
    endTime: "16:00",
    title: "Clinical isiXhosa & Afrikaans Communication Skills",
    location: "Klipfontein Tutorial Rooms",
    courseId: "badr_isixhosa",
    notes: "Master pain screening and patient rapport phrases.",
  },
];

interface TimetableOptimizerViewProps {
  profile: UserProfile;
  timetable: TimetableSlot[];
  onSaveTimetable: (slots: TimetableSlot[]) => void;
  onAddTasksToPlanner: (tasks: Omit<StudyTask, "id">[]) => void;
}

export const TimetableOptimizerView: React.FC<TimetableOptimizerViewProps> = ({
  profile,
  timetable = INITIAL_TIMETABLE,
  onSaveTimetable,
  onAddTasksToPlanner,
}) => {
  const courses = getAllCourses(profile);
  const [selectedDay, setSelectedDay] = useState<string>("Monday");
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // New Slot Modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [dayInput, setDayInput] = useState<TimetableSlot["dayOfWeek"]>("Monday");
  const [startInput, setStartInput] = useState("08:00");
  const [endInput, setEndInput] = useState("10:00");
  const [titleInput, setTitleInput] = useState("");
  const [locationInput, setLocationInput] = useState("Groote Schuur Hospital");
  const [courseInput, setCourseInput] = useState(courses[0]?.id || "biomedical");
  const [notesInput, setNotesInput] = useState("");

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg(null), 3500);
  };

  const handleAddSlot = (e: React.FormEvent) => {
    e.preventDefault();
    if (!titleInput.trim()) return;
    const slot: TimetableSlot = {
      id: `tt-${Date.now()}`,
      dayOfWeek: dayInput,
      startTime: startInput,
      endTime: endInput,
      title: titleInput.trim(),
      location: locationInput.trim() || "UCT Campus",
      courseId: courseInput,
      notes: notesInput.trim(),
    };
    onSaveTimetable([...timetable, slot]);
    setTitleInput("");
    setNotesInput("");
    setShowAddModal(false);
    showToast("Added timetable session successfully!");
  };

  const handleDeleteSlot = (id: string) => {
    onSaveTimetable(timetable.filter((s) => s.id !== id));
    showToast("Removed timetable session");
  };

  const handleOptimizeStudyPlan = () => {
    const generatedTasks: Omit<StudyTask, "id">[] = timetable.map((slot, idx) => ({
      title: `Pre-Read & Review: ${slot.title}`,
      category: "lecture_review",
      dayLabel: slot.dayOfWeek === "Monday" ? "Today" : slot.dayOfWeek === "Tuesday" ? "Tomorrow" : "This Week",
      suggestedTime: "18:00",
      durationMinutes: 45,
      completed: false,
      gentleTip: `Optimized around your ${slot.startTime} session at ${slot.location}.`,
    }));

    onAddTasksToPlanner(generatedTasks);
    showToast(`Optimized ${generatedTasks.length} study sessions into your Planner!`);
  };

  const daysOfWeek = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;
  const filteredSlots = timetable.filter((s) => s.dayOfWeek === selectedDay);

  return (
    <div className="flex-1 flex flex-col h-full bg-[var(--bg-canvas)] text-[var(--text-primary)] overflow-y-auto p-4 sm:p-6 space-y-6 relative">
      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl bg-[var(--color-accent)] text-white text-xs font-semibold shadow-lg flex items-center gap-2 animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Header Banner */}
      <div className="max-w-6xl mx-auto w-full bg-[var(--bg-surface)] rounded-2xl p-6 border border-[var(--border-dim)] flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-[var(--color-accent)] text-xs font-semibold">
            <Calendar className="w-4 h-4 shrink-0" /> Timetable Sync &amp; Efficiency Optimizer
          </div>
          <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight">
            UCT Clinical &amp; Pre-Clinical Timetable
          </h1>
          <p className="text-[var(--text-muted)] text-xs sm:text-sm max-w-2xl leading-relaxed">
            Align your daily study tasks, ward rounds, and PBL sessions to your official timetable for maximum efficiency.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleOptimizeStudyPlan}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--color-accent-soft)] border border-[var(--color-accent)]/30 text-xs font-semibold text-[var(--color-accent)] hover:brightness-95 transition-all cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            Optimize Study Plan
          </button>
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--color-accent)] text-white text-xs font-semibold hover:brightness-110 transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Session
          </button>
        </div>
      </div>

      {/* Day Selector Strip */}
      <div className="max-w-6xl mx-auto w-full flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {daysOfWeek.map((day) => {
          const count = timetable.filter((s) => s.dayOfWeek === day).length;
          const active = selectedDay === day;
          return (
            <button
              key={day}
              type="button"
              onClick={() => setSelectedDay(day)}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl border text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                active
                  ? "bg-[var(--color-accent-soft)] border-[var(--color-accent)] text-[var(--color-accent)]"
                  : "bg-[var(--bg-surface)] border-[var(--border-dim)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              }`}
            >
              <span>{day}</span>
              <span className="font-mono text-[10px] tabular-nums px-1.5 py-0.5 rounded-full bg-[var(--bg-elevated)]">
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Slots List */}
      <div className="max-w-6xl mx-auto w-full space-y-3">
        {filteredSlots.length === 0 ? (
          <div className="p-8 rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] text-center text-xs text-[var(--text-muted)]">
            No scheduled classes or clerkships for {selectedDay}. Click &ldquo;Add Session&rdquo; above to map out your day.
          </div>
        ) : (
          filteredSlots.map((slot) => {
            const meta = getCourseMeta(slot.courseId, profile);
            return (
              <div
                key={slot.id}
                className="p-4 rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] flex flex-col md:flex-row md:items-center justify-between gap-4 transition-all hover:border-[var(--color-accent)]/40"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-12 h-12 rounded-xl bg-[var(--color-accent-soft)] text-[var(--color-accent)] flex flex-col items-center justify-center shrink-0 font-mono font-bold text-xs">
                    <span>{slot.startTime}</span>
                  </div>
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-[var(--color-accent)]">
                      <span>{meta.shortTitle}</span>
                      <span>·</span>
                      <span className="text-[var(--text-muted)] font-normal">{slot.startTime} – {slot.endTime}</span>
                      <span>·</span>
                      <span className="text-[var(--text-muted)] font-normal">{slot.location}</span>
                    </div>
                    <h3 className="font-display text-sm font-bold text-[var(--text-primary)]">
                      {slot.title}
                    </h3>
                    {slot.notes && (
                      <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                        {slot.notes}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      onAddTasksToPlanner([
                        {
                          title: `Study Session for ${slot.title}`,
                          category: "lecture_review",
                          dayLabel: "Today",
                          suggestedTime: slot.startTime,
                          durationMinutes: 45,
                          completed: false,
                          gentleTip: `Linked to timetable slot at ${slot.location}.`,
                        },
                      ]);
                      showToast(`Added study session for "${slot.title}" to Planner!`);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-xs font-semibold text-[var(--color-accent)] hover:border-[var(--color-accent)] cursor-pointer"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    Add to Planner
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteSlot(slot.id)}
                    className="p-1.5 text-[var(--text-muted)] hover:text-red-600 rounded-lg cursor-pointer"
                    title="Delete session"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Add Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-4">
          <form
            onSubmit={handleAddSlot}
            className="w-full max-w-lg rounded-2xl border border-[var(--border-bright)] bg-[var(--bg-surface)] p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-[var(--text-primary)]">
                Add Timetable Session
              </h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-1.5 rounded-lg hover:bg-[var(--bg-elevated)] text-[var(--text-muted)] cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-medium mb-1 text-[var(--text-muted)]">Day of Week</label>
                <select
                  value={dayInput}
                  onChange={(e) => setDayInput(e.target.value as TimetableSlot["dayOfWeek"])}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                >
                  {daysOfWeek.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-medium mb-1 text-[var(--text-muted)]">Course</label>
                <select
                  value={courseInput}
                  onChange={(e) => setCourseInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                >
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.shortTitle}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-medium mb-1 text-[var(--text-muted)]">Start Time</label>
                <input
                  type="time"
                  value={startInput}
                  onChange={(e) => setStartInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                />
              </div>
              <div>
                <label className="block font-medium mb-1 text-[var(--text-muted)]">End Time</label>
                <input
                  type="time"
                  value={endInput}
                  onChange={(e) => setEndInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                />
              </div>
            </div>

            <div className="text-xs">
              <label className="block font-medium mb-1 text-[var(--text-muted)]">Session Title</label>
              <input
                type="text"
                required
                value={titleInput}
                onChange={(e) => setTitleInput(e.target.value)}
                placeholder="e.g. Ward Round & Cardiology Tutorial"
                className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-[var(--text-primary)] font-semibold"
              />
            </div>

            <div className="text-xs">
              <label className="block font-medium mb-1 text-[var(--text-muted)]">Location / Hospital / Room</label>
              <input
                type="text"
                value={locationInput}
                onChange={(e) => setLocationInput(e.target.value)}
                placeholder="e.g. Groote Schuur Hospital Ward E2"
                className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
              />
            </div>

            <div className="text-xs">
              <label className="block font-medium mb-1 text-[var(--text-muted)]">Notes / Focus</label>
              <textarea
                rows={2}
                value={notesInput}
                onChange={(e) => setNotesInput(e.target.value)}
                placeholder="Key learning objectives or preparation notes..."
                className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="px-4 py-2 rounded-xl border border-[var(--border-dim)] text-xs font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[var(--color-accent)] text-white text-xs font-semibold hover:brightness-110 cursor-pointer"
              >
                Save Session
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
