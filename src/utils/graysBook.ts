import * as pdfjsLib from "pdfjs-dist";
import {
  deleteVaultFilePayload,
  ensurePdfWorker,
  extractAnyFile,
  getVaultFilePayload,
  saveVaultFilePayloadOrThrow,
  type VaultBookmark,
} from "./fileVault";
import { PageSearchIndex } from "./graysSearch";

/**
 * "Bring your own textbook": the PDF, its page text and the search index live ONLY in this
 * browser's IndexedDB. Nothing here is sent to the server or synced to the cloud, so the
 * book is never redistributed. Only short excerpts are ever sent to the AI, on demand.
 */

const ACTIVE_BOOK_KEY = "meridian_grays_book_v1"; // small metadata only (not a synced key)
const MAX_BOOK_PAGES = 5000;

export interface GraysBookMeta {
  id: string; // key of the PDF + page texts in the file vault
  fileName: string;
  sizeBytes: number;
  numPages: number;
  pagesWithText: number;
  indexedAt: number;
  /** True when many pages had no selectable text (image-only scan); search will be patchy. */
  mostlyScanned: boolean;
  bookmarkCount: number;
}

export function getActiveGraysMeta(): GraysBookMeta | null {
  try {
    const raw = localStorage.getItem(ACTIVE_BOOK_KEY);
    if (!raw) return null;
    const m = JSON.parse(raw) as GraysBookMeta;
    return m && typeof m.id === "string" ? m : null;
  } catch {
    return null;
  }
}

function setActiveGraysMeta(meta: GraysBookMeta | null) {
  try {
    if (meta) localStorage.setItem(ACTIVE_BOOK_KEY, JSON.stringify(meta));
    else localStorage.removeItem(ACTIVE_BOOK_KEY);
  } catch {
    /* ignore */
  }
}

/** Reads the whole PDF in the browser, stores it offline, and returns metadata. */
export async function ingestGraysBook(
  file: File,
  onProgress?: (done: number, total: number) => void
): Promise<GraysBookMeta> {
  const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
  if (!isPdf) throw new Error("Please choose the textbook as a PDF file.");

  const extracted = await extractAnyFile(file, { maxPdfPages: MAX_BOOK_PAGES, onProgress });
  const pageTexts = extracted.pageTexts ?? [];
  const numPages = extracted.numPages ?? pageTexts.length;

  if (pageTexts.length === 0) {
    throw new Error(
      "No selectable text was found in this PDF. It looks like an image-only scan, which needs OCR before it can be searched."
    );
  }

  const previous = getActiveGraysMeta();
  const id = `grays_book_${Date.now().toString(36)}`;

  // fullText is intentionally "" — the index is built from pageTexts, and this avoids storing the text twice.
  await saveVaultFilePayloadOrThrow(id, file, "", pageTexts);

  const meta: GraysBookMeta = {
    id,
    fileName: file.name,
    sizeBytes: file.size,
    numPages,
    pagesWithText: pageTexts.length,
    indexedAt: Date.now(),
    mostlyScanned: pageTexts.length < numPages * 0.6,
    bookmarkCount: (extracted.bookmarks as VaultBookmark[] | undefined)?.length ?? 0,
  };
  setActiveGraysMeta(meta);
  await resetRenderDoc();
  if (previous && previous.id !== id) await deleteVaultFilePayload(previous.id);
  return meta;
}

/** Builds the in-memory search index from the stored page texts (about a second for ~1,100 pages). */
export async function loadGraysIndex(): Promise<PageSearchIndex | null> {
  const meta = getActiveGraysMeta();
  if (!meta) return null;
  const payload = await getVaultFilePayload(meta.id);
  if (!payload?.pageTexts?.length) return null;
  return new PageSearchIndex(payload.pageTexts, meta.numPages);
}

export async function removeGraysBook(): Promise<void> {
  const meta = getActiveGraysMeta();
  setActiveGraysMeta(null);
  await resetRenderDoc();
  if (meta) await deleteVaultFilePayload(meta.id);
}

// ---------------------------------------------------------------------------
// Rendering a page of the stored PDF to a canvas (shows the book's own figures).
// ---------------------------------------------------------------------------

type LoadingTask = ReturnType<typeof pdfjsLib.getDocument>;
let renderDoc: { task: LoadingTask | null; promise: Promise<pdfjsLib.PDFDocumentProxy> } | null = null;

async function resetRenderDoc() {
  const current = renderDoc;
  renderDoc = null;
  if (current) {
    try {
      await current.promise;
      // Destroy through the loading task: works across pdfjs-dist versions.
      await current.task?.destroy();
    } catch {
      /* ignore */
    }
  }
}

function getRenderDoc(): Promise<pdfjsLib.PDFDocumentProxy> {
  if (!renderDoc) {
    const entry: { task: LoadingTask | null; promise: Promise<pdfjsLib.PDFDocumentProxy> } = {
      task: null,
      promise: Promise.resolve(null as unknown as pdfjsLib.PDFDocumentProxy),
    };
    entry.promise = (async () => {
      const meta = getActiveGraysMeta();
      if (!meta) throw new Error("No textbook has been added yet.");
      const payload = await getVaultFilePayload(meta.id);
      if (!payload?.blob) throw new Error("The stored textbook could not be found on this device.");
      ensurePdfWorker();
      const data = new Uint8Array(await payload.blob.arrayBuffer());
      entry.task = pdfjsLib.getDocument({ data });
      return entry.task.promise;
    })();
    renderDoc = entry;
    // If loading fails, allow a retry next time.
    entry.promise.catch(() => {
      if (renderDoc === entry) renderDoc = null;
    });
  }
  return renderDoc.promise;
}

/** Draws one PDF page onto the canvas, sharp on high-DPI screens. */
export async function renderGraysPage(
  pageNumber: number,
  canvas: HTMLCanvasElement,
  cssWidth: number
): Promise<void> {
  const doc = await getRenderDoc();
  const n = Math.min(Math.max(1, Math.round(pageNumber)), doc.numPages);
  const page = await doc.getPage(n);
  const base = page.getViewport({ scale: 1 });
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  const scale = Math.max(0.5, (cssWidth / base.width) * dpr);
  const viewport = page.getViewport({ scale });
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available in this browser.");
  canvas.width = Math.floor(viewport.width);
  canvas.height = Math.floor(viewport.height);
  canvas.style.width = `${Math.floor(viewport.width / dpr)}px`;
  canvas.style.height = `${Math.floor(viewport.height / dpr)}px`;
  // `canvasContext` works across pdfjs-dist versions; the cast keeps this compiling whether or not
  // the installed version's types also demand a `canvas` field.
  const params = { canvasContext: ctx, viewport } as unknown as Parameters<typeof page.render>[0];
  await page.render(params).promise;
  page.cleanup();
}
