import React, { useState, useEffect, useRef } from "react";
import {
  CheckCircle2,
  Sparkles,
  Clock,
  Flag,
  Stethoscope,
  Upload,
  Trash2,
} from "lucide-react";
import { parseClaudeMcqBank } from "../utils/mcqBankParser";
import type { CustomUWorldBank, CustomUWorldQuestion } from "../types";

type ExamQuestion = CustomUWorldQuestion;

interface UWorldExamBuilderViewProps {
  customBanks?: CustomUWorldBank[];
  onSaveCustomBanks?: (banks: CustomUWorldBank[]) => void;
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
  customBanks: syncedCustomBanks,
  onSaveCustomBanks,
}) => {
  const [examStarted, setExamStarted] = useState(false);
  const [examMode, setExamMode] = useState<"tutor" | "timed">("tutor");
  const [selectedSystem, setSelectedSystem] = useState("All");
  const [currentIndex, setCurrentIndex] = useState(0);
  const [userAnswers, setUserAnswers] = useState<Record<string, string>>({});
  const [flagged, setFlagged] = useState<Record<string, boolean>>({});
  const [struckOut, setStruckOut] = useState<Record<string, boolean>>({});
  const [examSubmitted, setExamSubmitted] = useState(false);
  const [timeLeft, setTimeLeft] = useState(300);
  const [savedToast, setSavedToast] = useState(false);

  const [localCustomBanks, setLocalCustomBanks] = useState<CustomUWorldBank[]>(() => {
    try {
      const raw = localStorage.getItem("meridian_custom_uworld_bank_v1");
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const customBanks = syncedCustomBanks ?? localCustomBanks;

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
          if (existingIdx >= 0) {
            updated[existingIdx] = {
              title: parsed.title,
              system: parsed.system,
              questions: bankQuestions,
            };
          } else {
            updated.unshift({
              title: parsed.title,
              system: parsed.system,
              questions: bankQuestions,
            });
          }
          totalImported += bankQuestions.length;
        }
      }

      if (totalImported > 0) {
        saveCustomBanks(updated);
        setSelectedSystem(`Bank: ${updated[0].title}`);
        setImportStatus(
          `Successfully imported ${totalImported} questions! Synced & ready to test.`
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

  const allPoolQuestions = [
    ...EXAM_BANK,
    ...customBanks.flatMap((b) => b.questions),
  ];

  const filteredQuestions = allPoolQuestions.filter((q) => {
    if (selectedSystem === "All") return true;
    if (selectedSystem.startsWith("Bank: ")) {
      const bankTitle = selectedSystem.replace("Bank: ", "");
      const bank = customBanks.find((b) => b.title === bankTitle);
      return bank ? bank.questions.some((bq) => bq.id === q.id) : false;
    }
    return q.system === selectedSystem;
  });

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

  const handleSaveToRecall = () => {
    if (!currentQ) return;
    try {
      const raw = localStorage.getItem("meridian_med_decks_v2");
      const decks = raw ? JSON.parse(raw) : [];
      const targetDeck = decks.find(
        (d: any) => d.title === "UWorld Qbank High-Yield Exam Review"
      );
      const correctOpt = currentQ.options.find((o) => o.isCorrect);
      const front = `UWorld Qbank (${currentQ.system}): ${currentQ.question}`;
      const back = `Correct Answer: ${correctOpt?.text}\n\nExplanation: ${currentQ.explanation}`;
      const pearl = currentQ.educationalObjective;

      const newCard = {
        id: `card-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        front,
        back,
        clinicalPearl: pearl,
        highYieldTag: "UWorld High-Yield",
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
          title: "UWorld Qbank High-Yield Exam Review",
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

  const correctCount = filteredQuestions.filter(
    (q) => userAnswers[q.id] === q.options.find((o) => o.isCorrect)?.id
  ).length;

  return (
    <div className="max-w-7xl mx-auto px-3.5 sm:px-6 py-5 sm:py-8 space-y-5 sm:space-y-8">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-cyan-950 via-slate-900 to-indigo-950 text-white rounded-2xl p-5 sm:p-8 shadow-xl border border-cyan-800/30 relative">
        {savedToast && (
          <div className="absolute top-3 right-3 bg-emerald-600 text-white px-3.5 py-2 rounded-xl text-xs font-bold shadow-lg animate-in fade-in flex items-center gap-2 z-10">
            <Sparkles className="w-4 h-4 shrink-0" /> Added to Active Recall Deck!
          </div>
        )}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5 sm:space-y-2">
            <div className="flex items-center gap-2 text-cyan-400 text-[11px] sm:text-xs font-semibold tracking-wider uppercase">
              <Stethoscope className="w-4 h-4 shrink-0" /> UWorld Custom Qbank &amp; Timed Exam Builder
            </div>
            <h1 className="text-xl sm:text-3xl font-bold tracking-tight">
              UWorld Board Simulator &amp; Practice Exams
            </h1>
            <p className="text-slate-300 max-w-2xl text-xs sm:text-sm leading-relaxed">
              Build customized practice blocks by system, import your Claude MCQ banks, test in Tutor or Timed Exam mode, use strikeout tools, and save high-yield pearls.
            </p>
          </div>
        </div>
      </div>

      {!examStarted ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-8 shadow-sm space-y-5 max-w-xl mx-auto">
          <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
            Create Custom Qbank Test Session
          </h2>
          <div className="space-y-4">
            {/* Claude MCQ Bank Dropzone / File Picker */}
            <div className="p-3.5 sm:p-4 rounded-xl border border-dashed border-cyan-500/40 bg-cyan-50/20 dark:bg-cyan-950/20 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  Import Claude / External Q-Bank (.html, .txt, .json)
                </span>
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
                  className="px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                >
                  <Upload className="w-3.5 h-3.5" /> Upload File
                </button>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Drop your Claude-generated HTML banks (e.g. <code>Case_14_17_MCQ_Bank</code>). Parses client-side and cloud-syncs across your devices!
              </p>
              {importStatus && (
                <p className="text-xs font-medium text-cyan-700 dark:text-cyan-300">
                  {importStatus}
                </p>
              )}
              {customBanks.length > 0 && (
                <div className="pt-1 flex flex-wrap gap-1.5">
                  {customBanks.map((b) => (
                    <span
                      key={b.title}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-200"
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedSystem(`Bank: ${b.title}`)}
                        className="hover:text-cyan-600 dark:hover:text-cyan-400 truncate max-w-[180px]"
                      >
                        {b.title} ({b.questions.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteBank(b.title)}
                        title="Remove imported bank"
                        className="text-slate-400 hover:text-rose-500"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Select Specialty or Custom Bank
              </label>
              <select
                value={selectedSystem}
                onChange={(e) => setSelectedSystem(e.target.value)}
                className="w-full mt-1.5 p-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium text-slate-900 dark:text-white"
              >
                <option value="All">All Questions ({allPoolQuestions.length} Total)</option>
                <optgroup label="Standard Systems">
                  <option value="Cardiovascular">Cardiovascular</option>
                  <option value="Pulmonology">Pulmonology</option>
                  <option value="Infectious Disease">Infectious Disease</option>
                </optgroup>
                {customBanks.length > 0 && (
                  <optgroup label="Your Imported Claude Banks">
                    {customBanks.map((b) => (
                      <option key={b.title} value={`Bank: ${b.title}`}>
                        {b.title} ({b.questions.length} Qs · {b.system})
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Test Mode
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3 mt-1.5">
                <button
                  onClick={() => setExamMode("tutor")}
                  className={`p-3 rounded-xl border text-sm font-medium transition-all ${
                    examMode === "tutor"
                      ? "border-cyan-600 bg-cyan-50 dark:bg-cyan-950/40 text-cyan-900 dark:text-cyan-200"
                      : "border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                  }`}
                >
                  Tutor Mode (Instant Feedback)
                </button>
                <button
                  onClick={() => setExamMode("timed")}
                  className={`p-3 rounded-xl border text-sm font-medium transition-all ${
                    examMode === "timed"
                      ? "border-cyan-600 bg-cyan-50 dark:bg-cyan-950/40 text-cyan-900 dark:text-cyan-200"
                      : "border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                  }`}
                >
                  Timed Exam Mode
                </button>
              </div>
            </div>

            <button
              onClick={() => {
                setExamStarted(true);
                setCurrentIndex(0);
                setUserAnswers({});
                setFlagged({});
                setStruckOut({});
                setExamSubmitted(false);
                setTimeLeft(Math.max(60, filteredQuestions.length * 90));
              }}
              disabled={filteredQuestions.length === 0}
              className="w-full py-3.5 bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-xl font-bold text-sm hover:opacity-90 transition-opacity shadow-sm disabled:opacity-50"
            >
              Start Practice Block ({filteredQuestions.length} Questions)
            </button>
          </div>
        </div>
      ) : examSubmitted ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-sm space-y-6 max-w-2xl mx-auto text-center">
          <div className="w-16 h-16 rounded-2xl bg-cyan-100 dark:bg-cyan-950/60 text-cyan-600 dark:text-cyan-400 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
            Exam Session Completed
          </h2>
          <div className="text-3xl font-extrabold text-cyan-600 dark:text-cyan-400">
            {correctCount} / {filteredQuestions.length} Correct (
            {filteredQuestions.length > 0
              ? Math.round((correctCount / filteredQuestions.length) * 100)
              : 0}
            %)
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto">
            Review your incorrect answers and save high-yield vignettes to your Active Recall deck for long-term retention.
          </p>
          <button
            onClick={() => {
              setExamStarted(false);
              setExamSubmitted(false);
              setUserAnswers({});
              setCurrentIndex(0);
            }}
            className="px-6 py-3 bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-xl font-medium text-sm hover:opacity-90 transition-opacity shadow-sm"
          >
            Create New Practice Block
          </button>
        </div>
      ) : currentQ ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-8 space-y-5 sm:space-y-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-slate-200 dark:border-slate-800 pb-4">
            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-cyan-100 text-cyan-800 dark:bg-cyan-950 dark:text-cyan-300">
                Q {currentIndex + 1} / {filteredQuestions.length}
              </span>
              <span className="text-xs text-slate-500 uppercase font-semibold">
                {currentQ.system}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              {examMode === "timed" && (
                <div className="flex items-center gap-1.5 text-xs font-mono font-bold text-amber-600 dark:text-amber-400">
                  <Clock className="w-4 h-4" /> {Math.floor(timeLeft / 60)}:
                  {(timeLeft % 60).toString().padStart(2, "0")}
                </div>
              )}
              <button
                onClick={toggleFlag}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  flagged[currentQ.id]
                    ? "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
                }`}
              >
                <Flag className="w-3.5 h-3.5" />{" "}
                {flagged[currentQ.id] ? "Flagged" : "Flag"}
              </button>
              <button
                onClick={handleSaveToRecall}
                className="px-2.5 py-1.5 bg-cyan-600 hover:bg-cyan-500 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all shadow-sm"
              >
                <Sparkles className="w-3.5 h-3.5" /> Save Recall
              </button>
            </div>
          </div>

          <div className="p-4 sm:p-6 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-200 dark:border-slate-700">
            <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
              {currentQ.vignette}
            </p>
          </div>

          <div className="space-y-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              {currentQ.question}
            </h2>

            <div className="space-y-2.5 sm:space-y-3">
              {currentQ.options.map((opt) => {
                const isSelected = userAnswers[currentQ.id] === opt.id;
                const isStruck = struckOut[`${currentQ.id}-${opt.id}`];
                let optStyle =
                  "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900";
                if (examMode === "tutor" && userAnswers[currentQ.id]) {
                  if (opt.isCorrect)
                    optStyle =
                      "border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 font-semibold";
                  else if (isSelected && !opt.isCorrect)
                    optStyle =
                      "border-rose-600 bg-rose-50 dark:bg-rose-950/40 text-rose-900 dark:text-rose-200";
                } else if (isSelected) {
                  optStyle =
                    "border-cyan-600 bg-cyan-50 dark:bg-cyan-950/30 text-cyan-900 dark:text-cyan-200";
                }
                if (isStruck) optStyle += " opacity-40 line-through";

                return (
                  <div key={opt.id} className="flex items-center gap-1.5 sm:gap-2">
                    <button
                      onClick={() => toggleStrikeOut(opt.id)}
                      title="Strikeout option"
                      className="p-1.5 sm:p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-xs font-mono shrink-0"
                    >
                      ✕
                    </button>
                    <button
                      onClick={() => handleSelectOption(opt.id)}
                      className={`flex-1 text-left p-3 sm:p-4 rounded-xl border transition-all flex items-center gap-3 sm:gap-4 ${optStyle}`}
                    >
                      <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center font-bold text-xs shrink-0">
                        {opt.id}
                      </span>
                      <span className="text-sm flex-1">{opt.text}</span>
                    </button>
                  </div>
                );
              })}
            </div>

            {examMode === "tutor" && userAnswers[currentQ.id] && (
              <div className="p-4 sm:p-6 bg-cyan-50/50 dark:bg-cyan-950/20 border border-cyan-100 dark:border-cyan-900/40 rounded-2xl space-y-3 animate-in fade-in">
                <h3 className="text-xs font-semibold uppercase text-cyan-700 dark:text-cyan-300 tracking-wider">
                  Explanation
                </h3>
                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  {currentQ.explanation}
                </p>
                <div className="text-xs font-semibold text-slate-900 dark:text-white pt-2 border-t border-cyan-200 dark:border-cyan-900">
                  Educational Objective: {currentQ.educationalObjective}
                </div>
              </div>
            )}

            <div className="flex items-center justify-between gap-2 pt-4 border-t border-slate-200 dark:border-slate-800">
              <button
                onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                disabled={currentIndex === 0}
                className="px-4 py-2 bg-slate-100 dark:bg-slate-800 rounded-xl text-xs font-semibold disabled:opacity-50"
              >
                Previous
              </button>
              <button
                onClick={() => setExamStarted(false)}
                className="px-3 py-2 text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              >
                Exit Block
              </button>
              {currentIndex < filteredQuestions.length - 1 ? (
                <button
                  onClick={() => setCurrentIndex((i) => i + 1)}
                  className="px-5 py-2 bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-xl text-xs font-semibold shadow-sm"
                >
                  Next Question
                </button>
              ) : (
                <button
                  onClick={() => setExamSubmitted(true)}
                  className="px-5 py-2 bg-cyan-600 hover:bg-cyan-500 text-white rounded-xl text-xs font-semibold shadow-sm"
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
