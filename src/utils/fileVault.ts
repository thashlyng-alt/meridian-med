import * as pdfjsLib from "pdfjs-dist";
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import JSZip from "jszip";

let workerReady = false;
export function ensurePdfWorker() {
  if (!workerReady) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
    workerReady = true;
  }
}

export interface PageTextChunk {
  page: number;
  text: string;
}

export interface VaultBookmark {
  title: string;
  pageNumber: number;
  /** 0 = top-level chapter, 1 = section, 2 = sub-section ... */
  depth?: number;
}

export interface ExtractedFileResult {
  title: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  previewText: string;
  fullText: string;
  numPages?: number;
  bookmarks?: VaultBookmark[];
  pageTexts?: PageTextChunk[];
  imageDataUrl?: string;
  isScannedPdf?: boolean;
  hasPresenterNotes?: boolean;
  extractionMethod: "pdf" | "office_xml" | "text" | "image" | "binary_archived";
}

export interface StoredVaultPayload {
  id: string;
  blob: Blob;
  fullText: string;
  pageTexts?: PageTextChunk[];
  savedAt: number;
}

const DB_NAME = "meridian_file_vault_v1";
const STORE_NAME = "files";

/** Default page cap for vault uploads — supports full textbooks & Ashraaf notes without truncation. */
const DEFAULT_MAX_PDF_PAGES = 2500;
const MAX_OUTLINE_ENTRIES = 2000;
const MAX_OUTLINE_DEPTH = 4;

let sharedVaultDbPromise: Promise<IDBDatabase> | null = null;

function openVaultDb(): Promise<IDBDatabase> {
  if (sharedVaultDbPromise) return sharedVaultDbPromise;
  sharedVaultDbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      sharedVaultDbPromise = null;
      reject(new Error("IndexedDB not available"));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };
    req.onsuccess = () => {
      const db = req.result;
      const reset = () => {
        if (sharedVaultDbPromise) sharedVaultDbPromise = null;
      };
      // If another tab upgrades or closes the DB, release cleanly and clear the cache.
      db.onversionchange = () => {
        reset();
        db.close();
      };
      db.onclose = reset;
      resolve(db);
    };
    req.onerror = () => {
      sharedVaultDbPromise = null;
      reject(req.error || new Error("Failed to open IndexedDB"));
    };
    req.onblocked = () => {
      sharedVaultDbPromise = null;
      reject(new Error("IndexedDB is blocked by another open tab"));
    };
  });
  return sharedVaultDbPromise;
}

/** Runs fn using the shared IndexedDB connection, retrying once if the connection closed mid-call. */
async function withVaultDb<T>(fn: (db: IDBDatabase) => Promise<T>): Promise<T> {
  try {
    const db = await openVaultDb();
    return await fn(db);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.toLowerCase().includes("closing") || msg.toLowerCase().includes("closed")) {
      sharedVaultDbPromise = null;
      const freshDb = await openVaultDb();
      return await fn(freshDb);
    }
    throw err;
  }
}

/**
 * Asks the browser not to evict this origin's storage under pressure.
 * Large offline PDFs can otherwise be silently deleted. Safe to call repeatedly.
 */
export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (typeof navigator === "undefined" || !navigator.storage?.persist) return false;
    if (navigator.storage.persisted && (await navigator.storage.persisted())) return true;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}

function describeStorageError(err: unknown): string {
  const e = err as { name?: string; message?: string } | null;
  if (e?.name === "QuotaExceededError") {
    return "Your device is out of storage space for offline files. Free some space and try again.";
  }
  return e?.message || "Could not save the file to offline storage.";
}

