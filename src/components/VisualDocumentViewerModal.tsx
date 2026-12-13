import React, { useEffect, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Layers,
  Loader2,
  Sparkles,
  X,
} from "lucide-react";
import type { FlashcardDraftInput } from "../types";
import {
  getVaultFilePayload,
  renderPdfPageToDataUrl,
  renderPdfPagesForOcr,
  saveVaultFilePayload,
  type PageTextChunk,
} from "../utils/fileVault";
import { OcclusionCanvasOverlay } from "./OcclusionCanvasOverlay";

interface VisualDocumentViewerModalProps {
  title: string;
  fileName: string;
  vaultId?: string;
  specialty?: string;
  numPages?: number;
  initialPage?: number;
  onClose: () => void;
  onSaveCardsToRecall?: (
    title: string,
    specialty: string,
    cards: FlashcardDraftInput[],
    skipNavigate?: boolean
  ) => void;
  onOcrExtracted?: (extractedText: string, startPage: number) => void;
}

export const VisualDocumentViewerModal: React.FC<VisualDocumentViewerModalProps> = ({
  title,
  fileName,
  vaultId,
  specialty = "Course Slides & Diagrams",
  numPages,
  initialPage = 1,
  onClose,
  onSaveCardsToRecall,
  onOcrExtracted,
}) => {
  const [page, setPage] = useState(initialPage);
  const [totalPages, setTotalPages] = useState(numPages || 1);
  const [imageDataUrl, setImageDataUrl] = useState<string | null>(null);
  const [isImageFile, setIsImageFile] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [occlusionOn, setOcclusionOn] = useState(true);
  const [ocrLoading, setOcrLoading] = useState(false);
  const [ocrStatus, setOcrStatus] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const loadVisual = async () => {
      if (!vaultId) {
        setError("Original file binary is not stored offline for this item.");
        setLoading(false);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const payload = await getVaultFilePayload(vaultId);
        if (!payload || !payload.blob || payload.blob.size < 64) {
          if (!cancelled) {
            setError("Visual preview unavailable — this item only stores compacted text.");
            setLoading(false);
          }
          return;
        }

        const lower = fileName.toLowerCase();
        const isImg =
          payload.blob.type.startsWith("image/") ||
          /\.(png|jpe?g|webp|gif|bmp)$/i.test(lower);
        const isPdf =
          payload.blob.type.includes("pdf") || lower.endsWith(".pdf");

        if (isImg) {
          const dataUrl = await new Promise<string>((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result || ""));
            reader.onerror = () => resolve("");
            reader.readAsDataURL(payload.blob);
          });
          if (!cancelled) {
            setIsImageFile(true);
            setTotalPages(1);
            setImageDataUrl(dataUrl || null);
            if (!dataUrl) setError("Could not read image file.");
            setLoading(false);
          }
          return;
        }

        if (isPdf) {
          const rendered = await renderPdfPageToDataUrl(payload.blob, page, 1200);
          if (!cancelled) {
            setIsImageFile(false);
            if (rendered) {
              setImageDataUrl(rendered.dataUrl);
              setTotalPages(rendered.totalPages);
            } else {
              setError("Could not render this PDF page.");
            }
            setLoading(false);
          }
          return;
        }

        if (!cancelled) {
          setError("Visual occlusion supports PDFs and Image files (.png, .jpg, .webp).");
          setLoading(false);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to render visual preview.");
          setLoading(false);
        }
      }
    };

    void loadVisual();
    return () => {
      cancelled = true;
    };
  }, [vaultId, fileName, page]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (e.key === "Escape") onClose();
      else if (!isImageFile && e.key === "ArrowRight") {
        setPage((p) => Math.min(totalPages, p + 1));
      } else if (!isImageFile && e.key === "ArrowLeft") {
        setPage((p) => Math.max(1, p - 1));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, isImageFile, totalPages]);

  const handleRunAiOcr = async () => {
    if (!vaultId || ocrLoading) return;
    setOcrLoading(true);
    setOcrStatus(null);
    try {
      const payload = await getVaultFilePayload(vaultId);
      if (!payload || !payload.blob) throw new Error("File blob unavailable.");
      const lower = fileName.toLowerCase();
      const isImg =
        payload.blob.type.startsWith("image/") ||
        /\.(png|jpe?g|webp|gif|bmp)$/i.test(lower);

      let pages: Array<{ page: number; mimeType: string; base64Data: string }> = [];
      if (isImg && imageDataUrl) {
        const b64 = imageDataUrl.split(",")[1] || "";
        if (b64) {
          pages = [{ page: 1, mimeType: payload.blob.type || "image/jpeg", base64Data: b64 }];
        }
      } else {
        const rendered = await renderPdfPagesForOcr(payload.blob, page, 6);
        pages = rendered.images;
      }
      if (pages.length === 0) throw new Error("No visual page frames found for OCR.");

      const resp = await fetch("/api/ai/ocr-extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, pages }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || "OCR request failed.");

      const newChunks: PageTextChunk[] = Array.isArray(data.pages)
        ? data.pages.map((p: { page?: number; extractedText?: string }) => ({
            page: Number(p.page) || page,
            text: String(p.extractedText || "").trim(),
          }))
        : [{ page, text: String(data.combinedNotes || "").trim() }];

      const existingMap = new Map<number, string>();
      for (const c of payload.pageTexts || []) {
        existingMap.set(c.page, c.text);
      }
      for (const nc of newChunks) {
        if (nc.text) existingMap.set(nc.page, nc.text);
      }
      const mergedPages = Array.from(existingMap.entries())
        .sort((a, b) => a[0] - b[0])
        .map(([pg, text]) => ({ page: pg, text }));
      const mergedFullText = mergedPages
        .map((c) => `[Page ${c.page}]\n${c.text}`)
        .join("\n\n");

      await saveVaultFilePayload(vaultId, payload.blob, mergedFullText, mergedPages);

      const textOut = String(data.combinedNotes || mergedFullText || "").trim();
      if (textOut && onOcrExtracted) {
        onOcrExtracted(mergedFullText || textOut, page);
      }
      setOcrStatus(`AI OCR transcribed ${newChunks.length} page(s) into searchable notes!`);
    } catch (err) {
      setOcrStatus(err instanceof Error ? err.message : "OCR failed.");
    } finally {
      setOcrLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex flex-col bg-black/70 backdrop-blur-sm p-2 sm:p-4"
      onClick={onClose}
    >
      <div
        className="mx-auto flex w-full max-w-5xl flex-1 flex-col overflow-hidden rounded-2xl bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-dim)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-[var(--border-dim)]">
          <div className="min-w-0">
            <h3 className="text-sm font-bold truncate">{title}</h3>
            <p className="text-[11px] text-[var(--text-muted)] truncate tabular-nums">
              {fileName}
              {!isImageFile ? ` · Slide/Page ${page} of ${totalPages}` : ""}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {!isImageFile && totalPages > 1 && (
              <div className="flex items-center gap-1 mr-1">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="p-1.5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-dim)] disabled:opacity-40 cursor-pointer"
                  title="Previous page"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <input
                  type="number"
                  min={1}
                  max={totalPages}
                  value={page}
                  onChange={(e) =>
                    setPage(Math.min(totalPages, Math.max(1, Number(e.target.value) || 1)))
                  }
                  className="w-14 px-1.5 py-1 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-xs text-center tabular-nums"
                />
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="p-1.5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-dim)] disabled:opacity-40 cursor-pointer"
                  title="Next page"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => setOcclusionOn((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                occlusionOn
                  ? "bg-amber-500/20 border-amber-500 text-amber-700 dark:text-amber-300"
                  : "bg-[var(--bg-elevated)] border-[var(--border-dim)] text-[var(--text-primary)]"
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              {occlusionOn ? "Occlusion Tape On" : "Occlusion Tape"}
            </button>

            {onOcrExtracted && vaultId && (
              <button
                type="button"
                disabled={ocrLoading || loading}
                onClick={() => void handleRunAiOcr()}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--color-accent-soft)] border border-[var(--color-accent)]/40 text-[var(--color-accent)] text-[11px] font-semibold disabled:opacity-50 cursor-pointer"
              >
                {ocrLoading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                {ocrLoading ? "Running AI OCR..." : "Run AI OCR"}
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              title="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {ocrStatus && (
          <div className="px-4 py-1.5 bg-[var(--color-accent-soft)] border-b border-[var(--border-dim)] text-[11px] font-medium text-[var(--color-accent)]">
            {ocrStatus}
          </div>
        )}

        <div className="flex-1 overflow-auto p-3 sm:p-4 bg-[var(--bg-canvas)] flex flex-col items-center">
          {loading ? (
            <div className="py-16 flex items-center gap-2 text-xs text-[var(--text-muted)]">
              <Loader2 className="w-4 h-4 animate-spin text-[var(--color-accent)]" />
              Rendering slide / diagram...
            </div>
          ) : error ? (
            <div className="max-w-md my-12 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-4 text-center text-xs text-[var(--text-muted)]">
              {error}
            </div>
          ) : imageDataUrl ? (
            <OcclusionCanvasOverlay
              enabled={occlusionOn}
              sourceTitle={isImageFile ? title : `${title} · p.${page}`}
              specialty={specialty}
              resetKey={`${vaultId}:${page}`}
              captureImageDataUrl={() => imageDataUrl}
              onSaveCardsToRecall={onSaveCardsToRecall}
            >
              <img
                src={imageDataUrl}
                alt={title}
                draggable={false}
                className="block max-w-full max-h-[70vh] w-auto bg-white rounded shadow"
              />
            </OcclusionCanvasOverlay>
          ) : null}
        </div>
      </div>
    </div>
  );
};
