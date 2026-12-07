import React, { useMemo, useState } from "react";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Eye,
  Flame,
  HelpCircle,
  Loader2,
  MessageSquarePlus,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  WifiOff,
  XCircle,
} from "lucide-react";
import type {
  ExamTrack,
  Flashcard,
  FlashcardDeck,
  SavedQuiz,
  WeakSpotTopic,
} from "../types";
import { FileDropzone } from "./FileDropzone";
import { extractAnyFile } from "../utils/fileVault";
import {
  buildOfflineDeckFromNotes,
  buildOfflineQuizFromNotesOrDecks,
} from "../utils/offlineStudyEngine";


interface ActiveRecallStudioProps {
  decks: FlashcardDeck[];
  track: ExamTrack;
  weakSpots?: WeakSpotTopic[];
  onAddDeck: (deck: FlashcardDeck) => void;
  onAddCardToDeck?: (deckId: string, card: Flashcard) => void;
  onDeleteDeck: (id: string) => void;
  onRateCard: (
    deckId: string,
    cardId: string,
    quality: "again" | "hard" | "good" | "easy"
  ) => void;
  onAskTutorAboutCard: (card: Flashcard, deckTitle: string) => void;
  onResolveWeakSpot?: (id: string) => void;
}

export const ActiveRecallStudio: React.FC<ActiveRecallStudioProps> = ({
  decks,
  track,
  weakSpots = [],
  onAddDeck,
  onAddCardToDeck,
  onDeleteDeck,
  onRateCard,
  onAskTutorAboutCard,
  onResolveWeakSpot,
}) => {
  const [selectedDeckId, setSelectedDeckId] = useState<string>(
    decks[0]?.id || ""
  );
  const [dueOnly, setDueOnly] = useState<boolean>(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);

  // Generator state
  const [showGenerator, setShowGenerator] = useState(false);
  const [topicInput, setTopicInput] = useState("");
  const [deckTitleInput, setDeckTitleInput] = useState("");
  const [cardCount, setCardCount] = useState(6);
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);

  // Offline manual + Add Card form state
  const [showAddCardForm, setShowAddCardForm] = useState(false);
  const [newCardFront, setNewCardFront] = useState("");
  const [newCardBack, setNewCardBack] = useState("");
  const [newCardPearl, setNewCardPearl] = useState("");

  // Offline Deck Quiz runner state
  const [offlineQuiz, setOfflineQuiz] = useState<SavedQuiz | null>(null);
  const [offlineQuizIdx, setOfflineQuizIdx] = useState(0);
  const [offlineQuizAnswers, setOfflineQuizAnswers] = useState<Record<string, number>>({});

  const now = Date.now();

  const allDueItems = useMemo(() => {
    const list: Array<{ deckId: string; deckTitle: string; card: Flashcard }> = [];
    for (const d of decks) {
      for (const c of d.cards) {
        if (c.nextReviewAt <= now) {
          list.push({ deckId: d.id, deckTitle: d.title, card: c });
        }
      }
    }
    return list;
  }, [decks, now]);

  const isCombinedDueMode = selectedDeckId === "__all_due__";

  const activeDeck = useMemo(
    () =>
      isCombinedDueMode
        ? null
        : decks.find((d) => d.id === selectedDeckId) || decks[0] || null,
    [decks, selectedDeckId, isCombinedDueMode]
  );

  const activeItems = useMemo(() => {
    if (isCombinedDueMode) return allDueItems;
    if (!activeDeck) return [];
    const cards = dueOnly
      ? activeDeck.cards.filter((c) => c.nextReviewAt <= now)
      : activeDeck.cards;
    return cards.map((card) => ({
      deckId: activeDeck.id,
      deckTitle: activeDeck.title,
      card,
    }));
  }, [isCombinedDueMode, allDueItems, activeDeck, dueOnly, now]);

  const currentItem =
    activeItems.length > 0
      ? activeItems[currentIndex % activeItems.length]
      : null;

  const dueCountForDeck = (deck: FlashcardDeck) =>
    deck.cards.filter((c) => c.nextReviewAt <= now).length;

  const handleSelectDeck = (id: string) => {
    setSelectedDeckId(id);
    setCurrentIndex(0);
    setRevealed(false);
  };

  const handleRate = (quality: "again" | "hard" | "good" | "easy") => {
    if (!currentItem) return;
    onRateCard(currentItem.deckId, currentItem.card.id, quality);
    setRevealed(false);
    const leavesDueQueue = (isCombinedDueMode || dueOnly) && quality !== "again";
    if (leavesDueQueue) {
      const remaining = activeItems.length - 1;
      if (remaining > 0 && currentIndex >= remaining) {
        setCurrentIndex(0);
      }
    } else if (activeItems.length > 1) {
      setCurrentIndex((i) => (i + 1) % activeItems.length);
    }
  };

  const handleGenerateDeck = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topicInput.trim()) return;
    setGenerating(true);
    setGenError(null);
    try {
      const resp = await fetch("/api/ai/flashcards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topicOrNotes: topicInput.trim(),
          track,
          count: cardCount,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || "Failed to generate flashcards.");
      }

      const ts = Date.now();
      const newDeck: FlashcardDeck = {
        id: `deck-${ts}`,
        title: data.deckTitle || "Custom Recall Deck",
        specialty: data.specialty || "Medicine",
        createdAt: ts,
        cards: (data.cards || []).map(
          (
            c: {
              front: string;
              back: string;
              clinicalPearl: string;
              highYieldTag: string;
            },
            idx: number
          ) => ({
            id: `card-${ts}-${idx}`,
            front: c.front,
            back: c.back,
            clinicalPearl: c.clinicalPearl,
            highYieldTag: c.highYieldTag,
            intervalDays: 1,
            easeFactor: 2.5,
            reviews: 0,
            nextReviewAt: ts,
          })
        ),
      };

      onAddDeck(newDeck);
      setSelectedDeckId(newDeck.id);
      setCurrentIndex(0);
      setRevealed(false);
      setTopicInput("");
      setDeckTitleInput("");
      setShowGenerator(false);
    } catch (err) {
      setGenError(
        err instanceof Error ? err.message : "Could not generate deck."
      );
    } finally {
      setGenerating(false);
    }
  };

  const handleBuildOfflineDeck = () => {
    if (!topicInput.trim()) return;
    setGenError(null);
    const title =
      deckTitleInput.trim() ||
      topicInput.trim().split("\n")[0].slice(0, 48) ||
      "Offline Recall Deck";
    const built = buildOfflineDeckFromNotes({
      rawText: topicInput.trim(),
      deckTitle: title,
      specialty: "Offline Study Notes",
      maxCards: Math.max(cardCount, 12),
    });

    if (built.cards.length === 0) {
      // Create at least a single front/back summary card from the pasted note
      const ts = Date.now();
      built.cards.push({
        id: `card-off-${ts}-0`,
        front: title,
        back: topicInput.trim(),
        clinicalPearl: "Offline card created directly from your local study note.",
        highYieldTag: "Offline Note",
        intervalDays: 1,
        easeFactor: 2.5,
        reviews: 0,
        nextReviewAt: ts,
      });
    }

    onAddDeck(built);
    setSelectedDeckId(built.id);
    setCurrentIndex(0);
    setRevealed(false);
    setOfflineQuiz(null);
    setTopicInput("");
    setDeckTitleInput("");
    setShowGenerator(false);
  };

  const handleCreateManualCard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCardFront.trim() || !newCardBack.trim()) return;
    const ts = Date.now();
    const card: Flashcard = {
      id: `card-manual-${ts}`,
      front: newCardFront.trim(),
      back: newCardBack.trim(),
      clinicalPearl: newCardPearl.trim() || "Added locally (synced across devices)",
      highYieldTag: activeDeck?.specialty || "Custom Card",
      intervalDays: 1,
      easeFactor: 2.5,
      reviews: 0,
      nextReviewAt: ts,
    };

    if (activeDeck && onAddCardToDeck) {
      onAddCardToDeck(activeDeck.id, card);
    } else {
      const manualDeck: FlashcardDeck = {
        id: `deck-manual-${ts}`,
        title: "My Offline Flashcards",
        specialty: "Custom Study",
        createdAt: ts,
        cards: [card],
      };
      onAddDeck(manualDeck);
      setSelectedDeckId(manualDeck.id);
    }
    setNewCardFront("");
    setNewCardBack("");
    setNewCardPearl("");
    setShowAddCardForm(false);
  };

  const handleStartOfflineDeckQuiz = () => {
    const targetDeckId = activeDeck?.id;
    const quiz = buildOfflineQuizFromNotesOrDecks({
      topic: activeDeck?.title || "Active Recall Offline Drill",
      decks: activeDeck ? [activeDeck] : decks,
      deckId: targetDeckId,
      count: Math.min(10, Math.max(3, activeItems.length || 5)),
      track,
    });
    if (quiz.questions.length === 0) return;
    setOfflineQuiz(quiz);
    setOfflineQuizIdx(0);
    setOfflineQuizAnswers({});
  };

  const activeWeakSpots = useMemo(
    () =>
      weakSpots
        .filter((w) => !w.resolved)
        .sort((a, b) => b.missCount - a.missCount || b.lastSeenAt - a.lastSeenAt),
    [weakSpots]
  );

  const handleBuildWeakSpotDeck = async () => {
    if (activeWeakSpots.length === 0 || generating) return;
    setGenerating(true);
    setGenError(null);
    const summaryPrompt = activeWeakSpots
      .slice(0, 6)
      .map(
        (w, i) =>
          `${i + 1}. ${w.topic} (missed ${w.missCount}x in ${w.source}): ${w.detail}`
      )
      .join("\n");

    try {
      const resp = await fetch("/api/ai/flashcards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topicOrNotes: `Targeted Weak-Spot Recovery Deck — focus strictly on correcting these missed topics:\n${summaryPrompt}`,
          track,
          count: Math.min(8, Math.max(4, activeWeakSpots.length * 2)),
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || "Failed to generate targeted deck.");
      }

      const ts = Date.now();
      const newDeck: FlashcardDeck = {
        id: `deck-${ts}`,
        title: data.deckTitle || "Weak-Spot Recovery Deck",
        specialty: data.specialty || "Targeted Review",
        createdAt: ts,
        cards: (data.cards || []).map(
          (
            c: {
              front: string;
              back: string;
              clinicalPearl: string;
              highYieldTag: string;
            },
            idx: number
          ) => ({
            id: `card-${ts}-${idx}`,
            front: c.front,
            back: c.back,
            clinicalPearl: c.clinicalPearl,
            highYieldTag: c.highYieldTag,
            intervalDays: 1,
            easeFactor: 2.5,
            reviews: 0,
            nextReviewAt: ts,
          })
        ),
      };
      onAddDeck(newDeck);
      setSelectedDeckId(newDeck.id);
      setCurrentIndex(0);
      setRevealed(false);
    } catch (err) {
      setGenError(
        err instanceof Error ? err.message : "Could not build targeted deck."
      );
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto bg-white dark:bg-[#131314] px-4 sm:px-8 py-6">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#DDE3EA] dark:border-[#333537]">
          <div className="space-y-1">
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#1F1F1F] dark:text-[#E3E3E3]">
              Active Recall Studio
            </h1>
            <p className="text-sm text-[#444746] dark:text-[#C4C7C5]">
              {decks.length} study decks ·{" "}
              <span className="font-mono font-semibold text-[#0B57D0] dark:text-[#A8C7FA]">
                {allDueItems.length} due
              </span>{" "}
              cards across your workspace
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              onClick={() => {
                setDueOnly((v) => !v);
                setCurrentIndex(0);
                setRevealed(false);
              }}
              className={`px-3.5 py-2 rounded-xl border text-xs font-medium transition-colors ${
                dueOnly
                  ? "bg-[#D3E3FD] dark:bg-[#004A77] border-[#0B57D0] text-[#041E49] dark:text-[#C2E7FF]"
                  : "border-[#DDE3EA] dark:border-[#333537] text-[#444746] dark:text-[#C4C7C5]"
              }`}
            >
              {dueOnly ? "Showing: Due / Weak Only" : "Showing: All Cards"}
            </button>

            <button
              onClick={() => {
                setShowAddCardForm((v) => !v);
                setShowGenerator(false);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#DDE3EA] dark:border-[#333537] text-xs font-medium text-[#1F1F1F] dark:text-[#E3E3E3] hover:bg-[#F0F4F9] dark:hover:bg-[#282A2C] whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5 text-[#0B57D0] dark:text-[#A8C7FA]" />
              Add Card Offline
            </button>

            <button
              onClick={() => {
                setShowGenerator((v) => !v);
                setShowAddCardForm(false);
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0B57D0] dark:bg-[#A8C7FA] text-white dark:text-[#041E49] text-sm font-medium hover:bg-[#0842A0] dark:hover:bg-[#8AB4F8] transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              New Deck (AI / Offline)
            </button>
          </div>
        </div>

        {/* Manual Offline Single Card Authoring */}
        {showAddCardForm && (
          <form
            onSubmit={handleCreateManualCard}
            className="rounded-2xl border border-[#DDE3EA] dark:border-[#333537] bg-[#F8FAFD] dark:bg-[#1E1F20] p-5 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-semibold text-[#1F1F1F] dark:text-[#E3E3E3]">
                  Add Flashcard Offline {activeDeck ? `to "${activeDeck.title}"` : ""}
                </h2>
                <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6]">
                  Saved locally immediately — works with zero signal and syncs when online.
                </p>
              </div>
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                <WifiOff className="w-3.5 h-3.5" /> 100% Offline
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#5F6368] dark:text-[#9AA0A6] mb-1">
                  Front / Prompt
                </label>
                <textarea
                  rows={3}
                  required
                  value={newCardFront}
                  onChange={(e) => setNewCardFront(e.target.value)}
                  placeholder="e.g., First-line medication for acute eclampsia seizure termination?"
                  className="w-full rounded-xl border border-[#DDE3EA] dark:border-[#333537] bg-white dark:bg-[#131314] p-3 text-sm text-[#1F1F1F] dark:text-[#E3E3E3] focus:outline-none focus:border-[#0B57D0]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5F6368] dark:text-[#9AA0A6] mb-1">
                  Back / Answer
                </label>
                <textarea
                  rows={3}
                  required
                  value={newCardBack}
                  onChange={(e) => setNewCardBack(e.target.value)}
                  placeholder="e.g., Magnesium sulfate 4 g IV loading dose over 5–10 min, then 1 g/hr maintenance."
                  className="w-full rounded-xl border border-[#DDE3EA] dark:border-[#333537] bg-white dark:bg-[#131314] p-3 text-sm text-[#1F1F1F] dark:text-[#E3E3E3] focus:outline-none focus:border-[#0B57D0]"
                />
              </div>
            </div>

            <input
              type="text"
              value={newCardPearl}
              onChange={(e) => setNewCardPearl(e.target.value)}
              placeholder="Optional Board / Ward Pearl (e.g., Antidote for Mg toxicity is Calcium gluconate 10%)"
              className="w-full rounded-xl border border-[#DDE3EA] dark:border-[#333537] bg-white dark:bg-[#131314] px-3 py-2 text-xs text-[#1F1F1F] dark:text-[#E3E3E3] focus:outline-none focus:border-[#0B57D0]"
            />

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddCardForm(false)}
                className="px-3.5 py-2 rounded-xl text-xs font-medium text-[#444746] dark:text-[#C4C7C5] hover:bg-[#E9EEF6] dark:hover:bg-[#282A2C]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0B57D0] dark:bg-[#A8C7FA] text-white dark:text-[#041E49] text-xs font-semibold"
              >
                <Check className="w-3.5 h-3.5" />
                Save Card Offline
              </button>
            </div>
          </form>
        )}

        {/* AI + Offline Deck Generator Form */}
        {showGenerator && (
          <form
            onSubmit={handleGenerateDeck}
            className="rounded-2xl border border-[#DDE3EA] dark:border-[#333537] bg-[#F8FAFD] dark:bg-[#1E1F20] p-5 space-y-4"
          >
            <div>
              <h2 className="font-display text-base font-semibold text-[#1F1F1F] dark:text-[#E3E3E3]">
                Create High-Yield Recall Cards (AI or Offline Parser)
              </h2>
              <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6] mt-0.5">
                Paste notes in <span className="font-mono">Term: Definition</span> or <span className="font-mono">Question :: Answer</span> format, upload a PDF/TXT, or enter any topic. Use <strong>Build Offline</strong> anytime without internet.
              </p>
            </div>

            <FileDropzone
              compact
              title="Drop notes, PDF, or document here to generate cards"
              subtitle="Automatically extracts text into the card generator (works offline too)"
              onFilesSelected={async (files) => {
                if (files.length > 0) {
                  const file = files[0];
                  const parsed = await extractAnyFile(file, { maxPdfPages: 20 });
                  if (!deckTitleInput) {
                    setDeckTitleInput(file.name.replace(/\.[^/.]+$/, ""));
                  }
                  setTopicInput(
                    [
                      file.name.replace(/\.[^/.]+$/, ""),
                      (parsed.fullText || parsed.previewText).slice(0, 4000),
                    ]
                      .filter(Boolean)
                      .join("\n\n")
                  );
                }
              }}
            />

            <input
              type="text"
              value={deckTitleInput}
              onChange={(e) => setDeckTitleInput(e.target.value)}
              placeholder="Optional Deck Title (e.g., Upper Limb Brachial Plexus & Dermatomes)"
              className="w-full rounded-xl border border-[#DDE3EA] dark:border-[#333537] bg-white dark:bg-[#131314] px-3 py-2 text-xs text-[#1F1F1F] dark:text-[#E3E3E3] focus:outline-none focus:border-[#0B57D0]"
            />

            <textarea
              rows={4}
              required
              value={topicInput}
              onChange={(e) => setTopicInput(e.target.value)}
              placeholder="Paste notes (e.g. 'Erb-Duchenne palsy :: C5-C6 upper trunk injury, waiter tip posture') or enter any clinical topic..."
              className="w-full rounded-xl border border-[#DDE3EA] dark:border-[#333537] bg-white dark:bg-[#131314] p-3 text-sm text-[#1F1F1F] dark:text-[#E3E3E3] focus:outline-none focus:border-[#0B57D0]"
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs text-[#444746] dark:text-[#C4C7C5]">
                <span>Card count:</span>
                <select
                  value={cardCount}
                  onChange={(e) => setCardCount(Number(e.target.value))}
                  className="px-2.5 py-1.5 rounded-lg border border-[#DDE3EA] dark:border-[#333537] bg-white dark:bg-[#131314] font-mono tabular-nums"
                >
                  <option value={4}>4 cards</option>
                  <option value={6}>6 cards</option>
                  <option value={8}>8 cards</option>
                  <option value={10}>10 cards</option>
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowGenerator(false)}
                  className="px-3.5 py-2 rounded-xl text-xs font-medium text-[#444746] dark:text-[#C4C7C5] hover:bg-[#E9EEF6] dark:hover:bg-[#282A2C]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!topicInput.trim()}
                  onClick={handleBuildOfflineDeck}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#0B57D0] dark:border-[#A8C7FA] text-[#0B57D0] dark:text-[#A8C7FA] text-xs font-semibold hover:bg-[#E8F0FE] dark:hover:bg-[#004A77]/30 disabled:opacity-50"
                >
                  <WifiOff className="w-3.5 h-3.5" />
                  Build Offline Now
                </button>
                <button
                  type="submit"
                  disabled={generating || !topicInput.trim()}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0B57D0] dark:bg-[#A8C7FA] text-white dark:text-[#041E49] text-xs font-medium disabled:opacity-60"
                >
                  {generating ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  {generating ? "Generating Cards..." : "Build with AI"}
                </button>
              </div>
            </div>

            {genError && (
              <p className="text-xs text-red-600 dark:text-red-400">{genError}</p>
            )}
          </form>
        )}

        {/* Adaptive Weak-Spot Radar */}
        {activeWeakSpots.length > 0 && (
          <section className="rounded-2xl border border-[#DDE3EA] dark:border-[#333537] bg-[#F8FAFD] dark:bg-[#1E1F20] p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#DDE3EA] dark:border-[#333537]">
              <div>
                <h2 className="font-display text-base font-semibold text-[#1F1F1F] dark:text-[#E3E3E3]">
                  Adaptive Weak-Spot Radar
                </h2>
                <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6] mt-0.5">
                  Automatically logged from missed quizzes, flashcards, and MedArcade—injected into your AI tutor context until mastered.
                </p>
              </div>
              <button
                type="button"
                onClick={handleBuildWeakSpotDeck}
                disabled={generating}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0B57D0] dark:bg-[#A8C7FA] text-white dark:text-[#041E49] text-xs font-medium hover:bg-[#0842A0] dark:hover:bg-[#8AB4F8] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
              >
                {generating ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                {generating ? "Building Deck..." : "Build Targeted Deck"}
              </button>
            </div>

            {genError && !showGenerator && (
              <p className="text-xs text-red-600 dark:text-red-400">{genError}</p>
            )}

            <div className="divide-y divide-[#E9EEF6] dark:divide-[#282A2C]">
              {activeWeakSpots.slice(0, 5).map((spot) => (
                <div
                  key={spot.id}
                  className="py-2.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-semibold text-[#1F1F1F] dark:text-[#E3E3E3]">
                        {spot.topic}
                      </span>
                      <span aria-hidden="true" className="text-[#747775]">·</span>
                      <span className="font-mono tabular-nums text-amber-700 dark:text-amber-300">
                        {spot.missCount}x missed
                      </span>
                      <span aria-hidden="true" className="text-[#747775]">·</span>
                      <span className="text-[#5F6368] dark:text-[#9AA0A6] capitalize">
                        {spot.source}
                      </span>
                    </div>
                    <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6] truncate mt-0.5">
                      {spot.detail}
                    </p>
                  </div>
                  {onResolveWeakSpot && (
                    <button
                      type="button"
                      onClick={() => onResolveWeakSpot(spot.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#DDE3EA] dark:border-[#333537] text-xs font-medium text-[#444746] dark:text-[#C4C7C5] hover:border-emerald-500 hover:text-emerald-700 dark:hover:text-emerald-300 transition-colors whitespace-nowrap shrink-0"
                    >
                      <Check className="w-3 h-3" />
                      Mark Mastered
                    </button>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Main 2-Column Recall Stage */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left 4 cols: Deck List */}
          <div className="lg:col-span-4 space-y-2.5">
            <h2 className="font-display text-sm font-semibold text-[#5F6368] dark:text-[#9AA0A6]">
              Your Decks
            </h2>

            {/* Smart Combined Weak-Spots / Due Queue */}
            <button
              onClick={() => handleSelectDeck("__all_due__")}
              className={`w-full text-left p-4 rounded-2xl border transition-colors flex items-center justify-between gap-3 ${
                isCombinedDueMode
                  ? "bg-[#F0F4F9] dark:bg-[#1E1F20] border-[#0B57D0] dark:border-[#A8C7FA]"
                  : "bg-[#F8FAFD] dark:bg-[#18191B] border-[#DDE3EA] dark:border-[#333537] hover:border-[#0B57D0]/50"
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Flame className="w-4 h-4 text-amber-500 shrink-0" />
                <div className="min-w-0">
                  <p className="font-display text-sm font-semibold text-[#1F1F1F] dark:text-[#E3E3E3] truncate">
                    Today&apos;s Weak Spots &amp; Due
                  </p>
                  <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6]">
                    Combined across all decks
                  </p>
                </div>
              </div>
              <span className="font-mono text-xs font-bold text-[#0B57D0] dark:text-[#A8C7FA]">
                {allDueItems.length}
              </span>
            </button>

            {decks.length === 0 ? (
              <div className="rounded-2xl border border-[#DDE3EA] dark:border-[#333537] p-6 text-center text-sm text-[#5F6368]">
                No decks yet. Generate one with AI above.
              </div>
            ) : (
              <div className="space-y-2">
                {decks.map((deck) => {
                  const isSelected = !isCombinedDueMode && activeDeck?.id === deck.id;
                  const due = dueCountForDeck(deck);
                  return (
                    <div
                      key={deck.id}
                      onClick={() => handleSelectDeck(deck.id)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          handleSelectDeck(deck.id);
                        }
                      }}
                      className={`p-4 rounded-2xl border transition-colors cursor-pointer flex items-start justify-between gap-3 ${
                        isSelected
                          ? "bg-[#F0F4F9] dark:bg-[#1E1F20] border-[#0B57D0] dark:border-[#A8C7FA]"
                          : "bg-white dark:bg-[#131314] border-[#DDE3EA] dark:border-[#333537] hover:bg-[#F8FAFD] dark:hover:bg-[#1A1B1E]"
                      }`}
                    >
                      <div className="min-w-0 space-y-1">
                        <p className="font-display text-sm font-semibold text-[#1F1F1F] dark:text-[#E3E3E3] truncate">
                          {deck.title}
                        </p>
                        <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6]">
                          {deck.specialty} ·{" "}
                          <span className="font-mono tabular-nums">
                            {deck.cards.length}
                          </span>{" "}
                          cards ·{" "}
                          <span className="font-mono tabular-nums text-[#0B57D0] dark:text-[#A8C7FA]">
                            {due} due
                          </span>
                        </p>
                      </div>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          if (activeDeck?.id === deck.id || selectedDeckId === deck.id) {
                            setCurrentIndex(0);
                            setRevealed(false);
                            const nextDeck = decks.find((d) => d.id !== deck.id);
                            setSelectedDeckId(nextDeck?.id || "");
                          }
                          onDeleteDeck(deck.id);
                        }}
                        aria-label="Delete deck"
                        className="p-1 rounded text-[#5F6368] hover:text-red-600 dark:hover:text-red-400 shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right 8 cols: Interactive Card Stage or Instant Offline Quiz Mode */}
          <div className="lg:col-span-8 space-y-4">
            {offlineQuiz && offlineQuiz.questions.length > 0 ? (
              (() => {
                const q = offlineQuiz.questions[offlineQuizIdx] || offlineQuiz.questions[0];
                const picked = offlineQuizAnswers[q.id];
                const answered = picked !== undefined;
                const earned = offlineQuiz.questions.filter(
                  (item) => offlineQuizAnswers[item.id] === item.correctIndex
                ).length;
                return (
                  <div className="rounded-3xl border border-[#DDE3EA] dark:border-[#333537] bg-[#F8FAFD] dark:bg-[#1E1F20] p-6 sm:p-8 space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#DDE3EA] dark:border-[#333537]">
                      <div>
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                          <WifiOff className="w-3.5 h-3.5" /> Offline Deck Quiz · {earned}/{offlineQuiz.questions.length} correct
                        </span>
                        <h3 className="font-display text-base font-semibold text-[#1F1F1F] dark:text-[#E3E3E3]">
                          {offlineQuiz.title}
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => setOfflineQuiz(null)}
                        className="px-3 py-1.5 rounded-xl border border-[#DDE3EA] dark:border-[#333537] text-xs font-medium text-[#444746] dark:text-[#C4C7C5] hover:bg-white dark:hover:bg-[#282A2C]"
                      >
                        Back to Flashcards
                      </button>
                    </div>

                    <div className="text-xs font-mono tabular-nums text-[#5F6368] dark:text-[#9AA0A6]">
                      Question {offlineQuizIdx + 1} of {offlineQuiz.questions.length} · {q.topicTag}
                    </div>

                    <p className="font-display text-base sm:text-lg font-medium text-[#1F1F1F] dark:text-[#E3E3E3] leading-relaxed">
                      {q.stem}
                    </p>

                    <div className="space-y-2">
                      {q.options.map((opt, idx) => {
                        const isPicked = picked === idx;
                        const isRight = q.correctIndex === idx;
                        return (
                          <button
                            key={idx}
                            type="button"
                            disabled={answered}
                            onClick={() =>
                              setOfflineQuizAnswers((prev) => ({ ...prev, [q.id]: idx }))
                            }
                            className={`w-full text-left px-4 py-3 rounded-xl border text-xs sm:text-sm transition-colors flex items-center justify-between gap-2 ${
                              answered
                                ? isRight
                                  ? "bg-emerald-50 dark:bg-emerald-950/35 border-emerald-500 text-emerald-900 dark:text-emerald-200 font-medium"
                                  : isPicked
                                  ? "bg-rose-50 dark:bg-rose-950/35 border-rose-500 text-rose-900 dark:text-rose-200"
                                  : "border-[#E0E4EC] dark:border-[#2C2F36] opacity-60"
                                : "bg-white dark:bg-[#131314] border-[#DDE3EA] dark:border-[#333537] hover:border-[#0B57D0]"
                            }`}
                          >
                            <span>{opt}</span>
                            {answered && isRight && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />}
                            {answered && isPicked && !isRight && <XCircle className="w-4 h-4 text-rose-600 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>

                    {answered && (
                      <div className="rounded-2xl border border-[#DDE3EA] dark:border-[#333537] bg-white dark:bg-[#131314] p-4 text-xs space-y-1">
                        <div className="font-semibold text-[#0B57D0] dark:text-[#A8C7FA]">
                          Offline Recall Answer
                        </div>
                        <p className="text-[#1F1F1F] dark:text-[#E3E3E3] leading-relaxed">{q.explanation}</p>
                      </div>
                    )}

                    <div className="flex items-center justify-between pt-2 border-t border-[#DDE3EA] dark:border-[#333537]">
                      <button
                        type="button"
                        disabled={offlineQuizIdx === 0}
                        onClick={() => setOfflineQuizIdx((i) => Math.max(0, i - 1))}
                        className="px-3 py-1.5 rounded-xl border border-[#DDE3EA] dark:border-[#333537] text-xs font-medium disabled:opacity-40"
                      >
                        Previous
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (offlineQuizIdx + 1 < offlineQuiz.questions.length) {
                            setOfflineQuizIdx((i) => i + 1);
                          } else {
                            handleStartOfflineDeckQuiz();
                          }
                        }}
                        className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-[#0B57D0] text-white text-xs font-semibold"
                      >
                        {offlineQuizIdx + 1 < offlineQuiz.questions.length ? (
                          <>
                            Next Question <ArrowRight className="w-3.5 h-3.5" />
                          </>
                        ) : (
                          <>
                            <RotateCcw className="w-3.5 h-3.5" /> Restart Drill
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })()
            ) : currentItem ? (
              <div className="rounded-3xl border border-[#DDE3EA] dark:border-[#333537] bg-[#F8FAFD] dark:bg-[#1E1F20] p-6 sm:p-8 space-y-6">
                {/* Card Meta Header */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5F6368] dark:text-[#9AA0A6]">
                  <span>
                    {currentItem.deckTitle} · Card{" "}
                    <span className="font-mono tabular-nums">
                      {(currentIndex % activeItems.length) + 1} /{" "}
                      {activeItems.length}
                    </span>
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleStartOfflineDeckQuiz}
                      title="Generate an instant 4-option multiple choice quiz from this deck offline"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#DDE3EA] dark:border-[#333537] bg-white dark:bg-[#131314] text-[11px] font-medium text-[#0B57D0] dark:text-[#A8C7FA] hover:border-[#0B57D0]"
                    >
                      <HelpCircle className="w-3 h-3" />
                      Quiz Deck Offline
                    </button>
                    <span>
                      {currentItem.card.highYieldTag} · Interval{" "}
                      <span className="font-mono tabular-nums">
                        {currentItem.card.intervalDays}d
                      </span>
                    </span>
                  </div>
                </div>

                {/* Front Prompt */}
                <div className="min-h-[120px] flex items-center">
                  <p className="font-display text-lg sm:text-xl font-medium text-[#1F1F1F] dark:text-[#E3E3E3] leading-relaxed">
                    {currentItem.card.front}
                  </p>
                </div>

                {/* Reveal / Answer Stage */}
                {!revealed ? (
                  <div className="pt-4 border-t border-[#DDE3EA] dark:border-[#333537] flex items-center justify-between gap-3">
                    <button
                      onClick={() => setRevealed(true)}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0B57D0] dark:bg-[#A8C7FA] text-white dark:text-[#041E49] text-sm font-medium hover:bg-[#0842A0] dark:hover:bg-[#8AB4F8] transition-colors"
                    >
                      <Eye className="w-4 h-4" />
                      Reveal Answer
                    </button>

                    <button
                      onClick={() => {
                        setRevealed(false);
                        setCurrentIndex((i) => (i + 1) % activeItems.length);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium text-[#444746] dark:text-[#C4C7C5] hover:bg-[#E9EEF6] dark:hover:bg-[#282A2C]"
                    >
                      Skip
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <div className="space-y-5 pt-5 border-t border-[#DDE3EA] dark:border-[#333537]">
                    <div className="space-y-2">
                      <p className="text-xs font-semibold text-[#0B57D0] dark:text-[#A8C7FA]">
                        High-Yield Answer
                      </p>
                      <p className="text-[15px] text-[#1F1F1F] dark:text-[#E3E3E3] leading-relaxed whitespace-pre-line">
                        {currentItem.card.back}
                      </p>
                    </div>

                    {currentItem.card.clinicalPearl && (
                      <div className="rounded-2xl border border-[#DDE3EA] dark:border-[#333537] bg-white dark:bg-[#131314] p-4 space-y-1">
                        <p className="text-xs font-medium text-[#5F6368] dark:text-[#9AA0A6]">
                          Board Pearl
                        </p>
                        <p className="text-sm text-[#1F1F1F] dark:text-[#E3E3E3] leading-relaxed">
                          {currentItem.card.clinicalPearl}
                        </p>
                      </div>
                    )}

                    {/* Confidence Rating Controls */}
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-[#5F6368] dark:text-[#9AA0A6]">
                          Rate your recall to schedule next review:
                        </span>
                        <button
                          onClick={() =>
                            onAskTutorAboutCard(
                              currentItem.card,
                              currentItem.deckTitle
                            )
                          }
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0B57D0] dark:text-[#A8C7FA] hover:underline"
                        >
                          <MessageSquarePlus className="w-3.5 h-3.5" />
                          Discuss with Tutor
                        </button>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        <button
                          onClick={() => handleRate("again")}
                          className="py-2.5 px-3 rounded-xl border border-[#DDE3EA] dark:border-[#333537] bg-white dark:bg-[#131314] hover:border-red-400 text-xs font-medium text-red-700 dark:text-red-300 transition-colors"
                        >
                          Again · 1d
                        </button>
                        <button
                          onClick={() => handleRate("hard")}
                          className="py-2.5 px-3 rounded-xl border border-[#DDE3EA] dark:border-[#333537] bg-white dark:bg-[#131314] hover:border-amber-400 text-xs font-medium text-amber-700 dark:text-amber-300 transition-colors"
                        >
                          Hard ·{" "}
                          {Math.max(
                            1,
                            Math.round(currentItem.card.intervalDays * 1.2)
                          )}
                          d
                        </button>
                        <button
                          onClick={() => handleRate("good")}
                          className="py-2.5 px-3 rounded-xl border border-[#DDE3EA] dark:border-[#333537] bg-white dark:bg-[#131314] hover:border-[#0B57D0] text-xs font-medium text-[#0B57D0] dark:text-[#A8C7FA] transition-colors inline-flex items-center justify-center gap-1"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Good ·{" "}
                          {Math.max(
                            3,
                            Math.round(
                              currentItem.card.intervalDays *
                                currentItem.card.easeFactor
                            )
                          )}
                          d
                        </button>
                        <button
                          onClick={() => handleRate("easy")}
                          className="py-2.5 px-3 rounded-xl border border-[#DDE3EA] dark:border-[#333537] bg-white dark:bg-[#131314] hover:border-emerald-500 text-xs font-medium text-emerald-700 dark:text-emerald-300 transition-colors"
                        >
                          Easy ·{" "}
                          {Math.max(
                            6,
                            Math.round(
                              currentItem.card.intervalDays *
                                currentItem.card.easeFactor *
                                1.4
                            )
                          )}
                          d
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-3xl border border-[#DDE3EA] dark:border-[#333537] bg-[#F8FAFD] dark:bg-[#1E1F20] p-12 text-center space-y-3">
                <p className="font-display text-lg font-medium text-[#1F1F1F] dark:text-[#E3E3E3]">
                  {dueOnly || isCombinedDueMode
                    ? "All caught up on due cards right now!"
                    : "Select or generate a deck to start reviewing"}
                </p>
                {(dueOnly || isCombinedDueMode) && decks.length > 0 && (
                  <button
                    onClick={() => {
                      setDueOnly(false);
                      if (isCombinedDueMode && decks[0]) setSelectedDeckId(decks[0].id);
                    }}
                    className="px-4 py-2 rounded-xl bg-[#0B57D0] dark:bg-[#A8C7FA] text-white dark:text-[#041E49] text-xs font-medium"
                  >
                    Review All Cards Anyway
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
