import React, { useState } from "react";
import {
  ArrowRight,
  BookOpen,
  Box,
  CalendarCheck,
  GraduationCap,
  Layers,
  PenTool,
  X,
} from "lucide-react";
import type { WorkspaceView } from "../types";

interface FeatureDiscoveryTourModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenView: (view: WorkspaceView) => void;
  onOpenVideoPip?: () => void;
  onOpenFocusTimer?: () => void;
}

interface TourSlide {
  id: string;
  stepLabel: string;
  title: string;
  tagline: string;
  description: string;
  keySteps: string[];
  primaryActionLabel: string;
  targetView: WorkspaceView;
  icon: React.ComponentType<{ className?: string }>;
}

const TOUR_SLIDES: TourSlide[] = [
  {
    id: "courses-cases",
    stepLabel: "Step 1 of 6",
    title: "Courses & Cases",
    tagline: "Keep every lecture, PBL case, and past paper in one organized home",
    description:
      "Start each week by dropping your UCT lecture slides, case guides, and past exam papers here. Past papers automatically sort into clean year-by-year and OSCE dropdown folders so nothing feels cluttered.",
    keySteps: [
      "Open Courses & Cases and choose your block (Biomedical, IHS, Clinical Skills, or Languages).",
      "Switch tabs at the top between Courses & Notes, Case Details & LOs, and Past Papers & Library.",
      "Click any past paper or slide deck to read, annotate with your pen, or ask Study Chat.",
    ],
    primaryActionLabel: "Open Courses & Cases",
    targetView: "courses",
    icon: GraduationCap,
  },
  {
    id: "study-chat",
    stepLabel: "Step 2 of 6",
    title: "Study Chat",
    tagline: "Ask questions grounded strictly in your uploaded slides and cases",
    description:
      "Check the notes you want on the left, then ask Study Buddy to break down mechanisms, spot examiner traps, or test you with single-best-answer questions. When an answer clicks, save flashcards in one tap.",
    keySteps: [
      "Tick only the lecture files you are studying today in the left Sources list.",
      "Ask plain questions or tap 'Explain Simpler' / '60s Ward Pitch' below any answer.",
      "Click 'Save Flashcards' on any good explanation to send cards straight to Flashcards.",
    ],
    primaryActionLabel: "Open Study Chat",
    targetView: "notebook",
    icon: BookOpen,
  },
  {
    id: "scribe-lab",
    stepLabel: "Step 3 of 6",
    title: "Scribing Lab (Tablet Pen)",
    tagline: "Write by hand with palm rejection on your Lenovo Tab 11",
    description:
      "Take live lecture notes by typing or switch to Pen / Stylus mode to write and draw pathways by hand. Touch input is ignored automatically while your stylus touches the screen, and your sketches can go straight into Study Chat.",
    keySteps: [
      "Tap 'Pen / Stylus' to write on Lined, Grid, or Blank paper with Undo and Eraser tools.",
      "Tap 'AI Polish' to turn rough lecture notes into structured exam pearls.",
      "Tap 'Ask Study Chat' to send your typed notes and handwritten sketch for explanation or quizzing.",
    ],
    primaryActionLabel: "Open Scribing Lab",
    targetView: "scribe_lab",
    icon: PenTool,
  },
  {
    id: "anatomy-3d",
    stepLabel: "Step 4 of 6",
    title: "3D Anatomy & Diagram Tape",
    tagline: "Spin organs in 3D, read Gray's plates, and hide labels to self-test",
    description:
      "Use the 3D Atlas whenever a PBL case involves anatomical relationships. Open Gray's plates or uploaded diagrams with Occlusion Tape to cover labels and convert them straight into flashcards.",
    keySteps: [
      "Search any structure or pick a body system to isolate organs in 3D.",
      "Toggle 'Occlusion Tape' on Gray's plates or PDFs to hide labels and test recall.",
      "Tap 'Make Recall Cards' to turn taped diagrams into spaced-repetition flashcards.",
    ],
    primaryActionLabel: "Open 3D Anatomy",
    targetView: "anatomy",
    icon: Box,
  },
  {
    id: "recall-exams",
    stepLabel: "Step 5 of 6",
    title: "Flashcards & Timed Exams",
    tagline: "Daily 15-minute active recall plus timed SBA mock exams",
    description:
      "Consistent daily recall is the fastest path to the Dean's Merit List. Clear your due flashcards every morning, then open Exams & Quizzes from the sidebar to run timed MCQ blocks and automatically track weak spots.",
    keySteps: [
      "Open Flashcards daily and clear your due cards before starting new lectures.",
      "Tap 'Upload' or snap a photo of notes/slides to generate a fresh flashcard deck.",
      "Open 'Exams & Quizzes' in the sidebar to sit timed blocks and target weak topics.",
    ],
    primaryActionLabel: "Open Flashcards",
    targetView: "recall",
    icon: Layers,
  },
  {
    id: "planner-timetable",
    stepLabel: "Step 6 of 6",
    title: "Study Planner & Timetable",
    tagline: "Map your weekly timetable, exam countdowns, and 25m focus blocks",
    description:
      "Add your exam dates and weekly classes so you never fall behind mid-block. Use the countdown planner to break weak spots into calm 25-minute sessions using the top-bar focus timer.",
    keySteps: [
      "Add your upcoming test and OSCE dates in Study Planner to see daily countdowns.",
      "Open 'Weekly Timetable' to enter lectures and ward times and turn them into review tasks.",
      "Use the Focus Timer in the top bar for calm 25-minute blocks without burnout.",
    ],
    primaryActionLabel: "Open Study Planner",
    targetView: "planner",
    icon: CalendarCheck,
  },
];

