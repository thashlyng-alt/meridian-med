import React, { useState } from "react";
import {
  ArrowRight,
  Activity,
  Box,
  CheckCircle2,
  Eye,
  Film,
  GitBranch,
  Layers,
  Mic,
  Pencil,
  Sparkles,
  Timer,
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
  badge: string;
  title: string;
  tagline: string;
  description: string;
  keySteps: string[];
  primaryActionLabel: string;
  targetView?: WorkspaceView;
  specialAction?: "video_pip" | "focus_timer";
  icon: React.ComponentType<{ className?: string }>;
  accentColor: string;
}

const TOUR_SLIDES: TourSlide[] = [
  {
    id: "occlusion-tape",
    badge: "Active Recall",
    title: "Diagram Occlusion Tape",
    tagline: "Turn textbook figures & histology slides into Anki-style flashcards",
    description:
      "Study diagrams effectively by hiding labels with interactive opaque tape strips directly inside Gray's Textbook, uploaded course PDFs, or image slides. Test yourself with 'Reveal One' or 'Hide All', then click 'Make Recall Cards' to generate permanent spaced repetition flashcards.",
    keySteps: [
      "Open any Gray's plate or uploaded PDF and toggle 'Occlusion Tape'.",
      "Click and drag over anatomical labels or definitions to draw tape strips.",
      "Click 'Make Recall Cards'—each taped region turns into a flashcard with interactive pulsing tape.",
    ],
    primaryActionLabel: "Open Gray's Textbook in Atlas",
    targetView: "anatomy",
    icon: Pencil,
    accentColor: "emerald",
  },
  {
    id: "knolling-layouts",
    badge: "3D Anatomy Atlas",
    title: "Knolling & Grid Disassembly",
    tagline: "Deconstruct 3D structures onto museum trays with snap-back physics",
    description:
      "Instead of standard radial explosion, organize the human body into structured museum grids. Switch between 'Tray (grouped by system)', 'By Size (largest first)', or 'Side by Side (standing figures)'. Tap any knolled organ to snap it back onto the skeletal frame.",
    keySteps: [
      "Open the 3D Anatomy Atlas and click 'Layout & Knolling' in the controls HUD.",
      "Pick 'Tray' to group organs by system, or 'By Size' to arrange all structures by volume.",
      "Toggle 'Tap to Snap Back' and click any floating organ to return it to the skeleton.",
    ],
    primaryActionLabel: "Open 3D Atlas Knolling",
    targetView: "anatomy",
    icon: Box,
    accentColor: "sky",
  },
  {
    id: "organ-studio",
    badge: "Physiology Simulation",
    title: "Organ Studio & Live Waveforms",
    tagline: "Synchronized lung breathing BPM & cardiac ECG telemetry",
    description:
      "Experience dynamic physiology alongside 3D gross anatomy. Activate the Organ Studio to adjust respiratory rates (breathing lungs with realistic tidal volume scaling) or simulate cardiac contractility with a live synchronized lead-II ECG rhythm strip.",
    keySteps: [
      "Inside the 3D Atlas, tap the 'Organ Studio' toggle in the bottom controls HUD.",
      "Select 'Lungs' or 'Heart' to isolate the organ with dedicated physiology tools.",
      "Adjust the BPM slider to see real-time expansion and synchronized ECG waveform spikes.",
    ],
    primaryActionLabel: "Launch Organ Studio",
    targetView: "anatomy",
    icon: Activity,
    accentColor: "rose",
  },
  {
    id: "lecture-recorder",
    badge: "AI Ward Audio",
    title: "Lecture Audio to 3D Auto-Linking",
    tagline: "Record lectures, get AI transcripts, and tap terms to rotate 3D models",
    description:
      "Record ward teaching or clinical lectures right in your browser. Gemini AI transcribes and formats the audio into timestamped segments, summarizes key exam pearls, and auto-detects mentioned anatomical terms. Clicking any highlighted organ rotates the 3D Atlas straight to that structure.",
    keySteps: [
      "Go to 'Ward Audio & Podcasts' and switch to the 'Lecture Recorder' tab.",
      "Record in-person teaching or upload an audio file with 0.75x–2.0x playback controls.",
      "Click 'AI Clean & Transcribe'—click any detected anatomical term to jump straight into the 3D model.",
    ],
    primaryActionLabel: "Open Lecture Recorder",
    targetView: "podcast_mode",
    icon: Mic,
    accentColor: "violet",
  },
  {
    id: "video-pip",
    badge: "Multitasking Tool",
    title: "Floating Video Mini-Player & Frame Capture",
    tagline: "Watch dissection videos anywhere with 1-tap AI frame analysis",
    description:
      "Keep lecture or dissection videos in a movable, resizable Picture-in-Picture window while exploring 3D models or flashcards. Use the 1-tap 'Capture Frame' button to send any confusing slide directly to Study Buddy for clinical explanation or map structures onto the 3D Atlas.",
    keySteps: [
      "Click the 'Video PiP' button in the top navigation bar to summon the floating player.",
      "Load a local video file (MP4/WebM) or paste a direct video stream link.",
      "Tap 'Capture Frame' -> 'Explain in Study Buddy' or 'Map to 3D Atlas'.",
    ],
    primaryActionLabel: "Summon Video PiP",
    specialAction: "video_pip",
    icon: Film,
    accentColor: "amber",
  },
  {
    id: "pathway-canvas",
    badge: "Interactive Mind Maps",
    title: "Interactive Medical Pathway Canvas",
    tagline: "Drag, connect, and AI-generate clinical decision trees and cascades",
    description:
      "Medical knowledge revolves around pathways—from the Coagulation Cascade and Brachial Plexus to the Renin-Angiotensin-Aldosterone System (RAAS). Build interactive flowcharts with draggable nodes, clinical pearls, and red-flag alerts, or generate custom pathways from your lecture notes with Gemini AI.",
    keySteps: [
      "Open 'Pathway Canvas' from the sidebar navigation.",
      "Choose from starter clinical templates (Brachial Plexus, Coagulation, RAAS).",
      "Click 'Generate Pathway with AI' to build custom decision trees from any clinical topic.",
    ],
    primaryActionLabel: "Open Pathway Canvas",
    targetView: "pathway_canvas",
    icon: GitBranch,
    accentColor: "indigo",
  },
];

