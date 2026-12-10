import React, { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  BookmarkPlus,
  BookOpen,
  CheckCircle2,
  Download,
  Eye,
  FileText,
  Headphones,
  HelpCircle,
  History,
  Layers,
  Loader2,
  Pause,
  Play,
  Sparkles,
  Square,
  Trash2,
  Zap,
} from "lucide-react";
import type {
  AskLaterItem,
  ExamTrack,
  SavedQuiz,
  SmartStudySet,
  TurboStudyPack,
  UserProfile,
} from "../types";
import { FileDropzone } from "./FileDropzone";
import { extractAnyFile } from "../utils/fileVault";

interface TurboPackTabProps {
  profile: UserProfile;
  track: ExamTrack;
  packs: TurboStudyPack[];
  onSavePack: (pack: TurboStudyPack) => void;
  onDeletePack: (id: string) => void;
  onSaveQuizToLab: (quiz: SavedQuiz) => void;
  onSaveCardsToRecall?: (
    deckTitle: string,
    specialty: string,
    cards: Array<{ front: string; back: string; clinicalPearl: string; highYieldTag: string }>
  ) => void;
  onStartSmartStudyFromSet: (setItem: SmartStudySet) => void;
  onQueueAskLater?: (item: Omit<AskLaterItem, "id" | "queuedAt" | "status">) => void;
}

const TURBO_STARTERS = [
  "Diabetic Ketoacidosis (DKA) Acute Protocol",
  "Heart Failure HFrEF vs HFpEF Management",
  "Community-Acquired Pneumonia & CURB-65",
  "Acute Kidney Injury (Pre-renal vs ATN)",
];