/** Same as saveVaultFilePayload but throws an Error with a human-readable message. */
export async function saveVaultFilePayloadOrThrow(
  id: string,
  blob: Blob,
  fullText: string,
  pageTexts?: PageTextChunk[]
): Promise<void> {
  void requestPersistentStorage();
  try {
    await withVaultDb(
      (db) =>
        new Promise<void>((resolve, reject) => {
          const tx = db.transaction(STORE_NAME, "readwrite");
          const record: StoredVaultPayload = {
            id,
            blob,
            fullText,
            pageTexts,
            savedAt: Date.now(),
          };
          tx.objectStore(STORE_NAME).put(record);
          tx.oncomplete = () => resolve();
          // Quota failures abort the transaction; without this handler the promise never settles.
          tx.onabort = () => reject(tx.error || new Error("Offline save was aborted"));
          tx.onerror = () => reject(tx.error || new Error("Offline save failed"));
        })
    );
  } catch (err) {
    throw new Error(describeStorageError(err));
  }
}

export async function saveVaultFilePayload(
  id: string,
  blob: Blob,
  fullText: string,
  pageTexts?: PageTextChunk[]
): Promise<boolean> {
  try {
    await saveVaultFilePayloadOrThrow(id, blob, fullText, pageTexts);
    return true;
  } catch (err) {
    console.warn("[fileVault] save failed:", err);
    return false;
  }
}

export async function getVaultFilePayload(
  id: string
): Promise<StoredVaultPayload | null> {
  try {
    return await withVaultDb(
      (db) =>
        new Promise<StoredVaultPayload | null>((resolve, reject) => {
          const tx = db.transaction(STORE_NAME, "readonly");
          const req = tx.objectStore(STORE_NAME).get(id);
          req.onsuccess = () => resolve((req.result as StoredVaultPayload) || null);
          req.onerror = () => reject(req.error);
          tx.onabort = () => reject(tx.error || new Error("Read aborted"));
        })
    );
  } catch {
    return null;
  }
}

export async function getStoredVaultIds(): Promise<Set<string>> {
  try {
    return await withVaultDb(
      (db) =>
        new Promise<Set<string>>((resolve, reject) => {
          const tx = db.transaction(STORE_NAME, "readonly");
          const req = tx.objectStore(STORE_NAME).getAllKeys();
          req.onsuccess = () =>
            resolve(new Set((req.result || []).map((k) => String(k))));
          req.onerror = () => reject(req.error);
          tx.onabort = () => reject(tx.error || new Error("Keys read aborted"));
        })
    );
  } catch {
    return new Set();
  }
}

export async function deleteVaultFilePayload(id: string): Promise<void> {
  try {
    await withVaultDb(
      (db) =>
        new Promise<void>((resolve, reject) => {
          const tx = db.transaction(STORE_NAME, "readwrite");
          tx.objectStore(STORE_NAME).delete(id);
          tx.oncomplete = () => resolve();
          tx.onabort = () => reject(tx.error || new Error("Delete aborted"));
          tx.onerror = () => reject(tx.error);
        })
    );
  } catch {
    // ignore cleanup failures
  }
}

export async function pruneOrphanedVaultPayloads(
  referencedIds: Set<string>
): Promise<number> {
  try {
    const existing = await getStoredVaultIds();
    const orphanIds = Array.from(existing).filter(
      (id) => !referencedIds.has(id) && !id.startsWith("grays-")
    );
    if (orphanIds.length === 0) return 0;
    await withVaultDb(
      (db) =>
        new Promise<void>((resolve, reject) => {
          const tx = db.transaction(STORE_NAME, "readwrite");
          const store = tx.objectStore(STORE_NAME);
          for (const oid of orphanIds) store.delete(oid);
          tx.oncomplete = () => resolve();
          tx.onabort = () => reject(tx.error || new Error("Prune aborted"));
          tx.onerror = () => reject(tx.error);
        })
    );
    return orphanIds.length;
  } catch {
    return 0;
  }
}

export interface StorageEstimateInfo {
  usageBytes: number;
  quotaBytes: number;
  percentUsed: number;
  isPersistent: boolean;
}

