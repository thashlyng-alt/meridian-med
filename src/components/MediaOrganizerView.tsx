import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  CloudUpload,
  Download,
  ExternalLink,
  FileText,
  Film,
  FolderHeart,
  FolderOpen,
  FolderPlus,
  Images,
  Layers,
  Loader2,
  RotateCcw,
  Search,
  ShieldAlert,
  Sparkles,
  Square,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import type { UserProfile } from "../types";
import { FileDropzone } from "./FileDropzone";
import { formatBytes } from "../utils/fileVault";
import {
  computeQuickHash,
  createImageThumbnail,
  deleteMediaItemsPermanent,
  detectMediaAutoFlags,
  getMediaBlob,
  listMediaItems,
  loadMediaAlbums,
  saveMediaAlbums,
  saveMediaItem,
  updateMediaMetaBatch,
  type MediaAutoFlag,
  type MediaOrganizerItem,
} from "../utils/mediaVault";
import {
  findOrCreateDriveFolder,
  getCachedToken,
  signInWithGoogleWorkspace,
  uploadFileToGoogleDrive,
} from "../utils/googleWorkspace";

interface MediaOrganizerViewProps {
  profile: UserProfile;
}

type FilterBucket =
  | "all"
  | "unsorted"
  | "extras"
  | "duplicate"
  | "screenshot"
  | "whatsapp"
  | "large"
  | "trash"
  | `album:${string}`;

const FLAG_META: Record<MediaAutoFlag, { label: string; cls: string }> = {
  duplicate: {
    label: "Duplicate",
    cls: "bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300",
  },
  screenshot: {
    label: "Screenshot",
    cls: "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
  },
  whatsapp: {
    label: "WhatsApp",
    cls: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300",
  },
  large: {
    label: "10MB+",
    cls: "bg-purple-100 text-purple-800 dark:bg-purple-950/60 dark:text-purple-300",
  },
  video: {
    label: "Video",
    cls: "bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300",
  },
};

