import React, { useState, useEffect } from "react";
import {
  Wifi,
  WifiOff,
  HardDriveDownload,
  ShieldCheck,
  Download,
  RefreshCw,
  CheckCircle2,
  Clock,
  Layers,
  HelpCircle,
  FolderKanban,
  FileText,
  Box,
  Trash2,
  Loader2,
  Database,
  Play,
  ChevronRight,
  RotateCcw,
  Plus,
  Stethoscope,
  Activity,
  FlaskConical,
  BookOpen,
  Search,
} from "lucide-react";
import type { AskLaterItem, NotebookSource, SavedQuiz, StudyStats } from "../types";
import { FileDropzone } from "./FileDropzone";
import { getOfflineAtlasCacheSummary, putCachedGlb } from "../utils/anatomyModelLoader";
import { forceCheckAndApplyAppUpdate } from "../utils/pwaUpdater";

interface OfflineHubViewProps {
  isOnline: boolean;
  quizzes: SavedQuiz[];
  onSaveQuiz: (q: SavedQuiz) => void;
  studyStats: StudyStats;
  askLaterQueue: AskLaterItem[];
  onClearQueue: () => void;
  onRemoveQueueItem: (id: string) => void;
  onProcessQueue: () => Promise<void>;
  onQueueAskLater?: (item: Omit<AskLaterItem, "id" | "queuedAt" | "status">) => void;
  onAddOfflineSource?: (src: Omit<NotebookSource, "id" | "addedAt">) => void;
  onExportWorkspace: () => void;
  onImportWorkspace: (jsonText: string) => void;
  flashcardsCount: number;
  casesCount: number;
  sourcesCount: number;
  teachBackCount?: number;
  mnemonicsCount?: number;
  turboPacksCount?: number;
  smartSetsCount?: number;
  syncStatus?: string;
  lastSyncedAt?: number | null;
}

const OFFLINE_EMERGENCY_PROTOCOLS = [
  {
    title: "Severe Hyperkalemia (K⁺ ≥ 6.5 or ECG changes)",
    badge: "Immediate",
    steps: [
      "1. Membrane stabilization: Calcium gluconate 10% 10 mL IV over 2–5 min (repeat if peaked T/QRS persists).",
      "2. Intracellular shift: Regular insulin 10 IU IV + Dextrose 50% 50 mL IV (monitor CBG); add Salbutamol 10–20 mg nebulized.",
      "3. Elimination: Furosemide IV if urine output preserved, cation-exchange binder, or urgent hemodialysis if anuric/refractory.",
    ],
  },
  {
    title: "DKA Initial Resuscitation (SA Adult Protocol)",
    badge: "Acute",
    steps: [
      "1. Fluids first: 0.9% NaCl 1 L over 1 hr, then 500–1000 mL/hr based on hydration & BP.",
      "2. Check K⁺ BEFORE insulin: if K⁺ < 3.3 mmol/L, replace KCl before starting insulin; if 3.3–5.2, add 20–40 mmol KCl/L.",
      "3. Fixed-rate IV regular insulin 0.1 IU/kg/hr; switch to Dextrose 5% + NaCl when glucose < 14 mmol/L until anion gap closes.",
    ],
  },
  {
    title: "Anaphylaxis",
    badge: "Stat IM",
    steps: [
      "1. Adrenaline (epinephrine) 1:1000 — 0.5 mg IM (0.5 mL) anterolateral mid-thigh (0.01 mg/kg in children, max 0.5 mg). Repeat q5–15 min.",
      "2. Supine + leg elevation, high-flow O₂, 0.9% NaCl 1–2 L IV rapid bolus for hypotension.",
      "3. Adjuncts ONLY after adrenaline: Hydrocortisone 200 mg IV + Promethazine/Cetirizine + Salbutamol neb for bronchospasm.",
    ],
  },
  {
    title: "Status Epilepticus (> 5 min)",
    badge: "Time-Critical",
    steps: [
      "1. ABC + check finger-prick glucose immediately (give Thiamine 100 mg + Dextrose 50% 50 mL if hypoglycemic).",
      "2. 0–5 min: Lorazepam 4 mg IV slow (or Midazolam 10 mg IM/buccal if no IV); repeat once after 5 min.",
      "3. 10–20 min: Phenytoin 20 mg/kg IV (max 50 mg/min) OR Valproate 40 mg/kg OR Levetiracetam 60 mg/kg.",
    ],
  },
  {
    title: "Sepsis Hour-1 Bundle",
    badge: "Hour-1",
    steps: [
      "1. Measure serum lactate (re-measure if > 2 mmol/L).",
      "2. Obtain blood cultures (≥ 2 sets) + site cultures BEFORE antibiotics (do not delay > 45 min).",
      "3. Broad-spectrum IV antibiotics + 30 mL/kg crystalloid bolus for hypotension or lactate ≥ 4 mmol/L; Norepinephrine if MAP < 65 mmHg.",
    ],
  },
];