export async function getVaultStorageEstimate(): Promise<StorageEstimateInfo> {
  let usageBytes = 0;
  let quotaBytes = 0;
  let isPersistent = false;
  try {
    if (typeof navigator !== "undefined" && navigator.storage) {
      if (navigator.storage.estimate) {
        const est = await navigator.storage.estimate();
        usageBytes = est.usage || 0;
        quotaBytes = est.quota || 0;
      }
      if (navigator.storage.persisted) {
        isPersistent = await navigator.storage.persisted();
      }
    }
  } catch {
    // fallback
  }
  const percentUsed = quotaBytes > 0 ? (usageBytes / quotaBytes) * 100 : 0;
  return { usageBytes, quotaBytes, percentUsed, isPersistent };
}

/**
 * Compacts a stored vault payload by replacing the massive original binary Blob
 * with an ultra-lightweight empty stub while preserving 100% of the extracted searchable text,
 * page-by-page transcripts, and study notes. Saves 95-99% device disk space!
 */
export async function compactVaultPayloadToCapsule(id: string): Promise<boolean> {
  try {
    const existing = await getVaultFilePayload(id);
    if (!existing) return false;
    const tinyPlaceholderBlob = new Blob(["[Knowledge Capsule: Binary pruned to save storage]"], {
      type: "text/plain",
    });
    await saveVaultFilePayloadOrThrow(id, tinyPlaceholderBlob, existing.fullText, existing.pageTexts);
    return true;
  } catch {
    return false;
  }
}

