import React, { useMemo, useState } from "react";
import { ArrowDownToLine, Check, Copy, Download, Plug, Upload, X } from "lucide-react";
import type {
  ClinicalCase,
  ExamMilestone,
  Flashcard,
  FlashcardDeck,
  NotebookSource,
  StudyTask,
} from "../types";

interface Props {
  sources: NotebookSource[];
  cases: ClinicalCase[];
  decks: FlashcardDeck[];
  tasks: StudyTask[];
  exams: ExamMilestone[];
  studentName: string;
  onAddSource: (s: NotebookSource) => void;
  onAddDeck: (d: FlashcardDeck) => void;
}

const CARD_FORMAT = `Reply with ONLY a JSON array, no extra text. Each item: {"front": "question", "back": "answer", "clinicalPearl": "one-line pearl", "highYieldTag": "topic"}`;

const TASKS: Record<string, { label: string; prompt: string }> = {
  none: { label: "Just share my material (I'll ask my own question)", prompt: "" },
  quiz: {
    label: "Quiz me, one question at a time",
    prompt:
      "Using the material above, quiz me with single-best-answer questions, one at a time. Wait for my answer, then explain why each option is right or wrong. Tell me when something is not covered in my notes.",
  },
  gaps: {
    label: "Find gaps against my learning objectives",
    prompt:
      "Compare my lecture notes with my learning objectives. List every objective that my notes do not cover well, and for each give a short, accurate summary I can add to my notes.",
  },
  cards: {
    label: "Make flashcards I can paste back into the app",
    prompt: `Make 20 high-yield flashcards from the material above. ${CARD_FORMAT}`,
  },
  explain: {
    label: "Explain the hardest parts simply",
    prompt:
      "Pick the five hardest concepts in the material above and explain each simply, with a mechanism, a clinical example, and a one-line memory hook.",
  },
  mcq: {
    label: "Write exam-style MCQs with explanations",
    prompt:
      "Write 15 exam-style single-best-answer MCQs (options A–E) from the material above, then give the answers with short explanations at the end.",
  },
};

function buildPack(
  opts: { notes: boolean; cases: boolean; cards: boolean; plan: boolean; dueOnly: boolean; sourceIds: string[] },
  data: Props,
  task: string
): string {
  const out: string[] = [];
  out.push(`# Meridian Med study pack`);
  out.push(`Generated ${new Date().toLocaleDateString()} for ${data.studentName}.`);
  out.push(
    `Context: South African medical student (UCT MBChB). Use SI units. Where you state a drug dose, lab cut-off or guideline step, mark it "verify in SA STG/EML".`
  );

  if (opts.notes) {
    const chosen = data.sources.filter((s) => opts.sourceIds.includes(s.id));
    if (chosen.length) {
      out.push(`\n## Lecture notes`);
      for (const s of chosen) out.push(`\n### ${s.title} (${s.kind.replace("_", " ")})\n${s.content}`);
    }
  }

  if (opts.cases && data.cases.length) {
    out.push(`\n## Clinical cases and learning objectives`);
    for (const c of data.cases) {
      out.push(`\n### ${c.title} (${c.blockWeek}, ${c.systemTag})`);
      if (c.patientVignette) out.push(`Vignette: ${c.patientVignette}`);
      if (c.learningObjectives.length) {
        out.push(`Learning objectives:`);
        for (const o of c.learningObjectives) out.push(`- [${o.mastered ? "x" : " "}] ${o.text}`);
      }
      if (c.slideSummaries.length) {
        out.push(`Slide takeaways:`);
        for (const s of c.slideSummaries) out.push(`- ${s}`);
      }
    }
  }

  if (opts.cards && data.decks.length) {
    out.push(`\n## Flashcards`);
    const now = Date.now();
    for (const d of data.decks) {
      const cards = opts.dueOnly ? d.cards.filter((c) => c.nextReviewAt <= now) : d.cards;
      if (!cards.length) continue;
      out.push(`\n### ${d.title}`);
      for (const c of cards) out.push(`Q: ${c.front}\nA: ${c.back}`);
    }
  }

  if (opts.plan) {
    out.push(`\n## Exams and study plan`);
    for (const e of data.exams) out.push(`- ${e.name}: ${e.date}`);
    const open = data.tasks.filter((t) => !t.completed);
    if (open.length) {
      out.push(`Open tasks:`);
      for (const t of open) out.push(`- ${t.title} (${t.dayLabel}, ${t.durationMinutes} min)`);
    }
  }

  if (task) out.push(`\n---\n## What I want you to do\n${task}`);
  return out.join("\n");
}

