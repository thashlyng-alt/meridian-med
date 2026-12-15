import * as pdfjsLib from "pdfjs-dist";
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

let workerConfigured = false;
function ensurePdfWorker() {
  if (!workerConfigured) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
    workerConfigured = true;
  }
}

export interface PdfBookmarkNode {
  title: string;
  pageNumber: number;
  depth: number;
}

export interface LoadedPdfSession {
  fileName: string;
  numPages: number;
  bookmarks: PdfBookmarkNode[];
  extractRange: (
    fromPage: number,
    toPage: number,
    keywordFilter?: string
  ) => Promise<{
    text: string;
    pagesRead: number;
    scannedPageBase64?: string;
  }>;
  destroy: () => Promise<void>;
}

interface RawOutlineNode {
  title?: string;
  dest?: string | unknown[] | null;
  items?: RawOutlineNode[];
}

export async function openPdfSession(file: File): Promise<LoadedPdfSession> {
  ensurePdfWorker();
  const buffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({
    data: new Uint8Array(buffer),
  });
  const pdf = await loadingTask.promise;

  const bookmarks: PdfBookmarkNode[] = [];
  try {
    const rawOutline = (await pdf.getOutline()) as RawOutlineNode[] | null;
    if (Array.isArray(rawOutline)) {
      const resolveDestPage = async (
        dest: RawOutlineNode["dest"]
      ): Promise<number | null> => {
        try {
          const resolved =
            typeof dest === "string" ? await pdf.getDestination(dest) : dest;
          if (Array.isArray(resolved) && resolved[0] && typeof resolved[0] === "object") {
            const idx = await pdf.getPageIndex(
              resolved[0] as Parameters<typeof pdf.getPageIndex>[0]
            );
            return idx + 1;
          }
        } catch {
          return null;
        }
        return null;
      };

      const walk = async (nodes: RawOutlineNode[], depth: number) => {
        for (const node of nodes) {
          if (bookmarks.length >= 160) break;
          const cleanTitle = (node.title || "").trim();
          if (cleanTitle) {
            const pg = await resolveDestPage(node.dest);
            if (pg && pg >= 1 && pg <= pdf.numPages) {
              bookmarks.push({ title: cleanTitle, pageNumber: pg, depth });
            }
          }
          if (depth < 1 && Array.isArray(node.items) && node.items.length > 0) {
            await walk(node.items, depth + 1);
          }
        }
      };

      await walk(rawOutline, 0);
    }
  } catch {
    // Some PDFs omit valid outline trees; fallback seamlessly.
  }

  const extractRange = async (
    fromPage: number,
    toPage: number,
    keywordFilter?: string
  ) => {
    const start = Math.max(1, Math.min(pdf.numPages, Math.floor(fromPage)));
    const rawEnd = Math.max(start, Math.min(pdf.numPages, Math.floor(toPage)));
    const end = Math.min(rawEnd, start + 24);
    const filterTerm = (keywordFilter || "").trim().toLowerCase();

    const chunks: string[] = [];
    let totalChars = 0;

    const cleanExtractedPdfText = (raw: string): string => {
      if (!raw) return "";
      return raw
        .replace(/([a-z])- \s*([a-z])/gi, "$1$2")
        .replace(/[ \t]+/g, " ")
        .replace(/\n\s*\n\s*\n+/g, "\n\n")
        .trim();
    };

    for (let p = start; p <= end; p++) {
      const page = await pdf.getPage(p);
      const textContent = await page.getTextContent();
      const lines: string[] = [];
      let currentLine = "";

      for (const item of textContent.items) {
        if ("str" in item) {
          const piece = item.str;
          currentLine += piece;
          if (item.hasEOL) {
            const trimmed = currentLine.trim();
            if (trimmed) lines.push(trimmed);
            currentLine = "";
          } else if (piece && !piece.endsWith(" ")) {
            currentLine += " ";
          }
        }
      }
      if (currentLine.trim()) lines.push(currentLine.trim());

      const pageText = cleanExtractedPdfText(lines.join("\n"));
      if (!pageText) continue;

      if (filterTerm) {
        const paragraphs = pageText.split(/\n{2,}|(?<=\.)\s+(?=[A-Z])/);
        const matched = paragraphs.filter((para) =>
          para.toLowerCase().includes(filterTerm)
        );
        if (matched.length > 0) {
          const block = `[Page ${p}]\n${matched.join("\n")}`;
          chunks.push(block);
          totalChars += block.length;
        }
      } else {
        const block = `[Page ${p}]\n${pageText}`;
        chunks.push(block);
        totalChars += block.length;
      }

      if (totalChars >= 18000) break;
    }

    let text = chunks.join("\n\n").slice(0, 18000);
    let scannedPageBase64: string | undefined;

    if (text.trim().length < 40 && !filterTerm) {
      try {
        const firstPage = await pdf.getPage(start);
        const baseViewport = firstPage.getViewport({ scale: 1 });
        const canvas = document.createElement("canvas");
        canvas.width = Math.min(1400, Math.max(400, Math.round(baseViewport.width * 1.35)));
        const scale = canvas.width / baseViewport.width;
        const scaledViewport = firstPage.getViewport({ scale });
        canvas.height = Math.round(scaledViewport.height);
        await firstPage.render({
          canvas,
          viewport: scaledViewport,
        }).promise;
        const dataUrl = canvas.toDataURL("image/jpeg", 0.84);
        scannedPageBase64 = dataUrl.split(",")[1];
        text = `[Scanned PDF Page ${start}–${end} from ${file.name} — analyzed visually]`;
      } catch {
        // Ignore render fallback error cleanly
      }
    }

    return {
      text,
      pagesRead: end - start + 1,
      scannedPageBase64,
    };
  };

  return {
    fileName: file.name,
    numPages: pdf.numPages,
    bookmarks,
    extractRange,
    destroy: async () => {
      try {
        await pdf.cleanup();
        await loadingTask.destroy();
      } catch {
        // already destroyed
      }
    },
  };
}

/**
 * Quick-extract helper for Notebook, Case Sorter, and CoursesHub.
 * Reads up to the first 25 pages cleanly in-browser and closes the PDF session.
 */
export async function extractPdfQuick(file: File): Promise<{
  title: string;
  text: string;
  numPages: number;
  pagesExtracted: number;
}> {
  const session = await openPdfSession(file);
  try {
    const toPage = Math.min(25, session.numPages);
    const res = await session.extractRange(1, toPage);
    return {
      title: file.name.replace(/\.pdf$/i, ""),
      text: res.text,
      numPages: session.numPages,
      pagesExtracted: toPage,
    };
  } finally {
    await session.destroy();
  }
}
