import { useCallback, useEffect, useState } from "react";
import {
  getActiveGraysMeta,
  ingestGraysBook,
  loadGraysIndex,
  removeGraysBook,
  type GraysBookMeta,
} from "../utils/graysBook";
import type { ExcerptBundle, PageHit, PageSearchIndex } from "../utils/graysSearch";

export type GraysStatus = "empty" | "loading" | "ready" | "error";

export interface GraysApi {
  status: GraysStatus;
  meta: GraysBookMeta | null;
  /** Progress while reading a newly added PDF. */
  progress: { done: number; total: number } | null;
  error: string;
  ingest: (file: File) => Promise<void>;
  remove: () => Promise<void>;
  search: (queries: string | string[], limit?: number) => PageHit[];
  /** Prompt-ready excerpts with page labels, for grounding AI answers. */
  getExcerpts: (queries: string | string[]) => ExcerptBundle;
}

export function useGraysIndex(): GraysApi {
  const [meta, setMeta] = useState<GraysBookMeta | null>(() => getActiveGraysMeta());
  const [index, setIndex] = useState<PageSearchIndex | null>(null);
  const [status, setStatus] = useState<GraysStatus>(() => (getActiveGraysMeta() ? "loading" : "empty"));
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState("");

  // Rebuild the in-memory index from offline storage when the page loads.
  useEffect(() => {
    let cancelled = false;
    const current = getActiveGraysMeta();
    if (!current) {
      setStatus("empty");
      return;
    }
    (async () => {
      try {
        const idx = await loadGraysIndex();
        if (cancelled) return;
        if (idx) {
          setIndex(idx);
          setMeta(current);
          setStatus("ready");
        } else {
          setError("The saved textbook is missing from this device. Please add the PDF again.");
          setStatus("error");
        }
      } catch (e) {
        if (cancelled) return;
        setError(e instanceof Error ? e.message : "Could not load the saved textbook.");
        setStatus("error");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const ingest = useCallback(async (file: File) => {
    setError("");
    setStatus("loading");
    setProgress({ done: 0, total: 1 });
    try {
      const newMeta = await ingestGraysBook(file, (done, total) => setProgress({ done, total }));
      const idx = await loadGraysIndex();
      if (!idx) throw new Error("The textbook was read but could not be indexed.");
      setIndex(idx);
      setMeta(newMeta);
      setStatus("ready");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not read that PDF.");
      // Keep using a previously added book if there was one.
      setStatus(index ? "ready" : "error");
    } finally {
      setProgress(null);
    }
  }, [index]);

  const remove = useCallback(async () => {
    await removeGraysBook();
    setIndex(null);
    setMeta(null);
    setError("");
    setStatus("empty");
  }, []);

  const search = useCallback(
    (queries: string | string[], limit = 6) => (index ? index.search(queries, limit) : []),
    [index]
  );

  const getExcerpts = useCallback(
    (queries: string | string[]): ExcerptBundle =>
      index ? index.getExcerpts(queries) : { text: "", pages: [], excerpts: [] },
    [index]
  );

  return { status, meta, progress, error, ingest, remove, search, getExcerpts };
}
