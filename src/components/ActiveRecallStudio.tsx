import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeftRight,
  ArrowRight,
  BarChart3,
  Camera,
  Check,
  CheckCircle2,
  Download,
  Eye,
  Flame,
  Headphones,
  HelpCircle,
  Loader2,
  MessageSquarePlus,
  Pencil,
  Plus,
  RotateCcw,
  Share2,
  Shuffle,
  Sparkles,
  Target,
  Trash2,
  Upload,
  WifiOff,
  X,
  XCircle,
} from "lucide-react";
import type {
  ExamMilestone,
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
  exams?: ExamMilestone[];
  onAddDeck: (deck: FlashcardDeck) => void;
  onAddCardToDeck?: (deckId: string, card: Flashcard) => void;
  onUpdateCard?: (deckId: string, card: Flashcard) => void;
  onDeleteCard?: (deckId: string, cardId: string) => void;
  onDeleteDeck: (id: string) => void;
  onRateCard: (
    deckId: string,
    cardId: string,
    quality: "again" | "hard" | "good" | "easy"
  ) => void;
  onAskTutorAboutCard: (card: Flashcard, deckTitle: string) => void;
  onResolveWeakSpot?: (id: string) => void;
  focusedDeckJump?: { deckId: string; timestamp: number } | null;
}

const DAILY_GOAL_STORAGE_KEY = "meridian_recall_daily_goal_v1";
const GOAL_PRESETS = [15, 25, 40, 60] as const;

