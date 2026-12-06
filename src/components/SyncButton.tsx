import React, { useState } from "react";
import { Cloud, CloudOff, CloudUpload, LogOut, X, AlertTriangle, RefreshCw } from "lucide-react";
import type { User } from "firebase/auth";
import type { SyncStatus } from "../hooks/useCloudSync";

interface Props {
  user: User | null;
  status: SyncStatus;
  error: string;
  lastSyncedAt: number | null;
  onSignIn: () => void;
  onSignOut: () => void;
  onRetrySync?: () => void;
}

export const SyncButton: React.FC<Props> = ({
  user,
  status,
  error,
  lastSyncedAt,
  onSignIn,
  onSignOut,
  onRetrySync,
}) => {
  const [open, setOpen] = useState(false);
  if (status === "unavailable") return null;

  const label =
    status === "signed-out" ? "Sync" :
    status === "syncing" ? "Syncing…" :
    status === "offline" ? "Offline" :
    status === "error" ? "Sync issue" : "Synced";

  const Icon =
    status === "signed-out" ? CloudUpload :
    status === "syncing" ? RefreshCw :
    status === "offline" ? CloudOff :
    status === "error" ? AlertTriangle : Cloud;

  return (
    <>
      <button
        onClick={() => (user ? setOpen(true) : onSignIn())}
        title={user ? `Synced as ${user.email}` : "Sign in with Google to sync across your devices"}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#DDE3EA] dark:border-[#333537] bg-[#F8FAFD] dark:bg-[#1E1F20] hover:bg-[#F0F4F9] dark:hover:bg-[#282A2C] text-xs font-medium text-[#444746] dark:text-[#C4C7C5] transition-colors whitespace-nowrap shrink-0"
      >
        <Icon
          className={`w-3.5 h-3.5 ${
            status === "error" ? "text-[#B3261E]" : "text-[#0B57D0] dark:text-[#A8C7FA]"
          } ${status === "syncing" ? "animate-spin" : ""}`}
        />
        <span className="hidden sm:inline">{label}</span>
      </button>

      {!user && error && status === "error" && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 max-w-sm rounded-2xl border border-[#F2B8B5] bg-[#FCEEEE] text-[#601410] text-xs p-3 shadow-lg">
          {error}
        </div>
      )}

      {open && user && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="w-full max-w-sm rounded-3xl border border-[#DDE3EA] dark:border-[#333537] bg-white dark:bg-[#1E1F20] p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold text-[#1F1F1F] dark:text-[#E3E3E3]">Cloud sync</h3>
              <button onClick={() => setOpen(false)} aria-label="Close" className="p-1.5 rounded-lg text-[#5F6368] hover:bg-[#F0F4F9] dark:hover:bg-[#282A2C]">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="text-sm text-[#444746] dark:text-[#C4C7C5] space-y-1.5 leading-relaxed">
              <p>Signed in as <strong>{user.email}</strong>.</p>
              <p>
                Status: {label}
                {lastSyncedAt ? ` · last sync ${new Date(lastSyncedAt).toLocaleTimeString()}` : ""}
              </p>
              {error && <p className="text-[#B3261E]">{error}</p>}
              <p className="text-xs opacity-80">
                Your notebook, cases, courses, planner, flashcards and profile follow you to every device where you sign in with this account.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {onRetrySync && (
                <button
                  onClick={() => onRetrySync()}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#0B57D0] text-white text-sm font-medium hover:bg-[#0842A0]"
                >
                  <RefreshCw className={`w-4 h-4 ${status === "syncing" ? "animate-spin" : ""}`} />
                  {status === "error" ? "Retry sync" : "Sync now"}
                </button>
              )}
              <button
                onClick={() => { setOpen(false); onSignOut(); }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-[#DDE3EA] dark:border-[#333537] text-sm text-[#444746] dark:text-[#C4C7C5] hover:bg-[#F0F4F9] dark:hover:bg-[#282A2C]"
              >
                <LogOut className="w-4 h-4" /> Sign out of sync
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
