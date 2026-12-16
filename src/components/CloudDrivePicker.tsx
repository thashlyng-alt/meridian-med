import React, { useEffect, useMemo, useState } from "react";
import {
  Box,
  Check,
  CheckSquare,
  ChevronRight,
  Cloud,
  Copy,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Folder,
  HardDrive,
  Image as ImageIcon,
  Link2,
  Loader2,
  LogOut,
  RefreshCw,
  Search,
  Sparkles,
  Square,
  Users,
  X,
} from "lucide-react";
import {
  downloadGoogleDriveFile,
  getCachedToken,
  getCurrentWorkspaceUser,
  initWorkspaceAuth,
  isWorkspaceConfigured,
  listGoogleDriveEntries,
  signInWithGoogleWorkspace,
  signOutWorkspace,
  type DriveFileItem,
} from "../utils/googleWorkspace";
import {
  downloadOneDriveFile,
  getOneDriveStatus,
  getOneDriveUser,
  isOneDriveConnected,
  listOneDriveEntries,
  signInWithOneDrive,
  signOutOneDrive,
  type OneDriveEntryItem,
  type OneDriveStatus,
  type OneDriveUser,
} from "../utils/oneDriveWorkspace";
import {
  extractAnyFile,
  formatBytes,
  type PageTextChunk,
} from "../utils/fileVault";

export type CloudProviderId = "google_drive" | "onedrive" | "cloud_link";

export type CloudAiAction =
  | "none"
  | "study_guide"
  | "flashcards"
  | "quiz"
  | "clinical_synthesis"
  | "sort_cases"
  | "study_pack";

export interface CloudPickedFile {
  title: string;
  content: string;
  kind: string;
  rawFile?: File;
  fileName?: string;
  mimeType?: string;
  sizeBytes?: number;
  numPages?: number;
  bookmarks?: Array<{ title: string; pageNumber: number }>;
  pageTexts?: PageTextChunk[];
  previewText?: string;
  driveFileId?: string;
  webViewLink?: string;
  provider?: CloudProviderId;
  autoAiAction?: CloudAiAction;
}

interface CloudDrivePickerProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectFile: (file: CloudPickedFile) => void | Promise<void>;
  onSelectFiles?: (
    files: CloudPickedFile[],
    aiAction: CloudAiAction
  ) => void | Promise<void>;
  supportedAiActions?: CloudAiAction[];
  defaultAiAction?: CloudAiAction;
  allowModelFiles?: boolean;
  defaultProvider?: CloudProviderId;
  contextLabel?: string;
  headerSlot?: React.ReactNode;
  maxPdfPages?: number;
}

type DriveFilter = "all" | "pdf" | "docs" | "models" | "other";

interface Crumb {
  id: string;
  name: string;
}

const AI_ACTION_META: Record<CloudAiAction, { label: string; short: string }> = {
  none: { label: "Import Only (0 AI)", short: "Import" },
  study_guide: { label: "Study Guide / Summary", short: "Study Guide" },
  flashcards: { label: "Generate Flashcards", short: "Flashcards" },
  quiz: { label: "Generate MCQ Quiz", short: "MCQ Quiz" },
  clinical_synthesis: {
    label: "Synthesize / Map to 3D",
    short: "AI Synthesize",
  },
  sort_cases: { label: "Sort Into Cases", short: "Sort Cases" },
  study_pack: { label: "Full Exam Study Pack", short: "Study Pack" },
};

const MODEL_FILE_REGEX = /\.(glb|gltf|fbx)$/i;