const OFFLINE_NHLS_CUTOFFS = [
  { group: "Electrolytes & Renal (SI)", rows: [
    ["Na⁺", "136 – 145 mmol/L", "Hyponatremia < 135; severe < 120"],
    ["K⁺", "3.5 – 5.1 mmol/L", "Critical < 2.5 or > 6.5 mmol/L"],
    ["Urea / Creatinine", "2.1–7.1 mmol/L · 64–104 µmol/L (M)", "AKIN Stage 1: ≥ 26.5 µmol/L or 1.5× baseline"],
    ["Corrected Ca²⁺", "2.15 – 2.50 mmol/L", "Ca + 0.02 × (40 − Albumin g/L)"],
    ["Anion Gap", "8 – 16 mmol/L", "Na⁺ − (Cl⁻ + HCO₃⁻)"],
  ]},
  { group: "ABG & Acid-Base", rows: [
    ["pH", "7.35 – 7.45", "< 7.20 severe acidemia"],
    ["PaCO₂", "4.7 – 6.0 kPa (35–45 mmHg)", "Winter's formula: 1.5 × HCO₃⁻ + 8 (±2) mmHg"],
    ["HCO₃⁻", "22 – 26 mmol/L", "Lactate normal < 2.0 mmol/L"],
    ["PaO₂ (room air)", "10.5 – 13.5 kPa (80–100 mmHg)", "Hypoxemia < 8.0 kPa (< 60 mmHg)"],
  ]},
  { group: "FBC, Liver & Cardiac", rows: [
    ["Hemoglobin", "13.0–17.0 g/dL (M) · 12.0–15.0 (F)", "Transfuse threshold typically < 7.0 g/dL"],
    ["Platelets / WCC", "150–400 ×10⁹/L · 4.0–11.0 ×10⁹/L", "Neutropenic fever: ANC < 0.5 + temp ≥ 38.0°C"],
    ["ALT / AST / ALP", "< 40 U/L · < 40 U/L · 40–130 U/L", "AST:ALT > 2:1 suggests alcoholic hepatitis"],
    ["INR", "0.8 – 1.2 (Therapeutic 2.0–3.0)", "Acute liver failure: INR ≥ 1.5 + encephalopathy"],
  ]},
];