export const MediaOrganizerView: React.FC<MediaOrganizerViewProps> = () => {
  const [items, setItems] = useState<MediaOrganizerItem[]>([]);
  const [albums, setAlbums] = useState<string[]>(() => loadMediaAlbums());
  const [loadingVault, setLoadingVault] = useState(true);
  const [importing, setImporting] = useState(false);
  const [importStatus, setImportStatus] = useState("");
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [bucket, setBucket] = useState<FilterBucket>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [newAlbumInput, setNewAlbumInput] = useState("");
  const [showNewAlbumBox, setShowNewAlbumBox] = useState(false);

  // Quick Triage Mode (1-by-1 swipe/tap sorting on Samsung A16 / Tab 11)
  const [triageMode, setTriageMode] = useState(false);
  const [triageIdx, setTriageIdx] = useState(0);

  // Preview Modal
  const [previewItem, setPreviewItem] = useState<MediaOrganizerItem | null>(null);
  const [previewBlobUrl, setPreviewBlobUrl] = useState<string | null>(null);

  // Google Drive Album Backup
  const [backingUpAlbum, setBackingUpAlbum] = useState(false);

  // Desktop Folder Mode (Lenovo Laptop Chrome/Edge File System Access API)
  const diskDirHandleRef = useRef<any>(null);
  const diskFileHandlesRef = useRef<Record<string, any>>({});
  const [diskFolderName, setDiskFolderName] = useState<string | null>(null);
  const supportsDirectoryPicker =
    typeof window !== "undefined" && "showDirectoryPicker" in window;

  // STRICT 3-STEP "ARE YOU SURE?" DELETE CONFIRMATION GATE
  const [deleteTargetIds, setDeleteTargetIds] = useState<string[] | null>(null);
  const [deleteStep, setDeleteStep] = useState<1 | 2 | 3>(1);
  const [deleteCheckboxChecked, setDeleteCheckboxChecked] = useState(false);
  const [deleteTypedConfirm, setDeleteTypedConfirm] = useState("");
  const [deletingNow, setDeletingNow] = useState(false);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg(null), 3500);
  };

  useEffect(() => {
    let active = true;
    (async () => {
      const loaded = await listMediaItems();
      if (active) {
        setItems(loaded);
        setLoadingVault(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    saveMediaAlbums(albums);
  }, [albums]);

  useEffect(() => {
    return () => {
      if (previewBlobUrl) URL.revokeObjectURL(previewBlobUrl);
    };
  }, [previewBlobUrl]);

  const activeItems = useMemo(
    () => items.filter((i) => i.status === "active"),
    [items]
  );
  const trashItems = useMemo(
    () => items.filter((i) => i.status === "trash"),
    [items]
  );

  const isExtraCandidate = (item: MediaOrganizerItem) =>
    item.autoFlags.includes("duplicate") ||
    item.autoFlags.includes("screenshot") ||
    item.autoFlags.includes("whatsapp") ||
    item.autoFlags.includes("large");

  const counts = useMemo(() => {
    return {
      all: activeItems.length,
      unsorted: activeItems.filter((i) => i.album === "Unsorted").length,
      extras: activeItems.filter(isExtraCandidate).length,
      duplicate: activeItems.filter((i) => i.autoFlags.includes("duplicate")).length,
      screenshot: activeItems.filter((i) => i.autoFlags.includes("screenshot")).length,
      whatsapp: activeItems.filter((i) => i.autoFlags.includes("whatsapp")).length,
      large: activeItems.filter((i) => i.autoFlags.includes("large")).length,
      trash: trashItems.length,
    };
  }, [activeItems, trashItems]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (bucket === "trash") {
        if (item.status !== "trash") return false;
      } else {
        if (item.status !== "active") return false;
        if (bucket === "unsorted" && item.album !== "Unsorted") return false;
        if (bucket === "extras" && !isExtraCandidate(item)) return false;
        if (
          (bucket === "duplicate" ||
            bucket === "screenshot" ||
            bucket === "whatsapp" ||
            bucket === "large") &&
          !item.autoFlags.includes(bucket)
        ) {
          return false;
        }
        if (bucket.startsWith("album:")) {
          const targetAlbum = bucket.slice(6);
          if (item.album !== targetAlbum) return false;
        }
      }
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.album.toLowerCase().includes(q) ||
        item.autoFlags.some((f) => f.includes(q))
      );
    });
  }, [items, bucket, searchQuery]);

  // =========================================================================
  // 1. IMPORT MEDIA (SAMSUNG A16 / TAB 11 / LAPTOP) & DESKTOP FOLDER SCAN
  // =========================================================================
  const handleImportFiles = async (files: File[]) => {
    if (files.length === 0) return;
    setImporting(true);
    const seenHashes = new Set(activeItems.map((i) => i.sha256));
    const imported: MediaOrganizerItem[] = [];

    try {
      for (let idx = 0; idx < files.length; idx++) {
        const file = files[idx];
        setImportStatus(`Analyzing ${file.name} (${idx + 1}/${files.length})...`);
        const sha256 = await computeQuickHash(file);
        const autoFlags = detectMediaAutoFlags(file, sha256, seenHashes);
        seenHashes.add(sha256);

        const thumbnailDataUrl = await createImageThumbnail(file);
        const id = `media-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        const defaultAlbum = bucket.startsWith("album:")
          ? bucket.slice(6)
          : "Unsorted";

        const record: MediaOrganizerItem = {
          id,
          name: file.name,
          mimeType: file.type || "application/octet-stream",
          sizeBytes: file.size,
          lastModified: file.lastModified || Date.now(),
          sha256,
          album: defaultAlbum,
          autoFlags,
          status: "active",
          addedAt: Date.now() + idx,
          thumbnailDataUrl,
          sourceKind: "indexeddb",
        };

        const saved = await saveMediaItem(record, file);
        if (saved) imported.push(record);
      }

      if (imported.length > 0) {
        setItems((prev) => [...imported, ...prev]);
        showToast(
          `Imported ${imported.length} file${imported.length === 1 ? "" : "s"} (${
            imported.filter((i) => i.autoFlags.includes("duplicate")).length
          } duplicate flagged)`
        );
      } else {
        showToast("Could not save files (check browser storage space).");
      }
    } finally {
      setImporting(false);
      setImportStatus("");
    }
  };

  const handleOpenDesktopFolder = async () => {
    if (!supportsDirectoryPicker) return;
    try {
      const dirHandle = await (window as any).showDirectoryPicker({
        mode: "readwrite",
      });
      diskDirHandleRef.current = dirHandle;
      setDiskFolderName(dirHandle.name);
      setImporting(true);
      setImportStatus(`Scanning folder "${dirHandle.name}"...`);

      const seenHashes = new Set(activeItems.map((i) => i.sha256));
      const scanned: MediaOrganizerItem[] = [];
      let count = 0;

      for await (const [entryName, handle] of dirHandle.entries()) {
        if (handle.kind !== "file") continue;
        if (count >= 350) break;
        count += 1;
        setImportStatus(`Scanning ${entryName} (${count})...`);
        try {
          const file = await handle.getFile();
          const sha256 = await computeQuickHash(file);
          const autoFlags = detectMediaAutoFlags(file, sha256, seenHashes);
          seenHashes.add(sha256);
          const thumbnailDataUrl = await createImageThumbnail(file);
          const id = `disk-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

          diskFileHandlesRef.current[id] = handle;
          const record: MediaOrganizerItem = {
            id,
            name: file.name,
            mimeType: file.type || "application/octet-stream",
            sizeBytes: file.size,
            lastModified: file.lastModified || Date.now(),
            sha256,
            album: "Unsorted",
            autoFlags,
            status: "active",
            addedAt: Date.now() + count,
            thumbnailDataUrl,
            sourceKind: "disk_folder",
          };
          await saveMediaItem(record);
          scanned.push(record);
        } catch {
          /* skip unreadable file */
        }
      }

      setItems((prev) => [
        ...scanned,
        ...prev.filter((p) => p.sourceKind !== "disk_folder"),
      ]);
      showToast(`Scanned ${scanned.length} files from "${dirHandle.name}"`);
    } catch (err: any) {
      if (err?.name !== "AbortError") {
        showToast(err?.message || "Could not open folder.");
      }
    } finally {
      setImporting(false);
      setImportStatus("");
    }
  };

  // =========================================================================
  // 2. SORTING INTO ALBUMS (FRIENDS, ARCHANA, ETC.) & SOFT TRASH TRAY
  // =========================================================================
  const handleAddAlbum = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newAlbumInput.trim();
    if (!clean) return;
    if (!albums.some((a) => a.toLowerCase() === clean.toLowerCase())) {
      setAlbums((prev) => [...prev, clean]);
      showToast(`Created album "${clean}"`);
    }
    setNewAlbumInput("");
    setShowNewAlbumBox(false);
  };

  const assignAlbum = async (targetIds: string[], albumName: string) => {
    if (targetIds.length === 0) return;
    const idSet = new Set(targetIds);
    const updated: MediaOrganizerItem[] = [];
    const nextAll = items.map((it) => {
      if (!idSet.has(it.id)) return it;
      const next = { ...it, album: albumName, status: "active" as const };
      updated.push(next);
      return next;
    });
    setItems(nextAll);
    setSelectedIds((prev) => prev.filter((id) => !idSet.has(id)));
    await updateMediaMetaBatch(updated);
    showToast(
      `Sorted ${updated.length} item${updated.length === 1 ? "" : "s"} into "${albumName}"`
    );
  };

  const moveToTrashReview = async (targetIds: string[]) => {
    if (targetIds.length === 0) return;
    const idSet = new Set(targetIds);
    const updated: MediaOrganizerItem[] = [];
    const nextAll = items.map((it) => {
      if (!idSet.has(it.id)) return it;
      const next = { ...it, status: "trash" as const };
      updated.push(next);
      return next;
    });
    setItems(nextAll);
    setSelectedIds((prev) => prev.filter((id) => !idSet.has(id)));
    await updateMediaMetaBatch(updated);
    showToast(
      `Moved ${updated.length} item${updated.length === 1 ? "" : "s"} to Review Trash (safe, not deleted yet)`
    );
  };

  const restoreFromTrash = async (targetIds: string[]) => {
    if (targetIds.length === 0) return;
    const idSet = new Set(targetIds);
    const updated: MediaOrganizerItem[] = [];
    const nextAll = items.map((it) => {
      if (!idSet.has(it.id)) return it;
      const next = { ...it, status: "active" as const };
      updated.push(next);
      return next;
    });
    setItems(nextAll);
    setSelectedIds((prev) => prev.filter((id) => !idSet.has(id)));
    await updateMediaMetaBatch(updated);
    showToast(`Restored ${updated.length} item(s)`);
  };

  // =========================================================================
  // 3. STRICT 3-STEP "ARE YOU SURE?" PERMANENT DELETE GATE
  // =========================================================================
  const openDeleteGate = (ids: string[]) => {
    if (ids.length === 0) return;
    setDeleteTargetIds(ids);
    setDeleteStep(1);
    setDeleteCheckboxChecked(false);
    setDeleteTypedConfirm("");
  };

  const closeDeleteGate = () => {
    if (deletingNow) return;
    setDeleteTargetIds(null);
    setDeleteStep(1);
    setDeleteCheckboxChecked(false);
    setDeleteTypedConfirm("");
  };

  const deleteTargets = useMemo(() => {
    if (!deleteTargetIds) return [];
    const set = new Set(deleteTargetIds);
    return items.filter((i) => set.has(i.id));
  }, [deleteTargetIds, items]);

  const deleteTotalBytes = useMemo(
    () => deleteTargets.reduce((sum, i) => sum + i.sizeBytes, 0),
    [deleteTargets]
  );

  const deleteProtectedAlbumWarnings = useMemo(() => {
    return Array.from(
      new Set(
        deleteTargets
          .map((i) => i.album)
          .filter((alb) => alb && alb !== "Unsorted" && alb !== "Archive")
      )
    );
  }, [deleteTargets]);

  const handleExecutePermanentDelete = async () => {
    if (
      !deleteTargetIds ||
      deleteStep !== 3 ||
      !deleteCheckboxChecked ||
      deleteTypedConfirm.trim().toUpperCase() !== "DELETE"
    ) {
      return;
    }

    setDeletingNow(true);
    let diskRemoved = 0;
    try {
      for (const item of deleteTargets) {
        if (item.sourceKind === "disk_folder" && diskDirHandleRef.current) {
          try {
            await diskDirHandleRef.current.removeEntry(item.name);
            diskRemoved += 1;
          } catch {
            /* ignore if permission revoked or already moved */
          }
          delete diskFileHandlesRef.current[item.id];
        }
      }

      await deleteMediaItemsPermanent(deleteTargetIds);
      const idSet = new Set(deleteTargetIds);
      setItems((prev) => prev.filter((i) => !idSet.has(i.id)));
      setSelectedIds((prev) => prev.filter((id) => !idSet.has(id)));
      if (previewItem && idSet.has(previewItem.id)) setPreviewItem(null);

      showToast(
        diskRemoved > 0
          ? `Permanently deleted ${deleteTargetIds.length} files (${diskRemoved} removed from disk folder)`
          : `Permanently removed ${deleteTargetIds.length} files from Organizer Vault`
      );
      setDeleteTargetIds(null);
    } finally {
      setDeletingNow(false);
    }
  };

  // =========================================================================
  // 4. PREVIEW, CLEANUP CHECKLIST EXPORT & GOOGLE DRIVE ALBUM BACKUP
  // =========================================================================
  const resolveFileBlob = async (item: MediaOrganizerItem): Promise<Blob | null> => {
    if (item.sourceKind === "disk_folder" && diskFileHandlesRef.current[item.id]) {
      try {
        return await diskFileHandlesRef.current[item.id].getFile();
      } catch {
        return null;
      }
    }
    return getMediaBlob(item.id);
  };

  const handleOpenPreview = async (item: MediaOrganizerItem) => {
    if (previewBlobUrl) {
      URL.revokeObjectURL(previewBlobUrl);
      setPreviewBlobUrl(null);
    }
    setPreviewItem(item);
    const blob = await resolveFileBlob(item);
    if (blob) {
      setPreviewBlobUrl(URL.createObjectURL(blob));
    }
  };

  const handleDownloadItem = async (item: MediaOrganizerItem) => {
    const blob = await resolveFileBlob(item);
    if (!blob) {
      showToast("Original file handle unavailable.");
      return;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = item.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
  };

  const handleExportTrashChecklist = () => {
    const list = trashItems.length > 0 ? trashItems : filteredItems;
    if (list.length === 0) return;
    const text = [
      `Meridian Media Cleanup Checklist (${new Date().toISOString().split("T")[0]})`,
      `Use this list to remove unwanted copies from Samsung Gallery / Google Files:`,
      "",
      ...list.map(
        (i, idx) =>
          `${idx + 1}. ${i.name} | ${formatBytes(i.sizeBytes)} | Flags: ${
            i.autoFlags.join(", ") || "none"
          } | Date: ${new Date(i.lastModified).toISOString().split("T")[0]}`
      ),
    ].join("\n");
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Media_Cleanup_Checklist_${new Date().toISOString().split("T")[0]}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 5000);
    showToast("Exported cleanup checklist");
  };

  const handleBackupVisibleToDrive = async () => {
    const targets =
      selectedIds.length > 0
        ? activeItems.filter((i) => selectedIds.includes(i.id))
        : filteredItems.filter((i) => i.status === "active");
    if (targets.length === 0) {
      showToast("No active files in this view to back up.");
      return;
    }
    setBackingUpAlbum(true);
    try {
      let token = getCachedToken();
      if (!token) {
        const res = await signInWithGoogleWorkspace();
        token = res?.accessToken || null;
      }
      if (!token) throw new Error("Google Drive sign-in required.");

      const rootId = await findOrCreateDriveFolder(token, "Meridian Media");
      const folderCache: Record<string, string> = {};
      let uploadedCount = 0;
      const updated: MediaOrganizerItem[] = [];

      for (const item of targets.slice(0, 25)) {
        const albumName = item.album || "Unsorted";
        if (!folderCache[albumName]) {
          folderCache[albumName] = await findOrCreateDriveFolder(
            token,
            albumName,
            rootId
          );
        }
        const blob = await resolveFileBlob(item);
        if (!blob) continue;
        const uploaded = await uploadFileToGoogleDrive(
          token,
          blob,
          item.name,
          item.mimeType,
          folderCache[albumName]
        );
        uploadedCount += 1;
        updated.push({
          ...item,
          driveFileId: uploaded.id,
          driveWebLink: uploaded.webViewLink,
        });
      }

      if (updated.length > 0) {
        const map = new Map(updated.map((u) => [u.id, u]));
        setItems((prev) => prev.map((it) => map.get(it.id) || it));
        await updateMediaMetaBatch(updated);
      }
      showToast(`Backed up ${uploadedCount} file(s) to Google Drive / Meridian Media`);
    } catch (err: any) {
      showToast(err?.message || "Google Drive backup failed.");
    } finally {
      setBackingUpAlbum(false);
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const triageList = filteredItems;
  const currentTriageItem =
    triageList.length > 0 ? triageList[triageIdx % triageList.length] : null;

  return (
    <div className="flex-1 flex flex-col h-full bg-[#F8F9FA] dark:bg-[#131314] text-[#1F1F1F] dark:text-[#E3E3E3] overflow-hidden relative">
      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl bg-[#0B57D0] dark:bg-[#A8C7FA] text-white dark:text-[#041E49] text-xs font-semibold shadow-lg flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Header */}
      <div className="px-6 py-4 bg-white dark:bg-[#1E1F20] border-b border-[#E0E2E5] dark:border-[#333537] flex flex-col lg:flex-row lg:items-center justify-between gap-3 shrink-0">
        <div>
          <div className="flex items-center gap-2 text-xs text-[#5F6368] dark:text-[#9AA0A6] mb-0.5">
            <Images className="w-3.5 h-3.5 text-[#0B57D0] dark:text-[#A8C7FA]" />
            <span>Personal Media Sorter &amp; Safe Cleanup</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{counts.all} sorted/active</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums text-amber-600 dark:text-amber-400 font-semibold">
              {counts.extras} extra candidates
            </span>
          </div>
          <h1 className="font-display text-xl font-bold tracking-tight">
            Media Organizer (Friends, Archana &amp; Cleanup)
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {supportsDirectoryPicker && (
            <button
              type="button"
              onClick={() => void handleOpenDesktopFolder()}
              className="px-3.5 py-2 rounded-xl border border-[#DDE3EA] dark:border-[#333537] hover:bg-[#F0F4F9] dark:hover:bg-[#282A2C] text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <FolderOpen className="w-3.5 h-3.5 text-[#0B57D0] dark:text-[#A8C7FA]" />
              {diskFolderName ? `Folder: ${diskFolderName}` : "Scan Laptop / USB Folder"}
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setTriageMode((v) => !v);
              setTriageIdx(0);
            }}
            className={`px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 ${
              triageMode
                ? "bg-[#0B57D0] text-white border-[#0B57D0]"
                : "border-[#DDE3EA] dark:border-[#333537] hover:bg-[#F0F4F9] dark:hover:bg-[#282A2C]"
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            {triageMode ? "Grid View" : "Quick Sort Mode"}
          </button>

          <button
            type="button"
            disabled={backingUpAlbum}
            onClick={() => void handleBackupVisibleToDrive()}
            className="px-3.5 py-2 rounded-xl border border-[#DDE3EA] dark:border-[#333537] hover:bg-[#F0F4F9] dark:hover:bg-[#282A2C] text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
          >
            {backingUpAlbum ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <CloudUpload className="w-3.5 h-3.5 text-[#0B57D0] dark:text-[#A8C7FA]" />
            )}
            Backup to Drive
          </button>
        </div>
      </div>

      {/* Main Scrollable Body */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6">
        <div className="max-w-6xl mx-auto space-y-5">
          {/* Import Dropzone + Device Note */}
          <div className="bg-white dark:bg-[#1E1F20] rounded-2xl border border-[#DDE3EA] dark:border-[#333537] p-4 sm:p-5 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6]">
                Select photos, videos, screenshots, or files from your{" "}
                <strong>Samsung A16</strong>, <strong>Lenovo Tab 11</strong>, or{" "}
                <strong>Lenovo Laptop</strong>. Auto-detects duplicates, screenshots &amp; WhatsApp clutter locally—nothing syncs to study servers.
              </p>
              <button
                type="button"
                onClick={() => setShowNewAlbumBox((v) => !v)}
                className="px-3 py-1.5 rounded-xl border border-[#DDE3EA] dark:border-[#333537] hover:bg-[#F0F4F9] dark:hover:bg-[#282A2C] text-xs font-semibold inline-flex items-center gap-1.5 self-start shrink-0"
              >
                <FolderPlus className="w-3.5 h-3.5 text-[#0B57D0] dark:text-[#A8C7FA]" />
                New Person / Album
              </button>
            </div>

            {showNewAlbumBox && (
              <form onSubmit={handleAddAlbum} className="flex gap-2">
                <input
                  type="text"
                  value={newAlbumInput}
                  onChange={(e) => setNewAlbumInput(e.target.value)}
                  placeholder="Enter album or person name (e.g. Archana, College Friends, Trips)..."
                  className="flex-1 px-3 py-2 rounded-xl border border-[#DDE3EA] dark:border-[#333537] bg-[#F8F9FA] dark:bg-[#131314] text-xs"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#0B57D0] text-white text-xs font-semibold"
                >
                  Create
                </button>
              </form>
            )}

            <FileDropzone
              compact
              multiple
              isBusy={importing}
              busyLabel={importStatus || "Importing & scanning duplicates..."}
              title="Tap to pick Photos, Videos & Files (or drag & drop here)"
              subtitle="Auto-flags Duplicates, Screenshots, WhatsApp media & 10MB+ files · 3-Step Safe Delete"
              onFilesSelected={(files) => void handleImportFiles(files)}
            />
          </div>

          {/* Smart Filter Chips & Custom People Albums */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: "all", label: `All Active (${counts.all})` },
                  { id: "unsorted", label: `Unsorted (${counts.unsorted})` },
                  { id: "extras", label: `Extra / Clutter (${counts.extras})` },
                  { id: "duplicate", label: `Duplicates (${counts.duplicate})` },
                  { id: "screenshot", label: `Screenshots (${counts.screenshot})` },
                  { id: "whatsapp", label: `WhatsApp (${counts.whatsapp})` },
                  { id: "large", label: `10MB+ (${counts.large})` },
                  { id: "trash", label: `Review Trash (${counts.trash})` },
                ] as const
              ).map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => {
                    setBucket(chip.id);
                    setSelectedIds([]);
                    setTriageIdx(0);
                  }}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                    bucket === chip.id
                      ? chip.id === "trash"
                        ? "bg-rose-600 text-white border-rose-600"
                        : "bg-[#0B57D0] text-white border-[#0B57D0]"
                      : "bg-white dark:bg-[#1E1F20] border-[#DDE3EA] dark:border-[#333537] text-[#444746] dark:text-[#C4C7C5] hover:border-[#0B57D0]"
                  }`}
                >
                  {chip.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold text-[#5F6368] dark:text-[#9AA0A6] mr-1 inline-flex items-center gap-1">
                <FolderHeart className="w-3.5 h-3.5 text-[#0B57D0] dark:text-[#A8C7FA]" />
                Albums:
              </span>
              {albums.map((alb) => {
                const key: FilterBucket = `album:${alb}`;
                const cnt = activeItems.filter((i) => i.album === alb).length;
                return (
                  <button
                    key={alb}
                    type="button"
                    onClick={() => {
                      setBucket(key);
                      setSelectedIds([]);
                      setTriageIdx(0);
                    }}
                    className={`px-3 py-1 rounded-full text-xs font-semibold border transition-colors ${
                      bucket === key
                        ? "bg-indigo-600 text-white border-indigo-600"
                        : "bg-[#F0F4F9] dark:bg-[#282A2C] border-transparent text-[#1F1F1F] dark:text-[#E3E3E3] hover:border-indigo-400"
                    }`}
                  >
                    {alb} ({cnt})
                  </button>
                );
              })}
            </div>
          </div>

          {/* Search & Bulk Action Toolbar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-[#1E1F20] p-3.5 rounded-2xl border border-[#DDE3EA] dark:border-[#333537]">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#5F6368] absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search filenames, albums (e.g. Friends, Archana), or flags..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#DDE3EA] dark:border-[#333537] bg-[#F8F9FA] dark:bg-[#131314] text-xs outline-none focus:border-[#0B57D0]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              {filteredItems.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    setSelectedIds(
                      selectedIds.length === filteredItems.length
                        ? []
                        : filteredItems.map((i) => i.id)
                    )
                  }
                  className="px-3 py-1.5 rounded-xl border border-[#DDE3EA] dark:border-[#333537] font-semibold"
                >
                  {selectedIds.length === filteredItems.length
                    ? "Deselect All"
                    : `Select All (${filteredItems.length})`}
                </button>
              )}

              {bucket !== "trash" && selectedIds.length > 0 && (
                <>
                  <select
                    defaultValue=""
                    onChange={(e) => {
                      if (e.target.value) {
                        void assignAlbum(selectedIds, e.target.value);
                        e.target.value = "";
                      }
                    }}
                    className="px-3 py-1.5 rounded-xl border border-[#0B57D0] bg-[#E8F0FE] dark:bg-[#004A77] text-[#041E49] dark:text-[#C2E7FF] font-semibold"
                  >
                    <option value="" disabled>
                      Move {selectedIds.length} to Album...
                    </option>
                    {albums.map((alb) => (
                      <option key={alb} value={alb}>
                        {alb}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={() => void moveToTrashReview(selectedIds)}
                    className="px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-800 dark:text-amber-200 font-semibold inline-flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Send {selectedIds.length} to Review Trash
                  </button>
                </>
              )}

              {bucket === "trash" && filteredItems.length > 0 && (
                <>
                  <button
                    type="button"
                    onClick={handleExportTrashChecklist}
                    className="px-3 py-1.5 rounded-xl border border-[#DDE3EA] dark:border-[#333537] font-semibold inline-flex items-center gap-1"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Gallery Checklist
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void restoreFromTrash(
                        selectedIds.length > 0
                          ? selectedIds
                          : filteredItems.map((i) => i.id)
                      )
                    }
                    className="px-3 py-1.5 rounded-xl border border-emerald-500/40 text-emerald-700 dark:text-emerald-300 font-semibold inline-flex items-center gap-1"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Restore {selectedIds.length > 0 ? selectedIds.length : "All"}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      openDeleteGate(
                        selectedIds.length > 0
                          ? selectedIds
                          : filteredItems.map((i) => i.id)
                      )
                    }
                    className="px-3.5 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-semibold inline-flex items-center gap-1.5"
                  >
                    <ShieldAlert className="w-3.5 h-3.5" />
                    Delete Permanently (3-Step)...
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Content Area: Loading / Empty / Quick Triage / Grid */}
          {loadingVault ? (
            <div className="py-16 text-center text-xs text-[#5F6368] flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin" />
              Loading your local Media Organizer...
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="bg-white dark:bg-[#1E1F20] rounded-2xl border border-[#DDE3EA] dark:border-[#333537] p-10 text-center space-y-2">
              <Sparkles className="w-7 h-7 text-[#0B57D0] dark:text-[#A8C7FA] mx-auto" />
              <h3 className="text-sm font-bold">
                {bucket === "trash"
                  ? "Review Trash is Empty"
                  : "No Media Files in This View Yet"}
              </h3>
              <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6] max-w-md mx-auto">
                Import photos, screenshots, or videos above to organize them into{" "}
                <strong>Friends</strong>, <strong>Archana</strong>, or flag extra duplicates for safe cleanup.
              </p>
            </div>
          ) : triageMode && currentTriageItem ? (
            /* QUICK TRIAGE MODE (Thumb-friendly for Samsung A16 & Tab 11) */
            <div className="max-w-xl mx-auto bg-white dark:bg-[#1E1F20] rounded-3xl border border-[#DDE3EA] dark:border-[#333537] p-5 space-y-4 shadow-sm">
              <div className="flex items-center justify-between text-xs text-[#5F6368] dark:text-[#9AA0A6]">
                <span className="font-mono font-bold">
                  Item {(triageIdx % triageList.length) + 1} / {triageList.length}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      setTriageIdx(
                        (i) => (i - 1 + triageList.length) % triageList.length
                      )
                    }
                    className="p-1.5 rounded-lg border border-[#DDE3EA] dark:border-[#333537]"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setTriageIdx((i) => (i + 1) % triageList.length)
                    }
                    className="p-1.5 rounded-lg border border-[#DDE3EA] dark:border-[#333537]"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div
                onClick={() => void handleOpenPreview(currentTriageItem)}
                className="aspect-video rounded-2xl bg-[#F0F4F9] dark:bg-[#131314] flex items-center justify-center overflow-hidden cursor-pointer border border-[#E0E2E5] dark:border-[#333537]"
              >
                {currentTriageItem.thumbnailDataUrl ? (
                  <img
                    src={currentTriageItem.thumbnailDataUrl}
                    alt={currentTriageItem.name}
                    className="w-full h-full object-contain"
                  />
                ) : currentTriageItem.mimeType.startsWith("video/") ? (
                  <Film className="w-12 h-12 text-[#0B57D0] dark:text-[#A8C7FA]" />
                ) : (
                  <FileText className="w-12 h-12 text-[#5F6368]" />
                )}
              </div>

              <div className="space-y-1">
                <p className="text-sm font-bold truncate">{currentTriageItem.name}</p>
                <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6] font-mono">
                  {formatBytes(currentTriageItem.sizeBytes)} · Album:{" "}
                  <strong className="text-[#0B57D0] dark:text-[#A8C7FA]">
                    {currentTriageItem.album}
                  </strong>
                </p>
                {currentTriageItem.autoFlags.length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-1">
                    {currentTriageItem.autoFlags.map((f) => (
                      <span
                        key={f}
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${FLAG_META[f].cls}`}
                      >
                        {FLAG_META[f].label}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-2 pt-2 border-t border-[#E0E2E5] dark:border-[#333537]">
                <span className="text-[11px] font-semibold text-[#5F6368] dark:text-[#9AA0A6] block">
                  Tap an album to sort &amp; advance:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {albums.map((alb) => (
                    <button
                      key={alb}
                      type="button"
                      onClick={() => {
                        void assignAlbum([currentTriageItem.id], alb);
                        setTriageIdx((i) => i + 1);
                      }}
                      className="px-3 py-2 rounded-xl bg-[#E8F0FE] dark:bg-[#004A77]/50 text-[#0B57D0] dark:text-[#A8C7FA] text-xs font-semibold hover:brightness-95"
                    >
                      → {alb}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setTriageIdx((i) => (i + 1) % triageList.length)}
                    className="py-2.5 rounded-xl border border-[#DDE3EA] dark:border-[#333537] text-xs font-semibold"
                  >
                    Skip / Keep
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      void moveToTrashReview([currentTriageItem.id]);
                    }}
                    className="py-2.5 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-800 dark:text-amber-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Move to Review Trash
                  </button>
                </div>
              </div>
            </div>
          ) : (
            /* RESPONSIVE GRID VIEW (A16 / Tab 11 / Lenovo Laptop) */
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
              {filteredItems.map((item) => {
                const isSelected = selectedIds.includes(item.id);
                return (
                  <div
                    key={item.id}
                    className={`rounded-2xl border bg-white dark:bg-[#1E1F20] overflow-hidden flex flex-col transition-all ${
                      isSelected
                        ? "border-[#0B57D0] ring-2 ring-[#0B57D0]/30"
                        : "border-[#DDE3EA] dark:border-[#333537]"
                    }`}
                  >
                    {/* Thumbnail Area */}
                    <div className="relative aspect-[4/3] bg-[#F0F4F9] dark:bg-[#131314] flex items-center justify-center overflow-hidden">
                      <button
                        type="button"
                        onClick={() => toggleSelect(item.id)}
                        className="absolute top-2 left-2 z-10 p-1 rounded-lg bg-black/55 text-white"
                        aria-label="Select item"
                      >
                        {isSelected ? (
                          <CheckSquare className="w-4 h-4 text-[#A8C7FA]" />
                        ) : (
                          <Square className="w-4 h-4" />
                        )}
                      </button>

                      {item.driveWebLink && (
                        <a
                          href={item.driveWebLink}
                          target="_blank"
                          rel="noreferrer"
                          title="Backed up to Google Drive"
                          className="absolute top-2 right-2 z-10 p-1 rounded-lg bg-emerald-600/90 text-white"
                        >
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}

                      <div
                        onClick={() => void handleOpenPreview(item)}
                        className="w-full h-full flex items-center justify-center cursor-pointer"
                      >
                        {item.thumbnailDataUrl ? (
                          <img
                            src={item.thumbnailDataUrl}
                            alt={item.name}
                            className="w-full h-full object-cover"
                          />
                        ) : item.mimeType.startsWith("video/") ? (
                          <Film className="w-9 h-9 text-[#0B57D0] dark:text-[#A8C7FA]" />
                        ) : (
                          <FileText className="w-9 h-9 text-[#5F6368]" />
                        )}
                      </div>
                    </div>

                    {/* Metadata & Quick Actions */}
                    <div className="p-3 flex-1 flex flex-col justify-between gap-2">
                      <div className="space-y-1">
                        <p className="text-xs font-bold truncate" title={item.name}>
                          {item.name}
                        </p>
                        <div className="flex items-center justify-between text-[10.5px] text-[#5F6368] dark:text-[#9AA0A6] font-mono">
                          <span>{formatBytes(item.sizeBytes)}</span>
                          <span className="truncate max-w-[90px] font-sans font-semibold text-[#0B57D0] dark:text-[#A8C7FA]">
                            {item.album}
                          </span>
                        </div>
                        {item.autoFlags.length > 0 && (
                          <div className="flex flex-wrap gap-1 pt-0.5">
                            {item.autoFlags.map((f) => (
                              <span
                                key={f}
                                className={`px-1.5 py-0.5 rounded text-[9.5px] font-bold ${FLAG_META[f].cls}`}
                              >
                                {FLAG_META[f].label}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      {item.status === "trash" ? (
                        <div className="flex items-center gap-1.5 pt-1 border-t border-[#F0F4F9] dark:border-[#282A2C] text-[11px]">
                          <button
                            type="button"
                            onClick={() => void restoreFromTrash([item.id])}
                            className="flex-1 py-1 rounded-lg border border-[#DDE3EA] dark:border-[#333537] font-semibold"
                          >
                            Restore
                          </button>
                          <button
                            type="button"
                            onClick={() => openDeleteGate([item.id])}
                            className="flex-1 py-1 rounded-lg bg-red-600 text-white font-semibold"
                          >
                            Delete
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1 pt-1 border-t border-[#F0F4F9] dark:border-[#282A2C]">
                          <Tag className="w-3 h-3 text-[#5F6368] shrink-0" />
                          <select
                            value={item.album}
                            onChange={(e) =>
                              void assignAlbum([item.id], e.target.value)
                            }
                            className="flex-1 min-w-0 bg-transparent text-[11px] font-semibold outline-none cursor-pointer"
                          >
                            <option value="Unsorted" className="dark:bg-[#1E1F20]">
                              Unsorted
                            </option>
                            {albums.map((alb) => (
                              <option key={alb} value={alb} className="dark:bg-[#1E1F20]">
                                {alb}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => void moveToTrashReview([item.id])}
                            title="Move to Review Trash (safe)"
                            className="p-1 rounded text-[#5F6368] hover:text-amber-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* PREVIEW MODAL */}
      {previewItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-2xl rounded-3xl bg-white dark:bg-[#1E1F20] border border-[#DDE3EA] dark:border-[#333537] overflow-hidden shadow-2xl">
            <div className="px-5 py-3.5 border-b border-[#E0E2E5] dark:border-[#333537] flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="font-bold text-sm truncate">{previewItem.name}</h3>
                <p className="text-[11px] text-[#5F6368] dark:text-[#9AA0A6]">
                  {formatBytes(previewItem.sizeBytes)} · Album: {previewItem.album}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleDownloadItem(previewItem)}
                  className="px-3 py-1.5 rounded-xl border border-[#DDE3EA] dark:border-[#333537] text-xs font-semibold inline-flex items-center gap-1"
                >
                  <Download className="w-3.5 h-3.5" /> Save Copy
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewItem(null)}
                  className="p-1.5 rounded-lg hover:bg-[#F0F4F9] dark:hover:bg-[#282A2C]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-4 bg-[#0B0E14] flex items-center justify-center max-h-[68vh] overflow-auto">
              {previewBlobUrl && previewItem.mimeType.startsWith("image/") ? (
                <img
                  src={previewBlobUrl}
                  alt={previewItem.name}
                  className="max-h-[60vh] object-contain rounded-xl"
                />
              ) : previewBlobUrl && previewItem.mimeType.startsWith("video/") ? (
                <video
                  src={previewBlobUrl}
                  controls
                  className="max-h-[60vh] rounded-xl"
                />
              ) : previewItem.thumbnailDataUrl ? (
                <img
                  src={previewItem.thumbnailDataUrl}
                  alt={previewItem.name}
                  className="max-h-[60vh] object-contain rounded-xl"
                />
              ) : (
                <p className="text-xs text-slate-400 py-12">
                  Preview unavailable for this file format — use Save Copy to open it.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* STRICT 3-STEP "ARE YOU SURE?" PERMANENT DELETE MODAL */}
      {deleteTargetIds && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-3xl bg-white dark:bg-[#1E1F20] border border-red-300 dark:border-red-900/60 p-6 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-red-100 dark:bg-red-950/60 text-red-600 dark:text-red-400">
                  <ShieldAlert className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[10px] font-mono font-bold uppercase text-red-600 dark:text-red-400">
                    Safety Gate · Step {deleteStep} of 3
                  </span>
                  <h3 className="font-bold text-base">
                    Are You Sure? Permanent Deletion
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={closeDeleteGate}
                className="p-1 rounded-lg hover:bg-[#F0F4F9] dark:hover:bg-[#282A2C]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Step Progress Bar */}
            <div className="grid grid-cols-3 gap-1.5">
              {[1, 2, 3].map((step) => (
                <div
                  key={step}
                  className={`h-1.5 rounded-full ${
                    deleteStep >= step
                      ? "bg-red-600"
                      : "bg-[#E0E2E5] dark:bg-[#333537]"
                  }`}
                />
              ))}
            </div>

            {deleteStep === 1 && (
              <div className="space-y-3 text-xs">
                <div className="p-3.5 rounded-2xl bg-[#F8FAFD] dark:bg-[#131314] border border-[#E0E2E5] dark:border-[#333537] space-y-1.5">
                  <div>
                    <strong>Files selected:</strong> {deleteTargets.length} item(s)
                  </div>
                  <div>
                    <strong>Space to free:</strong> {formatBytes(deleteTotalBytes)}
                  </div>
                  <div className="max-h-24 overflow-y-auto pt-1 text-[11px] text-[#5F6368] dark:text-[#9AA0A6] space-y-0.5">
                    {deleteTargets.slice(0, 8).map((t) => (
                      <div key={t.id} className="truncate">
                        • {t.name} ({t.album})
                      </div>
                    ))}
                    {deleteTargets.length > 8 && (
                      <div>...and {deleteTargets.length - 8} more</div>
                    )}
                  </div>
                </div>

                {deleteProtectedAlbumWarnings.length > 0 && (
                  <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200 flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <span>
                      <strong>Heads up!</strong> Some of these files are tagged in:{" "}
                      <strong>{deleteProtectedAlbumWarnings.join(", ")}</strong>. Make sure you really want to delete them!
                    </span>
                  </div>
                )}

                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={closeDeleteGate}
                    className="flex-1 py-2.5 rounded-xl border border-[#DDE3EA] dark:border-[#333537] font-semibold"
                  >
                    Cancel (Keep Files)
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteStep(2)}
                    className="flex-1 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-semibold"
                  >
                    Yes, Continue (1/3)
                  </button>
                </div>
              </div>
            )}

            {deleteStep === 2 && (
              <div className="space-y-4 text-xs">
                <p className="text-[#5F6368] dark:text-[#9AA0A6] leading-relaxed">
                  Confirmation 2 of 3: Verify that you have backed up any keepers (e.g. Friends / Archana) and want to erase these{" "}
                  <strong>{deleteTargets.length}</strong> file(s).
                </p>

                <label className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-red-50/60 dark:bg-red-950/20 border border-red-200 dark:border-red-900/50 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={deleteCheckboxChecked}
                    onChange={(e) => setDeleteCheckboxChecked(e.target.checked)}
                    className="mt-0.5 accent-red-600"
                  />
                  <span className="font-medium leading-snug">
                    I confirm I checked every file and understand permanent deletion cannot be undone.
                  </span>
                </label>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setDeleteStep(1)}
                    className="flex-1 py-2.5 rounded-xl border border-[#DDE3EA] dark:border-[#333537] font-semibold"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    disabled={!deleteCheckboxChecked}
                    onClick={() => setDeleteStep(3)}
                    className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-40 text-white font-semibold"
                  >
                    Continue to Final Lock (2/3)
                  </button>
                </div>
              </div>
            )}

            {deleteStep === 3 && (
              <div className="space-y-4 text-xs">
                <p className="leading-relaxed">
                  Final Confirmation (3 of 3): Type{" "}
                  <code className="px-1.5 py-0.5 rounded bg-red-100 dark:bg-red-950 text-red-700 dark:text-red-300 font-mono font-bold">
                    DELETE
                  </code>{" "}
                  below to permanently erase <strong>{deleteTargets.length}</strong> file(s).
                </p>

                <input
                  type="text"
                  autoFocus
                  value={deleteTypedConfirm}
                  onChange={(e) => setDeleteTypedConfirm(e.target.value)}
                  placeholder="Type DELETE here..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-red-300 dark:border-red-800 bg-[#F8F9FA] dark:bg-[#131314] font-mono font-bold text-sm outline-none focus:ring-2 focus:ring-red-500"
                />

                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={deletingNow}
                    onClick={() => setDeleteStep(2)}
                    className="flex-1 py-2.5 rounded-xl border border-[#DDE3EA] dark:border-[#333537] font-semibold"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    disabled={
                      deletingNow ||
                      deleteTypedConfirm.trim().toUpperCase() !== "DELETE"
                    }
                    onClick={() => void handleExecutePermanentDelete()}
                    className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-40 text-white font-semibold inline-flex items-center justify-center gap-1.5"
                  >
                    {deletingNow ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        Deleting...
                      </>
                    ) : (
                      <>
                        <Trash2 className="w-3.5 h-3.5" />
                        Delete Forever (3/3)
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
