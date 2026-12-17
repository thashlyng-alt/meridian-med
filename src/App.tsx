import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  BookOpen,
  Box,
  CalendarCheck,
  Check,
  ChevronDown,
  ChevronRight,
  FolderArchive,
  FolderKanban,
  GraduationCap,
  HelpCircle,
  Hospital,
  Layers,
  Loader2,
  Menu,
  Moon,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Stethoscope,
  Sun,
  Trash2,
  X,
  HardDriveDownload,
  WifiOff,
  ShieldAlert,
  Timer,
  Play,
  Pause,
  Sparkles,
  Star,
  Film,
  Keyboard,
  MoreHorizontal,
  Upload,
  PenTool,
  Calendar,
} from "lucide-react";
import type {
  AttachmentPayload,
  BodySystemId,
  ChatMessage,
  ClinicalCase,
  CourseId,
  CourseResourceKind,
  CourseUpload,
  ExamMilestone,
  ExamTrack,
  Flashcard,
  FlashcardDeck,
  NotebookLayoutMode,
  NotebookSource,
  ResourceVaultItem,
  StudySession,
  StudyTask,
  TailoredExamPaper,
  TailoredLabContext,
  ThinkingDepth,
  TutorMode,
  UserProfile,
  WeakSpotTopic,
  WorkspacePresetId,
  WorkspaceView,
  SavedQuiz,
  StudyStats,
  AskLaterItem,
  TeachBackResult,
  SavedMnemonicSet,
  SmartStudySet,
  TurboStudyPack,
  CustomUWorldBank,
  MeridianUiAction,
  AiQuotaSnapshot,
  TokenUsageSnapshot,
} from "./types";
import type { StudyLabTab } from "./components/StudyLabView";
import { useTheme } from "./ThemeContext";

import {
  DEFAULT_USER_PROFILE,
  INITIAL_CASES,
  INITIAL_COURSE_UPLOADS,
  INITIAL_DECKS,
  INITIAL_EXAMS,
  INITIAL_NOTEBOOK_SOURCES,
  INITIAL_RESOURCE_VAULT,
  INITIAL_STUDY_TASKS,
  TRACK_LABELS,
  WORKSPACE_PRESETS,
  getCourseMeta,
} from "./data/seedData";
import { parseReasoningAndAnswer } from "./utils/streamParser";
import { parseClaudeMcqBank } from "./utils/mcqBankParser";
import { buildOfflineDeckFromNotes } from "./utils/offlineStudyEngine";
import {
  deleteVaultFilePayload,
  pruneOrphanedVaultPayloads,
  retrieveRelevantVaultContext,
} from "./utils/fileVault";
import { NotebookWorkspace, type SavedStudioEntry } from "./components/NotebookWorkspace";
import {
  DEFAULT_BEDSIDE_BOARD,
  INITIAL_WARD_ENCOUNTERS,
  INITIAL_WARD_PROCEDURES,
  INITIAL_WARD_SHIFTS,
  type BedsidePatientCard,
  type PatientEncounter,
  type ProcedureItem,
  type SavedResearchItem,
  type ShiftEntry,
} from "./data/wardSeedData";
import { type OsceAttempt } from "./components/OsceSimulatorView";
import { OfflineIndicator, PWAInstallButton } from "./components/PWAControls";
import { SyncButton } from "./components/SyncButton";
import { type CustomGuidelineItem } from "./components/ClinicalToolkitModal";
import {
  QuickUploadModal,
  saveVaultFilePayload,
  inferResourceCategoryFromText,
  type ExtractedSimpleFile,
  type QuickUploadCloudContext,
} from "./components/SimpleResourceUploader";
import {
  CloudDrivePicker,
  type CloudPickedFile,
  type CloudProviderId,
} from "./components/CloudDrivePicker";
import { type ScribeNote } from "./components/ScribeLabView";
import { type TimetableSlot } from "./components/TimetableOptimizerView";
import { FocusTimerProvider, useFocusTimer } from "./FocusTimerContext";
import { FloatingFocusTimer } from "./components/FloatingFocusTimer";
import { ViewErrorBoundary } from "./components/ViewErrorBoundary";
import { registerSyncKeys, useCloudSync } from "./hooks/useCloudSync";

const StudyLabView = lazy(() =>
  import("./components/StudyLabView").then((m) => ({ default: m.StudyLabView }))
);
const OfflineHubView = lazy(() =>
  import("./components/OfflineHubView").then((m) => ({ default: m.OfflineHubView }))
);
const CaseOrganizer = lazy(() =>
  import("./components/CaseOrganizer").then((m) => ({ default: m.CaseOrganizer }))
);
const CoursesHub = lazy(() =>
  import("./components/CoursesHub").then((m) => ({ default: m.CoursesHub }))
);
const AnatomyAtlas3D = lazy(() =>
  import("./components/AnatomyAtlas3D").then((m) => ({ default: m.AnatomyAtlas3D }))
);
const StudyPlanner = lazy(() =>
  import("./components/StudyPlanner").then((m) => ({ default: m.StudyPlanner }))
);
const ActiveRecallStudio = lazy(() =>
  import("./components/ActiveRecallStudio").then((m) => ({ default: m.ActiveRecallStudio }))
);
const OsceSimulatorView = lazy(() =>
  import("./components/OsceSimulatorView").then((m) => ({ default: m.OsceSimulatorView }))
);
const ClinicalDiagnosticsLab = lazy(() =>
  import("./components/ClinicalDiagnosticsLab").then((m) => ({ default: m.ClinicalDiagnosticsLab }))
);
const WardLogView = lazy(() =>
  import("./components/WardLogView").then((m) => ({ default: m.WardLogView }))
);
const ResourcesVaultView = lazy(() =>
  import("./components/ResourcesVaultView").then((m) => ({ default: m.ResourcesVaultView }))
);
const PathwayCanvasView = lazy(() =>
  import("./components/PathwayCanvasView").then((m) => ({ default: m.PathwayCanvasView }))
);
const ScribeLabView = lazy(() =>
  import("./components/ScribeLabView").then((m) => ({ default: m.ScribeLabView }))
);
const TimetableOptimizerView = lazy(() =>
  import("./components/TimetableOptimizerView").then((m) => ({ default: m.TimetableOptimizerView }))
);
const ProfileCustomizerModal = lazy(() =>
  import("./components/ProfileCustomizerModal").then((m) => ({ default: m.ProfileCustomizerModal }))
);
const ThemeModal = lazy(() =>
  import("./components/ThemeModal").then((m) => ({ default: m.ThemeModal }))
);
const ClinicalToolkitModal = lazy(() =>
  import("./components/ClinicalToolkitModal").then((m) => ({ default: m.ClinicalToolkitModal }))
);
const CommandPaletteModal = lazy(() =>
  import("./components/CommandPaletteModal").then((m) => ({ default: m.CommandPaletteModal }))
);
const ReadinessBriefingModal = lazy(() =>
  import("./components/ReadinessBriefingModal").then((m) => ({ default: m.ReadinessBriefingModal }))
);
const FloatingVideoMiniPlayer = lazy(() =>
  import("./components/FloatingVideoMiniPlayer").then((m) => ({ default: m.FloatingVideoMiniPlayer }))
);
const FeatureDiscoveryTourModal = lazy(() =>
  import("./components/FeatureDiscoveryTourModal").then((m) => ({ default: m.FeatureDiscoveryTourModal }))
);

const ViewLoadingFallback: React.FC<{ label?: string }> = ({ label }) => (
  <div className="flex-1 flex items-center justify-center p-8 text-xs text-[var(--text-muted)]">
    <div className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-surface)] shadow-xs">
      <Loader2 className="w-4 h-4 animate-spin text-[var(--color-accent)] shrink-0" />
      <span>Loading {label || "workspace"}...</span>
    </div>
  </div>
);

