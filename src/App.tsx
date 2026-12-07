import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  BookOpen,
  Box,
  CalendarCheck,
  FolderArchive,
  FolderKanban,
  Gamepad2,
  GraduationCap,
  Headphones,
  Hospital,
  Layers,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  SlidersHorizontal,
  Stethoscope,
  Sun,
  Trash2,
  X,
  HardDriveDownload,
  WifiOff,
  ShieldAlert,
  Pill,
  Scan,
  Calculator,
  Clock,
} from "lucide-react";
import type {
  AttachmentPayload,
  BodySystemId,
  ChatMessage,
  ClinicalCase,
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
} from "./types";
import { StudyLabView, type StudyLabTab } from "./components/StudyLabView";
import { OfflineHubView } from "./components/OfflineHubView";
import { ECGAnalyzerView } from "./components/ECGAnalyzerView";
import { PharmacologyMatrix } from "./components/PharmacologyMatrix";
import { RadiologyViewer } from "./components/RadiologyViewer";
import { MedicalCalculatorsView } from "./components/MedicalCalculatorsView";
import { AmbossQbankView } from "./components/AmbossQbankView";
import { DifferentialMatrixView } from "./components/DifferentialMatrixView";
import { UWorldExamBuilderView } from "./components/UWorldExamBuilderView";

import {
  DEFAULT_USER_PROFILE,
  INITIAL_CASES,
  INITIAL_COURSE_UPLOADS,
  INITIAL_DECKS,
  INITIAL_EXAMS,
  INITIAL_NOTEBOOK_SOURCES,
  INITIAL_STUDY_TASKS,
  TRACK_LABELS,
  WORKSPACE_PRESETS,
} from "./data/seedData";
import { parseReasoningAndAnswer } from "./utils/streamParser";
import { NotebookWorkspace } from "./components/NotebookWorkspace";
import { CaseOrganizer } from "./components/CaseOrganizer";
import { CoursesHub } from "./components/CoursesHub";
import { AnatomyAtlas3D } from "./components/AnatomyAtlas3D";
import { StudyPlanner } from "./components/StudyPlanner";
import { ActiveRecallStudio } from "./components/ActiveRecallStudio";
import { MedArcade } from "./components/MedArcade";
import { AudioBriefingStudio } from "./components/AudioBriefingStudio";
import { OsceSimulatorView } from "./components/OsceSimulatorView";
import { ClinicalDiagnosticsLab } from "./components/ClinicalDiagnosticsLab";
import {
  INITIAL_WARD_ENCOUNTERS,
  INITIAL_WARD_PROCEDURES,
  INITIAL_WARD_SHIFTS,
  WardLogView,
  type PatientEncounter,
  type ProcedureItem,
  type SavedResearchItem,
  type ShiftEntry,
} from "./components/WardLogView";
import { ResourcesVaultView } from "./components/ResourcesVaultView";
import { ProfileCustomizerModal } from "./components/ProfileCustomizerModal";
import { OfflineIndicator, PWAInstallButton } from "./components/PWAControls";
import { SyncButton } from "./components/SyncButton";
import { AIBridge } from "./components/AIBridge";
import { ClinicalToolkitModal } from "./components/ClinicalToolkitModal";
import { CommandPaletteModal } from "./components/CommandPaletteModal";
import { registerSyncKeys, useCloudSync } from "./hooks/useCloudSync";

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
    /* ignore storage quota errors; IndexedDB & cloud sync keep full payloads */
  }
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

const REMOVED_VIEWS = new Set(["microscope", "media_organizer", "offline_hub"]);

const V7_NEW_VIEWS: WorkspaceView[] = [
  "resources_vault",
  "anatomy",
  "planner",
  "recall",
  "arcade",
  "audio_briefing",
  "osce_sim",
  "diagnostics_lab",
  "ward_log",
  "study_lab",
  "offline_backup",
  "ecg_lab",
  "pharmacology",
  "radiology",
  "calculators",
  "amboss_qbank",
  "differential_matrix",
  "uworld_exam",
];


