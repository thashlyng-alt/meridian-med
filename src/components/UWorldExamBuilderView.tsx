import React, { useState, useEffect, useRef } from "react";
import {
  CheckCircle2,
  Sparkles,
  Clock,
  Flag,
  Stethoscope,
  Upload,
  Trash2,
  RotateCcw,
  BookmarkPlus,
  XCircle,
} from "lucide-react";
import { parseClaudeMcqBank } from "../utils/mcqBankParser";
import { DEFAULT_USER_PROFILE, getAllCourses, getCourseMeta } from "../data/seedData";
import type { CourseId, CustomUWorldBank, CustomUWorldQuestion, UserProfile } from "../types";

type ExamQuestion = CustomUWorldQuestion;

interface UWorldExamBuilderViewProps {
  profile?: UserProfile;
  customBanks?: CustomUWorldBank[];
  onSaveCustomBanks?: (banks: CustomUWorldBank[]) => void;
  initialSelectedBankTitle?: string | null;
  onConsumeInitialBank?: () => void;
  onSaveCardsToRecall?: (
    deckTitle: string,
    specialty: string,
    cards: Array<{ front: string; back: string; clinicalPearl: string; highYieldTag: string }>
  ) => void;
}

const EXAM_BANK: ExamQuestion[] = [
  {
    id: "uw-1",
    system: "Cardiovascular",
    vignette:
      "A 45-year-old man comes to the office for a routine health maintenance examination. He has no complaints. Blood pressure is 150/95 mmHg on two separate occasions. BMI is 31 kg/m². Physical examination is otherwise unremarkable. Laboratory studies show normal fasting glucose and lipid panel.",
    question:
      "Which of the following is the most appropriate initial pharmacotherapy for this patient's newly diagnosed hypertension?",
    options: [
      { id: "A", text: "Amlodipine (Calcium channel blocker)", isCorrect: true },
      { id: "B", text: "Atenolol (Beta blocker)", isCorrect: false },
      { id: "C", text: "Hydralazine (Direct vasodilator)", isCorrect: false },
      { id: "D", text: "Methyldopa (Central alpha-2 agonist)", isCorrect: false },
    ],
    explanation:
      "First-line antihypertensive agents include thiazide diuretics, calcium channel blockers (e.g., amlodipine), and ACE inhibitors / ARBs. Beta-blockers are no longer first-line for uncomplicated essential hypertension due to lower efficacy in preventing stroke.",
    educationalObjective:
      "First-line antihypertensive therapy includes thiazide diuretics, CCBs, and ACE inhibitors/ARBs.",
  },
  {
    id: "uw-2",
    system: "Pulmonology",
    vignette:
      "A 22-year-old college student is evaluated in the student health center for a 3-week history of persistent dry cough and low-grade fever. Chest X-ray reveals bilateral interstitial infiltrates out of proportion to mild physical exam findings ('walking pneumonia').",
    question:
      "Which of the following diagnostic tests is most specific for confirming the suspected pathogen?",
    options: [
      { id: "A", text: "Cold agglutinin titer", isCorrect: false },
      {
        id: "B",
        text: "Polymerase chain reaction (PCR) of respiratory secretions for Mycoplasma pneumoniae",
        isCorrect: true,
      },
      { id: "C", text: "Gram stain of sputum", isCorrect: false },
      { id: "D", text: "Blood cultures on chocolate agar", isCorrect: false },
    ],
    explanation:
      "Mycoplasma pneumoniae causes atypical pneumonia. PCR assays of respiratory secretions are highly sensitive and specific. Cold agglutinins are non-specific.",
    educationalObjective:
      "Mycoplasma pneumoniae ('walking pneumonia') is best confirmed via PCR testing of respiratory secretions.",
  },
  {
    id: "uw-3",
    system: "Infectious Disease",
    vignette:
      "A 35-year-old man presents with painful vesicles on an erythematous base grouped in the perioral region. He reports similar recurrent outbreaks every few months, typically triggered by sunlight or stress.",
    question:
      "Latent persistence of the causative agent in which of the following anatomical structures is responsible for these recurrences?",
    options: [
      { id: "A", text: "Trigeminal ganglion", isCorrect: true },
      { id: "B", text: "Sacral root ganglia", isCorrect: false },
      { id: "C", text: "Anterior horn cells of spinal cord", isCorrect: false },
      { id: "D", text: "Dorsal root ganglia (T3-L2)", isCorrect: false },
    ],
    explanation:
      "Herpes simplex virus type 1 (HSV-1) establishes latency primarily in the trigeminal ganglion, causing recurrent orolabial herpes.",
    educationalObjective:
      "HSV-1 establishes latency in the trigeminal sensory ganglia.",
  },
];

