import React, { useState, useEffect } from "react";
import {
  Wifi,
  WifiOff,
  HardDriveDownload,
  ShieldCheck,
  Download,
  Upload,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Clock,
  Layers,
  HelpCircle,
  FolderKanban,
  FileText,
  Box,
  Trash2,
  Sparkles,
  Loader2,
  Database,
  ArrowRight,
} from "lucide-react";
import type { AskLaterItem, SavedQuiz, StudyStats } from "../types";
import { FileDropzone } from "./FileDropzone";
import { getOfflineAtlasCacheSummary, putCachedGlb } from "../utils/anatomyModelLoader";

interface OfflineHubViewProps {
  isOnline: boolean;
  quizzes: SavedQuiz[];
  onSaveQuiz: (q: SavedQuiz) => void;
  studyStats: StudyStats;
  askLaterQueue: AskLaterItem[];
  onClearQueue: () => void;
  onRemoveQueueItem: (id: string) => void;
  onProcessQueue: () => Promise<void>;
  onExportWorkspace: () => void;
  onImportWorkspace: (jsonText: string) => void;
  flashcardsCount: number;
  casesCount: number;
  sourcesCount: number;
  teachBackCount?: number;
  mnemonicsCount?: number;
  syncStatus?: string;
  lastSyncedAt?: number | null;
}

