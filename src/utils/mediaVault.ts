export type MediaAutoFlag =
  | "duplicate"
  | "screenshot"
  | "whatsapp"
  | "large"
  | "video";

export interface MediaOrganizerItem {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  lastModified: number;
  sha256: string;
  album: string;
  autoFlags: MediaAutoFlag[];
  status: "active" | "trash";
  addedAt: number;
  thumbnailDataUrl?: string;
  sourceKind: "indexeddb" | "disk_folder";
  driveFileId?: string;
  driveWebLink?: string;
}

const DB_NAME = "meridian_media_organizer_v1";
const META_STORE = "meta";
const BLOB_STORE = "blobs";
const ALBUMS_KEY = "meridian_media_albums_v1";

export const DEFAULT_MEDIA_ALBUMS = [
  "Friends",
  "Archana",
  "Family",
  "Study & Ward",
  "Archive",
];

export function loadMediaAlbums(): string[] {
  try {
    const raw = localStorage.getItem(ALBUMS_KEY);
    if (!raw) return [...DEFAULT_MEDIA_ALBUMS];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0
      ? parsed
      : [...DEFAULT_MEDIA_ALBUMS];
  } catch {
    return [...DEFAULT_MEDIA_ALBUMS];
  }
}

export function saveMediaAlbums(albums: string[]): void {
  try {
    localStorage.setItem(ALBUMS_KEY, JSON.stringify(albums));
  } catch {
    /* ignore */
  }
}

function openMediaDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB not available"));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(META_STORE)) {
        db.createObjectStore(META_STORE, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(BLOB_STORE)) {
        db.createObjectStore(BLOB_STORE, { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error("Failed to open Media DB"));
  });
}

export async function listMediaItems(): Promise<MediaOrganizerItem[]> {
  let db: IDBDatabase | null = null;
  try {
    db = await openMediaDb();
    return await new Promise<MediaOrganizerItem[]>((resolve, reject) => {
      const tx = db!.transaction(META_STORE, "readonly");
      const req = tx.objectStore(META_STORE).getAll();
      req.onsuccess = () => {
        const items = (req.result as MediaOrganizerItem[]) || [];
        items.sort((a, b) => b.addedAt - a.addedAt);
        resolve(items);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  } finally {
    db?.close();
  }
}

export async function saveMediaItem(
  item: MediaOrganizerItem,
  blob?: Blob
): Promise<boolean> {
  let db: IDBDatabase | null = null;
  try {
    db = await openMediaDb();
    await new Promise<void>((resolve, reject) => {
      const stores = blob ? [META_STORE, BLOB_STORE] : [META_STORE];
      const tx = db!.transaction(stores, "readwrite");
      tx.objectStore(META_STORE).put(item);
      if (blob) {
        tx.objectStore(BLOB_STORE).put({ id: item.id, blob });
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error("Save aborted"));
    });
    return true;
  } catch (err) {
    console.warn("[mediaVault] saveMediaItem failed:", err);
    return false;
  } finally {
    db?.close();
  }
}

export async function updateMediaMetaBatch(
  items: MediaOrganizerItem[]
): Promise<void> {
  if (items.length === 0) return;
  let db: IDBDatabase | null = null;
  try {
    db = await openMediaDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db!.transaction(META_STORE, "readwrite");
      const store = tx.objectStore(META_STORE);
      for (const item of items) {
        store.put(item);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    /* ignore */
  } finally {
    db?.close();
  }
}

export async function getMediaBlob(id: string): Promise<Blob | null> {
  let db: IDBDatabase | null = null;
  try {
    db = await openMediaDb();
    return await new Promise<Blob | null>((resolve, reject) => {
      const tx = db!.transaction(BLOB_STORE, "readonly");
      const req = tx.objectStore(BLOB_STORE).get(id);
      req.onsuccess = () => resolve((req.result as { id: string; blob: Blob } | undefined)?.blob || null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  } finally {
    db?.close();
  }
}

export async function deleteMediaItemsPermanent(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  let db: IDBDatabase | null = null;
  try {
    db = await openMediaDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db!.transaction([META_STORE, BLOB_STORE], "readwrite");
      const metaStore = tx.objectStore(META_STORE);
      const blobStore = tx.objectStore(BLOB_STORE);
      for (const id of ids) {
        metaStore.delete(id);
        blobStore.delete(id);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    /* ignore */
  } finally {
    db?.close();
  }
}

export async function computeQuickHash(file: File): Promise<string> {
  try {
    // Hash first 8 MB + file size so huge videos on mobile hash quickly without OOM
    const slice = file.slice(0, 8 * 1024 * 1024);
    const buf = await slice.arrayBuffer();
    if (typeof crypto !== "undefined" && crypto.subtle) {
      const digest = await crypto.subtle.digest("SHA-256", buf);
      const hex = Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
      return `${hex}-${file.size}`;
    }
    return `fallback-${file.name}-${file.size}-${file.lastModified}`;
  } catch {
    return `fallback-${file.name}-${file.size}-${file.lastModified}`;
  }
}

export async function createImageThumbnail(file: File): Promise<string | undefined> {
  if (!file.type.startsWith("image/")) return undefined;
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const maxDim = 260;
        const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(undefined);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", 0.72));
      } catch {
        resolve(undefined);
      } finally {
        URL.revokeObjectURL(url);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(undefined);
    };
    img.src = url;
  });
}

export function detectMediaAutoFlags(
  file: File,
  sha256: string,
  seenHashes: Set<string>
): MediaAutoFlag[] {
  const flags: MediaAutoFlag[] = [];
  if (seenHashes.has(sha256)) {
    flags.push("duplicate");
  }
  if (/screenshot|screen[\s_-]?shot|screencap|capture/i.test(file.name)) {
    flags.push("screenshot");
  }
  if (/-(wa\d{4}|whatsapp)|^whatsapp[\s_-]/i.test(file.name)) {
    flags.push("whatsapp");
  }
  if (file.size >= 10 * 1024 * 1024) {
    flags.push("large");
  }
  if (file.type.startsWith("video/")) {
    flags.push("video");
  }
  return flags;
}