export const OfflineHubView: React.FC<OfflineHubViewProps> = ({
  isOnline,
  quizzes,
  onSaveQuiz,
  studyStats,
  askLaterQueue,
  onClearQueue,
  onRemoveQueueItem,
  onProcessQueue,
  onQueueAskLater,
  onAddOfflineSource,
  onExportWorkspace,
  onImportWorkspace,
  flashcardsCount,
  casesCount,
  sourcesCount,
  teachBackCount = 0,
  mnemonicsCount = 0,
  turboPacksCount = 0,
  smartSetsCount = 0,
  syncStatus,
  lastSyncedAt,
}) => {
  const [isPersisted, setIsPersisted] = useState<boolean | null>(null);
  const [persistChecking, setPersistChecking] = useState(false);
  const [storageEstimate, setStorageEstimate] = useState<{ usageMb: number; quotaMb: number } | null>(null);
  const [isDownloadingAnatomy, setIsDownloadingAnatomy] = useState(false);
  const [anatomyDownloadStatus, setAnatomyDownloadStatus] = useState<string | null>(null);
  const [atlasCacheInfo, setAtlasCacheInfo] = useState<{
    cachedPacks: number;
    totalPacks: number;
    cachedBytes: number;
  }>({ cachedPacks: 0, totalPacks: 0, cachedBytes: 0 });
  const [isProcessingQueue, setIsProcessingQueue] = useState(false);
  const [restoreStatus, setRestoreStatus] = useState<string | null>(null);
  const [checkingUpdate, setCheckingUpdate] = useState(false);

  // Offline Quiz Runner state
  const [activeQuizId, setActiveQuizId] = useState<string | null>(null);
  const [quizQuestionIdx, setQuizQuestionIdx] = useState(0);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});
  const [quizCompleted, setQuizCompleted] = useState(false);
  const [retryQuestionIds, setRetryQuestionIds] = useState<string[] | null>(null);

  // Offline Queue / Note Composer state
  const [composerTab, setComposerTab] = useState<"queue" | "note">("queue");
  const [queueType, setQueueType] = useState<"quiz" | "mnemonic" | "teach_back">("quiz");
  const [queueTopic, setQueueTopic] = useState("");
  const [queueExtra, setQueueExtra] = useState("");
  const [noteTitle, setNoteTitle] = useState("");
  const [noteBody, setNoteBody] = useState("");
  const [captureFeedback, setCaptureFeedback] = useState<string | null>(null);

  // Offline Clinical Reference Drawer state
  const [refTab, setRefTab] = useState<"emergencies" | "labs" | "gcs">("emergencies");
  const [refSearch, setRefSearch] = useState("");

  const refreshAtlasCacheInfo = () => {
    void getOfflineAtlasCacheSummary().then(setAtlasCacheInfo).catch(() => {});
  };

  useEffect(() => {
    if (navigator.storage && navigator.storage.persisted) {
      navigator.storage.persisted().then(setIsPersisted).catch(() => setIsPersisted(false));
    }
    if (navigator.storage && navigator.storage.estimate) {
      navigator.storage
        .estimate()
        .then((est) => {
          if (typeof est.usage === "number" && typeof est.quota === "number" && est.quota > 0) {
            setStorageEstimate({
              usageMb: est.usage / (1024 * 1024),
              quotaMb: est.quota / (1024 * 1024),
            });
          }
        })
        .catch(() => {});
    }
    refreshAtlasCacheInfo();
  }, []);

  const handleRequestPersistence = async () => {
    if (!navigator.storage || !navigator.storage.persist) return;
    setPersistChecking(true);
    try {
      const granted = await navigator.storage.persist();
      setIsPersisted(granted);
    } catch {
      setIsPersisted(false);
    } finally {
      setPersistChecking(false);
    }
  };

  const handleDownloadAnatomyOffline = async () => {
    setIsDownloadingAnatomy(true);
    setAnatomyDownloadStatus("Pre-caching 3D geometry and anatomy atlas...");
    try {
      if ("caches" in window) {
        const appCache = await caches.open("meridian-anatomy-atlas-v1");
        const modelCache = await caches.open("anatomy-models-cache");
        try {
          await appCache.addAll(["/", "/index.html"]);
        } catch {
          // ignore single url fetch error
        }

        const manifestResp = await fetch("/models/manifest.json", { cache: "no-store" }).catch(() => null);
        if (manifestResp?.ok) {
          await modelCache.put("/models/manifest.json", manifestResp.clone());
          const manifest = await manifestResp.json();
          const version = manifest.version || "1.2.0";
          const packs: Array<{ id: string; url: string; label?: string }> = Array.isArray(manifest.packs)
            ? manifest.packs
            : [];
          for (let i = 0; i < packs.length; i++) {
            const p = packs[i];
            setAnatomyDownloadStatus(`Caching 3D pack ${i + 1}/${packs.length}: ${p.label || p.url}...`);
            const r = await fetch(p.url);
            if (r.ok) {
              await modelCache.put(p.url, r.clone());
              const buf = await r.arrayBuffer();
              await putCachedGlb(`${version}:${p.id}:${p.url}`, buf);
            }
          }
        }

        for (const f of ["draco_decoder.wasm", "draco_decoder.js", "draco_wasm_wrapper.js"]) {
          const r = await fetch(`/draco/${f}`).catch(() => null);
          if (r?.ok) {
            await appCache.put(`/draco/${f}`, r.clone());
          }
        }
      }
      localStorage.setItem("meridian_anatomy_offline_cached", "true");
      refreshAtlasCacheInfo();
      setAnatomyDownloadStatus("Complete: All 3D GLB packs & Draco decoders are saved locally for offline study.");
    } catch (err: any) {
      setAnatomyDownloadStatus("Error pre-caching 3D atlas: " + (err.message || "Unknown"));
    } finally {
      setIsDownloadingAnatomy(false);
    }
  };

  const handleRunQueue = async () => {
    setIsProcessingQueue(true);
    try {
      await onProcessQueue();
    } finally {
      setIsProcessingQueue(false);
    }
  };

  const activeQuiz = quizzes.find((q) => q.id === activeQuizId) || null;
  const activeQuizQuestions =
    activeQuiz && retryQuestionIds && retryQuestionIds.length > 0
      ? activeQuiz.questions.filter((q) => retryQuestionIds.includes(q.id))
      : activeQuiz?.questions || [];
  const activeQuestion = activeQuizQuestions[quizQuestionIdx] || null;

  const startOfflineQuiz = (quiz: SavedQuiz, subsetIds: string[] | null = null) => {
    setActiveQuizId(quiz.id);
    setRetryQuestionIds(subsetIds);
    setQuizQuestionIdx(0);
    setQuizAnswers({});
    setQuizCompleted(false);
  };

  const handleSelectOfflineAnswer = (questionId: string, optionIdx: number) => {
    if (quizAnswers[questionId] !== undefined) return;
    setQuizAnswers((prev) => ({ ...prev, [questionId]: optionIdx }));
  };

  const handleFinishOfflineQuiz = () => {
    if (!activeQuiz) return;
    const earned = activeQuizQuestions.reduce(
      (sum, q) => sum + (quizAnswers[q.id] === q.correctIndex ? 1 : 0),
      0
    );
    const total = activeQuizQuestions.length;
    const prevEarned = activeQuiz.bestScore?.earned ?? -1;
    if (!retryQuestionIds && earned >= prevEarned) {
      onSaveQuiz({
        ...activeQuiz,
        bestScore: { earned, total, attemptedAt: Date.now() },
      });
    }
    setQuizCompleted(true);
  };

  const handleSubmitQueueItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onQueueAskLater || !queueTopic.trim()) return;
    const payload =
      queueType === "quiz"
        ? { topic: queueTopic.trim(), count: 5, difficulty: "standard" }
        : queueType === "mnemonic"
        ? { topic: queueTopic.trim(), details: queueExtra.trim() }
        : { topic: queueTopic.trim(), studentExplanation: queueExtra.trim() || queueTopic.trim() };

    onQueueAskLater({ type: queueType, payload });
    setQueueTopic("");
    setQueueExtra("");
    setCaptureFeedback(
      isOnline
        ? "Queued in Ask-Later Queue. Click Process Queue Now to generate immediately."
        : "Saved offline. Will auto-generate as soon as internet reconnects."
    );
    window.setTimeout(() => setCaptureFeedback(null), 4000);
  };

  const handleSaveOfflineNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onAddOfflineSource || !noteTitle.trim() || !noteBody.trim()) return;
    onAddOfflineSource({
      title: noteTitle.trim(),
      content: noteBody.trim(),
      kind: "lecture_notes",
      systemTag: "all",
      selected: true,
    });
    setNoteTitle("");
    setNoteBody("");
    setCaptureFeedback("Saved straight into Notebook Sources locally — ready offline & for AI synthesis.");
    window.setTimeout(() => setCaptureFeedback(null), 4000);
  };

  return (
    <div className="flex-1 flex flex-col h-full bg-[var(--bg-canvas)] text-[var(--text-primary)] overflow-y-auto p-4 sm:p-6 pb-24 sm:pb-10">
      <div className="max-w-5xl mx-auto w-full space-y-6">
        {/* Top Header */}
        <div className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-6 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div
                className={`w-12 h-12 rounded-2xl flex items-center justify-center font-bold text-white shadow-sm ${
                  isOnline
                    ? "bg-gradient-to-tr from-emerald-600 to-teal-500"
                    : "bg-gradient-to-tr from-amber-600 to-orange-500"
                }`}
              >
                {isOnline ? <Wifi className="w-6 h-6" /> : <WifiOff className="w-6 h-6" />}
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-lg font-bold">Offline & Sync Hub</h1>
                  <span
                    className={`text-xs font-semibold ${
                      isOnline
                        ? "text-emerald-700 dark:text-emerald-300"
                        : "text-amber-700 dark:text-amber-300"
                    }`}
                  >
                    · {isOnline ? (syncStatus === "synced" ? "Online & Cloud Synced" : "Online Ready") : "Offline Mode Active"}
                  </span>
                  {lastSyncedAt && (
                    <span className="text-xs text-[var(--text-muted)] tabular-nums">
                      · Last sync {new Date(lastSyncedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                    </span>
                  )}
                </div>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  {isOnline
                    ? "Notes, flashcards, quizzes, teach-back evaluations, mnemonics, and focus stats sync across signed-in devices."
                    : "Zero-signal mode active. Run saved quizzes, inspect cached 3D anatomy, capture notes, or open SA emergency cards offline."}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={async () => {
                  setCheckingUpdate(true);
                  await forceCheckAndApplyAppUpdate();
                  setCheckingUpdate(false);
                }}
                disabled={!isOnline || checkingUpdate}
                title="Clear cached app shell and pull the newest deployed version"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border border-[var(--border-dim)] hover:bg-[var(--bg-elevated)] disabled:opacity-50 transition-all whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 text-[var(--color-accent)] ${checkingUpdate ? "animate-spin" : ""}`} />
                {checkingUpdate ? "Updating..." : "Refresh App Update"}
              </button>
              <button
                type="button"
                onClick={handleRequestPersistence}
                disabled={isPersisted === true || persistChecking}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all whitespace-nowrap shrink-0 ${
                  isPersisted
                    ? "border-emerald-300 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300 cursor-default"
                    : "border-[var(--border-dim)] hover:bg-[var(--bg-elevated)] cursor-pointer"
                }`}
              >
                <ShieldCheck className={`w-4 h-4 ${isPersisted ? "text-emerald-600 dark:text-emerald-400" : ""}`} />
                {isPersisted ? "Storage Protected" : persistChecking ? "Checking..." : "Protect Local Storage"}
              </button>
            </div>
          </div>

          {storageEstimate && (
            <div className="pt-3 border-t border-[var(--border-dim)] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
              <span>
                Local Device Storage Used: <strong className="text-[var(--text-primary)] tabular-nums">{storageEstimate.usageMb.toFixed(1)} MB</strong> of{" "}
                <span className="tabular-nums">{storageEstimate.quotaMb >= 1024 ? `${(storageEstimate.quotaMb / 1024).toFixed(1)} GB` : `${storageEstimate.quotaMb.toFixed(0)} MB`}</span> available
              </span>
              <div className="w-full sm:w-52 h-2 rounded-full bg-[var(--bg-elevated)] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[var(--color-accent)] transition-all"
                  style={{
                    width: `${Math.min(100, Math.max(2, (storageEstimate.usageMb / storageEstimate.quotaMb) * 100))}%`,
                  }}
                />
              </div>
            </div>
          )}
        </div>

        {/* 2-Column: Offline Checklist & 3D Atlas Download */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-6 shadow-sm space-y-4">
            <h2 className="text-sm font-bold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              Offline Readiness Checklist
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Synced study tools stored on this device for reliable offline ward and library revision.
            </p>

            <div className="space-y-2.5 pt-1">
              {[
                {
                  label: "3D Anatomy Atlas Packs",
                  desc:
                    atlasCacheInfo.totalPacks > 0
                      ? `${atlasCacheInfo.cachedPacks}/${atlasCacheInfo.totalPacks} GLB packs cached (${(
                          atlasCacheInfo.cachedBytes /
                          (1024 * 1024)
                        ).toFixed(1)} MB)`
                      : "Pre-cache all male & female Z-Anatomy packs for offline use",
                  icon: Box,
                  status:
                    atlasCacheInfo.totalPacks > 0 &&
                    atlasCacheInfo.cachedPacks >= atlasCacheInfo.totalPacks
                      ? "All Cached"
                      : `${atlasCacheInfo.cachedPacks}/${atlasCacheInfo.totalPacks || 8}`,
                  ready: atlasCacheInfo.cachedPacks > 0,
                },
                {
                  label: "Flashcard Decks & Active Recall",
                  desc: `${flashcardsCount} flashcards stored locally for spaced repetition`,
                  icon: Layers,
                  status: `${flashcardsCount} Cards`,
                  ready: flashcardsCount > 0,
                },
                {
                  label: "Study Lab Quizzes, Packs & Smart Loops",
                  desc: `${quizzes.length} quizzes · ${turboPacksCount} packs · ${smartSetsCount} loops · ${teachBackCount} teach-backs · ${mnemonicsCount} mnemonics · ${studyStats.currentStreakDays}d streak`,
                  icon: HelpCircle,
                  status: `${quizzes.length + turboPacksCount + smartSetsCount + teachBackCount + mnemonicsCount} Saved`,
                  ready: quizzes.length > 0 || turboPacksCount > 0 || smartSetsCount > 0 || teachBackCount > 0 || mnemonicsCount > 0,
                },
                {
                  label: "Clinical Cases & Learning Objectives",
                  desc: `${casesCount} cases with patient vignettes & management plans`,
                  icon: FolderKanban,
                  status: `${casesCount} Cases`,
                  ready: casesCount > 0,
                },
                {
                  label: "Lecture Handouts & Sources",
                  desc: `${sourcesCount} reference documents indexed in local storage`,
                  icon: FileText,
                  status: `${sourcesCount} Docs`,
                  ready: sourcesCount > 0,
                },
              ].map((item, idx) => {
                const Icon = item.icon;
                return (
                  <div
                    key={idx}
                    className="p-3 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Icon className="w-4 h-4 text-[var(--color-accent)] shrink-0" />
                      <div className="min-w-0">
                        <span className="font-semibold block truncate">{item.label}</span>
                        <span className="text-[11px] text-[var(--text-muted)] block truncate">
                          {item.desc}
                        </span>
                      </div>
                    </div>
                    <span
                      className={`text-xs font-semibold tabular-nums whitespace-nowrap shrink-0 ${
                        item.ready
                          ? "text-emerald-700 dark:text-emerald-300"
                          : "text-amber-700 dark:text-amber-300"
                      }`}
                    >
                      {item.status}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 3D Anatomy Atlas Offline Download Card */}
          <div className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-6 shadow-sm space-y-4 flex flex-col justify-between">
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Box className="w-5 h-5 text-[var(--color-accent)]" />
                <h2 className="text-sm font-bold">Download Anatomy for Offline</h2>
              </div>
              <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                Save all Z-Anatomy 3D GLB system packs, Draco WebAssembly decoders, and dimorphic female pelvic models directly to IndexedDB and CacheStorage so 3D dissection works with zero mobile data.
              </p>

              <div className="p-3.5 rounded-xl bg-[var(--color-accent-soft)] border border-[var(--color-accent)]/30 text-xs space-y-1.5">
                <div className="font-semibold text-[var(--color-accent)] flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[var(--color-accent)]" />
                  Full Z-Anatomy GLB + Pelvic Atlas (~12 MB)
                </div>
                <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                  {atlasCacheInfo.totalPacks > 0
                    ? `Currently cached on this device: ${atlasCacheInfo.cachedPacks} of ${atlasCacheInfo.totalPacks} packs (${(
                        atlasCacheInfo.cachedBytes /
                        (1024 * 1024)
                      ).toFixed(1)} MB).`
                    : "Includes skeletal, muscular, cardiovascular, nervous, respiratory, digestive, renal, and reproductive models."}
                </p>
              </div>
            </div>

            <div className="space-y-2 pt-2">
              <button
                type="button"
                onClick={handleDownloadAnatomyOffline}
                disabled={isDownloadingAnatomy}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[var(--color-accent)] hover:brightness-110 text-white text-xs font-semibold shadow-sm transition-all disabled:opacity-50 cursor-pointer"
              >
                {isDownloadingAnatomy ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Pre-Caching 3D Atlas...
                  </>
                ) : (
                  <>
                    <HardDriveDownload className="w-4 h-4" />
                    Download Anatomy for Offline
                  </>
                )}
              </button>

              {anatomyDownloadStatus && (
                <p className="text-xs text-center text-emerald-700 dark:text-emerald-300 font-medium">
                  {anatomyDownloadStatus}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Interactive Offline Quiz Player */}
        <div className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-6 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[var(--border-dim)] pb-4">
            <div>
              <h2 className="text-sm font-bold flex items-center gap-2">
                <Play className="w-4 h-4 text-[var(--color-accent)]" />
                Offline Quiz Runner (Zero-Network Practice)
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Practice any saved Study Lab quiz completely offline with instant rationale, distractor breakdowns, and score tracking.
              </p>
            </div>
            {activeQuiz && (
              <button
                type="button"
                onClick={() => setActiveQuizId(null)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--border-dim)] text-xs font-medium hover:bg-[var(--bg-elevated)] cursor-pointer self-start"
              >
                All Saved Quizzes ({quizzes.length})
              </button>
            )}
          </div>

          {!activeQuiz ? (
            quizzes.length === 0 ? (
              <div className="p-6 text-center text-xs text-[var(--text-muted)] border border-dashed border-[var(--border-dim)] rounded-xl">
                No saved quizzes cached yet. Generate quizzes in Study Lab while online (or queue one below) and they will appear here for offline practice.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {quizzes.map((q) => (
                  <div
                    key={q.id}
                    className="p-4 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
                        <span className="font-semibold uppercase tracking-wide">{q.difficulty.replace("_", " ")}</span>
                        <span>{q.questions.length} Qs</span>
                      </div>
                      <h3 className="text-xs font-bold mt-1 line-clamp-2">{q.title}</h3>
                      <p className="text-[11px] text-[var(--text-muted)] mt-0.5 truncate">{q.topic}</p>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border-dim)]">
                      <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300 tabular-nums">
                        {q.bestScore ? `Best: ${q.bestScore.earned}/${q.bestScore.total}` : "Not attempted"}
                      </span>
                      <button
                        type="button"
                        onClick={() => startOfflineQuiz(q)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[var(--color-accent)] hover:brightness-110 text-white text-[11px] font-semibold cursor-pointer"
                      >
                        <Play className="w-3 h-3" />
                        Practice
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : quizCompleted ? (
            (() => {
              const missedQs = activeQuizQuestions.filter(
                (q) => quizAnswers[q.id] !== q.correctIndex
              );
              const scoreCount = activeQuizQuestions.length - missedQs.length;
              return (
                <div className="p-6 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] text-center space-y-3">
                  <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto" />
                  <h3 className="text-base font-bold">
                    {activeQuiz.title} — {retryQuestionIds ? "Missed Questions Review Complete" : "Offline Block Complete"}
                  </h3>
                  <p className="text-sm text-[var(--text-muted)]">
                    Score:{" "}
                    <strong className="text-[var(--text-primary)] tabular-nums">
                      {scoreCount} / {activeQuizQuestions.length}
                    </strong>{" "}
                    saved locally to your device.
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                    {missedQs.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          startOfflineQuiz(
                            activeQuiz,
                            missedQs.map((q) => q.id)
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 text-white text-xs font-semibold cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Retry Incorrect ({missedQs.length})
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => startOfflineQuiz(activeQuiz, null)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--color-accent)] text-white text-xs font-semibold cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Retry Full Quiz
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveQuizId(null)}
                      className="px-4 py-2 rounded-xl border border-[var(--border-dim)] text-xs font-medium cursor-pointer"
                    >
                      Back to Quiz List
                    </button>
                  </div>
                </div>
              );
            })()
          ) : activeQuestion ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                <span className="font-semibold text-[var(--color-accent)] tabular-nums">
                  Question {quizQuestionIdx + 1} of {activeQuizQuestions.length} · {activeQuestion.topicTag}
                </span>
                <span>{retryQuestionIds ? "Incorrect Drill · Offline" : "Offline Mode"}</span>
              </div>

              <div className="p-4 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] text-xs sm:text-sm leading-relaxed">
                {activeQuestion.stem}
              </div>

              <div className="space-y-2">
                {activeQuestion.options.map((opt, idx) => {
                  const chosen = quizAnswers[activeQuestion.id];
                  const answered = chosen !== undefined;
                  const isCorrect = idx === activeQuestion.correctIndex;
                  const isSelected = chosen === idx;
                  let cls = "border-[var(--border-dim)] bg-[var(--bg-surface)] hover:border-[var(--color-accent)]";
                  if (answered) {
                    if (isCorrect) cls = "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200";
                    else if (isSelected) cls = "border-rose-500 bg-rose-50 dark:bg-rose-950/30 text-rose-900 dark:text-rose-200";
                  }
                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={answered}
                      onClick={() => handleSelectOfflineAnswer(activeQuestion.id, idx)}
                      className={`w-full text-left p-3 rounded-xl border text-xs transition-all flex items-start gap-2.5 cursor-pointer disabled:cursor-default ${cls}`}
                    >
                      <span className="font-bold shrink-0">{String.fromCharCode(65 + idx)}.</span>
                      <span>{opt}</span>
                    </button>
                  );
                })}
              </div>

              {quizAnswers[activeQuestion.id] !== undefined && (
                <div className="p-4 rounded-xl border border-[var(--color-accent)]/30 bg-[var(--color-accent-soft)] space-y-2 text-xs">
                  <p className="font-bold text-[var(--color-accent)]">Rationale</p>
                  <p className="leading-relaxed">{activeQuestion.explanation}</p>
                  {activeQuestion.clinicalPearl && (
                    <p className="text-[11px] font-medium text-amber-800 dark:text-amber-300 pt-1">
                      Pearl: {activeQuestion.clinicalPearl}
                    </p>
                  )}
                </div>
              )}

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  disabled={quizQuestionIdx === 0}
                  onClick={() => setQuizQuestionIdx((i) => Math.max(0, i - 1))}
                  className="px-3.5 py-2 rounded-xl border border-[var(--border-dim)] text-xs font-medium disabled:opacity-40 cursor-pointer"
                >
                  Previous
                </button>
                {quizQuestionIdx < activeQuizQuestions.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => setQuizQuestionIdx((i) => i + 1)}
                    className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-[var(--color-accent)] text-white text-xs font-semibold cursor-pointer"
                  >
                    Next Question
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleFinishOfflineQuiz}
                    className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    Finish & Save Score
                  </button>
                )}
              </div>
            </div>
          ) : null}
        </div>

        {/* Zero-Signal Clinical Reference Cards (SA STG + NHLS Cutoffs + GCS) */}
        <div className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-6 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--border-dim)] pb-4">
            <div>
              <h2 className="text-sm font-bold flex items-center gap-2">
                <Stethoscope className="w-4 h-4 text-[var(--color-accent)]" />
                Zero-Signal Ward Pocket Reference
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Instant offline access to SA STG acute protocols, NHLS SI reference ranges, and GCS/shock scoring.
              </p>
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              {[
                { id: "emergencies" as const, label: "Emergencies", icon: Activity },
                { id: "labs" as const, label: "NHLS SI Labs", icon: FlaskConical },
                { id: "gcs" as const, label: "GCS & Shock", icon: BookOpen },
              ].map((t) => {
                const Icon = t.icon;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setRefTab(t.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                      refTab === t.id
                        ? "bg-[var(--color-accent)] text-white"
                        : "bg-[var(--bg-elevated)] text-[var(--text-muted)]"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {t.label}
                  </button>
                );
              })}
            </div>
          </div>

          {refTab !== "gcs" && (
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-2.5" />
              <input
                type="text"
                value={refSearch}
                onChange={(e) => setRefSearch(e.target.value)}
                placeholder={
                  refTab === "emergencies"
                    ? "Filter protocols (e.g. adrenaline, K+, insulin, lorazepam)..."
                    : "Filter NHLS labs (e.g. creatinine, Winter's, potassium, INR)..."
                }
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-xs outline-none focus:border-[var(--color-accent)]"
              />
            </div>
          )}

          {refTab === "emergencies" && (() => {
            const q = refSearch.trim().toLowerCase();
            const filtered = q
              ? OFFLINE_EMERGENCY_PROTOCOLS.filter(
                  (prot) =>
                    prot.title.toLowerCase().includes(q) ||
                    prot.steps.some((s) => s.toLowerCase().includes(q))
                )
              : OFFLINE_EMERGENCY_PROTOCOLS;
            return filtered.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)] py-4 text-center">
                No emergency protocol matched &ldquo;{refSearch}&rdquo;.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {filtered.map((prot) => (
                  <div
                    key={prot.title}
                    className="p-4 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-xs font-bold text-[var(--color-accent)]">{prot.title}</h3>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-300 shrink-0">
                        {prot.badge}
                      </span>
                    </div>
                    <ul className="space-y-1 text-[11px] text-[var(--text-muted)] leading-relaxed">
                      {prot.steps.map((s, i) => (
                        <li key={i}>{s}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            );
          })()}

          {refTab === "labs" && (() => {
            const q = refSearch.trim().toLowerCase();
            const filteredGroups = OFFLINE_NHLS_CUTOFFS.map((grp) => ({
              ...grp,
              rows: q
                ? grp.rows.filter(([name, range, note]) =>
                    [name, range, note, grp.group].some((f) => f.toLowerCase().includes(q))
                  )
                : grp.rows,
            })).filter((g) => g.rows.length > 0);
            return filteredGroups.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)] py-4 text-center">
                No NHLS range matched &ldquo;{refSearch}&rdquo;.
              </p>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
                {filteredGroups.map((grp) => (
                  <div
                    key={grp.group}
                    className="p-4 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] space-y-2.5"
                  >
                    <h3 className="text-xs font-bold text-[var(--color-accent)]">{grp.group}</h3>
                    <div className="space-y-2">
                      {grp.rows.map(([name, range, note]) => (
                        <div key={name} className="text-[11px] border-b border-[var(--border-dim)] pb-1.5 last:border-b-0 last:pb-0">
                          <div className="flex items-center justify-between gap-2 font-semibold">
                            <span>{name}</span>
                            <span className="font-mono text-emerald-700 dark:text-emerald-300">{range}</span>
                          </div>
                          <p className="text-[10.5px] text-[var(--text-muted)] mt-0.5">{note}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            );
          })()}

          {refTab === "gcs" && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="p-4 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] space-y-2">
                <h3 className="font-bold text-[var(--color-accent)]">Glasgow Coma Scale (E4 + V5 + M6 = 15)</h3>
                <p className="text-[11px] leading-relaxed">
                  <strong>Eyes (4):</strong> 4 Spontaneous · 3 To speech · 2 To pain · 1 None
                </p>
                <p className="text-[11px] leading-relaxed">
                  <strong>Verbal (5):</strong> 5 Oriented · 4 Confused · 3 Words · 2 Sounds · 1 None
                </p>
                <p className="text-[11px] leading-relaxed">
                  <strong>Motor (6):</strong> 6 Obeys · 5 Localizes · 4 Normal flexion · 3 Abnormal flexion · 2 Extension · 1 None
                </p>
                <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                  GCS ≤ 8: Intubate to protect airway (&quot;8, intubate&quot;).
                </p>
              </div>
              <div className="p-4 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] space-y-2">
                <h3 className="font-bold text-[var(--color-accent)]">ATLS Hemorrhagic Shock Classes</h3>
                <ul className="space-y-1 text-[11px] leading-relaxed">
                  <li><strong>Class I (&lt;15% · &lt;750 mL):</strong> HR &lt;100, BP normal, RR 14–20</li>
                  <li><strong>Class II (15–30% · 750–1500 mL):</strong> HR 100–120, narrow pulse pressure, anxious</li>
                  <li><strong>Class III (30–40% · 1500–2000 mL):</strong> HR 120–140, BP drops, confused, UO 5–15 mL/hr</li>
                  <li><strong>Class IV (&gt;40% · &gt;2000 mL):</strong> HR &gt;140, profound hypotension, lethargic, anuric</li>
                </ul>
              </div>
            </div>
          )}
        </div>

        {/* Ask-Later Queue + Offline Quick Note Capture */}
        <div className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-6 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--border-dim)] pb-4">
            <div>
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-[var(--color-accent)]" />
                <h2 className="text-sm font-bold">Offline Capture & Ask-Later AI Queue</h2>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[var(--bg-elevated)] text-[var(--text-muted)]">
                  {askLaterQueue.length} Queued
                </span>
              </div>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Queue AI quizzes/mnemonics to auto-run when internet returns, or capture ward & lecture notes locally right now.
              </p>
            </div>

            <div className="flex items-center gap-2">
              {askLaterQueue.length > 0 && (
                <>
                  <button
                    type="button"
                    onClick={onClearQueue}
                    className="px-3 py-1.5 rounded-xl border border-[var(--border-dim)] text-xs font-medium hover:bg-rose-50 dark:hover:bg-rose-950/30 text-rose-600 transition-colors cursor-pointer"
                  >
                    Clear Queue
                  </button>
                  <button
                    type="button"
                    onClick={handleRunQueue}
                    disabled={!isOnline || isProcessingQueue}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[var(--color-accent)] text-white text-xs font-semibold hover:brightness-110 disabled:opacity-40 transition-all cursor-pointer"
                  >
                    {isProcessingQueue ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        Processing...
                      </>
                    ) : (
                      <>
                        <RefreshCw className="w-3.5 h-3.5" />
                        Process Queue Now
                      </>
                    )}
                  </button>
                </>
              )}
            </div>
          </div>

          {(onQueueAskLater || onAddOfflineSource) && (
            <div className="p-4 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] space-y-3">
              <div className="flex items-center gap-2">
                {onQueueAskLater && (
                  <button
                    type="button"
                    onClick={() => setComposerTab("queue")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      composerTab === "queue"
                        ? "bg-[var(--color-accent)] text-white"
                        : "bg-[var(--bg-surface)] text-[var(--text-muted)] border border-[var(--border-dim)]"
                    }`}
                  >
                    Queue AI Request
                  </button>
                )}
                {onAddOfflineSource && (
                  <button
                    type="button"
                    onClick={() => setComposerTab("note")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      composerTab === "note"
                        ? "bg-[var(--color-accent)] text-white"
                        : "bg-[var(--bg-surface)] text-[var(--text-muted)] border border-[var(--border-dim)]"
                    }`}
                  >
                    Save Offline Note to Sources
                  </button>
                )}
              </div>

              {composerTab === "queue" && onQueueAskLater ? (
                <form onSubmit={handleSubmitQueueItem} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                  <select
                    value={queueType}
                    onChange={(e) => setQueueType(e.target.value as "quiz" | "mnemonic" | "teach_back")}
                    className="sm:col-span-3 px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-surface)] text-xs font-medium"
                  >
                    <option value="quiz">MCQ Quiz</option>
                    <option value="mnemonic">Mnemonic Set</option>
                    <option value="teach_back">Teach-Back Check</option>
                  </select>
                  <input
                    type="text"
                    value={queueTopic}
                    onChange={(e) => setQueueTopic(e.target.value)}
                    placeholder="Topic (e.g., Brachial plexus injuries or SA TB regimen)"
                    className="sm:col-span-5 px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-surface)] text-xs"
                  />
                  <input
                    type="text"
                    value={queueExtra}
                    onChange={(e) => setQueueExtra(e.target.value)}
                    placeholder={queueType === "teach_back" ? "Your explanation to grade..." : "Optional focus"}
                    className="sm:col-span-2 px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-surface)] text-xs"
                  />
                  <button
                    type="submit"
                    disabled={!queueTopic.trim()}
                    className="sm:col-span-2 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-[var(--color-accent)] hover:brightness-110 text-white text-xs font-semibold disabled:opacity-40 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Queue
                  </button>
                </form>
              ) : onAddOfflineSource ? (
                <form onSubmit={handleSaveOfflineNote} className="space-y-2.5">
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={noteTitle}
                      onChange={(e) => setNoteTitle(e.target.value)}
                      placeholder="Note title (e.g., Groote Schuur Ward Round Pearls)"
                      className="flex-1 px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-surface)] text-xs"
                    />
                    <button
                      type="submit"
                      disabled={!noteTitle.trim() || !noteBody.trim()}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-40 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Save Note Locally
                    </button>
                  </div>
                  <textarea
                    rows={3}
                    value={noteBody}
                    onChange={(e) => setNoteBody(e.target.value)}
                    placeholder="Capture clinical signs, drug doses, or anatomy questions while offline..."
                    className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-surface)] text-xs resize-none"
                  />
                </form>
              ) : null}

              {captureFeedback && (
                <p className="text-xs font-medium text-emerald-700 dark:text-emerald-300">
                  {captureFeedback}
                </p>
              )}
            </div>
          )}

          {askLaterQueue.length === 0 ? (
            <div className="p-6 text-center text-xs text-[var(--text-muted)] border border-dashed border-[var(--border-dim)] rounded-xl">
              No pending offline AI requests. Queue topics above or from Study Lab whenever signal drops.
            </div>
          ) : (
            <div className="space-y-2">
              {askLaterQueue.map((item) => (
                <div
                  key={item.id}
                  className="p-3.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] flex items-center justify-between gap-3 text-xs"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-[var(--color-accent-soft)] text-[var(--color-accent)] flex items-center justify-center font-bold">
                      {item.type === "quiz" ? "Q" : item.type === "teach_back" ? "TB" : "M"}
                    </div>
                    <div>
                      <span className="font-semibold block capitalize">
                        {item.type.replace("_", " ")}: {item.payload?.topic || "Clinical Medicine"}
                      </span>
                      <span className="text-[11px] text-[var(--text-muted)]">
                        Queued at {new Date(item.queuedAt).toLocaleTimeString()} · Status: {item.status}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onRemoveQueueItem(item.id)}
                    className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* One-Click Backup & Restore Drop Box Card */}
        <div className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-6 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--border-dim)] pb-4">
            <div>
              <h2 className="text-sm font-bold flex items-center gap-2">
                <Database className="w-4 h-4 text-[var(--color-accent)]" />
                One-Click Complete Workspace Backup & Restore
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Export all study notes, clinical cases, flashcards, Study Lab quizzes, and stats into a portable JSON archive.
              </p>
            </div>

            <button
              type="button"
              onClick={onExportWorkspace}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--color-accent)] hover:brightness-110 text-white text-xs font-semibold shadow-sm transition-all shrink-0 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Download Full Backup (.json)
            </button>
          </div>

          <div className="space-y-2">
            <span className="text-xs font-semibold text-[var(--text-muted)]">
              Restore Workspace from Backup File
            </span>
            <FileDropzone
              compact
              accept=".json,application/json"
              title="Drop Meridian Backup JSON here to restore"
              subtitle="Restores all study sessions, cases, flashcards, quizzes & focus stats"
              onFilesSelected={async (files) => {
                if (files.length > 0) {
                  const file = files[0];
                  const reader = new FileReader();
                  reader.onload = () => {
                    try {
                      const text = String(reader.result || "");
                      onImportWorkspace(text);
                      setRestoreStatus("Workspace restored successfully from backup.");
                    } catch (e: any) {
                      setRestoreStatus("Failed to restore: " + e.message);
                    }
                  };
                  reader.readAsText(file);
                }
              }}
            />
            {restoreStatus && (
              <p className="text-xs text-emerald-700 dark:text-emerald-300 font-semibold pt-1">
                {restoreStatus}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