const TopBarFocusBadge: React.FC<{ onOpenFocusStats: () => void }> = ({
  onOpenFocusStats,
}) => {
  const {
    timerMode,
    secondsRemaining,
    stopwatchSeconds,
    isTimerRunning,
    isActiveSession,
    floatingTimerOpen,
    setFloatingTimerOpen,
    toggleTimerRunning,
    formatTimer,
  } = useFocusTimer();

  const displaySeconds =
    timerMode === "stopwatch" ? stopwatchSeconds : secondsRemaining;

  const modeLabel =
    timerMode === "focus"
      ? "Focus"
      : timerMode === "shortBreak"
      ? "Break"
      : timerMode === "longBreak"
      ? "Long Break"
      : timerMode === "examBlock"
      ? "Exam Block"
      : "Stopwatch";

  return (
    <div
      className={`inline-flex items-center rounded-xl border overflow-hidden shrink-0 transition-colors ${
        isActiveSession || floatingTimerOpen
          ? "border-[var(--color-accent)]/40 bg-[var(--color-accent-soft)] text-[var(--text-primary)]"
          : "border-[var(--border-dim)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
      }`}
    >
      <button
        type="button"
        onClick={() => setFloatingTimerOpen((v) => !v)}
        onDoubleClick={onOpenFocusStats}
        title={`Toggle Floating Focus / Exam Timer (${modeLabel})`}
        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-mono font-semibold tabular-nums hover:brightness-95 transition cursor-pointer whitespace-nowrap ${
          isActiveSession || floatingTimerOpen
            ? "text-[var(--color-accent)]"
            : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
        }`}
      >
        <Timer className="w-3.5 h-3.5 shrink-0" />
        <span>
          {isActiveSession ? formatTimer(displaySeconds) : "Timer"}
        </span>
      </button>
      {isActiveSession && (
        <button
          type="button"
          onClick={toggleTimerRunning}
          aria-label={isTimerRunning ? "Pause focus timer" : "Resume focus timer"}
          title={isTimerRunning ? "Pause timer" : "Resume timer"}
          className="px-2 py-1.5 border-l border-[var(--color-accent)]/25 text-[var(--color-accent)] hover:bg-[var(--color-accent)] hover:text-white transition-colors cursor-pointer"
        >
          {isTimerRunning ? (
            <Pause className="w-3 h-3" />
          ) : (
            <Play className="w-3 h-3" />
          )}
        </button>
      )}
    </div>
  );
};

const STORAGE_KEYS = {
  sessions: "meridian_med_sessions_v2",
  sources: "meridian_med_sources_v2",
  cases: "meridian_med_cases_v1",
  courseUploads: "meridian_med_courses_v1",
  profile: "meridian_med_profile_v1",
  tasks: "meridian_med_tasks_v2",
  exams: "meridian_med_exams_v2",
  decks: "meridian_med_decks_v2",
  weakSpots: "meridian_med_weakspots_v1",
  theme: "meridian_med_theme_v2",
  track: "meridian_med_track_v2",
  wardProcedures: "meridian_ward_procedures",
  wardEncounters: "meridian_ward_encounters",
  wardShifts: "meridian_ward_shifts_v1",
  wardSavedArticles: "meridian_ward_saved_articles_v1",
  resourceVault: "meridian_med_resources_v1",
  tailoredExams: "meridian_med_tailored_exams_v1",
  quizzes: "meridian_quizzes_v1",
  studyStats: "meridian_study_stats_v1",
  askLaterQueue: "meridian_ask_later_queue_v1",
  teachBackHistory: "meridian_teach_back_history_v1",
  savedMnemonics: "meridian_saved_mnemonics_v1",
  turboPacks: "meridian_turbo_packs_v1",
  smartStudySets: "meridian_smart_study_sets_v1",
  customUWorldBanks: "meridian_custom_uworld_bank_v1",
  osceAttempts: "meridian_osce_attempts_v1",
  wardBedsideBoard: "meridian_ward_bedside_board_v1",
  studioLibrary: "meridian_studio_library_v1",
  customGuidelines: "meridian_custom_guidelines",
  disclaimerAccepted: "meridian_disclaimer_accepted_v1",
};

registerSyncKeys([
  STORAGE_KEYS.sessions,
  STORAGE_KEYS.sources,
  STORAGE_KEYS.cases,
  STORAGE_KEYS.courseUploads,
  STORAGE_KEYS.profile,
  STORAGE_KEYS.tasks,
  STORAGE_KEYS.exams,
  STORAGE_KEYS.decks,
  STORAGE_KEYS.weakSpots,
  STORAGE_KEYS.track,
  STORAGE_KEYS.wardProcedures,
  STORAGE_KEYS.wardEncounters,
  STORAGE_KEYS.wardShifts,
  STORAGE_KEYS.wardSavedArticles,
  STORAGE_KEYS.resourceVault,
  STORAGE_KEYS.tailoredExams,
  STORAGE_KEYS.quizzes,
  STORAGE_KEYS.studyStats,
  STORAGE_KEYS.askLaterQueue,
  STORAGE_KEYS.teachBackHistory,
  STORAGE_KEYS.savedMnemonics,
  STORAGE_KEYS.turboPacks,
  STORAGE_KEYS.smartStudySets,
  STORAGE_KEYS.customUWorldBanks,
  STORAGE_KEYS.osceAttempts,
  STORAGE_KEYS.wardBedsideBoard,
  STORAGE_KEYS.studioLibrary,
  STORAGE_KEYS.customGuidelines,
]);


function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function saveToStorage(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // QuotaExceededError recovery: compact bulky preview/content payloads if array items exist
    try {
      if (Array.isArray(value)) {
        const compacted = value.map((item) => {
          if (item && typeof item === "object") {
            const copy = { ...(item as Record<string, unknown>) };
            if (typeof copy.previewText === "string" && copy.previewText.length > 2500) {
              copy.previewText = copy.previewText.slice(0, 2500);
            }
            if (typeof copy.content === "string" && copy.content.length > 10000) {
              copy.content = copy.content.slice(0, 10000);
            }
            return copy;
          }
          return item;
        });
        localStorage.setItem(key, JSON.stringify(compacted));
      }
    } catch {
      /* ignore remaining storage quota errors; IndexedDB & cloud sync keep full payloads */
    }
  }
}

const pendingStorageWrites = new Map<string, { value: unknown; timer: number }>();

function flushScheduledStorage(): void {
  pendingStorageWrites.forEach((entry, key) => {
    window.clearTimeout(entry.timer);
    saveToStorage(key, entry.value);
  });
  pendingStorageWrites.clear();
}

function scheduleSaveToStorage(key: string, value: unknown, delayMs = 450): void {
  const existing = pendingStorageWrites.get(key);
  if (existing) window.clearTimeout(existing.timer);
  const timer = window.setTimeout(() => {
    pendingStorageWrites.delete(key);
    saveToStorage(key, value);
  }, delayMs);
  pendingStorageWrites.set(key, { value, timer });
}

function normalizeTrack(value: unknown): ExamTrack {
  if (typeof value === "string" && value in TRACK_LABELS) {
    return value as ExamTrack;
  }
  return "uct_clinical";
}

function stripHeavyAttachments(list: StudySession[]): StudySession[] {
  return list.slice(0, 20).map((s) => ({
    ...s,
    messages: s.messages.map((m) => {
      if (!m.attachment) return m;
      const shouldStrip =
        m.attachment.mimeType.startsWith("image/") ||
        m.attachment.data.length > 4000;
      return {
        ...m,
        attachment: {
          name: m.attachment.name,
          mimeType: m.attachment.mimeType,
          data: shouldStrip ? "" : m.attachment.data,
        },
      };
    }),
  }));
}

const REMOVED_VIEWS = new Set([
  "microscope",
  "media_organizer",
  "offline_hub",
  "pharmacology",
  "radiology",
  "calculators",
  "amboss_qbank",
  "differential_matrix",
  "audio_briefing",
  "uworld_exam",
  "arcade",
  "ai_vignettes",
  "mastery_analytics",
  "podcast_mode",
  "peer_discussion",
  "surgical_masterclass",
  "atls_resus",
  "pharmacology_matrix",
  "ecg_lab",
  "radiology_pacs",
  "pediatric_pals",
  "abg_wizard",
  "ward_lexicon",
  "biochem_pathways",
  "histology_atlas",
  "physiology_autonomics",
  "obgyn_ctg",
  "antimicrobial_guide",
  "neuro_localizer",
  "toxicology_antidotes",
  "medical_genetics",
  "immunology_lab",
  "renal_physiology",
  "pathway_canvas",
]);

const CORE_VIEW_IDS: ReadonlySet<WorkspaceView> = new Set([
  "notebook",
  "scribe_lab",
  "courses",
  "anatomy",
  "recall",
  "planner",
]);

const V7_NEW_VIEWS: WorkspaceView[] = DEFAULT_USER_PROFILE.visibleViews;

function matchesPresetSubset(views: WorkspaceView[]): boolean {
  return WORKSPACE_PRESETS.some(
    (preset) =>
      preset.visibleViews.length === views.length &&
      preset.visibleViews.every((v, i) => views[i] === v)
  );
}

function mergeFullSuiteViews(views: WorkspaceView[]): WorkspaceView[] {
  const next = views.filter((v): v is WorkspaceView => !REMOVED_VIEWS.has(v as string));
  V7_NEW_VIEWS.forEach((vid) => {
    if (!next.includes(vid)) {
      if (vid === "resources_vault") {
        const coursesIdx = next.indexOf("courses");
        if (coursesIdx >= 0) next.splice(coursesIdx + 1, 0, vid);
        else next.push(vid);
      } else {
        next.push(vid);
      }
    }
  });
  return next;
}

function mergeMissingViewsOnce(
  views: WorkspaceView[],
  scope: "local" | "cloud",
  activePreset?: WorkspacePresetId
): WorkspaceView[] {
  const v9FlagKey =
    scope === "local"
      ? "meridian_med_v9_local_recovered"
      : "meridian_med_v9_cloud_recovered";
  const next = views.filter((v): v is WorkspaceView => !REMOVED_VIEWS.has(v as string));
  const isFullSuiteMode = !activePreset || activePreset === "custom";

  if (!isFullSuiteMode) {
    return next;
  }

  let alreadyRecovered = false;
  try {
    alreadyRecovered = Boolean(localStorage.getItem(v9FlagKey));
  } catch {
    /* ignore storage errors */
  }

  if (!alreadyRecovered || matchesPresetSubset(next)) {
    const restored = mergeFullSuiteViews(next);
    try {
      localStorage.setItem(v9FlagKey, "1");
    } catch {
      /* ignore storage errors */
    }
    return restored;
  }

  return next;
}

function createEmptySession(
  track: ExamTrack,
  mode: TutorMode = "synthesis"
): StudySession {
  return {
    id: `sess-${Date.now()}`,
    title: "New Study Notebook",
    track,
    mode,
    updatedAt: Date.now(),
    messages: [],
  };
}

const VIEW_FRIENDLY_LABELS: Partial<Record<WorkspaceView, string>> = {
  notebook: "Study Chat",
  scribe_lab: "Scribe Lab",
  anatomy: "3D Anatomy",
  cases: "Cases & LOs",
  courses: "Courses & Cases",
  resources_vault: "Past Papers & Vault",
  recall: "Flashcards",
  study_lab: "Exams & Quizzes",
  osce_sim: "OSCE Simulator",
  diagnostics_lab: "Diagnostics Lab",
  planner: "Study Planner",
  timetable: "Weekly Timetable",
  arcade: "Med Arcade",
  ward_log: "Ward Logbook",
  offline_backup: "Offline & Sync Hub",
  ai_vignettes: "AI Clinical Vignettes",
  mastery_analytics: "Mastery Analytics",
  podcast_mode: "Ward Podcast Audio",
  peer_discussion: "Peer Case Board",
  surgical_masterclass: "Surgical Masterclass",
  atls_resus: "ATLS Trauma Resus",
  pharmacology_matrix: "Pharmacology Matrix",
  ecg_lab: "ECG Rhythm Lab",
  radiology_pacs: "Radiology PACS Viewer",
  pediatric_pals: "Pediatrics & PALS Toolkit",
  abg_wizard: "ABG & Acid-Base Wizard",
  ward_lexicon: "Ward Acronyms Lexicon",
  biochem_pathways: "Biochemistry & Metabolism",
  histology_atlas: "Histology & Pathology Slides",
  physiology_autonomics: "Physiology & Autonomics",
  obgyn_ctg: "Obstetrics & CTG Lab",
  antimicrobial_guide: "Antimicrobial Compass",
  neuro_localizer: "Neurology Localizer",
  toxicology_antidotes: "Toxicology & Antidotes",
  medical_genetics: "Medical Genetics & Chromosomes",
  immunology_lab: "Immunology & Hypersensitivity Lab",
  renal_physiology: "Renal Physiology & Diuretics",
  pathway_canvas: "Interactive Pathway Canvas",
};

function extractBalancedActionBlocks(text: string): {
  blocks: Array<{ fullMatch: string; jsonText: string }>;
  strippedText: string;
} {
  const marker = "[MERIDIAN_ACTION:";
  const blocks: Array<{ fullMatch: string; jsonText: string }> = [];
  let cursor = 0;
  let out = "";

  while (cursor < text.length) {
    const idx = text.indexOf(marker, cursor);
    if (idx === -1) {
      out += text.slice(cursor);
      break;
    }
    out += text.slice(cursor, idx);

    let pos = idx + marker.length;
    while (pos < text.length && /\s/.test(text[pos])) pos++;

    if (pos >= text.length || text[pos] !== "{") {
      // Incomplete or malformed marker at tail of stream — hide until complete
      cursor = text.length;
      break;
    }

    let depth = 0;
    let inString = false;
    let escaped = false;
    const jsonStart = pos;
    let jsonEnd = -1;

    for (let i = pos; i < text.length; i++) {
      const ch = text[i];
      if (inString) {
        if (escaped) {
          escaped = false;
        } else if (ch === "\\") {
          escaped = true;
        } else if (ch === '"') {
          inString = false;
        }
        continue;
      }
      if (ch === '"') {
        inString = true;
      } else if (ch === "{") {
        depth++;
      } else if (ch === "}") {
        depth--;
        if (depth === 0) {
          jsonEnd = i + 1;
          break;
        }
      }
    }

    if (jsonEnd === -1) {
      // Still streaming this block
      cursor = text.length;
      break;
    }

    let endIdx = jsonEnd;
    while (endIdx < text.length && /[\s}]/.test(text[endIdx])) {
      endIdx++;
    }
    if (endIdx < text.length && text[endIdx] === "]") {
      endIdx++;
    }

    const fullMatch = text.slice(idx, endIdx);
    const jsonText = text.slice(jsonStart, jsonEnd);
    blocks.push({ fullMatch, jsonText });
    cursor = endIdx;
  }

  return {
    blocks,
    strippedText: out.replace(/\n{3,}/g, "\n\n").trim(),
  };
}

function processMeridianAction(
  text: string,
  handlers: {
    addSource: (s: Omit<NotebookSource, "id" | "addedAt">) => void;
    addUpload: (u: Omit<CourseUpload, "id" | "addedAt">) => void;
    addTask: (t: Omit<StudyTask, "id" | "completed">) => void;
    addFlashcardDeck?: (
      title: string,
      specialty: string,
      cards: Array<{
        front: string;
        back: string;
        clinicalPearl: string;
        highYieldTag: string;
      }>
    ) => void;
    switchView: (v: WorkspaceView) => void;
    openAtlasStructure?: (system: BodySystemId, structure?: string) => void;
    openStudyLab?: (tab: MeridianUiAction["tab"]) => void;
  }
): { cleanText: string; actions: MeridianUiAction[] } {
  const { blocks, strippedText } = extractBalancedActionBlocks(text);
  const actions: MeridianUiAction[] = [];
  let seq = 0;

  for (const block of blocks) {
    seq += 1;
    try {
      const payload = JSON.parse(block.jsonText);
      const id = `act-${Date.now()}-${seq}`;
      if (payload.action === "ADD_SOURCE" && payload.title && payload.content) {
        handlers.addSource({
          title: payload.title,
          content: payload.content,
          kind: payload.kind || "lecture_notes",
          systemTag: "all",
          selected: true,
        });
        actions.push({
          id,
          action: "SWITCH_VIEW",
          view: "notebook",
          label: `Saved Note: ${String(payload.title).slice(0, 32)}`,
          reason: "Added to active Notebook Sources",
          executed: true,
        });
      } else if (
        payload.action === "ADD_COURSE_UPLOAD" &&
        payload.title &&
        payload.content
      ) {
        handlers.addUpload({
          title: payload.title,
          content: payload.content,
          courseId: payload.courseId || "biomedical",
          kind: "lecture_notes",
        });
        actions.push({
          id,
          action: "SWITCH_VIEW",
          view: "courses",
          label: `Saved to Courses: ${String(payload.title).slice(0, 28)}`,
          reason: "Added to Courses Hub — click to open",
          executed: true,
        });
      } else if (payload.action === "ADD_TASK" && payload.title) {
        handlers.addTask({
          title: payload.title,
          category: "lecture_review",
          dayLabel: payload.dayLabel || "Today",
          suggestedTime: "14:00",
          durationMinutes: payload.durationMinutes || 45,
        });
        actions.push({
          id,
          action: "SWITCH_VIEW",
          view: "planner",
          label: `Scheduled: ${String(payload.title).slice(0, 30)}`,
          reason: "Added to Study Planner — click to open",
          executed: true,
        });
      } else if (
        payload.action === "ADD_FLASHCARD_DECK" &&
        payload.title &&
        Array.isArray(payload.cards) &&
        payload.cards.length > 0 &&
        handlers.addFlashcardDeck
      ) {
        handlers.addFlashcardDeck(
          String(payload.title),
          String(payload.specialty || "Clinical Medicine"),
          payload.cards.map((c: any) => ({
            front: String(c?.front || "Clinical Question"),
            back: String(c?.back || "See notes"),
            clinicalPearl: String(c?.clinicalPearl || ""),
            highYieldTag: String(c?.highYieldTag || payload.specialty || "High Yield"),
          }))
        );
        actions.push({
          id,
          action: "SWITCH_VIEW",
          view: "recall",
          label: `Review New Deck: ${String(payload.title).slice(0, 28)}`,
          reason: `${payload.cards.length} flashcards saved to Recall`,
          executed: true,
        });
      } else if (payload.action === "OPEN_ATLAS_STRUCTURE") {
        const sys = (payload.system || "all") as BodySystemId;
        const struct = payload.structure ? String(payload.structure) : undefined;
        if (payload.autoOpen === true && handlers.openAtlasStructure) {
          handlers.openAtlasStructure(sys, struct);
        }
        actions.push({
          id,
          action: "OPEN_ATLAS_STRUCTURE",
          system: sys,
          structure: struct,
          label: payload.label || (struct ? `Inspect ${struct} in 3D` : `Open ${sys} 3D Atlas`),
          reason: payload.reason || "Jump straight to 3D dissection view",
        });
      } else if (payload.action === "OPEN_STUDY_LAB") {
        const tab = (payload.tab || "quiz") as MeridianUiAction["tab"];
        if (payload.autoOpen === true && handlers.openStudyLab) {
          handlers.openStudyLab(tab);
        }
        actions.push({
          id,
          action: "OPEN_STUDY_LAB",
          tab,
          label: payload.label || `Open Study Lab (${String(tab).replace("_", " ")})`,
          reason: payload.reason || "Launch interactive active recall exercise",
        });
      } else if (payload.action === "SWITCH_VIEW" && payload.view) {
        const legacyRemap: Record<string, WorkspaceView> = {
          uworld_exam: "study_lab",
          amboss_qbank: "study_lab",
          arcade: "study_lab",
          ecg_lab: "diagnostics_lab",
          radiology: "diagnostics_lab",
          radiology_pacs: "diagnostics_lab",
          differential_matrix: "diagnostics_lab",
          pharmacology: "ward_log",
          pharmacology_matrix: "ward_log",
          calculators: "ward_log",
          audio_briefing: "notebook",
          podcast_mode: "notebook",
          offline_hub: "offline_backup",
        };
        const rawView = String(payload.view);
        const targetView = (legacyRemap[rawView] || rawView) as WorkspaceView;
        if (payload.autoOpen === true) {
          handlers.switchView(targetView);
        }
        actions.push({
          id,
          action: "SWITCH_VIEW",
          view: targetView,
          label: payload.label || `Open ${VIEW_FRIENDLY_LABELS[targetView] || targetView}`,
          reason: payload.reason,
        });
      }
    } catch {
      // ignore JSON parse errors
    }
  }
  return { cleanText: strippedText, actions };
}

export default function App() {
  const { isDark: darkMode, toggleDarkLight } = useTheme();
  const [profile, setProfile] = useState<UserProfile>(() => {
    const saved = loadFromStorage<Partial<UserProfile>>(
      STORAGE_KEYS.profile,
      DEFAULT_USER_PROFILE
    );
    let views =
      Array.isArray(saved.visibleViews) && saved.visibleViews.length >= 2
        ? [...saved.visibleViews].filter((v): v is WorkspaceView => !REMOVED_VIEWS.has(v as string))
        : [...DEFAULT_USER_PROFILE.visibleViews];
    if (views.length < 2) views = [...DEFAULT_USER_PROFILE.visibleViews];
    try {
      if (!localStorage.getItem("meridian_med_v3_views_migrated")) {
        if (!views.includes("courses")) views.splice(2, 0, "courses");
        localStorage.setItem("meridian_med_v3_views_migrated", "1");
      }
    } catch {
      /* ignore storage errors */
    }
    const activePreset =
      saved.activeWorkspacePreset || DEFAULT_USER_PROFILE.activeWorkspacePreset;
    views = mergeMissingViewsOnce(views, "local", activePreset);
    const safeDefaultView =
      saved.defaultView && !REMOVED_VIEWS.has(saved.defaultView as string)
        ? saved.defaultView
        : DEFAULT_USER_PROFILE.defaultView;
    return {
      ...DEFAULT_USER_PROFILE,
      ...saved,
      visibleViews: views,
      courseOrder:
        Array.isArray(saved.courseOrder) && saved.courseOrder.length >= 6
          ? Array.from(new Set(["biomedical", ...saved.courseOrder]))
          : DEFAULT_USER_PROFILE.courseOrder,
      defaultView: safeDefaultView,
      notebookLayout: saved.notebookLayout || DEFAULT_USER_PROFILE.notebookLayout,
      simpleMode:
        typeof saved.simpleMode === "boolean"
          ? saved.simpleMode
          : DEFAULT_USER_PROFILE.simpleMode,
      activeWorkspacePreset:
        saved.activeWorkspacePreset || DEFAULT_USER_PROFILE.activeWorkspacePreset,
      quickPrompts:
        Array.isArray(saved.quickPrompts) && saved.quickPrompts.length > 0
          ? saved.quickPrompts
          : DEFAULT_USER_PROFILE.quickPrompts,
    };
  });

  const [sidebarOpen, setSidebarOpen] = useState<boolean>(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [toolsDrawerOpen, setToolsDrawerOpen] = useState<boolean>(false);
  const [sidebarToolQuery, setSidebarToolQuery] = useState<string>("");
  const [pinnedToolIds, setPinnedToolIds] = useState<WorkspaceView[]>(() =>
    loadFromStorage<WorkspaceView[]>("mm_pinned_tools_v1", [])
  );
  const [showAllSessions, setShowAllSessions] = useState<boolean>(false);
  const [showProfileModal, setShowProfileModal] = useState<boolean>(false);
  const [showThemeModal, setShowThemeModal] = useState<boolean>(false);
  const [showTourModal, setShowTourModal] = useState<boolean>(false);
  const [showQuickUpload, setShowQuickUpload] = useState<boolean>(false);
  const [quickUploadCloud, setQuickUploadCloud] = useState<{
    provider: CloudProviderId;
    context: QuickUploadCloudContext;
  } | null>(null);
  const [headerMoreOpen, setHeaderMoreOpen] = useState<boolean>(false);
  const [activeView, setActiveView] = useState<WorkspaceView>(() =>
    profile.defaultView && profile.visibleViews.includes(profile.defaultView)
      ? profile.defaultView
      : profile.visibleViews[0] || "notebook"
  );

  useEffect(() => {
    if (!CORE_VIEW_IDS.has(activeView)) {
      setToolsDrawerOpen(true);
    }
  }, [activeView]);

  const [track, setTrack] = useState<ExamTrack>(() =>
    normalizeTrack(loadFromStorage(STORAGE_KEYS.track, "uct_clinical"))
  );
  const [mode, setMode] = useState<TutorMode>("synthesis");
  const [thinkingDepth, setThinkingDepth] = useState<ThinkingDepth>("balanced");
  const [systemFocus, setSystemFocus] = useState<BodySystemId>("all");
  const [aiQuota, setAiQuota] = useState<AiQuotaSnapshot>({
    dayLimit: 2500,
    dayRemaining: 2500,
    minuteLimit: 120,
    minuteRemaining: 120,
    contextWindowTokens: 1000000,
    model: "Meridian Clinical Engine",
  });

  useEffect(() => {
    let cancelled = false;
    fetch("/api/ai/quota")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled && data && typeof data.dayLimit === "number") {
          setAiQuota(data);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);
  const [atlasSystem, setAtlasSystem] = useState<BodySystemId>("all");
  const [atlasStructureJump, setAtlasStructureJump] = useState<{
    structureId: string;
    timestamp: number;
  } | null>(null);
  const [studyLabInitialTab, setStudyLabInitialTab] = useState<StudyLabTab | undefined>(
    undefined
  );
  const [jumpMcqBankTitle, setJumpMcqBankTitle] = useState<string | null>(null);
  const [wardJumpTarget, setWardJumpTarget] = useState<{
    subTab: "drugs" | "nhls" | "lexicon";
    search: string;
    timestamp: number;
  } | null>(null);
  const [diagnosticsJumpTarget, setDiagnosticsJumpTarget] = useState<{
    tab: "ecg" | "differential" | "rx_advisor" | "abg" | "cxr" | "resus";
    rxSubTab?: "stg" | "interactions";
    presetDrugs?: string[];
    timestamp: number;
  } | null>(null);
  const [focusedCaseJump, setFocusedCaseJump] = useState<{
    caseId: string;
    timestamp: number;
  } | null>(null);
  const [focusedDeckJump, setFocusedDeckJump] = useState<{
    deckId: string;
    timestamp: number;
  } | null>(null);
  const [pathwaySeed, setPathwaySeed] = useState<{
    centralTopic: string;
    branches: Array<{ title: string; nodes: string[]; clinicalLink: string }>;
  } | null>(null);
  const [tailoredAtlasContext, setTailoredAtlasContext] =
    useState<TailoredLabContext | null>(null);

  const [cases, setCases] = useState<ClinicalCase[]>(() =>
    loadFromStorage(STORAGE_KEYS.cases, INITIAL_CASES)
  );
  const [courseUploads, setCourseUploads] = useState<CourseUpload[]>(() => {
    const loaded = loadFromStorage(STORAGE_KEYS.courseUploads, INITIAL_COURSE_UPLOADS);
    try {
      if (!localStorage.getItem("meridian_med_lecture_sync_v2")) {
        const seenIds = new Set(loaded.map((u) => u.id));
        const seenTitles = new Set(loaded.map((u) => u.title.toLowerCase().trim()));
        const missing = INITIAL_COURSE_UPLOADS.filter(
          (u) => !seenIds.has(u.id) && !seenTitles.has(u.title.toLowerCase().trim())
        );
        return [...missing, ...loaded];
      }
    } catch {
      /* ignore storage errors */
    }
    return loaded;
  });
  const [sources, setSources] = useState<NotebookSource[]>(() => {
    const loaded = loadFromStorage(STORAGE_KEYS.sources, INITIAL_NOTEBOOK_SOURCES);
    try {
      if (!localStorage.getItem("meridian_med_lecture_sync_v2")) {
        const seenIds = new Set(loaded.map((s) => s.id));
        const seenTitles = new Set(loaded.map((s) => s.title.toLowerCase().trim()));
        const missing = INITIAL_NOTEBOOK_SOURCES.filter(
          (s) => !seenIds.has(s.id) && !seenTitles.has(s.title.toLowerCase().trim())
        );
        return [...missing, ...loaded];
      }
    } catch {
      /* ignore storage errors */
    }
    return loaded;
  });
  const [sessions, setSessions] = useState<StudySession[]>(() => {
    const saved = loadFromStorage<StudySession[]>(STORAGE_KEYS.sessions, []);
    if (saved.length === 0) return [createEmptySession("uct_clinical")];
    return saved.map((s) => ({ ...s, track: normalizeTrack(s.track) }));
  });
  const [activeSessionId, setActiveSessionId] = useState<string>(
    () => sessions[0]?.id || ""
  );

  const [tasks, setTasks] = useState<StudyTask[]>(() =>
    loadFromStorage(STORAGE_KEYS.tasks, INITIAL_STUDY_TASKS)
  );
  const [exams, setExams] = useState<ExamMilestone[]>(() =>
    loadFromStorage(STORAGE_KEYS.exams, INITIAL_EXAMS)
  );
  const [decks, setDecks] = useState<FlashcardDeck[]>(() =>
    loadFromStorage(STORAGE_KEYS.decks, INITIAL_DECKS)
  );
  const [weakSpots, setWeakSpots] = useState<WeakSpotTopic[]>(() =>
    loadFromStorage(STORAGE_KEYS.weakSpots, [])
  );
  const [scribeNotes, setScribeNotes] = useState<ScribeNote[]>(() => {
    try {
      const saved = localStorage.getItem("meridian_med_scribe_notes_v1");
      if (saved) return JSON.parse(saved);
    } catch {}
    return [
      {
        id: "scribe-1",
        title: "UCT Groote Schuur Ward Round & Case 14 Anemia Notes",
        courseId: "biomedical",
        termPeriod: "Sem 5",
        kind: "lecture_notes",
        content: `# Case 14 Anemia Lecture Notes\n\n- Iron Deficiency Anemia (IDA): Microcytic hypochromic, low ferritin, high TIBC.\n- Chronic Disease Anemia: Normal/high ferritin, low iron, low TIBC.\n- First-line UCT management: Ferrous sulfate 200mg TDS PO, investigate GI blood loss if adult male or post-menopausal female.`,
        updatedAt: Date.now(),
      }
    ];
  });
  const [timetableSlots, setTimetableSlots] = useState<TimetableSlot[]>(() => {
    try {
      const saved = localStorage.getItem("meridian_med_timetable_v1");
      if (saved) return JSON.parse(saved);
    } catch {}
    return [
      {
        id: "tt-1",
        dayOfWeek: "Monday",
        timeSlot: "08:00 - 10:00",
        courseId: "biomedical",
        title: "PBL Case Session & Pathology Plenary",
        location: "HW Lab 2, Medical Faculty",
        notes: "Prepare Case 14 objective questions before session.",
      },
      {
        id: "tt-2",
        dayOfWeek: "Tuesday",
        timeSlot: "09:00 - 12:00",
        courseId: "badr_clinical",
        title: "Clinical Skills OSCE Practice",
        location: "Clinical Skills Centre, GSH",
        notes: "Cardiovascular & Respiratory examination check-off.",
      }
    ];
  });

  useEffect(() => {
    scheduleSaveToStorage("meridian_med_scribe_notes_v1", scribeNotes, 500);
  }, [scribeNotes]);

  useEffect(() => {
    scheduleSaveToStorage("meridian_med_timetable_v1", timetableSlots, 450);
  }, [timetableSlots]);
  const [wardProcedures, setWardProcedures] = useState<ProcedureItem[]>(() =>
    loadFromStorage(STORAGE_KEYS.wardProcedures, INITIAL_WARD_PROCEDURES)
  );
  const [wardEncounters, setWardEncounters] = useState<PatientEncounter[]>(() =>
    loadFromStorage(STORAGE_KEYS.wardEncounters, INITIAL_WARD_ENCOUNTERS)
  );
  const [wardShifts, setWardShifts] = useState<ShiftEntry[]>(() =>
    loadFromStorage(STORAGE_KEYS.wardShifts, INITIAL_WARD_SHIFTS)
  );
  const [wardSavedArticles, setWardSavedArticles] = useState<SavedResearchItem[]>(() =>
    loadFromStorage(STORAGE_KEYS.wardSavedArticles, [])
  );
  const [resourceVault, setResourceVault] = useState<ResourceVaultItem[]>(() => {
    const loaded = loadFromStorage<ResourceVaultItem[]>(
      STORAGE_KEYS.resourceVault,
      INITIAL_RESOURCE_VAULT
    );
    try {
      if (!localStorage.getItem("meridian_med_lecture_sync_v2")) {
        const seenIds = new Set(loaded.map((r) => r.id));
        const seenTitles = new Set(loaded.map((r) => r.title.toLowerCase().trim()));
        const missing = INITIAL_RESOURCE_VAULT.filter(
          (r) => !seenIds.has(r.id) && !seenTitles.has(r.title.toLowerCase().trim())
        );
        localStorage.setItem("meridian_med_lecture_sync_v2", "1");
        return [...missing, ...loaded];
      }
    } catch {
      /* ignore storage errors */
    }
    return loaded;
  });
  const [tailoredExams, setTailoredExams] = useState<TailoredExamPaper[]>(() =>
    loadFromStorage(STORAGE_KEYS.tailoredExams, [])
  );
  const [quizzes, setQuizzes] = useState<SavedQuiz[]>(() =>
    loadFromStorage(STORAGE_KEYS.quizzes, [])
  );
  const [studyStats, setStudyStats] = useState<StudyStats>(() =>
    loadFromStorage(STORAGE_KEYS.studyStats, {
      currentStreakDays: 1,
      lastStudyDate: new Date().toISOString().slice(0, 10),
      bestStreakDays: 1,
      totalPomodoros: 0,
      dailyHistory: {},
    })
  );
  const [askLaterQueue, setAskLaterQueue] = useState<AskLaterItem[]>(() =>
    loadFromStorage(STORAGE_KEYS.askLaterQueue, [])
  );
  const [teachBackHistory, setTeachBackHistory] = useState<TeachBackResult[]>(() =>
    loadFromStorage(STORAGE_KEYS.teachBackHistory, [])
  );
  const [savedMnemonics, setSavedMnemonics] = useState<SavedMnemonicSet[]>(() =>
    loadFromStorage(STORAGE_KEYS.savedMnemonics, [])
  );
  const [turboPacks, setTurboPacks] = useState<TurboStudyPack[]>(() =>
    loadFromStorage(STORAGE_KEYS.turboPacks, [])
  );
  const [smartStudySets, setSmartStudySets] = useState<SmartStudySet[]>(() =>
    loadFromStorage(STORAGE_KEYS.smartStudySets, [])
  );
  const [customUWorldBanks, setCustomUWorldBanks] = useState<CustomUWorldBank[]>(() =>
    loadFromStorage(STORAGE_KEYS.customUWorldBanks, [])
  );
  const [osceAttempts, setOsceAttempts] = useState<OsceAttempt[]>(() =>
    loadFromStorage(STORAGE_KEYS.osceAttempts, [])
  );
  const [wardBedsideBoard, setWardBedsideBoard] = useState<BedsidePatientCard[]>(() =>
    loadFromStorage(STORAGE_KEYS.wardBedsideBoard, DEFAULT_BEDSIDE_BOARD)
  );
  const [studioLibrary, setStudioLibrary] = useState<SavedStudioEntry[]>(() =>
    loadFromStorage(STORAGE_KEYS.studioLibrary, [])
  );
  const [customGuidelines, setCustomGuidelines] = useState<CustomGuidelineItem[]>(() =>
    loadFromStorage(STORAGE_KEYS.customGuidelines, [])
  );
  const [showDisclaimerModal, setShowDisclaimerModal] = useState<boolean>(() =>
    !loadFromStorage<boolean>(STORAGE_KEYS.disclaimerAccepted, false)
  );
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== "undefined" ? navigator.onLine : true
  );

  const [isStreaming, setIsStreaming] = useState(false);
  const abortControllerRef = useRef<AbortController | null>(null);
  const [toolkitOpen, setToolkitOpen] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [briefingOpen, setBriefingOpen] = useState(false);
  const [floatingVideoOpen, setFloatingVideoOpen] = useState(false);
  const [deletedSessionUndo, setDeletedSessionUndo] = useState<StudySession | null>(null);
  const undoSessionTimerRef = useRef<number | null>(null);
  const [globalToast, setGlobalToast] = useState<string | null>(null);
  const globalToastTimerRef = useRef<number | null>(null);

  const pushToast = useCallback((msg: string) => {
    setGlobalToast(msg);
    if (globalToastTimerRef.current) window.clearTimeout(globalToastTimerRef.current);
    globalToastTimerRef.current = window.setTimeout(() => {
      setGlobalToast(null);
    }, 3400);
  }, []);

  const handlePomodoroComplete = useCallback(() => {
    const d = new Date();
    const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
      d.getDate()
    ).padStart(2, "0")}`;
    setStudyStats((prevStats) => {
      const currentDay = prevStats.dailyHistory[today] || {
        date: today,
        studyMinutes: 0,
        questionsAnswered: 0,
        pomodorosCompleted: 0,
      };
      const yest = new Date();
      yest.setDate(yest.getDate() - 1);
      const yesterday = `${yest.getFullYear()}-${String(yest.getMonth() + 1).padStart(
        2,
        "0"
      )}-${String(yest.getDate()).padStart(2, "0")}`;
      const nextStreak =
        prevStats.lastStudyDate === today
          ? Math.max(1, prevStats.currentStreakDays || 1)
          : prevStats.lastStudyDate === yesterday
          ? (prevStats.currentStreakDays || 0) + 1
          : 1;
      return {
        ...prevStats,
        currentStreakDays: nextStreak,
        bestStreakDays: Math.max(nextStreak, prevStats.bestStreakDays || 1),
        lastStudyDate: today,
        totalPomodoros: prevStats.totalPomodoros + 1,
        dailyHistory: {
          ...prevStats.dailyHistory,
          [today]: {
            ...currentDay,
            studyMinutes: currentDay.studyMinutes + 25,
            pomodorosCompleted: currentDay.pomodorosCompleted + 1,
          },
        },
      };
    });
    pushToast("Focus session complete (+25 min logged)");
  }, [pushToast]);

  const syncedSessions = useMemo(() => stripHeavyAttachments(sessions), [sessions]);

  // Online / Offline monitor & Automatic Ask-Later Queue processor
  const handleProcessAskLaterQueue = useCallback(async () => {
    if (!navigator.onLine) return;
    const pendingItems = askLaterQueue.filter((item) => item.status === "pending");
    if (pendingItems.length === 0) return;

    for (const item of pendingItems) {
      try {
        let processed = false;
        if (item.type === "quiz") {
          const resp = await fetch("/api/ai/quiz-lab", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(item.payload),
          });
          const data = await resp.json();
          if (resp.ok && Array.isArray(data.questions)) {
            const newQuiz: SavedQuiz = {
              id: `quiz-queued-${Date.now()}`,
              title: data.title || `${item.payload?.topic || "Clinical"} Practice Quiz`,
              topic: item.payload?.topic || "Clinical Medicine",
              difficulty: item.payload?.difficulty || "standard",
              track: item.payload?.track || "uct_clinical",
              createdAt: Date.now(),
              questions: data.questions.map((q: any, i: number) => ({
                ...q,
                id: `q-q-${Date.now()}-${i}`,
              })),
            };
            setQuizzes((prev) => [newQuiz, ...prev]);
            processed = true;
          }
        } else if (item.type === "teach_back") {
          const resp = await fetch("/api/ai/teach-back", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(item.payload),
          });
          const data = await resp.json();
          if (resp.ok && typeof data.score === "number") {
            const evaluated: TeachBackResult = {
              ...data,
              id: `tb-queued-${Date.now()}`,
              topic: data.topic || item.payload?.topic || "Clinical Concept",
              assessedAt: Date.now(),
            };
            setTeachBackHistory((prev) => [evaluated, ...prev].slice(0, 30));
            processed = true;
          }
        } else if (item.type === "mnemonic") {
          const resp = await fetch("/api/ai/mnemonic-maker", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(item.payload),
          });
          const data = await resp.json();
          if (resp.ok && Array.isArray(data.mnemonics) && data.mnemonics.length > 0) {
            const now = Date.now();
            const setItem: SavedMnemonicSet = {
              id: `mnset-queued-${now}`,
              topic: data.topic || item.payload?.topic || "High-Yield Mnemonic",
              createdAt: now,
              items: data.mnemonics.map((m: any, idx: number) => ({
                ...m,
                id: `mn-q-${now}-${idx}`,
              })),
            };
            setSavedMnemonics((prev) => [setItem, ...prev].slice(0, 40));
            processed = true;
          }
        } else if (item.type === "turbo_pack") {
          const resp = await fetch("/api/ai/turbo-pack", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(item.payload),
          });
          const data = await resp.json();
          if (resp.ok && data) {
            const now = Date.now();
            const pack: TurboStudyPack = {
              id: `turbo-q-${now}`,
              title: data.title || item.payload?.topic || "Turbo Study Pack",
              topic: data.topic || item.payload?.topic || "Clinical Medicine",
              track: item.payload?.track || "uct_clinical",
              createdAt: now,
              executiveSummary: data.executiveSummary || "",
              cheatSheet: Array.isArray(data.cheatSheet) ? data.cheatSheet : [],
              clozeCards: (Array.isArray(data.clozeCards) ? data.clozeCards : []).map((c: any, idx: number) => ({
                id: `tc-q-${now}-${idx}`,
                promptWithBlank: c.promptWithBlank || "",
                answer: c.answer || "",
                hint: c.hint || "",
                clinicalPearl: c.clinicalPearl || "",
              })),
              questions: (Array.isArray(data.questions) ? data.questions : []).map((q: any, idx: number) => ({
                ...q,
                id: `tq-q-${now}-${idx}`,
              })),
              flashcards: Array.isArray(data.flashcards) ? data.flashcards : [],
              podcastScript: Array.isArray(data.podcastScript) ? data.podcastScript : [],
            };
            setTurboPacks((prev) => [pack, ...prev]);
            processed = true;
          }
        } else if (item.type === "smart_study") {
          const resp = await fetch("/api/ai/smart-study", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(item.payload),
          });
          const data = await resp.json();
          if (resp.ok && Array.isArray(data.items)) {
            const now = Date.now();
            const setItem: SmartStudySet = {
              id: `smart-q-${now}`,
              title: data.title || `${item.payload?.topic || "Clinical"} Smart Study`,
              topic: data.topic || item.payload?.topic || "Clinical Medicine",
              track: item.payload?.track || "uct_clinical",
              createdAt: now,
              items: data.items.map((it: any, idx: number) => ({
                ...it,
                id: `ss-q-${now}-${idx}`,
              })),
            };
            setSmartStudySets((prev) => [setItem, ...prev]);
            processed = true;
          }
        }
        if (processed) {
          setAskLaterQueue((prev) => prev.filter((i) => i.id !== item.id));
        }
      } catch {
        // Leave in queue for next reconnect attempt
      }
    }
  }, [askLaterQueue]);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      void handleProcessAskLaterQueue();
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [handleProcessAskLaterQueue]);

  useEffect(() => {
    const onGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandPaletteOpen((open) => !open);
        return;
      }
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      const isTyping =
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        Boolean(target?.isContentEditable);
      if (!isTyping && e.key === "?" && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        setShortcutsOpen((open) => !open);
      } else if (e.key === "Escape") {
        setShortcutsOpen(false);
      }
    };
    window.addEventListener("keydown", onGlobalKeyDown);
    return () => window.removeEventListener("keydown", onGlobalKeyDown);
  }, []);

  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") flushScheduledStorage();
    };
    const onUnload = () => flushScheduledStorage();
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("pagehide", onUnload);
    window.addEventListener("beforeunload", onUnload);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("pagehide", onUnload);
      window.removeEventListener("beforeunload", onUnload);
      flushScheduledStorage();
    };
  }, []);

  useEffect(() => {
    scheduleSaveToStorage(STORAGE_KEYS.quizzes, quizzes, 450);
  }, [quizzes]);

  useEffect(() => {
    scheduleSaveToStorage(STORAGE_KEYS.studyStats, studyStats, 450);
  }, [studyStats]);

  useEffect(() => {
    scheduleSaveToStorage(STORAGE_KEYS.askLaterQueue, askLaterQueue, 450);
  }, [askLaterQueue]);

  useEffect(() => {
    scheduleSaveToStorage(STORAGE_KEYS.teachBackHistory, teachBackHistory, 450);
  }, [teachBackHistory]);

  useEffect(() => {
    scheduleSaveToStorage(STORAGE_KEYS.savedMnemonics, savedMnemonics, 450);
  }, [savedMnemonics]);

  useEffect(() => {
    scheduleSaveToStorage(STORAGE_KEYS.turboPacks, turboPacks, 450);
  }, [turboPacks]);

  useEffect(() => {
    scheduleSaveToStorage(STORAGE_KEYS.smartStudySets, smartStudySets, 450);
  }, [smartStudySets]);

  useEffect(() => {
    scheduleSaveToStorage(STORAGE_KEYS.customUWorldBanks, customUWorldBanks, 450);
  }, [customUWorldBanks]);

  useEffect(() => {
    scheduleSaveToStorage(STORAGE_KEYS.profile, profile, 350);
  }, [profile]);

  useEffect(() => {
    scheduleSaveToStorage(STORAGE_KEYS.cases, cases, 450);
  }, [cases]);

  useEffect(() => {
    scheduleSaveToStorage(STORAGE_KEYS.courseUploads, courseUploads, 450);
  }, [courseUploads]);

  useEffect(() => {
    scheduleSaveToStorage(STORAGE_KEYS.sessions, syncedSessions, 750);
  }, [syncedSessions]);

  useEffect(() => {
    scheduleSaveToStorage(STORAGE_KEYS.sources, sources, 450);
  }, [sources]);

  useEffect(() => {
    scheduleSaveToStorage(STORAGE_KEYS.tasks, tasks, 350);
  }, [tasks]);

  useEffect(() => {
    scheduleSaveToStorage(STORAGE_KEYS.exams, exams, 350);
  }, [exams]);

  useEffect(() => {
    scheduleSaveToStorage(STORAGE_KEYS.decks, decks, 450);
  }, [decks]);

  useEffect(() => {
    scheduleSaveToStorage(STORAGE_KEYS.weakSpots, weakSpots, 400);
  }, [weakSpots]);

  useEffect(() => {
    scheduleSaveToStorage(STORAGE_KEYS.track, track, 300);
  }, [track]);

  useEffect(() => {
    scheduleSaveToStorage(STORAGE_KEYS.wardProcedures, wardProcedures, 400);
  }, [wardProcedures]);

  useEffect(() => {
    scheduleSaveToStorage(STORAGE_KEYS.wardEncounters, wardEncounters, 400);
  }, [wardEncounters]);

  useEffect(() => {
    scheduleSaveToStorage(STORAGE_KEYS.wardShifts, wardShifts, 400);
  }, [wardShifts]);

  useEffect(() => {
    scheduleSaveToStorage(STORAGE_KEYS.wardSavedArticles, wardSavedArticles, 400);
  }, [wardSavedArticles]);

  useEffect(() => {
    scheduleSaveToStorage(STORAGE_KEYS.resourceVault, resourceVault, 450);
  }, [resourceVault]);

  useEffect(() => {
    scheduleSaveToStorage(STORAGE_KEYS.tailoredExams, tailoredExams, 450);
  }, [tailoredExams]);

  useEffect(() => {
    scheduleSaveToStorage(STORAGE_KEYS.osceAttempts, osceAttempts, 400);
  }, [osceAttempts]);

  useEffect(() => {
    scheduleSaveToStorage(STORAGE_KEYS.wardBedsideBoard, wardBedsideBoard, 400);
  }, [wardBedsideBoard]);

  useEffect(() => {
    scheduleSaveToStorage(STORAGE_KEYS.studioLibrary, studioLibrary.slice(0, 25), 450);
  }, [studioLibrary]);

  useEffect(() => {
    scheduleSaveToStorage(STORAGE_KEYS.customGuidelines, customGuidelines, 400);
  }, [customGuidelines]);

  const sync = useCloudSync([
    {
      key: STORAGE_KEYS.sessions,
      value: syncedSessions,
      apply: (v) =>
        setSessions((prev) => {
          if (!Array.isArray(v) || v.length === 0) {
            return [createEmptySession("uct_clinical")];
          }
          const localAttachments = new Map<string, AttachmentPayload>();
          prev.forEach((sess) =>
            sess.messages.forEach((m) => {
              if (m.attachment?.data) localAttachments.set(m.id, m.attachment);
            })
          );
          return v.map((x: StudySession) => ({
            ...x,
            track: normalizeTrack(x.track),
            messages: Array.isArray(x.messages)
              ? x.messages.map((m) => {
                  const localAtt = localAttachments.get(m.id);
                  return m.attachment && localAtt && !m.attachment.data
                    ? { ...m, attachment: localAtt }
                    : m;
                })
              : [],
          }));
        }),
    },
    { key: STORAGE_KEYS.sources, value: sources, apply: (v) => Array.isArray(v) && setSources(v) },
    { key: STORAGE_KEYS.cases, value: cases, apply: (v) => Array.isArray(v) && setCases(v) },
    {
      key: STORAGE_KEYS.courseUploads,
      value: courseUploads,
      apply: (v) => Array.isArray(v) && setCourseUploads(v),
    },
    {
      key: STORAGE_KEYS.profile,
      value: profile,
      apply: (v) =>
        v &&
        typeof v === "object" &&
        setProfile((prev) => ({
          ...DEFAULT_USER_PROFILE,
          ...v,
          visibleViews:
            Array.isArray(v.visibleViews) && v.visibleViews.length >= 2
              ? mergeMissingViewsOnce(
                  v.visibleViews as WorkspaceView[],
                  "cloud",
                  (v.activeWorkspacePreset as WorkspacePresetId | undefined) || "custom"
                )
              : prev.visibleViews,
          defaultView:
            v.defaultView && !REMOVED_VIEWS.has(v.defaultView as string)
              ? v.defaultView
              : prev.defaultView,
          courseOrder:
            Array.isArray(v.courseOrder) && v.courseOrder.length === 6
              ? v.courseOrder
              : prev.courseOrder,
          quickPrompts:
            Array.isArray(v.quickPrompts) && v.quickPrompts.length > 0
              ? v.quickPrompts
              : DEFAULT_USER_PROFILE.quickPrompts,
        })),
    },
    { key: STORAGE_KEYS.tasks, value: tasks, apply: (v) => Array.isArray(v) && setTasks(v) },
    { key: STORAGE_KEYS.exams, value: exams, apply: (v) => Array.isArray(v) && setExams(v) },
    { key: STORAGE_KEYS.decks, value: decks, apply: (v) => Array.isArray(v) && setDecks(v) },
    { key: STORAGE_KEYS.weakSpots, value: weakSpots, apply: (v) => Array.isArray(v) && setWeakSpots(v) },
    { key: STORAGE_KEYS.track, value: track, apply: (v) => setTrack(normalizeTrack(v)) },
    {
      key: STORAGE_KEYS.wardProcedures,
      value: wardProcedures,
      apply: (v) => Array.isArray(v) && setWardProcedures(v),
    },
    {
      key: STORAGE_KEYS.wardEncounters,
      value: wardEncounters,
      apply: (v) => Array.isArray(v) && setWardEncounters(v),
    },
    {
      key: STORAGE_KEYS.wardShifts,
      value: wardShifts,
      apply: (v) => Array.isArray(v) && setWardShifts(v),
    },
    {
      key: STORAGE_KEYS.wardSavedArticles,
      value: wardSavedArticles,
      apply: (v) => Array.isArray(v) && setWardSavedArticles(v),
    },
    {
      key: STORAGE_KEYS.resourceVault,
      value: resourceVault,
      apply: (v) => Array.isArray(v) && setResourceVault(v),
    },
    {
      key: STORAGE_KEYS.tailoredExams,
      value: tailoredExams,
      apply: (v) => Array.isArray(v) && setTailoredExams(v),
    },
    {
      key: STORAGE_KEYS.quizzes,
      value: quizzes,
      apply: (v) => Array.isArray(v) && setQuizzes(v),
    },
    {
      key: STORAGE_KEYS.studyStats,
      value: studyStats,
      apply: (v) => v && typeof v === "object" && setStudyStats(v),
    },
    {
      key: STORAGE_KEYS.askLaterQueue,
      value: askLaterQueue,
      apply: (v) => Array.isArray(v) && setAskLaterQueue(v),
    },
    {
      key: STORAGE_KEYS.teachBackHistory,
      value: teachBackHistory,
      apply: (v) => Array.isArray(v) && setTeachBackHistory(v),
    },
    {
      key: STORAGE_KEYS.savedMnemonics,
      value: savedMnemonics,
      apply: (v) => Array.isArray(v) && setSavedMnemonics(v),
    },
    {
      key: STORAGE_KEYS.turboPacks,
      value: turboPacks,
      apply: (v) => Array.isArray(v) && setTurboPacks(v),
    },
    {
      key: STORAGE_KEYS.smartStudySets,
      value: smartStudySets,
      apply: (v) => Array.isArray(v) && setSmartStudySets(v),
    },
    {
      key: STORAGE_KEYS.customUWorldBanks,
      value: customUWorldBanks,
      apply: (v) => Array.isArray(v) && setCustomUWorldBanks(v),
    },
    {
      key: STORAGE_KEYS.osceAttempts,
      value: osceAttempts,
      apply: (v) => Array.isArray(v) && setOsceAttempts(v),
    },
    {
      key: STORAGE_KEYS.wardBedsideBoard,
      value: wardBedsideBoard,
      apply: (v) => Array.isArray(v) && setWardBedsideBoard(v),
    },
    {
      key: STORAGE_KEYS.studioLibrary,
      value: studioLibrary,
      apply: (v) => Array.isArray(v) && setStudioLibrary(v),
    },
    {
      key: STORAGE_KEYS.customGuidelines,
      value: customGuidelines,
      apply: (v) => Array.isArray(v) && setCustomGuidelines(v),
    },
  ]);


  const activeSession = useMemo(
    () => sessions.find((s) => s.id === activeSessionId) || sessions[0],
    [sessions, activeSessionId]
  );

  const pendingTaskCount = useMemo(
    () => tasks.filter((t) => !t.completed).length,
    [tasks]
  );

  const openCaseObjectiveCount = useMemo(
    () =>
      cases.reduce(
        (sum, c) =>
          sum + c.learningObjectives.filter((o) => !o.mastered).length,
        0
      ),
    [cases]
  );

  const dueCardCount = useMemo(() => {
    const now = Date.now();
    return decks.reduce(
      (sum, d) => sum + d.cards.filter((c) => c.nextReviewAt <= now).length,
      0
    );
  }, [decks]);

  const handleNewSession = () => {
    const existingEmpty = sessions.find((s) => s.messages.length === 0);
    if (existingEmpty) {
      setActiveSessionId(existingEmpty.id);
    } else {
      const fresh = createEmptySession(track, mode);
      setSessions((prev) => [fresh, ...prev]);
      setActiveSessionId(fresh.id);
    }
    setActiveView("notebook");
    setMobileMenuOpen(false);
  };

  const handleDeleteSession = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const target = sessions.find((s) => s.id === id) || null;
    if (target) {
      setDeletedSessionUndo(target);
      if (undoSessionTimerRef.current) window.clearTimeout(undoSessionTimerRef.current);
      undoSessionTimerRef.current = window.setTimeout(() => {
        setDeletedSessionUndo(null);
      }, 6000);
    }
    setSessions((prev) => {
      const filtered = prev.filter((s) => s.id !== id);
      if (filtered.length === 0) {
        const fresh = createEmptySession(track, mode);
        setActiveSessionId(fresh.id);
        return [fresh];
      }
      if (id === activeSessionId) setActiveSessionId(filtered[0].id);
      return filtered;
    });
  };

  const handleUndoDeleteSession = () => {
    if (!deletedSessionUndo) return;
    if (undoSessionTimerRef.current) window.clearTimeout(undoSessionTimerRef.current);
    const restored = deletedSessionUndo;
    setDeletedSessionUndo(null);
    setSessions((prev) => {
      if (prev.some((s) => s.id === restored.id)) return prev;
      return [restored, ...prev];
    });
    setActiveSessionId(restored.id);
    setActiveView("notebook");
  };

  const handleAddSource = (src: Omit<NotebookSource, "id" | "addedAt">) => {
    const normTitle = src.title.toLowerCase().trim();
    const leanContent = src.content.slice(0, src.vaultId ? 8000 : 24000);
    setSources((prev) => {
      const existing = prev.find((s) => s.title.toLowerCase().trim() === normTitle);
      if (existing) {
        return prev.map((s) =>
          s.id === existing.id
            ? {
                ...s,
                content:
                  leanContent.length > s.content.length ? leanContent : s.content,
                vaultId: src.vaultId || s.vaultId,
                pageCount: src.pageCount ?? s.pageCount,
                selected: true,
              }
            : s
        );
      }
      return [
        {
          ...src,
          content: leanContent,
          id: `src-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          addedAt: Date.now(),
        },
        ...prev,
      ];
    });
  };

  const handleSendMessage = useCallback(
    async (
      text: string,
      attachment?: AttachmentPayload,
      overrideMode?: TutorMode
    ) => {
      if (!activeSession) return;
      const effectiveMode = overrideMode || mode;
      if (overrideMode) setMode(overrideMode);

      const userMsg: ChatMessage = {
        id: `msg-u-${Date.now()}`,
        role: "user",
        content: text,
        createdAt: Date.now(),
        attachment,
      };

      const thinkingStartedAt = Date.now();
      const assistantMsgId = `msg-a-${thinkingStartedAt + 1}`;
      const placeholderAssistant: ChatMessage = {
        id: assistantMsgId,
        role: "assistant",
        content: "",
        reasoning: "",
        thinkingStartedAt,
        isReasoningComplete: false,
        mode: effectiveMode,
        createdAt: thinkingStartedAt,
        isStreaming: true,
      };

      const currentHistory = [...activeSession.messages, userMsg];
      const derivedTitle =
        activeSession.messages.length === 0
          ? text.slice(0, 40) + (text.length > 40 ? "..." : "")
          : activeSession.title;

      setSessions((prev) =>
        prev.map((s) =>
          s.id === activeSession.id
            ? {
                ...s,
                title: derivedTitle,
                mode: effectiveMode,
                track,
                updatedAt: Date.now(),
                messages: [...currentHistory, placeholderAssistant],
              }
            : s
        )
      );

      setIsStreaming(true);
      abortControllerRef.current?.abort();
      const streamController = new AbortController();
      abortControllerRef.current = streamController;
      let accumulatedRaw = "";
      let accumulatedThoughts = "";
      let capturedThinkingDurationMs: number | undefined;
      let capturedUsage: TokenUsageSnapshot | undefined;

      try {
        const selectedSources = sources.filter((s) => s.selected);
        const vaultByTitle = new Map(
          resourceVault.map((r) => [r.title.toLowerCase().trim(), r.vaultId || r.id])
        );
        const activeSources = await Promise.all(
          selectedSources.map(async (s) => {
            const candidateVaultId =
              s.vaultId || vaultByTitle.get(s.title.toLowerCase().trim());
            if (candidateVaultId) {
              const retrieved = await retrieveRelevantVaultContext(
                candidateVaultId,
                text,
                { maxChars: 16000, maxPages: 8 }
              );
              if (retrieved?.text) {
                return {
                  title: s.title,
                  kind: s.kind,
                  content: retrieved.text,
                };
              }
            }
            return { title: s.title, kind: s.kind, content: s.content };
          })
        );

        const nowMs = Date.now();
        const dueDecks = decks
          .map((d) => ({
            title: d.title,
            dueCount: d.cards.filter((c) => c.nextReviewAt <= nowMs).length,
          }))
          .filter((d) => d.dueCount > 0)
          .sort((a, b) => b.dueCount - a.dueCount)
          .slice(0, 4);
        const topOpenCases = cases
          .filter((c) => c.learningObjectives.some((o) => !o.mastered))
          .slice(0, 4)
          .map((c) => c.title);

        const chatPayload = JSON.stringify({
          messages: currentHistory.map((m, idx) => ({
            role: m.role,
            content: m.content,
            attachment:
              m.attachment && idx >= currentHistory.length - 2
                ? {
                    name: m.attachment.name,
                    mimeType: m.attachment.mimeType,
                    data: m.attachment.data,
                  }
                : undefined,
          })),
          mode: effectiveMode,
          track,
          thinkingDepth,
          sources: activeSources,
          systemFocus: systemFocus === "all" ? undefined : systemFocus,
          profile,
          weakSpots: weakSpots
            .filter((w) => !w.resolved)
            .sort((a, b) => b.missCount - a.missCount)
            .slice(0, 6),
          appContext: {
            activeView,
            dueCardCount,
            dueDecks,
            pendingTaskCount,
            openCaseObjectiveCount,
            topOpenCases,
            upcomingExams: exams.slice(0, 4).map((e) => ({ name: e.name, date: e.date })),
            vaultCount: resourceVault.length,
            quizzesCount: quizzes.length,
            customBankCount: customUWorldBanks.length,
            streakDays: studyStats.currentStreakDays,
          },
        });

        const postChat = () =>
          fetch("/api/ai/chat", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            signal: streamController.signal,
            body: chatPayload,
          });

        let response: Response;
        try {
          response = await postChat();
        } catch (firstNetErr) {
          if (streamController.signal.aborted) throw firstNetErr;
          if (typeof navigator !== "undefined" && !navigator.onLine) {
            throw new Error("You appear to be offline. Reconnect to the internet and tap Retry.");
          }
          await new Promise((r) => window.setTimeout(r, 750));
          try {
            response = await postChat();
          } catch {
            throw new Error(
              "Could not reach the Study Chat server (the connection dipped or the server is still waking up). Please wait a few seconds and tap Retry."
            );
          }
        }

        if (!response.ok || !response.body) {
          const errPayload = await response.json().catch(() => null);
          throw new Error(
            errPayload?.error || "Unable to reach Meridian Med AI service."
          );
        }

        const dayLimitHdr = Number(response.headers.get("X-RateLimit-Limit-Day"));
        const dayRemHdr = Number(response.headers.get("X-RateLimit-Remaining-Day"));
        const minLimitHdr = Number(response.headers.get("X-RateLimit-Limit-Min"));
        const minRemHdr = Number(response.headers.get("X-RateLimit-Remaining-Min"));
        if (!Number.isNaN(dayLimitHdr) && !Number.isNaN(dayRemHdr)) {
          setAiQuota((prev) => ({
            ...prev,
            dayLimit: dayLimitHdr || prev.dayLimit,
            dayRemaining: dayRemHdr,
            minuteLimit: !Number.isNaN(minLimitHdr) && minLimitHdr > 0 ? minLimitHdr : prev.minuteLimit,
            minuteRemaining: !Number.isNaN(minRemHdr) ? minRemHdr : prev.minuteRemaining,
          }));
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const lines = buffer.split("\n\n");
          buffer = lines.pop() || "";

          for (const line of lines) {
            if (!line.startsWith("data: ")) continue;
            const jsonStr = line.slice(6).trim();
            if (!jsonStr) continue;
            const event = JSON.parse(jsonStr);

            if (event.type === "thought" && event.text) {
              accumulatedThoughts += event.text;
              setSessions((prev) =>
                prev.map((s) =>
                  s.id === activeSession.id
                    ? {
                        ...s,
                        messages: s.messages.map((m) =>
                          m.id === assistantMsgId
                            ? {
                                ...m,
                                reasoning: accumulatedThoughts.trim(),
                                isReasoningComplete: false,
                              }
                            : m
                        ),
                      }
                    : s
                )
              );
            } else if (event.type === "chunk" && event.text) {
              accumulatedRaw += event.text;
              const parsed = parseReasoningAndAnswer(accumulatedRaw);
              const combinedReasoning = [
                accumulatedThoughts.trim(),
                parsed.reasoning.trim(),
              ]
                .filter(Boolean)
                .join("\n\n");
              const reasoningDone =
                parsed.isReasoningComplete || Boolean(accumulatedThoughts.trim());
              if (
                capturedThinkingDurationMs === undefined &&
                reasoningDone &&
                (parsed.answer.length > 0 || combinedReasoning.length > 0)
              ) {
                capturedThinkingDurationMs = Math.max(
                  200,
                  Date.now() - thinkingStartedAt
                );
              }
              const visibleAnswer = extractBalancedActionBlocks(
                parsed.answer
              ).strippedText;
              setSessions((prev) =>
                prev.map((s) =>
                  s.id === activeSession.id
                    ? {
                        ...s,
                        messages: s.messages.map((m) =>
                          m.id === assistantMsgId
                            ? {
                                ...m,
                                reasoning: combinedReasoning,
                                content: visibleAnswer,
                                isReasoningComplete: reasoningDone,
                                thinkingDurationMs:
                                  capturedThinkingDurationMs ??
                                  m.thinkingDurationMs,
                              }
                            : m
                        ),
                      }
                    : s
                )
              );
            } else if (event.type === "usage") {
              if (event.usage && typeof event.usage === "object") {
                capturedUsage = event.usage as TokenUsageSnapshot;
              }
              if (event.rateLimit && typeof event.rateLimit === "object") {
                setAiQuota((prev) => ({
                  ...prev,
                  dayLimit: event.rateLimit.dayLimit ?? prev.dayLimit,
                  dayRemaining: event.rateLimit.dayRemaining ?? prev.dayRemaining,
                  minuteLimit: event.rateLimit.minuteLimit ?? prev.minuteLimit,
                  minuteRemaining: event.rateLimit.minuteRemaining ?? prev.minuteRemaining,
                  model: event.model || prev.model,
                }));
              }
            } else if (event.type === "error") {
              throw new Error(event.error || "Stream error occurred.");
            }
          }
        }

        const finalParsed = parseReasoningAndAnswer(accumulatedRaw);
        const finalReasoning = [
          accumulatedThoughts.trim(),
          finalParsed.reasoning.trim(),
        ]
          .filter(Boolean)
          .join("\n\n");
        const rawContent = finalParsed.answer || accumulatedRaw;
        const { cleanText: cleanContent, actions: parsedActions } = processMeridianAction(rawContent, {
          addSource: handleAddSource,
          addUpload: (u) =>
            setCourseUploads((prev) => [
              {
                ...u,
                id: `cu-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                addedAt: Date.now(),
              },
              ...prev,
            ]),
          addTask: (t) =>
            setTasks((p) => [
              ...p,
              { ...t, id: `task-${Date.now()}`, completed: false },
            ]),
          addFlashcardDeck: (title, specialty, cards) => {
            const now = Date.now();
            setDecks((prev) => [
              {
                id: `deck-${now}`,
                title,
                specialty,
                createdAt: now,
                cards: cards.map((c, idx) => ({
                  id: `card-${now}-${idx}`,
                  ...c,
                  intervalDays: 1,
                  easeFactor: 2.5,
                  reviews: 0,
                  nextReviewAt: now,
                })),
              },
              ...prev,
            ]);
          },
          switchView: (v) => setActiveView(v),
          openAtlasStructure: (sys, struct) => {
            setAtlasSystem(sys || "all");
            if (struct) {
              setAtlasStructureJump({ structureId: struct, timestamp: Date.now() });
            }
            setActiveView("anatomy");
          },
          openStudyLab: (tab) => {
            if (tab) setStudyLabInitialTab(tab);
            setActiveView("study_lab");
          },
        });
        const finalDuration =
          capturedThinkingDurationMs ?? Math.max(300, Date.now() - thinkingStartedAt);
        setSessions((prev) =>
          prev.map((s) =>
            s.id === activeSession.id
              ? {
                  ...s,
                  messages: s.messages.map((m) =>
                    m.id === assistantMsgId
                      ? {
                          ...m,
                          reasoning: finalReasoning,
                          content: cleanContent,
                          suggestedActions: parsedActions.length > 0 ? parsedActions : undefined,
                          isReasoningComplete: true,
                          thinkingDurationMs: finalDuration,
                          usage: capturedUsage,
                          isStreaming: false,
                        }
                      : m
                  ),
                }
              : s
          )
        );
      } catch (err) {
        const isAbort =
          err instanceof DOMException
            ? err.name === "AbortError"
            : err instanceof Error && err.name === "AbortError";
        const errDuration =
          capturedThinkingDurationMs ?? Math.max(200, Date.now() - thinkingStartedAt);

        if (isAbort) {
          const partialParsed = parseReasoningAndAnswer(accumulatedRaw);
          const partialReasoning = [
            accumulatedThoughts.trim(),
            partialParsed.reasoning.trim(),
          ]
            .filter(Boolean)
            .join("\n\n");
          const partialAnswer = extractBalancedActionBlocks(
            partialParsed.answer || accumulatedRaw
          ).strippedText;
          setSessions((prev) =>
            prev.map((s) =>
              s.id === activeSession.id
                ? {
                    ...s,
                    messages: s.messages.map((m) =>
                      m.id === assistantMsgId
                        ? {
                            ...m,
                            reasoning: partialReasoning,
                            content:
                              partialAnswer ||
                              m.content ||
                              "_Response stopped by user._",
                            isStreaming: false,
                            isReasoningComplete: true,
                            thinkingDurationMs: errDuration,
                          }
                        : m
                    ),
                  }
                : s
            )
          );
        } else {
          const message =
            err instanceof Error ? err.message : "Failed to receive response.";
          setSessions((prev) =>
            prev.map((s) =>
              s.id === activeSession.id
                ? {
                    ...s,
                    messages: s.messages.map((m) =>
                      m.id === assistantMsgId
                        ? {
                            ...m,
                            isStreaming: false,
                            isReasoningComplete: true,
                            thinkingDurationMs: errDuration,
                            error: message,
                          }
                        : m
                    ),
                  }
                : s
            )
          );
        }
      } finally {
        if (abortControllerRef.current === streamController) {
          abortControllerRef.current = null;
        }
        setIsStreaming(false);
      }
    },
    [
      activeSession,
      mode,
      track,
      thinkingDepth,
      sources,
      systemFocus,
      profile,
      weakSpots,
      activeView,
      dueCardCount,
      decks,
      pendingTaskCount,
      openCaseObjectiveCount,
      cases,
      courseUploads,
      resourceVault,
      exams,
      quizzes.length,
      customUWorldBanks.length,
      studyStats.currentStreakDays,
    ]
  );

  const handleStopStreaming = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      pushToast("Stopped response generation");
    }
  }, [pushToast]);

  const handleRegenerateLastResponse = useCallback(() => {
    if (!activeSession || isStreaming) return;
    const msgs = activeSession.messages;
    const lastUserIdx = [...msgs].reverse().findIndex((m) => m.role === "user");
    if (lastUserIdx === -1) return;
    const actualUserIdx = msgs.length - 1 - lastUserIdx;
    const lastUserMsg = msgs[actualUserIdx];
    const trimmedMessages = msgs.slice(0, actualUserIdx);

    setSessions((prev) =>
      prev.map((s) =>
        s.id === activeSession.id ? { ...s, messages: trimmedMessages } : s
      )
    );
    window.setTimeout(() => {
      void handleSendMessage(lastUserMsg.content, lastUserMsg.attachment);
    }, 20);
  }, [activeSession, isStreaming, handleSendMessage]);

  const handleUpdateSourceContent = useCallback(
    (id: string, patch: { title?: string; content?: string }) => {
      setSources((prev) =>
        prev.map((s) =>
          s.id === id
            ? {
                ...s,
                title: patch.title !== undefined ? patch.title.trim() || s.title : s.title,
                content: patch.content !== undefined ? patch.content : s.content,
              }
            : s
        )
      );
      pushToast("Source updated");
    },
    [pushToast]
  );

  const handleTriggerAiAction = useCallback((act: MeridianUiAction) => {
    if (act.action === "OPEN_ATLAS_STRUCTURE") {
      setAtlasSystem(act.system || "all");
      if (act.structure) {
        setAtlasStructureJump({ structureId: act.structure, timestamp: Date.now() });
      }
      setActiveView("anatomy");
    } else if (act.action === "OPEN_STUDY_LAB") {
      if (act.tab) setStudyLabInitialTab(act.tab);
      setActiveView("study_lab");
    } else if (act.view) {
      setActiveView(act.view);
    }
  }, []);

  const handleToggleSource = (id: string) => {
    setSources((prev) =>
      prev.map((s) => (s.id === id ? { ...s, selected: !s.selected } : s))
    );
  };

  const handleBulkSelectSources = (
    mode: "all" | "none" | "only_ids",
    ids?: string[]
  ) => {
    const idSet = ids ? new Set(ids) : null;
    setSources((prev) =>
      prev.map((s) => {
        if (mode === "all") return { ...s, selected: true };
        if (mode === "none") return { ...s, selected: false };
        return { ...s, selected: Boolean(idSet?.has(s.id)) };
      })
    );
  };

  const handleDeleteSource = (id: string) => {
    setSources((prev) => prev.filter((s) => s.id !== id));
  };

  const handleTogglePinSource = (id: string) => {
    setSources((prev) =>
      prev.map((s) => (s.id === id ? { ...s, pinned: !s.pinned } : s))
    );
  };

  const handleMoveSource = (id: string, dir: "up" | "down") => {
    setSources((prev) => {
      const idx = prev.findIndex((s) => s.id === id);
      if (idx === -1) return prev;
      const swapIdx = dir === "up" ? idx - 1 : idx + 1;
      if (swapIdx < 0 || swapIdx >= prev.length) return prev;
      const copy = [...prev];
      [copy[idx], copy[swapIdx]] = [copy[swapIdx], copy[idx]];
      return copy;
    });
  };

  const handleImportCourseUploadsToSources = (uploadsToImport: CourseUpload[]) => {
    if (!uploadsToImport || uploadsToImport.length === 0) return;
    setSources((prev) => {
      const existingTitles = new Set(prev.map((s) => s.title.toLowerCase().trim()));
      const newItems: NotebookSource[] = [];
      const updated = prev.map((s) => {
        const match = uploadsToImport.find(
          (u) => u.title.toLowerCase().trim() === s.title.toLowerCase().trim()
        );
        if (match) {
          return {
            ...s,
            selected: true,
            vaultId: match.vaultId || s.vaultId,
            pageCount: match.numPages ?? s.pageCount,
          };
        }
        return s;
      });

      for (const u of uploadsToImport) {
        if (!existingTitles.has(u.title.toLowerCase().trim())) {
          newItems.push({
            id: `src-course-${u.id}-${Date.now()}`,
            title: u.title,
            kind: "lecture_notes",
            systemTag: "all",
            content: `[Course Resource: ${u.courseId}${u.kind ? ` · ${u.kind}` : ""}]\nTitle: ${u.title}\n\n${u.content}`,
            vaultId: u.vaultId,
            pageCount: u.numPages,
            selected: true,
            pinned: false,
            addedAt: Date.now(),
          });
        }
      }
      return [...newItems, ...updated];
    });
    pushToast(
      `Grounded ${uploadsToImport.length} course file${uploadsToImport.length === 1 ? "" : "s"} in Notebook`
    );
  };

  const handleOpenUploadInNotebook = (upload: CourseUpload) => {
    handleImportCourseUploadsToSources([upload]);
    setActiveView("notebook");
    handleSendMessage(
      `I've imported my course notes on **"${upload.title}"** (${upload.courseId}). Synthesize the core concepts, outline high-yield exam traps, and create a structured study summary based strictly on this material.`,
      undefined,
      "synthesis"
    );
  };

  const handleOpenMcqBankFromCourse = (bankTitle: string) => {
    setJumpMcqBankTitle(bankTitle);
    setStudyLabInitialTab("exam_sim");
    setActiveView("study_lab");
  };

  const handleAddCourseUploadUnified = (u: Omit<CourseUpload, "id" | "addedAt">) => {
    const now = Date.now();
    // Keep inline content compact when IndexedDB holds the full extracted text + PDF
    const safeContent = u.content.slice(0, u.vaultId ? 6000 : 24000);
    const normTitle = u.title.toLowerCase().trim();
    const normFileName = u.fileName?.toLowerCase().trim();

    let deduplicated = false;
    const created: CourseUpload = {
      ...u,
      content: safeContent,
      id: `cu-${now}-${Math.random().toString(36).slice(2, 6)}`,
      addedAt: now,
    };

    setCourseUploads((prev) => {
      const existing = prev.find(
        (c) =>
          c.courseId === u.courseId &&
          ((normFileName &&
            c.fileName?.toLowerCase().trim() === normFileName &&
            (!u.sizeBytes || !c.sizeBytes || c.sizeBytes === u.sizeBytes)) ||
            (c.title.toLowerCase().trim() === normTitle && c.termPeriod === u.termPeriod))
      );
      if (existing) {
        deduplicated = true;
        return prev.map((c) =>
          c.id === existing.id
            ? {
                ...c,
                content: safeContent.length > c.content.length ? safeContent : c.content,
                vaultId: u.vaultId || c.vaultId,
                caseId: u.caseId || c.caseId,
                numPages: u.numPages ?? c.numPages,
                bookmarks: u.bookmarks?.length ? u.bookmarks : c.bookmarks,
                addedAt: now,
              }
            : c
        );
      }
      return [created, ...prev];
    });

    // Mirror into Notebook Sources (active) and Resources Vault sharing vaultId so massive payloads stay in IndexedDB
    if (safeContent.trim().length > 20 || u.vaultId) {
      handleAddSource({
        title: u.title,
        kind: "lecture_notes",
        systemTag: "all",
        selected: true,
        vaultId: u.vaultId,
        pageCount: u.numPages,
        content: `[Course Resource: ${u.courseId}${u.kind ? ` · ${u.kind}` : ""}]\nTitle: ${u.title}\n\n${safeContent.slice(0, u.vaultId ? 6000 : 20000)}`,
      });
      setResourceVault((prev) => {
        const alreadyInVault = prev.some(
          (r) =>
            r.title.toLowerCase().trim() === normTitle ||
            (normFileName &&
              r.fileName.toLowerCase().trim() === normFileName &&
              (!u.sizeBytes || !r.sizeBytes || r.sizeBytes === u.sizeBytes))
        );
        if (alreadyInVault) return prev;
        const newVaultItem: ResourceVaultItem = {
          id: `rv-${created.id}`,
          vaultId: u.vaultId,
          title: u.title,
          fileName:
            u.fileName ||
            `${u.title.replace(/[^a-zA-Z0-9 _-]/g, "").slice(0, 48).trim() || "notes"}.md`,
          mimeType: u.mimeType || "text/markdown",
          sizeBytes: u.sizeBytes || new TextEncoder().encode(safeContent).length,
          category:
            u.kind === "resource"
              ? "clinical_guideline"
              : u.kind === "mcq_bank"
              ? "past_paper"
              : "lecture_notes",
          subjectTag: getCourseMeta(u.courseId, profile).shortTitle || "Basic Sciences (Integrated)",
          numPages: u.numPages,
          bookmarks: u.bookmarks?.slice(0, 80),
          previewText: safeContent.slice(0, u.vaultId ? 2000 : 10000),
          aiSummary: safeContent.slice(0, 600),
          hasIndexedDbBlob: Boolean(u.vaultId),
          addedAt: now,
        };
        return [newVaultItem, ...prev];
      });
    }
    pushToast(
      deduplicated
        ? `Updated "${u.title}" in Course Hub & Active Sources`
        : `Saved "${u.title}" to Course Hub & Active Sources`
    );
  };

  const handleRenameCourseUploadUnified = (id: string, nextTitleRaw: string) => {
    const cleanTitle = nextTitleRaw.trim();
    if (!cleanTitle) return;
    const existing = courseUploads.find((u) => u.id === id);
    if (!existing || existing.title === cleanTitle) return;
    const oldNorm = existing.title.toLowerCase().trim();

    setCourseUploads((prev) =>
      prev.map((u) => (u.id === id ? { ...u, title: cleanTitle } : u))
    );
    setSources((prev) =>
      prev.map((s) =>
        s.title.toLowerCase().trim() === oldNorm
          ? { ...s, title: cleanTitle.slice(0, 80) }
          : s
      )
    );
    setResourceVault((prev) =>
      prev.map((r) =>
        r.id === `rv-${id}` || r.title.toLowerCase().trim() === oldNorm
          ? { ...r, title: cleanTitle }
          : r
      )
    );
  };

  const handleUpdateCourseUploadUnified = (
    id: string,
    patch: Partial<
      Pick<CourseUpload, "title" | "courseId" | "termPeriod" | "kind" | "caseId" | "content">
    >
  ) => {
    const existing = courseUploads.find((u) => u.id === id);
    if (!existing) return;
    const nextTitle = (patch.title ?? existing.title).trim() || existing.title;
    const oldNorm = existing.title.toLowerCase().trim();

    setCourseUploads((prev) =>
      prev.map((u) =>
        u.id === id
          ? {
              ...u,
              ...patch,
              title: nextTitle,
            }
          : u
      )
    );
    if (patch.content) {
      setSources((prev) =>
        prev.map((s) =>
          s.title.toLowerCase().trim() === oldNorm
            ? { ...s, content: patch.content!.slice(0, 24000), title: nextTitle.slice(0, 80) }
            : s
        )
      );
    }
    if (nextTitle !== existing.title) {
      setSources((prev) =>
        prev.map((s) =>
          s.title.toLowerCase().trim() === oldNorm
            ? { ...s, title: nextTitle.slice(0, 80) }
            : s
        )
      );
      setResourceVault((prev) =>
        prev.map((r) =>
          r.id === `rv-${id}` || r.title.toLowerCase().trim() === oldNorm
            ? { ...r, title: nextTitle }
            : r
        )
      );
    }
  };

  const handleDeleteCourseUploadUnified = (id: string, removeEverywhere = false) => {
    const target = courseUploads.find((u) => u.id === id);
    setCourseUploads((prev) => prev.filter((u) => u.id !== id));
    if (removeEverywhere && target) {
      const oldNorm = target.title.toLowerCase().trim();
      setResourceVault((prev) =>
        prev.filter((r) => r.id !== `rv-${id}` && r.title.toLowerCase().trim() !== oldNorm)
      );
      setSources((prev) =>
        prev.filter((s) => s.title.toLowerCase().trim() !== oldNorm)
      );
      if (target.vaultId) {
        void deleteVaultFilePayload(target.vaultId);
      }
    }
  };

  const handleDeleteVaultItemUnified = (item: ResourceVaultItem, removeEverywhere = false) => {
    const nextVault = resourceVault.filter((r) => r.id !== item.id);
    setResourceVault(nextVault);
    const effectiveVaultId = item.vaultId || item.id;
    const remainingCourses = removeEverywhere
      ? courseUploads.filter(
          (c) =>
            c.id !== `cu-rv-${item.id}` &&
            `rv-${c.id}` !== item.id &&
            c.title.toLowerCase().trim() !== item.title.toLowerCase().trim()
        )
      : courseUploads;

    if (removeEverywhere) {
      const oldNorm = item.title.toLowerCase().trim();
      setCourseUploads(remainingCourses);
      setSources((prev) =>
        prev.filter((s) => s.title.toLowerCase().trim() !== oldNorm)
      );
    }

    const stillLinked =
      nextVault.some((r) => (r.vaultId || r.id) === effectiveVaultId) ||
      remainingCourses.some((c) => c.vaultId === effectiveVaultId);
    if (!stillLinked) {
      void deleteVaultFilePayload(effectiveVaultId);
      const activeIds = new Set<string>();
      nextVault.forEach((r) => {
        activeIds.add(r.id);
        if (r.vaultId) activeIds.add(r.vaultId);
      });
      remainingCourses.forEach((c) => {
        if (c.vaultId) activeIds.add(c.vaultId);
      });
      sources.forEach((s) => {
        if (s.vaultId) activeIds.add(s.vaultId);
      });
      void pruneOrphanedVaultPayloads(activeIds);
    }
  };

  const handleSaveResourceVaultUnified = (next: ResourceVaultItem[]) => {
    const prevById = new Map(resourceVault.map((p) => [p.id, p]));
    const added = next.filter((n) => !prevById.has(n.id));
    setResourceVault(next);

    // Sync any inline title renames or enriched AI summaries from Vault back to Main Courses & Notebook AI
    const renamedPairs: Array<{ oldNorm: string; newTitle: string }> = [];
    for (const item of next) {
      const old = prevById.get(item.id);
      if (old && old.title !== item.title && item.title.trim()) {
        renamedPairs.push({
          oldNorm: old.title.toLowerCase().trim(),
          newTitle: item.title.trim(),
        });
      }
    }
    if (renamedPairs.length > 0) {
      setCourseUploads((cuPrev) =>
        cuPrev.map((c) => {
          const hit = renamedPairs.find((p) => p.oldNorm === c.title.toLowerCase().trim());
          return hit ? { ...c, title: hit.newTitle } : c;
        })
      );
      setSources((srcPrev) =>
        srcPrev.map((s) => {
          const hit = renamedPairs.find((p) => p.oldNorm === s.title.toLowerCase().trim());
          return hit ? { ...s, title: hit.newTitle.slice(0, 80) } : s;
        })
      );
    }

    if (added.length > 0) {
      setCourseUploads((cuPrev) => {
        const seenTitles = new Set(cuPrev.map((c) => c.title.toLowerCase().trim()));
        const newCourseItems: CourseUpload[] = [];
        for (const item of added) {
          const norm = item.title.toLowerCase().trim();
          const textBody = (item.aiSummary || item.previewText || "").trim();
          if (
            !seenTitles.has(norm) &&
            (textBody.length > 20 || item.hasIndexedDbBlob) &&
            !/^\[(?:File Archived|Archived)/i.test(textBody)
          ) {
            const linkedVaultId =
              item.vaultId || (item.hasIndexedDbBlob ? item.id : undefined);
            newCourseItems.push({
              id: `cu-rv-${item.id}`,
              courseId: "biomedical",
              kind:
                item.category === "clinical_guideline" || item.category === "past_paper"
                  ? "resource"
                  : "lecture_notes",
              termPeriod: "sem5",
              title: item.title,
              content: textBody.slice(0, linkedVaultId ? 6000 : 14000),
              vaultId: linkedVaultId,
              fileName: item.fileName,
              mimeType: item.mimeType,
              sizeBytes: item.sizeBytes,
              numPages: item.numPages,
              bookmarks: item.bookmarks,
              addedAt: item.addedAt || Date.now(),
            });
          }
        }
        return newCourseItems.length > 0 ? [...newCourseItems, ...cuPrev] : cuPrev;
      });
    }
  };

  const addVaultItemsUnified = useCallback(
    (incomingItems: ResourceVaultItem[]): { added: ResourceVaultItem[]; skipped: number } => {
      if (incomingItems.length === 0) return { added: [], skipped: 0 };
      const added: ResourceVaultItem[] = [];
      let skipped = 0;

      setResourceVault((prev) => {
        const existingTitles = new Set(prev.map((r) => r.title.toLowerCase().trim()));
        const existingSignatures = new Set(
          prev
            .filter((r) => r.fileName && r.sizeBytes > 0)
            .map((r) => `${r.fileName.toLowerCase().trim()}::${r.sizeBytes}`)
        );
        const accepted: ResourceVaultItem[] = [];
        for (const item of incomingItems) {
          const sig =
            item.fileName && item.sizeBytes > 0
              ? `${item.fileName.toLowerCase().trim()}::${item.sizeBytes}`
              : "";
          const normTitle = item.title.toLowerCase().trim();
          if ((sig && existingSignatures.has(sig)) || existingTitles.has(normTitle)) {
            skipped += 1;
            continue;
          }
          if (sig) existingSignatures.add(sig);
          existingTitles.add(normTitle);
          accepted.push(item);
          added.push(item);
        }
        return accepted.length > 0 ? [...accepted, ...prev] : prev;
      });

      if (added.length > 0) {
        setCourseUploads((cuPrev) => {
          const seenTitles = new Set(cuPrev.map((c) => c.title.toLowerCase().trim()));
          const newCourseItems: CourseUpload[] = [];
          for (const item of added) {
            const norm = item.title.toLowerCase().trim();
            const textBody = (item.aiSummary || item.previewText || "").trim();
            if (
              !seenTitles.has(norm) &&
              (textBody.length > 20 || item.hasIndexedDbBlob) &&
              !/^\[(?:File Archived|Archived)/i.test(textBody)
            ) {
              const linkedVaultId =
                item.vaultId || (item.hasIndexedDbBlob ? item.id : undefined);
              newCourseItems.push({
                id: `cu-rv-${item.id}`,
                courseId: "biomedical",
                kind:
                  item.category === "clinical_guideline" || item.category === "past_paper"
                    ? "resource"
                    : "lecture_notes",
                termPeriod: "sem5",
                title: item.title,
                content: textBody.slice(0, linkedVaultId ? 6000 : 14000),
                vaultId: linkedVaultId,
                fileName: item.fileName,
                mimeType: item.mimeType,
                sizeBytes: item.sizeBytes,
                numPages: item.numPages,
                bookmarks: item.bookmarks,
                addedAt: item.addedAt || Date.now(),
              });
            }
          }
          return newCourseItems.length > 0 ? [...newCourseItems, ...cuPrev] : cuPrev;
        });
      }

      return { added, skipped };
    },
    []
  );

  const handleSyncCoursesToVault = (): number => {
    const seenTitles = new Set(resourceVault.map((r) => r.title.toLowerCase().trim()));
    const additions: ResourceVaultItem[] = [];
    for (const u of [...courseUploads, ...INITIAL_COURSE_UPLOADS]) {
      const norm = u.title.toLowerCase().trim();
      if (!seenTitles.has(norm) && (u.content.trim().length > 20 || u.vaultId)) {
        seenTitles.add(norm);
        additions.push({
          id: `rv-${u.id}`,
          vaultId: u.vaultId,
          title: u.title,
          fileName:
            u.fileName ||
            `${u.title.replace(/[^a-zA-Z0-9 _-]/g, "").slice(0, 48).trim()}.md`,
          mimeType: u.mimeType || "text/markdown",
          sizeBytes: u.sizeBytes || new TextEncoder().encode(u.content).length,
          category: u.kind === "resource" ? "clinical_guideline" : "lecture_notes",
          subjectTag:
            u.courseId === "biomedical"
              ? "Basic Sciences (Integrated)"
              : getCourseMeta(u.courseId, profile).shortTitle,
          numPages: u.numPages,
          bookmarks: u.bookmarks,
          previewText: u.content.slice(0, u.vaultId ? 2000 : 12000),
          aiSummary: u.content.slice(0, 600),
          hasIndexedDbBlob: Boolean(u.vaultId),
          addedAt: u.addedAt,
        });
      }
    }
    if (additions.length > 0) {
      setResourceVault((prev) => [...additions, ...prev]);
    }
    return additions.length;
  };

  const handleOpenVaultItemsInNotebook = (vaultItems: ResourceVaultItem[]) => {
    if (!vaultItems || vaultItems.length === 0) return;
    vaultItems.forEach((item) => {
      const body = [item.aiSummary ? `SUMMARY:\n${item.aiSummary}` : "", item.previewText]
        .filter(Boolean)
        .join("\n\n");
      if (body.trim() || item.hasIndexedDbBlob || item.vaultId) {
        handleAddSource({
          title: item.title.slice(0, 80),
          kind: "lecture_notes",
          systemTag: "all",
          selected: true,
          vaultId: item.vaultId || (item.hasIndexedDbBlob ? item.id : undefined),
          pageCount: item.numPages,
          content: body.slice(0, 24000) || `[Indexed Document: ${item.title}]`,
        });
      }
    });
    setActiveView("notebook");
  };

  const handleRestoreAllLectureNotes = () => {
    // 1. Ensure all INITIAL_COURSE_UPLOADS are in courseUploads
    setCourseUploads((prev) => {
      const seenTitles = new Set(prev.map((u) => u.title.toLowerCase().trim()));
      const missing = INITIAL_COURSE_UPLOADS.filter(
        (u) => !seenTitles.has(u.title.toLowerCase().trim())
      );
      return [...missing, ...prev];
    });

    // 2. Ensure all INITIAL_RESOURCE_VAULT & courseUploads are in resourceVault
    handleSyncCoursesToVault();

    // 3. Merge INITIAL_NOTEBOOK_SOURCES, courseUploads, and resourceVault into active Notebook sources
    const candidateSources: Array<Omit<NotebookSource, "id" | "addedAt"> & { id?: string }> = [
      ...INITIAL_NOTEBOOK_SOURCES,
      ...courseUploads.map((u) => ({
        title: u.title,
        kind: "lecture_notes" as const,
        systemTag: "all" as const,
        selected: true,
        vaultId: u.vaultId,
        pageCount: u.numPages,
        content: `[Course Resource: ${u.courseId}]\n${u.content}`,
      })),
      ...resourceVault
        .filter((r) => (r.aiSummary || r.previewText).trim().length > 30 || r.hasIndexedDbBlob)
        .map((r) => ({
          title: r.title,
          kind: "lecture_notes" as const,
          systemTag: "all" as const,
          selected: true,
          vaultId: r.vaultId || (r.hasIndexedDbBlob ? r.id : undefined),
          pageCount: r.numPages,
          content: r.aiSummary ? `${r.aiSummary}\n\n${r.previewText}` : r.previewText,
        })),
    ];

    setSources((prev) => {
      const next = [...prev];
      const byTitle = new Map<string, number>();
      next.forEach((s, i) => byTitle.set(s.title.toLowerCase().trim(), i));

      for (const cand of candidateSources) {
        const key = cand.title.toLowerCase().trim();
        const existingIdx = byTitle.get(key);
        if (existingIdx !== undefined) {
          const cur = next[existingIdx];
          const isStub = cur.content.length < 300 || /\[(?:File Archived|Archived|Scanned)/i.test(cur.content);
          next[existingIdx] = {
            ...cur,
            selected: true,
            vaultId: cand.vaultId || cur.vaultId,
            pageCount: cand.pageCount ?? cur.pageCount,
            content: isStub && cand.content.length > cur.content.length ? cand.content : cur.content,
          };
        } else {
          byTitle.set(key, next.length);
          next.unshift({
            id: cand.id || `src-sync-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            title: cand.title,
            kind: cand.kind,
            systemTag: cand.systemTag,
            content: cand.content,
            vaultId: cand.vaultId,
            pageCount: cand.pageCount,
            selected: true,
            pinned: false,
            addedAt: Date.now(),
          });
        }
      }
      return next;
    });
  };

  const handleEnrichSource = (sourceId: string) => {
    const src = sources.find((s) => s.id === sourceId);
    if (!src) return;
    const titleLower = src.title.toLowerCase();

    // Try matching against rich course uploads, vault items, or initial lecture notes
    const richPool = [
      ...courseUploads.map((u) => ({ title: u.title, content: u.content })),
      ...INITIAL_COURSE_UPLOADS.map((u) => ({ title: u.title, content: u.content })),
      ...INITIAL_NOTEBOOK_SOURCES.map((n) => ({ title: n.title, content: n.content })),
      ...resourceVault.map((r) => ({ title: r.title, content: r.aiSummary || r.previewText })),
    ];

    const keywords = titleLower
      .replace(/[^a-z0-9 ]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length >= 4);

    const bestMatch = richPool.find((item) => {
      const itemLower = item.title.toLowerCase();
      if (item.content.length < 300) return false;
      return keywords.some((kw) => itemLower.includes(kw));
    });

    if (bestMatch) {
      setSources((prev) =>
        prev.map((s) =>
          s.id === sourceId
            ? {
                ...s,
                selected: true,
                content: bestMatch.content,
              }
            : s
        )
      );
      return;
    }

    // Fallback: ask the AI to generate a comprehensive slide-by-slide briefing for this source title
    handleSendMessage(
      `My notebook source **"${src.title}"** needs a complete, high-yield UCT MBChB lecture note and learning-objective breakdown. Deliver a comprehensive slide-by-slide study guide covering pathophysiology, diagnostic criteria/NHLS cutoffs, South African STG management, and exam traps.`,
      undefined,
      "synthesis"
    );
  };

  const handleSaveCardsToRecall = (
    title: string,
    specialty: string,
    cards: Array<{
      front: string;
      back: string;
      clinicalPearl: string;
      highYieldTag: string;
      occlusionImageDataUrl?: string;
      occlusionRects?: import("./types").OcclusionRect[];
      occlusionTargetId?: string;
    }>,
    skipNavigate = false
  ) => {
    const now = Date.now();
    const newDeck: FlashcardDeck = {
      id: `deck-${now}`,
      title,
      specialty,
      createdAt: now,
      cards: cards.map((c, idx) => ({
        id: `card-${now}-${idx}`,
        ...c,
        intervalDays: 1,
        easeFactor: 2.5,
        reviews: 0,
        nextReviewAt: now,
      })),
    };
    setDecks((prev) => [newDeck, ...prev]);
    pushToast(`Saved ${cards.length} flashcards to "${title}"`);
    if (!skipNavigate) setActiveView("recall");
  };

  const handleLogWeakSpot = useCallback(
    (topic: string, source: WeakSpotTopic["source"], detail: string) => {
      const cleanTopic = topic.trim().slice(0, 80);
      if (!cleanTopic) return;
      const now = Date.now();
      setWeakSpots((prev) => {
        const idx = prev.findIndex(
          (w) => w.topic.toLowerCase() === cleanTopic.toLowerCase()
        );
        if (idx >= 0) {
          const updated = [...prev];
          updated[idx] = {
            ...updated[idx],
            source,
            detail: detail.slice(0, 220),
            missCount: updated[idx].missCount + 1,
            lastSeenAt: now,
            resolved: false,
          };
          return updated;
        }
        return [
          {
            id: `ws-${now}`,
            topic: cleanTopic,
            source,
            detail: detail.slice(0, 220),
            missCount: 1,
            lastSeenAt: now,
            resolved: false,
          },
          ...prev,
        ].slice(0, 40);
      });
    },
    []
  );

  const handleResolveWeakSpot = useCallback((id: string) => {
    setWeakSpots((prev) =>
      prev.map((w) => (w.id === id ? { ...w, resolved: true } : w))
    );
  }, []);

  const handleRateCard = (
    deckId: string,
    cardId: string,
    quality: "again" | "hard" | "good" | "easy"
  ) => {
    const matchedDeck = decks.find((d) => d.id === deckId);
    const matchedCard = matchedDeck?.cards.find((c) => c.id === cardId);
    if (matchedCard) {
      const cardTopic = matchedCard.highYieldTag || matchedDeck?.title || "Recall Card";
      if (quality === "again" || quality === "hard") {
        handleLogWeakSpot(cardTopic, "recall", matchedCard.front);
      } else if (quality === "easy") {
        setWeakSpots((prev) =>
          prev.map((w) =>
            w.topic.toLowerCase() === cardTopic.toLowerCase()
              ? { ...w, resolved: true }
              : w
          )
        );
      }
    }

    setDecks((prev) =>
      prev.map((deck) => {
        if (deck.id !== deckId) return deck;
        return {
          ...deck,
          cards: deck.cards.map((card) => {
            if (card.id !== cardId) return card;
            let nextInterval = card.intervalDays;
            let nextEase = card.easeFactor;
            if (quality === "again") {
              nextInterval = 1;
              nextEase = Math.max(1.3, card.easeFactor - 0.2);
            } else if (quality === "hard") {
              nextInterval = Math.max(1, Math.round(card.intervalDays * 1.2));
              nextEase = Math.max(1.3, card.easeFactor - 0.1);
            } else if (quality === "good") {
              nextInterval = Math.max(
                3,
                Math.round(card.intervalDays * card.easeFactor)
              );
            } else {
              nextInterval = Math.max(
                6,
                Math.round(card.intervalDays * card.easeFactor * 1.4)
              );
              nextEase = card.easeFactor + 0.1;
            }
            return {
              ...card,
              intervalDays: nextInterval,
              easeFactor: nextEase,
              reviews: card.reviews + 1,
              nextReviewAt: Date.now() + nextInterval * 86400000,
            };
          }),
        };
      })
    );
  };

  const handleUpdateCard = (deckId: string, updatedCard: Flashcard) => {
    setDecks((prev) =>
      prev.map((deck) =>
        deck.id === deckId
          ? {
              ...deck,
              cards: deck.cards.map((c) => (c.id === updatedCard.id ? updatedCard : c)),
            }
          : deck
      )
    );
  };

  const handleDeleteCard = (deckId: string, cardId: string) => {
    setDecks((prev) =>
      prev.map((deck) =>
        deck.id === deckId
          ? {
              ...deck,
              cards: deck.cards.filter((c) => c.id !== cardId),
            }
          : deck
      )
    );
  };

  const handleAskTutorAboutCard = (card: Flashcard, deckTitle: string) => {
    setActiveView("notebook");
    handleSendMessage(
      `From my "${deckTitle}" deck, walk me through the underlying pathophysiology and exam reasoning for:\n\n"${card.front}"\n\n(Answer: ${card.back})`,
      undefined,
      "synthesis"
    );
  };

  const handleAskStudyBuddyFromAtlas = (
    structureName: string,
    systemName: string,
    relations: string
  ) => {
    setActiveView("notebook");
    handleSendMessage(
      `I'm inspecting the **${structureName}** (${systemName}) in the 3D Atlas. Key anatomical relations: ${relations}. Give me a clear, memorable explanation of its blood supply, innervation/function, and high-yield clinical correlations.`,
      undefined,
      "synthesis"
    );
  };

  const handleToggleCaseObjective = (caseId: string, objectiveId: string) => {
    setCases((prev) =>
      prev.map((c) =>
        c.id === caseId
          ? {
              ...c,
              learningObjectives: c.learningObjectives.map((obj) =>
                obj.id === objectiveId
                  ? { ...obj, mastered: !obj.mastered }
                  : obj
              ),
            }
          : c
      )
    );
  };

  const handleAddObjectiveToCase = (caseId: string, text: string) => {
    setCases((prev) =>
      prev.map((c) =>
        c.id === caseId
          ? {
              ...c,
              learningObjectives: [
                ...c.learningObjectives,
                { id: `obj-${Date.now()}`, text, mastered: false },
              ],
            }
          : c
      )
    );
  };

  const handleTogglePinCase = (caseId: string) => {
    setCases((prev) =>
      prev.map((c) => (c.id === caseId ? { ...c, pinned: !c.pinned } : c))
    );
  };

  const handleMoveCase = (caseId: string, dir: "up" | "down") => {
    setCases((prev) => {
      const idx = prev.findIndex((c) => c.id === caseId);
      if (idx === -1) return prev;
      const swapIdx = dir === "up" ? idx - 1 : idx + 1;
      if (swapIdx < 0 || swapIdx >= prev.length) return prev;
      const copy = [...prev];
      [copy[idx], copy[swapIdx]] = [copy[swapIdx], copy[idx]];
      return copy;
    });
  };

  const handleOpenCaseInNotebook = (c: ClinicalCase) => {
    const linkedUploads = courseUploads.filter((u) => u.caseId === c.id);
    if (linkedUploads.length > 0) {
      handleImportCourseUploadsToSources(linkedUploads);
    }
    setSystemFocus(c.systemTag);
    setActiveView("notebook");
    const objList = c.learningObjectives
      .map((o, idx) => `${idx + 1}. ${o.text} ${o.mastered ? "(Mastered)" : "(To Master)"}`)
      .join("\n");
    handleSendMessage(
      `Walk me through this UCT case using high-yield clinical precision:\n\n**${c.title}** (${c.blockWeek})\nVignette: ${c.patientVignette}\n\nLearning Objectives:\n${objList}\n\nConnect the key mechanisms, South African STG management, and highest-yield exam traps.`,
      undefined,
      "synthesis"
    );
  };

  const handleOpenInAtlas = (payload: {
    id: string;
    title: string;
    text: string;
    systemTag?: BodySystemId;
  }) => {
    setTailoredAtlasContext({ ...payload, timestamp: Date.now() });
    if (payload.systemTag) setAtlasSystem(payload.systemTag);
    setActiveView("anatomy");
  };

  const handleGenerateCardsFromCase = async (c: ClinicalCase): Promise<boolean> => {
    const notes = `${c.title}\n${c.patientVignette}\nObjectives:\n${c.learningObjectives
      .map((o) => o.text)
      .join("\n")}\nSlides:\n${c.slideSummaries.join("\n")}\nPearls:\n${c.ambossPearls.join("\n")}`;

    if (navigator.onLine) {
      try {
        const resp = await fetch("/api/ai/flashcards", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            topicOrNotes: notes.slice(0, 4200),
            track,
            count: 5,
          }),
        });
        const data = await resp.json();
        if (resp.ok && Array.isArray(data.cards) && data.cards.length > 0) {
          handleSaveCardsToRecall(
            data.deckTitle || c.title,
            data.specialty || c.systemTag,
            data.cards
          );
          return true;
        }
      } catch {
        // Fall back to deterministic offline flashcard extraction below
      }
    }

    const offlineDeck = buildOfflineDeckFromNotes({
      rawText: notes,
      deckTitle: c.title,
      specialty: c.systemTag,
      maxCards: 8,
    });
    if (offlineDeck.cards.length > 0) {
      setDecks((prev) => [offlineDeck, ...prev]);
      setActiveView("recall");
      return true;
    }
    return false;
  };

  const handleExportWorkspace = () => {
    const payload = {
      version: 3,
      exportedAt: new Date().toISOString(),
      profile,
      track,
      cases,
      courseUploads,
      sources,
      tasks,
      exams,
      decks,
      weakSpots,
      wardProcedures,
      wardEncounters,
      wardShifts,
      wardSavedArticles,
      resourceVault,
      tailoredExams,
      quizzes,
      studyStats,
      askLaterQueue,
      teachBackHistory,
      savedMnemonics,
      turboPacks,
      smartStudySets,
      customUWorldBanks,
      osceAttempts,
      wardBedsideBoard,
      studioLibrary,
      customGuidelines,
      sessions: sessions.slice(0, 15),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `meridian-med-backup-${new Date().toISOString().split("T")[0]}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 5000);
  };

  const handleImportWorkspace = (jsonText: string) => {
    const parsed = JSON.parse(jsonText);
    if (parsed.profile) {
      const cleanedViews = Array.isArray(parsed.profile.visibleViews)
        ? parsed.profile.visibleViews.filter((v: string) => !REMOVED_VIEWS.has(v))
        : DEFAULT_USER_PROFILE.visibleViews;
      const cleanedDefault =
        parsed.profile.defaultView && !REMOVED_VIEWS.has(parsed.profile.defaultView)
          ? parsed.profile.defaultView
          : DEFAULT_USER_PROFILE.defaultView;
      setProfile({
        ...DEFAULT_USER_PROFILE,
        ...parsed.profile,
        visibleViews: cleanedViews.length >= 2 ? cleanedViews : DEFAULT_USER_PROFILE.visibleViews,
        defaultView: cleanedDefault,
      });
    }
    if (parsed.track) setTrack(normalizeTrack(parsed.track));
    if (Array.isArray(parsed.cases)) setCases(parsed.cases);
    if (Array.isArray(parsed.courseUploads)) setCourseUploads(parsed.courseUploads);
    if (Array.isArray(parsed.sources)) setSources(parsed.sources);
    if (Array.isArray(parsed.tasks)) setTasks(parsed.tasks);
    if (Array.isArray(parsed.exams)) setExams(parsed.exams);
    if (Array.isArray(parsed.decks)) setDecks(parsed.decks);
    if (Array.isArray(parsed.weakSpots)) setWeakSpots(parsed.weakSpots);
    if (Array.isArray(parsed.wardProcedures)) setWardProcedures(parsed.wardProcedures);
    if (Array.isArray(parsed.wardEncounters)) setWardEncounters(parsed.wardEncounters);
    if (Array.isArray(parsed.wardShifts)) setWardShifts(parsed.wardShifts);
    if (Array.isArray(parsed.wardSavedArticles)) setWardSavedArticles(parsed.wardSavedArticles);
    if (Array.isArray(parsed.resourceVault)) setResourceVault(parsed.resourceVault);
    if (Array.isArray(parsed.tailoredExams)) setTailoredExams(parsed.tailoredExams);
    if (Array.isArray(parsed.quizzes)) setQuizzes(parsed.quizzes);
    if (parsed.studyStats && typeof parsed.studyStats === "object") setStudyStats(parsed.studyStats);
    if (Array.isArray(parsed.askLaterQueue)) setAskLaterQueue(parsed.askLaterQueue);
    if (Array.isArray(parsed.teachBackHistory)) setTeachBackHistory(parsed.teachBackHistory);
    if (Array.isArray(parsed.savedMnemonics)) setSavedMnemonics(parsed.savedMnemonics);
    if (Array.isArray(parsed.turboPacks)) setTurboPacks(parsed.turboPacks);
    if (Array.isArray(parsed.smartStudySets)) setSmartStudySets(parsed.smartStudySets);
    if (Array.isArray(parsed.customUWorldBanks)) setCustomUWorldBanks(parsed.customUWorldBanks);
    if (Array.isArray(parsed.osceAttempts)) setOsceAttempts(parsed.osceAttempts);
    if (Array.isArray(parsed.wardBedsideBoard)) setWardBedsideBoard(parsed.wardBedsideBoard);
    if (Array.isArray(parsed.studioLibrary)) setStudioLibrary(parsed.studioLibrary);
    if (Array.isArray(parsed.customGuidelines)) setCustomGuidelines(parsed.customGuidelines);
    if (Array.isArray(parsed.sessions) && parsed.sessions.length > 0) {
      setSessions(parsed.sessions);
      setActiveSessionId(parsed.sessions[0].id);
    }
  };


  const navItems = useMemo(() => {
    const map: Partial<
      Record<
        WorkspaceView,
        {
          id: WorkspaceView;
          label: string;
          shortLabel: string;
          icon: React.ComponentType<{ className?: string }>;
          badge?: number;
        }
      >
    > = {
      notebook: {
        id: "notebook",
        label: "Study Chat",
        shortLabel: "Study Chat",
        icon: BookOpen,
      },
      cases: {
        id: "cases",
        label: "Cases & LOs",
        shortLabel: "Cases",
        icon: FolderKanban,
        badge: openCaseObjectiveCount > 0 ? openCaseObjectiveCount : undefined,
      },
      courses: {
        id: "courses",
        label: "Courses & Cases",
        shortLabel: "Courses",
        icon: GraduationCap,
      },
      resources_vault: {
        id: "resources_vault",
        label: "Past Papers & Vault",
        shortLabel: "Past Papers",
        icon: FolderArchive,
        badge: resourceVault.length > 0 ? resourceVault.length : undefined,
      },
      anatomy: {
        id: "anatomy",
        label: "3D Anatomy",
        shortLabel: "3D Atlas",
        icon: Box,
      },
      planner: {
        id: "planner",
        label: "Study Planner",
        shortLabel: "Planner",
        icon: CalendarCheck,
        badge: pendingTaskCount > 0 ? pendingTaskCount : undefined,
      },
      scribe_lab: {
        id: "scribe_lab",
        label: "Scribing Lab",
        shortLabel: "Scribe Lab",
        icon: PenTool,
        badge: scribeNotes.length || undefined,
      },
      timetable: {
        id: "timetable",
        label: "Timetable & Schedule",
        shortLabel: "Timetable",
        icon: Calendar,
        badge: timetableSlots.length || undefined,
      },
      recall: {
        id: "recall",
        label: "Flashcards",
        shortLabel: "Flashcards",
        icon: Layers,
        badge: dueCardCount > 0 ? dueCardCount : undefined,
      },
      osce_sim: {
        id: "osce_sim",
        label: "OSCE Simulator",
        shortLabel: "OSCE Sim",
        icon: Stethoscope,
      },
      diagnostics_lab: {
        id: "diagnostics_lab",
        label: "Diagnostics & Imaging Lab",
        shortLabel: "Diagnostics",
        icon: Activity,
      },
      ward_log: {
        id: "ward_log",
        label: "WardLog & Competencies",
        shortLabel: "WardLog",
        icon: Hospital,
      },
      study_lab: {
        id: "study_lab",
        label: "Exams & Quizzes",
        shortLabel: "Exams",
        icon: GraduationCap,
        badge: weakSpots.filter((w) => !w.resolved).length || undefined,
      },
      offline_backup: {
        id: "offline_backup",
        label: "Offline & Backup",
        shortLabel: "Offline Hub",
        icon: isOnline ? HardDriveDownload : WifiOff,
        badge: askLaterQueue.length || undefined,
      },
    };
    return profile.visibleViews
      .map((id) => map[id])
      .filter((item): item is NonNullable<typeof item> => Boolean(item));
  }, [
    profile.visibleViews,
    openCaseObjectiveCount,
    pendingTaskCount,
    dueCardCount,
    resourceVault.length,
    scribeNotes.length,
    timetableSlots.length,
    weakSpots,
    isOnline,
    askLaterQueue.length,
  ]);

  const coreNavItems = useMemo(
    () => navItems.filter((item) => CORE_VIEW_IDS.has(item.id)),
    [navItems]
  );

  const extraNavItems = useMemo(
    () => navItems.filter((item) => !CORE_VIEW_IDS.has(item.id)),
    [navItems]
  );

  const togglePinTool = useCallback((id: WorkspaceView) => {
    setPinnedToolIds((prev) => {
      const next = prev.includes(id)
        ? prev.filter((item) => item !== id)
        : [id, ...prev].slice(0, 6);
      saveToStorage("mm_pinned_tools_v1", next);
      return next;
    });
  }, []);

  const categorizedExtraNav = useMemo(() => {
    const studyLibraryIds = new Set<WorkspaceView>([
      "study_lab",
      "timetable",
      "cases",
      "resources_vault",
    ]);

    const q = sidebarToolQuery.trim().toLowerCase();
    const filtered = q
      ? extraNavItems.filter(
          (item) =>
            item.label.toLowerCase().includes(q) ||
            item.shortLabel.toLowerCase().includes(q)
        )
      : extraNavItems;

    return [
      {
        title: "Study, Cases & Exams",
        items: filtered.filter((item) => studyLibraryIds.has(item.id)),
      },
      {
        title: "Clinical & Offline",
        items: filtered.filter((item) => !studyLibraryIds.has(item.id)),
      },
    ].filter((group) => group.items.length > 0);
  }, [extraNavItems, sidebarToolQuery]);

  const pinnedExtraNavItems = useMemo(
    () =>
      pinnedToolIds
        .map((id) => extraNavItems.find((item) => item.id === id))
        .filter((item): item is NonNullable<typeof item> => Boolean(item)),
    [pinnedToolIds, extraNavItems]
  );

  const topBarNavItems = useMemo(() => {
    const activeExtra = extraNavItems.find((item) => item.id === activeView);
    return activeExtra ? [...coreNavItems, activeExtra] : coreNavItems;
  }, [coreNavItems, extraNavItems, activeView]);

  const displayedSessions = useMemo(
    () => (showAllSessions ? sessions : sessions.slice(0, 4)),
    [sessions, showAllSessions]
  );

  const studentDisplay = `${profile.salutation ? `${profile.salutation} ` : ""}${profile.preferredName || "Doctor"}`;

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[var(--bg-sidebar)] text-[var(--text-primary)] p-2.5 select-none overflow-y-auto transition-colors">
      {/* Top Fixed Actions */}
      <div className="shrink-0 space-y-2 pb-2.5 border-b border-[var(--border-dim)]">
        <div className="flex items-center gap-1.5">
          <button
            onClick={handleNewSession}
            className="flex-1 flex items-center gap-2 px-3 py-2 rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] border border-[var(--border-dim)] hover:border-[var(--border-bright)] text-[12.5px] font-medium transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4 text-[var(--color-accent)] shrink-0" />
            <span className="truncate">New Chat</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setShowQuickUpload(true);
              setMobileMenuOpen(false);
            }}
            className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-[var(--color-accent)] text-white hover:brightness-110 text-[12.5px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Upload</span>
          </button>
        </div>

      </div>

      {/* Main Navigation Links */}
      <nav className="shrink-0 mt-2.5 space-y-2.5 pb-2.5 border-b border-[var(--border-dim)]">
        <div className="space-y-0.5">
          <p className="px-2.5 mb-1 text-[10.5px] font-medium text-[var(--text-muted)]">
            Core Study
          </p>
          {coreNavItems.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setActiveView(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-[12.5px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? "bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-bright)]"
                    : "text-[var(--text-muted)] border border-transparent hover:bg-[var(--bg-elevated)]/60 hover:text-[var(--text-primary)]"
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      active ? "text-[var(--color-accent)]" : ""
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badge !== undefined && item.badge > 0 && (
                  <span className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {pinnedExtraNavItems.length > 0 && (
          <div className="space-y-0.5 pt-1">
            <p className="px-2.5 mb-1 text-[10.5px] font-medium text-[var(--text-muted)]">
              Pinned Tools
            </p>
            {pinnedExtraNavItems.map((item) => {
              const Icon = item.icon;
              const active = activeView === item.id;
              return (
                <div key={`pin-${item.id}`} className="group flex items-center gap-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveView(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`flex-1 flex items-center justify-between px-2.5 py-1.5 rounded-lg text-[12.5px] font-medium transition-colors whitespace-nowrap min-w-0 cursor-pointer ${
                      active
                        ? "bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-bright)]"
                        : "text-[var(--text-muted)] border border-transparent hover:bg-[var(--bg-elevated)]/60 hover:text-[var(--text-primary)]"
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          active ? "text-[var(--color-accent)]" : ""
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => togglePinTool(item.id)}
                    title="Unpin tool"
                    className="p-1 rounded-md text-[var(--color-accent)] hover:bg-[var(--bg-elevated)] opacity-70 hover:opacity-100 cursor-pointer shrink-0"
                  >
                    <Star className="w-3 h-3" fill="currentColor" />
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {extraNavItems.length > 0 && (
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => setToolsDrawerOpen((o) => !o)}
              className="w-full flex items-center justify-between px-2.5 py-1 text-[10.5px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
            >
              <span>More Study &amp; Ward Tools ({extraNavItems.length})</span>
              {toolsDrawerOpen ? (
                <ChevronDown className="w-3.5 h-3.5" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5" />
              )}
            </button>

            {toolsDrawerOpen && (
              <div className="space-y-2 pt-0.5">
                <div className="px-1">
                  <div className="relative">
                    <Search className="w-3 h-3 text-[var(--text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={sidebarToolQuery}
                      onChange={(e) => setSidebarToolQuery(e.target.value)}
                      placeholder="Filter labs & tools..."
                      className="w-full pl-7 pr-6 py-1 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-surface)] text-[11.5px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none focus:border-[var(--color-accent)]"
                    />
                    {sidebarToolQuery && (
                      <button
                        type="button"
                        onClick={() => setSidebarToolQuery("")}
                        aria-label="Clear tool filter"
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>

                {categorizedExtraNav.length === 0 ? (
                  <p className="px-2.5 py-2 text-[11px] text-[var(--text-muted)]">
                    No matching tools
                  </p>
                ) : (
                  categorizedExtraNav.map((group) => (
                    <div key={group.title} className="space-y-0.5">
                      <p className="px-2.5 pt-1 text-[10px] font-medium text-[var(--text-muted)]/85">
                        {group.title}
                      </p>
                      {group.items.map((item) => {
                        const Icon = item.icon;
                        const active = activeView === item.id;
                        const isPinned = pinnedToolIds.includes(item.id);
                        return (
                          <div key={item.id} className="group flex items-center gap-0.5">
                            <button
                              onClick={() => {
                                setActiveView(item.id);
                                setMobileMenuOpen(false);
                              }}
                              className={`flex-1 flex items-center justify-between px-2.5 py-1.5 rounded-lg text-[12.5px] font-medium transition-colors whitespace-nowrap min-w-0 cursor-pointer ${
                                active
                                  ? "bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-bright)]"
                                  : "text-[var(--text-muted)] border border-transparent hover:bg-[var(--bg-elevated)]/60 hover:text-[var(--text-primary)]"
                              }`}
                            >
                              <span className="flex items-center gap-2.5 min-w-0">
                                <Icon
                                  className={`w-4 h-4 shrink-0 ${
                                    active ? "text-[var(--color-accent)]" : ""
                                  }`}
                                />
                                <span className="truncate">{item.label}</span>
                              </span>
                              {item.badge !== undefined && item.badge > 0 && (
                                <span className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
                                  {item.badge}
                                </span>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => togglePinTool(item.id)}
                              title={isPinned ? "Unpin tool" : "Pin to quick tools"}
                              className={`p-1 rounded-md transition-opacity cursor-pointer shrink-0 ${
                                isPinned
                                  ? "text-[var(--color-accent)] opacity-100"
                                  : "text-[var(--text-muted)] opacity-0 group-hover:opacity-100 hover:text-[var(--color-accent)]"
                              }`}
                            >
                              <Star className="w-3 h-3" fill={isPinned ? "currentColor" : "none"} />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        )}
      </nav>

      {/* Scrollable Notebook History Section */}
      <div className="mt-3 flex-1 min-h-[140px] flex flex-col">
        <div className="flex items-center justify-between px-2.5 mb-1.5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Notebook History
          </p>
          {sessions.length > 4 && (
            <button
              type="button"
              onClick={() => setShowAllSessions((s) => !s)}
              className="text-[10px] font-medium text-[var(--color-accent)] hover:underline cursor-pointer"
            >
              {showAllSessions ? "Show less" : `Show all (${sessions.length})`}
            </button>
          )}
        </div>
        <div className="space-y-0.5 pr-1">
          {displayedSessions.map((sess) => {
            const isSelected =
              activeView === "notebook" && activeSession?.id === sess.id;
            return (
              <div
                key={sess.id}
                onClick={() => {
                  setActiveSessionId(sess.id);
                  setActiveView("notebook");
                  setMobileMenuOpen(false);
                }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setActiveSessionId(sess.id);
                    setActiveView("notebook");
                    setMobileMenuOpen(false);
                  }
                }}
                className={`group flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs cursor-pointer transition-colors ${
                  isSelected
                    ? "bg-[var(--bg-surface)] font-medium text-[var(--text-primary)] border border-[var(--border-dim)]"
                    : "text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                }`}
              >
                <span className="truncate">{sess.title}</span>
                <button
                  onClick={(e) => handleDeleteSession(sess.id, e)}
                  aria-label="Delete session"
                  className="opacity-0 group-hover:opacity-100 p-0.5 text-[var(--text-muted)] hover:text-rose-500 shrink-0"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom Footer Actions */}
      <div className="shrink-0 pt-3 mt-3 border-t border-[var(--border-dim)] space-y-1">
        <button
          type="button"
          onClick={() => {
            setBriefingOpen(true);
            setMobileMenuOpen(false);
          }}
          className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
        >
          <span className="flex items-center gap-2.5">
            <Sparkles className="w-4 h-4 text-[var(--color-accent)]" />
            Readiness Briefing
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setToolkitOpen(true);
            setMobileMenuOpen(false);
          }}
          className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
        >
          <span className="flex items-center gap-2.5">
            <Stethoscope className="w-4 h-4 text-[var(--color-accent)]" />
            Clinical Toolkit &amp; OSCE
          </span>
        </button>

        <div className="pt-1 flex justify-start px-1">
          <PWAInstallButton />
        </div>
      </div>
    </div>
  );

  const renderCaseOrganizerPanel = () => (
    <CaseOrganizer
      cases={cases}
      sources={sources}
      track={track}
      profile={profile}
      uploads={courseUploads}
      customUWorldBanks={customUWorldBanks}
      focusedCaseJump={focusedCaseJump}
      onAddCases={(newCases) =>
        setCases((prev) => [...newCases, ...prev])
      }
      onToggleObjective={handleToggleCaseObjective}
      onAddObjectiveToCase={handleAddObjectiveToCase}
      onUpdateCase={(updatedCase) =>
        setCases((prev) =>
          prev.map((c) => (c.id === updatedCase.id ? updatedCase : c))
        )
      }
      onTogglePinCase={handleTogglePinCase}
      onMoveCase={handleMoveCase}
      onDeleteCase={(caseId) =>
        setCases((prev) => prev.filter((c) => c.id !== caseId))
      }
      onAddUpload={handleAddCourseUploadUnified}
      onUpdateUpload={handleUpdateCourseUploadUnified}
      onDeleteUpload={handleDeleteCourseUploadUnified}
      onSaveCustomUWorldBanks={setCustomUWorldBanks}
      onOpenMcqBank={handleOpenMcqBankFromCourse}
      onOpenCaseInNotebook={handleOpenCaseInNotebook}
      onAddTasksToPlanner={(newTasks) => {
        const now = Date.now();
        setTasks((prev) => [
          ...newTasks.map((t, i) => ({ ...t, id: `task-${now}-${i}` })),
          ...prev,
        ]);
      }}
      onGenerateCardsFromCase={handleGenerateCardsFromCase}
      onOpenInAtlas={handleOpenInAtlas}
    />
  );

  const renderResourcesVaultPanel = (embedded = false) => (
    <ResourcesVaultView
      profile={profile}
      track={track}
      items={resourceVault}
      tailoredExams={tailoredExams}
      exams={exams}
      customUWorldBanks={customUWorldBanks}
      onSaveCustomUWorldBanks={setCustomUWorldBanks}
      onOpenMcqBank={handleOpenMcqBankFromCourse}
      onSaveItems={handleSaveResourceVaultUnified}
      onSaveTailoredExams={setTailoredExams}
      onAddSourceToNotebook={handleAddSource}
      onSaveCardsToRecall={handleSaveCardsToRecall}
      onAddTasksToPlanner={(newTasks) => {
        const now = Date.now();
        setTasks((prev) => [
          ...newTasks.map((t, i) => ({ ...t, id: `task-${now}-${i}` })),
          ...prev,
        ]);
      }}
      onLogWeakSpot={handleLogWeakSpot}
      onSyncFromCourses={handleSyncCoursesToVault}
      onOpenNotebookWithItems={handleOpenVaultItemsInNotebook}
      onDeleteItemSynced={handleDeleteVaultItemUnified}
      embedded={embedded}
    />
  );

  return (
    <FocusTimerProvider onFocusComplete={handlePomodoroComplete}>
    <div className="h-[100dvh] w-full overflow-hidden flex bg-[var(--bg-canvas)] text-[var(--text-primary)] transition-colors print:h-auto print:w-auto print:overflow-visible print:block print:bg-white print:text-black">
      {sidebarOpen && (
        <aside className="hidden md:block w-[260px] shrink-0 h-full border-r border-[var(--border-dim)] print:hidden">
          {sidebarContent}
        </aside>
      )}

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex print:hidden">
          <div className="w-[270px] h-full shadow-xl relative z-10">
            <button
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close navigation"
              className="absolute top-3 right-3 p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              <X className="w-4 h-4" />
            </button>
            {sidebarContent}
          </div>
          <div
            onClick={() => setMobileMenuOpen(false)}
            className="flex-1 bg-black/40"
          />
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0 max-w-full overflow-x-hidden h-full print:h-auto print:overflow-visible print:block">
        {/* Clean Studio-Inspired Meridian Med Top Bar (3 calm zones) */}
        <header className="h-13 shrink-0 px-2 sm:px-4 flex items-center justify-between gap-1.5 sm:gap-4 border-b border-[var(--border-dim)] bg-[var(--bg-canvas)] transition-colors print:hidden min-w-0">
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 shrink">
            <button
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="md:hidden p-1.5 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] shrink-0 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <button
              onClick={() => setSidebarOpen((o) => !o)}
              aria-label={sidebarOpen ? "Collapse sidebar" : "Expand sidebar"}
              className="hidden md:flex p-1.5 -ml-0.5 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] shrink-0 cursor-pointer transition-colors"
            >
              {sidebarOpen ? (
                <PanelLeftClose className="w-4 h-4" />
              ) : (
                <PanelLeftOpen className="w-4 h-4" />
              )}
            </button>

            <span className="inline-flex items-center gap-1.5 sm:gap-2 font-display text-[14px] sm:text-[16px] font-semibold tracking-tight whitespace-nowrap shrink-0">
              <img
                src="/icon.svg"
                alt="Meridian Med"
                className="w-5 h-5 rounded-md shrink-0"
              />
              <span>Meridian Med</span>
            </span>

            {sidebarOpen && (
              <div className="hidden md:flex items-center gap-2 text-xs text-[var(--text-muted)] min-w-0">
                <span aria-hidden="true">/</span>
                <span className="font-medium text-[var(--text-primary)] truncate">
                  {VIEW_FRIENDLY_LABELS[activeView] || activeView}
                </span>
              </div>
            )}
          </div>

          {!sidebarOpen ? (
            <nav className="hidden lg:flex items-center gap-5 text-[13px] font-medium text-[var(--text-muted)] min-w-0 overflow-x-auto no-scrollbar">
              {topBarNavItems.map((item) => (
                <button
                  key={item.id}
                  onClick={() => setActiveView(item.id)}
                  className={`py-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeView === item.id
                      ? "border-[var(--color-accent)] text-[var(--text-primary)] font-semibold"
                      : "border-transparent hover:text-[var(--text-primary)]"
                  }`}
                >
                  {item.shortLabel}
                </button>
              ))}
            </nav>
          ) : (
            <div className="hidden lg:flex flex-1 max-w-md mx-4">
              <button
                type="button"
                onClick={() => setCommandPaletteOpen(true)}
                className="w-full flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-surface)] hover:border-[var(--border-bright)] text-xs text-[var(--text-muted)] transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2 truncate">
                  <Search className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">Search notes, cases, anatomy, labs...</span>
                </span>
                <kbd className="px-1.5 py-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-dim)] text-[10px] font-mono shrink-0">
                  ⌘K
                </kbd>
              </button>
            </div>
          )}

          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0 relative">
            <button
              type="button"
              onClick={() => setShowQuickUpload(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[var(--color-accent)] hover:brightness-110 text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Upload</span>
            </button>

            <TopBarFocusBadge
              onOpenFocusStats={() => {
                setStudyLabInitialTab("focus_stats");
                setActiveView("study_lab");
              }}
            />

            {!sidebarOpen && (
              <button
                type="button"
                onClick={() => setCommandPaletteOpen(true)}
                title="Search anything (Ctrl/Cmd + K)"
                className="inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Search className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                <kbd className="hidden sm:inline-block px-1 py-0.2 rounded bg-[var(--bg-elevated)] border border-[var(--border-dim)] text-[10px] font-mono">
                  ⌘K
                </kbd>
              </button>
            )}
            {sidebarOpen && (
              <button
                type="button"
                onClick={() => setCommandPaletteOpen(true)}
                title="Search anything (Ctrl/Cmd + K)"
                className="lg:hidden inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] text-xs font-medium text-[var(--text-muted)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Search className="w-3.5 h-3.5" />
              </button>
            )}

            <SyncButton
              user={sync.user}
              status={sync.status}
              error={sync.error}
              lastSyncedAt={sync.lastSyncedAt}
              onSignIn={sync.signIn}
              onSignOut={sync.signOut}
              onRetrySync={sync.syncNow}
              onPullFromCloud={sync.pullLatestFromCloud}
              onPushToCloud={sync.forcePushAll}
              pendingQueueCount={askLaterQueue.filter((i) => i.status === "pending").length}
              onOpenOfflineQueue={() => setActiveView("offline_backup")}
            />

            <button
              onClick={toggleDarkLight}
              aria-label={darkMode ? "Switch to light mode" : "Switch to dark mode"}
              className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors shrink-0 cursor-pointer"
            >
              {darkMode ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setShowTourModal(true)}
              aria-label="How to use Meridian Med"
              title="How to use Meridian Med"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <HelpCircle className="w-3.5 h-3.5 text-[var(--color-accent)]" />
              <span className="hidden sm:inline">Guide</span>
            </button>

            <button
              type="button"
              onClick={() => setHeaderMoreOpen((v) => !v)}
              aria-label="More options & settings"
              title="Settings, Themes & Tools"
              className={`p-1.5 rounded-lg border transition-colors shrink-0 cursor-pointer ${
                headerMoreOpen
                  ? "border-[var(--color-accent)] bg-[var(--color-accent-soft)] text-[var(--color-accent)]"
                  : "border-[var(--border-dim)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
              }`}
            >
              <MoreHorizontal className="w-4 h-4" />
            </button>

            {headerMoreOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setHeaderMoreOpen(false)}
                />
                <div className="absolute right-0 top-full mt-2 w-56 rounded-2xl border border-[var(--border-bright)] bg-[var(--bg-surface)] shadow-xl p-1.5 z-50 space-y-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setHeaderMoreOpen(false);
                      setShowProfileModal(true);
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-[var(--bg-elevated)] text-[var(--text-primary)] cursor-pointer text-left"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                    <span className="truncate">Profile &amp; Settings ({studentDisplay})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setHeaderMoreOpen(false);
                      setShowThemeModal(true);
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-[var(--bg-elevated)] text-[var(--text-primary)] cursor-pointer text-left"
                  >
                    <Palette className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                    <span>Themes &amp; Accent Colors</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setHeaderMoreOpen(false);
                      setFloatingVideoOpen((v) => !v);
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-[var(--bg-elevated)] text-[var(--text-primary)] cursor-pointer text-left"
                  >
                    <Film className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                    <span>{floatingVideoOpen ? "Hide Video PiP" : "Floating Video PiP"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setHeaderMoreOpen(false);
                      setShowTourModal(true);
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-[var(--bg-elevated)] text-[var(--text-primary)] cursor-pointer text-left"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                    <span>App Guide &amp; Tour</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setHeaderMoreOpen(false);
                      setShortcutsOpen(true);
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-[var(--bg-elevated)] text-[var(--text-primary)] cursor-pointer text-left"
                  >
                    <Keyboard className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                    <span>Keyboard Shortcuts</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </header>

        {/* Active View */}
        <main className="flex-1 flex min-h-0 min-w-0 w-full max-w-full overflow-hidden print:overflow-visible print:block print:h-auto">
          <ViewErrorBoundary
            resetKey={activeView}
            viewLabel={VIEW_FRIENDLY_LABELS[activeView] || activeView}
            onGoHome={() => setActiveView("notebook")}
          >
            <div key={activeView} className="flex-1 flex min-h-0 min-w-0 w-full meridian-view-enter print:block print:h-auto">
              <Suspense fallback={<ViewLoadingFallback label={VIEW_FRIENDLY_LABELS[activeView]} />}>
          {activeView === "notebook" && activeSession && (
            <NotebookWorkspace
              profile={profile}
              sources={sources}
              messages={activeSession.messages}
              mode={mode}
              track={track}
              thinkingDepth={thinkingDepth}
              systemFocus={systemFocus}
              isStreaming={isStreaming}
              darkMode={darkMode}
              notebookLayout={profile.notebookLayout || "sources_chat"}
              onNotebookLayoutChange={(layout: NotebookLayoutMode) =>
                setProfile((p) => ({ ...p, notebookLayout: layout }))
              }
              onToggleSource={handleToggleSource}
              onBulkSelectSources={handleBulkSelectSources}
              onAddSource={handleAddSource}
              onDeleteSource={handleDeleteSource}
              onTogglePinSource={handleTogglePinSource}
              onMoveSource={handleMoveSource}
              onUpdateSource={handleUpdateSourceContent}
              onSystemFocusChange={setSystemFocus}
              onModeChange={setMode}
              onTrackChange={setTrack}
              onThinkingDepthChange={setThinkingDepth}
              onSendMessage={handleSendMessage}
              onStopStreaming={handleStopStreaming}
              onRegenerateLastResponse={handleRegenerateLastResponse}
              onSaveCardsToRecall={handleSaveCardsToRecall}
              onJumpToAnatomy={(sys) => {
                setAtlasSystem(sys);
                setActiveView("anatomy");
              }}
              onLogWeakSpot={handleLogWeakSpot}
              onTriggerAiAction={handleTriggerAiAction}
              studioLibrary={studioLibrary}
              onSaveStudioLibrary={setStudioLibrary}
              courseUploads={courseUploads}
              onImportCourseUploads={handleImportCourseUploadsToSources}
              onEnrichSource={handleEnrichSource}
              onRestoreAllLectureNotes={handleRestoreAllLectureNotes}
              aiQuota={aiQuota}
              dueCardCount={dueCardCount}
              pendingTaskCount={pendingTaskCount}
              activeWeakSpotCount={weakSpots.filter((w) => !w.resolved).length}
              onOpenView={(v, studyLabTab) => {
                if (studyLabTab) setStudyLabInitialTab(studyLabTab);
                setActiveView(v);
              }}
              onOpenPathwayCanvas={(mindMap) => {
                setPathwaySeed(mindMap);
                setActiveView("pathway_canvas");
              }}
            />
          )}

          {activeView === "cases" && renderCaseOrganizerPanel()}

          {activeView === "courses" && (
            <CoursesHub
              profile={profile}
              track={track}
              uploads={courseUploads}
              cases={cases}
              customUWorldBanks={customUWorldBanks}
              onSaveCustomUWorldBanks={setCustomUWorldBanks}
              onOpenMcqBank={handleOpenMcqBankFromCourse}
              onAddUpload={handleAddCourseUploadUnified}
              onRenameUpload={handleRenameCourseUploadUnified}
              onUpdateUpload={handleUpdateCourseUploadUnified}
              onDeleteUpload={handleDeleteCourseUploadUnified}
              onAddCases={(newCases) =>
                setCases((prev) => [...newCases, ...prev])
              }
              onOpenCaseInNotebook={handleOpenCaseInNotebook}
              onOpenInAtlas={handleOpenInAtlas}
              onSaveCardsToRecall={handleSaveCardsToRecall}
              onImportCourseUploads={handleImportCourseUploadsToSources}
              onOpenUploadInNotebook={handleOpenUploadInNotebook}
              onOpenView={(v) => setActiveView(v)}
              renderCasesTab={renderCaseOrganizerPanel}
              renderLibraryTab={() => renderResourcesVaultPanel(true)}
            />
          )}

          {activeView === "anatomy" && (
            <AnatomyAtlas3D
              initialSystem={atlasSystem}
              initialStructureJump={atlasStructureJump}
              darkMode={darkMode}
              sources={sources}
              cases={cases}
              courseUploads={courseUploads}
              tailorContext={tailoredAtlasContext}
              profile={profile}
              onToggleDarkMode={toggleDarkLight}
              onAskStudyBuddy={handleAskStudyBuddyFromAtlas}
              onLogWeakSpot={handleLogWeakSpot}
              onSaveCardsToRecall={(title, specialty, cards) =>
                handleSaveCardsToRecall(title, specialty, cards, true)
              }
            />
          )}

          {activeView === "planner" && (
            <StudyPlanner
              tasks={tasks}
              exams={exams}
              sources={sources}
              track={track}
              decks={decks}
              cases={cases}
              weakSpots={weakSpots}
              onAddTask={(t) =>
                setTasks((p) => [...p, { ...t, id: `task-${Date.now()}` }])
              }
              onToggleTask={(id) =>
                setTasks((p) =>
                  p.map((t) =>
                    t.id === id ? { ...t, completed: !t.completed } : t
                  )
                )
              }
              onDeleteTask={(id) =>
                setTasks((p) => p.filter((t) => t.id !== id))
              }
              onReplaceTasks={(newList) => {
                const now = Date.now();
                setTasks(
                  newList.map((t, idx) => ({ ...t, id: `task-${now}-${idx}` }))
                );
              }}
              onMarkSynced={(id) =>
                setTasks((p) =>
                  p.map((t) =>
                    t.id === id ? { ...t, syncedToGoogle: true } : t
                  )
                )
              }
              onAddExam={(e) =>
                setExams((p) => [...p, { ...e, id: `exam-${Date.now()}` }])
              }
              onDeleteExam={(id) =>
                setExams((p) => p.filter((e) => e.id !== id))
              }
              onOpenTimetable={() => setActiveView("timetable")}
            />
          )}

          {activeView === "recall" && (
            <ActiveRecallStudio
              decks={decks}
              track={track}
              weakSpots={weakSpots}
              exams={exams}
              focusedDeckJump={focusedDeckJump}
              onAddDeck={(deck) => setDecks((p) => [deck, ...p])}
              onAddCardToDeck={(deckId, card) =>
                setDecks((p) =>
                  p.map((d) => (d.id === deckId ? { ...d, cards: [card, ...d.cards] } : d))
                )
              }
              onUpdateCard={handleUpdateCard}
              onDeleteCard={handleDeleteCard}
              onDeleteDeck={(id) =>
                setDecks((p) => p.filter((d) => d.id !== id))
              }
              onRateCard={handleRateCard}
              onAskTutorAboutCard={handleAskTutorAboutCard}
              onResolveWeakSpot={handleResolveWeakSpot}
            />
          )}


          {activeView === "osce_sim" && (
            <OsceSimulatorView
              profile={profile}
              attempts={osceAttempts}
              onSaveAttempts={setOsceAttempts}
              cases={cases}
              sources={sources}
              onSaveCardsToRecall={(title, specialty, cards) =>
                handleSaveCardsToRecall(title, specialty, cards, true)
              }
              onLogWeakSpot={handleLogWeakSpot}
            />
          )}

          {activeView === "diagnostics_lab" && (
            <ClinicalDiagnosticsLab
              profile={profile}
              jumpToModule={diagnosticsJumpTarget}
              onSaveCardsToRecall={(title, specialty, cards) =>
                handleSaveCardsToRecall(title, specialty, cards, true)
              }
              onAskTutor={(prompt) => {
                setActiveView("notebook");
                handleSendMessage(prompt, undefined, "synthesis");
              }}
              onLogWeakSpot={handleLogWeakSpot}
            />
          )}

          {activeView === "ward_log" && (
            <WardLogView
              profile={profile}
              procedures={wardProcedures}
              encounters={wardEncounters}
              shifts={wardShifts}
              savedArticles={wardSavedArticles}
              onSaveProcedures={setWardProcedures}
              onSaveEncounters={setWardEncounters}
              onSaveShifts={setWardShifts}
              onSaveArticles={setWardSavedArticles}
              onAddSourceToNotebook={handleAddSource}
              onSaveCardsToRecall={(title, specialty, cards) =>
                handleSaveCardsToRecall(title, specialty, cards, true)
              }
              bedsideBoard={wardBedsideBoard}
              onSaveBedsideBoard={setWardBedsideBoard}
              jumpToFormulary={wardJumpTarget}
              onAddTaskToPlanner={(t) =>
                setTasks((prev) => [
                  {
                    id: `task-${Date.now()}`,
                    title: t.title,
                    category: t.category,
                    dayLabel:
                      t.dueDate === new Date().toISOString().split("T")[0]
                        ? "Today"
                        : t.dueDate || "Today",
                    suggestedTime: "18:00",
                    durationMinutes: t.estimatedMinutes || 25,
                    completed: false,
                  },
                  ...prev,
                ])
              }
            />
          )}

          {activeView === "scribe_lab" && (
            <ScribeLabView
              profile={profile}
              notes={scribeNotes}
              onSaveNotes={setScribeNotes}
              onSaveToVaultOrCourse={(title, content, courseId, termPeriod, kind) => {
                handleAddCourseUploadUnified({
                  title,
                  content,
                  courseId,
                  termPeriod,
                  kind,
                });
                setActiveView("courses");
              }}
              onSendToNotebook={(title, content, canvasImageDataUrl) => {
                if (content.trim()) {
                  handleAddSource({
                    title,
                    content,
                    kind: "lecture_notes",
                    systemTag: "cardiovascular",
                    selected: true,
                  });
                }
                setActiveView("notebook");
                if (canvasImageDataUrl) {
                  const base64 = canvasImageDataUrl.replace(/^data:image\/\w+;base64,/, "");
                  handleSendMessage(
                    `Explain my handwritten Scribe Lab diagram & notes titled "${title}" in clear, high-yield Year 3 clinical detail, highlight any exam traps, and suggest key flashcards.`,
                    {
                      name: `${title.slice(0, 40)}.png`,
                      mimeType: "image/png",
                      data: base64,
                      previewUrl: canvasImageDataUrl,
                    },
                    "synthesis"
                  );
                }
              }}
            />
          )}

          {activeView === "timetable" && (
            <TimetableOptimizerView
              profile={profile}
              timetable={timetableSlots}
              onSaveTimetable={setTimetableSlots}
              onAddTasksToPlanner={(newTasks) => {
                const now = Date.now();
                setTasks((prev) => [
                  ...newTasks.map((t, i) => ({ ...t, id: `task-tt-${now}-${i}` })),
                  ...prev,
                ]);
                setActiveView("planner");
              }}
            />
          )}

          {activeView === "resources_vault" && renderResourcesVaultPanel(false)}

          {activeView === "study_lab" && (
            <StudyLabView
              profile={profile}
              track={track}
              weakSpots={weakSpots}
              onLogWeakSpot={handleLogWeakSpot}
              onResolveWeakSpot={handleResolveWeakSpot}
              quizzes={quizzes}
              onSaveQuiz={(q) =>
                setQuizzes((prev) => [q, ...prev.filter((item) => item.id !== q.id)])
              }
              onDeleteQuiz={(id) =>
                setQuizzes((prev) => prev.filter((item) => item.id !== id))
              }
              studyStats={studyStats}
              onUpdateStudyStats={setStudyStats}
              onQueueAskLater={(item) =>
                setAskLaterQueue((prev) => [
                  ...prev,
                  {
                    ...item,
                    id: `ask-${Date.now()}`,
                    queuedAt: Date.now(),
                    status: "pending",
                  },
                ])
              }
              initialTab={studyLabInitialTab}
              teachBackHistory={teachBackHistory}
              onSaveTeachBack={(res) =>
                setTeachBackHistory((prev) => [res, ...prev.filter((r) => r.id !== res.id)].slice(0, 30))
              }
              onDeleteTeachBack={(id) =>
                setTeachBackHistory((prev) => prev.filter((r) => r.id !== id))
              }
              savedMnemonics={savedMnemonics}
              onSaveMnemonicSet={(setItem) =>
                setSavedMnemonics((prev) => [setItem, ...prev.filter((m) => m.id !== setItem.id)].slice(0, 40))
              }
              onDeleteMnemonicSet={(id) =>
                setSavedMnemonics((prev) => prev.filter((m) => m.id !== id))
              }
              turboPacks={turboPacks}
              onSaveTurboPack={(pack) =>
                setTurboPacks((prev) => [pack, ...prev.filter((p) => p.id !== pack.id)])
              }
              onDeleteTurboPack={(id) =>
                setTurboPacks((prev) => prev.filter((p) => p.id !== id))
              }
              smartStudySets={smartStudySets}
              onSaveSmartStudySet={(setItem) =>
                setSmartStudySets((prev) => [setItem, ...prev.filter((s) => s.id !== setItem.id)])
              }
              onDeleteSmartStudySet={(id) =>
                setSmartStudySets((prev) => prev.filter((s) => s.id !== id))
              }
              decks={decks}
              cases={cases}
              customUWorldBanks={customUWorldBanks}
              onSaveCustomUWorldBanks={setCustomUWorldBanks}
              initialSelectedBankTitle={jumpMcqBankTitle}
              onConsumeInitialBank={() => setJumpMcqBankTitle(null)}
              onSaveCardsToRecall={(title, specialty, cards) =>
                handleSaveCardsToRecall(title, specialty, cards, true)
              }
              onAddTaskToPlanner={(t) =>
                setTasks((prev) => [{ ...t, id: `task-${Date.now()}` }, ...prev])
              }
              osceAttempts={osceAttempts}
            />
          )}

          {activeView === "offline_backup" && (
            <OfflineHubView
              isOnline={isOnline}
              quizzes={quizzes}
              onSaveQuiz={(q) =>
                setQuizzes((prev) => [q, ...prev.filter((item) => item.id !== q.id)])
              }
              studyStats={studyStats}
              askLaterQueue={askLaterQueue}
              onClearQueue={() => setAskLaterQueue([])}
              onRemoveQueueItem={(id) =>
                setAskLaterQueue((prev) => prev.filter((item) => item.id !== id))
              }
              onProcessQueue={handleProcessAskLaterQueue}
              onQueueAskLater={(item) =>
                setAskLaterQueue((prev) => [
                  ...prev,
                  {
                    ...item,
                    id: `ask-${Date.now()}`,
                    queuedAt: Date.now(),
                    status: "pending",
                  },
                ])
              }
              onAddOfflineSource={handleAddSource}
              onExportWorkspace={handleExportWorkspace}
              onImportWorkspace={handleImportWorkspace}
              flashcardsCount={decks.reduce((acc, d) => acc + d.cards.length, 0)}
              casesCount={cases.length}
              sourcesCount={sources.length}
              teachBackCount={teachBackHistory.length}
              mnemonicsCount={savedMnemonics.length}
              turboPacksCount={turboPacks.length}
              smartSetsCount={smartStudySets.length}
              syncStatus={sync.status}
              lastSyncedAt={sync.lastSyncedAt}
            />
          )}

          {activeView === "pathway_canvas" && (
            <PathwayCanvasView
              track={track}
              externalSeed={pathwaySeed}
              onClearExternalSeed={() => setPathwaySeed(null)}
            />
          )}
              </Suspense>
            </div>
          </ViewErrorBoundary>

        </main>
      </div>

      {/* Keyboard Shortcuts Reference Modal */}
      {shortcutsOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-sm"
          onClick={() => setShortcutsOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-5 shadow-2xl space-y-4 text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--border-dim)]">
              <div className="flex items-center gap-2">
                <Keyboard className="w-4 h-4 text-[var(--color-accent)]" />
                <h2 className="font-display text-sm font-semibold text-[var(--text-primary)]">
                  Keyboard Shortcuts
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShortcutsOpen(false)}
                className="p-1 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="divide-y divide-[var(--border-dim)]">
              {[
                { keys: "Ctrl / ⌘ + K", desc: "Open Global Command & Search Palette" },
                { keys: "?", desc: "Toggle this shortcuts panel" },
                { keys: "Space", desc: "Flip card in Active Recall Studio" },
                { keys: "1 / 2 / 3 / 4", desc: "Rate flashcard (Again / Hard / Good / Easy)" },
                { keys: "← / →", desc: "Flip pages inside PDF & Slide Viewer" },
                { keys: "Esc", desc: "Close open viewer or modal" },
              ].map((row) => (
                <div key={row.keys} className="py-2.5 flex items-center justify-between gap-3">
                  <span className="text-[var(--text-primary)]">{row.desc}</span>
                  <kbd className="px-2 py-1 rounded-md border border-[var(--border-dim)] bg-[var(--bg-elevated)] font-mono text-[11px] font-semibold text-[var(--color-accent)] shrink-0">
                    {row.keys}
                  </kbd>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Medical Study-Aid Educational Notice Modal */}
      {showDisclaimerModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-[var(--bg-surface)] rounded-3xl border border-[var(--border-dim)] p-6 max-w-md w-full shadow-2xl space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <ShieldAlert className="w-6 h-6" />
            </div>

            <div>
              <h2 className="text-base font-bold text-[var(--text-primary)]">
                Medical Study-Aid & Educational Notice
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-1 leading-relaxed">
                Meridian Med is an interactive, high-yield study companion built for medical students and registrars. It does not provide real-world clinical advice.
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] text-xs space-y-2 text-[var(--text-primary)]">
              <div className="flex items-start gap-2">
                <span className="text-amber-600 font-bold">1.</span>
                <span><strong>No Real Patient Identifying Data (PII/PHI):</strong> Never upload real names, hospital folder numbers, or identifiable patient details.</span>
              </div>
              <div className="flex items-start gap-2">
                <span className="text-amber-600 font-bold">2.</span>
                <span><strong>Verify Against Clinical Guidelines:</strong> Always cross-reference AI-generated MCQs and clinical differentials with institutional STG/EML protocols.</span>
              </div>
            </div>

            <button
              onClick={() => {
                setShowDisclaimerModal(false);
                saveToStorage(STORAGE_KEYS.disclaimerAccepted, true);
              }}
              className="w-full py-3 rounded-xl bg-[var(--color-accent)] hover:brightness-110 text-white text-xs font-bold transition-all shadow-sm cursor-pointer"
            >
              I Understand & Agree · Continue to Workspace
            </button>
          </div>
        </div>
      )}

      <Suspense fallback={null}>
        {showProfileModal && (
          <ProfileCustomizerModal
            profile={profile}
            track={track}
            darkMode={darkMode}
            onToggleDarkMode={toggleDarkLight}
            onOpenThemes={() => setShowThemeModal(true)}
            onUpdateProfile={setProfile}
            onUpdateTrack={setTrack}
            onExportWorkspace={handleExportWorkspace}
            onImportWorkspace={handleImportWorkspace}
            onClose={() => setShowProfileModal(false)}
          />
        )}

        {showThemeModal && (
          <ThemeModal
            isOpen={showThemeModal}
            onClose={() => setShowThemeModal(false)}
          />
        )}

        {toolkitOpen && (
          <ClinicalToolkitModal
            isOpen={toolkitOpen}
            onClose={() => setToolkitOpen(false)}
            decks={decks}
            profile={profile}
            customGuidelines={customGuidelines}
            onSaveCustomGuidelines={setCustomGuidelines}
          />
        )}

        {commandPaletteOpen && (
          <CommandPaletteModal
            isOpen={commandPaletteOpen}
            onClose={() => setCommandPaletteOpen(false)}
            navItems={navItems}
            activeView={activeView}
            darkMode={darkMode}
            track={track}
            onSelectView={(v) => setActiveView(v)}
            onOpenAnatomySystem={(sys, structureId) => {
              setAtlasSystem(sys);
              if (structureId) {
                setAtlasStructureJump({ structureId, timestamp: Date.now() });
              }
              setActiveView("anatomy");
            }}
            onOpenStudyLabTab={(tab) => {
              setStudyLabInitialTab(tab);
              setActiveView("study_lab");
            }}
            onNewNotebookChat={handleNewSession}
            onToggleDarkMode={toggleDarkLight}
            onOpenThemes={() => setShowThemeModal(true)}
            onOpenToolkit={() => setToolkitOpen(true)}
            onOpenBriefing={() => setBriefingOpen(true)}
            onOpenProfile={() => setShowProfileModal(true)}
            onChangeTrack={(t) => setTrack(t)}
            onOpenWardLexicon={(term) => {
              setWardJumpTarget({ subTab: "lexicon", search: term, timestamp: Date.now() });
              setActiveView("ward_log");
            }}
            sources={sources}
            courseUploads={courseUploads}
            resourceVault={resourceVault}
            cases={cases}
            decks={decks}
            onOpenSourceInNotebook={(item) => {
              handleAddSource({
                title: item.title,
                content: item.content,
                kind: item.kind,
                systemTag: "all",
                selected: true,
              });
              setActiveView("notebook");
            }}
            onOpenCaseItem={(clinicalCase) => {
              setFocusedCaseJump({ caseId: clinicalCase.id, timestamp: Date.now() });
              setActiveView("cases");
            }}
            onOpenDeckItem={(deckId) => {
              setFocusedDeckJump({ deckId, timestamp: Date.now() });
              setActiveView("recall");
            }}
            pendingQueueCount={askLaterQueue.filter((i) => i.status === "pending").length}
            onOpenOfflineQueue={() => setActiveView("offline_backup")}
            onOpenFormularyDrug={(drugName) => {
              setWardJumpTarget({ subTab: "drugs", search: drugName, timestamp: Date.now() });
              setActiveView("ward_log");
            }}
            onOpenDiagnosticsPreset={(drugs) => {
              setDiagnosticsJumpTarget({
                tab: "rx_advisor",
                rxSubTab: "interactions",
                presetDrugs: drugs,
                timestamp: Date.now(),
              });
              setActiveView("diagnostics_lab");
            }}
          />
        )}

        {briefingOpen && (
          <ReadinessBriefingModal
            isOpen={briefingOpen}
            onClose={() => setBriefingOpen(false)}
            profile={profile}
            decks={decks}
            tasks={tasks}
            exams={exams}
            weakSpots={weakSpots}
            studyStats={studyStats}
            onJumpToView={(view, studyLabTab) => {
              if (studyLabTab) setStudyLabInitialTab(studyLabTab);
              setActiveView(view);
            }}
            onScheduleWeakSpot={(topic, detail) => {
              setTasks((prev) => [
                {
                  id: `task-${Date.now()}`,
                  title: `Weak Spot Drill: ${topic}`,
                  category: "recall",
                  dayLabel: "Today",
                  suggestedTime: "18:00",
                  durationMinutes: 20,
                  completed: false,
                  gentleTip: detail || topic,
                },
                ...prev,
              ]);
            }}
          />
        )}
      </Suspense>

      {globalToast && (
        <div
          role="status"
          className={`fixed right-5 z-50 flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-bright)] shadow-xl text-xs font-medium text-[var(--text-primary)] print:hidden animate-fadeIn ${
            deletedSessionUndo ? "bottom-16" : "bottom-5"
          }`}
        >
          <Check className="w-3.5 h-3.5 text-[var(--color-accent)] shrink-0" />
          <span className="max-w-[260px] truncate">{globalToast}</span>
          <button
            type="button"
            onClick={() => setGlobalToast(null)}
            aria-label="Dismiss notification"
            className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {deletedSessionUndo && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-3 px-4 py-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-bright)] shadow-xl text-xs text-[var(--text-primary)] print:hidden">
          <span className="truncate max-w-[200px]">
            Removed &ldquo;{deletedSessionUndo.title}&rdquo;
          </span>
          <button
            type="button"
            onClick={handleUndoDeleteSession}
            className="inline-flex items-center gap-1 font-semibold text-[var(--color-accent)] hover:underline cursor-pointer shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Undo
          </button>
          <button
            type="button"
            onClick={() => setDeletedSessionUndo(null)}
            aria-label="Dismiss"
            className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <div className="print:hidden">
        <OfflineIndicator />
        <FloatingFocusTimer
          onOpenFocusStats={() => {
            setStudyLabInitialTab("focus_stats");
            setActiveView("study_lab");
          }}
        />
        <Suspense fallback={null}>
          {floatingVideoOpen && (
            <FloatingVideoMiniPlayer
              isOpen={floatingVideoOpen}
              onClose={() => setFloatingVideoOpen(false)}
              profile={profile}
              onExplainFrameInStudyBuddy={({ base64Data, previewDataUrl, videoTitle }) => {
                setActiveView("notebook");
                handleSendMessage(
                  `Explain this captured frame from lecture/dissection video "${videoTitle}" in high-yield clinical & anatomical detail, highlighting key landmarks, mechanisms, and exam traps.`,
                  {
                    name: `${videoTitle} frame.jpg`,
                    mimeType: "image/jpeg",
                    data: base64Data,
                    previewUrl: previewDataUrl,
                  },
                  "synthesis"
                );
              }}
              onJumpToAnatomyStructure={(sys, structureId) => {
                setAtlasSystem(sys);
                setAtlasStructureJump({ structureId, timestamp: Date.now() });
                setActiveView("anatomy");
              }}
            />
          )}
          {showTourModal && (
            <FeatureDiscoveryTourModal
              isOpen={showTourModal}
              onClose={() => setShowTourModal(false)}
              onOpenView={(v) => {
                if (!profile.visibleViews.includes(v)) {
                  setProfile((p) => ({
                    ...p,
                    visibleViews: p.visibleViews.includes(v)
                      ? p.visibleViews
                      : [...p.visibleViews, v],
                  }));
                }
                setActiveView(v);
              }}
              onOpenVideoPip={() => setFloatingVideoOpen(true)}
              onOpenFocusTimer={() => {
                setStudyLabInitialTab("focus_stats");
                setActiveView("study_lab");
              }}
            />
          )}
        </Suspense>
        <QuickUploadModal
          isOpen={showQuickUpload}
          onClose={() => setShowQuickUpload(false)}
          profile={profile}
          cases={cases}
          onOpenCloudProvider={(provider, context) => {
            setShowQuickUpload(false);
            setQuickUploadCloud({ provider, context });
          }}
          onSaveToResourcesAndNotebook={async (files: ExtractedSimpleFile[], manual) => {
            const addedVault: ResourceVaultItem[] = [];
            let failedCount = 0;
            for (const sf of files) {
              const id = `res-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
              const stored = await saveVaultFilePayload(
                id,
                sf.file,
                sf.fullText,
                sf.pageTexts
              );
              if (!stored) failedCount += 1;
              addedVault.push({
                id,
                vaultId: stored ? id : undefined,
                title: sf.title,
                fileName: sf.fileName,
                mimeType: sf.mimeType,
                sizeBytes: sf.sizeBytes,
                category: sf.suggestedCategory,
                subjectTag: sf.suggestedSubject,
                numPages: sf.numPages,
                bookmarks: stored ? sf.bookmarks?.slice(0, 120) : sf.bookmarks,
                previewText: stored ? sf.previewText.slice(0, 2000) : sf.previewText.slice(0, 10000),
                hasIndexedDbBlob: stored,
                isScannedPdf: sf.isScannedPdf,
                addedAt: Date.now(),
              });
              const content = sf.fullText || sf.previewText;
              if (content.trim().length > 20 || stored) {
                handleAddSource({
                  title: sf.title.slice(0, 80),
                  kind: "lecture_notes",
                  systemTag: "all",
                  vaultId: stored ? id : undefined,
                  pageCount: sf.numPages,
                  selected: true,
                  content: content.slice(0, stored ? 8000 : 24000),
                });
              }
            }
            if (manual) {
              const id = `res-${Date.now()}`;
              addedVault.push({
                id,
                title: manual.title,
                fileName: `${manual.title.slice(0, 30)}.txt`,
                mimeType: "text/plain",
                sizeBytes: manual.content.length,
                category: "lecture_notes",
                subjectTag: "General",
                previewText: manual.content.slice(0, 2500),
                aiSummary: manual.content.slice(0, 1500),
                hasIndexedDbBlob: false,
                addedAt: Date.now(),
              });
              handleAddSource({
                title: manual.title.slice(0, 80),
                kind: "lecture_notes",
                systemTag: "all",
                selected: true,
                content: manual.content.slice(0, 24000),
              });
            }
            if (addedVault.length > 0) {
              const { added, skipped } = addVaultItemsUnified(addedVault);
              if (added.length > 0) {
                pushToast(
                  `Saved ${added.length} file${added.length === 1 ? "" : "s"} to Library & Study Chat${skipped > 0 ? ` (${skipped} duplicate skipped)` : ""}${failedCount > 0 ? " · Low disk storage for raw PDF" : ""}!`
                );
              } else if (skipped > 0) {
                pushToast(`Skipped ${skipped} duplicate file${skipped === 1 ? "" : "s"} already in Library.`);
              }
            }
          }}
          onSaveToCourse={async (courseId, termPeriod, kind, files, manual, options) => {
            let resolvedCaseId = options?.caseId;
            if (!resolvedCaseId && options?.newCaseTitle?.trim()) {
              const cleanTitle = options.newCaseTitle.trim();
              const newCaseId = `case-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
              const createdCase: ClinicalCase = {
                id: newCaseId,
                title: cleanTitle,
                blockWeek: options.blockWeek || "Week 1",
                systemTag: "cardiovascular",
                courseId,
                termPeriod,
                priority: "high",
                patientVignette: `Case folder and notes for ${cleanTitle}.`,
                learningObjectives: [
                  {
                    id: `lo-${Date.now()}-1`,
                    text: `Master clinical approach, pathophysiology, and management for ${cleanTitle}`,
                    mastered: false,
                  },
                ],
                slideSummaries: [`Uploaded notes compiled for ${cleanTitle}`],
                teachingPlan: `Review uploaded notes and test learning objectives for ${cleanTitle}.`,
                examPrepStrategy: `High-yield exam focus for ${getCourseMeta(courseId, profile).shortTitle}.`,
                ambossPearls: [],
                uctContext: `${getCourseMeta(courseId, profile).title}`,
                createdAt: Date.now(),
              };
              setCases((prev) => [createdCase, ...prev]);
              resolvedCaseId = newCaseId;
            }

            const importedBanks: CustomUWorldBank[] = [];
            const courseLabel = getCourseMeta(courseId, profile).shortTitle;
            for (const sf of files) {
              const id = `cu-v-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
              const saved = await saveVaultFilePayload(id, sf.file, sf.fullText, sf.pageTexts);
              const effectiveKind: CourseResourceKind =
                sf.mcqBankDetected || kind === "mcq_bank" ? "mcq_bank" : kind;
              if (effectiveKind === "mcq_bank") {
                const rawForMcq = (await sf.file.text().catch(() => "")) || sf.fullText || sf.previewText;
                const parsed = parseClaudeMcqBank(rawForMcq, sf.fileName || sf.title);
                if (parsed.questions.length > 0) {
                  importedBanks.push({
                    title: parsed.title || sf.title,
                    system: courseLabel,
                    courseId,
                    termPeriod,
                    createdAt: Date.now(),
                    questions: parsed.questions.map((q) => ({
                      id: q.id,
                      system: courseLabel,
                      vignette: q.vignette,
                      question: q.question,
                      options: q.options,
                      explanation: q.explanation,
                      educationalObjective: q.educationalObjective,
                    })),
                  });
                }
              }
              handleAddCourseUploadUnified({
                courseId,
                termPeriod,
                kind: effectiveKind,
                caseId: resolvedCaseId,
                title: sf.title,
                content: (sf.fullText || sf.previewText || "").slice(0, 40000),
                vaultId: saved ? id : undefined,
                fileName: sf.fileName,
                mimeType: sf.mimeType,
                sizeBytes: sf.sizeBytes,
                numPages: sf.numPages,
                bookmarks: sf.bookmarks?.slice(0, 120),
              });
            }
            if (manual) {
              if (kind === "mcq_bank") {
                const parsed = parseClaudeMcqBank(manual.content, manual.title);
                if (parsed.questions.length > 0) {
                  importedBanks.push({
                    title: manual.title || parsed.title,
                    system: courseLabel,
                    courseId,
                    termPeriod,
                    createdAt: Date.now(),
                    questions: parsed.questions.map((q) => ({
                      id: q.id,
                      system: courseLabel,
                      vignette: q.vignette,
                      question: q.question,
                      options: q.options,
                      explanation: q.explanation,
                      educationalObjective: q.educationalObjective,
                    })),
                  });
                }
              }
              handleAddCourseUploadUnified({
                courseId,
                termPeriod,
                kind,
                caseId: resolvedCaseId,
                title: manual.title,
                content: manual.content.slice(0, 40000),
              });
            }
            if (importedBanks.length > 0) {
              setCustomUWorldBanks((prev) => {
                const next = [...prev];
                for (const b of importedBanks) {
                  const idx = next.findIndex((item) => item.title === b.title);
                  if (idx >= 0) next[idx] = b;
                  else next.unshift(b);
                }
                return next;
              });
              const totalQ = importedBanks.reduce((sum, b) => sum + b.questions.length, 0);
              pushToast(`Saved to ${courseLabel} & added ${totalQ} MCQs to Practice Q-Bank!`);
            }
          }}
          onBuildCasesFromText={async (combinedText, courseId, termPeriod) => {
            const resp = await fetch("/api/ai/sort-cases", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                slidesText: combinedText,
                objectivesText: "",
                track,
                courseId,
                termPeriod,
                profile,
              }),
            });
            const data = await resp.json();
            if (!resp.ok) {
              pushToast(data.error || "Could not build cases from upload.");
              return;
            }
            const now = Date.now();
            const formatted: ClinicalCase[] = (data.cases || []).map((raw: any, idx: number) => ({
              id: `case-${now}-${idx}`,
              title: raw.title || `Case ${idx + 1}`,
              blockWeek: raw.blockWeek || "Week 1",
              systemTag: (raw.systemTag as Exclude<BodySystemId, "all">) || "cardiovascular",
              courseId,
              termPeriod,
              priority: raw.priority === "medium" || raw.priority === "standard" ? raw.priority : "high",
              patientVignette: raw.patientVignette || "",
              learningObjectives: (raw.learningObjectives || []).map((t: string, oi: number) => ({
                id: `obj-${now}-${idx}-${oi}`,
                text: t,
                mastered: false,
              })),
              slideSummaries: raw.slideSummaries || [],
              teachingPlan: raw.teachingPlan || "",
              examPrepStrategy: raw.examPrepStrategy || "",
              ambossPearls: raw.ambossPearls || [],
              uctContext: raw.uctContext || "",
              createdAt: now + idx,
            }));
            if (formatted.length > 0) {
              setCases((prev) => [...formatted, ...prev]);
              setActiveView("cases");
              pushToast(`Built ${formatted.length} clinical case${formatted.length === 1 ? "" : "s"}!`);
            }
          }}
          onSaveMcqBank={async (courseId: CourseId, termPeriod, files, manual) => {
            const updated = [...customUWorldBanks];
            let totalQuestions = 0;
            const courseLabel = getCourseMeta(courseId, profile).shortTitle;

            for (const sf of files) {
              const rawText = (await sf.file.text().catch(() => "")) || sf.fullText || sf.previewText;
              const parsed = parseClaudeMcqBank(rawText, sf.fileName || sf.title);
              if (parsed.questions.length > 0) {
                const nextBank: CustomUWorldBank = {
                  title: parsed.title || sf.title,
                  system: courseLabel,
                  courseId,
                  termPeriod,
                  createdAt: Date.now(),
                  questions: parsed.questions.map((q) => ({
                    id: q.id,
                    system: courseLabel,
                    vignette: q.vignette,
                    question: q.question,
                    options: q.options,
                    explanation: q.explanation,
                    educationalObjective: q.educationalObjective,
                  })),
                };
                const idx = updated.findIndex((b) => b.title === nextBank.title);
                if (idx >= 0) updated[idx] = nextBank;
                else updated.unshift(nextBank);
                totalQuestions += parsed.questions.length;
              }
            }

            if (manual && manual.content.trim()) {
              const parsed = parseClaudeMcqBank(manual.content, manual.title);
              if (parsed.questions.length > 0) {
                const nextBank: CustomUWorldBank = {
                  title: manual.title || parsed.title,
                  system: courseLabel,
                  courseId,
                  termPeriod,
                  createdAt: Date.now(),
                  questions: parsed.questions.map((q) => ({
                    id: q.id,
                    system: courseLabel,
                    vignette: q.vignette,
                    question: q.question,
                    options: q.options,
                    explanation: q.explanation,
                    educationalObjective: q.educationalObjective,
                  })),
                };
                const idx = updated.findIndex((b) => b.title === nextBank.title);
                if (idx >= 0) updated[idx] = nextBank;
                else updated.unshift(nextBank);
                totalQuestions += parsed.questions.length;
              }
            }

            if (totalQuestions > 0) {
              setCustomUWorldBanks(updated);
              pushToast(`Imported ${totalQuestions} MCQs into ${courseLabel} Q-Bank!`);
            } else {
              pushToast("No structured MCQ questions found in that file or text.");
            }
          }}
        />
        <CloudDrivePicker
          isOpen={quickUploadCloud !== null}
          onClose={() => setQuickUploadCloud(null)}
          defaultProvider={quickUploadCloud?.provider || "google_drive"}
          contextLabel={
            quickUploadCloud
              ? quickUploadCloud.context.destination === "library"
                ? "Library & Study Chat"
                : getCourseMeta(quickUploadCloud.context.courseId, profile).shortTitle
              : "Upload"
          }
          supportedAiActions={["none", "sort_cases"]}
          defaultAiAction="none"
          maxPdfPages={2500}
          onSelectFile={async (file) => {
            if (!quickUploadCloud) return;
            const ctx = quickUploadCloud.context;
            const rawText = file.content || file.previewText || "";
            const rawBlob = file.rawFile || new Blob([rawText], { type: file.mimeType || "text/plain" });
            const fakeFile =
              file.rawFile ||
              new File([rawBlob], file.fileName || `${file.title}.txt`, {
                type: file.mimeType || "text/plain",
              });
            const extractedItem: ExtractedSimpleFile = {
              localId: `cloud-${Date.now()}`,
              file: fakeFile,
              fileName: file.fileName || `${file.title}.pdf`,
              title: file.title,
              mimeType: file.mimeType || "application/pdf",
              sizeBytes: file.sizeBytes || rawBlob.size,
              fullText: rawText,
              previewText: file.previewText || rawText.slice(0, 1800),
              pageTexts: file.pageTexts,
              numPages: file.numPages,
              bookmarks: file.bookmarks,
              suggestedCategory: inferResourceCategoryFromText(file.fileName || file.title, rawText),
              suggestedSubject: getCourseMeta(ctx.courseId, profile).shortTitle,
            };

            if (ctx.destination === "library") {
              const id = `res-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
              const stored = await saveVaultFilePayload(id, fakeFile, rawText, file.pageTexts);
              const item: ResourceVaultItem = {
                id,
                vaultId: stored ? id : undefined,
                title: extractedItem.title,
                fileName: extractedItem.fileName,
                mimeType: extractedItem.mimeType,
                sizeBytes: extractedItem.sizeBytes,
                category: extractedItem.suggestedCategory,
                subjectTag: extractedItem.suggestedSubject,
                numPages: extractedItem.numPages,
                bookmarks: stored ? extractedItem.bookmarks?.slice(0, 120) : extractedItem.bookmarks,
                previewText: stored ? extractedItem.previewText.slice(0, 2000) : rawText.slice(0, 10000),
                hasIndexedDbBlob: stored,
                googleDriveFileId: file.provider === "google_drive" ? file.driveFileId : undefined,
                googleDriveWebLink: file.webViewLink,
                addedAt: Date.now(),
              };
              const { added, skipped } = addVaultItemsUnified([item]);
              if (added.length > 0 && (rawText.trim().length > 20 || stored)) {
                handleAddSource({
                  title: extractedItem.title.slice(0, 80),
                  kind: "lecture_notes",
                  systemTag: "all",
                  vaultId: stored ? id : undefined,
                  pageCount: extractedItem.numPages,
                  selected: true,
                  content: rawText.slice(0, stored ? 8000 : 24000),
                });
              }
              pushToast(
                skipped > 0
                  ? `"${extractedItem.title}" is already in Library.`
                  : `Imported "${extractedItem.title}" to Library & Study Chat (0 AI usage)!`
              );
            } else if (ctx.destination === "mcq") {
              const parsed = parseClaudeMcqBank(rawText, extractedItem.fileName);
              if (parsed.questions.length > 0) {
                const courseLabel = getCourseMeta(ctx.courseId, profile).shortTitle;
                const nextBank: CustomUWorldBank = {
                  title: parsed.title || extractedItem.title,
                  system: courseLabel,
                  courseId: ctx.courseId,
                  termPeriod: ctx.termPeriod,
                  createdAt: Date.now(),
                  questions: parsed.questions.map((q) => ({
                    id: q.id,
                    system: courseLabel,
                    vignette: q.vignette,
                    question: q.question,
                    options: q.options,
                    explanation: q.explanation,
                    educationalObjective: q.educationalObjective,
                  })),
                };
                setCustomUWorldBanks((prev) => [nextBank, ...prev.filter((b) => b.title !== nextBank.title)]);
                pushToast(`Imported ${parsed.questions.length} MCQs from Cloud Drive!`);
              } else {
                pushToast("No structured MCQs found in that cloud file.");
              }
            } else {
              const id = `cu-v-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
              const saved = await saveVaultFilePayload(id, fakeFile, rawText, file.pageTexts);
              handleAddCourseUploadUnified({
                courseId: ctx.courseId,
                termPeriod: ctx.termPeriod,
                kind: ctx.kind,
                caseId: ctx.caseId,
                title: extractedItem.title,
                content: rawText.slice(0, 40000),
                vaultId: saved ? id : undefined,
                fileName: extractedItem.fileName,
                mimeType: extractedItem.mimeType,
                sizeBytes: extractedItem.sizeBytes,
                numPages: extractedItem.numPages,
                bookmarks: extractedItem.bookmarks?.slice(0, 120),
              });
              pushToast(`Imported "${extractedItem.title}" into ${getCourseMeta(ctx.courseId, profile).shortTitle}!`);
            }
          }}
          onSelectFiles={async (pickedFiles: CloudPickedFile[], aiAction) => {
            if (!quickUploadCloud) return;
            const ctx = quickUploadCloud.context;

            if (aiAction === "sort_cases" || ctx.destination === "cases") {
              const combined = pickedFiles
                .map((f) => `=== ${f.title} ===\n${f.content || f.previewText || ""}`)
                .join("\n\n")
                .slice(0, 24000);
              const resp = await fetch("/api/ai/sort-cases", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  slidesText: combined,
                  objectivesText: "",
                  track,
                  courseId: ctx.courseId,
                  termPeriod: ctx.termPeriod,
                  profile,
                }),
              });
              const data = await resp.json();
              if (resp.ok && Array.isArray(data.cases)) {
                const now = Date.now();
                const formatted: ClinicalCase[] = data.cases.map((raw: any, idx: number) => ({
                  id: `case-${now}-${idx}`,
                  title: raw.title || `Case ${idx + 1}`,
                  blockWeek: raw.blockWeek || "Week 1",
                  systemTag: (raw.systemTag as Exclude<BodySystemId, "all">) || "cardiovascular",
                  courseId: ctx.courseId,
                  termPeriod: ctx.termPeriod,
                  priority: raw.priority === "medium" || raw.priority === "standard" ? raw.priority : "high",
                  patientVignette: raw.patientVignette || "",
                  learningObjectives: (raw.learningObjectives || []).map((t: string, oi: number) => ({
                    id: `obj-${now}-${idx}-${oi}`,
                    text: t,
                    mastered: false,
                  })),
                  slideSummaries: raw.slideSummaries || [],
                  teachingPlan: raw.teachingPlan || "",
                  examPrepStrategy: raw.examPrepStrategy || "",
                  ambossPearls: raw.ambossPearls || [],
                  uctContext: raw.uctContext || "",
                  createdAt: now + idx,
                }));
                if (formatted.length > 0) {
                  setCases((prev) => [...formatted, ...prev]);
                  setActiveView("cases");
                  pushToast(`Extracted ${formatted.length} clinical case(s) from cloud files!`);
                }
              } else {
                pushToast(data.error || "Could not extract cases from cloud files.");
              }
              return;
            }

            if (ctx.destination === "library") {
              const addedVault: ResourceVaultItem[] = [];
              for (const file of pickedFiles) {
                const rawText = file.content || file.previewText || "";
                const rawBlob = file.rawFile || new Blob([rawText], { type: file.mimeType || "text/plain" });
                const fakeFile =
                  file.rawFile ||
                  new File([rawBlob], file.fileName || `${file.title}.txt`, {
                    type: file.mimeType || "text/plain",
                  });
                const id = `res-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
                const stored = await saveVaultFilePayload(id, fakeFile, rawText, file.pageTexts);
                addedVault.push({
                  id,
                  vaultId: stored ? id : undefined,
                  title: file.title,
                  fileName: file.fileName || `${file.title}.pdf`,
                  mimeType: file.mimeType || "application/pdf",
                  sizeBytes: file.sizeBytes || rawBlob.size,
                  category: inferResourceCategoryFromText(file.fileName || file.title, rawText),
                  subjectTag: getCourseMeta(ctx.courseId, profile).shortTitle,
                  numPages: file.numPages,
                  bookmarks: stored ? file.bookmarks?.slice(0, 120) : file.bookmarks,
                  previewText: stored ? (file.previewText || rawText).slice(0, 2000) : rawText.slice(0, 10000),
                  hasIndexedDbBlob: stored,
                  googleDriveFileId: file.provider === "google_drive" ? file.driveFileId : undefined,
                  googleDriveWebLink: file.webViewLink,
                  addedAt: Date.now(),
                });
                if (rawText.trim().length > 20 || stored) {
                  handleAddSource({
                    title: file.title.slice(0, 80),
                    kind: "lecture_notes",
                    systemTag: "all",
                    vaultId: stored ? id : undefined,
                    pageCount: file.numPages,
                    selected: true,
                    content: rawText.slice(0, stored ? 8000 : 24000),
                  });
                }
              }
              if (addedVault.length > 0) {
                const { added, skipped } = addVaultItemsUnified(addedVault);
                if (added.length > 0) {
                  pushToast(
                    `Imported ${added.length} file(s) to Library & Study Chat${skipped > 0 ? ` (${skipped} duplicate skipped)` : ""} (0 AI usage)!`
                  );
                } else if (skipped > 0) {
                  pushToast(`All ${skipped} selected file(s) are already in Library.`);
                }
              }
              return;
            }

            if (ctx.destination === "mcq") {
              const updated = [...customUWorldBanks];
              let totalQuestions = 0;
              const courseLabel = getCourseMeta(ctx.courseId, profile).shortTitle;
              for (const file of pickedFiles) {
                const rawText = file.content || file.previewText || "";
                const parsed = parseClaudeMcqBank(rawText, file.fileName || file.title);
                if (parsed.questions.length > 0) {
                  const nextBank: CustomUWorldBank = {
                    title: parsed.title || file.title,
                    system: courseLabel,
                    courseId: ctx.courseId,
                    termPeriod: ctx.termPeriod,
                    createdAt: Date.now(),
                    questions: parsed.questions.map((q) => ({
                      id: q.id,
                      system: courseLabel,
                      vignette: q.vignette,
                      question: q.question,
                      options: q.options,
                      explanation: q.explanation,
                      educationalObjective: q.educationalObjective,
                    })),
                  };
                  const idx = updated.findIndex((b) => b.title === nextBank.title);
                  if (idx >= 0) updated[idx] = nextBank;
                  else updated.unshift(nextBank);
                  totalQuestions += parsed.questions.length;
                }
              }
              if (totalQuestions > 0) {
                setCustomUWorldBanks(updated);
                pushToast(`Imported ${totalQuestions} MCQs from cloud files!`);
              } else {
                pushToast("No structured MCQ questions found in selected cloud files.");
              }
              return;
            }

            // Course destination
            let resolvedCaseId = ctx.caseId;
            if (!resolvedCaseId && ctx.newCaseTitle?.trim()) {
              const cleanTitle = ctx.newCaseTitle.trim();
              const newCaseId = `case-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
              const createdCase: ClinicalCase = {
                id: newCaseId,
                title: cleanTitle,
                blockWeek: ctx.blockWeek || "Week 1",
                systemTag: "cardiovascular",
                courseId: ctx.courseId,
                termPeriod: ctx.termPeriod,
                priority: "high",
                patientVignette: `Case folder and notes for ${cleanTitle}.`,
                learningObjectives: [
                  {
                    id: `lo-${Date.now()}-1`,
                    text: `Master clinical approach, pathophysiology, and management for ${cleanTitle}`,
                    mastered: false,
                  },
                ],
                slideSummaries: [`Uploaded notes compiled for ${cleanTitle}`],
                teachingPlan: `Review uploaded notes and test learning objectives for ${cleanTitle}.`,
                examPrepStrategy: `High-yield exam focus for ${getCourseMeta(ctx.courseId, profile).shortTitle}.`,
                ambossPearls: [],
                uctContext: `${getCourseMeta(ctx.courseId, profile).title}`,
                createdAt: Date.now(),
              };
              setCases((prev) => [createdCase, ...prev]);
              resolvedCaseId = newCaseId;
            }

            for (const file of pickedFiles) {
              const rawText = file.content || file.previewText || "";
              const rawBlob = file.rawFile || new Blob([rawText], { type: file.mimeType || "text/plain" });
              const fakeFile =
                file.rawFile ||
                new File([rawBlob], file.fileName || `${file.title}.txt`, {
                  type: file.mimeType || "text/plain",
                });
              const id = `cu-v-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
              const saved = await saveVaultFilePayload(id, fakeFile, rawText, file.pageTexts);
              handleAddCourseUploadUnified({
                courseId: ctx.courseId,
                termPeriod: ctx.termPeriod,
                kind: ctx.kind,
                caseId: resolvedCaseId,
                title: file.title,
                content: rawText.slice(0, 40000),
                vaultId: saved ? id : undefined,
                fileName: file.fileName,
                mimeType: file.mimeType,
                sizeBytes: file.sizeBytes,
                numPages: file.numPages,
                bookmarks: file.bookmarks?.slice(0, 120),
              });
            }
            pushToast(`Imported ${pickedFiles.length} cloud file(s) into ${getCourseMeta(ctx.courseId, profile).shortTitle} (0 AI usage)!`);
          }}
        />
      </div>
    </div>
    </FocusTimerProvider>

  );
}
