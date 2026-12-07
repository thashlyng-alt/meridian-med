import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Eye,
  Flame,
  History,
  Lightbulb,
  Loader2,
  RotateCcw,
  Sparkles,
  Target,
  Trash2,
  WifiOff,
  XCircle,
  Zap,
} from "lucide-react";
import type {
  AskLaterItem,
  ExamTrack,
  FlashcardDeck,
  SavedQuiz,
  SmartStudyItem,
  SmartStudySet,
  WeakSpotTopic,
} from "../types";
import { buildOfflineSmartStudySet } from "../utils/offlineStudyEngine";

interface SmartStudyTabProps {
  track: ExamTrack;
  smartStudySets: SmartStudySet[];
  onSaveSmartStudySet: (setItem: SmartStudySet) => void;
  onDeleteSmartStudySet: (id: string) => void;
  quizzes: SavedQuiz[];
  decks?: FlashcardDeck[];
  weakSpots: WeakSpotTopic[];
  onLogWeakSpot: (topic: string, source: WeakSpotTopic["source"], detail: string) => void;
  onQueueAskLater?: (item: Omit<AskLaterItem, "id" | "queuedAt" | "status">) => void;
  requestedSet?: SmartStudySet | null;
}

type PracticeMode = "choice" | "type_recall" | "cloze_memorize";

const DEFAULT_SMART_SET: SmartStudySet = {
  id: "seed-smart-study-1",
  title: "High-Yield Emergency Pharmacology",
  topic: "Clinical Pharmacology",
  track: "uct_clinical",
  createdAt: Date.now() - 7200000,
  items: [
    {
      id: "ss-seed-1",
      promptWithBlank:
        "In acute hyperkalaemia with ECG widening, the immediate membrane-stabilizing agent is intravenous ____.",
      answer: "Calcium gluconate",
      distractors: ["Insulin-dextrose", "Sodium bicarbonate", "Furosemide"],
      hint: "Does not lower serum K⁺; stabilizes cardiac myocyte threshold potential within minutes.",
      explanation:
        "10% Calcium gluconate 10 mL IV over 2–5 minutes immediately antagonizes potassium-induced myocardial depolarization.",
      topicTag: "Hyperkalaemia",
    },
    {
      id: "ss-seed-2",
      promptWithBlank:
        "The first-line magnesium salt used to prevent and terminate eclamptic seizures is ____.",
      answer: "Magnesium sulfate",
      distractors: ["Phenytoin", "Diazepam", "Levetiracetam"],
      hint: "Monitor deep tendon reflexes, respiratory rate, and urine output for toxicity.",
      explanation:
        "Magnesium sulfate (4 g IV loading dose + maintenance) is superior to anticonvulsants in eclampsia and severe pre-eclampsia.",
      topicTag: "Obstetric Emergencies",
    },
    {
      id: "ss-seed-3",
      promptWithBlank:
        "In suspected Wernicke encephalopathy, administer intravenous ____ before giving any glucose infusion.",
      answer: "Thiamine",
      distractors: ["Pyridoxine", "Cyanocobalamin", "Folic acid"],
      hint: "Vitamin B1 — cofactor for pyruvate dehydrogenase and transketolase.",
      explanation:
        "Glucose oxidation without thiamine depletes remaining B1 stores and precipitates catastrophic neurological deterioration.",
      topicTag: "Neurology & Toxicology",
    },
    {
      id: "ss-seed-4",
      promptWithBlank:
        "Antidote of choice for severe organophosphate poisoning causing cholinergic crisis (SLUDGE) is ____.",
      answer: "Atropine",
      distractors: ["Naloxone", "Flumazenil", "N-acetylcysteine"],
      hint: "Muscarinic receptor antagonist titrated until bronchial secretions clear.",
      explanation:
        "High-dose IV atropine reverses life-threatening bronchorrhea and bradycardia; pralidoxime is added to regenerate acetylcholinesterase.",
      topicTag: "Toxicology",
    },
  ],
};

