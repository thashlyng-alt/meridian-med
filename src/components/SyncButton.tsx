import React, { useState } from "react";
import {
  AlertTriangle,
  Cloud,
  CloudDownload,
  CloudOff,
  CloudUpload,
  LogOut,
  RefreshCw,
  Smartphone,
  UploadCloud,
  X,
} from "lucide-react";
import type { User } from "firebase/auth";
import type { SyncStatus } from "../hooks/useCloudSync";
import { getDeviceId } from "../utils/cloudSync";

interface Props {
  user: User | null;
  status: SyncStatus;
  error: string;
  lastSyncedAt: number | null;
  onSignIn: () => void;
  onSignOut: () => void;
  onRetrySync?: () => void;
  onPullFromCloud?: () => Promise<void> | void;
  onPushToCloud?: () => void;
}

export const SyncButton: React.FC<Props> = ({
  user,
  status,
  error,
  lastSyncedAt,
  onSignIn,
  onSignOut,
  onRetrySync,
  onPullFromCloud,
  onPushToCloud,
}) => {
  const [open, setOpen] = useState(false);
  const [isPulling, setIsPulling] = useState(false);

  if (status === "unavailable") return null;

  const label =
    status === "signed-out"
      ? "Sync"
      : status === "syncing" || isPulling
      ? "Syncing…"
      : status === "offline"
      ? "Offline"
      : status === "error"
      ? "Sync issue"
      : "Synced";

  const Icon =
    status === "signed-out"
      ? CloudUpload
      : status === "syncing" || isPulling
      ? RefreshCw
      : status === "offline"
      ? CloudOff
      : status === "error"
      ? AlertTriangle
      : Cloud;

  const statusDotClass =
    status === "synced"
      ? "bg-emerald-500"
      : status === "syncing" || isPulling
      ? "bg-[#0B57D0] dark:bg-[#A8C7FA] animate-pulse"
      : status === "offline"
      ? "bg-amber-500"
      : status === "error"
      ? "bg-[#B3261E]"
      : "bg-slate-400";

  const handlePull = async () => {
    if (!onPullFromCloud || isPulling) return;
    setIsPulling(true);
    try {
      await onPullFromCloud();
    } finally {
      setIsPulling(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => (user ? setOpen(true) : onSignIn())}
        title={user ? `Cloud Sync (${user.email})` : "Sign in with Google to sync across laptop, tablet & phone"}
        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-[#DDE3EA] dark:border-[#333537] bg-[#F8FAFD] dark:bg-[#1E1F20] hover:bg-[#F0F4F9] dark:hover:bg-[#282A2C] text-xs font-medium text-[#444746] dark:text-[#C4C7C5] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${statusDotClass}`} />
        <Icon
          className={`w-3.5 h-3.5 ${
            status === "error" ? "text-[#B3261E]" : "text-[#0B57D0] dark:text-[#A8C7FA]"
          } ${status === "syncing" || isPulling ? "animate-spin" : ""}`}
        />
        <span className="hidden sm:inline">{label}</span>
      </button>

      {!user && error && status === "error" && (
        <div className="fixed bottom-4 left-3 right-3 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 z-50 max-w-sm rounded-2xl border border-[#F2B8B5] bg-[#FCEEEE] text-[#601410] text-xs p-3 shadow-lg">
          {error}
        </div>
      )}

      {open && user && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
          onClick={() => setOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl border border-[#DDE3EA] dark:border-[#333537] bg-white dark:bg-[#1E1F20] p-5 sm:p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-2xl bg-[#E8F0FE] dark:bg-[#004A77]/40 text-[#0B57D0] dark:text-[#A8C7FA] flex items-center justify-center shrink-0">
                  <Cloud className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-display text-base font-bold text-[#1F1F1F] dark:text-[#E3E3E3]">
                    Cross-Device Cloud Sync
                  </h3>
                  <p className="text-[11px] text-[#5F6368] dark:text-[#9AA0A6] truncate max-w-[240px]">
                    {user.email}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close"
                className="p-1.5 rounded-xl text-[#5F6368] hover:bg-[#F0F4F9] dark:hover:bg-[#282A2C] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3.5 rounded-2xl bg-[#F8FAFD] dark:bg-[#14161B] border border-[#DDE3EA] dark:border-[#333537] text-xs space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#5F6368] dark:text-[#9AA0A6]">Connection Status</span>
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#1F1F1F] dark:text-[#E3E3E3]">
                  <span className={`w-2 h-2 rounded-full ${statusDotClass}`} />
                  {label}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#5F6368] dark:text-[#9AA0A6]">Last Synced</span>
                <span className="font-mono tabular-nums text-[#1F1F1F] dark:text-[#E3E3E3]">
                  {lastSyncedAt ? new Date(lastSyncedAt).toLocaleTimeString() : "Waiting for sync"}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#5F6368] dark:text-[#9AA0A6] flex items-center gap-1">
                  <Smartphone className="w-3.5 h-3.5" />
                  This Device
                </span>
                <span className="font-mono text-[11px] text-[#5F6368] dark:text-[#9AA0A6] truncate max-w-[165px]">
                  {getDeviceId()}
                </span>
              </div>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-200">
                {error}
              </div>
            )}

            <p className="text-[11px] text-[#5F6368] dark:text-[#9AA0A6] leading-relaxed">
              Sign in with the same Google account on your laptop, tablet, and phone. Your notebook, cases, flashcards, quizzes, Turbo Packs, Smart Study loops, and profile stay synchronized.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {onRetrySync && (
                <button
                  type="button"
                  onClick={() => onRetrySync()}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#0B57D0] hover:bg-[#0842A0] text-white text-xs font-semibold cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${status === "syncing" ? "animate-spin" : ""}`} />
                  {status === "error" ? "Retry Sync" : "Sync Diffs Now"}
                </button>
              )}
              {onPullFromCloud && (
                <button
                  type="button"
                  onClick={handlePull}
                  disabled={isPulling}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[#DDE3EA] dark:border-[#333537] bg-[#F8FAFD] dark:bg-[#14161B] hover:bg-[#F0F4F9] dark:hover:bg-[#282A2C] text-xs font-semibold text-[#0B57D0] dark:text-[#A8C7FA] disabled:opacity-50 cursor-pointer"
                >
                  <CloudDownload className="w-3.5 h-3.5" />
                  {isPulling ? "Pulling…" : "Pull from Cloud"}
                </button>
              )}
              {onPushToCloud && (
                <button
                  type="button"
                  onClick={() => onPushToCloud()}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[#DDE3EA] dark:border-[#333537] bg-[#F8FAFD] dark:bg-[#14161B] hover:bg-[#F0F4F9] dark:hover:bg-[#282A2C] text-xs font-semibold text-[#1F1F1F] dark:text-[#E3E3E3] cursor-pointer"
                >
                  <UploadCloud className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  Push This Device
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onSignOut();
                }}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[#DDE3EA] dark:border-[#333537] text-xs font-medium text-[#5F6368] dark:text-[#9AA0A6] hover:bg-rose-50 dark:hover:bg-rose-950/30 hover:text-rose-600 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
