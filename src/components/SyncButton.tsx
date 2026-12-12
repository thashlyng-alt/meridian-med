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
  pendingQueueCount?: number;
  onOpenOfflineQueue?: () => void;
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
  pendingQueueCount = 0,
  onOpenOfflineQueue,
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
      ? "bg-[var(--color-accent)]"
      : status === "offline"
      ? "bg-amber-500"
      : status === "error"
      ? "bg-rose-600"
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
        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Icon
          className={`w-3.5 h-3.5 ${
            status === "error"
              ? "text-rose-600"
              : status === "offline"
              ? "text-amber-500"
              : status === "synced"
              ? "text-emerald-600 dark:text-emerald-400"
              : "text-[var(--color-accent)]"
          } ${status === "syncing" || isPulling ? "animate-spin" : ""}`}
        />
        <span className="hidden sm:inline">{label}</span>
        {pendingQueueCount > 0 && (
          <span className="px-1.5 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 font-mono text-[10px] font-bold tabular-nums">
            {pendingQueueCount}
          </span>
        )}
      </button>

      {!user && error && status === "error" && (
        <div className="fixed bottom-4 left-3 right-3 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 z-50 max-w-sm rounded-2xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/90 text-rose-900 dark:text-rose-100 text-xs p-3 shadow-lg">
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
            className="w-full max-w-md rounded-2xl border border-[var(--border-bright)] bg-[var(--bg-surface)] p-5 sm:p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-2xl bg-[var(--color-accent-soft)] text-[var(--color-accent)] flex items-center justify-center shrink-0">
                  <Cloud className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-display text-base font-bold text-[var(--text-primary)]">
                    Cross-Device Cloud Sync
                  </h3>
                  <p className="text-[11px] text-[var(--text-muted)] truncate max-w-[240px]">
                    {user.email}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close"
                className="p-1.5 rounded-xl text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3.5 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] text-xs space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--text-muted)]">Connection Status</span>
                <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
                  <Icon
                    className={`w-3.5 h-3.5 ${
                      status === "error"
                        ? "text-rose-600"
                        : status === "offline"
                        ? "text-amber-500"
                        : status === "synced"
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-[var(--color-accent)]"
                    }`}
                  />
                  {label}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--text-muted)]">Last Synced</span>
                <span className="font-mono tabular-nums text-[var(--text-primary)]">
                  {lastSyncedAt ? new Date(lastSyncedAt).toLocaleTimeString() : "Waiting for sync"}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--text-muted)] flex items-center gap-1">
                  <Smartphone className="w-3.5 h-3.5" />
                  This Device
                </span>
                <span className="font-mono text-[11px] text-[var(--text-muted)] truncate max-w-[165px]">
                  {getDeviceId()}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 pt-1 border-t border-[var(--border-dim)]">
                <span className="text-[var(--text-muted)]">Pending Offline AI Queue</span>
                <div className="flex items-center gap-2">
                  <span className={`font-mono tabular-nums font-semibold ${pendingQueueCount > 0 ? "text-amber-600 dark:text-amber-300" : "text-[var(--text-primary)]"}`}>
                    {pendingQueueCount} pending
                  </span>
                  {onOpenOfflineQueue && (
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        onOpenOfflineQueue();
                      }}
                      className="text-[11px] font-semibold text-[var(--color-accent)] hover:underline cursor-pointer"
                    >
                      Inspect
                    </button>
                  )}
                </div>
              </div>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-200">
                {error}
              </div>
            )}

            <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
              Sign in with the same Google account on your laptop, tablet, and phone. Your notebook, cases, flashcards, quizzes, Turbo Packs, Smart Study loops, and profile stay synchronized.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {onRetrySync && (
                <button
                  type="button"
                  onClick={() => onRetrySync()}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[var(--color-accent)] hover:brightness-110 text-white text-xs font-semibold cursor-pointer"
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
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] hover:border-[var(--color-accent)]/40 text-xs font-semibold text-[var(--color-accent)] disabled:opacity-50 cursor-pointer"
                >
                  <CloudDownload className="w-3.5 h-3.5" />
                  {isPulling ? "Pulling…" : "Pull from Cloud"}
                </button>
              )}
              {onPushToCloud && (
                <button
                  type="button"
                  onClick={() => onPushToCloud()}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] hover:border-[var(--border-bright)] text-xs font-semibold text-[var(--text-primary)] cursor-pointer"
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
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[var(--border-dim)] text-xs font-medium text-[var(--text-muted)] hover:bg-rose-50 dark:hover:bg-rose-950/30 hover:text-rose-600 cursor-pointer"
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