function normalizeAnswer(str: string): string {
  return str
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export const SmartStudyTab: React.FC<SmartStudyTabProps> = ({
  track,
  smartStudySets,
  onSaveSmartStudySet,
  onDeleteSmartStudySet,
  decks = [],
  weakSpots,
  onLogWeakSpot,
  onQueueAskLater,
  requestedSet,
}) => {
  const [topic, setTopic] = useState("");
  const [notes, setNotes] = useState("");
  const [itemCount, setItemCount] = useState(8);
  const [isGenerating, setIsGenerating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);

  const allSets = useMemo(
    () => (smartStudySets.length > 0 ? smartStudySets : [DEFAULT_SMART_SET]),
    [smartStudySets]
  );

  const [activeSet, setActiveSet] = useState<SmartStudySet>(() => allSets[0]);
  const [practiceMode, setPracticeMode] = useState<PracticeMode>("choice");

  // Adaptive Mastery Loop state (Thea-style: missed items recycle until 100% mastered)
  const [queueIds, setQueueIds] = useState<string[]>(() =>
    activeSet.items.map((item) => item.id)
  );
  const [masteredIds, setMasteredIds] = useState<string[]>([]);
  const [roundMisses, setRoundMisses] = useState<number>(0);
  const [typedInput, setTypedInput] = useState("");
  const [revealedFeedback, setRevealedFeedback] = useState<{
    correct: boolean;
    chosen?: string;
  } | null>(null);
  const [showHint, setShowHint] = useState(false);

  const resetSessionForSet = (setObj: SmartStudySet) => {
    setActiveSet(setObj);
    setQueueIds(setObj.items.map((i) => i.id));
    setMasteredIds([]);
    setRoundMisses(0);
    setTypedInput("");
    setRevealedFeedback(null);
    setShowHint(false);
  };

  useEffect(() => {
    if (requestedSet) {
      resetSessionForSet(requestedSet);
    }
  }, [requestedSet]);

  useEffect(() => {
    if (smartStudySets.length > 0 && activeSet.id === DEFAULT_SMART_SET.id && masteredIds.length === 0) {
      resetSessionForSet(smartStudySets[0]);
    }
  }, [smartStudySets, activeSet.id, masteredIds.length]);

  const activeItem: SmartStudyItem | null = useMemo(() => {
    if (queueIds.length === 0) return null;
    return activeSet.items.find((i) => i.id === queueIds[0]) || null;
  }, [activeSet.items, queueIds]);

  const choiceOptions = useMemo(() => {
    if (!activeItem) return [];
    const opts = [activeItem.answer, ...(activeItem.distractors || []).slice(0, 3)];
    // Deterministic shuffle per item id + round position so options don't jump mid-render
    return [...opts].sort((a, b) => {
      const ha = normalizeAnswer(a + activeItem.id).length;
      const hb = normalizeAnswer(b + activeItem.id).length;
      return ha !== hb ? ha - hb : a.localeCompare(b);
    });
  }, [activeItem]);

  const masteryPct = activeSet.items.length
    ? Math.round((masteredIds.length / activeSet.items.length) * 100)
    : 0;

  const activeWeakSpots = useMemo(
    () => weakSpots.filter((w) => !w.resolved).slice(0, 5),
    [weakSpots]
  );

  const handleGenerateSmartSet = async () => {
    if (!topic.trim() && !notes.trim()) return;
    setIsGenerating(true);
    setGenError(null);

    if (!navigator.onLine && onQueueAskLater) {
      onQueueAskLater({
        type: "smart_study",
        payload: { topic: topic.trim(), notes: notes.trim(), count: itemCount, track },
      });
      setIsGenerating(false);
      setGenError("You are offline. Your Smart Study set is queued in Ask-Later and will generate automatically on reconnect.");
      return;
    }

    try {
      const resp = await fetch("/api/ai/smart-study", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic: topic.trim(),
          notes: notes.trim(),
          count: itemCount,
          track,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || "Failed to generate Smart Study set.");

      const now = Date.now();
      const newSet: SmartStudySet = {
        id: `smart-${now}`,
        title: data.title || `${topic.trim() || "Clinical"} Smart Study`,
        topic: data.topic || topic.trim() || "Clinical Medicine",
        track,
        createdAt: now,
        items: (Array.isArray(data.items) ? data.items : []).map((it: any, idx: number) => ({
          ...it,
          id: `ss-${now}-${idx}`,
        })),
      };
      onSaveSmartStudySet(newSet);
      resetSessionForSet(newSet);
    } catch (err: any) {
      setGenError(err.message || "Smart Study generation failed.");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleBuildOfflineSmartSet = () => {
    setGenError(null);
    const built = buildOfflineSmartStudySet({
      topic: topic.trim(),
      notes: notes.trim(),
      decks,
      count: itemCount,
      track,
    });
    if (built.items.length === 0) {
      setGenError(
        "Add bullet notes (e.g. 'Term: Explanation' or clinical sentences) or create a flashcard deck first to build an offline Smart Study loop."
      );
      return;
    }
    onSaveSmartStudySet(built);
    resetSessionForSet(built);
  };

  const evaluateResult = (isCorrect: boolean, chosenLabel?: string) => {
    if (!activeItem || revealedFeedback) return;
    setRevealedFeedback({ correct: isCorrect, chosen: chosenLabel });
    if (!isCorrect) {
      setRoundMisses((m) => m + 1);
      onLogWeakSpot(
        activeItem.topicTag || activeSet.topic,
        "quiz",
        `${activeItem.promptWithBlank.replace("____", activeItem.answer)}`
      );
    }
  };

  const handleSubmitTyped = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeItem || !typedInput.trim()) return;
    const expected = normalizeAnswer(activeItem.answer);
    const actual = normalizeAnswer(typedInput);
    const isCorrect =
      actual === expected ||
      (actual.length >= 4 && expected.includes(actual)) ||
      (expected.length >= 4 && actual.includes(expected));
    evaluateResult(isCorrect, typedInput.trim());
  };

  const handleNextCard = () => {
    if (!activeItem || !revealedFeedback) return;
    const rest = queueIds.slice(1);
    if (revealedFeedback.correct) {
      const nextMastered = masteredIds.includes(activeItem.id)
        ? masteredIds
        : [...masteredIds, activeItem.id];
      setMasteredIds(nextMastered);
      setQueueIds(rest);
      if (rest.length === 0) {
        const scorePct = Math.max(
          0,
          Math.round(
            ((activeSet.items.length - Math.min(roundMisses, activeSet.items.length)) /
              Math.max(1, activeSet.items.length)) *
              100
          )
        );
        if (activeSet.id !== DEFAULT_SMART_SET.id) {
          onSaveSmartStudySet({ ...activeSet, lastMasteryPct: scorePct });
        }
      }
    } else {
      // Adaptive loop: place missed item 2 slots back in the queue (or at end) so it recycles!
      const insertAt = Math.min(2, rest.length);
      const nextQueue = [...rest.slice(0, insertAt), activeItem.id, ...rest.slice(insertAt)];
      setQueueIds(nextQueue);
    }
    setTypedInput("");
    setRevealedFeedback(null);
    setShowHint(false);
  };

  const isComplete = queueIds.length === 0 && activeSet.items.length > 0;

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Builder Card */}
      <div className="rounded-2xl border border-[#DDE3EA] dark:border-[#333537] bg-white dark:bg-[#1E1F20] p-5 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#E0E2E5] dark:border-[#333537] pb-3">
          <div className="flex items-center gap-2">
            <Flame className="w-4 h-4 text-[#0B57D0] dark:text-[#A8C7FA]" />
            <h2 className="text-sm font-bold">Smart Study · Adaptive Mastery Loop</h2>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="text-[#5F6368] dark:text-[#9AA0A6]">Items:</span>
            {[6, 8, 10].map((cnt) => (
              <button
                key={cnt}
                type="button"
                onClick={() => setItemCount(cnt)}
                className={`px-2 py-0.5 rounded-lg border text-xs font-medium tabular-nums cursor-pointer ${
                  itemCount === cnt
                    ? "bg-[#0B57D0] text-white border-[#0B57D0]"
                    : "border-[#DDE3EA] dark:border-[#333537] hover:bg-[#F0F4F9] dark:hover:bg-[#282A2C]"
                }`}
              >
                {cnt}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <input
            type="text"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="Topic (e.g. Cranial Nerve Palsies, Antibiotics, ECG Rhythms)..."
            className="w-full px-3 py-2 rounded-xl border border-[#DDE3EA] dark:border-[#333537] bg-[#F8FAFD] dark:bg-[#131314] text-xs outline-none focus:border-[#0B57D0]"
          />
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Paste Term: Explanation lines or clinical points..."
              className="flex-1 min-w-[180px] px-3 py-2 rounded-xl border border-[#DDE3EA] dark:border-[#333537] bg-[#F8FAFD] dark:bg-[#131314] text-xs outline-none focus:border-[#0B57D0]"
            />
            <button
              type="button"
              onClick={handleBuildOfflineSmartSet}
              disabled={!topic.trim() && !notes.trim() && decks.length === 0}
              title="Parse notes or saved flashcards into a cloze/MCQ mastery loop 100% offline"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#DDE3EA] dark:border-[#333537] bg-[#F8FAFD] dark:bg-[#14161B] hover:bg-[#F0F4F9] dark:hover:bg-[#282A2C] text-xs font-semibold whitespace-nowrap shrink-0 disabled:opacity-50 cursor-pointer"
            >
              <WifiOff className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              Build Offline
            </button>
            <button
              type="button"
              onClick={handleGenerateSmartSet}
              disabled={isGenerating || (!topic.trim() && !notes.trim())}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0B57D0] hover:bg-[#0842a0] text-white text-xs font-semibold whitespace-nowrap shrink-0 disabled:opacity-50 cursor-pointer"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Building...
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5" />
                  Build Loop
                </>
              )}
            </button>
          </div>
        </div>

        <p className="text-[11px] text-[#5F6368] dark:text-[#9AA0A6]">
          Offline-ready: use <strong>Build Offline</strong> to turn pasted notes or your Active Recall decks into an instant cloze, typing, and MCQ loop with zero internet.
        </p>

        {activeWeakSpots.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E0E2E5] dark:border-[#333537]">
            <span className="text-xs text-[#5F6368] dark:text-[#9AA0A6] flex items-center gap-1.5">
              <Target className="w-3.5 h-3.5 text-rose-500 shrink-0" />
              Drill Weak Spots: {activeWeakSpots.map((w) => w.topic).join(" · ")}
            </span>
            <button
              type="button"
              onClick={() => {
                setTopic(`Weak Spot Mastery: ${activeWeakSpots[0].topic}`);
                setNotes(activeWeakSpots.map((w) => `${w.topic}: ${w.detail}`).join("\n"));
              }}
              className="px-2.5 py-1 rounded-lg border border-[#DDE3EA] dark:border-[#333537] text-xs font-semibold text-[#0B57D0] dark:text-[#A8C7FA] hover:bg-[#F0F4F9] dark:hover:bg-[#282A2C] whitespace-nowrap shrink-0 cursor-pointer"
            >
              Load Weak Spots
            </button>
          </div>
        )}

        {genError && (
          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 text-xs flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{genError}</span>
          </div>
        )}
      </div>

      {/* Saved Sets Library */}
      <div className="rounded-2xl border border-[#DDE3EA] dark:border-[#333537] bg-white dark:bg-[#1E1F20] p-4 shadow-sm space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-[#0B57D0] dark:text-[#A8C7FA]" />
            <h3 className="text-sm font-bold">Saved Smart Study Sets ({allSets.length})</h3>
          </div>
          <span className="text-xs text-[#5F6368] dark:text-[#9AA0A6]">
            Missed cards automatically recycle until mastered
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {allSets.map((s) => {
            const isCurrent = activeSet.id === s.id;
            const isSeed = s.id === DEFAULT_SMART_SET.id;
            return (
              <div
                key={s.id}
                className={`p-3 rounded-xl border flex items-start justify-between gap-2 transition-colors ${
                  isCurrent
                    ? "border-[#0B57D0] dark:border-[#A8C7FA] bg-[#E8F0FE]/50 dark:bg-[#004A77]/20"
                    : "border-[#DDE3EA] dark:border-[#333537] bg-[#F8FAFD] dark:bg-[#14161B]"
                }`}
              >
                <button
                  type="button"
                  onClick={() => resetSessionForSet(s)}
                  className="text-left flex-1 min-w-0 space-y-1 cursor-pointer"
                >
                  <div className="text-xs font-bold truncate">{s.title}</div>
                  <div className="text-[11px] text-[#5F6368] dark:text-[#9AA0A6] tabular-nums truncate">
                    {s.items.length} items · {s.topic}
                    {typeof s.lastMasteryPct === "number" ? ` · Last ${s.lastMasteryPct}%` : ""}
                  </div>
                </button>
                {!isSeed && (
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteSmartStudySet(s.id);
                      if (activeSet.id === s.id) {
                        const fallback = allSets.find((x) => x.id !== s.id) || DEFAULT_SMART_SET;
                        resetSessionForSet(fallback);
                      }
                    }}
                    title="Delete Smart Study set"
                    className="p-1 rounded-lg text-[#5F6368] hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Interactive Adaptive Player */}
      <div className="rounded-2xl border border-[#DDE3EA] dark:border-[#333537] bg-white dark:bg-[#1E1F20] p-6 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E0E2E5] dark:border-[#333537] pb-4">
          <div>
            <div className="text-xs text-[#0B57D0] dark:text-[#A8C7FA] font-semibold">
              {activeSet.topic} · <span className="tabular-nums">{masteredIds.length}/{activeSet.items.length} mastered</span>
            </div>
            <h3 className="text-base font-bold mt-0.5">{activeSet.title}</h3>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F0F4F9] dark:bg-[#282A2C] text-xs">
              {(
                [
                  { id: "choice", label: "Quick Choice" },
                  { id: "type_recall", label: "Type Recall" },
                  { id: "cloze_memorize", label: "Memorize Blanks" },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setPracticeMode(m.id);
                    setRevealedFeedback(null);
                  }}
                  className={`px-2.5 py-1 rounded-lg font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                    practiceMode === m.id
                      ? "bg-white dark:bg-[#1E1F20] text-[#0B57D0] dark:text-[#A8C7FA] shadow-2xs"
                      : "text-[#5F6368] dark:text-[#9AA0A6]"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => resetSessionForSet(activeSet)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-[#DDE3EA] dark:border-[#333537] text-xs font-medium hover:bg-[#F0F4F9] dark:hover:bg-[#282A2C] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Restart
            </button>
          </div>
        </div>

        {/* Mastery Meter */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs text-[#5F6368] dark:text-[#9AA0A6] tabular-nums">
            <span>Session Mastery Progress</span>
            <span className="font-semibold text-[#0B57D0] dark:text-[#A8C7FA]">
              {masteryPct}% · {queueIds.length} left in loop
            </span>
          </div>
          <div className="h-2 rounded-full bg-[#E8EEF6] dark:bg-[#282A2C] overflow-hidden">
            <div
              className="h-full bg-[#0B57D0] dark:bg-[#A8C7FA] transition-all duration-300"
              style={{ width: `${masteryPct}%` }}
            />
          </div>
        </div>

        {isComplete ? (
          <div className="p-6 rounded-2xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-emerald-600 text-white flex items-center justify-center mx-auto">
              <Award className="w-6 h-6" />
            </div>
            <h4 className="text-base font-bold text-emerald-950 dark:text-emerald-200">
              100% Mastery Loop Complete
            </h4>
            <p className="text-xs text-emerald-800 dark:text-emerald-300 tabular-nums">
              Mastered all {activeSet.items.length} concepts · {roundMisses} miss{roundMisses === 1 ? "" : "es"} recycled cleanly.
            </p>
            <button
              type="button"
              onClick={() => resetSessionForSet(activeSet)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Practice Again
            </button>
          </div>
        ) : activeItem ? (
          <div className="space-y-5">
            <div className="p-5 rounded-2xl border border-[#E2E7F0] dark:border-[#2C303C] bg-[#F8FAFD] dark:bg-[#14161B] space-y-3">
              <div className="flex items-center justify-between gap-2 text-xs text-[#5F6368] dark:text-[#9AA0A6]">
                <span>{activeItem.topicTag}</span>
                <button
                  type="button"
                  onClick={() => setShowHint((h) => !h)}
                  className="inline-flex items-center gap-1 text-[#0B57D0] dark:text-[#A8C7FA] font-medium hover:underline cursor-pointer"
                >
                  <Lightbulb className="w-3.5 h-3.5" />
                  {showHint ? "Hide Hint" : "Show Hint"}
                </button>
              </div>

              <div className="text-base font-medium leading-relaxed text-[#1F1F1F] dark:text-[#E3E3E3]">
                {activeItem.promptWithBlank.split("____").map((part, idx, arr) => (
                  <React.Fragment key={idx}>
                    {part}
                    {idx < arr.length - 1 && (
                      <span
                        className={`inline-block min-w-[96px] text-center px-2.5 py-0.5 mx-1 rounded-lg border font-bold ${
                          revealedFeedback
                            ? revealedFeedback.correct
                              ? "border-emerald-500 bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200"
                              : "border-rose-500 bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-200"
                            : "border-[#0B57D0] dark:border-[#A8C7FA] bg-[#E8F0FE] dark:bg-[#004A77]/40 text-[#041E49] dark:text-[#C2E7FF]"
                        }`}
                      >
                        {revealedFeedback ? activeItem.answer : "________"}
                      </span>
                    )}
                  </React.Fragment>
                ))}
              </div>

              {showHint && (
                <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200">
                  Hint: {activeItem.hint}
                </div>
              )}
            </div>

            {practiceMode === "choice" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {choiceOptions.map((opt) => {
                  const isCorrect = normalizeAnswer(opt) === normalizeAnswer(activeItem.answer);
                  const isChosen = revealedFeedback?.chosen === opt;
                  let cls =
                    "border-[#DDE3EA] dark:border-[#333537] bg-[#F8FAFD] dark:bg-[#14161B] hover:border-[#0B57D0]";
                  if (revealedFeedback) {
                    if (isCorrect) {
                      cls =
                        "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 font-semibold";
                    } else if (isChosen) {
                      cls =
                        "border-rose-500 bg-rose-50 dark:bg-rose-950/40 text-rose-900 dark:text-rose-200";
                    }
                  }
                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={Boolean(revealedFeedback)}
                      onClick={() => evaluateResult(isCorrect, opt)}
                      className={`p-3.5 rounded-xl border text-left text-xs transition-colors cursor-pointer ${cls}`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            )}

            {practiceMode === "type_recall" && !revealedFeedback && (
              <form onSubmit={handleSubmitTyped} className="flex items-center gap-2">
                <input
                  type="text"
                  value={typedInput}
                  onChange={(e) => setTypedInput(e.target.value)}
                  placeholder="Type the exact medical term, drug, or cutoff..."
                  autoFocus
                  className="flex-1 px-3.5 py-2.5 rounded-xl border border-[#DDE3EA] dark:border-[#333537] bg-[#F8FAFD] dark:bg-[#131314] text-xs outline-none focus:border-[#0B57D0]"
                />
                <button
                  type="submit"
                  disabled={!typedInput.trim()}
                  className="px-4 py-2.5 rounded-xl bg-[#0B57D0] hover:bg-[#0842a0] text-white text-xs font-semibold disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Check Answer
                </button>
                <button
                  type="button"
                  onClick={() => evaluateResult(false, "Revealed")}
                  className="px-3 py-2.5 rounded-xl border border-[#DDE3EA] dark:border-[#333537] text-xs font-medium hover:bg-[#F0F4F9] dark:hover:bg-[#282A2C] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Reveal
                </button>
              </form>
            )}

            {practiceMode === "cloze_memorize" && !revealedFeedback && (
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => evaluateResult(true, "Known")}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Knew It · Reveal & Advance
                </button>
                <button
                  type="button"
                  onClick={() => evaluateResult(false, "Need Review")}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-xs font-semibold cursor-pointer"
                >
                  <Eye className="w-4 h-4" />
                  Forgot · Reveal & Recycle
                </button>
              </div>
            )}

            {revealedFeedback && (
              <div className="p-4 rounded-xl border border-[#DDE3EA] dark:border-[#333537] bg-[#F8FAFD] dark:bg-[#14161B] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5 text-xs font-bold">
                    {revealedFeedback.correct ? (
                      <>
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                        <span className="text-emerald-700 dark:text-emerald-300">
                          Mastered — {activeItem.answer}
                        </span>
                      </>
                    ) : (
                      <>
                        <XCircle className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                        <span className="text-rose-700 dark:text-rose-300">
                          Answer: {activeItem.answer} (Recycled into loop)
                        </span>
                      </>
                    )}
                  </div>
                  <p className="text-xs text-[#444746] dark:text-[#C4C7C5] leading-relaxed">
                    {activeItem.explanation}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleNextCard}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0B57D0] hover:bg-[#0842a0] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Zap className="w-3.5 h-3.5" />
                  Continue Loop
                </button>
              </div>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
};