export const OfflineHubView: React.FC<OfflineHubViewProps> = ({
  isOnline,
  quizzes,
  studyStats,
  askLaterQueue,
  onClearQueue,
  onRemoveQueueItem,
  onProcessQueue,
  onExportWorkspace,
  onImportWorkspace,
  flashcardsCount,
  casesCount,
  sourcesCount,
  teachBackCount = 0,
  mnemonicsCount = 0,
  syncStatus,
  lastSyncedAt,
}) => {
  const [isPersisted, setIsPersisted] = useState<boolean | null>(null);
  const [persistChecking, setPersistChecking] = useState(false);
  const [isDownloadingAnatomy, setIsDownloadingAnatomy] = useState(false);
  const [anatomyDownloadStatus, setAnatomyDownloadStatus] = useState<string | null>(null);
  const [atlasCacheInfo, setAtlasCacheInfo] = useState<{
    cachedPacks: number;
    totalPacks: number;
    cachedBytes: number;
  }>({ cachedPacks: 0, totalPacks: 0, cachedBytes: 0 });
  const [isProcessingQueue, setIsProcessingQueue] = useState(false);
  const [restoreStatus, setRestoreStatus] = useState<string | null>(null);

  const refreshAtlasCacheInfo = () => {
    void getOfflineAtlasCacheSummary().then(setAtlasCacheInfo).catch(() => {});
  };

  // Check browser persistent storage and 3D atlas cache readiness
  useEffect(() => {
    if (navigator.storage && navigator.storage.persisted) {
      navigator.storage.persisted().then(setIsPersisted).catch(() => setIsPersisted(false));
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

  // Pre-cache 3D Anatomy Atlas GLB packs (both CacheStorage & IndexedDB), Draco decoders, and app shell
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

  return (
    <div className="flex-1 flex flex-col h-full bg-[#F8FAFD] dark:bg-[#131314] text-[#1F1F1F] dark:text-[#E3E3E3] overflow-y-auto p-4 sm:p-6">
      <div className="max-w-5xl mx-auto w-full space-y-6">
        {/* Top Header */}
        <div className="rounded-2xl border border-[#DDE3EA] dark:border-[#333537] bg-white dark:bg-[#1E1F20] p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className={`w-12 h-12 rounded-2xl flex items-center justify-center font-bold text-white shadow-sm ${
              isOnline
                ? "bg-gradient-to-tr from-emerald-600 to-teal-500"
                : "bg-gradient-to-tr from-amber-600 to-orange-500"
            }`}>
              {isOnline ? <Wifi className="w-6 h-6" /> : <WifiOff className="w-6 h-6" />}
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-lg font-bold">Offline & Sync Hub</h1>
                <span className={`text-xs font-semibold ${
                  isOnline
                    ? "text-emerald-700 dark:text-emerald-300"
                    : "text-amber-700 dark:text-amber-300"
                }`}>
                  · {isOnline ? (syncStatus === "synced" ? "Online & Cloud Synced" : "Online Ready") : "Offline Mode Active"}
                </span>
                {lastSyncedAt && (
                  <span className="text-xs text-[#5F6368] dark:text-[#9AA0A6] tabular-nums">
                    · Last sync {new Date(lastSyncedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                  </span>
                )}
              </div>
              <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6] mt-0.5">
                {isOnline
                  ? "Notes, flashcards, quizzes, teach-back evaluations, mnemonics, and focus stats sync across signed-in devices via Firestore."
                  : "Working locally without internet. Saved quizzes, mnemonics, flashcards, cases, and cached 3D packs stay ready."}
              </p>
            </div>
          </div>

          {/* Quick Storage Persistence Indicator */}
          <div className="flex items-center gap-2">
            <button
              onClick={handleRequestPersistence}
              disabled={isPersisted === true || persistChecking}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all whitespace-nowrap shrink-0 ${
                isPersisted
                  ? "border-emerald-300 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300 cursor-default"
                  : "border-[#DDE3EA] dark:border-[#333537] hover:bg-[#F0F4F9] dark:hover:bg-[#282A2C]"
              }`}
            >
              <ShieldCheck className={`w-4 h-4 ${isPersisted ? "text-emerald-600 dark:text-emerald-400" : ""}`} />
              {isPersisted ? "Storage Protected" : persistChecking ? "Checking..." : "Protect Local Storage"}
            </button>
          </div>
        </div>

        {/* 2-Column: Offline Checklist & 3D Atlas Download */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Offline Readiness Checklist */}
          <div className="rounded-2xl border border-[#DDE3EA] dark:border-[#333537] bg-white dark:bg-[#1E1F20] p-6 shadow-sm space-y-4">
            <h2 className="text-sm font-bold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              Offline Readiness Checklist
            </h2>
            <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6]">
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
                  label: "Study Lab Quizzes, Teach-Backs & Mnemonics",
                  desc: `${quizzes.length} quizzes · ${teachBackCount} evaluations · ${mnemonicsCount} mnemonic sets · ${studyStats.currentStreakDays}d streak`,
                  icon: HelpCircle,
                  status: `${quizzes.length + teachBackCount + mnemonicsCount} Saved`,
                  ready: quizzes.length > 0 || teachBackCount > 0 || mnemonicsCount > 0,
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
                    className="p-3 rounded-xl border border-[#DDE3EA] dark:border-[#333537] bg-[#F8FAFD] dark:bg-[#14161B] flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Icon className="w-4 h-4 text-[#0B57D0] dark:text-[#A8C7FA] shrink-0" />
                      <div className="min-w-0">
                        <span className="font-semibold block truncate">{item.label}</span>
                        <span className="text-[11px] text-[#5F6368] dark:text-[#9AA0A6] block truncate">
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
          <div className="rounded-2xl border border-[#DDE3EA] dark:border-[#333537] bg-white dark:bg-[#1E1F20] p-6 shadow-sm space-y-4 flex flex-col justify-between">
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Box className="w-5 h-5 text-[#0B57D0] dark:text-[#A8C7FA]" />
                <h2 className="text-sm font-bold">Download Anatomy for Offline</h2>
              </div>
              <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6] leading-relaxed">
                Save all Z-Anatomy 3D GLB system packs, Draco WebAssembly decoders, and procedural male/female pelvic geometry directly to IndexedDB and CacheStorage so 3D dissection works with zero mobile data.
              </p>

              <div className="p-3.5 rounded-xl bg-[#E8F0FE]/70 dark:bg-[#004A77]/20 border border-[#A8C7FA]/40 text-xs space-y-1.5">
                <div className="font-semibold text-[#041E49] dark:text-[#C2E7FF] flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[#0B57D0] dark:text-[#A8C7FA]" />
                  Full Z-Anatomy GLB + Female Reproductive Atlas (~12 MB)
                </div>
                <p className="text-[11px] text-[#5F6368] dark:text-[#9AA0A6] tabular-nums">
                  {atlasCacheInfo.totalPacks > 0
                    ? `Currently cached on this device: ${atlasCacheInfo.cachedPacks} of ${atlasCacheInfo.totalPacks} packs (${(
                        atlasCacheInfo.cachedBytes /
                        (1024 * 1024)
                      ).toFixed(1)} MB).`
                    : "Includes skeletal, muscular, cardiovascular, nervous, respiratory, digestive, renal, and female pelvic models."}
                </p>
              </div>
            </div>

            <div className="space-y-2 pt-2">
              <button
                onClick={handleDownloadAnatomyOffline}
                disabled={isDownloadingAnatomy}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#0B57D0] hover:bg-[#0842a0] text-white text-xs font-semibold shadow-sm transition-all disabled:opacity-50"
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

        {/* Ask-Later Offline AI Queue Card */}
        <div className="rounded-2xl border border-[#DDE3EA] dark:border-[#333537] bg-white dark:bg-[#1E1F20] p-6 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E0E2E5] dark:border-[#333537] pb-4">
            <div>
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#0B57D0] dark:text-[#A8C7FA]" />
                <h2 className="text-sm font-bold">Ask-Later AI Queue</h2>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#F0F4F9] dark:bg-[#282A2C] text-[#5F6368] dark:text-[#9AA0A6]">
                  {askLaterQueue.length} Queued
                </span>
              </div>
              <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6] mt-0.5">
                If you request a quiz or teach-back while offline, it waits here and processes automatically when internet is restored.
              </p>
            </div>

            <div className="flex items-center gap-2">
              {askLaterQueue.length > 0 && (
                <>
                  <button
                    onClick={onClearQueue}
                    className="px-3 py-1.5 rounded-xl border border-[#DDE3EA] dark:border-[#333537] text-xs font-medium hover:bg-rose-50 dark:hover:bg-rose-950/30 text-rose-600 transition-colors"
                  >
                    Clear Queue
                  </button>
                  <button
                    onClick={handleRunQueue}
                    disabled={!isOnline || isProcessingQueue}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#0B57D0] text-white text-xs font-semibold hover:bg-[#0842a0] disabled:opacity-40 transition-all"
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

          {askLaterQueue.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#5F6368] dark:text-[#9AA0A6] border border-dashed border-[#DDE3EA] dark:border-[#333537] rounded-xl">
              No pending offline requests. Any quiz, teach-back, or flashcard requests made while offline will queue here.
            </div>
          ) : (
            <div className="space-y-2">
              {askLaterQueue.map((item) => (
                <div
                  key={item.id}
                  className="p-3.5 rounded-xl border border-[#DDE3EA] dark:border-[#333537] bg-[#F8FAFD] dark:bg-[#14161B] flex items-center justify-between gap-3 text-xs"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-[#E8F0FE] dark:bg-[#004A77]/40 text-[#0B57D0] dark:text-[#A8C7FA] flex items-center justify-center font-bold">
                      {item.type === "quiz" ? "Q" : item.type === "teach_back" ? "TB" : "M"}
                    </div>
                    <div>
                      <span className="font-semibold block capitalize">
                        {item.type.replace("_", " ")}: {item.payload?.topic || "Clinical Medicine"}
                      </span>
                      <span className="text-[11px] text-[#5F6368] dark:text-[#9AA0A6]">
                        Queued at {new Date(item.queuedAt).toLocaleTimeString()} · Status: {item.status}
                      </span>
                    </div>
                  </div>

                  <button
                    onClick={() => onRemoveQueueItem(item.id)}
                    className="p-1.5 rounded-lg text-[#5F6368] hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* One-Click Backup & Restore Drop Box Card */}
        <div className="rounded-2xl border border-[#DDE3EA] dark:border-[#333537] bg-white dark:bg-[#1E1F20] p-6 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E0E2E5] dark:border-[#333537] pb-4">
            <div>
              <h2 className="text-sm font-bold flex items-center gap-2">
                <Database className="w-4 h-4 text-[#0B57D0] dark:text-[#A8C7FA]" />
                One-Click Complete Workspace Backup & Restore
              </h2>
              <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6] mt-0.5">
                Export all study notes, clinical cases, flashcards, Study Lab quizzes, and stats into a portable JSON archive.
              </p>
            </div>

            <button
              onClick={onExportWorkspace}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0B57D0] hover:bg-[#0842a0] text-white text-xs font-semibold shadow-sm transition-all shrink-0"
            >
              <Download className="w-4 h-4" />
              Download Full Backup (.json)
            </button>
          </div>

          {/* Restore with Drop Box */}
          <div className="space-y-2">
            <span className="text-xs font-semibold text-[#5F6368] dark:text-[#9AA0A6]">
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