export const TurboPackTab: React.FC<TurboPackTabProps> = ({
  profile,
  track,
  packs,
  onSavePack,
  onDeletePack,
  onSaveQuizToLab,
  onSaveCardsToRecall,
  onStartSmartStudyFromSet,
  onQueueAskLater,
}) => {
  const [topic, setTopic] = useState("");
  const [notes, setNotes] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [activePackId, setActivePackId] = useState<string | null>(() => packs[0]?.id ?? null);
  const [revealedCloze, setRevealedCloze] = useState<Record<string, boolean>>({});
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});

  // Podcast audio playback
  const [isPlayingPodcast, setIsPlayingPodcast] = useState(false);
  const [activeTurnIdx, setActiveTurnIdx] = useState<number | null>(null);
  const [speechRate, setSpeechRate] = useState<1 | 1.25 | 1.5>(1);
  const cancelAudioRef = useRef(false);

  const activePack = packs.find((p) => p.id === activePackId) || packs[0] || null;

  useEffect(() => {
    if (!activePackId && packs.length > 0) {
      setActivePackId(packs[0].id);
    }
  }, [packs, activePackId]);

  useEffect(() => {
    return () => {
      cancelAudioRef.current = true;
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const stopPodcast = () => {
    cancelAudioRef.current = true;
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setIsPlayingPodcast(false);
    setActiveTurnIdx(null);
  };

  const playPodcast = () => {
    if (!activePack || activePack.podcastScript.length === 0) return;
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setError("Audio playback is not supported in this browser.");
      return;
    }

    stopPodcast();
    cancelAudioRef.current = false;
    setIsPlayingPodcast(true);

    const turns = activePack.podcastScript;
    const speakTurn = (idx: number) => {
      if (cancelAudioRef.current || idx >= turns.length) {
        setIsPlayingPodcast(false);
        setActiveTurnIdx(null);
        return;
      }
      setActiveTurnIdx(idx);
      const utter = new SpeechSynthesisUtterance(`${turns[idx].speaker} says: ${turns[idx].line}`);
      utter.rate = speechRate;
      utter.pitch = turns[idx].speaker.toLowerCase().includes("sam") ? 0.96 : 1.06;
      utter.onend = () => {
        if (!cancelAudioRef.current) speakTurn(idx + 1);
      };
      utter.onerror = () => {
        setIsPlayingPodcast(false);
        setActiveTurnIdx(null);
      };
      window.speechSynthesis.speak(utter);
    };

    speakTurn(0);
  };

  const handleGenerate = async () => {
    if (!topic.trim() && !notes.trim()) return;
    setIsGenerating(true);
    setError(null);
    setNotice(null);

    if (!navigator.onLine && onQueueAskLater) {
      onQueueAskLater({
        type: "turbo_pack",
        payload: { topic: topic.trim(), notes: notes.trim(), track, profile },
      });
      setIsGenerating(false);
      setError("You are offline. This Turbo Pack was queued in Ask-Later and will build automatically once reconnected.");
      return;
    }

    try {
      const resp = await fetch("/api/ai/turbo-pack", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic: topic.trim(), notes: notes.trim(), track, profile }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || "Failed to build Turbo Study Pack.");

      const now = Date.now();
      const pack: TurboStudyPack = {
        id: `turbo-${now}`,
        title: data.title || topic.trim() || "Turbo Study Pack",
        topic: data.topic || topic.trim() || "Clinical Medicine",
        track,
        createdAt: now,
        executiveSummary: data.executiveSummary || "",
        cheatSheet: Array.isArray(data.cheatSheet) ? data.cheatSheet : [],
        clozeCards: (Array.isArray(data.clozeCards) ? data.clozeCards : []).map((c: any, idx: number) => ({
          id: `tc-${now}-${idx}`,
          promptWithBlank: c.promptWithBlank || "",
          answer: c.answer || "",
          hint: c.hint || "",
          clinicalPearl: c.clinicalPearl || "",
        })),
        questions: (Array.isArray(data.questions) ? data.questions : []).map((q: any, idx: number) => ({
          ...q,
          id: `tq-${now}-${idx}`,
        })),
        flashcards: Array.isArray(data.flashcards) ? data.flashcards : [],
        podcastScript: Array.isArray(data.podcastScript) ? data.podcastScript : [],
      };
      onSavePack(pack);
      setActivePackId(pack.id);
      setRevealedCloze({});
      setQuizAnswers({});
      setNotice("Turbo Study Pack built and saved for offline use across synced devices.");
    } catch (err: any) {
      setError(err.message || "Turbo Pack generation failed.");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleLaunchSmartStudy = (pack: TurboStudyPack) => {
    const now = Date.now();
    const smartSet: SmartStudySet = {
      id: `smart-from-${pack.id}`,
      title: `${pack.title} · Memorize Loop`,
      topic: pack.topic,
      track: pack.track,
      createdAt: now,
      items: pack.clozeCards.map((c, idx) => ({
        id: `ss-${now}-${idx}`,
        promptWithBlank: c.promptWithBlank,
        answer: c.answer,
        distractors: pack.clozeCards
          .filter((_, j) => j !== idx)
          .slice(0, 3)
          .map((other) => other.answer),
        hint: c.hint,
        explanation: c.clinicalPearl,
        topicTag: pack.topic,
      })),
    };
    onStartSmartStudyFromSet(smartSet);
  };

  const handlePushQuiz = (pack: TurboStudyPack) => {
    if (pack.questions.length === 0) return;
    onSaveQuizToLab({
      id: `quiz-from-${pack.id}`,
      title: `${pack.title} · Turbo Quiz`,
      topic: pack.topic,
      difficulty: "exam_crunch",
      track: pack.track,
      createdAt: Date.now(),
      questions: pack.questions,
    });
    setNotice(`Added ${pack.questions.length} SBAs to Quiz Lab.`);
  };

  const handlePushFlashcards = (pack: TurboStudyPack) => {
    if (!onSaveCardsToRecall || pack.flashcards.length === 0) return;
    onSaveCardsToRecall(`${pack.title} · Turbo Deck`, pack.topic, pack.flashcards);
    setNotice(`Saved ${pack.flashcards.length} flashcards to Active Recall.`);
  };

  const handleExportPackMarkdown = (pack: TurboStudyPack) => {
    const lines: string[] = [
      `# ${pack.title}`,
      `Topic: ${pack.topic} · Created: ${new Date(pack.createdAt).toLocaleDateString()}`,
      "",
      "## Executive Summary",
      pack.executiveSummary,
      "",
    ];
    if (pack.cheatSheet.length > 0) {
      lines.push("## High-Yield Cheat Sheet");
      pack.cheatSheet.forEach((sec) => {
        lines.push(`### ${sec.heading}`);
        sec.bullets.forEach((b) => lines.push(`- ${b}`));
        if (sec.keyNumbers.length > 0) {
          lines.push(`- **Key Cutoffs:** ${sec.keyNumbers.join(" · ")}`);
        }
        lines.push("");
      });
    }
    if (pack.clozeCards.length > 0) {
      lines.push("## Cloze Recall Prompts");
      pack.clozeCards.forEach((c, idx) => {
        lines.push(`${idx + 1}. ${c.promptWithBlank} → **${c.answer}**`);
        if (c.clinicalPearl) lines.push(`   - Pearl: ${c.clinicalPearl}`);
      });
      lines.push("");
    }
    if (pack.questions.length > 0) {
      lines.push("## Quick SBA Check");
      pack.questions.forEach((q, idx) => {
        lines.push(`### Q${idx + 1}. ${q.stem}`);
        q.options.forEach((o, oi) => lines.push(`- ${String.fromCharCode(65 + oi)}. ${o}`));
        lines.push(`- **Answer:** ${String.fromCharCode(65 + q.correctIndex)}. ${q.options[q.correctIndex] || ""}`);
        if (q.explanation) lines.push(`- **Explanation:** ${q.explanation}`);
        lines.push("");
      });
    }
    const blob = new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${pack.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40) || "turbo-pack"}.md`;
    a.click();
    URL.revokeObjectURL(url);
    setNotice("Downloaded Turbo Study Pack as Markdown (.md).");
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Generator Card */}
      <div className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-5 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[var(--border-dim)] pb-3">
          <div className="flex items-center gap-2">
            <Zap className="w-4 h-4 text-[var(--color-accent)]" />
            <h2 className="text-sm font-bold">One-Click Turbo Study Pack (Notes to Everything)</h2>
          </div>
          <span className="text-xs text-[var(--text-muted)]">
            Cheat Sheet · Cloze Blanks · SBA Quiz · Flashcards · Audio Podcast
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {TURBO_STARTERS.map((starter) => (
            <button
              key={starter}
              type="button"
              onClick={() => setTopic(starter)}
              className="px-2.5 py-1 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-elevated)] hover:border-[var(--color-accent)] text-[11px] font-medium text-[var(--text-primary)] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              {starter}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold mb-1 text-[var(--text-muted)]">
                Lecture Title or High-Yield Topic
              </label>
              <input
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="e.g. Thyroid Storm & Myxedema Coma, Pre-eclampsia..."
                className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-xs outline-none focus:border-[var(--color-accent)]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1 text-[var(--text-muted)]">
                Paste Lecture Notes, Transcript, or Textbook Excerpt
              </label>
              <textarea
                rows={4}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Paste any notes or transcript here to synthesize a full study pack..."
                className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-xs outline-none focus:border-[var(--color-accent)]"
              />
            </div>
          </div>

          <div className="flex flex-col justify-between space-y-3">
            <div className="space-y-1">
              <span className="text-xs font-semibold text-[var(--text-muted)]">
                Or Drop Slides / PDF / Word Doc
              </span>
              <FileDropzone
                compact
                title="Drop lecture file to build Turbo Pack"
                subtitle="Extracts text straight into the bundle builder"
                onFilesSelected={async (files) => {
                  if (files.length > 0) {
                    const file = files[0];
                    const parsed = await extractAnyFile(file, { maxPdfPages: 35 });
                    setNotes((prev) =>
                      [prev.trim(), parsed.fullText || parsed.previewText].filter(Boolean).join("\n\n").slice(0, 14000)
                    );
                    if (!topic.trim()) setTopic(file.name.replace(/\.[^/.]+$/, ""));
                  }
                }}
              />
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <span className="text-[11px] text-[var(--text-muted)]">
                Saves offline & syncs across devices
              </span>
              <button
                type="button"
                onClick={handleGenerate}
                disabled={isGenerating || (!topic.trim() && !notes.trim())}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--color-accent)] hover:brightness-110 text-white text-xs font-semibold transition-all shadow-sm disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Building Turbo Pack...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    Build Complete Turbo Pack
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 text-xs flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {notice && (
          <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{notice}</span>
          </div>
        )}
      </div>

      {/* Saved Turbo Packs Library */}
      {packs.length > 0 && (
        <div className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-4 shadow-sm space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <History className="w-4 h-4 text-[var(--color-accent)]" />
              <h3 className="text-sm font-bold">Saved Turbo Packs ({packs.length})</h3>
            </div>
            <span className="text-xs text-[var(--text-muted)]">
              Works offline · Synced
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {packs.map((pack) => {
              const isCurrent = activePack?.id === pack.id;
              return (
                <div
                  key={pack.id}
                  className={`p-3 rounded-xl border flex items-start justify-between gap-2 transition-colors ${
                    isCurrent
                      ? "border-[var(--color-accent)] bg-[var(--color-accent-soft)]"
                      : "border-[var(--border-dim)] bg-[var(--bg-elevated)]"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      stopPodcast();
                      setActivePackId(pack.id);
                      setRevealedCloze({});
                      setQuizAnswers({});
                    }}
                    className="text-left flex-1 min-w-0 space-y-1 cursor-pointer"
                  >
                    <div className="text-xs font-bold truncate">{pack.title}</div>
                    <div className="text-[11px] text-[var(--text-muted)] tabular-nums truncate">
                      {pack.cheatSheet.length} sections · {pack.clozeCards.length} blanks · {pack.questions.length} Qs
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (activePack?.id === pack.id) stopPodcast();
                      onDeletePack(pack.id);
                    }}
                    title="Delete Turbo Pack"
                    className="p-1 rounded-lg text-[var(--text-muted)] hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Active Pack Workspace */}
      {activePack && (
        <div className="space-y-5">
          {/* Header & One-Click Transfers */}
          <div className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-5 shadow-sm space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="text-xs text-[var(--color-accent)] font-semibold">
                  {activePack.topic} · {new Date(activePack.createdAt).toLocaleDateString()}
                </div>
                <h2 className="text-lg font-bold tracking-tight">{activePack.title}</h2>
                <p className="text-xs text-[var(--text-muted)] leading-relaxed max-w-3xl">
                  {activePack.executiveSummary}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {activePack.clozeCards.length > 0 && (
                  <button
                    type="button"
                    onClick={() => handleLaunchSmartStudy(activePack)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--color-accent)] hover:brightness-110 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Zap className="w-3.5 h-3.5" />
                    Launch Smart Study
                  </button>
                )}
                {activePack.questions.length > 0 && (
                  <button
                    type="button"
                    onClick={() => handlePushQuiz(activePack)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--border-dim)] hover:bg-[var(--bg-elevated)] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <HelpCircle className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                    Save to Quiz Lab
                  </button>
                )}
                {onSaveCardsToRecall && activePack.flashcards.length > 0 && (
                  <button
                    type="button"
                    onClick={() => handlePushFlashcards(activePack)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--border-dim)] hover:bg-[var(--bg-elevated)] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Layers className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    Push to Recall ({activePack.flashcards.length})
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleExportPackMarkdown(activePack)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--border-dim)] hover:bg-[var(--bg-elevated)] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                  Export .md
                </button>
              </div>
            </div>
          </div>

          {/* 1. High-Yield Cheat Sheet */}
          {activePack.cheatSheet.length > 0 && (
            <div className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-5 shadow-sm space-y-4">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-[var(--color-accent)]" />
                <h3 className="text-sm font-bold">High-Yield Cheat Sheet</h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {activePack.cheatSheet.map((sec, idx) => (
                  <div
                    key={idx}
                    className="p-4 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] space-y-2.5"
                  >
                    <h4 className="text-xs font-bold text-[var(--color-accent)]">
                      {sec.heading}
                    </h4>
                    <ul className="space-y-1.5 text-xs text-[var(--text-primary)] leading-relaxed list-disc pl-4">
                      {sec.bullets.map((b, bi) => (
                        <li key={bi}>{b}</li>
                      ))}
                    </ul>
                    {sec.keyNumbers.length > 0 && (
                      <div className="pt-2 border-t border-[var(--border-dim)] text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
                        Key cutoffs: {sec.keyNumbers.join(" · ")}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 2. Interactive Cloze / Memorize Cards */}
          {activePack.clozeCards.length > 0 && (
            <div className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-5 shadow-sm space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <h3 className="text-sm font-bold">Tap-to-Reveal Cloze Blanks</h3>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const allShown = activePack.clozeCards.every((c) => revealedCloze[c.id]);
                    const next: Record<string, boolean> = {};
                    activePack.clozeCards.forEach((c) => {
                      next[c.id] = !allShown;
                    });
                    setRevealedCloze(next);
                  }}
                  className="text-xs font-semibold text-[var(--color-accent)] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Toggle All Answers
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {activePack.clozeCards.map((card) => {
                  const isShown = Boolean(revealedCloze[card.id]);
                  const parts = card.promptWithBlank.split("____");
                  return (
                    <button
                      key={card.id}
                      type="button"
                      onClick={() =>
                        setRevealedCloze((prev) => ({ ...prev, [card.id]: !prev[card.id] }))
                      }
                      className="text-left p-3.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] hover:border-[var(--color-accent)] transition-colors space-y-2 cursor-pointer"
                    >
                      <div className="text-xs leading-relaxed">
                        {parts.length > 1 ? (
                          <>
                            {parts[0]}
                            <span
                              className={`inline-block px-2 py-0.5 mx-0.5 rounded font-semibold ${
                                isShown
                                  ? "bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300"
                                  : "bg-[var(--color-accent-soft)] text-[var(--color-accent)]"
                              }`}
                            >
                              {isShown ? card.answer : "Reveal blank"}
                            </span>
                            {parts.slice(1).join("____")}
                          </>
                        ) : (
                          <>
                            <span>{card.promptWithBlank}</span>
                            <span className="ml-2 font-semibold text-[var(--color-accent)]">
                              {isShown ? `— ${card.answer}` : "(Tap to reveal)"}
                            </span>
                          </>
                        )}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)] flex items-center gap-1.5">
                        <Eye className="w-3 h-3 shrink-0" />
                        <span>{isShown ? card.clinicalPearl : `Hint: ${card.hint}`}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 3. Podcast Audio Overview Player + Script */}
          {activePack.podcastScript.length > 0 && (
            <div className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-5 shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Headphones className="w-4 h-4 text-[var(--color-accent)]" />
                  <h3 className="text-sm font-bold">2-Host Audio Study Podcast</h3>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1 bg-[var(--bg-elevated)] p-1 rounded-lg text-[11px]">
                    {([1, 1.25, 1.5] as const).map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setSpeechRate(r)}
                        className={`px-2 py-0.5 rounded font-mono tabular-nums cursor-pointer ${
                          speechRate === r
                            ? "bg-[var(--bg-surface)] text-[var(--color-accent)] font-bold"
                            : "text-[var(--text-muted)]"
                        }`}
                      >
                        {r}x
                      </button>
                    ))}
                  </div>
                  {isPlayingPodcast ? (
                    <button
                      type="button"
                      onClick={stopPodcast}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Square className="w-3.5 h-3.5" />
                      Stop Audio
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={playPodcast}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--color-accent)] hover:brightness-110 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5" />
                      Listen Offline
                    </button>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                {activePack.podcastScript.map((turn, idx) => {
                  const speaking = activeTurnIdx === idx && isPlayingPodcast;
                  return (
                    <div
                      key={idx}
                      className={`p-3 rounded-xl border text-xs leading-relaxed transition-colors ${
                        speaking
                          ? "border-[var(--color-accent)] bg-[var(--color-accent-soft)]"
                          : "border-[var(--border-dim)] bg-[var(--bg-elevated)]"
                      }`}
                    >
                      <span className="font-bold text-[var(--color-accent)] mr-2">
                        {turn.speaker}:
                      </span>
                      <span>{turn.line}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 4. Quick Check Questions Preview */}
          {activePack.questions.length > 0 && (
            <div className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-5 shadow-sm space-y-4">
              {(() => {
                const answeredList = activePack.questions.filter((q) => quizAnswers[q.id] !== undefined);
                const correctCount = answeredList.filter((q) => quizAnswers[q.id] === q.correctIndex).length;
                const missedList = answeredList.filter((q) => quizAnswers[q.id] !== q.correctIndex);
                return (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <HelpCircle className="w-4 h-4 text-[var(--color-accent)]" />
                      <h3 className="text-sm font-bold">Quick SBA Check ({activePack.questions.length} Qs)</h3>
                      {answeredList.length > 0 && (
                        <span className="text-xs font-medium text-[var(--text-muted)] tabular-nums">
                          · {answeredList.length}/{activePack.questions.length} answered ({correctCount} correct)
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      {onSaveCardsToRecall && missedList.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            onSaveCardsToRecall(
                              `${activePack.title} · Missed SBAs`,
                              activePack.topic,
                              missedList.map((q) => ({
                                front: q.stem,
                                back: `Correct: ${String.fromCharCode(65 + q.correctIndex)}. ${q.options[q.correctIndex] || ""}\n\n${q.explanation}`,
                                clinicalPearl: q.explanation,
                                highYieldTag: activePack.topic,
                              }))
                            );
                            setNotice(`Saved ${missedList.length} missed SBA${missedList.length === 1 ? "" : "s"} to Active Recall.`);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-xs font-semibold text-[var(--color-accent)] hover:border-[var(--color-accent)] whitespace-nowrap cursor-pointer"
                        >
                          <BookmarkPlus className="w-3.5 h-3.5" />
                          Save Missed ({missedList.length})
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handlePushQuiz(activePack)}
                        className="text-xs font-semibold text-[var(--color-accent)] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Open Full Player in Quiz Lab
                      </button>
                    </div>
                  </div>
                );
              })()}
              <div className="space-y-3">
                {activePack.questions.map((q, qi) => {
                  const chosen = quizAnswers[q.id];
                  const answered = chosen !== undefined;
                  return (
                    <div
                      key={q.id}
                      className="p-4 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] space-y-2.5"
                    >
                      <div className="text-xs font-semibold leading-relaxed">
                        {qi + 1}. {q.stem}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {q.options.map((opt, oi) => {
                          const isCorrect = oi === q.correctIndex;
                          const isChosen = chosen === oi;
                          let cls =
                            "border-[var(--border-dim)] bg-[var(--bg-surface)] hover:border-[var(--color-accent)]";
                          if (answered) {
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
                              key={oi}
                              type="button"
                              disabled={answered}
                              onClick={() => setQuizAnswers((p) => ({ ...p, [q.id]: oi }))}
                              className={`text-left px-3 py-2 rounded-lg border text-xs transition-colors cursor-pointer ${cls}`}
                            >
                              {String.fromCharCode(65 + oi)}. {opt}
                            </button>
                          );
                        })}
                      </div>
                      {answered && (
                        <div className="text-[11px] text-[var(--text-muted)] pt-1 leading-relaxed">
                          <span className="font-semibold text-[var(--color-accent)]">Explanation: </span>
                          {q.explanation}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