export const UWorldExamBuilderView: React.FC<UWorldExamBuilderViewProps> = ({
  profile = DEFAULT_USER_PROFILE,
  customBanks: syncedCustomBanks,
  onSaveCustomBanks,
  initialSelectedBankTitle,
  onConsumeInitialBank,
  onSaveCardsToRecall,
}) => {
  const [examStarted, setExamStarted] = useState(false);
  const [examMode, setExamMode] = useState<"tutor" | "timed">("tutor");
  const [selectedSystem, setSelectedSystem] = useState("All");
  const [courseFilter, setCourseFilter] = useState<CourseId | "all" | "unassigned">("all");
  const [importCourseId, setImportCourseId] = useState<CourseId>("biomedical");
  const [currentIndex, setCurrentIndex] = useState(0);
  const [userAnswers, setUserAnswers] = useState<Record<string, string>>({});
  const [flagged, setFlagged] = useState<Record<string, boolean>>({});
  const [struckOut, setStruckOut] = useState<Record<string, boolean>>({});
  const [examSubmitted, setExamSubmitted] = useState(false);
  const [timeLeft, setTimeLeft] = useState(300);
  const [savedToast, setSavedToast] = useState(false);
  const [reviewFilter, setReviewFilter] = useState<"all" | "incorrect">("incorrect");
  const [retryQuestionIds, setRetryQuestionIds] = useState<string[] | null>(null);

  const [localCustomBanks, setLocalCustomBanks] = useState<CustomUWorldBank[]>(() => {
    try {
      const raw = localStorage.getItem("meridian_custom_uworld_bank_v1");
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const customBanks = syncedCustomBanks ?? localCustomBanks;
  const allCourses = getAllCourses(profile);

  useEffect(() => {
    if (!initialSelectedBankTitle) return;
    setCourseFilter("all");
    setSelectedSystem(`Bank: ${initialSelectedBankTitle}`);
    setExamStarted(false);
    setExamSubmitted(false);
    setUserAnswers({});
    setCurrentIndex(0);
    onConsumeInitialBank?.();
  }, [initialSelectedBankTitle, onConsumeInitialBank]);

  const [importStatus, setImportStatus] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const saveCustomBanks = (next: CustomUWorldBank[]) => {
    setLocalCustomBanks(next);
    if (onSaveCustomBanks) {
      onSaveCustomBanks(next);
    } else {
      try {
        localStorage.setItem(
          "meridian_custom_uworld_bank_v1",
          JSON.stringify(next)
        );
      } catch {
        // ignore storage quota
      }
    }
  };

  const handleFileUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setImportStatus("Parsing questions from file...");
    try {
      let totalImported = 0;
      const updated = [...customBanks];

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const text = await file.text();
        const parsed = parseClaudeMcqBank(text, file.name);

        if (parsed.questions.length > 0) {
          const bankQuestions: ExamQuestion[] = parsed.questions.map((q) => ({
            id: q.id,
            system: q.system,
            vignette: q.vignette,
            question: q.question,
            options: q.options,
            explanation: q.explanation,
            educationalObjective: q.educationalObjective,
          }));

          const existingIdx = updated.findIndex((b) => b.title === parsed.title);
          const nextBank: CustomUWorldBank = {
            title: parsed.title,
            system: getCourseMeta(importCourseId, profile).shortTitle,
            courseId: importCourseId,
            createdAt: Date.now(),
            questions: bankQuestions,
          };
          if (existingIdx >= 0) {
            updated[existingIdx] = nextBank;
          } else {
            updated.unshift(nextBank);
          }
          totalImported += bankQuestions.length;
        }
      }

      if (totalImported > 0) {
        saveCustomBanks(updated);
        setCourseFilter(importCourseId);
        setSelectedSystem(`Bank: ${updated[0].title}`);
        setImportStatus(
          `Imported ${totalImported} questions into ${getCourseMeta(importCourseId, profile).shortTitle}!`
        );
      } else {
        setImportStatus(
          "No structured multiple-choice questions found in that file."
        );
      }
    } catch (err: any) {
      setImportStatus(`Import failed: ${err?.message || "Unknown error"}`);
    }
  };

  const handleDeleteBank = (title: string) => {
    const next = customBanks.filter((b) => b.title !== title);
    saveCustomBanks(next);
    if (selectedSystem === `Bank: ${title}`) {
      setSelectedSystem("All");
    }
  };

  const handleAssignBankCourse = (title: string, courseId: CourseId) => {
    const next = customBanks.map((b) =>
      b.title === title ? { ...b, courseId } : b
    );
    saveCustomBanks(next);
  };

  const visibleCustomBanks = customBanks.filter((b) => {
    if (courseFilter === "all") return true;
    if (courseFilter === "unassigned") return !b.courseId;
    return b.courseId === courseFilter;
  });

  const allPoolQuestions = [
    ...EXAM_BANK,
    ...visibleCustomBanks.flatMap((b) => b.questions),
  ];

  const baseFilteredQuestions = allPoolQuestions.filter((q) => {
    if (selectedSystem === "All") return true;
    if (selectedSystem.startsWith("Bank: ")) {
      const bankTitle = selectedSystem.replace("Bank: ", "");
      const bank = customBanks.find((b) => b.title === bankTitle);
      return bank ? bank.questions.some((bq) => bq.id === q.id) : false;
    }
    return q.system === selectedSystem;
  });

  const filteredQuestions =
    retryQuestionIds && retryQuestionIds.length > 0
      ? baseFilteredQuestions.filter((q) => retryQuestionIds.includes(q.id))
      : baseFilteredQuestions;

  const currentQ = filteredQuestions[currentIndex] || filteredQuestions[0];

  useEffect(() => {
    let timer: any;
    if (examStarted && examMode === "timed" && !examSubmitted && timeLeft > 0) {
      timer = setInterval(() => setTimeLeft((t) => t - 1), 1000);
    } else if (timeLeft === 0 && examStarted && !examSubmitted) {
      setExamSubmitted(true);
    }
    return () => clearInterval(timer);
  }, [examStarted, examMode, examSubmitted, timeLeft]);

  const handleSelectOption = (optId: string) => {
    if (!currentQ) return;
    if (examSubmitted && examMode === "timed") return;
    setUserAnswers((prev) => ({ ...prev, [currentQ.id]: optId }));
  };

  const toggleStrikeOut = (optId: string) => {
    if (!currentQ) return;
    const key = `${currentQ.id}-${optId}`;
    setStruckOut((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const toggleFlag = () => {
    if (!currentQ) return;
    setFlagged((prev) => ({ ...prev, [currentQ.id]: !prev[currentQ.id] }));
  };

  const saveSingleQuestionToRecall = (q: ExamQuestion) => {
    const correctOpt = q.options.find((o) => o.isCorrect);
    const front = `Clinical Q-Bank (${q.system}): ${q.question}`;
    const back = `Correct Answer: ${correctOpt?.text || ""}\n\nExplanation: ${q.explanation}`;
    const pearl = q.educationalObjective;

    if (onSaveCardsToRecall) {
      onSaveCardsToRecall(
        "Clinical Q-Bank High-Yield Exam Review",
        "Board Exam Prep",
        [
          {
            front,
            back,
            clinicalPearl: pearl,
            highYieldTag: "Q-Bank High-Yield",
          },
        ]
      );
      setSavedToast(true);
      setTimeout(() => setSavedToast(false), 3500);
      return;
    }

    try {
      const raw = localStorage.getItem("meridian_med_decks_v2");
      const decks = raw ? JSON.parse(raw) : [];
      const targetDeck = decks.find(
        (d: any) =>
          d.title === "Clinical Q-Bank High-Yield Exam Review" ||
          d.title === "UWorld Qbank High-Yield Exam Review"
      );

      const newCard = {
        id: `card-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        front,
        back,
        clinicalPearl: pearl,
        highYieldTag: "Q-Bank High-Yield",
        intervalDays: 1,
        easeFactor: 2.5,
        reviews: 0,
        nextReviewAt: Date.now(),
      };
      if (targetDeck) {
        targetDeck.cards.push(newCard);
      } else {
        decks.unshift({
          id: `deck-${Date.now()}`,
          title: "Clinical Q-Bank High-Yield Exam Review",
          specialty: "Board Exam Prep",
          cards: [newCard],
        });
      }
      localStorage.setItem("meridian_med_decks_v2", JSON.stringify(decks));
      setSavedToast(true);
      setTimeout(() => setSavedToast(false), 3500);
    } catch {
      // ignore
    }
  };

  const missedQuestions = filteredQuestions.filter(
    (q) => userAnswers[q.id] !== q.options.find((o) => o.isCorrect)?.id
  );

  const handleSaveAllMissedToRecall = () => {
    if (missedQuestions.length === 0) return;
    const cards = missedQuestions.map((q) => {
      const correctOpt = q.options.find((o) => o.isCorrect);
      return {
        front: `Clinical Q-Bank (${q.system}): ${q.question}`,
        back: `Correct Answer: ${correctOpt?.text || ""}\n\nExplanation: ${q.explanation}`,
        clinicalPearl: q.educationalObjective,
        highYieldTag: "Q-Bank Missed Review",
      };
    });

    if (onSaveCardsToRecall) {
      onSaveCardsToRecall("Clinical Q-Bank High-Yield Exam Review", "Board Exam Prep", cards);
      setSavedToast(true);
      setTimeout(() => setSavedToast(false), 3500);
      return;
    }

    try {
      const raw = localStorage.getItem("meridian_med_decks_v2");
      const decks = raw ? JSON.parse(raw) : [];
      const targetDeck = decks.find(
        (d: any) =>
          d.title === "Clinical Q-Bank High-Yield Exam Review" ||
          d.title === "UWorld Qbank High-Yield Exam Review"
      );
      const newCards = cards.map((c, idx) => ({
        id: `card-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
        ...c,
        intervalDays: 1,
        easeFactor: 2.5,
        reviews: 0,
        nextReviewAt: Date.now(),
      }));
      if (targetDeck) {
        targetDeck.cards.push(...newCards);
      } else {
        decks.unshift({
          id: `deck-${Date.now()}`,
          title: "Clinical Q-Bank High-Yield Exam Review",
          specialty: "Board Exam Prep",
          cards: newCards,
        });
      }
      localStorage.setItem("meridian_med_decks_v2", JSON.stringify(decks));
      setSavedToast(true);
      setTimeout(() => setSavedToast(false), 3500);
    } catch {
      // ignore
    }
  };

  const handleRetryIncorrect = () => {
    if (missedQuestions.length === 0) return;
    const ids = missedQuestions.map((q) => q.id);
    setRetryQuestionIds(ids);
    setUserAnswers({});
    setFlagged({});
    setStruckOut({});
    setCurrentIndex(0);
    setExamSubmitted(false);
    setExamStarted(true);
    setTimeLeft(Math.max(60, ids.length * 90));
  };

  const correctCount = filteredQuestions.length - missedQuestions.length;

  return (
    <div className="max-w-7xl mx-auto px-3.5 sm:px-6 py-5 sm:py-8 space-y-5 sm:space-y-8 text-[var(--text-primary)]">
      {/* Header Banner */}
      <div className="bg-[var(--bg-surface)] rounded-2xl p-5 sm:p-8 border border-[var(--border-dim)] relative">
        {savedToast && (
          <div className="absolute top-3 right-3 bg-emerald-600 text-white px-3.5 py-2 rounded-xl text-xs font-bold animate-in fade-in flex items-center gap-2 z-10">
            <Sparkles className="w-4 h-4 shrink-0" /> Added to Active Recall Deck!
          </div>
        )}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5 sm:space-y-2">
            <div className="flex items-center gap-2 text-[var(--color-accent)] text-xs font-semibold">
              <Stethoscope className="w-4 h-4 shrink-0" /> Course Q-Bank &amp; Timed Exams
            </div>
            <h1 className="font-display text-xl sm:text-3xl font-bold tracking-tight">
              Practice Q-Bank &amp; Timed Exams
            </h1>
            <p className="text-[var(--text-muted)] max-w-2xl text-xs sm:text-sm leading-relaxed">
              Filter MCQ banks by course, import your own HTML/TXT/JSON question files, practice in Tutor or Timed mode, and save missed concepts to Flashcards.
            </p>
          </div>
        </div>
      </div>

      {!examStarted ? (
        <div className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-dim)] p-5 sm:p-8 space-y-5 max-w-2xl mx-auto">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg sm:text-xl font-bold text-[var(--text-primary)]">
              Build a Practice Block
            </h2>
            <select
              aria-label="Filter Q-banks by course"
              value={courseFilter}
              onChange={(e) => {
                setCourseFilter(e.target.value as CourseId | "all" | "unassigned");
                setSelectedSystem("All");
              }}
              className="px-2.5 py-1.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-xs font-medium text-[var(--text-primary)]"
            >
              <option value="all">All Courses ({customBanks.length} banks)</option>
              {allCourses.map((c) => {
                const count = customBanks.filter((b) => b.courseId === c.id).length;
                return (
                  <option key={c.id} value={c.id}>
                    {c.shortTitle} ({count})
                  </option>
                );
              })}
              {customBanks.some((b) => !b.courseId) && (
                <option value="unassigned">
                  Unassigned ({customBanks.filter((b) => !b.courseId).length})
                </option>
              )}
            </select>
          </div>

          <div className="space-y-4">
            {/* External MCQ Bank Dropzone / File Picker */}
            <div className="p-3.5 sm:p-4 rounded-xl border border-dashed border-[var(--color-accent)]/40 bg-[var(--color-accent-soft)] space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-[var(--text-primary)]">
                  Import MCQ Bank (.html, .txt, .json)
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <select
                    aria-label="Course for imported MCQ bank"
                    value={importCourseId}
                    onChange={(e) => setImportCourseId(e.target.value as CourseId)}
                    className="px-2 py-1.5 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-surface)] text-xs font-medium"
                  >
                    {allCourses.map((c) => (
                      <option key={c.id} value={c.id}>
                        Save to: {c.shortTitle}
                      </option>
                    ))}
                  </select>
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept=".html,.htm,.txt,.json,.md"
                    onChange={(e) => handleFileUpload(e.target.files)}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-3 py-1.5 rounded-lg bg-[var(--color-accent)] hover:opacity-90 text-white text-xs font-semibold flex items-center gap-1.5 transition-opacity cursor-pointer shrink-0 whitespace-nowrap"
                  >
                    <Upload className="w-3.5 h-3.5" /> Upload File
                  </button>
                </div>
              </div>
              <p className="text-[11px] text-[var(--text-muted)]">
                Imported banks appear both here and inside the matching course under <strong>Courses &amp; Blocks</strong>.
              </p>
              {importStatus && (
                <p className="text-xs font-medium text-[var(--color-accent)]">
                  {importStatus}
                </p>
              )}
              {visibleCustomBanks.length > 0 && (
                <div className="pt-1 space-y-1.5">
                  {visibleCustomBanks.map((b) => (
                    <div
                      key={b.title}
                      className={`flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border text-[11px] ${
                        selectedSystem === `Bank: ${b.title}`
                          ? "bg-[var(--bg-surface)] border-[var(--color-accent)]"
                          : "bg-[var(--bg-surface)] border-[var(--border-dim)]"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedSystem(`Bank: ${b.title}`)}
                        className="font-medium text-[var(--text-primary)] hover:text-[var(--color-accent)] truncate max-w-[240px] tabular-nums text-left cursor-pointer"
                      >
                        {b.title} ({b.questions.length} Qs)
                      </button>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <select
                          aria-label={`Assign course for ${b.title}`}
                          value={b.courseId || ""}
                          onChange={(e) => {
                            if (e.target.value) {
                              handleAssignBankCourse(b.title, e.target.value as CourseId);
                            }
                          }}
                          className="px-1.5 py-0.5 rounded border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[10.5px]"
                        >
                          <option value="">Assign Course...</option>
                          {allCourses.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.shortTitle}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => handleDeleteBank(b.title)}
                          title="Remove imported bank"
                          className="text-[var(--text-muted)] hover:text-rose-500 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label className="text-xs font-semibold text-[var(--text-muted)]">
                Select Question Bank or Topic
              </label>
              <select
                value={selectedSystem}
                onChange={(e) => setSelectedSystem(e.target.value)}
                className="w-full mt-1.5 p-3 bg-[var(--bg-elevated)] border border-[var(--border-dim)] rounded-xl text-sm font-medium text-[var(--text-primary)] tabular-nums"
              >
                <option value="All">All Questions ({allPoolQuestions.length} Total)</option>
                {visibleCustomBanks.length > 0 && (
                  <optgroup label="Your Course &amp; Imported MCQ Banks">
                    {visibleCustomBanks.map((b) => (
                      <option key={b.title} value={`Bank: ${b.title}`}>
                        {b.title} ({b.questions.length} Qs ·{" "}
                        {b.courseId ? getCourseMeta(b.courseId, profile).shortTitle : "Unassigned"})
                      </option>
                    ))}
                  </optgroup>
                )}
                <optgroup label="Starter Clinical Topics">
                  <option value="Cardiovascular">Cardiovascular</option>
                  <option value="Pulmonology">Pulmonology</option>
                  <option value="Infectious Disease">Infectious Disease</option>
                </optgroup>
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-[var(--text-muted)]">
                Test Mode
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3 mt-1.5">
                <button
                  onClick={() => setExamMode("tutor")}
                  className={`p-3 rounded-xl border text-sm font-medium transition-all ${
                    examMode === "tutor"
                      ? "border-[var(--color-accent)] bg-[var(--color-accent-soft)] text-[var(--color-accent)] font-semibold"
                      : "border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  Tutor Mode (Instant Feedback)
                </button>
                <button
                  onClick={() => setExamMode("timed")}
                  className={`p-3 rounded-xl border text-sm font-medium transition-all ${
                    examMode === "timed"
                      ? "border-[var(--color-accent)] bg-[var(--color-accent-soft)] text-[var(--color-accent)] font-semibold"
                      : "border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  Timed Exam Mode
                </button>
              </div>
            </div>

            <button
              onClick={() => {
                setRetryQuestionIds(null);
                setExamStarted(true);
                setCurrentIndex(0);
                setUserAnswers({});
                setFlagged({});
                setStruckOut({});
                setExamSubmitted(false);
                setTimeLeft(Math.max(60, baseFilteredQuestions.length * 90));
              }}
              disabled={baseFilteredQuestions.length === 0}
              className="w-full py-3.5 bg-[var(--color-accent)] text-white rounded-xl font-bold text-sm hover:opacity-90 transition-opacity disabled:opacity-50 tabular-nums cursor-pointer"
            >
              Start Practice Block ({baseFilteredQuestions.length} Questions)
            </button>
          </div>
        </div>
      ) : examSubmitted ? (
        <div className="space-y-6 max-w-4xl mx-auto">
          <div className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-dim)] p-6 sm:p-8 space-y-5 text-center">
            <div className="w-14 h-14 rounded-2xl bg-[var(--color-accent-soft)] text-[var(--color-accent)] flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <div className="space-y-1.5">
              <h2 className="font-display text-2xl font-bold text-[var(--text-primary)]">
                Exam Session Completed
              </h2>
              <div className="text-3xl font-extrabold text-[var(--color-accent)] tabular-nums">
                {correctCount} / {filteredQuestions.length} Correct (
                {filteredQuestions.length > 0
                  ? Math.round((correctCount / filteredQuestions.length) * 100)
                  : 0}
                %)
              </div>
              <p className="text-sm text-[var(--text-muted)] max-w-lg mx-auto">
                Review every missed vignette below, re-test your incorrect questions, or batch-save them straight into Active Recall.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              {missedQuestions.length > 0 && (
                <>
                  <button
                    onClick={handleRetryIncorrect}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-600 text-white font-semibold text-sm hover:opacity-90 transition-opacity whitespace-nowrap"
                  >
                    <RotateCcw className="w-4 h-4" />
                    Retry Incorrect ({missedQuestions.length})
                  </button>
                  <button
                    onClick={handleSaveAllMissedToRecall}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[var(--color-accent)] bg-[var(--color-accent-soft)] text-[var(--color-accent)] font-semibold text-sm hover:brightness-95 transition-all whitespace-nowrap"
                  >
                    <BookmarkPlus className="w-4 h-4" />
                    Save Missed to Recall ({missedQuestions.length})
                  </button>
                </>
              )}
              <button
                onClick={() => {
                  setRetryQuestionIds(null);
                  setExamStarted(false);
                  setExamSubmitted(false);
                  setUserAnswers({});
                  setCurrentIndex(0);
                }}
                className="px-5 py-2.5 bg-[var(--color-accent)] text-white rounded-xl font-semibold text-sm hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
              >
                Create New Practice Block
              </button>
            </div>
          </div>

          <div className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-dim)] p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-dim)] pb-3">
              <div>
                <h3 className="font-display text-base font-bold text-[var(--text-primary)]">
                  Question-by-Question Review
                </h3>
                <p className="text-xs text-[var(--text-muted)]">
                  Inspect explanations and save individual pearls to your flashcards.
                </p>
              </div>
              <div className="inline-flex rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] p-0.5 text-xs">
                <button
                  onClick={() => setReviewFilter("incorrect")}
                  className={`px-3 py-1.5 rounded-lg font-medium whitespace-nowrap ${
                    reviewFilter === "incorrect"
                      ? "bg-[var(--color-accent)] text-white"
                      : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  Incorrect ({missedQuestions.length})
                </button>
                <button
                  onClick={() => setReviewFilter("all")}
                  className={`px-3 py-1.5 rounded-lg font-medium whitespace-nowrap ${
                    reviewFilter === "all"
                      ? "bg-[var(--color-accent)] text-white"
                      : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  All ({filteredQuestions.length})
                </button>
              </div>
            </div>

            {(() => {
              const itemsToReview =
                reviewFilter === "incorrect" ? missedQuestions : filteredQuestions;
              if (itemsToReview.length === 0) {
                return (
                  <p className="py-6 text-center text-sm text-[var(--text-muted)]">
                    Zero missed questions in this block — clean sweep!
                  </p>
                );
              }
              return (
                <div className="space-y-3">
                  {itemsToReview.map((q, idx) => {
                    const correctOpt = q.options.find((o) => o.isCorrect);
                    const pickedId = userAnswers[q.id];
                    const pickedOpt = q.options.find((o) => o.id === pickedId);
                    const isCorrect = pickedId && pickedId === correctOpt?.id;
                    return (
                      <div
                        key={q.id}
                        className="rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] p-4 space-y-2.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-xs font-semibold">
                            {isCorrect ? (
                              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                            ) : (
                              <XCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                            )}
                            <span className="text-[var(--text-primary)]">
                              #{idx + 1} · {q.system}
                            </span>
                            <span
                              className={
                                isCorrect
                                  ? "text-emerald-700 dark:text-emerald-300"
                                  : "text-rose-700 dark:text-rose-300"
                              }
                            >
                              {isCorrect
                                ? "Correct"
                                : pickedOpt
                                ? `Answered ${pickedOpt.id}`
                                : "Unanswered"}
                            </span>
                          </div>
                          <button
                            onClick={() => saveSingleQuestionToRecall(q)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--color-accent)] hover:border-[var(--color-accent)] whitespace-nowrap"
                          >
                            <Sparkles className="w-3.5 h-3.5" /> Save Card
                          </button>
                        </div>
                        <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                          {q.vignette}
                        </p>
                        <p className="text-xs font-semibold text-[var(--text-primary)]">
                          {q.question}
                        </p>
                        <div className="text-xs space-y-1">
                          <p className="text-emerald-700 dark:text-emerald-300 font-medium">
                            Correct: {correctOpt?.id}. {correctOpt?.text}
                          </p>
                          {!isCorrect && pickedOpt && (
                            <p className="text-rose-700 dark:text-rose-300">
                              Your choice: {pickedOpt.id}. {pickedOpt.text}
                            </p>
                          )}
                        </div>
                        <p className="text-xs text-[var(--text-muted)] leading-relaxed pt-1 border-t border-[var(--border-dim)]">
                          {q.explanation}
                        </p>
                        <p className="text-[11px] font-medium text-[var(--color-accent)]">
                          Educational Objective: {q.educationalObjective}
                        </p>
                      </div>
                    );
                  })}
                </div>
              );
            })()}
          </div>
        </div>
      ) : currentQ ? (
        <div className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-dim)] p-4 sm:p-8 space-y-5 sm:space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[var(--border-dim)] pb-4">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-mono font-bold text-[var(--color-accent)] tabular-nums">
                Q {currentIndex + 1} / {filteredQuestions.length}
              </span>
              <span className="text-[var(--text-muted)]">·</span>
              <span className="text-[var(--text-muted)] font-semibold">
                {currentQ.system}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              {examMode === "timed" && (
                <div className="flex items-center gap-1.5 text-xs font-mono font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                  <Clock className="w-4 h-4" /> {Math.floor(timeLeft / 60)}:
                  {(timeLeft % 60).toString().padStart(2, "0")}
                </div>
              )}
              <button
                onClick={toggleFlag}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  flagged[currentQ.id]
                    ? "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
                    : "bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                }`}
              >
                <Flag className="w-3.5 h-3.5" />{" "}
                {flagged[currentQ.id] ? "Flagged" : "Flag"}
              </button>
              <button
                onClick={() => saveSingleQuestionToRecall(currentQ)}
                className="px-2.5 py-1.5 bg-[var(--color-accent)] hover:opacity-90 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" /> Save Recall
              </button>
            </div>
          </div>

          <div className="p-4 sm:p-6 bg-[var(--bg-elevated)] rounded-2xl border border-[var(--border-dim)]">
            <p className="text-sm text-[var(--text-primary)] leading-relaxed">
              {currentQ.vignette}
            </p>
          </div>

          <div className="space-y-4">
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              {currentQ.question}
            </h2>

            <div className="space-y-2.5 sm:space-y-3">
              {currentQ.options.map((opt) => {
                const isSelected = userAnswers[currentQ.id] === opt.id;
                const isStruck = struckOut[`${currentQ.id}-${opt.id}`];
                let optStyle =
                  "border-[var(--border-dim)] bg-[var(--bg-surface)] hover:border-[var(--border-bright)]";
                if (examMode === "tutor" && userAnswers[currentQ.id]) {
                  if (opt.isCorrect)
                    optStyle =
                      "border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 font-semibold";
                  else if (isSelected && !opt.isCorrect)
                    optStyle =
                      "border-rose-600 bg-rose-50 dark:bg-rose-950/40 text-rose-900 dark:text-rose-200";
                } else if (isSelected) {
                  optStyle =
                    "border-[var(--color-accent)] bg-[var(--color-accent-soft)] text-[var(--color-accent)]";
                }
                if (isStruck) optStyle += " opacity-40 line-through";

                return (
                  <div key={opt.id} className="flex items-center gap-1.5 sm:gap-2">
                    <button
                      onClick={() => toggleStrikeOut(opt.id)}
                      title="Strikeout option"
                      className="p-1.5 sm:p-2 text-[var(--text-muted)] hover:text-[var(--text-primary)] text-xs font-mono shrink-0"
                    >
                      ✕
                    </button>
                    <button
                      onClick={() => handleSelectOption(opt.id)}
                      className={`flex-1 text-left p-3 sm:p-4 rounded-xl border transition-all flex items-center gap-3 sm:gap-4 ${optStyle}`}
                    >
                      <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-[var(--bg-elevated)] flex items-center justify-center font-bold text-xs shrink-0">
                        {opt.id}
                      </span>
                      <span className="text-sm flex-1">{opt.text}</span>
                    </button>
                  </div>
                );
              })}
            </div>

            {examMode === "tutor" && userAnswers[currentQ.id] && (
              <div className="p-4 sm:p-6 bg-[var(--color-accent-soft)] border border-[var(--color-accent)]/25 rounded-2xl space-y-3 animate-in fade-in">
                <h3 className="text-xs font-semibold text-[var(--color-accent)]">
                  Explanation
                </h3>
                <p className="text-sm text-[var(--text-primary)] leading-relaxed">
                  {currentQ.explanation}
                </p>
                <div className="text-xs font-semibold text-[var(--text-primary)] pt-2 border-t border-[var(--border-dim)]">
                  Educational Objective: {currentQ.educationalObjective}
                </div>
              </div>
            )}

            <div className="flex items-center justify-between gap-2 pt-4 border-t border-[var(--border-dim)]">
              <button
                onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                disabled={currentIndex === 0}
                className="px-4 py-2 bg-[var(--bg-elevated)] border border-[var(--border-dim)] rounded-xl text-xs font-semibold disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Previous
              </button>
              <button
                onClick={() => setExamStarted(false)}
                className="px-3 py-2 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] whitespace-nowrap shrink-0 cursor-pointer"
              >
                Exit Block
              </button>
              {currentIndex < filteredQuestions.length - 1 ? (
                <button
                  onClick={() => setCurrentIndex((i) => i + 1)}
                  className="px-5 py-2 bg-[var(--color-accent)] text-white rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Next Question
                </button>
              ) : (
                <button
                  onClick={() => setExamSubmitted(true)}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Finish &amp; Submit Block
                </button>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
};