export const FeatureDiscoveryTourModal: React.FC<FeatureDiscoveryTourModalProps> = ({
  isOpen,
  onClose,
  onOpenView,
  onOpenVideoPip,
  onOpenFocusTimer,
}) => {
  const [activeSlideIndex, setActiveSlideIndex] = useState(0);

  if (!isOpen) return null;

  const currentSlide = TOUR_SLIDES[activeSlideIndex];
  const Icon = currentSlide.icon;

  const handleAction = () => {
    if (currentSlide.specialAction === "video_pip") {
      onOpenVideoPip?.();
      onClose();
    } else if (currentSlide.specialAction === "focus_timer") {
      onOpenFocusTimer?.();
      onClose();
    } else if (currentSlide.targetView) {
      onOpenView(currentSlide.targetView);
      onClose();
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-5 bg-black/65 backdrop-blur-sm animate-in fade-in duration-200"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-[var(--bg-surface)] text-[var(--text-primary)] rounded-3xl border border-[var(--border-bright)] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
      >
        {/* Header Bar */}
        <div className="px-5 py-4 border-b border-[var(--border-dim)] bg-[var(--bg-elevated)] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-[var(--color-accent-soft)] text-[var(--color-accent)] flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-sm font-bold truncate">
                Pro Study Features &amp; Capabilities
              </h2>
              <p className="text-[11px] text-[var(--text-muted)] truncate">
                Master the 6 modern study features integrated into Meridian Med
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Feature Selector Tabs */}
        <div className="flex items-center gap-1.5 px-4 py-2 border-b border-[var(--border-dim)] bg-[var(--bg-canvas)] overflow-x-auto no-scrollbar shrink-0">
          {TOUR_SLIDES.map((slide, idx) => {
            const SlideIcon = slide.icon;
            const isSelected = idx === activeSlideIndex;
            return (
              <button
                key={slide.id}
                type="button"
                onClick={() => setActiveSlideIndex(idx)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors shrink-0 ${
                  isSelected
                    ? "bg-[var(--bg-surface)] border border-[var(--color-accent)] text-[var(--color-accent)] shadow-xs"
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
            <div className="w-12 h-12 rounded-2xl bg-[var(--color-accent-soft)] border border-[var(--color-accent)]/30 text-[var(--color-accent)] flex items-center justify-center shrink-0">
              <Icon className="w-6 h-6" />
            </div>
            <div className="min-w-0 flex-1">
              <span className="inline-block px-2 py-0.5 rounded-md text-[10.5px] font-bold uppercase tracking-wider bg-[var(--bg-elevated)] text-[var(--color-accent)] border border-[var(--border-dim)] mb-1">
                {currentSlide.badge}
              </span>
              <h3 className="font-display text-lg font-bold text-[var(--text-primary)]">
                {currentSlide.title}
              </h3>
              <p className="text-xs font-medium text-[var(--text-muted)] mt-0.5">
                {currentSlide.tagline}
              </p>
            </div>
          </div>

          <p className="text-xs sm:text-[13px] leading-relaxed text-[var(--text-secondary)] bg-[var(--bg-elevated)]/60 p-4 rounded-2xl border border-[var(--border-dim)]">
            {currentSlide.description}
          </p>

          <div className="space-y-2">
            <h4 className="text-[11.5px] font-bold text-[var(--text-primary)] uppercase tracking-wider">
              Quick How-To
            </h4>
            <div className="space-y-2">
              {currentSlide.keySteps.map((step, sIdx) => (
                <div
                  key={sIdx}
                  className="flex items-start gap-2.5 text-xs text-[var(--text-primary)]"
                >
                  <span className="w-5 h-5 rounded-full bg-[var(--color-accent-soft)] text-[var(--color-accent)] text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                    {sIdx + 1}
                  </span>
                  <span className="leading-snug">{step}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 border-t border-[var(--border-dim)] bg-[var(--bg-elevated)] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-1.5">
            {TOUR_SLIDES.map((_, dotIdx) => (
              <button
                key={dotIdx}
                type="button"
                onClick={() => setActiveSlideIndex(dotIdx)}
                className={`w-2 h-2 rounded-full transition-all cursor-pointer ${
                  dotIdx === activeSlideIndex
                    ? "w-6 bg-[var(--color-accent)]"
                    : "bg-[var(--border-bright)] hover:bg-[var(--text-muted)]"
                }`}
                title={`Go to slide ${dotIdx + 1}`}
              />
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-xl border border-[var(--border-dim)] hover:bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-muted)] cursor-pointer"
            >
              Done
            </button>
            <button
              type="button"
              onClick={handleAction}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-[var(--color-accent)] text-white text-xs font-semibold hover:brightness-110 cursor-pointer shadow-sm transition-all"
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
