/**
 * Local page search for a textbook PDF. Runs entirely in the browser, no network.
 * BM25 ranking + exact-phrase bonus (anatomical names are multi-word:
 * "recurrent laryngeal nerve"), with a penalty for back-of-book index pages
 * (which otherwise match every query strongly and are useless to read).
 */

export interface SearchablePage {
  page: number; // 1-based PDF page number
  text: string;
}

export interface PageHit {
  page: number;
  score: number;
  /** Number of exact phrase matches for the best-matching query on this page. */
  phraseMatches: number;
  /** Which of the supplied phrasings matched this page best. */
  matchedQuery: string;
  snippet: string;
}

export interface StructuredExcerpt {
  page: number;
  text: string;
}

export interface ExcerptBundle {
  /** Prompt-ready text: "[Textbook PDF p. N]\n...". Empty string when nothing matched. */
  text: string;
  pages: number[];
  excerpts: StructuredExcerpt[];
}

const STOP_WORDS = new Set([
  "a", "an", "and", "are", "as", "at", "be", "by", "for", "from", "in", "into", "is", "it",
  "its", "of", "on", "or", "that", "the", "their", "this", "to", "with", "which", "also",
  "can", "may", "has", "have", "been", "was", "were", "these", "those", "than", "then",
]);

export function normalise(s: string): string {
  return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

/** Very light stemmer: nerves/nerve, arteries/artery, sinuses/sinus, branches/branch. */
export function stem(w: string): string {
  if (w.length > 4 && w.endsWith("ies")) return w.slice(0, -3) + "y";
  if (w.length > 4 && /(uses|xes|ches|shes)$/.test(w)) return w.slice(0, -2);
  if (w.length > 3 && w.endsWith("s") && !/(ss|us|is)$/.test(w)) return w.slice(0, -1);
  return w;
}

export function tokenize(text: string): string[] {
  const raw = normalise(text).match(/[a-z0-9]+/g);
  if (!raw) return [];
  const out: string[] = [];
  for (const t of raw) {
    if (STOP_WORDS.has(t)) continue;
    // keep alphanumerics like "c5", "l4", "t12"; drop stray single letters
    if (t.length < 2 && !/\d/.test(t)) continue;
    out.push(stem(t));
  }
  return out;
}

function collapse(s: string): string {
  return s.replace(/\s+/g, " ").trim();
}

function phraseOf(query: string): string {
  return normalise(query).replace(/[^a-z0-9]+/g, " ").trim();
}

function countOccurrences(hay: string, needle: string, cap = 6): number {
  if (!needle) return 0;
  let n = 0;
  let from = 0;
  while (n < cap) {
    const i = hay.indexOf(needle, from);
    if (i === -1) break;
    n++;
    from = i + needle.length;
  }
  return n;
}

const K1 = 1.4;
const B = 0.75;
const INDEX_PAGE_PENALTY = 0.15;

export class PageSearchIndex {
  readonly numPages: number;
  private readonly pages: SearchablePage[];
  private readonly flat: string[];
  private readonly norm: string[];
  private readonly lengths: number[];
  private readonly avgLen: number;
  private readonly postings = new Map<string, Array<[number, number]>>();
  private readonly indexLike: boolean[];
  private readonly pageToSlot = new Map<number, number>();

  constructor(pages: SearchablePage[], totalPdfPages?: number) {
    this.pages = pages;
    this.numPages = totalPdfPages ?? (pages.length ? pages[pages.length - 1].page : 0);
    this.flat = pages.map((p) => collapse(p.text));
    this.norm = this.flat.map((t) => collapse(normalise(t).replace(/[^a-z0-9]+/g, " ")));
    this.lengths = new Array(pages.length).fill(0);
    this.indexLike = new Array(pages.length).fill(false);

    let total = 0;
    for (let i = 0; i < pages.length; i++) {
      this.pageToSlot.set(pages[i].page, i);
      const toks = tokenize(pages[i].text);
      this.lengths[i] = toks.length;
      total += toks.length;

      const tf = new Map<string, number>();
      let refTokens = 0;
      for (const t of toks) {
        tf.set(t, (tf.get(t) || 0) + 1);
        // page-reference style tokens as seen in a back-of-book index: "123", "45f", "67t"
        if (/^\d+[ftb]?$/.test(t)) refTokens++;
      }
      for (const [term, f] of tf) {
        let list = this.postings.get(term);
        if (!list) {
          list = [];
          this.postings.set(term, list);
        }
        list.push([i, f]);
      }
      // Index pages: lots of bare numbers, and they live in the last ~20% of the book.
      const ratio = toks.length ? refTokens / toks.length : 0;
      const lateInBook = this.numPages > 0 && pages[i].page > this.numPages * 0.8;
      this.indexLike[i] = lateInBook && ratio > 0.2;
    }
    this.avgLen = pages.length ? total / pages.length : 1;
  }

  get pageCount(): number {
    return this.pages.length;
  }

  getPageText(page: number): string | null {
    const slot = this.pageToSlot.get(page);
    return slot === undefined ? null : this.pages[slot].text;
  }

  private scoreOne(query: string): Map<number, { score: number; phrase: number }> {
    const terms = Array.from(new Set(tokenize(query)));
    const result = new Map<number, { score: number; phrase: number }>();
    if (terms.length === 0) return result;

    const N = this.pages.length;
    for (const term of terms) {
      const list = this.postings.get(term);
      if (!list) continue;
      const df = list.length;
      const idf = Math.log(1 + (N - df + 0.5) / (df + 0.5));
      for (const [slot, f] of list) {
        const norm = 1 - B + B * (this.lengths[slot] / this.avgLen);
        const s = idf * ((f * (K1 + 1)) / (f + K1 * norm));
        const cur = result.get(slot) || { score: 0, phrase: 0 };
        cur.score += s;
        result.set(slot, cur);
      }
    }

    // Exact multi-word phrase bonus
    const phrase = phraseOf(query);
    if (phrase.includes(" ")) {
      for (const [slot, entry] of result) {
        const occ = countOccurrences(this.norm[slot], phrase);
        if (occ > 0) {
          entry.phrase = occ;
          entry.score += 6 + 2 * Math.min(occ, 4);
        }
      }
    } else if (phrase.length > 2) {
      // Single-word query: prefer pages where it appears as a whole word often.
      for (const [slot, entry] of result) {
        const occ = countOccurrences(" " + this.norm[slot] + " ", " " + phrase + " ");
        if (occ > 0) entry.phrase = occ;
      }
    }

    for (const [slot, entry] of result) {
      if (this.indexLike[slot]) entry.score *= INDEX_PAGE_PENALTY;
    }
    return result;
  }

  /** Search with one or more alternative phrasings (name, synonyms). Best score per page wins. */
  search(queries: string | string[], limit = 8, includeIndexPages = false): PageHit[] {
    const list = (Array.isArray(queries) ? queries : [queries])
      .map((q) => q.trim())
      .filter(Boolean);
    const merged = new Map<number, { score: number; phrase: number; q: string }>();
    for (const q of list) {
      for (const [slot, e] of this.scoreOne(q)) {
        if (!includeIndexPages && this.indexLike[slot]) continue;
        const cur = merged.get(slot);
        if (!cur || e.score > cur.score) merged.set(slot, { score: e.score, phrase: e.phrase, q });
      }
    }
    return Array.from(merged.entries())
      .sort((a, b) => b[1].score - a[1].score)
      .slice(0, limit)
      .map(([slot, e]) => ({
        page: this.pages[slot].page,
        score: Math.round(e.score * 100) / 100,
        phraseMatches: e.phrase,
        matchedQuery: e.q,
        snippet: this.windowAround(slot, e.q, 260),
      }));
  }

  /** A readable window of the page around the best match for `query`. */
  private windowAround(slot: number, query: string, maxChars: number): string {
    const flat = this.flat[slot];
    if (flat.length <= maxChars) return flat;

    const phrase = phraseOf(query);
    const normText = normalise(flat);
    let pos = phrase ? normText.indexOf(phrase) : -1;
    if (pos < 0) {
      for (const t of tokenize(query)) {
        const i = normText.indexOf(t);
        if (i >= 0 && (pos < 0 || i < pos)) pos = i;
      }
    }
    if (pos < 0) pos = 0;
    let start = Math.max(0, pos - Math.floor(maxChars * 0.3));
    let end = Math.min(flat.length, start + maxChars);
    start = Math.max(0, end - maxChars);
    // snap to word boundaries
    if (start > 0) {
      const sp = flat.indexOf(" ", start);
      if (sp !== -1 && sp - start < 30) start = sp + 1;
    }
    if (end < flat.length) {
      const sp = flat.lastIndexOf(" ", end);
      if (sp > start + maxChars * 0.6) end = sp;
    }
    return `${start > 0 ? "… " : ""}${flat.slice(start, end)}${end < flat.length ? " …" : ""}`;
  }

  /**
   * Prompt-ready grounding text: the best pages for these queries, each trimmed to a window
   * around the match, labelled with PDF page numbers so the model can cite them.
   */
  getExcerpts(
    queries: string | string[],
    opts: { maxPages?: number; maxChars?: number; perPageChars?: number } = {}
  ): ExcerptBundle {
    const maxPages = opts.maxPages ?? 5;
    const maxChars = opts.maxChars ?? 14000;
    const perPage = opts.perPageChars ?? 3000;
    const qs = (Array.isArray(queries) ? queries : [queries]).filter((q) => q.trim());
    const hits = this.search(qs, maxPages);
    const parts: string[] = [];
    const pages: number[] = [];
    const excerpts: StructuredExcerpt[] = [];
    let used = 0;
    for (const h of hits) {
      const slot = this.pageToSlot.get(h.page);
      if (slot === undefined) continue;
      const body = this.windowAround(slot, h.matchedQuery, perPage);
      const block = `[Textbook PDF p. ${h.page}]\n${body}`;
      if (used + block.length > maxChars && parts.length > 0) break;
      parts.push(block);
      pages.push(h.page);
      excerpts.push({ page: h.page, text: body });
      used += block.length;
    }
    return { text: parts.join("\n\n"), pages, excerpts };
  }
}

/** "Brachial plexus", "Liver & gallbladder" -> ["brachial plexus"], ["liver & gallbladder","liver","gallbladder"] */
export function queryVariants(...names: Array<string | undefined>): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const push = (s: string) => {
    const t = s.trim();
    const k = t.toLowerCase();
    if (t.length >= 3 && !seen.has(k)) {
      seen.add(k);
      out.push(t);
    }
  };
  for (const n of names) {
    if (!n) continue;
    push(n);
    const parts = n.split(/\s*(?:&|,|\/|\band\b|\+)\s*/i);
    if (parts.length > 1) parts.forEach(push);
  }
  return out;
}