function mergeMissingViewsOnce(
  views: WorkspaceView[],
  scope: "local" | "cloud"
): WorkspaceView[] {
  const flagKey =
    scope === "local"
      ? "meridian_med_v7_local_migrated"
      : "meridian_med_v7_cloud_migrated";
  const next = views.filter((v): v is WorkspaceView => !REMOVED_VIEWS.has(v as string));
  try {
    if (!localStorage.getItem(flagKey)) {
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
      localStorage.setItem(flagKey, "1");
    }
  } catch {
    /* ignore storage errors */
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
  notebook: "Study Buddy & Studio",
  anatomy: "3D Anatomy Atlas",
  cases: "PBL Clinical Cases",
  courses: "Courses Hub",
  resources_vault: "Resources Vault",
  recall: "Spaced Repetition Recall",
  study_lab: "Study Lab",
  uworld_exam: "UWorld Timed Exam",
  amboss_qbank: "AMBOSS Qbank",
  osce_sim: "OSCE Simulator",
  diagnostics_lab: "Diagnostics Lab",
  ecg_lab: "12-Lead ECG Lab",
  pharmacology: "Pharmacology Matrix",
  radiology: "Radiology Viewer",
  calculators: "Clinical Calculators",
  differential_matrix: "Differential Matrix",
  planner: "Study Planner",
  arcade: "Med Arcade",
  audio_briefing: "Audio Briefings",
  ward_log: "Ward Logbook",
  offline_backup: "Offline & Sync Hub",
};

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
  const regex = /\[MERIDIAN_ACTION:\s*(\{[\s\S]*?\})\s*\]/g;
  let cleanText = text;
  const actions: MeridianUiAction[] = [];
  let match;
  let seq = 0;

  while ((match = regex.exec(text)) !== null) {
    seq += 1;
    try {
      const payload = JSON.parse(match[1]);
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
          courseId: payload.courseId || "badr_core",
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
        const targetView = payload.view as WorkspaceView;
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
    cleanText = cleanText.replace(match[0], "");
  }
  return { cleanText: cleanText.trim(), actions };
}

export default function App() {
  const [darkMode, setDarkMode] = useState<boolean>(() =>
    loadFromStorage(STORAGE_KEYS.theme, false)
  );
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
        if (!views.includes("arcade")) views.push("arcade");
        localStorage.setItem("meridian_med_v3_views_migrated", "1");
      }
    } catch {
      /* ignore storage errors */
    }
    views = mergeMissingViewsOnce(views, "local");
    const safeDefaultView =
      saved.defaultView && !REMOVED_VIEWS.has(saved.defaultView as string)
        ? saved.defaultView
        : DEFAULT_USER_PROFILE.defaultView;
    return {
      ...DEFAULT_USER_PROFILE,
      ...saved,
      visibleViews: views,
      courseOrder:
        Array.isArray(saved.courseOrder) && saved.courseOrder.length === 6
          ? saved.courseOrder
          : DEFAULT_USER_PROFILE.courseOrder,
      defaultView: safeDefaultView,
      notebookLayout: saved.notebookLayout || DEFAULT_USER_PROFILE.notebookLayout,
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
  const [showProfileModal, setShowProfileModal] = useState<boolean>(false);
  const [activeView, setActiveView] = useState<WorkspaceView>(() =>
    profile.defaultView && profile.visibleViews.includes(profile.defaultView)
      ? profile.defaultView
      : profile.visibleViews[0] || "notebook"
  );

  const [track, setTrack] = useState<ExamTrack>(() =>
    normalizeTrack(loadFromStorage(STORAGE_KEYS.track, "uct_clinical"))
  );
  const [mode, setMode] = useState<TutorMode>("synthesis");
  const [thinkingDepth, setThinkingDepth] = useState<ThinkingDepth>("balanced");
  const [systemFocus, setSystemFocus] = useState<BodySystemId>("all");
  const [atlasSystem, setAtlasSystem] = useState<BodySystemId>("all");
  const [atlasStructureJump, setAtlasStructureJump] = useState<{
    structureId: string;
    timestamp: number;
  } | null>(null);
  const [studyLabInitialTab, setStudyLabInitialTab] = useState<StudyLabTab | undefined>(
    undefined
  );
  const [tailoredAtlasContext, setTailoredAtlasContext] =
    useState<TailoredLabContext | null>(null);

  const [cases, setCases] = useState<ClinicalCase[]>(() =>
    loadFromStorage(STORAGE_KEYS.cases, INITIAL_CASES)
  );
  const [courseUploads, setCourseUploads] = useState<CourseUpload[]>(() =>
    loadFromStorage(STORAGE_KEYS.courseUploads, INITIAL_COURSE_UPLOADS)
  );
  const [sources, setSources] = useState<NotebookSource[]>(() =>
    loadFromStorage(STORAGE_KEYS.sources, INITIAL_NOTEBOOK_SOURCES)
  );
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
  const [resourceVault, setResourceVault] = useState<ResourceVaultItem[]>(() =>
    loadFromStorage(STORAGE_KEYS.resourceVault, [])
  );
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
  const [showDisclaimerModal, setShowDisclaimerModal] = useState<boolean>(() =>
    !loadFromStorage<boolean>(STORAGE_KEYS.disclaimerAccepted, false)
  );
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== "undefined" ? navigator.onLine : true
  );

  const [isStreaming, setIsStreaming] = useState(false);
  const [toolkitOpen, setToolkitOpen] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);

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
      }
    };
    window.addEventListener("keydown", onGlobalKeyDown);
    return () => window.removeEventListener("keydown", onGlobalKeyDown);
  }, []);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.quizzes, quizzes);
  }, [quizzes]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.studyStats, studyStats);
  }, [studyStats]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.askLaterQueue, askLaterQueue);
  }, [askLaterQueue]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.teachBackHistory, teachBackHistory);
  }, [teachBackHistory]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.savedMnemonics, savedMnemonics);
  }, [savedMnemonics]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.turboPacks, turboPacks);
  }, [turboPacks]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.smartStudySets, smartStudySets);
  }, [smartStudySets]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.customUWorldBanks, customUWorldBanks);
  }, [customUWorldBanks]);


  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add("dark");
    else root.classList.remove("dark");
    saveToStorage(STORAGE_KEYS.theme, darkMode);
  }, [darkMode]);

  useEffect(() => {
    document.documentElement.setAttribute("data-accent", profile.accentTheme);
    saveToStorage(STORAGE_KEYS.profile, profile);
  }, [profile]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.cases, cases);
  }, [cases]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.courseUploads, courseUploads);
  }, [courseUploads]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.sessions, syncedSessions);
  }, [syncedSessions]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.sources, sources);
  }, [sources]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.tasks, tasks);
  }, [tasks]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.exams, exams);
  }, [exams]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.decks, decks);
  }, [decks]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.weakSpots, weakSpots);
  }, [weakSpots]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.track, track);
  }, [track]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.wardProcedures, wardProcedures);
  }, [wardProcedures]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.wardEncounters, wardEncounters);
  }, [wardEncounters]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.wardShifts, wardShifts);
  }, [wardShifts]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.wardSavedArticles, wardSavedArticles);
  }, [wardSavedArticles]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.resourceVault, resourceVault);
  }, [resourceVault]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.tailoredExams, tailoredExams);
  }, [tailoredExams]);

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
              ? mergeMissingViewsOnce(v.visibleViews as WorkspaceView[], "cloud")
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

  const handleApplyPresetFromSidebar = (presetId: WorkspacePresetId) => {
    if (presetId === "custom") {
      setProfile((p) => ({ ...p, activeWorkspacePreset: "custom" }));
      return;
    }
    const preset = WORKSPACE_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setProfile((p) => ({
      ...p,
      activeWorkspacePreset: preset.id,
      visibleViews: [...preset.visibleViews],
      defaultView: preset.defaultView,
      courseOrder: [...preset.courseOrder],
      tutorPersona: preset.tutorPersona,
    }));
    setTrack(preset.track);
    setActiveView(preset.defaultView);
    setMobileMenuOpen(false);
  };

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

  const handleAddSource = (src: Omit<NotebookSource, "id" | "addedAt">) => {
    setSources((prev) => [
      { ...src, id: `src-${Date.now()}`, addedAt: Date.now() },
      ...prev,
    ]);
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
      let accumulatedRaw = "";
      let capturedThinkingDurationMs: number | undefined;

      try {
        const activeSources = sources
          .filter((s) => s.selected)
          .map((s) => ({ title: s.title, kind: s.kind, content: s.content }));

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

        const response = await fetch("/api/ai/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            messages: currentHistory.map((m) => ({
              role: m.role,
              content: m.content,
              attachment: m.attachment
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
          }),
        });

        if (!response.ok || !response.body) {
          const errPayload = await response.json().catch(() => null);
          throw new Error(
            errPayload?.error || "Unable to reach Meridian Med AI service."
          );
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

            if (event.type === "chunk" && event.text) {
              accumulatedRaw += event.text;
              const parsed = parseReasoningAndAnswer(accumulatedRaw);
              if (
                capturedThinkingDurationMs === undefined &&
                parsed.isReasoningComplete &&
                (parsed.answer.length > 0 || parsed.reasoning.length > 0)
              ) {
                capturedThinkingDurationMs = Math.max(
                  200,
                  Date.now() - thinkingStartedAt
                );
              }
              setSessions((prev) =>
                prev.map((s) =>
                  s.id === activeSession.id
                    ? {
                        ...s,
                        messages: s.messages.map((m) =>
                          m.id === assistantMsgId
                            ? {
                                ...m,
                                reasoning: parsed.reasoning,
                                content: parsed.answer,
                                isReasoningComplete: parsed.isReasoningComplete,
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
            } else if (event.type === "error") {
              throw new Error(event.error || "Stream error occurred.");
            }
          }
        }

        const finalParsed = parseReasoningAndAnswer(accumulatedRaw);
        const rawContent = finalParsed.answer || accumulatedRaw;
        const { cleanText: cleanContent, actions: parsedActions } = processMeridianAction(rawContent, {
          addSource: handleAddSource,
          addUpload: (u) =>
            setCourseUploads((prev) => [
              { ...u, id: `cu-${Date.now()}`, addedAt: Date.now() },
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
                          reasoning: finalParsed.reasoning,
                          content: cleanContent,
                          suggestedActions: parsedActions.length > 0 ? parsedActions : undefined,
                          isReasoningComplete: true,
                          thinkingDurationMs: finalDuration,
                          isStreaming: false,
                        }
                      : m
                  ),
                }
              : s
          )
        );
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Failed to receive response.";
        const errDuration =
          capturedThinkingDurationMs ?? Math.max(200, Date.now() - thinkingStartedAt);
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
      } finally {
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
      exams,
      resourceVault.length,
      quizzes.length,
      customUWorldBanks.length,
      studyStats.currentStreakDays,
    ]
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

  const handleSaveCardsToRecall = (
    title: string,
    specialty: string,
    cards: Array<{
      front: string;
      back: string;
      clinicalPearl: string;
      highYieldTag: string;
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
    setSystemFocus(c.systemTag);
    setActiveView("notebook");
    const objList = c.learningObjectives
      .map((o, idx) => `${idx + 1}. ${o.text} ${o.mastered ? "(Mastered)" : "(To Master)"}`)
      .join("\n");
    handleSendMessage(
      `Walk me through this UCT case using AMBOSS precision:\n\n**${c.title}** (${c.blockWeek})\nVignette: ${c.patientVignette}\n\nLearning Objectives:\n${objList}\n\nConnect the key mechanisms, South African STG management, and highest-yield exam traps.`,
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

  const handleGenerateCardsFromCase = async (c: ClinicalCase) => {
    try {
      const notes = `${c.title}\n${c.patientVignette}\nObjectives:\n${c.learningObjectives
        .map((o) => o.text)
        .join("\n")}\nSlides:\n${c.slideSummaries.join("\n")}\nPearls:\n${c.ambossPearls.join("\n")}`;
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
      if (resp.ok && Array.isArray(data.cards)) {
        handleSaveCardsToRecall(
          data.deckTitle || c.title,
          data.specialty || c.systemTag,
          data.cards
        );
      }
    } catch {
      // ignore silent failure
    }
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
    if (Array.isArray(parsed.sessions) && parsed.sessions.length > 0) {
      setSessions(parsed.sessions);
      setActiveSessionId(parsed.sessions[0].id);
    }
  };


  const navItems = useMemo(() => {
    const map: Record<
      WorkspaceView,
      {
        id: WorkspaceView;
        label: string;
        shortLabel: string;
        icon: React.ComponentType<{ className?: string }>;
        badge?: number;
      }
    > = {
      notebook: {
        id: "notebook",
        label: "Study Notebook",
        shortLabel: "Notebook",
        icon: BookOpen,
      },
      cases: {
        id: "cases",
        label: "Cases & LOs",
        shortLabel: "Cases",
        icon: FolderKanban,
        badge: openCaseObjectiveCount,
      },
      courses: {
        id: "courses",
        label: "Main Courses",
        shortLabel: "Courses",
        icon: GraduationCap,
      },
      resources_vault: {
        id: "resources_vault",
        label: "Resources & Past Papers",
        shortLabel: "Resources",
        icon: FolderArchive,
        badge: resourceVault.length > 0 ? resourceVault.length : undefined,
      },
      anatomy: {
        id: "anatomy",
        label: "3D Anatomy Atlas",
        shortLabel: "3D Atlas",
        icon: Box,
      },
      planner: {
        id: "planner",
        label: "Planner & Tasks",
        shortLabel: "Planner",
        icon: CalendarCheck,
        badge: pendingTaskCount,
      },
      recall: {
        id: "recall",
        label: "Active Recall",
        shortLabel: "Recall",
        icon: Layers,
        badge: dueCardCount,
      },
      arcade: {
        id: "arcade",
        label: "MedArcade & De-Stress",
        shortLabel: "Arcade",
        icon: Gamepad2,
      },
      audio_briefing: {
        id: "audio_briefing",
        label: "Audio Briefings",
        shortLabel: "Briefings",
        icon: Headphones,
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
        label: "Study Lab",
        shortLabel: "Study Lab",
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
      ecg_lab: {
        id: "ecg_lab",
        label: "ECG & Rhythm Lab",
        shortLabel: "ECG Lab",
        icon: Activity,
      },
      pharmacology: {
        id: "pharmacology",
        label: "Pharmacology Matrix",
        shortLabel: "Pharm",
        icon: Pill,
      },
      radiology: {
        id: "radiology",
        label: "Radiology & Imaging Lab",
        shortLabel: "Radiology",
        icon: Scan,
      },
      calculators: {
        id: "calculators",
        label: "Clinical Calculators",
        shortLabel: "Calculators",
        icon: Calculator,
      },
      amboss_qbank: {
        id: "amboss_qbank",
        label: "AMBOSS Qbank Simulator",
        shortLabel: "AMBOSS Qbank",
        icon: BookOpen,
      },
      differential_matrix: {
        id: "differential_matrix",
        label: "Differential Diagnosis Matrix",
        shortLabel: "Differentials",
        icon: Stethoscope,
      },
      uworld_exam: {
        id: "uworld_exam",
        label: "UWorld Qbank & Timed Exam",
        shortLabel: "UWorld Exam",
        icon: Clock,
      },
    };
    return profile.visibleViews.map((id) => map[id]).filter(Boolean);
  }, [
    profile.visibleViews,
    openCaseObjectiveCount,
    pendingTaskCount,
    dueCardCount,
    resourceVault.length,
    weakSpots,
    isOnline,
    askLaterQueue.length,
  ]);


  const studentDisplay = `${profile.salutation ? `${profile.salutation} ` : ""}${profile.preferredName || "Doctor"}`;

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#F3F6FA] dark:bg-[#191B1F] text-[#1F242B] dark:text-[#E5E7EB] p-3 select-none overflow-y-auto">
      {/* Top Fixed Actions */}
      <div className="shrink-0 space-y-3 pb-2 border-b border-[#DDE3EA] dark:border-[#333537]">
        <button
          onClick={handleNewSession}
          className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-[#E4EBF5] dark:bg-[#282A2C] hover:bg-[#D7E1F0] dark:hover:bg-[#333537] text-sm font-medium transition-colors whitespace-nowrap shadow-2xs"
        >
          <Plus className="w-4 h-4 text-[#0B57D0] dark:text-[#A8C7FA]" />
          New Notebook Chat
        </button>

        <div className="px-1">
          <label className="block text-[11px] font-medium text-[#5F6368] dark:text-[#9AA0A6] mb-1">
            Workspace Preset
          </label>
          <select
            value={profile.activeWorkspacePreset || "custom"}
            onChange={(e) =>
              handleApplyPresetFromSidebar(e.target.value as WorkspacePresetId)
            }
            className="w-full px-2.5 py-1.5 rounded-xl border border-[#DDE3EA] dark:border-[#333537] bg-white dark:bg-[#131314] text-xs font-medium cursor-pointer"
          >
            <option value="custom">Custom Layout</option>
            {WORKSPACE_PRESETS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Main Navigation Links */}
      <nav className="shrink-0 mt-3 space-y-1 pb-3 border-b border-[#DDE3EA] dark:border-[#333537]">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              onClick={() => {
                setActiveView(item.id);
                setMobileMenuOpen(false);
              }}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                active
                  ? "bg-[#D3E3FD] dark:bg-[#004A77] text-[#041E49] dark:text-[#C2E7FF] shadow-2xs"
                  : "text-[#444746] dark:text-[#C4C7C5] hover:bg-[#E4EBF5] dark:hover:bg-[#282A2C]"
              }`}
            >
              <span className="flex items-center gap-3">
                <Icon className="w-4 h-4 shrink-0" />
                {item.label}
              </span>
              {item.badge !== undefined && (
                <span className="text-xs font-mono tabular-nums opacity-80">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Scrollable Notebook History Section */}
      <div className="mt-3 flex-1 min-h-[160px] flex flex-col">
        <p className="px-3 mb-1.5 text-xs font-medium text-[#5F6368] dark:text-[#9AA0A6]">
          Notebook History
        </p>
        <div className="space-y-0.5 pr-1">
          {sessions.map((sess) => {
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
                    ? "bg-[#E4EBF5] dark:bg-[#282A2C] font-medium"
                    : "text-[#444746] dark:text-[#C4C7C5] hover:bg-[#E4EBF5]/70 dark:hover:bg-[#282A2C]/60"
                }`}
              >
                <span className="truncate">{sess.title}</span>
                <button
                  onClick={(e) => handleDeleteSession(sess.id, e)}
                  aria-label="Delete session"
                  className="opacity-0 group-hover:opacity-100 p-0.5 text-[#5F6368] hover:text-red-600 shrink-0"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom Footer Actions (Toolkit, AI Bridge, Theme Toggle) */}
      <div className="shrink-0 pt-3 mt-3 border-t border-[#DDE3EA] dark:border-[#333537] space-y-1.5">
        <button
          onClick={() => {
            setToolkitOpen(true);
            setMobileMenuOpen(false);
          }}
          className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-[#444746] dark:text-[#C4C7C5] hover:bg-[#E4EBF5] dark:hover:bg-[#282A2C]"
        >
          <span>Clinical Toolkit &amp; OSCE</span>
        </button>

        <div className="px-1">
          <AIBridge
            sources={sources}
            cases={cases}
            decks={decks}
            tasks={tasks}
            exams={exams}
            studentName={profile.preferredName || "the student"}
            onAddSource={(s) => setSources((prev) => [s, ...prev])}
            onAddDeck={(d) => setDecks((prev) => [d, ...prev])}
          />
        </div>

        <button
          onClick={() => setDarkMode((d) => !d)}
          className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-[#444746] dark:text-[#C4C7C5] hover:bg-[#E4EBF5] dark:hover:bg-[#282A2C]"
        >
          <span className="flex items-center gap-2.5">
            {darkMode ? (
              <Sun className="w-4 h-4" />
            ) : (
              <Moon className="w-4 h-4" />
            )}
            {darkMode ? "Light Appearance" : "Dark Appearance"}
          </span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="h-[100dvh] w-full overflow-hidden flex bg-[#F7F9FC] dark:bg-[#131518] text-[#1F242B] dark:text-[#E5E7EB] print:h-auto print:w-auto print:overflow-visible print:block print:bg-white print:text-black">
      {sidebarOpen && (
        <aside className="hidden md:block w-[260px] shrink-0 h-full border-r border-[#E4E9F1] dark:border-[#26292E] print:hidden">
          {sidebarContent}
        </aside>
      )}

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex print:hidden">
          <div className="w-[270px] h-full shadow-xl relative z-10">
            <button
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close navigation"
              className="absolute top-3 right-3 p-1.5 rounded-lg text-[#444746] dark:text-[#C4C7C5]"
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

      <div className="flex-1 flex flex-col min-w-0 h-full print:h-auto print:overflow-visible print:block">
        {/* Clean Meridian Med Top Bar */}
        <header className="h-14 shrink-0 px-2.5 sm:px-5 flex items-center justify-between gap-2 sm:gap-3 border-b border-[#E6EBF3] dark:border-[#24272C] bg-[#F7F9FC]/90 dark:bg-[#131518]/90 backdrop-blur-md transition-colors print:hidden">
          <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0 shrink">
            <button
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="md:hidden p-1.5 rounded-xl text-[#444746] dark:text-[#C4C7C5] hover:bg-[#F0F4F9] dark:hover:bg-[#282A2C] shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <button
              onClick={() => setSidebarOpen((o) => !o)}
              aria-label={sidebarOpen ? "Collapse sidebar" : "Expand sidebar"}
              className="hidden md:flex p-2 -ml-1 rounded-xl text-[#444746] dark:text-[#C4C7C5] hover:bg-[#F0F4F9] dark:hover:bg-[#282A2C] shrink-0"
            >
              {sidebarOpen ? (
                <PanelLeftClose className="w-4 h-4" />
              ) : (
                <PanelLeftOpen className="w-4 h-4" />
              )}
            </button>

            <span className="inline-flex items-center gap-1.5 sm:gap-2 font-display text-[15px] sm:text-lg font-semibold tracking-tight whitespace-nowrap min-w-0">
              <img
                src="/icon.svg"
                alt="Meridian Med"
                className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg shrink-0"
              />
              <span className="truncate">Meridian Med</span>
            </span>
          </div>

          <nav className="hidden lg:flex items-center gap-4 text-sm font-medium text-[#5F6368] dark:text-[#9AA0A6] min-w-0 overflow-x-auto">
            {navItems.map((item) => (
              <button
                key={item.id}
                onClick={() => setActiveView(item.id)}
                className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeView === item.id
                    ? "border-[#0B57D0] dark:border-[#A8C7FA] text-[#1F1F1F] dark:text-[#E3E3E3]"
                    : "border-transparent hover:text-[#1F1F1F] dark:hover:text-[#E3E3E3]"
                }`}
              >
                {item.shortLabel}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setCommandPaletteOpen(true)}
              title="Command Palette (Ctrl/Cmd + K)"
              className="inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-xl border border-[#DDE3EA] dark:border-[#2E323B] bg-white/80 dark:bg-[#1E2025]/80 hover:bg-[#EEF3FA] dark:hover:bg-[#282A2C] text-xs font-medium text-[#444746] dark:text-[#C4C7C5] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Search className="w-3.5 h-3.5 text-[#0B57D0] dark:text-[#A8C7FA]" />
              <span className="hidden xl:inline">Jump</span>
              <kbd className="hidden sm:inline-block px-1 py-0.2 rounded bg-[#F0F4F9] dark:bg-[#131518] border border-[#DDE3EA] dark:border-[#343842] text-[10px] font-mono">
                ⌘K
              </kbd>
            </button>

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
            />

            <button
              onClick={() => setDarkMode((d) => !d)}
              aria-label={darkMode ? "Switch to light mode" : "Switch to dark mode"}
              className="p-1.5 sm:p-2 rounded-xl text-[#444746] dark:text-[#C4C7C5] hover:bg-[#F0F4F9] dark:hover:bg-[#282A2C] transition-colors shrink-0 cursor-pointer"
            >
              {darkMode ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>

            <button
              onClick={() => setShowProfileModal(true)}
              title="Workspace settings & profile"
              className="inline-flex items-center gap-1.5 px-2 sm:px-3 py-1.5 rounded-xl bg-[#F0F4F9] dark:bg-[#282A2C] hover:bg-[#E4EBF5] dark:hover:bg-[#333537] text-xs font-medium text-[#1F1F1F] dark:text-[#E3E3E3] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#0B57D0] dark:text-[#A8C7FA]" />
              <span className="hidden md:inline max-w-[140px] truncate">{studentDisplay}</span>
            </button>

            <PWAInstallButton />
          </div>
        </header>

        {/* Active View */}
        <main className="flex-1 flex min-h-0 overflow-hidden print:overflow-visible print:block print:h-auto">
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
              notebookLayout={profile.notebookLayout || "three_pane"}
              onNotebookLayoutChange={(layout: NotebookLayoutMode) =>
                setProfile((p) => ({ ...p, notebookLayout: layout }))
              }
              onToggleSource={handleToggleSource}
              onAddSource={handleAddSource}
              onDeleteSource={handleDeleteSource}
              onTogglePinSource={handleTogglePinSource}
              onMoveSource={handleMoveSource}
              onSystemFocusChange={setSystemFocus}
              onModeChange={setMode}
              onTrackChange={setTrack}
              onThinkingDepthChange={setThinkingDepth}
              onSendMessage={handleSendMessage}
              onSaveCardsToRecall={handleSaveCardsToRecall}
              onJumpToAnatomy={(sys) => {
                setAtlasSystem(sys);
                setActiveView("anatomy");
              }}
              onLogWeakSpot={handleLogWeakSpot}
              onTriggerAiAction={handleTriggerAiAction}
            />
          )}

          {activeView === "cases" && (
            <CaseOrganizer
              cases={cases}
              sources={sources}
              track={track}
              profile={profile}
              onAddCases={(newCases) =>
                setCases((prev) => [...newCases, ...prev])
              }
              onToggleObjective={handleToggleCaseObjective}
              onAddObjectiveToCase={handleAddObjectiveToCase}
              onTogglePinCase={handleTogglePinCase}
              onMoveCase={handleMoveCase}
              onDeleteCase={(caseId) =>
                setCases((prev) => prev.filter((c) => c.id !== caseId))
              }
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
          )}

          {activeView === "courses" && (
            <CoursesHub
              profile={profile}
              track={track}
              uploads={courseUploads}
              cases={cases}
              onAddUpload={(u) =>
                setCourseUploads((prev) => [
                  { ...u, id: `cu-${Date.now()}`, addedAt: Date.now() },
                  ...prev,
                ])
              }
              onDeleteUpload={(id) =>
                setCourseUploads((prev) => prev.filter((u) => u.id !== id))
              }
              onAddCases={(newCases) =>
                setCases((prev) => [...newCases, ...prev])
              }
              onOpenCaseInNotebook={handleOpenCaseInNotebook}
              onOpenInAtlas={handleOpenInAtlas}
              onSaveCardsToRecall={handleSaveCardsToRecall}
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
              onToggleDarkMode={() => setDarkMode((d) => !d)}
              onAskStudyBuddy={handleAskStudyBuddyFromAtlas}
              onLogWeakSpot={handleLogWeakSpot}
            />
          )}

          {activeView === "arcade" && (
            <MedArcade
              profile={profile}
              sources={sources}
              cases={cases}
              onLogWeakSpot={handleLogWeakSpot}
            />
          )}

          {activeView === "planner" && (
            <StudyPlanner
              tasks={tasks}
              exams={exams}
              sources={sources}
              track={track}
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
            />
          )}

          {activeView === "recall" && (
            <ActiveRecallStudio
              decks={decks}
              track={track}
              weakSpots={weakSpots}
              onAddDeck={(deck) => setDecks((p) => [deck, ...p])}
              onAddCardToDeck={(deckId, card) =>
                setDecks((p) =>
                  p.map((d) => (d.id === deckId ? { ...d, cards: [card, ...d.cards] } : d))
                )
              }
              onDeleteDeck={(id) =>
                setDecks((p) => p.filter((d) => d.id !== id))
              }
              onRateCard={handleRateCard}
              onAskTutorAboutCard={handleAskTutorAboutCard}
              onResolveWeakSpot={handleResolveWeakSpot}
            />
          )}

          {activeView === "audio_briefing" && (
            <AudioBriefingStudio
              profile={profile}
              sources={sources}
              uploads={courseUploads}
            />
          )}

          {activeView === "osce_sim" && (
            <OsceSimulatorView
              profile={profile}
            />
          )}

          {activeView === "diagnostics_lab" && (
            <ClinicalDiagnosticsLab
              profile={profile}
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
            />
          )}

          {activeView === "resources_vault" && (
            <ResourcesVaultView
              profile={profile}
              track={track}
              items={resourceVault}
              tailoredExams={tailoredExams}
              exams={exams}
              onSaveItems={setResourceVault}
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
            />
          )}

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
              onSaveCardsToRecall={(title, specialty, cards) =>
                handleSaveCardsToRecall(title, specialty, cards, true)
              }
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

          {(activeView === "ecg_lab" ||
            activeView === "pharmacology" ||
            activeView === "radiology" ||
            activeView === "calculators" ||
            activeView === "amboss_qbank" ||
            activeView === "differential_matrix" ||
            activeView === "uworld_exam") && (
            <div className="flex-1 h-full w-full min-h-0 overflow-y-auto overscroll-y-contain pb-24 sm:pb-8">
              {activeView === "ecg_lab" && <ECGAnalyzerView />}
              {activeView === "pharmacology" && <PharmacologyMatrix />}
              {activeView === "radiology" && <RadiologyViewer />}
              {activeView === "calculators" && <MedicalCalculatorsView />}
              {activeView === "amboss_qbank" && <AmbossQbankView />}
              {activeView === "differential_matrix" && <DifferentialMatrixView />}
              {activeView === "uworld_exam" && (
                <UWorldExamBuilderView
                  customBanks={customUWorldBanks}
                  onSaveCustomBanks={setCustomUWorldBanks}
                />
              )}
            </div>
          )}
        </main>
      </div>

      {/* Medical Study-Aid Educational Notice Modal */}
      {showDisclaimerModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-[#1E1F20] rounded-3xl border border-[#DDE3EA] dark:border-[#333537] p-6 max-w-md w-full shadow-2xl space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <ShieldAlert className="w-6 h-6" />
            </div>

            <div>
              <h2 className="text-base font-bold text-[#1F1F1F] dark:text-[#E3E3E3]">
                Medical Study-Aid & Educational Notice
              </h2>
              <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6] mt-1 leading-relaxed">
                Meridian Med is an interactive, high-yield study companion built for medical students and registrars. It does not provide real-world clinical advice.
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-[#F8FAFD] dark:bg-[#14161B] border border-[#E2E7F0] dark:border-[#2C303C] text-xs space-y-2 text-[#444746] dark:text-[#C4C7C5]">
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
              className="w-full py-3 rounded-xl bg-[#0B57D0] hover:bg-[#0842a0] text-white text-xs font-bold transition-all shadow-sm"
            >
              I Understand & Agree · Continue to Workspace
            </button>
          </div>
        </div>
      )}

      {showProfileModal && (
        <ProfileCustomizerModal
          profile={profile}
          track={track}
          darkMode={darkMode}
          onToggleDarkMode={() => setDarkMode((d) => !d)}
          onUpdateProfile={setProfile}
          onUpdateTrack={setTrack}
          onExportWorkspace={handleExportWorkspace}
          onImportWorkspace={handleImportWorkspace}
          onClose={() => setShowProfileModal(false)}
        />
      )}

      <ClinicalToolkitModal
        isOpen={toolkitOpen}
        onClose={() => setToolkitOpen(false)}
        decks={decks}
        profile={profile}
      />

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
        onToggleDarkMode={() => setDarkMode((d) => !d)}
        onOpenToolkit={() => setToolkitOpen(true)}
        onOpenProfile={() => setShowProfileModal(true)}
        onChangeTrack={(t) => setTrack(t)}
      />

      <div className="print:hidden">
        <OfflineIndicator />
      </div>
    </div>

  );
}