function decodeEntities(s: string): string {
  return s
    .replace(/&#x([0-9a-f]+);/gi, (_, h: string) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d: string) => String.fromCodePoint(parseInt(d, 10)))
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    // &amp; must be decoded LAST, otherwise "&amp;lt;" would wrongly become "<".
    .replace(/&amp;/g, "&");
}

function stripXmlTags(xml: string): string {
  const withoutTags = xml
    // (?:\s[^>]*)? so we match <w:p> / <w:p w:rsid=..> but NOT <w:pPr>, <w:pStyle>, etc.
    .replace(/<w:p(?:\s[^>]*)?>/g, "\n")
    .replace(/<a:p(?:\s[^>]*)?>/g, "\n")
    .replace(/<w:br[^>]*\/>/g, "\n")
    .replace(/<w:tab\s*\/>/g, " ")
    .replace(/<[^>]+>/g, " ");
  return decodeEntities(withoutTags)
    .replace(/[ \t]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function stripHtmlOrRtf(raw: string, ext: string): string {
  if (ext === "html" || ext === "htm") {
    return decodeEntities(
      raw
        .replace(/<script[\s\S]*?<\/script>/gi, " ")
        .replace(/<style[\s\S]*?<\/style>/gi, " ")
        .replace(/<[^>]+>/g, " ")
    )
      .replace(/\s+/g, " ")
      .trim();
  }
  if (ext === "rtf") {
    return raw
      .replace(/\{\\[^{}]*\}/g, " ")
      .replace(/\\[a-z]+\d*\s?/gi, " ")
      .replace(/[{}]/g, "")
      .replace(/\s+/g, " ")
      .trim();
  }
  return raw.trim();
}

type OutlineNode = {
  title?: string;
  dest?: string | unknown[] | null;
  items?: OutlineNode[];
};

/**
 * Walks the PDF outline (bookmarks) RECURSIVELY. Textbooks nest chapters > sections > sub-sections,
 * so reading only the top level (as before) misses almost all useful entries.
 */
async function collectOutline(
  pdf: pdfjsLib.PDFDocumentProxy,
  nodes: OutlineNode[],
  depth: number,
  out: VaultBookmark[]
): Promise<void> {
  for (const node of nodes) {
    if (out.length >= MAX_OUTLINE_ENTRIES) return;
    const cleanTitle = (node.title || "").trim();
    if (cleanTitle) {
      try {
        const resolved =
          typeof node.dest === "string" ? await pdf.getDestination(node.dest) : node.dest;
        if (Array.isArray(resolved) && resolved[0] !== undefined && resolved[0] !== null) {
          const target = resolved[0];
          let pageIndex = -1;
          if (typeof target === "number") {
            pageIndex = target;
          } else if (typeof target === "object") {
            pageIndex = await pdf.getPageIndex(target as Parameters<typeof pdf.getPageIndex>[0]);
          }
          if (pageIndex >= 0) {
            out.push({ title: cleanTitle, pageNumber: pageIndex + 1, depth });
          }
        }
      } catch {
        // ignore unresolvable outline destination
      }
    }
    if (Array.isArray(node.items) && node.items.length > 0 && depth < MAX_OUTLINE_DEPTH) {
      await collectOutline(pdf, node.items, depth + 1, out);
    }
  }
}

const yieldToUi = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

async function extractPdfComplete(
  file: File,
  maxPages = DEFAULT_MAX_PDF_PAGES,
  onProgress?: (done: number, total: number) => void
): Promise<ExtractedFileResult> {
  ensurePdfWorker();
  const buffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
  const pdf = await loadingTask.promise;
  // Capture before cleanup/destroy so we never read from a destroyed document.
  const numPages = pdf.numPages;

  const bookmarks: VaultBookmark[] = [];
  try {
    const rawOutline = (await pdf.getOutline()) as OutlineNode[] | null;
    if (Array.isArray(rawOutline)) {
      await collectOutline(pdf, rawOutline, 0, bookmarks);
    }
  } catch {
    // ignore outline extraction error
  }

  const totalToRead = Math.min(numPages, maxPages);
  const pageTexts: PageTextChunk[] = [];
  const fullChunks: string[] = [];

  for (let p = 1; p <= totalToRead; p++) {
    try {
      const page = await pdf.getPage(p);
      const tc = await page.getTextContent();
      const lines: string[] = [];
      let currentLine = "";

      for (const item of tc.items) {
        if ("str" in item) {
          currentLine += item.str;
          if (item.hasEOL) {
            if (currentLine.trim()) lines.push(currentLine.trim());
            currentLine = "";
          } else if (item.str && !item.str.endsWith(" ")) {
            currentLine += " ";
          }
        }
      }
      if (currentLine.trim()) lines.push(currentLine.trim());
      const pgText = lines.join("\n").trim();
      if (pgText) {
        pageTexts.push({ page: p, text: pgText });
        fullChunks.push(`[Page ${p}]\n${pgText}`);
      }
      // Free per-page resources: matters for 1000+ page books.
      page.cleanup();
    } catch {
      // skip unreadable page
    }
    if (onProgress && (p % 10 === 0 || p === totalToRead)) {
      onProgress(p, totalToRead);
    }
    // Let the UI repaint (progress bar) every few pages.
    if (p % 25 === 0) await yieldToUi();
  }

  const rawFullText = fullChunks.join("\n\n");
  const isScannedPdf =
    numPages > 0 &&
    (!rawFullText.trim() ||
      (pageTexts.length === 0) ||
      (numPages >= 3 && rawFullText.replace(/\s+/g, "").length < numPages * 25));

  let fullText = rawFullText;
  if (!fullText.trim()) {
    fullText = `[Scanned / Image-based PDF: ${file.name} (${numPages} pages). Original PDF saved offline — run AI OCR inside Resources Vault to transcribe pages into searchable notes.]`;
  }

  try {
    await pdf.cleanup();
    await loadingTask.destroy();
  } catch {
    // ignore cleanup error
  }

  return {
    title: file.name.replace(/\.[^/.]+$/, ""),
    fileName: file.name,
    mimeType: file.type || "application/pdf",
    sizeBytes: file.size,
    previewText: fullText.slice(0, 14000),
    // NOTE: fullText is capped for AI prompts. pageTexts below is NOT capped and is
    // what the textbook index and smart retrieval are built from.
    fullText: fullText.slice(0, 400000),
    numPages,
    bookmarks,
    pageTexts,
    isScannedPdf,
    extractionMethod: "pdf",
  };
}

async function extractOfficeXml(
  file: File,
  ext: string,
  onProgress?: (done: number, total: number) => void
): Promise<ExtractedFileResult> {
  const buffer = await file.arrayBuffer();
  const zip = await JSZip.loadAsync(buffer);
  const parts: string[] = [];
  const pageTexts: PageTextChunk[] = [];
  const bookmarks: VaultBookmark[] = [];
  let numPages: number | undefined;
  let hasPresenterNotes = false;

  if (ext === "docx") {
    onProgress?.(1, 1);
    const docXml = await zip.file("word/document.xml")?.async("string");
    if (docXml) {
      const mainTxt = stripXmlTags(docXml);
      if (mainTxt) parts.push(mainTxt);
    }
    const footnotesXml = await zip.file("word/footnotes.xml")?.async("string");
    if (footnotesXml) {
      const fnTxt = stripXmlTags(footnotesXml);
      if (fnTxt) parts.push(`[Footnotes]\n${fnTxt}`);
    }
    const commentsXml = await zip.file("word/comments.xml")?.async("string");
    if (commentsXml) {
      const cmTxt = stripXmlTags(commentsXml);
      if (cmTxt) parts.push(`[Document Comments]\n${cmTxt}`);
    }
  } else if (ext === "pptx") {
    const slideNames = Object.keys(zip.files)
      .filter((name) => /^ppt\/slides\/slide\d+\.xml$/i.test(name))
      .sort((a, b) => {
        const na = Number(a.match(/slide(\d+)\.xml/i)?.[1] || 0);
        const nb = Number(b.match(/slide(\d+)\.xml/i)?.[1] || 0);
        return na - nb;
      });
    const totalSlides = Math.max(1, slideNames.length);
    numPages = slideNames.length || undefined;

    for (let i = 0; i < slideNames.length; i++) {
      const slideName = slideNames[i];
      const slideNum = Number(slideName.match(/slide(\d+)\.xml/i)?.[1] || i + 1);
      const xml = await zip.file(slideName)?.async("string");
      const slideTxt = xml ? stripXmlTags(xml) : "";

      // Resolve presenter/speaker notes via slide rels first, then direct index match
      let notesTxt = "";
      const relsPath = `ppt/slides/_rels/slide${slideNum}.xml.rels`;
      const relsXml = await zip.file(relsPath)?.async("string");
      let notesPath = `ppt/notesSlides/notesSlide${slideNum}.xml`;
      if (relsXml) {
        const match = relsXml.match(/Target=["']([^"']*notesSlide[^"']*\.xml)["']/i);
        if (match?.[1]) {
          notesPath = match[1].replace(/^\.\.\//, "ppt/").replace(/^\/+/, "");
        }
      }
      const notesXml = await zip.file(notesPath)?.async("string");
      if (notesXml) {
        const rawNotes = stripXmlTags(notesXml)
          // Filter out standalone slide-number digits from notes master placeholder
          .replace(/^\d+\s*$/gm, "")
          .trim();
        if (rawNotes.length > 1) {
          notesTxt = rawNotes;
          hasPresenterNotes = true;
        }
      }

      const combinedSlide = [
        slideTxt,
        notesTxt ? `[Speaker Notes]\n${notesTxt}` : "",
      ]
        .filter(Boolean)
        .join("\n\n");

      if (combinedSlide) {
        parts.push(`[Slide ${slideNum}]\n${combinedSlide}`);
        pageTexts.push({ page: slideNum, text: combinedSlide });
        const firstLine = (slideTxt.split("\n")[0] || `Slide ${slideNum}`).trim().slice(0, 80);
        bookmarks.push({
          title: firstLine || `Slide ${slideNum}`,
          pageNumber: slideNum,
          depth: 0,
        });
      }

      if (onProgress && ((i + 1) % 5 === 0 || i === slideNames.length - 1)) {
        onProgress(i + 1, totalSlides);
      }
      if ((i + 1) % 15 === 0) await yieldToUi();
    }
  } else if (ext === "xlsx") {
    onProgress?.(1, 1);
    const shared = await zip.file("xl/sharedStrings.xml")?.async("string");
    if (shared) parts.push(stripXmlTags(shared));
  }

  const fullText =
    parts.join("\n\n").trim() ||
    `[${ext.toUpperCase()} document "${file.name}" archived offline — no plain text nodes found.]`;

  return {
    title: file.name.replace(/\.[^/.]+$/, ""),
    fileName: file.name,
    mimeType: file.type || `application/octet-stream`,
    sizeBytes: file.size,
    previewText: fullText.slice(0, 14000),
    fullText: fullText.slice(0, 300000),
    numPages,
    bookmarks: bookmarks.length > 0 ? bookmarks : undefined,
    pageTexts: pageTexts.length > 0 ? pageTexts : undefined,
    hasPresenterNotes,
    extractionMethod: "office_xml",
  };
}

export async function extractAnyFile(
  file: File,
  options?: {
    maxPdfPages?: number;
    onProgress?: (done: number, total: number) => void;
  }
): Promise<ExtractedFileResult> {
  const ext = (file.name.split(".").pop() || "").toLowerCase();
  const mime = (file.type || "").toLowerCase();
  const baseTitle = file.name.replace(/\.[^/.]+$/, "") || file.name;

if (mime === "application/pdf" || ext === "pdf") {
    return extractPdfComplete(
      file,
      options?.maxPdfPages ?? DEFAULT_MAX_PDF_PAGES,
      options?.onProgress
    );
  }

  if (ext === "docx" || ext === "pptx" || ext === "xlsx") {
    try {
      return await extractOfficeXml(file, ext, options?.onProgress);
    } catch {
      return {
        title: baseTitle,
        fileName: file.name,
        mimeType: file.type || "application/octet-stream",
        sizeBytes: file.size,
        previewText: `[Archived ${ext.toUpperCase()} file: ${file.name} (${formatBytes(file.size)})]`,
        fullText: `[Archived ${ext.toUpperCase()} file: ${file.name} (${formatBytes(file.size)})]`,
        extractionMethod: "binary_archived",
      };
    }
  }

  if (mime.startsWith("image/") || ["png", "jpg", "jpeg", "webp", "gif", "bmp", "svg"].includes(ext)) {
    const imageDataUrl = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = () => resolve("");
      reader.readAsDataURL(file);
    });
    const desc = `[Image File: ${file.name} (${formatBytes(file.size)}) — saved offline in Vault]`;
    return {
      title: baseTitle,
      fileName: file.name,
      mimeType: file.type || `image/${ext || "png"}`,
      sizeBytes: file.size,
      previewText: desc,
      fullText: desc,
      imageDataUrl,
      extractionMethod: "image",
    };
  }

  const textExts = [
    "txt",
    "md",
    "markdown",
    "csv",
    "tsv",
    "json",
    "xml",
    "html",
    "htm",
    "rtf",
    "log",
    "yaml",
    "yml",
    "tex",
  ];
  if (mime.startsWith("text/") || mime.includes("json") || textExts.includes(ext)) {
    const raw = await file.text();
    const cleaned = stripHtmlOrRtf(raw, ext);
    const finalTxt = cleaned || `[Empty text file: ${file.name}]`;
    return {
      title: baseTitle,
      fileName: file.name,
      mimeType: file.type || "text/plain",
      sizeBytes: file.size,
      previewText: finalTxt.slice(0, 14000),
      fullText: finalTxt.slice(0, 300000),
      extractionMethod: "text",
    };
  }

  // Fallback for any other file type (e.g., .doc, .ppt, .apkg, .zip, audio, video, etc.)
  const metaSummary = `[File Archived: ${file.name} · ${formatBytes(file.size)} · Type: ${
    file.type || (ext ? `.${ext}` : "Binary file")
  }. Original file is stored offline and ready to download anytime.]`;
  return {
    title: baseTitle,
    fileName: file.name,
    mimeType: file.type || "application/octet-stream",
    sizeBytes: file.size,
    previewText: metaSummary,
    fullText: metaSummary,
    extractionMethod: "binary_archived",
  };
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export interface RenderedPdfPageImage {
  page: number;
  mimeType: "image/jpeg";
  base64Data: string;
}

/**
 * Renders specific pages of a PDF Blob into compact JPEG base64 images for server-side multimodal OCR.
 */
export async function renderPdfPagesForOcr(
  blob: Blob,
  startPage = 1,
  maxPagesToRender = 6
): Promise<{ images: RenderedPdfPageImage[]; totalPages: number }> {
  ensurePdfWorker();
  const buffer = await blob.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
  const pdf = await loadingTask.promise;
  const totalPages = pdf.numPages;
  const safeStart = Math.max(1, Math.min(startPage, totalPages));
  const safeEnd = Math.min(totalPages, safeStart + Math.max(1, maxPagesToRender) - 1);
  const images: RenderedPdfPageImage[] = [];

  try {
    for (let p = safeStart; p <= safeEnd; p++) {
      const page = await pdf.getPage(p);
      const baseViewport = page.getViewport({ scale: 1 });
      const scale = Math.min(1.5, 1150 / Math.max(1, baseViewport.width));
      const viewport = page.getViewport({ scale });

      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.floor(viewport.width));
      canvas.height = Math.max(1, Math.floor(viewport.height));
      const ctx = canvas.getContext("2d");
      if (ctx) {
        await page.render({ canvasContext: ctx, viewport, canvas } as any).promise;
        const dataUrl = canvas.toDataURL("image/jpeg", 0.82);
        const base64Data = dataUrl.split(",")[1] || "";
        if (base64Data) {
          images.push({ page: p, mimeType: "image/jpeg", base64Data });
        }
      }
      page.cleanup();
      canvas.width = 0;
      canvas.height = 0;
    }
  } finally {
    try {
      await pdf.cleanup();
      await loadingTask.destroy();
    } catch {
      // ignore cleanup
    }
  }

  return { images, totalPages };
}

/**
 * Renders a single PDF page from a stored Blob as a crisp JPEG data URL for visual inspection & Occlusion Tape.
 */
export async function renderPdfPageToDataUrl(
  blob: Blob,
  pageNum = 1,
  maxWidth = 1150
): Promise<{ dataUrl: string; totalPages: number } | null> {
  ensurePdfWorker();
  const buffer = await blob.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
  const pdf = await loadingTask.promise;
  const totalPages = pdf.numPages;
  const safePage = Math.max(1, Math.min(pageNum, totalPages));
  try {
    const page = await pdf.getPage(safePage);
    const baseViewport = page.getViewport({ scale: 1 });
    const scale = Math.min(1.8, maxWidth / Math.max(1, baseViewport.width));
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.floor(viewport.width));
    canvas.height = Math.max(1, Math.floor(viewport.height));
    const ctx = canvas.getContext("2d");
    let dataUrl = "";
    if (ctx) {
      await page.render({ canvasContext: ctx, viewport, canvas } as any).promise;
      dataUrl = canvas.toDataURL("image/jpeg", 0.85);
    }
    page.cleanup();
    canvas.width = 0;
    canvas.height = 0;
    return dataUrl ? { dataUrl, totalPages } : null;
  } finally {
    try {
      await pdf.cleanup();
      await loadingTask.destroy();
    } catch {
      // ignore cleanup
    }
  }
}

const RETRIEVAL_STOPWORDS = new Set([
  "the", "and", "for", "with", "that", "this", "from", "what", "when", "where",
  "which", "how", "why", "who", "are", "was", "were", "have", "has", "had",
  "can", "could", "would", "should", "about", "into", "explain", "summarize",
  "please", "help", "tell", "give", "notes", "lecture", "case", "study",
  "compare", "contrast", "using", "based", "strictly", "your", "these", "those",
]);

function extractQueryTerms(query: string): string[] {
  const cleaned = query
    .toLowerCase()
    .replace(/[^a-z0-9α-ω₀-₉⁺⁻\s-]/gi, " ")
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 3 && !RETRIEVAL_STOPWORDS.has(t));
  return Array.from(new Set(cleaned)).slice(0, 14);
}

/**
 * Searches full pageTexts inside IndexedDB for a vaultId and returns top query-relevant
 * pages formatted with [Page X] citations so Notebook AI searches entire 100MB+ textbooks.
 */
export async function retrieveRelevantVaultContext(
  vaultId: string,
  query: string,
  options?: { maxChars?: number; maxPages?: number }
): Promise<{ text: string; matchedPages: number[]; totalPages: number } | null> {
  const payload = await getVaultFilePayload(vaultId);
  if (!payload) return null;

  const maxChars = options?.maxChars ?? 16000;
  const maxPages = options?.maxPages ?? 8;
  const pageTexts = payload.pageTexts;

  if (!pageTexts || pageTexts.length === 0) {
    if (!payload.fullText?.trim()) return null;
    return {
      text: payload.fullText.slice(0, maxChars),
      matchedPages: [],
      totalPages: 0,
    };
  }

  const terms = extractQueryTerms(query);
  const queryNorm = query.toLowerCase().trim();

  if (terms.length === 0) {
    // Broad overview query: sample evenly from start, middle, and end instead of only page 1
    const total = pageTexts.length;
    const step = Math.max(1, Math.floor(total / maxPages));
    const sampled: PageTextChunk[] = [];
    for (let i = 0; i < total && sampled.length < maxPages; i += step) {
      sampled.push(pageTexts[i]);
    }
    let out = "";
    const pages: number[] = [];
    for (const chunk of sampled) {
      const entry = `[Page ${chunk.page}]\n${chunk.text.trim()}`;
      if (out.length + entry.length > maxChars && out.length > 0) break;
      out += (out ? "\n\n" : "") + entry;
      pages.push(chunk.page);
    }
    return { text: out, matchedPages: pages, totalPages: total };
  }

  const scores = pageTexts.map((chunk, idx) => {
    const lower = chunk.text.toLowerCase();
    let score = 0;
    let uniqueHits = 0;
    for (const term of terms) {
      if (lower.includes(term)) {
        uniqueHits += 1;
        // Count occurrences capped at 5 per term
        let pos = 0;
        let count = 0;
        while (count < 5 && (pos = lower.indexOf(term, pos)) !== -1) {
          count += 1;
          pos += term.length;
        }
        score += 4 + count * 1.5;
      }
    }
    score += uniqueHits * 6;
    if (queryNorm.length >= 6 && lower.includes(queryNorm)) {
      score += 20;
    }
    return { idx, page: chunk.page, score };
  });

  // Boost immediate neighbors of high-scoring pages so multi-page explanations stay intact
  const boosted = scores.map((item) => ({ ...item }));
  for (let i = 0; i < scores.length; i++) {
    if (scores[i].score >= 12) {
      if (i > 0) boosted[i - 1].score += 3;
      if (i + 1 < boosted.length) boosted[i + 1].score += 3;
    }
  }

  const ranked = boosted
    .filter((b) => b.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, maxPages)
    .sort((a, b) => a.page - b.page);

  if (ranked.length === 0) {
    // Fallback to sampled overview if no literal keyword hit
    let out = "";
    const pages: number[] = [];
    for (const chunk of pageTexts.slice(0, Math.min(5, pageTexts.length))) {
      const entry = `[Page ${chunk.page}]\n${chunk.text.trim()}`;
      if (out.length + entry.length > maxChars && out.length > 0) break;
      out += (out ? "\n\n" : "") + entry;
      pages.push(chunk.page);
    }
    return { text: out, matchedPages: pages, totalPages: pageTexts.length };
  }

  let out = `[Smart Retrieval: ${ranked.length} highest-relevance page(s) out of ${pageTexts.length} total]\n\n`;
  const matchedPages: number[] = [];
  for (const r of ranked) {
    const chunk = pageTexts[r.idx];
    const entry = `[Page ${chunk.page}]\n${chunk.text.trim()}`;
    if (out.length + entry.length > maxChars && matchedPages.length > 0) break;
    out += (matchedPages.length > 0 ? "\n\n" : "") + entry;
    matchedPages.push(chunk.page);
  }

  return { text: out, matchedPages, totalPages: pageTexts.length };
}