function base64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(base64);
  const bytes = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export const CloudDrivePicker: React.FC<CloudDrivePickerProps> = ({
  isOpen,
  onClose,
  onSelectFile,
  onSelectFiles,
  supportedAiActions = ["none", "study_guide", "flashcards", "quiz"],
  defaultAiAction = "none",
  allowModelFiles = false,
  defaultProvider = "google_drive",
  contextLabel,
  headerSlot,
  maxPdfPages = 100,
}) => {
  const [provider, setProvider] = useState<CloudProviderId>(defaultProvider);
  const [chosenAiAction, setChosenAiAction] = useState<CloudAiAction>(
    supportedAiActions.includes(defaultAiAction) ? defaultAiAction : "none"
  );

  // Google Drive state
  const [gToken, setGToken] = useState<string | null>(() => getCachedToken());
  const [gUserEmail, setGUserEmail] = useState<string | null>(
    () => getCurrentWorkspaceUser()?.email || null
  );
  const [gEntries, setGEntries] = useState<DriveFileItem[]>([]);
  const [gFolderStack, setGFolderStack] = useState<Crumb[]>([
    { id: "root", name: "My Drive" },
  ]);
  const [gSharedWithMe, setGSharedWithMe] = useState(false);

  // OneDrive state
  const [odStatus, setOdStatus] = useState<OneDriveStatus | null>(null);
  const [odConnected, setOdConnected] = useState<boolean>(() => isOneDriveConnected());
  const [odUser, setOdUser] = useState<OneDriveUser | null>(() =>
    getOneDriveUser()
  );
  const [odEntries, setOdEntries] = useState<OneDriveEntryItem[]>([]);
  const [odFolderStack, setOdFolderStack] = useState<Crumb[]>([
    { id: "root", name: "OneDrive" },
  ]);
  const [odSharedWithMe, setOdSharedWithMe] = useState(false);

  // Shared browser toolbar state
  const [searchQuery, setSearchQuery] = useState("");
  const [filterType, setFilterType] = useState<DriveFilter>(
    allowModelFiles ? "models" : "all"
  );
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});
  const [loadingList, setLoadingList] = useState(false);
  const [importing, setImporting] = useState(false);
  const [progressText, setProgressText] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [copiedUri, setCopiedUri] = useState<string | null>(null);
  const [copiedAppUrl, setCopiedAppUrl] = useState(false);
  const isEmbeddedIframe =
    typeof window !== "undefined" && window.self !== window.top;

  // Cloud Link state
  const [cloudLinkUrl, setCloudLinkUrl] = useState("");
  const [cloudLinkBusy, setCloudLinkBusy] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setProvider(defaultProvider);
    setFilterType(allowModelFiles ? "models" : "all");
    setChosenAiAction(
      supportedAiActions.includes(defaultAiAction) ? defaultAiAction : "none"
    );
    setSelectedIds({});
    setErrorMsg(null);
  }, [isOpen, defaultProvider, allowModelFiles, defaultAiAction]);

  const loadGoogleDrive = async (
    activeToken: string,
    opts?: { folderId?: string; sharedWithMe?: boolean; queryText?: string }
  ) => {
    setLoadingList(true);
    setErrorMsg(null);
    try {
      const list = await listGoogleDriveEntries(activeToken, {
        folderId: opts?.folderId,
        sharedWithMe: opts?.sharedWithMe,
        searchQuery: opts?.queryText,
      });
      setGEntries(list);
      setSelectedIds({});
    } catch (err: any) {
      setErrorMsg(err?.message || "Unable to fetch Google Drive files.");
      if (!getCachedToken()) {
        setGToken(null);
      }
    } finally {
      setLoadingList(false);
    }
  };

  const loadOneDrive = async (
    opts?: { folderId?: string; sharedWithMe?: boolean; queryText?: string }
  ) => {
    setLoadingList(true);
    setErrorMsg(null);
    try {
      const list = await listOneDriveEntries({
        folderId: opts?.folderId === "root" ? undefined : opts?.folderId,
        sharedWithMe: opts?.sharedWithMe,
        searchQuery: opts?.queryText,
      });
      setOdEntries(list);
      setSelectedIds({});
    } catch (err: any) {
      setErrorMsg(err?.message || "Unable to fetch OneDrive files.");
      if (!isOneDriveConnected()) {
        setOdConnected(false);
        setOdUser(null);
      }
    } finally {
      setLoadingList(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return;

    const unsub = initWorkspaceAuth(
      (user, tok) => {
        setGToken(tok);
        setGUserEmail(user.email || user.displayName || "Signed in");
      },
      () => {
        const cached = getCachedToken();
        setGToken(cached);
        if (!cached) {
          setGUserEmail(null);
          setGEntries([]);
        }
      }
    );

    const existingG = getCachedToken();
    if (existingG) {
      setGToken(existingG);
      setGUserEmail(getCurrentWorkspaceUser()?.email || "Signed in");
      const currentFolder = gFolderStack[gFolderStack.length - 1]?.id || "root";
      void loadGoogleDrive(existingG, {
        folderId: currentFolder,
        sharedWithMe: gSharedWithMe,
      });
    }

    void getOneDriveStatus()
      .then((s) => {
        setOdStatus(s);
        setOdConnected(Boolean(s.connected));
        setOdUser(s.user || null);
        if (s.connected) {
          const currentOdFolder = odFolderStack[odFolderStack.length - 1]?.id;
          void loadOneDrive({
            folderId: currentOdFolder,
            sharedWithMe: odSharedWithMe,
          });
        }
      })
      .catch(() => {
        setOdStatus({
          configured: false,
          connected: false,
          user: null,
          tenant: "common",
          defaultRedirectUri: `${window.location.origin}/auth/onedrive/callback`,
        });
      });

    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const matchesFilter = (entry: {
    name: string;
    mimeType: string;
    isFolder?: boolean;
    isGoogleNative?: boolean;
  }) => {
    if (entry.isFolder) return true;
    const mime = entry.mimeType.toLowerCase();
    const name = entry.name.toLowerCase();

    if (filterType === "models") {
      return MODEL_FILE_REGEX.test(name);
    }
    if (filterType === "pdf") {
      return mime.includes("pdf") || name.endsWith(".pdf");
    }
    if (filterType === "docs") {
      return (
        Boolean(entry.isGoogleNative) ||
        mime.includes("word") ||
        mime.includes("presentation") ||
        mime.includes("text") ||
        name.endsWith(".docx") ||
        name.endsWith(".pptx") ||
        name.endsWith(".txt") ||
        name.endsWith(".md")
      );
    }
    if (filterType === "other") {
      return (
        !mime.includes("pdf") &&
        !name.endsWith(".pdf") &&
        !entry.isGoogleNative &&
        !mime.includes("word") &&
        !mime.includes("presentation") &&
        !MODEL_FILE_REGEX.test(name)
      );
    }
    return true;
  };

  const activeEntries = useMemo(() => {
    const raw =
      provider === "google_drive"
        ? gEntries.map((f) => ({ ...f, _provider: "google_drive" as const }))
        : odEntries.map((f) => ({
            ...f,
            isGoogleNative: false,
            _provider: "onedrive" as const,
          }));
    return raw.filter(matchesFilter);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [provider, gEntries, odEntries, filterType]);

  const activeSelectableFiles = useMemo(
    () => activeEntries.filter((e) => !e.isFolder),
    [activeEntries]
  );

  const selectedCount = useMemo(
    () => activeSelectableFiles.filter((e) => selectedIds[e.id]).length,
    [activeSelectableFiles, selectedIds]
  );

  if (!isOpen) return null;

  const processRawFilesAndDeliver = async (
    downloaded: Array<{
      rawFile: File;
      id?: string;
      webViewLink?: string;
      provider: CloudProviderId;
    }>
  ) => {
    const results: CloudPickedFile[] = [];

    for (let i = 0; i < downloaded.length; i++) {
      const item = downloaded[i];
      const rawFile = item.rawFile;
      const is3D = MODEL_FILE_REGEX.test(rawFile.name);

      if (is3D) {
        results.push({
          title: rawFile.name.replace(/\.[^.]+$/, ""),
          content: `3D Anatomical Model (${rawFile.name}, ${formatBytes(rawFile.size)})`,
          kind: "3d_model",
          rawFile,
          fileName: rawFile.name,
          mimeType: rawFile.type || "model/gltf-binary",
          sizeBytes: rawFile.size,
          driveFileId: item.id,
          webViewLink: item.webViewLink,
          provider: item.provider,
          autoAiAction: chosenAiAction,
        });
        continue;
      }

      setProgressText(
        `Indexing ${rawFile.name} (${i + 1}/${downloaded.length})...`
      );
      const extracted = await extractAnyFile(rawFile, {
        maxPdfPages,
        onProgress: (done, total) => {
          setProgressText(`Indexing ${rawFile.name}: page/slide ${done} of ${total}...`);
        },
      });

      results.push({
        title: extracted.title,
        content: extracted.fullText,
        kind:
          rawFile.name.toLowerCase().includes("paper") ||
          rawFile.name.toLowerCase().includes("exam")
            ? "case_excerpt"
            : "lecture_notes",
        rawFile,
        fileName: extracted.fileName,
        mimeType: extracted.mimeType,
        sizeBytes: extracted.sizeBytes,
        numPages: extracted.numPages,
        bookmarks: extracted.bookmarks,
        pageTexts: extracted.pageTexts,
        previewText: extracted.previewText,
        driveFileId: item.id,
        webViewLink: item.webViewLink,
        provider: item.provider,
        autoAiAction: chosenAiAction,
      });
    }

    if (onSelectFiles) {
      await onSelectFiles(results, chosenAiAction);
    } else {
      for (const res of results) {
        await onSelectFile(res);
      }
    }
    onClose();
  };

  // Auth handlers
  const handleGoogleSignIn = async () => {
    setAuthBusy(true);
    setErrorMsg(null);
    try {
      const res = await signInWithGoogleWorkspace();
      if (res?.accessToken) {
        setGToken(res.accessToken);
        setGUserEmail(res.user.email || res.user.displayName || "Signed in");
        setGFolderStack([{ id: "root", name: "My Drive" }]);
        setGSharedWithMe(false);
        await loadGoogleDrive(res.accessToken, {
          folderId: "root",
          queryText: searchQuery,
        });
      }
    } catch (err: any) {
      setErrorMsg(
        err?.message || "Google Drive sign-in was cancelled or could not complete."
      );
    } finally {
      setAuthBusy(false);
    }
  };

  const handleOneDriveSignIn = async () => {
    setAuthBusy(true);
    setErrorMsg(null);
    try {
      const res = await signInWithOneDrive();
      setOdConnected(true);
      setOdUser(res.user);
      setOdFolderStack([{ id: "root", name: "OneDrive" }]);
      setOdSharedWithMe(false);
      await loadOneDrive({ queryText: searchQuery });
    } catch (err: any) {
      setErrorMsg(
        err?.message || "Microsoft OneDrive sign-in was cancelled or failed."
      );
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    if (provider === "google_drive") {
      await signOutWorkspace();
      setGToken(null);
      setGUserEmail(null);
      setGEntries([]);
    } else if (provider === "onedrive") {
      await signOutOneDrive();
      setOdConnected(false);
      setOdUser(null);
      setOdEntries([]);
    }
    setSelectedIds({});
    setErrorMsg(null);
  };

  const handleRefreshList = (overrideQuery?: string) => {
    const q = overrideQuery !== undefined ? overrideQuery : searchQuery;
    if (provider === "google_drive" && gToken) {
      const folderId = gFolderStack[gFolderStack.length - 1]?.id || "root";
      void loadGoogleDrive(gToken, {
        folderId,
        sharedWithMe: gSharedWithMe,
        queryText: q,
      });
    } else if (provider === "onedrive" && odConnected) {
      const folderId = odFolderStack[odFolderStack.length - 1]?.id || "root";
      void loadOneDrive({
        folderId,
        sharedWithMe: odSharedWithMe,
        queryText: q,
      });
    }
  };

  const handleOpenFolder = (id: string, name: string) => {
    setSearchQuery("");
    if (provider === "google_drive" && gToken) {
      setGSharedWithMe(false);
      setGFolderStack((prev) => [...prev, { id, name }]);
      void loadGoogleDrive(gToken, { folderId: id, sharedWithMe: false });
    } else if (provider === "onedrive" && odConnected) {
      setOdSharedWithMe(false);
      setOdFolderStack((prev) => [...prev, { id, name }]);
      void loadOneDrive({ folderId: id, sharedWithMe: false });
    }
  };

  const handleCrumbClick = (idx: number) => {
    setSearchQuery("");
    if (provider === "google_drive" && gToken) {
      const nextStack = gFolderStack.slice(0, idx + 1);
      setGFolderStack(nextStack);
      setGSharedWithMe(false);
      const targetId = nextStack[nextStack.length - 1]?.id || "root";
      void loadGoogleDrive(gToken, { folderId: targetId, sharedWithMe: false });
    } else if (provider === "onedrive" && odConnected) {
      const nextStack = odFolderStack.slice(0, idx + 1);
      setOdFolderStack(nextStack);
      setOdSharedWithMe(false);
      const targetId = nextStack[nextStack.length - 1]?.id || "root";
      void loadOneDrive({ folderId: targetId, sharedWithMe: false });
    }
  };

  const handleToggleShared = () => {
    if (provider === "google_drive" && gToken) {
      const next = !gSharedWithMe;
      setGSharedWithMe(next);
      const targetId = gFolderStack[gFolderStack.length - 1]?.id || "root";
      void loadGoogleDrive(gToken, {
        folderId: targetId,
        sharedWithMe: next,
        queryText: searchQuery,
      });
    } else if (provider === "onedrive" && odConnected) {
      const next = !odSharedWithMe;
      setOdSharedWithMe(next);
      const targetId = odFolderStack[odFolderStack.length - 1]?.id || "root";
      void loadOneDrive({
        folderId: targetId,
        sharedWithMe: next,
        queryText: searchQuery,
      });
    }
  };

  const handleImportItems = async (itemsToImport: any[]) => {
    if (importing || itemsToImport.length === 0) return;
    setImporting(true);
    setErrorMsg(null);

    try {
      const downloaded: Array<{
        rawFile: File;
        id?: string;
        webViewLink?: string;
        provider: CloudProviderId;
      }> = [];

      for (let i = 0; i < itemsToImport.length; i++) {
        const entry = itemsToImport[i];
        setProgressText(
          `Downloading ${entry.name} (${i + 1}/${itemsToImport.length})...`
        );
        if (entry._provider === "onedrive") {
          if (!odConnected) throw new Error("OneDrive session missing.");
          const rawFile = await downloadOneDriveFile(entry);
          downloaded.push({
            rawFile,
            id: entry.id,
            webViewLink: entry.webViewLink,
            provider: "onedrive",
          });
        } else {
          if (!gToken) throw new Error("Google Drive session missing.");
          const rawFile = await downloadGoogleDriveFile(gToken, entry);
          downloaded.push({
            rawFile,
            id: entry.id,
            webViewLink: entry.webViewLink,
            provider: "google_drive",
          });
        }
      }

      await processRawFilesAndDeliver(downloaded);
    } catch (err: any) {
      setErrorMsg(err?.message || "Failed to import selected cloud file(s).");
    } finally {
      setImporting(false);
      setProgressText("");
    }
  };

  const handleFetchCloudLink = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = cloudLinkUrl.trim();
    if (!trimmed || cloudLinkBusy || importing) return;
    setCloudLinkBusy(true);
    setImporting(true);
    setErrorMsg(null);
    setProgressText("Fetching cloud document directly (0 AI quota used)...");

    try {
      const resp = await fetch("/api/cloud/fetch-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: trimmed }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || "Unable to fetch document from link.");
      }

      const bytes = base64ToUint8Array(String(data.base64 || ""));
      const file = new File(
        [bytes],
        String(data.fileName || "cloud-resource"),
        { type: String(data.mimeType || "application/octet-stream") }
      );

      await processRawFilesAndDeliver([
        {
          rawFile: file,
          webViewLink: trimmed,
          provider: "cloud_link",
        },
      ]);
      setCloudLinkUrl("");
    } catch (err: any) {
      setErrorMsg(err?.message || "Failed to fetch file from link.");
    } finally {
      setCloudLinkBusy(false);
      setImporting(false);
      setProgressText("");
    }
  };

  const renderEntryIcon = (entry: any) => {
    if (entry.isFolder) return <Folder className="w-4 h-4 text-amber-500" />;
    const m = String(entry.mimeType || "").toLowerCase();
    const n = String(entry.name || "").toLowerCase();
    if (MODEL_FILE_REGEX.test(n)) return <Box className="w-4 h-4 text-indigo-500" />;
    if (m.startsWith("image/")) return <ImageIcon className="w-4 h-4" />;
    if (m.includes("spreadsheet") || n.endsWith(".xlsx") || n.endsWith(".csv")) {
      return <FileSpreadsheet className="w-4 h-4" />;
    }
    return <FileText className="w-4 h-4" />;
  };

  const currentOriginCallback =
    typeof window !== "undefined"
      ? `${window.location.origin}/auth/onedrive/callback`
      : odStatus?.defaultRedirectUri || "";

  const isSignedInForTab =
    provider === "google_drive" ? Boolean(gToken) : odConnected;
  const activeCrumbs =
    provider === "google_drive" ? gFolderStack : odFolderStack;
  const isSharedMode =
    provider === "google_drive" ? gSharedWithMe : odSharedWithMe;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 print:hidden">
      <div className="w-full max-w-2xl rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-dim)] text-[var(--text-primary)] p-5 sm:p-6 space-y-4 shadow-2xl max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-[var(--border-dim)] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-xl bg-[var(--color-accent-soft)] text-[var(--color-accent)] shrink-0">
              <Cloud className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-display text-base font-semibold truncate text-[var(--text-primary)]">
                Google Drive &amp; OneDrive Connectors
              </h3>
              <p className="text-xs text-[var(--text-muted)] truncate">
                {contextLabel
                  ? `Pull lecture PDFs, Word docs, or past papers directly into ${contextLabel} without pasting or burning AI quota`
                  : "Pull notes, slides, past papers, or 3D models straight from Google Drive, OneDrive, or any share link"}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {provider !== "cloud_link" && isSignedInForTab && (
              <button
                type="button"
                onClick={handleSignOut}
                title={`Disconnect ${
                  provider === "google_drive" ? "Google Drive" : "OneDrive"
                }`}
                className="px-2.5 py-1.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[11px] font-medium text-[var(--text-muted)] hover:text-red-600 inline-flex items-center gap-1 cursor-pointer"
              >
                <LogOut className="w-3 h-3" />
                Sign out
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Provider Tabs */}
        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] shrink-0">
          {(
            [
              {
                id: "google_drive",
                label: "Google Drive",
                sub: gUserEmail ? "Connected" : "OAuth",
              },
              {
                id: "onedrive",
                label: "OneDrive",
                sub: odConnected
                  ? "Connected"
                  : odStatus?.configured
                  ? "Microsoft"
                  : "Link / Setup",
              },
              {
                id: "cloud_link",
                label: "Share Link",
                sub: "No Sign-in",
              },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setProvider(tab.id);
                setErrorMsg(null);
                setSelectedIds({});
              }}
              className={`px-2.5 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                provider === tab.id
                  ? "bg-[var(--bg-surface)] text-[var(--color-accent)]"
                  : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              }`}
            >
              {tab.id === "cloud_link" ? (
                <Link2 className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <HardDrive className="w-3.5 h-3.5 shrink-0" />
              )}
              <span className="truncate">{tab.label}</span>
              <span className="hidden sm:inline text-[10px] opacity-70 font-normal">
                · {tab.sub}
              </span>
            </button>
          ))}
        </div>

        {/* Optional Destination / Organization Controls */}
        {headerSlot && (
          <div className="shrink-0 rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] p-3">
            {headerSlot}
          </div>
        )}

        {/* Main Body */}
        <div className="flex-1 min-h-0 overflow-y-auto space-y-3 pr-0.5">
          {provider === "cloud_link" ? (
            <form onSubmit={handleFetchCloudLink} className="space-y-3 py-2">
              <div className="p-4 rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] space-y-2.5">
                <div className="flex items-center gap-2">
                  <Link2 className="w-4 h-4 text-[var(--color-accent)]" />
                  <h4 className="text-xs font-bold text-[var(--text-primary)]">
                    Paste a Google Drive, OneDrive, or Public Medical Link
                  </h4>
                </div>
                <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                  Supports <span className="font-mono">drive.google.com/file/d/...</span>,{" "}
                  <span className="font-mono">docs.google.com</span> (Docs, Slides, Sheets),{" "}
                  <span className="font-mono">1drv.ms / onedrive.live.com</span> share links,
                  direct PDFs, Word docs, or public <span className="font-mono">.glb/.fbx</span> links.
                </p>
                <div className="flex gap-2">
                  <input
                    type="url"
                    required
                    value={cloudLinkUrl}
                    onChange={(e) => setCloudLinkUrl(e.target.value)}
                    placeholder="https://drive.google.com/file/d/... or https://1drv.ms/..."
                    className="flex-1 px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-surface)] text-[var(--text-primary)] text-xs outline-none focus:border-[var(--color-accent)]"
                  />
                  <button
                    type="submit"
                    disabled={cloudLinkBusy || importing || !cloudLinkUrl.trim()}
                    className="px-4 py-2 rounded-xl bg-[var(--color-accent)] hover:brightness-110 text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50 shrink-0 cursor-pointer"
                  >
                    {cloudLinkBusy ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5" />
                    )}
                    Fetch &amp; Plug In
                  </button>
                </div>
              </div>
            </form>
          ) : !isSignedInForTab ? (
            provider === "google_drive" ? (
              <div className="py-7 px-4 text-center space-y-4">
                <div className="w-12 h-12 rounded-2xl bg-[var(--color-accent-soft)] mx-auto flex items-center justify-center text-[var(--color-accent)]">
                  <HardDrive className="w-6 h-6" />
                </div>
                <div className="space-y-1 max-w-md mx-auto">
                  <h4 className="text-sm font-bold text-[var(--text-primary)]">Connect Your Google Drive</h4>
                  <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                    Browse folders, Shared with me files, lecture PDFs, Google Docs,
                    past year papers, or compressed 3D Z-Anatomy files and plug them
                    straight into Meridian Med&apos;s AI tools.
                  </p>
                </div>

                {!isWorkspaceConfigured && (
                  <p className="text-xs text-amber-600 dark:text-amber-400">
                    Google Workspace OAuth configuration is missing in this build.
                  </p>
                )}

                <div className="flex justify-center">
                  <button
                    type="button"
                    disabled={authBusy || !isWorkspaceConfigured}
                    onClick={handleGoogleSignIn}
                    className="inline-flex items-center gap-3 px-5 py-2.5 rounded-full bg-white dark:bg-[#131314] border border-[#747775] dark:border-[#8E918F] hover:bg-[#F8FAFD] dark:hover:bg-[#282A2C] text-sm font-medium text-[#1F1F1F] dark:text-[#E3E3E3] shadow-xs transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    {authBusy ? (
                      <Loader2 className="w-4 h-4 animate-spin text-[#0B57D0]" />
                    ) : (
                      <svg
                        className="w-4 h-4 shrink-0"
                        viewBox="0 0 24 24"
                        aria-hidden="true"
                      >
                        <path
                          fill="#4285F4"
                          d="M23.745 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-8.97z"
                        />
                        <path
                          fill="#34A853"
                          d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.37 24 12 24z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
                        />
                        <path
                          fill="#EA4335"
                          d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.37 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
                        />
                      </svg>
                    )}
                    <span>Sign in with Google Drive</span>
                  </button>
                </div>

                {isEmbeddedIframe && (
                  <div className="max-w-md mx-auto rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] p-3 text-left space-y-2">
                    <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                      Running inside an embedded preview frame? Browser security may block Google sign-in popups here. You can copy this URL to open it in a full browser tab, or paste any share link directly.
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          if (typeof navigator !== "undefined" && navigator.clipboard) {
                            void navigator.clipboard.writeText(window.location.href);
                            setCopiedAppUrl(true);
                            window.setTimeout(() => setCopiedAppUrl(false), 2500);
                          }
                        }}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-surface)] text-[11px] font-semibold hover:border-[var(--color-accent)] cursor-pointer"
                      >
                        {copiedAppUrl ? (
                          <Check className="w-3 h-3 text-emerald-600" />
                        ) : (
                          <Copy className="w-3 h-3 text-[var(--color-accent)]" />
                        )}
                        {copiedAppUrl ? "Copied URL!" : "Copy App URL"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setProvider("cloud_link")}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[var(--color-accent-soft)] text-[var(--color-accent)] text-[11px] font-semibold hover:brightness-95 cursor-pointer"
                      >
                        <Link2 className="w-3 h-3" />
                        Use Cloud Link Plug-In
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="py-5 px-4 space-y-4">
                <div className="text-center space-y-1 max-w-md mx-auto">
                  <div className="w-11 h-11 rounded-2xl bg-[#EEF4FF] dark:bg-[#1E2A44] mx-auto flex items-center justify-center text-[#0078D4] dark:text-[#66B2FF]">
                    <Cloud className="w-5 h-5" />
                  </div>
                  <h4 className="text-sm font-bold text-[var(--text-primary)]">
                    Connect Microsoft OneDrive
                  </h4>
                  <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                    Sign in to Microsoft OneDrive / UCT Office 365 to browse
                    lecture slides, Word notes, and Z-Anatomy model packs.
                  </p>
                </div>

                {odStatus?.configured ? (
                  <div className="space-y-3">
                    <div className="flex justify-center">
                      <button
                        type="button"
                        disabled={authBusy}
                        onClick={handleOneDriveSignIn}
                        className="inline-flex items-center gap-2.5 px-5 py-2.5 rounded-full bg-[#0078D4] hover:bg-[#106EBE] text-white text-sm font-medium shadow-xs disabled:opacity-50 cursor-pointer"
                      >
                        {authBusy ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Cloud className="w-4 h-4" />
                        )}
                        <span>Sign in with Microsoft OneDrive</span>
                      </button>
                    </div>
                    {isEmbeddedIframe && (
                      <div className="max-w-md mx-auto rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] p-3 text-left space-y-2">
                        <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                          If Microsoft OAuth popup is blocked inside an embedded preview, copy this URL to a standalone browser tab or switch to the Cloud Link Plug-In tab.
                        </p>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              if (typeof navigator !== "undefined" && navigator.clipboard) {
                                void navigator.clipboard.writeText(window.location.href);
                                setCopiedAppUrl(true);
                                window.setTimeout(() => setCopiedAppUrl(false), 2500);
                              }
                            }}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-surface)] text-[11px] font-semibold hover:border-[var(--color-accent)] cursor-pointer"
                          >
                            {copiedAppUrl ? (
                              <Check className="w-3 h-3 text-emerald-600" />
                            ) : (
                              <Copy className="w-3 h-3 text-[var(--color-accent)]" />
                            )}
                            {copiedAppUrl ? "Copied URL!" : "Copy App URL"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setProvider("cloud_link")}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[var(--color-accent-soft)] text-[var(--color-accent)] text-[11px] font-semibold hover:brightness-95 cursor-pointer"
                          >
                            <Link2 className="w-3 h-3" />
                            Use Cloud Link Plug-In
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-3 max-w-lg mx-auto">
                    <div className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] p-3.5 text-left space-y-2.5">
                      <p className="text-xs font-semibold text-[var(--text-primary)]">
                        Two ways to pull your OneDrive files:
                      </p>
                      <div className="space-y-1.5 text-[11px] text-[var(--text-muted)] leading-relaxed">
                        <p>
                          <strong className="text-[var(--text-primary)]">Option 1 · Instant Share Link (Works Right Now):</strong>{" "}
                          Paste any OneDrive / SharePoint share link (<span className="font-mono">1drv.ms/...</span> or <span className="font-mono">onedrive.live.com/...</span>) below to pull it directly with zero AI usage.
                        </p>
                        <form onSubmit={handleFetchCloudLink} className="flex gap-1.5 pt-1">
                          <input
                            type="url"
                            value={cloudLinkUrl}
                            onChange={(e) => setCloudLinkUrl(e.target.value)}
                            placeholder="https://1drv.ms/... or https://onedrive.live.com/..."
                            className="flex-1 px-2.5 py-1.5 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)] outline-none focus:border-[var(--color-accent)]"
                          />
                          <button
                            type="submit"
                            disabled={cloudLinkBusy || importing || !cloudLinkUrl.trim()}
                            className="px-3 py-1.5 rounded-lg bg-[#0078D4] hover:bg-[#106EBE] text-white text-xs font-semibold shrink-0 disabled:opacity-50 cursor-pointer"
                          >
                            {cloudLinkBusy ? "Fetching..." : "Import Link"}
                          </button>
                        </form>
                      </div>
                      <div className="pt-2 border-t border-[var(--border-dim)] space-y-1.5 text-[11px] text-[var(--text-muted)]">
                        <p>
                          <strong className="text-[var(--text-primary)]">Option 2 · Full Microsoft Folder Browser:</strong>{" "}
                          Add <code className="px-1 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-dim)]">ONEDRIVE_CLIENT_ID</code> and{" "}
                          <code className="px-1 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-dim)]">ONEDRIVE_CLIENT_SECRET</code> in{" "}
                          <strong>Settings &rarr; Secrets</strong> using this Azure Redirect URI:
                        </p>
                        <div className="flex items-center gap-1.5">
                          <code className="flex-1 px-2 py-1 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-dim)] text-[10.5px] font-mono text-[var(--text-primary)] truncate">
                            {currentOriginCallback}
                          </code>
                          <button
                            type="button"
                            onClick={() => {
                              if (typeof navigator !== "undefined" && navigator.clipboard && currentOriginCallback) {
                                void navigator.clipboard.writeText(currentOriginCallback);
                                setCopiedUri(currentOriginCallback);
                                window.setTimeout(() => setCopiedUri(null), 2500);
                              }
                            }}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-surface)] text-[10.5px] font-semibold text-[var(--text-primary)] hover:border-[var(--color-accent)] shrink-0 cursor-pointer"
                          >
                            {copiedUri === currentOriginCallback ? (
                              <Check className="w-3 h-3 text-emerald-600" />
                            ) : (
                              <Copy className="w-3 h-3 text-[var(--color-accent)]" />
                            )}
                            {copiedUri === currentOriginCallback ? "Copied" : "Copy URI"}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )
          ) : (
            <>
              {/* Search, Shared & Filter Toolbar */}
              <div className="space-y-2">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleRefreshList(searchQuery);
                  }}
                  className="flex gap-2"
                >
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-2.5" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={`Search ${
                        provider === "google_drive" ? "Google Drive" : "OneDrive"
                      } (e.g. Anatomy, Past Paper, .glb)...`}
                      className="w-full pl-9 pr-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[var(--text-primary)] text-xs outline-none focus:border-[var(--color-accent)]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loadingList}
                    className="px-3 py-2 rounded-xl bg-[var(--color-accent)] hover:brightness-110 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                  >
                    Search
                  </button>
                  <button
                    type="button"
                    disabled={loadingList}
                    onClick={() => handleRefreshList()}
                    title="Refresh cloud folder"
                    className="p-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[var(--color-accent)]/40 cursor-pointer"
                  >
                    <RefreshCw
                      className={`w-4 h-4 ${loadingList ? "animate-spin" : ""}`}
                    />
                  </button>
                </form>

                {/* Folder Breadcrumbs & Shared Toggle */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <div className="flex flex-wrap items-center gap-1 min-w-0">
                    {activeCrumbs.map((crumb, idx) => (
                      <React.Fragment key={crumb.id}>
                        {idx > 0 && (
                          <ChevronRight className="w-3 h-3 text-[var(--text-muted)]" />
                        )}
                        <button
                          type="button"
                          onClick={() => handleCrumbClick(idx)}
                          className={`px-2 py-0.5 rounded-lg font-medium truncate max-w-[140px] cursor-pointer ${
                            !isSharedMode && idx === activeCrumbs.length - 1
                              ? "bg-[var(--color-accent-soft)] text-[var(--color-accent)]"
                              : "text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                          }`}
                        >
                          {crumb.name}
                        </button>
                      </React.Fragment>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={handleToggleShared}
                    className={`px-2.5 py-1 rounded-lg font-medium inline-flex items-center gap-1 transition-colors cursor-pointer ${
                      isSharedMode
                        ? "bg-[var(--color-accent)] text-white"
                        : "bg-[var(--bg-elevated)] border border-[var(--border-dim)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    <Users className="w-3 h-3" />
                    Shared with me
                  </button>
                </div>

                {/* Type filter chips + Select All Files */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { id: "all", label: `All (${activeEntries.length})` },
                        { id: "pdf", label: "PDFs" },
                        { id: "docs", label: "Docs & Slides" },
                        ...(allowModelFiles
                          ? [{ id: "models", label: "3D Models (.glb/.fbx)" }]
                          : []),
                        { id: "other", label: "Images & Other" },
                      ] as const
                    ).map((chip) => (
                      <button
                        key={chip.id}
                        type="button"
                        onClick={() => setFilterType(chip.id as DriveFilter)}
                        className={`px-2.5 py-1 rounded-lg font-medium transition-colors cursor-pointer ${
                          filterType === chip.id
                            ? "bg-[var(--color-accent)] text-white"
                            : "bg-[var(--bg-elevated)] border border-[var(--border-dim)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                        }`}
                      >
                        {chip.label}
                      </button>
                    ))}
                  </div>
                  {activeSelectableFiles.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        const allChecked = activeSelectableFiles.every((f) => selectedIds[f.id]);
                        if (allChecked) {
                          setSelectedIds({});
                        } else {
                          const next: Record<string, boolean> = {};
                          activeSelectableFiles.forEach((f) => {
                            next[f.id] = true;
                          });
                          setSelectedIds(next);
                        }
                      }}
                      className="px-2.5 py-1 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-elevated)] font-medium text-[var(--text-primary)] hover:border-[var(--color-accent)] cursor-pointer"
                    >
                      {activeSelectableFiles.every((f) => selectedIds[f.id])
                        ? "Deselect All"
                        : `Select All (${activeSelectableFiles.length})`}
                    </button>
                  )}
                </div>
              </div>

              {/* Directory & File List */}
              <div className="space-y-1.5 max-h-[270px] overflow-y-auto pr-1">
                {loadingList ? (
                  <div className="py-10 text-center text-xs text-[var(--text-muted)] flex items-center justify-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Loading {provider === "google_drive" ? "Google Drive" : "OneDrive"}...
                  </div>
                ) : activeEntries.length === 0 ? (
                  <div className="py-10 text-center text-xs text-[var(--text-muted)]">
                    No matching files or folders here. Try clearing search or switching filter.
                  </div>
                ) : (
                  activeEntries.map((entry: any) => {
                    if (entry.isFolder) {
                      return (
                        <button
                          key={entry.id}
                          type="button"
                          onClick={() => handleOpenFolder(entry.id, entry.name)}
                          className="w-full text-left px-3 py-2.5 rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] hover:border-amber-400 flex items-center justify-between gap-3 transition-all cursor-pointer"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="p-2 rounded-lg bg-amber-50 dark:bg-amber-950/40 shrink-0">
                              {renderEntryIcon(entry)}
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-semibold truncate text-[var(--text-primary)]">
                                {entry.name}
                              </p>
                              <p className="text-[10px] text-[var(--text-muted)]">
                                Folder · Open
                              </p>
                            </div>
                          </div>
                          <ChevronRight className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                        </button>
                      );
                    }

                    const checked = Boolean(selectedIds[entry.id]);
                    return (
                      <div
                        key={entry.id}
                        className={`p-3 rounded-2xl border transition-all flex items-center justify-between gap-2.5 ${
                          checked
                            ? "border-[var(--color-accent)] bg-[var(--color-accent-soft)]"
                            : "border-[var(--border-dim)] bg-[var(--bg-elevated)] hover:border-[var(--color-accent)]/50"
                        }`}
                      >
                        <button
                          type="button"
                          disabled={importing}
                          onClick={() =>
                            setSelectedIds((prev) => ({
                              ...prev,
                              [entry.id]: !prev[entry.id],
                            }))
                          }
                          className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                        >
                          {checked ? (
                            <CheckSquare className="w-4 h-4 text-[var(--color-accent)] shrink-0" />
                          ) : (
                            <Square className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                          )}
                          <div className="p-1.5 rounded-lg bg-[var(--color-accent-soft)] text-[var(--color-accent)] shrink-0">
                            {renderEntryIcon(entry)}
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-semibold truncate text-[var(--text-primary)]">
                              {entry.name}
                            </p>
                            <p className="text-[10px] text-[var(--text-muted)] truncate font-mono tabular-nums">
                              {entry.isGoogleNative
                                ? "Google Workspace Doc (auto-exports)"
                                : entry.sizeBytes
                                ? formatBytes(entry.sizeBytes)
                                : "Cloud File"}
                              {entry.modifiedTime
                                ? ` · Updated ${String(entry.modifiedTime).slice(0, 10)}`
                                : ""}
                            </p>
                          </div>
                        </button>

                        <button
                          type="button"
                          disabled={importing}
                          onClick={() => void handleImportItems([entry])}
                          className="px-2.5 py-1.5 rounded-xl bg-[var(--color-accent-soft)] text-[var(--color-accent)] text-[11px] font-semibold hover:brightness-95 shrink-0 disabled:opacity-50 cursor-pointer"
                        >
                          {AI_ACTION_META[chosenAiAction].short}
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </>
          )}

          {errorMsg && (
            <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300">
              {errorMsg}
            </div>
          )}

          {importing && progressText && (
            <div className="p-3 rounded-xl bg-[var(--color-accent-soft)] text-xs font-medium text-[var(--color-accent)] flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin shrink-0" />
              <span>{progressText}</span>
            </div>
          )}
        </div>

        {/* AI Plug-In Pipeline Bar & Batch Action */}
        <div className="pt-3 border-t border-[var(--border-dim)] space-y-2.5 shrink-0">
          {supportedAiActions.length > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-[var(--text-muted)] inline-flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                After import (optional AI):
              </span>
              <div className="flex flex-wrap gap-1">
                {supportedAiActions.map((act) => (
                  <button
                    key={act}
                    type="button"
                    onClick={() => setChosenAiAction(act)}
                    className={`px-2 py-1 rounded-lg text-[10px] font-semibold transition-colors cursor-pointer ${
                      chosenAiAction === act
                        ? "bg-[var(--color-accent)] text-white"
                        : "bg-[var(--bg-elevated)] border border-[var(--border-dim)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {AI_ACTION_META[act].label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="flex items-center justify-between gap-3 text-[11px] text-[var(--text-muted)]">
            <span className="truncate">
              {provider === "google_drive" && gUserEmail
                ? `Google Drive: ${gUserEmail}`
                : provider === "onedrive" && odUser
                ? `OneDrive: ${odUser.email || odUser.displayName}`
                : "PDFs, Docs, Slides & 3D meshes process cleanly on import"}
            </span>

            {provider !== "cloud_link" && selectedCount > 0 && (
              <button
                type="button"
                disabled={importing}
                onClick={() => {
                  const chosen = activeSelectableFiles.filter(
                    (f) => selectedIds[f.id]
                  );
                  void handleImportItems(chosen);
                }}
                className="px-3.5 py-1.5 rounded-xl bg-[var(--color-accent)] hover:brightness-110 text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 disabled:opacity-50 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {AI_ACTION_META[chosenAiAction].short} Selected ({selectedCount})
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