function getLocalDateKey(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export const ActiveRecallStudio: React.FC<ActiveRecallStudioProps> = ({
  decks,
  track,
  weakSpots = [],
  exams = [],
  onAddDeck,
  onAddCardToDeck,
  onUpdateCard,
  onDeleteCard,
  onDeleteDeck,
  onRateCard,
  onAskTutorAboutCard,
  onResolveWeakSpot,
  focusedDeckJump,
}) => {
  const [selectedDeckId, setSelectedDeckId] = useState<string>(
    decks[0]?.id || ""
  );

  useEffect(() => {
    if (focusedDeckJump?.deckId) {
      setSelectedDeckId(focusedDeckJump.deckId);
      setCurrentIndex(0);
      setRevealed(false);
    }
  }, [focusedDeckJump]);
  const [studyFilter, setStudyFilter] = useState<"all" | "due" | "cram">("all");
  const [gentleSprint, setGentleSprint] = useState(false);
  const [reverseMode, setReverseMode] = useState(false);
  const [shuffleSeed, setShuffleSeed] = useState(0);
  const [showForecast, setShowForecast] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [peekedOcclusionIds, setPeekedOcclusionIds] = useState<Record<string, boolean>>({});
  const [sessionReviewed, setSessionReviewed] = useState(0);
  const [dailyGoalState, setDailyGoalState] = useState<{
    goal: number;
    dateKey: string;
    count: number;
  }>(() => {
    const today = getLocalDateKey();
    try {
      const raw = localStorage.getItem(DAILY_GOAL_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        const rawGoal = Number(parsed.goal);
        const goal = Number.isFinite(rawGoal) && rawGoal >= 5 && rawGoal <= 120
          ? Math.round(rawGoal)
          : 25;
        if (parsed.dateKey === today) {
          return {
            goal,
            dateKey: today,
            count: Math.max(0, Number(parsed.count) || 0),
          };
        }
        return { goal, dateKey: today, count: 0 };
      }
    } catch {
      // Ignore storage errors
    }
    return { goal: 25, dateKey: today, count: 0 };
  });

  useEffect(() => {
    try {
      localStorage.setItem(DAILY_GOAL_STORAGE_KEY, JSON.stringify(dailyGoalState));
    } catch {
      // Ignore storage quota errors
    }
  }, [dailyGoalState]);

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

  // Single-card Edit / Delete & Export Toast
  const [editingCardId, setEditingCardId] = useState<string | null>(null);
  const [editFront, setEditFront] = useState("");
  const [editBack, setEditBack] = useState("");
  const [editPearl, setEditPearl] = useState("");
  const [editTag, setEditTag] = useState("");
  const [confirmDeleteCardId, setConfirmDeleteCardId] = useState<string | null>(null);
  const [recallToast, setRecallToast] = useState<string | null>(null);

  // Medlapril-style Photo Snap-to-Study & Smart Anki TSV/CSV Importer
  const [showSnapPanel, setShowSnapPanel] = useState(false);
  const [snapTitle, setSnapTitle] = useState("");
  const [snapNotesExtra, setSnapNotesExtra] = useState("");
  const [snapPreviewUrl, setSnapPreviewUrl] = useState<string | null>(null);
  const [snapMimeType, setSnapMimeType] = useState("image/jpeg");
  const [snappingStudy, setSnappingStudy] = useState(false);
  const [snapError, setSnapError] = useState<string | null>(null);
  const [snapSummary, setSnapSummary] = useState<{
    title: string;
    markdown: string;
    cardCount: number;
  } | null>(null);
  const snapFileInputRef = React.useRef<HTMLInputElement>(null);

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
    let base: Array<{ deckId: string; deckTitle: string; card: Flashcard }>;
    if (isCombinedDueMode) {
      base = allDueItems;
    } else if (!activeDeck) {
      base = [];
    } else {
      const cards =
        studyFilter === "due"
          ? activeDeck.cards.filter((c) => c.nextReviewAt <= now)
          : studyFilter === "cram"
          ? activeDeck.cards.filter(
              (c) => c.easeFactor < 2.35 || c.intervalDays <= 2 || c.reviews === 0
            )
          : activeDeck.cards;
      base = cards.map((card) => ({
        deckId: activeDeck.id,
        deckTitle: activeDeck.title,
        card,
      }));
    }
    return base;
  }, [decks, selectedDeckId, studyFilter, isCombinedDueMode, allDueItems, activeDeck, now]);

  const [showImportPanel, setShowImportPanel] = useState(false);
  const [importDeckTitle, setImportDeckTitle] = useState("");
  const [importRawText, setImportRawText] = useState("");
  const importFileRef = React.useRef<HTMLInputElement>(null);

  // Ward Round Rapid-Fire Audio Quiz (TTS hands-free review)
  const [isAudioQuizRunning, setIsAudioQuizRunning] = useState(false);
  const audioQuizTimerRef = useRef<number | null>(null);

  const handleToggleAudioQuiz = () => {
    if (isAudioQuizRunning) {
      setIsAudioQuizRunning(false);
      if (audioQuizTimerRef.current) window.clearTimeout(audioQuizTimerRef.current);
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
      setRecallToast("Stopped Rapid-Fire Audio Quiz");
      setTimeout(() => setRecallToast(null), 2500);
      return;
    }
    if (activeItems.length === 0) return;
    setIsAudioQuizRunning(true);
    setRecallToast("Started Ward Round Rapid-Fire Audio Quiz (hands-free review)");
    setTimeout(() => setRecallToast(null), 3500);
  };

  useEffect(() => {
    if (!isAudioQuizRunning || activeItems.length === 0) return;
    const currentIt = activeItems[currentIndex % activeItems.length];
    if (!currentIt) return;

    if (!("speechSynthesis" in window)) {
      setIsAudioQuizRunning(false);
      return;
    }

    window.speechSynthesis.cancel();
    const frontUtter = new SpeechSynthesisUtterance(`Question: ${currentIt.card.front}`);
    frontUtter.rate = 0.95;

    frontUtter.onend = () => {
      if (!isAudioQuizRunning) return;
      audioQuizTimerRef.current = window.setTimeout(() => {
        if (!isAudioQuizRunning) return;
        setRevealed(true);
        const backText = `Answer: ${currentIt.card.back}${currentIt.card.clinicalPearl ? `. Pearl: ${currentIt.card.clinicalPearl}` : ""}`;
        const backUtter = new SpeechSynthesisUtterance(backText);
        backUtter.rate = 0.95;
        backUtter.onend = () => {
          if (!isAudioQuizRunning) return;
          audioQuizTimerRef.current = window.setTimeout(() => {
            if (!isAudioQuizRunning) return;
            setRevealed(false);
            setCurrentIndex((idx) => (idx + 1) % activeItems.length);
          }, 3000);
        };
        window.speechSynthesis.speak(backUtter);
      }, 3800);
    };

    window.speechSynthesis.speak(frontUtter);

    return () => {
      if (audioQuizTimerRef.current) window.clearTimeout(audioQuizTimerRef.current);
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    };
  }, [isAudioQuizRunning, currentIndex, activeItems]);

  const handleExportDeckJsonToken = () => {
    if (!activeDeck) return;
    const token = JSON.stringify(activeDeck, null, 2);
    navigator.clipboard.writeText(token).then(() => {
      setRecallToast(`Copied share token for "${activeDeck.title}" to clipboard!`);
      setTimeout(() => setRecallToast(null), 3200);
    }).catch(() => {
      const blob = new Blob([token], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${activeDeck.title.toLowerCase().replace(/[^a-z0-9]+/g, "_")}_deck.json`;
      a.click();
      URL.revokeObjectURL(url);
      setRecallToast("Downloaded deck JSON share file!");
      setTimeout(() => setRecallToast(null), 3200);
    });
  };

  const handleImportDeckJsonToken = () => {
    const raw = prompt("Paste deck JSON share token or string here:");
    if (!raw || !raw.trim()) return;
    try {
      const parsed = JSON.parse(raw.trim());
      if (!parsed.title || !Array.isArray(parsed.cards)) {
        throw new Error("Invalid deck JSON format");
      }
      const newDeck: FlashcardDeck = {
        id: `deck-share-${Date.now()}`,
        title: `${parsed.title} (Shared)`,
        specialty: parsed.specialty || "Shared Deck",
        createdAt: Date.now(),
        cards: parsed.cards.map((c: any, i: number) => ({
          id: `card-shared-${Date.now()}-${i}`,
          front: c.front || "",
          back: c.back || "",
          clinicalPearl: c.clinicalPearl || "",
          highYieldTag: c.highYieldTag || "Shared",
          intervalDays: 1,
          easeFactor: 2.5,
          reviews: 0,
          nextReviewAt: Date.now(),
        })),
      };
      onAddDeck(newDeck);
      setSelectedDeckId(newDeck.id);
      setCurrentIndex(0);
      setRecallToast(`Imported shared deck "${newDeck.title}" successfully!`);
      setTimeout(() => setRecallToast(null), 3500);
    } catch {
      setRecallToast("Could not parse deck JSON token. Check that the string is valid.");
      setTimeout(() => setRecallToast(null), 3500);
    }
  };

  const forecastData = useMemo(() => {
    const scopeCards = activeDeck
      ? activeDeck.cards
      : decks.flatMap((d) => d.cards);
    const total = scopeCards.length;
    let newCount = 0;
    let learningCount = 0;
    let matureCount = 0;

    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const dayMs = 24 * 60 * 60 * 1000;
    const dayBuckets = Array.from({ length: 7 }, (_, i) => ({
      label: i === 0 ? "Today" : `+${i}d`,
      count: 0,
    }));

    scopeCards.forEach((c) => {
      if (c.reviews === 0) newCount++;
      else if (c.intervalDays >= 7) matureCount++;
      else learningCount++;

      const diffDays = Math.floor((c.nextReviewAt - startOfToday.getTime()) / dayMs);
      if (diffDays <= 0) dayBuckets[0].count++;
      else if (diffDays < 7) dayBuckets[diffDays].count++;
    });

    const maxBucket = Math.max(1, ...dayBuckets.map((b) => b.count));
    return {
      total,
      newCount,
      learningCount,
      matureCount,
      dayBuckets,
      maxBucket,
    };
  }, [activeDeck, decks]);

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
    setSessionReviewed((n) => n + 1);
    const today = getLocalDateKey();
    setDailyGoalState((prev) => ({
      goal: prev.goal,
      dateKey: today,
      count: (prev.dateKey === today ? prev.count : 0) + 1,
    }));
    setRevealed(false);
    setPeekedOcclusionIds({});
    const leavesDueQueue =
      (isCombinedDueMode || studyFilter === "due") && quality !== "again";
    if (leavesDueQueue) {
      const remaining = activeItems.length - 1;
      if (remaining > 0 && currentIndex >= remaining) {
        setCurrentIndex(0);
      }
    } else if (activeItems.length > 1) {
      setCurrentIndex((i) => (i + 1) % activeItems.length);
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (offlineQuiz || showGenerator || showAddCardForm || editingCardId || !currentItem) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (!revealed && (e.code === "Space" || e.key === "Enter")) {
        e.preventDefault();
        setRevealed(true);
      } else if (revealed && e.key === "1") {
        e.preventDefault();
        handleRate("again");
      } else if (revealed && e.key === "2") {
        e.preventDefault();
        handleRate("hard");
      } else if (revealed && e.key === "3") {
        e.preventDefault();
        handleRate("good");
      } else if (revealed && e.key === "4") {
        e.preventDefault();
        handleRate("easy");
      } else if (e.key.toLowerCase() === "s" && activeItems.length > 1) {
        e.preventDefault();
        setRevealed(false);
        setCurrentIndex((i) => (i + 1) % activeItems.length);
      } else if (revealed && e.key.toLowerCase() === "d") {
        e.preventDefault();
        onAskTutorAboutCard(currentItem.card, currentItem.deckTitle);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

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

  const handleExportAnkiTsv = () => {
    const targetDeck = activeDeck;
    const exportCards = targetDeck
      ? targetDeck.cards.map((c) => ({ card: c, specialty: targetDeck.specialty }))
      : activeItems.map((it) => ({ card: it.card, specialty: it.deckTitle }));
    if (exportCards.length === 0) return;

    const cleanField = (val: string) =>
      val.replace(/\t/g, " ").replace(/\r?\n/g, "<br>").trim();

    const rows = exportCards.map(({ card, specialty }) => {
      const backWithPearl = card.clinicalPearl
        ? `${card.back}<br><br><b>Pearl:</b> ${card.clinicalPearl}`
        : card.back;
      const tag = (card.highYieldTag || specialty || "MeridianMed")
        .replace(/[^a-zA-Z0-9_-]+/g, "_")
        .replace(/^_+|_+$/g, "");
      return `${cleanField(card.front)}\t${cleanField(backWithPearl)}\t${tag}`;
    });

    const blob = new Blob([rows.join("\n")], {
      type: "text/tab-separated-values;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const baseName = (targetDeck?.title || "due_cards")
      .replace(/[^a-z0-9]+/gi, "_")
      .toLowerCase();
    a.download = `${baseName}_flashcards.tsv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
    setRecallToast(`Exported ${exportCards.length} cards to Spaced Repetition (.tsv)`);
    window.setTimeout(() => setRecallToast(null), 3200);
  };

  const stripHtmlTags = (s: string) =>
    s
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/(p|div|li)>/gi, "\n")
      .replace(/<[^>]+>/g, "")
      .replace(/&nbsp;/gi, " ")
      .replace(/&amp;/gi, "&")
      .replace(/&lt;/gi, "<")
      .replace(/&gt;/gi, ">")
      .trim();

  const parseCsvRow = (line: string): string[] => {
    const out: string[] = [];
    let cur = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === "," && !inQuotes) {
        out.push(cur);
        cur = "";
      } else {
        cur += ch;
      }
    }
    out.push(cur);
    return out;
  };

  const parsedImportCards = useMemo(() => {
    const lines = importRawText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith("#"));
    const cards: Array<{ front: string; back: string; pearl: string; tag: string }> = [];

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      let parts: string[] = [];
      if (line.includes("\t")) {
        parts = line.split("\t");
      } else if (line.includes("::")) {
        parts = line.split("::");
      } else if (line.includes(";")) {
        parts = line.split(";");
      } else if (line.includes(",")) {
        parts = parseCsvRow(line);
      } else if (line.includes(" - ")) {
        const idx = line.indexOf(" - ");
        parts = [line.slice(0, idx), line.slice(idx + 3)];
      }
      if (parts.length < 2) continue;
      const front = stripHtmlTags(parts[0] || "");
      const back = stripHtmlTags(parts[1] || "");
      if (!front || !back) continue;
      if (
        i === 0 &&
        /^(front|question|term)$/i.test(front) &&
        /^(back|answer|definition)$/i.test(back)
      ) {
        continue;
      }
      cards.push({
        front,
        back,
        pearl: stripHtmlTags(parts[2] || ""),
        tag: stripHtmlTags(parts[3] || "") || "Imported",
      });
    }
    return cards;
  }, [importRawText]);

  const handleCreateImportedDeck = (e: React.FormEvent) => {
    e.preventDefault();
    if (parsedImportCards.length === 0) return;
    const ts = Date.now();
    const newDeck: FlashcardDeck = {
      id: `deck-import-${ts}`,
      title: importDeckTitle.trim() || `Imported Deck (${parsedImportCards.length} cards)`,
      specialty: "Imported Spaced Repetition",
      createdAt: ts,
      cards: parsedImportCards.map((c, idx) => ({
        id: `card-imp-${ts}-${idx}`,
        front: c.front,
        back: c.back,
        clinicalPearl: c.pearl || "Imported study deck card — press 1–4 to calibrate SM-2 interval.",
        highYieldTag: c.tag,
        intervalDays: 1,
        easeFactor: 2.5,
        reviews: 0,
        nextReviewAt: ts,
      })),
    };
    onAddDeck(newDeck);
    setSelectedDeckId(newDeck.id);
    setCurrentIndex(0);
    setRevealed(false);
    setShowImportPanel(false);
    setImportRawText("");
    setImportDeckTitle("");
    setRecallToast(`Imported ${newDeck.cards.length} flashcards into "${newDeck.title}"!`);
    window.setTimeout(() => setRecallToast(null), 3200);
  };

  const handleSelectSnapImage = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setSnapError("Select an image photo (.jpg, .png, .webp) of notes, whiteboard, or labs.");
      return;
    }
    setSnapError(null);
    setSnapMimeType(file.type || "image/jpeg");
    if (!snapTitle.trim()) {
      setSnapTitle(file.name.replace(/\.[^/.]+$/, ""));
    }
    const reader = new FileReader();
    reader.onload = () => {
      setSnapPreviewUrl(String(reader.result || ""));
    };
    reader.readAsDataURL(file);
  };

  const handleRunSnapToStudy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (snappingStudy || (!snapPreviewUrl && snapNotesExtra.trim().length < 15)) return;
    setSnappingStudy(true);
    setSnapError(null);
    try {
      const resp = await fetch("/api/ai/snap-study", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: snapTitle.trim() || "Snapped Lecture & Lab Notes",
          imageBase64: snapPreviewUrl || "",
          mimeType: snapMimeType,
          extraText: snapNotesExtra.trim(),
          track,
          count: 8,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || "Snap-to-Study failed.");

      const ts = Date.now();
      const rawCards = Array.isArray(data.cards) ? data.cards : [];
      const newDeck: FlashcardDeck = {
        id: `deck-snap-${ts}`,
        title: String(data.deckTitle || snapTitle || "Snapped Notes Deck"),
        specialty: String(data.specialty || "Snap-to-Study"),
        createdAt: ts,
        cards: rawCards.map((c: any, idx: number) => ({
          id: `card-snap-${ts}-${idx}`,
          front: String(c.front || ""),
          back: String(c.back || ""),
          clinicalPearl: String(c.clinicalPearl || ""),
          highYieldTag: String(c.highYieldTag || "Snap Note"),
          intervalDays: 1,
          easeFactor: 2.5,
          reviews: 0,
          nextReviewAt: ts,
        })),
      };
      if (newDeck.cards.length > 0) {
        onAddDeck(newDeck);
        setSelectedDeckId(newDeck.id);
        setCurrentIndex(0);
        setRevealed(false);
      }
      setSnapSummary({
        title: newDeck.title,
        markdown: String(data.summaryMarkdown || ""),
        cardCount: newDeck.cards.length,
      });
      setShowSnapPanel(false);
      setSnapPreviewUrl(null);
      setSnapNotesExtra("");
      setSnapTitle("");
      setRecallToast(`Snapped ${newDeck.cards.length} high-yield flashcards from photo!`);
      window.setTimeout(() => setRecallToast(null), 3500);
    } catch (err) {
      setSnapError(err instanceof Error ? err.message : "Could not process snapped notes.");
    } finally {
      setSnappingStudy(false);
    }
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
    <div className="flex-1 overflow-y-auto bg-[var(--bg-canvas)] text-[var(--text-primary)] px-4 sm:px-8 py-6 transition-colors relative">
      {recallToast && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl bg-[var(--color-accent)] text-white text-xs font-semibold shadow-lg flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{recallToast}</span>
        </div>
      )}
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[var(--border-dim)]">
          <div className="space-y-1">
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[var(--text-primary)]">
              Active Recall Studio
            </h1>
            <p className="text-sm text-[var(--text-muted)]">
              {decks.length} study decks ·{" "}
              <span className="font-mono font-semibold text-[var(--color-accent)]">
                {allDueItems.length} due
              </span>{" "}
              cards ·{" "}
              <span className="font-mono font-medium text-[var(--text-primary)]">
                {sessionReviewed} reviewed
              </span>{" "}
              this session
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="inline-flex items-center p-1 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-surface)]">
              {(
                [
                  { id: "all", label: "All Cards" },
                  { id: "due", label: "Due Only" },
                  { id: "cram", label: "Cram Hard" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setStudyFilter(opt.id);
                    setCurrentIndex(0);
                    setRevealed(false);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    studyFilter === opt.id
                      ? "bg-[var(--color-accent)] text-white"
                      : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                setGentleSprint((v) => !v);
                setCurrentIndex(0);
                setRevealed(false);
              }}
              title="Cap your current queue to 10 bite-sized cards to avoid burnout"
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                gentleSprint
                  ? "bg-[var(--color-accent-soft)] border-[var(--color-accent)]/40 text-[var(--color-accent)]"
                  : "border-[var(--border-dim)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
              }`}
            >
              <Flame className="w-3.5 h-3.5 text-[var(--color-accent)]" />
              10-Card Sprint
            </button>

            <button
              type="button"
              onClick={() => {
                setReverseMode((v) => !v);
                setRevealed(false);
              }}
              title="Reverse cards: show the answer first and recall the concept/condition"
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                reverseMode
                  ? "bg-[var(--color-accent-soft)] border-[var(--color-accent)]/40 text-[var(--color-accent)]"
                  : "border-[var(--border-dim)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
              }`}
            >
              <ArrowLeftRight className="w-3.5 h-3.5 text-[var(--color-accent)]" />
              Reverse
            </button>

            <button
              type="button"
              onClick={() => {
                setShuffleSeed((s) => (s === 0 ? Date.now() % 99991 : 0));
                setCurrentIndex(0);
                setRevealed(false);
              }}
              title="Shuffle active deck order to prevent positional memorization"
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                shuffleSeed > 0
                  ? "bg-[var(--color-accent-soft)] border-[var(--color-accent)]/40 text-[var(--color-accent)]"
                  : "border-[var(--border-dim)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
              }`}
            >
              <Shuffle className="w-3.5 h-3.5 text-[var(--color-accent)]" />
              {shuffleSeed > 0 ? "Shuffled" : "Shuffle"}
            </button>

            <button
              type="button"
              onClick={() => setShowForecast((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                showForecast
                  ? "bg-[var(--color-accent-soft)] border-[var(--color-accent)]/40 text-[var(--color-accent)]"
                  : "border-[var(--border-dim)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5 text-[var(--color-accent)]" />
              Forecast
            </button>

            <button
              type="button"
              onClick={() => {
                setShowSnapPanel((v) => !v);
                setShowImportPanel(false);
                setShowAddCardForm(false);
                setShowGenerator(false);
              }}
              title="Snap a photo of handwritten notes, whiteboard, or labs into flashcards + summary"
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                showSnapPanel
                  ? "bg-[var(--color-accent-soft)] border-[var(--color-accent)]/40 text-[var(--color-accent)]"
                  : "border-[var(--border-dim)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
              }`}
            >
              <Camera className="w-3.5 h-3.5 text-[var(--color-accent)]" />
              Snap Photo
            </button>

            <button
              type="button"
              onClick={() => {
                setShowImportPanel((v) => !v);
                setShowSnapPanel(false);
                setShowAddCardForm(false);
                setShowGenerator(false);
              }}
              title="Import Anki (.tsv), CSV, or Quizlet text deck offline"
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                showImportPanel
                  ? "bg-[var(--color-accent-soft)] border-[var(--color-accent)]/40 text-[var(--color-accent)]"
                  : "border-[var(--border-dim)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
              }`}
            >
              <Upload className="w-3.5 h-3.5 text-[var(--color-accent)]" />
              Import TSV/CSV
            </button>

            <button
              onClick={() => {
                setShowAddCardForm((v) => !v);
                setShowGenerator(false);
                setShowSnapPanel(false);
                setShowImportPanel(false);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-[var(--color-accent)]" />
              Add Card Offline
            </button>

            <button
              onClick={() => {
                setShowGenerator((v) => !v);
                setShowAddCardForm(false);
                setShowSnapPanel(false);
                setShowImportPanel(false);
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--color-accent)] text-white text-sm font-medium hover:brightness-110 transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              New Deck (AI / Offline)
            </button>
          </div>
        </div>

        {/* Daily Recall Goal Progress Strip */}
        {(() => {
          const today = getLocalDateKey();
          const reviewedToday = dailyGoalState.dateKey === today ? dailyGoalState.count : 0;
          const pct = Math.min(100, Math.round((reviewedToday / dailyGoalState.goal) * 100));
          const goalReached = reviewedToday >= dailyGoalState.goal;

          const startOfToday = new Date();
          startOfToday.setHours(0, 0, 0, 0);
          const upcomingExam = exams
            .map((ex) => {
              const target = new Date(`${ex.date}T00:00:00`);
              const daysLeft = Math.ceil((target.getTime() - startOfToday.getTime()) / (1000 * 60 * 60 * 24));
              return { ...ex, daysLeft };
            })
            .filter((ex) => ex.daysLeft >= 0)
            .sort((a, b) => a.daysLeft - b.daysLeft)[0];

          const unresolvedWeakCount = weakSpots.filter((w) => !w.resolved).length;
          const horizonDays = upcomingExam ? Math.min(14, Math.max(1, upcomingExam.daysLeft)) : 7;
          const crunchBonus = upcomingExam && upcomingExam.daysLeft <= 7 ? 10 : 0;
          const recommendedGoal = Math.min(
            80,
            Math.max(15, Math.ceil((allDueItems.length + unresolvedWeakCount * 2) / horizonDays) + crunchBonus)
          );
          const showAdaptiveCue = Boolean(upcomingExam) || allDueItems.length > 0 || unresolvedWeakCount > 0;

          return (
            <section className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] px-5 py-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <Target className="w-4 h-4 text-[var(--color-accent)] shrink-0" />
                  <span className="font-display font-semibold text-[var(--text-primary)]">
                    Daily Recall Goal
                  </span>
                  <span aria-hidden="true" className="text-[var(--text-muted)]">·</span>
                  <span className="font-mono tabular-nums font-semibold text-[var(--color-accent)]">
                    {reviewedToday} / {dailyGoalState.goal}
                  </span>
                  <span className="text-[var(--text-muted)]">
                    cards today ({pct}%)
                  </span>
                  {goalReached && (
                    <>
                      <span aria-hidden="true" className="text-[var(--text-muted)]">·</span>
                      <span className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-300">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Goal Complete
                      </span>
                    </>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="text-[var(--text-muted)] mr-1">Target:</span>
                  {GOAL_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() =>
                        setDailyGoalState((prev) => ({
                          ...prev,
                          goal: preset,
                        }))
                      }
                      className={`px-2 py-1 rounded-lg border font-mono tabular-nums transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        dailyGoalState.goal === preset
                          ? "bg-[var(--color-accent)] border-[var(--color-accent)] text-white font-semibold"
                          : "border-[var(--border-dim)] bg-[var(--bg-canvas)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                  {!GOAL_PRESETS.includes(dailyGoalState.goal as 15 | 25 | 40 | 60) && (
                    <span className="px-2 py-1 rounded-lg border bg-[var(--color-accent)] border-[var(--color-accent)] text-white font-mono tabular-nums font-semibold whitespace-nowrap shrink-0">
                      {dailyGoalState.goal}
                    </span>
                  )}
                </div>
              </div>

              <div className="h-2 w-full rounded-full bg-[var(--bg-elevated)] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    goalReached ? "bg-emerald-500" : "bg-[var(--color-accent)]"
                  }`}
                  style={{ width: `${pct}%` }}
                />
              </div>

              {showAdaptiveCue && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-[11px] text-[var(--text-muted)]">
                  <span>
                    {upcomingExam ? (
                      <>
                        Adaptive pacing for{" "}
                        <strong className="text-[var(--text-primary)]">{upcomingExam.name}</strong>{" "}
                        (<span className="font-mono tabular-nums">{upcomingExam.daysLeft === 0 ? "today" : `${upcomingExam.daysLeft}d`}</span>):{" "}
                        <strong className="font-mono tabular-nums text-[var(--color-accent)]">{recommendedGoal} cards/day</strong>{" "}
                        ({allDueItems.length} due · {unresolvedWeakCount} weak spots)
                      </>
                    ) : (
                      <>
                        Recommended load:{" "}
                        <strong className="font-mono tabular-nums text-[var(--color-accent)]">{recommendedGoal} cards/day</strong>{" "}
                        ({allDueItems.length} due · {unresolvedWeakCount} active weak spots)
                      </>
                    )}
                  </span>
                  {dailyGoalState.goal !== recommendedGoal ? (
                    <button
                      type="button"
                      onClick={() =>
                        setDailyGoalState((prev) => ({
                          ...prev,
                          goal: recommendedGoal,
                        }))
                      }
                      className="px-2.5 py-1 rounded-lg border border-[var(--color-accent)]/40 bg-[var(--color-accent-soft)] text-[var(--color-accent)] font-semibold hover:brightness-95 transition cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Apply {recommendedGoal}/day
                    </button>
                  ) : (
                    <span className="font-semibold text-emerald-700 dark:text-emerald-300 whitespace-nowrap shrink-0">
                      Adaptive target active
                    </span>
                  )}
                </div>
              )}
            </section>
          );
        })()}

        {/* Collapsible 7-Day Review Forecast & Mastery Breakdown */}
        {showForecast && (
          <section className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-5 grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
            <div className="md:col-span-5 space-y-2.5">
              <div>
                <h2 className="font-display text-sm font-semibold text-[var(--text-primary)]">
                  {activeDeck ? activeDeck.title : "All Decks"} · Retention Mix
                </h2>
                <p className="text-xs text-[var(--text-muted)]">
                  <span className="font-mono tabular-nums font-medium text-[var(--text-primary)]">{forecastData.matureCount}</span> mature ·{" "}
                  <span className="font-mono tabular-nums font-medium text-[var(--text-primary)]">{forecastData.learningCount}</span> learning ·{" "}
                  <span className="font-mono tabular-nums font-medium text-[var(--text-primary)]">{forecastData.newCount}</span> new
                </p>
              </div>
              {forecastData.total > 0 && (
                <div className="h-2.5 w-full rounded-full bg-[var(--bg-elevated)] overflow-hidden flex">
                  <div
                    className="h-full bg-emerald-500 transition-all"
                    style={{ width: `${(forecastData.matureCount / forecastData.total) * 100}%` }}
                    title={`Mature: ${forecastData.matureCount}`}
                  />
                  <div
                    className="h-full bg-[var(--color-accent)] transition-all"
                    style={{ width: `${(forecastData.learningCount / forecastData.total) * 100}%` }}
                    title={`Learning: ${forecastData.learningCount}`}
                  />
                </div>
              )}
            </div>

            <div className="md:col-span-7">
              <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)] mb-2">
                <span className="font-semibold">7-Day Review Load Forecast</span>
                <span className="font-mono tabular-nums">{forecastData.total} total cards</span>
              </div>
              <div className="grid grid-cols-7 gap-2 items-end h-20 pt-2">
                {forecastData.dayBuckets.map((b) => {
                  const pct = b.count === 0 ? 8 : Math.max(18, Math.round((b.count / forecastData.maxBucket) * 100));
                  return (
                    <div key={b.label} className="flex flex-col items-center justify-end h-full gap-1">
                      <span className="text-[10px] font-mono tabular-nums text-[var(--text-muted)]">
                        {b.count}
                      </span>
                      <div
                        className={`w-full max-w-[32px] rounded-t-md transition-all ${
                          b.count > 0 ? "bg-[var(--color-accent)] opacity-85" : "bg-[var(--border-dim)]"
                        }`}
                        style={{ height: `${pct}%` }}
                      />
                      <span className="text-[10px] font-medium text-[var(--text-muted)]">
                        {b.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {/* Snap-to-Study Breakdown Card (shown after photo processing) */}
        {snapSummary && (
          <section className="rounded-2xl border border-[var(--color-accent)]/40 bg-[var(--bg-surface)] p-5 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
                  Snap-to-Study Summary: {snapSummary.title}
                </h2>
                <p className="text-xs text-[var(--color-accent)] font-medium">
                  Generated {snapSummary.cardCount} spaced-repetition cards from your photo
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSnapSummary(null)}
                className="p-1 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] cursor-pointer"
                aria-label="Dismiss summary"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] p-3.5 text-xs leading-relaxed whitespace-pre-wrap text-[var(--text-primary)] max-h-60 overflow-y-auto">
              {snapSummary.markdown}
            </div>
          </section>
        )}

        {/* Medlapril-style Photo Snap-to-Study Panel */}
        {showSnapPanel && (
          <form
            onSubmit={handleRunSnapToStudy}
            className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-5 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
                  Snap Handwritten Notes, Whiteboard, or Labs → Study Deck
                </h2>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  Upload any photo of lecture slides, whiteboard pathways, or handwritten pages to extract a crisp high-yield breakdown and SM-2 flashcards.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowSnapPanel(false)}
                className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
              <div className="md:col-span-5 space-y-2">
                <input
                  ref={snapFileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    handleSelectSnapImage(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
                <div
                  onClick={() => snapFileInputRef.current?.click()}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    handleSelectSnapImage(e.dataTransfer.files?.[0]);
                  }}
                  className="rounded-xl border-2 border-dashed border-[var(--border-bright)] bg-[var(--bg-canvas)] hover:border-[var(--color-accent)] p-4 text-center cursor-pointer transition-colors"
                >
                  {snapPreviewUrl ? (
                    <img
                      src={snapPreviewUrl}
                      alt="Snapped study note preview"
                      className="max-h-44 mx-auto rounded-lg object-contain"
                    />
                  ) : (
                    <div className="py-6 space-y-1.5">
                      <Camera className="w-6 h-6 mx-auto text-[var(--color-accent)]" />
                      <p className="text-xs font-medium text-[var(--text-primary)]">
                        Click or drop note photo here
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        Handwritten pages, slides, ECGs, lab slips (.jpg, .png, .webp)
                      </p>
                    </div>
                  )}
                </div>
              </div>

              <div className="md:col-span-7 space-y-3">
                <input
                  type="text"
                  value={snapTitle}
                  onChange={(e) => setSnapTitle(e.target.value)}
                  placeholder="Optional title (e.g., Ward Round AKI Notes)"
                  className="w-full rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--color-accent)]"
                />
                <textarea
                  rows={4}
                  value={snapNotesExtra}
                  onChange={(e) => setSnapNotesExtra(e.target.value)}
                  placeholder="Optional extra context or lecturer hint to prioritize..."
                  className="w-full rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] p-3 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--color-accent)]"
                />
                {snapError && (
                  <p className="text-xs text-rose-600 dark:text-rose-400">{snapError}</p>
                )}
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowSnapPanel(false)}
                    className="px-3.5 py-2 rounded-xl text-xs font-medium text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={snappingStudy || (!snapPreviewUrl && snapNotesExtra.trim().length < 15)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--color-accent)] text-white text-xs font-semibold hover:brightness-110 disabled:opacity-50 cursor-pointer"
                  >
                    {snappingStudy ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5" />
                    )}
                    {snappingStudy ? "Extracting Cards..." : "Snap → Summary & Cards"}
                  </button>
                </div>
              </div>
            </div>
          </form>
        )}

        {/* Offline Anki .TSV / .CSV / Quizlet Smart Deck Importer */}
        {showImportPanel && (
          <form
            onSubmit={handleCreateImportedDeck}
            className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-5 space-y-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
                  Import Anki (.tsv), CSV, or Quizlet Cards (100% Offline)
                </h2>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  Upload a tab-separated Anki export (<span className="font-mono">.tsv/.txt</span>), <span className="font-mono">.csv</span>, or paste <span className="font-mono">Front :: Back</span> lines directly.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  ref={importFileRef}
                  type="file"
                  accept=".tsv,.csv,.txt,text/tab-separated-values,text/csv,text/plain"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const text = await file.text();
                    setImportRawText(text);
                    if (!importDeckTitle.trim()) {
                      setImportDeckTitle(file.name.replace(/\.[^/.]+$/, ""));
                    }
                    e.target.value = "";
                  }}
                />
                <button
                  type="button"
                  onClick={() => importFileRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] hover:border-[var(--color-accent)] text-xs font-medium cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                  Choose .tsv / .csv File
                </button>
                <button
                  type="button"
                  onClick={() => setShowImportPanel(false)}
                  className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <input
              type="text"
              value={importDeckTitle}
              onChange={(e) => setImportDeckTitle(e.target.value)}
              placeholder="Deck Title (e.g., Pharmacology Anki Deck)"
              className="w-full rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--color-accent)]"
            />

            <textarea
              rows={5}
              value={importRawText}
              onChange={(e) => setImportRawText(e.target.value)}
              placeholder={`Paste cards (one per line):\nFirst-line sepsis antibiotic in SA STG?\tCeftriaxone 1-2g IV\tCheck renal function\tMicrobiology\nTriad of cardiac tamponade :: Hypotension, JVD, muffled heart sounds`}
              className="w-full rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] p-3 text-xs font-mono text-[var(--text-primary)] focus:outline-none focus:border-[var(--color-accent)]"
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-[var(--text-muted)] tabular-nums">
                Detected{" "}
                <strong className="font-mono text-[var(--color-accent)]">
                  {parsedImportCards.length}
                </strong>{" "}
                valid flashcard{parsedImportCards.length === 1 ? "" : "s"} ready to import
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowImportPanel(false)}
                  className="px-3.5 py-2 rounded-xl text-xs font-medium text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={parsedImportCards.length === 0}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--color-accent)] text-white text-xs font-semibold hover:brightness-110 disabled:opacity-45 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  Import {parsedImportCards.length} Cards
                </button>
              </div>
            </div>
          </form>
        )}

        {/* Manual Offline Single Card Authoring */}
        {showAddCardForm && (
          <form
            onSubmit={handleCreateManualCard}
            className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-5 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
                  Add Flashcard Offline {activeDeck ? `to "${activeDeck.title}"` : ""}
                </h2>
                <p className="text-xs text-[var(--text-muted)]">
                  Saved locally immediately — works with zero signal and syncs when online.
                </p>
              </div>
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                <WifiOff className="w-3.5 h-3.5" /> 100% Offline
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                  Front / Prompt
                </label>
                <textarea
                  rows={3}
                  required
                  value={newCardFront}
                  onChange={(e) => setNewCardFront(e.target.value)}
                  placeholder="e.g., First-line medication for acute eclampsia seizure termination?"
                  className="w-full rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] p-3 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--color-accent)]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                  Back / Answer
                </label>
                <textarea
                  rows={3}
                  required
                  value={newCardBack}
                  onChange={(e) => setNewCardBack(e.target.value)}
                  placeholder="e.g., Magnesium sulfate 4 g IV loading dose over 5–10 min, then 1 g/hr maintenance."
                  className="w-full rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] p-3 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--color-accent)]"
                />
              </div>
            </div>

            <input
              type="text"
              value={newCardPearl}
              onChange={(e) => setNewCardPearl(e.target.value)}
              placeholder="Optional Board / Ward Pearl (e.g., Antidote for Mg toxicity is Calcium gluconate 10%)"
              className="w-full rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--color-accent)]"
            />

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddCardForm(false)}
                className="px-3.5 py-2 rounded-xl text-xs font-medium text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--color-accent)] text-white text-xs font-semibold hover:brightness-110 cursor-pointer"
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
            className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-5 space-y-4"
          >
            <div>
              <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
                Create High-Yield Recall Cards (AI or Offline Parser)
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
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
              className="w-full rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--color-accent)]"
            />

            <textarea
              rows={4}
              required
              value={topicInput}
              onChange={(e) => setTopicInput(e.target.value)}
              placeholder="Paste notes (e.g. 'Erb-Duchenne palsy :: C5-C6 upper trunk injury, waiter tip posture') or enter any clinical topic..."
              className="w-full rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] p-3 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--color-accent)]"
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
                <span>Card count:</span>
                <select
                  value={cardCount}
                  onChange={(e) => setCardCount(Number(e.target.value))}
                  className="px-2.5 py-1.5 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-[var(--text-primary)] font-mono tabular-nums"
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
                  className="px-3.5 py-2 rounded-xl text-xs font-medium text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!topicInput.trim()}
                  onClick={handleBuildOfflineDeck}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[var(--color-accent)] text-[var(--color-accent)] text-xs font-semibold hover:bg-[var(--color-accent-soft)] disabled:opacity-50 cursor-pointer"
                >
                  <WifiOff className="w-3.5 h-3.5" />
                  Build Offline Now
                </button>
                <button
                  type="submit"
                  disabled={generating || !topicInput.trim()}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--color-accent)] text-white text-xs font-medium disabled:opacity-60 hover:brightness-110 cursor-pointer"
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
              <p className="text-xs text-rose-600 dark:text-rose-400">{genError}</p>
            )}
          </form>
        )}

        {/* Adaptive Weak-Spot Radar */}
        {activeWeakSpots.length > 0 && (
          <section className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[var(--border-dim)]">
              <div>
                <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
                  Adaptive Weak-Spot Radar
                </h2>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  Automatically logged from missed quizzes, flashcards, and MedArcade—injected into your AI tutor context until mastered.
                </p>
              </div>
              <button
                type="button"
                onClick={handleBuildWeakSpotDeck}
                disabled={generating}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--color-accent)] text-white text-xs font-medium hover:brightness-110 disabled:opacity-60 transition-all whitespace-nowrap shrink-0 cursor-pointer"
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
              <p className="text-xs text-rose-600 dark:text-rose-400">{genError}</p>
            )}

            <div className="divide-y divide-[var(--border-dim)]">
              {activeWeakSpots.slice(0, 5).map((spot) => (
                <div
                  key={spot.id}
                  className="py-2.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-semibold text-[var(--text-primary)]">
                        {spot.topic}
                      </span>
                      <span aria-hidden="true" className="text-[var(--text-muted)]">·</span>
                      <span className="font-mono tabular-nums text-amber-700 dark:text-amber-300">
                        {spot.missCount}x missed
                      </span>
                      <span aria-hidden="true" className="text-[var(--text-muted)]">·</span>
                      <span className="text-[var(--text-muted)] capitalize">
                        {spot.source}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--text-muted)] truncate mt-0.5">
                      {spot.detail}
                    </p>
                  </div>
                  {onResolveWeakSpot && (
                    <button
                      type="button"
                      onClick={() => onResolveWeakSpot(spot.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--border-dim)] text-xs font-medium text-[var(--text-muted)] hover:border-emerald-500 hover:text-emerald-700 dark:hover:text-emerald-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
            <h2 className="font-display text-sm font-semibold text-[var(--text-muted)]">
              Your Decks
            </h2>

            {/* Smart Combined Weak-Spots / Due Queue */}
            <button
              onClick={() => handleSelectDeck("__all_due__")}
              className={`w-full text-left p-4 rounded-2xl border transition-colors flex items-center justify-between gap-3 cursor-pointer ${
                isCombinedDueMode
                  ? "bg-[var(--color-accent-soft)] border-[var(--color-accent)]"
                  : "bg-[var(--bg-surface)] border-[var(--border-dim)] hover:border-[var(--color-accent)]/50"
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Flame className="w-4 h-4 text-amber-500 shrink-0" />
                <div className="min-w-0">
                  <p className="font-display text-sm font-semibold text-[var(--text-primary)] truncate">
                    Today&apos;s Weak Spots &amp; Due
                  </p>
                  <p className="text-xs text-[var(--text-muted)]">
                    Combined across all decks
                  </p>
                </div>
              </div>
              <span className="font-mono text-xs font-bold text-[var(--color-accent)]">
                {allDueItems.length}
              </span>
            </button>

            {decks.length === 0 ? (
              <div className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-6 text-center text-sm text-[var(--text-muted)]">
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
                          ? "bg-[var(--color-accent-soft)] border-[var(--color-accent)]"
                          : "bg-[var(--bg-surface)] border-[var(--border-dim)] hover:bg-[var(--bg-elevated)]"
                      }`}
                    >
                      <div className="min-w-0 space-y-1">
                        <p className="font-display text-sm font-semibold text-[var(--text-primary)] truncate">
                          {deck.title}
                        </p>
                        <p className="text-xs text-[var(--text-muted)]">
                          {deck.specialty} ·{" "}
                          <span className="font-mono tabular-nums">
                            {deck.cards.length}
                          </span>{" "}
                          cards ·{" "}
                          <span className="font-mono tabular-nums text-[var(--color-accent)] font-medium">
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
                        className="p-1 rounded text-[var(--text-muted)] hover:text-rose-600 dark:hover:text-rose-400 shrink-0 cursor-pointer"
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
            {gentleSprint && sessionReviewed > 0 && sessionReviewed % 10 === 0 && !revealed && (
              <div className="rounded-2xl border border-[var(--color-accent)]/35 bg-[var(--color-accent-soft)] px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-medium text-[var(--text-primary)]">
                  Nice work — {sessionReviewed} cards reviewed in this gentle sprint! Feel free to pause or keep going.
                </span>
                <button
                  type="button"
                  onClick={() => setGentleSprint(false)}
                  className="font-semibold text-[var(--color-accent)] hover:underline cursor-pointer"
                >
                  Show full queue
                </button>
              </div>
            )}
            {offlineQuiz && offlineQuiz.questions.length > 0 ? (
              (() => {
                const q = offlineQuiz.questions[offlineQuizIdx] || offlineQuiz.questions[0];
                const picked = offlineQuizAnswers[q.id];
                const answered = picked !== undefined;
                const earned = offlineQuiz.questions.filter(
                  (item) => offlineQuizAnswers[item.id] === item.correctIndex
                ).length;
                return (
                  <div className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-6 sm:p-8 space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--border-dim)]">
                      <div>
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                          <WifiOff className="w-3.5 h-3.5" /> Offline Deck Quiz · {earned}/{offlineQuiz.questions.length} correct
                        </span>
                        <h3 className="font-display text-base font-semibold text-[var(--text-primary)]">
                          {offlineQuiz.title}
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => setOfflineQuiz(null)}
                        className="px-3 py-1.5 rounded-xl border border-[var(--border-dim)] text-xs font-medium text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        Back to Flashcards
                      </button>
                    </div>

                    <div className="text-xs font-mono tabular-nums text-[var(--text-muted)]">
                      Question {offlineQuizIdx + 1} of {offlineQuiz.questions.length} · {q.topicTag}
                    </div>

                    <p className="font-display text-base sm:text-lg font-medium text-[var(--text-primary)] leading-relaxed">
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
                            className={`w-full text-left px-4 py-3 rounded-xl border text-xs sm:text-sm transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                              answered
                                ? isRight
                                  ? "bg-emerald-50 dark:bg-emerald-950/35 border-emerald-500 text-emerald-900 dark:text-emerald-200 font-medium"
                                  : isPicked
                                  ? "bg-rose-50 dark:bg-rose-950/35 border-rose-500 text-rose-900 dark:text-rose-200"
                                  : "border-[var(--border-dim)] opacity-60"
                                : "bg-[var(--bg-canvas)] border-[var(--border-dim)] hover:border-[var(--color-accent)]"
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
                      <div className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] p-4 text-xs space-y-1">
                        <div className="font-semibold text-[var(--color-accent)]">
                          Offline Recall Answer
                        </div>
                        <p className="text-[var(--text-primary)] leading-relaxed">{q.explanation}</p>
                      </div>
                    )}

                    <div className="flex items-center justify-between pt-2 border-t border-[var(--border-dim)]">
                      <button
                        type="button"
                        disabled={offlineQuizIdx === 0}
                        onClick={() => setOfflineQuizIdx((i) => Math.max(0, i - 1))}
                        className="px-3 py-1.5 rounded-xl border border-[var(--border-dim)] text-xs font-medium disabled:opacity-40 cursor-pointer"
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
                        className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-[var(--color-accent)] text-white text-xs font-semibold hover:brightness-110 cursor-pointer"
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
              <div className="rounded-2xl border border-[var(--border-bright)] bg-[var(--bg-surface)] p-6 sm:p-8 space-y-6">
                {/* Session Progress Bar */}
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                    <span className="font-medium text-[var(--text-primary)]">
                      {currentItem.deckTitle} · Card{" "}
                      <span className="font-mono tabular-nums text-[var(--color-accent)] font-semibold">
                        {(currentIndex % activeItems.length) + 1} / {activeItems.length}
                      </span>
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleStartOfflineDeckQuiz}
                        title="Generate an instant 4-option multiple choice quiz from this deck offline"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[11px] font-medium text-[var(--color-accent)] hover:border-[var(--color-accent)] cursor-pointer whitespace-nowrap"
                      >
                        <HelpCircle className="w-3 h-3" />
                        Quiz Deck
                      </button>
                      <button
                        type="button"
                        onClick={handleExportAnkiTsv}
                        title="Export this deck as tab-separated flashcards (.tsv)"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[11px] font-medium text-[var(--text-primary)] hover:border-[var(--color-accent)] cursor-pointer whitespace-nowrap"
                      >
                        <Download className="w-3 h-3 text-[var(--color-accent)]" />
                        Export .tsv
                      </button>
                      {onUpdateCard && (
                        <button
                          type="button"
                          onClick={() => {
                            if (editingCardId === currentItem.card.id) {
                              setEditingCardId(null);
                            } else {
                              setConfirmDeleteCardId(null);
                              setEditingCardId(currentItem.card.id);
                              setEditFront(currentItem.card.front);
                              setEditBack(currentItem.card.back);
                              setEditPearl(currentItem.card.clinicalPearl || "");
                              setEditTag(currentItem.card.highYieldTag || "");
                            }
                          }}
                          title="Edit this flashcard"
                          className="p-1.5 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--color-accent)] cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" />
                        </button>
                      )}
                      {onDeleteCard && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCardId(null);
                            setConfirmDeleteCardId((prev) =>
                              prev === currentItem.card.id ? null : currentItem.card.id
                            );
                          }}
                          title="Delete this flashcard"
                          className="p-1.5 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                      <span>
                        {currentItem.card.highYieldTag} · Interval{" "}
                        <span className="font-mono tabular-nums">
                          {currentItem.card.intervalDays}d
                        </span>
                      </span>
                    </div>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-[var(--bg-elevated)] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[var(--color-accent)] transition-all duration-300"
                      style={{
                        width: `${Math.round((((currentIndex % activeItems.length) + 1) / activeItems.length) * 100)}%`,
                      }}
                    />
                  </div>
                </div>

                {confirmDeleteCardId === currentItem.card.id && onDeleteCard && (
                  <div className="p-3 rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50/70 dark:bg-rose-950/30 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-rose-700 dark:text-rose-300">
                      Delete this card from &ldquo;{currentItem.deckTitle}&rdquo;?
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteCardId(null)}
                        className="px-2.5 py-1 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-surface)] text-[11px] font-medium cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteCard(currentItem.deckId, currentItem.card.id);
                          setConfirmDeleteCardId(null);
                          setRevealed(false);
                          setRecallToast("Card deleted from deck");
                          window.setTimeout(() => setRecallToast(null), 2600);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-semibold hover:bg-rose-700 cursor-pointer"
                      >
                        Delete Card
                      </button>
                    </div>
                  </div>
                )}

                {editingCardId === currentItem.card.id && onUpdateCard ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!editFront.trim() || !editBack.trim()) return;
                      onUpdateCard(currentItem.deckId, {
                        ...currentItem.card,
                        front: editFront.trim(),
                        back: editBack.trim(),
                        clinicalPearl: editPearl.trim(),
                        highYieldTag: editTag.trim() || currentItem.card.highYieldTag,
                      });
                      setEditingCardId(null);
                      setRecallToast("Flashcard updated");
                      window.setTimeout(() => setRecallToast(null), 2600);
                    }}
                    className="space-y-3 rounded-2xl border border-[var(--color-accent)]/35 bg-[var(--bg-elevated)] p-4 text-xs"
                  >
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-semibold text-[var(--text-muted)] mb-1">
                          Front / Question
                        </label>
                        <textarea
                          rows={3}
                          required
                          value={editFront}
                          onChange={(e) => setEditFront(e.target.value)}
                          className="w-full p-2.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-[var(--text-muted)] mb-1">
                          Back / Answer
                        </label>
                        <textarea
                          rows={3}
                          required
                          value={editBack}
                          onChange={(e) => setEditBack(e.target.value)}
                          className="w-full p-2.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      <div className="md:col-span-2">
                        <label className="block font-semibold text-[var(--text-muted)] mb-1">
                          Clinical Pearl
                        </label>
                        <input
                          type="text"
                          value={editPearl}
                          onChange={(e) => setEditPearl(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-[var(--text-muted)] mb-1">
                          High-Yield Tag
                        </label>
                        <input
                          type="text"
                          value={editTag}
                          onChange={(e) => setEditTag(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                        />
                      </div>
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingCardId(null)}
                        className="px-3 py-1.5 rounded-xl border border-[var(--border-dim)] font-medium cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="px-3.5 py-1.5 rounded-xl bg-[var(--color-accent)] text-white font-semibold hover:brightness-110 cursor-pointer"
                      >
                        Save Card
                      </button>
                    </div>
                  </form>
                ) : (
                  /* Front Prompt (or Reversed Back Prompt + Image Occlusion Diagram) */
                  <div className="min-h-[120px] flex flex-col justify-center gap-3 py-2">
                    {reverseMode && (
                      <span className="text-[11px] font-semibold text-[var(--color-accent)]">
                        Reverse Prompt · Name the Target Concept / Condition
                      </span>
                    )}
                    <p className="font-display text-lg sm:text-xl font-medium text-[var(--text-primary)] leading-relaxed whitespace-pre-line">
                      {reverseMode ? currentItem.card.back : currentItem.card.front}
                    </p>
                    {currentItem.card.occlusionImageDataUrl && (
                      <div className="relative inline-block max-w-full mx-auto rounded-xl overflow-hidden border border-[var(--border-dim)] bg-white shadow-sm">
                        <img
                          src={currentItem.card.occlusionImageDataUrl}
                          alt={currentItem.card.front}
                          className="block max-h-[420px] w-auto object-contain select-none"
                        />
                        {(currentItem.card.occlusionRects || []).map((rect, rIdx) => {
                          const isTarget = rect.id === currentItem.card.occlusionTargetId;
                          const stripRevealed = isTarget
                            ? revealed
                            : Boolean(peekedOcclusionIds[rect.id]);
                          return (
                            <button
                              key={rect.id}
                              type="button"
                              onClick={() => {
                                if (isTarget) {
                                  setRevealed(true);
                                } else {
                                  setPeekedOcclusionIds((prev) => ({
                                    ...prev,
                                    [rect.id]: !prev[rect.id],
                                  }));
                                }
                              }}
                              style={{
                                left: `${rect.x * 100}%`,
                                top: `${rect.y * 100}%`,
                                width: `${rect.w * 100}%`,
                                height: `${rect.h * 100}%`,
                              }}
                              title={
                                isTarget
                                  ? revealed
                                    ? "Target revealed"
                                    : "Tap to reveal answer"
                                  : stripRevealed
                                  ? "Tap to re-hide"
                                  : "Tap to peek surrounding label"
                              }
                              className={`absolute rounded-md transition-all cursor-pointer flex items-center justify-center ${
                                stripRevealed
                                  ? isTarget
                                    ? "bg-emerald-500/15 border-2 border-emerald-500 shadow-[0_0_0_2px_rgba(16,185,129,0.2)]"
                                    : "bg-teal-500/10 border border-dashed border-teal-500/70"
                                  : isTarget
                                  ? "bg-rose-500 border-2 border-rose-700 text-white shadow-md animate-pulse"
                                  : "bg-amber-400 dark:bg-amber-500 border border-amber-700/80 text-amber-950"
                              }`}
                            >
                              {!stripRevealed && (
                                <span className="text-[10px] font-mono font-bold px-1 truncate">
                                  {isTarget ? "?" : `#${rIdx + 1}`}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* Reveal / Answer Stage */}
                {!revealed ? (
                  <div className="pt-4 border-t border-[var(--border-dim)] flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <button
                        onClick={() => setRevealed(true)}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--color-accent)] text-white text-sm font-medium hover:brightness-110 transition-all cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <Eye className="w-4 h-4" />
                        Reveal Answer
                        <kbd className="hidden sm:inline-block ml-1 px-1.5 py-0.5 rounded bg-white/20 text-[10px] font-mono">
                          Space
                        </kbd>
                      </button>
                      <span className="hidden md:inline text-[11px] text-[var(--text-muted)]">
                        Press <kbd className="font-mono">Space</kbd> to flip · <kbd className="font-mono">S</kbd> skip
                      </span>
                    </div>

                    <button
                      onClick={() => {
                        setRevealed(false);
                        setCurrentIndex((i) => (i + 1) % activeItems.length);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      Skip
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <div className="space-y-5 pt-5 border-t border-[var(--border-dim)] animate-in fade-in duration-200">
                    <div className="space-y-2">
                      <p className="text-xs font-semibold text-[var(--color-accent)]">
                        {reverseMode ? "Target Prompt / Concept" : "High-Yield Answer"}
                      </p>
                      <p className="text-[15px] text-[var(--text-primary)] leading-relaxed whitespace-pre-line">
                        {reverseMode ? currentItem.card.front : currentItem.card.back}
                      </p>
                    </div>

                    {currentItem.card.clinicalPearl && (
                      <div className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] p-4 space-y-1">
                        <p className="text-xs font-semibold text-[var(--color-accent)]">
                          Board Pearl
                        </p>
                        <p className="text-sm text-[var(--text-primary)] leading-relaxed">
                          {currentItem.card.clinicalPearl}
                        </p>
                      </div>
                    )}

                    {/* Confidence Rating Controls */}
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs text-[var(--text-muted)]">
                          Rate recall (<kbd className="font-mono">1</kbd>–<kbd className="font-mono">4</kbd>) to schedule next review:
                        </span>
                        <button
                          onClick={() =>
                            onAskTutorAboutCard(
                              currentItem.card,
                              currentItem.deckTitle
                            )
                          }
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--color-accent)] hover:underline cursor-pointer"
                        >
                          <MessageSquarePlus className="w-3.5 h-3.5" />
                          Discuss with Tutor (D)
                        </button>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        <button
                          onClick={() => handleRate("again")}
                          className="py-2.5 px-3 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] hover:border-rose-400 text-xs font-medium text-rose-700 dark:text-rose-300 transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5"
                        >
                          <kbd className="hidden sm:inline-block px-1 py-0.2 rounded bg-black/5 dark:bg-white/10 text-[10px] font-mono">1</kbd>
                          Again · 1d
                        </button>
                        <button
                          onClick={() => handleRate("hard")}
                          className="py-2.5 px-3 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] hover:border-amber-400 text-xs font-medium text-amber-700 dark:text-amber-300 transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5"
                        >
                          <kbd className="hidden sm:inline-block px-1 py-0.2 rounded bg-black/5 dark:bg-white/10 text-[10px] font-mono">2</kbd>
                          Hard ·{" "}
                          {Math.max(
                            1,
                            Math.round(currentItem.card.intervalDays * 1.2)
                          )}
                          d
                        </button>
                        <button
                          onClick={() => handleRate("good")}
                          className="py-2.5 px-3 rounded-xl border border-[var(--color-accent)]/40 bg-[var(--color-accent-soft)] hover:border-[var(--color-accent)] text-xs font-semibold text-[var(--color-accent)] transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <kbd className="hidden sm:inline-block px-1 py-0.2 rounded bg-black/5 dark:bg-white/10 text-[10px] font-mono">3</kbd>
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
                          className="py-2.5 px-3 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] hover:border-emerald-500 text-xs font-medium text-emerald-700 dark:text-emerald-300 transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5"
                        >
                          <kbd className="hidden sm:inline-block px-1 py-0.2 rounded bg-black/5 dark:bg-white/10 text-[10px] font-mono">4</kbd>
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
              <div className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-8 sm:p-12 text-center space-y-4">
                <div className="w-12 h-12 mx-auto rounded-2xl bg-[var(--color-accent-soft)] border border-[var(--color-accent)]/25 text-[var(--color-accent)] flex items-center justify-center">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <div className="space-y-1.5 max-w-md mx-auto">
                  <p className="font-display text-lg font-semibold text-[var(--text-primary)]">
                    {studyFilter === "cram"
                      ? "No hard or unreviewed cards left to cram"
                      : studyFilter === "due" || isCombinedDueMode
                      ? "All caught up on due cards right now"
                      : "Select or generate a deck to start reviewing"}
                  </p>
                  <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                    {sessionReviewed > 0
                      ? `You've reviewed ${sessionReviewed} ${sessionReviewed === 1 ? "card" : "cards"} this session. Take a calm sip of water or test yourself with a quick offline drill.`
                      : "Spaced repetition keeps your ward memory fresh without cramming."}
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  {(studyFilter !== "all" || isCombinedDueMode) && decks.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setStudyFilter("all");
                        if (isCombinedDueMode && decks[0]) setSelectedDeckId(decks[0].id);
                      }}
                      className="px-4 py-2 rounded-xl bg-[var(--color-accent)] text-white text-xs font-semibold hover:brightness-110 cursor-pointer"
                    >
                      Review All Cards
                    </button>
                  )}
                  {activeDeck && activeDeck.cards.length >= 2 && (
                    <button
                      type="button"
                      onClick={handleStartOfflineDeckQuiz}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--color-accent)] cursor-pointer"
                    >
                      <HelpCircle className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                      Quiz Deck Offline
                    </button>
                  )}
                  {onAddCardToDeck && activeDeck && (
                    <button
                      type="button"
                      onClick={() => setShowAddCardForm(true)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add Card
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