function parseCards(text: string): Array<Pick<Flashcard, "front" | "back" | "clinicalPearl" | "highYieldTag">> {
  const cleaned = text.replace(/```(?:json)?/gi, "").trim();
  const start = cleaned.indexOf("[");
  const end = cleaned.lastIndexOf("]");
  if (start !== -1 && end > start) {
    try {
      const arr = JSON.parse(cleaned.slice(start, end + 1));
      if (Array.isArray(arr)) {
        const cards = arr
          .map((x: any) => ({
            front: String(x.front ?? x.question ?? x.q ?? "").trim(),
            back: String(x.back ?? x.answer ?? x.a ?? "").trim(),
            clinicalPearl: String(x.clinicalPearl ?? x.pearl ?? "").trim(),
            highYieldTag: String(x.highYieldTag ?? x.tag ?? "Imported").trim() || "Imported",
          }))
          .filter((c) => c.front && c.back);
        if (cards.length) return cards;
      }
    } catch {
      /* fall through to Q:/A: parsing */
    }
  }
  const cards: Array<{ front: string; back: string; clinicalPearl: string; highYieldTag: string }> = [];
  let cur: { front: string; back: string } | null = null;
  let mode: "front" | "back" = "front";
  for (const line of cleaned.split("\n")) {
    const q = line.match(/^\s*(?:\d+[.)]\s*)?(?:Q(?:uestion)?|Front)\s*[:.)-]\s*(.*)$/i);
    const a = line.match(/^\s*(?:A(?:nswer)?|Back)\s*[:.)-]\s*(.*)$/i);
    if (q) {
      if (cur && cur.front && cur.back) cards.push({ ...cur, clinicalPearl: "", highYieldTag: "Imported" });
      cur = { front: q[1], back: "" };
      mode = "front";
    } else if (a && cur) {
      cur.back = a[1];
      mode = "back";
    } else if (cur && line.trim()) {
      cur[mode] += (cur[mode] ? "\n" : "") + line.trim();
    }
  }
  if (cur && cur.front && cur.back) cards.push({ ...cur, clinicalPearl: "", highYieldTag: "Imported" });
  return cards;
}

const box =
  "rounded-2xl border border-[#DDE3EA] dark:border-[#333537] bg-[#F8FAFD] dark:bg-[#131314] p-3";
const btn =
  "inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium transition-colors";
const primary = `${btn} bg-[#0B57D0] text-white hover:bg-[#0A4CB8]`;
const ghost = `${btn} border border-[#DDE3EA] dark:border-[#333537] text-[#444746] dark:text-[#C4C7C5] hover:bg-[#F0F4F9] dark:hover:bg-[#282A2C]`;

export const AIBridge: React.FC<Props> = (props) => {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"send" | "receive">("send");

  const [notes, setNotes] = useState(true);
  const [casesOn, setCasesOn] = useState(true);
  const [cards, setCards] = useState(false);
  const [plan, setPlan] = useState(false);
  const [dueOnly, setDueOnly] = useState(true);
  const [sourceIds, setSourceIds] = useState<string[]>([]);
  const [taskKey, setTaskKey] = useState("quiz");
  const [copied, setCopied] = useState(false);

  const [incoming, setIncoming] = useState("");
  const [incomingTitle, setIncomingTitle] = useState("");
  const [deckTitle, setDeckTitle] = useState("");
  const [message, setMessage] = useState("");

  const selectedIds = sourceIds.length ? sourceIds : props.sources.filter((s) => s.selected).map((s) => s.id);

  const pack = useMemo(
    () =>
      open
        ? buildPack(
            { notes, cases: casesOn, cards, plan, dueOnly, sourceIds: selectedIds },
            props,
            TASKS[taskKey].prompt
          )
        : "",
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [open, notes, casesOn, cards, plan, dueOnly, selectedIds.join("|"), taskKey, props.cases, props.decks, props.sources, props.tasks, props.exams]
  );

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(pack);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setMessage("Copy was blocked by the browser. Use Download instead.");
    }
  };

  const download = () => {
    const blob = new Blob([pack], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `meridian-study-pack-${new Date().toISOString().split("T")[0]}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const parsedCards = useMemo(() => (incoming.trim() ? parseCards(incoming) : []), [incoming]);

  const addAsNotes = () => {
    if (!incoming.trim()) return;
    props.onAddSource({
      id: `src-bridge-${Date.now()}`,
      title: incomingTitle.trim() || "Notes from another AI",
      kind: "lecture_notes",
      systemTag: "all",
      content: incoming.trim(),
      selected: true,
      addedAt: Date.now(),
    });
    setMessage("Added to your notebook sources.");
    setIncoming("");
    setIncomingTitle("");
  };

  const addAsDeck = () => {
    if (!parsedCards.length) return;
    const now = Date.now();
    props.onAddDeck({
      id: `deck-bridge-${now}`,
      title: deckTitle.trim() || "Imported flashcards",
      specialty: "Imported",
      createdAt: now,
      cards: parsedCards.map((c, i) => ({
        id: `card-bridge-${now}-${i}`,
        front: c.front,
        back: c.back,
        clinicalPearl: c.clinicalPearl,
        highYieldTag: c.highYieldTag,
        intervalDays: 1,
        easeFactor: 2.5,
        reviews: 0,
        nextReviewAt: now,
      })),
    });
    setMessage(`Added ${parsedCards.length} flashcards as a new deck.`);
    setIncoming("");
    setDeckTitle("");
  };

  const Check_ = ({ on, set, label }: { on: boolean; set: (v: boolean) => void; label: string }) => (
    <label className="flex items-center gap-2 text-sm text-[#1F1F1F] dark:text-[#E3E3E3] cursor-pointer">
      <input type="checkbox" checked={on} onChange={(e) => set(e.target.checked)} className="w-4 h-4 accent-[#0B57D0]" />
      {label}
    </label>
  );

  return (
    <>
      <button
        onClick={() => { setOpen(true); setMessage(""); }}
        title="Move your notes into Claude, Copilot, Gemini or AI Studio, and bring answers back"
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#DDE3EA] dark:border-[#333537] bg-[#F8FAFD] dark:bg-[#1E1F20] hover:bg-[#F0F4F9] dark:hover:bg-[#282A2C] text-xs font-medium text-[#444746] dark:text-[#C4C7C5] transition-colors whitespace-nowrap shrink-0"
      >
        <Plug className="w-3.5 h-3.5 text-[#0B57D0] dark:text-[#A8C7FA]" />
        <span className="hidden sm:inline">AI Bridge</span>
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-3">
          <div className="w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-3xl border border-[#DDE3EA] dark:border-[#333537] bg-white dark:bg-[#1E1F20] p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold text-[#1F1F1F] dark:text-[#E3E3E3]">AI Bridge</h3>
              <button onClick={() => setOpen(false)} aria-label="Close" className="p-1.5 rounded-lg text-[#5F6368] hover:bg-[#F0F4F9] dark:hover:bg-[#282A2C]">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex gap-2">
              <button onClick={() => setTab("send")} className={tab === "send" ? primary : ghost}>
                <Upload className="w-4 h-4" /> Send to another AI
              </button>
              <button onClick={() => setTab("receive")} className={tab === "receive" ? primary : ghost}>
                <ArrowDownToLine className="w-4 h-4" /> Bring back
              </button>
            </div>

            {tab === "send" ? (
              <div className="space-y-3">
                <p className="text-sm text-[#444746] dark:text-[#C4C7C5] leading-relaxed">
                  Pick what to share, copy it, and paste it into Claude, Copilot, Gemini or AI Studio. They keep their own chats and cannot see this app on their own, so this moves your material across for you.
                </p>

                <div className={`${box} space-y-2`}>
                  <Check_ on={notes} set={setNotes} label="Lecture notes" />
                  {notes && (
                    <div className="pl-6 space-y-1">
                      {props.sources.map((s) => (
                        <label key={s.id} className="flex items-center gap-2 text-xs text-[#444746] dark:text-[#C4C7C5] cursor-pointer">
                          <input
                            type="checkbox"
                            className="w-3.5 h-3.5 accent-[#0B57D0]"
                            checked={selectedIds.includes(s.id)}
                            onChange={(e) =>
                              setSourceIds(
                                e.target.checked ? [...selectedIds, s.id] : selectedIds.filter((x) => x !== s.id)
                              )
                            }
                          />
                          {s.title}
                        </label>
                      ))}
                    </div>
                  )}
                  <Check_ on={casesOn} set={setCasesOn} label="Cases and learning objectives" />
                  <Check_ on={cards} set={setCards} label="Flashcards" />
                  {cards && (
                    <div className="pl-6">
                      <Check_ on={dueOnly} set={setDueOnly} label="Only cards due for review" />
                    </div>
                  )}
                  <Check_ on={plan} set={setPlan} label="Exam dates and open planner tasks" />
                </div>

                <div>
                  <label className="text-xs font-medium text-[#444746] dark:text-[#C4C7C5]">What should the other AI do?</label>
                  <select
                    value={taskKey}
                    onChange={(e) => setTaskKey(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#DDE3EA] dark:border-[#333537] bg-white dark:bg-[#131314] px-3 py-2 text-sm text-[#1F1F1F] dark:text-[#E3E3E3]"
                  >
                    {Object.entries(TASKS).map(([k, v]) => (
                      <option key={k} value={k}>{v.label}</option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button onClick={copy} className={primary}>
                    {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    {copied ? "Copied" : "Copy to clipboard"}
                  </button>
                  <button onClick={download} className={ghost}>
                    <Download className="w-4 h-4" /> Download .md file
                  </button>
                  <span className="text-xs text-[#5F6368]">{pack.length.toLocaleString()} characters</span>
                </div>
                {pack.length > 120000 && (
                  <p className="text-xs text-[#B3261E]">
                    This is very large. Untick some notes, or use Download and attach the file instead of pasting.
                  </p>
                )}
                {message && <p className="text-xs text-[#B3261E]">{message}</p>}

                <p className="text-xs text-[#5F6368] leading-relaxed">
                  Only share study material. Do not include patient names or details. For free accounts, Google may use what you send to Gemini or AI Studio to improve its products.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-sm text-[#444746] dark:text-[#C4C7C5] leading-relaxed">
                  Paste an answer from another AI. Turn it into notebook notes, or into a flashcard deck if it came in the flashcard format.
                </p>
                <textarea
                  value={incoming}
                  onChange={(e) => { setIncoming(e.target.value); setMessage(""); }}
                  rows={9}
                  placeholder="Paste the other AI's reply here…"
                  className="w-full rounded-xl border border-[#DDE3EA] dark:border-[#333537] bg-white dark:bg-[#131314] p-3 text-sm text-[#1F1F1F] dark:text-[#E3E3E3]"
                />

                <div className={`${box} space-y-2`}>
                  <div className="text-xs font-medium text-[#444746] dark:text-[#C4C7C5]">Save as notes</div>
                  <input
                    value={incomingTitle}
                    onChange={(e) => setIncomingTitle(e.target.value)}
                    placeholder="Title (e.g. Claude summary: Acid-base)"
                    className="w-full rounded-lg border border-[#DDE3EA] dark:border-[#333537] bg-white dark:bg-[#1E1F20] px-3 py-2 text-sm text-[#1F1F1F] dark:text-[#E3E3E3]"
                  />
                  <button onClick={addAsNotes} disabled={!incoming.trim()} className={`${primary} disabled:opacity-40`}>
                    Add to notebook sources
                  </button>
                </div>

                <div className={`${box} space-y-2`}>
                  <div className="text-xs font-medium text-[#444746] dark:text-[#C4C7C5]">
                    Save as flashcards {parsedCards.length > 0 && `· found ${parsedCards.length} cards`}
                  </div>
                  <input
                    value={deckTitle}
                    onChange={(e) => setDeckTitle(e.target.value)}
                    placeholder="Deck name"
                    className="w-full rounded-lg border border-[#DDE3EA] dark:border-[#333537] bg-white dark:bg-[#1E1F20] px-3 py-2 text-sm text-[#1F1F1F] dark:text-[#E3E3E3]"
                  />
                  <button onClick={addAsDeck} disabled={!parsedCards.length} className={`${primary} disabled:opacity-40`}>
                    Create flashcard deck
                  </button>
                  <p className="text-xs text-[#5F6368]">Understands a JSON list, or lines starting with Q: and A:.</p>
                </div>

                {message && <p className="text-sm text-[#0B57D0] dark:text-[#A8C7FA]">{message}</p>}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};