export const FeatureDiscoveryTourModal: React.FC<FeatureDiscoveryTourModalProps> = ({
  isOpen,
  onClose,
  onOpenView,
}) => {
  const [activeSlideIndex, setActiveSlideIndex] = useState(0);

  if (!isOpen) return null;

  const currentSlide = TOUR_SLIDES[activeSlideIndex];
  const Icon = currentSlide.icon;

  const handleAction = () => {
    onOpenView(currentSlide.targetView);
    onClose();
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-5 bg-black/65 backdrop-blur-sm animate-in fade-in duration-200"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-[var(--bg-surface)] text-[var(--text-primary)] rounded-2xl border border-[var(--border-bright)] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
      >
        {/* Header Bar */}
        <div className="px-5 py-4 border-b border-[var(--border-dim)] bg-[var(--bg-elevated)] flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2 className="font-display text-sm sm:text-base font-semibold truncate">
              How to Use Meridian Med
            </h2>
            <p className="text-xs text-[var(--text-muted)] truncate">
              Simple 6-step weekly workflow for Year 3 &amp; exam excellence
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close guide"
            className="p-1.5 rounded-lg hover:bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Step Selector Tabs */}
        <div className="flex items-center gap-1.5 px-4 py-2 border-b border-[var(--border-dim)] bg-[var(--bg-canvas)] overflow-x-auto no-scrollbar shrink-0">
          {TOUR_SLIDES.map((slide, idx) => {
            const SlideIcon = slide.icon;
            const isSelected = idx === activeSlideIndex;
            return (
              <button
                key={slide.id}
                type="button"
                onClick={() => setActiveSlideIndex(idx)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer transition-colors shrink-0 ${
                  isSelected
                    ? "bg-[var(--bg-surface)] border border-[var(--color-accent)] text-[var(--color-accent)]"
                    : "text-[var(--text-muted)] hover:text-[var(--text-primary)] border border-transparent"
                }`}
              >
                <SlideIcon className="w-3.5 h-3.5" />
                <span>{slide.title}</span>
              </button>
            );
          })}
        </div>

        {/* Slide Content Body */}
        <div className="flex-1 p-5 sm:p-6 overflow-y-auto space-y-5">
          <div className="flex items-start gap-4">
            <div className="w-11 h-11 rounded-xl bg-[var(--color-accent-soft)] border border-[var(--color-accent)]/30 text-[var(--color-accent)] flex items-center justify-center shrink-0">
              <Icon className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-[var(--color-accent)] mb-0.5">
                {currentSlide.stepLabel}
              </p>
              <h3 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                {currentSlide.title}
              </h3>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                {currentSlide.tagline}
              </p>
            </div>
          </div>

          <p className="text-xs sm:text-[13px] leading-relaxed text-[var(--text-primary)] bg-[var(--bg-elevated)]/60 p-4 rounded-xl border border-[var(--border-dim)]">
            {currentSlide.description}
          </p>

          <div className="space-y-2.5">
            <h4 className="text-xs font-semibold text-[var(--text-primary)]">
              What to do
            </h4>
            <div className="space-y-2">
              {currentSlide.keySteps.map((step, sIdx) => (
                <div
                  key={sIdx}
                  className="flex items-start gap-2.5 text-xs text-[var(--text-primary)]"
                >
                  <span className="w-5 h-5 rounded-full bg-[var(--color-accent-soft)] text-[var(--color-accent)] text-[11px] font-semibold font-mono tabular-nums flex items-center justify-center shrink-0 mt-0.5">
                    {sIdx + 1}
                  </span>
                  <span className="leading-relaxed">{step}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 border-t border-[var(--border-dim)] bg-[var(--bg-elevated)] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={activeSlideIndex === 0}
              onClick={() => setActiveSlideIndex((i) => Math.max(0, i - 1))}
              className="px-3 py-1.5 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)] disabled:opacity-40 cursor-pointer"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={activeSlideIndex === TOUR_SLIDES.length - 1}
              onClick={() =>
                setActiveSlideIndex((i) => Math.min(TOUR_SLIDES.length - 1, i + 1))
              }
              className="px-3 py-1.5 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)] disabled:opacity-40 cursor-pointer"
            >
              Next Step
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-lg border border-[var(--border-dim)] hover:bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-muted)] cursor-pointer"
            >
              Done
            </button>
            <button
              type="button"
              onClick={handleAction}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[var(--color-accent)] text-white text-xs font-semibold hover:brightness-110 cursor-pointer transition-all whitespace-nowrap"
            >
              <span>{currentSlide.primaryActionLabel}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
