import React, { useState } from "react";
import { BookOpen, CheckCircle2, AlertTriangle, Sparkles, HelpCircle, ChevronRight, Stethoscope } from "lucide-react";

interface AmbossQuestion {
  id: string;
  system: string;
  difficulty: "1-Hammer" | "2-Hammer" | "3-Hammer" | "4-Hammer" | "5-Hammer";
  vignette: string;
  question: string;
  options: { id: string; text: string; isCorrect: boolean }[];
  explanation: string;
  educationalObjective: string;
  highYieldBuzzwords: string[];
}

const AMBOSS_QUESTIONS: AmbossQuestion[] = [
  {
    id: "amb-1",
    system: "Cardiovascular / Emergency",
    difficulty: "4-Hammer",
    vignette: "A 58-year-old male presents to the emergency department with severe, crushing substernal chest pain radiating to his left jaw and diaphoresis of 45 minutes duration. He has a history of hypertension and smoking. An ECG reveals ST-segment elevation in leads V1 through V4. Emergency coronary angiography is prepared.",
    question: "Which of the following coronary arteries is most likely occluded in this patient?",
    options: [
      { id: "A", text: "Left anterior descending artery (LAD)", isCorrect: true },
      { id: "B", text: "Right coronary artery (RCA)", isCorrect: false },
      { id: "C", text: "Left circumflex artery (LCx)", isCorrect: false },
      { id: "D", text: "Posterior descending artery (PDA)", isCorrect: false },
    ],
    explanation: "ST-elevation in the anteroseptal chest leads (V1–V4) classically signifies acute transmural ischemia or infarction supplied by the Left Anterior Descending (LAD) coronary artery. The RCA supplies inferior leads (II, III, aVF) and RV, while LCx supplies lateral leads (I, aVL, V5–V6).",
    educationalObjective: "Anterior myocardial infarction with ST elevations in leads V1–V4 is caused by occlusion of the Left Anterior Descending (LAD) artery.",
    highYieldBuzzwords: ["crushing substernal chest pain", "ST-segment elevation in leads V1 through V4", "Left anterior descending artery"]
  },
  {
    id: "amb-2",
    system: "Infectious Disease / Pediatrics",
    difficulty: "3-Hammer",
    vignette: "A 4-year-old girl is brought to the clinic by her mother with a 5-day history of high fever, bilateral nonexudative conjunctivitis, erythematous cracked lips, a 'strawberry tongue', and erythematous palms with subsequent desquamation of the fingertips.",
    question: "What is the most critical long-term coronary complication associated with this condition if left untreated?",
    options: [
      { id: "A", text: "Coronary artery aneurysms", isCorrect: true },
      { id: "B", text: "Aortic valve regurgitation", isCorrect: false },
      { id: "C", text: "Myxomatous mitral valve prolapse", isCorrect: false },
      { id: "D", text: "Constrictive pericarditis", isCorrect: false },
    ],
    explanation: "This patient meets criteria for Kawasaki disease (mucocutaneous lymph node syndrome). The most feared complication is coronary artery aneurysms (occurring in up to 25% of untreated children). Treatment involves IVIG and high-dose aspirin.",
    educationalObjective: "Kawasaki disease presents with prolonged fever, conjunctivitis, mucocutaneous changes, and extremity desquamation; untreated patients are at high risk for coronary artery aneurysms.",
    highYieldBuzzwords: ["bilateral nonexudative conjunctivitis", "strawberry tongue", "desquamation of the fingertips", "Kawasaki disease"]
  },
  {
    id: "amb-3",
    system: "Pulmonology / Critical Care",
    difficulty: "3-Hammer",
    vignette: "A 67-year-old male with a 40 pack-year smoking history is evaluated for worsening dyspnea and chronic cough. Arterial blood gas analysis reveals pH 7.32, PaCO2 58 mmHg, and HCO3⁻ 31 mEq/L.",
    question: "What is the primary acid-base disorder present in this patient?",
    options: [
      { id: "A", text: "Acute respiratory acidosis", isCorrect: false },
      { id: "B", text: "Chronic respiratory acidosis with metabolic compensation", isCorrect: true },
      { id: "C", text: "Metabolic acidosis with respiratory compensation", isCorrect: false },
      { id: "D", text: "Acute respiratory alkalosis", isCorrect: false },
    ],
    explanation: "The patient has an elevated PaCO2 (>40 mmHg) indicating respiratory acidosis. Because HCO3⁻ is elevated (>24 mEq/L) in the setting of chronic hypercapnia from COPD, this represents chronic respiratory acidosis with renal compensation.",
    educationalObjective: "Chronic obstructive pulmonary disease (COPD) causes chronic alveolar hypoventilation leading to chronic respiratory acidosis with renal bicarbonate retention.",
    highYieldBuzzwords: ["smoking history", "PaCO2 58 mmHg", "HCO3⁻ 31 mEq/L", "chronic respiratory acidosis"]
  }
];

export const AmbossQbankView: React.FC = () => {
  const [selectedQuestionId, setSelectedQuestionId] = useState<string>(AMBOSS_QUESTIONS[0].id);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState<boolean>(false);
  const [studyLensActive, setStudyLensActive] = useState<boolean>(true);
  const [savedToast, setSavedToast] = useState<boolean>(false);

  const currentQ = AMBOSS_QUESTIONS.find((q) => q.id === selectedQuestionId) || AMBOSS_QUESTIONS[0];

  const handleSelectOption = (optId: string) => {
    if (submitted) return;
    setSelectedOption(optId);
  };

  const handleSubmit = () => {
    if (!selectedOption) return;
    setSubmitted(true);
  };

  const handleReset = () => {
    setSelectedOption(null);
    setSubmitted(false);
  };

  const handleSaveToRecall = () => {
    try {
      const raw = localStorage.getItem("meridian_med_decks_v2");
      let decks = raw ? JSON.parse(raw) : [];
      let targetDeck = decks.find((d: any) => d.title === "AMBOSS High-Yield Board Questions");
      const correctOpt = currentQ.options.find((o) => o.isCorrect);
      const front = `AMBOSS Qbank (${currentQ.system}): ${currentQ.question}`;
      const back = `Correct Answer: ${correctOpt?.text}\n\nExplanation: ${currentQ.explanation}`;
      const pearl = currentQ.educationalObjective;

      const newCard = {
        id: `card-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        front,
        back,
        clinicalPearl: pearl,
        highYieldTag: "AMBOSS High-Yield",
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
          title: "AMBOSS High-Yield Board Questions",
          specialty: "Board Review Qbank",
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

  // Helper to highlight buzzwords in vignette if study lens is active
  const renderHighlightedVignette = (vignette: string, buzzwords: string[]) => {
    if (!studyLensActive) return vignette;
    let nodes: React.ReactNode[] = [vignette];
    buzzwords.forEach((bw) => {
      const nextNodes: React.ReactNode[] = [];
      nodes.forEach((node) => {
        if (typeof node !== "string") {
          nextNodes.push(node);
          return;
        }
        const idx = node.indexOf(bw);
        if (idx === -1) {
          nextNodes.push(node);
          return;
        }
        const before = node.slice(0, idx);
        const match = node.slice(idx, idx + bw.length);
        const after = node.slice(idx + bw.length);
        if (before) nextNodes.push(before);
        nextNodes.push(
          <mark key={Math.random()} className="bg-amber-200 dark:bg-amber-950/80 text-amber-900 dark:text-amber-200 px-1 rounded font-semibold">
            {match}
          </mark>
        );
        if (after) nextNodes.push(after);
      });
      nodes = nextNodes;
    });
    return nodes;
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-8">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-teal-950 via-slate-900 to-indigo-950 text-white rounded-2xl p-8 shadow-xl border border-teal-800/30 relative">
        {savedToast && (
          <div className="absolute top-4 right-4 bg-emerald-600 text-white px-4 py-2 rounded-xl text-xs font-bold shadow-lg animate-in fade-in flex items-center gap-2">
            <Sparkles className="w-4 h-4" /> Added to Active Recall Spaced Repetition Deck!
          </div>
        )}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-teal-400 text-xs font-semibold tracking-wider uppercase">
              <BookOpen className="w-4 h-4" /> AMBOSS-Style Board Qbank & Study Lenses
            </div>
            <h1 className="text-3xl font-bold tracking-tight">AMBOSS Clinical Qbank Simulator</h1>
            <p className="text-slate-300 max-w-2xl text-sm leading-relaxed">
              Practice USMLE and medical board style clinical vignettes with high-yield study lenses, automated buzzword highlighting, and comprehensive explanations.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => setStudyLensActive(!studyLensActive)}
              className={`px-4 py-2.5 rounded-xl font-medium text-sm transition-all flex items-center gap-2 shadow-sm ${
                studyLensActive ? "bg-amber-500 text-slate-950 font-bold hover:bg-amber-400" : "bg-white/10 hover:bg-white/20 text-white border border-white/10"
              }`}
            >
              <Sparkles className="w-4 h-4" /> {studyLensActive ? "Study Lens: ON (Highlighting Buzzwords)" : "Study Lens: OFF"}
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Question Selector Sidebar */}
        <div className="lg:col-span-4 space-y-4">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Qbank Questions</h2>
          <div className="space-y-2">
            {AMBOSS_QUESTIONS.map((q) => {
              const isSelected = q.id === selectedQuestionId;
              return (
                <button
                  key={q.id}
                  onClick={() => {
                    setSelectedQuestionId(q.id);
                    handleReset();
                  }}
                  className={`w-full text-left p-4 rounded-xl border transition-all flex items-center justify-between ${
                    isSelected
                      ? "border-teal-600 bg-teal-50/50 dark:bg-teal-950/20 shadow-sm"
                      : "border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-white dark:bg-slate-900"
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300">
                        {q.difficulty}
                      </span>
                      <span className="text-xs text-slate-500 dark:text-slate-400">{q.system}</span>
                    </div>
                    <h3 className="font-semibold text-slate-900 dark:text-white text-sm line-clamp-1">{q.question}</h3>
                  </div>
                  <ChevronRight className={`w-4 h-4 text-slate-400 transition-transform ${isSelected ? "translate-x-1 text-teal-600" : ""}`} />
                </button>
              );
            })}
          </div>
        </div>

        {/* Main Qbank Workspace */}
        <div className="lg:col-span-8 space-y-6">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-8 space-y-6 shadow-sm relative">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300">
                  {currentQ.difficulty}
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400 uppercase tracking-wider">{currentQ.system}</span>
              </div>
              <button
                onClick={handleSaveToRecall}
                className="px-4 py-2 bg-teal-600 hover:bg-teal-500 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all shadow-sm"
              >
                <Sparkles className="w-3.5 h-3.5" /> Save to Active Recall
              </button>
            </div>

            {/* Vignette */}
            <div className="p-6 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-2">
              <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">Clinical Vignette</div>
              <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                {renderHighlightedVignette(currentQ.vignette, currentQ.highYieldBuzzwords)}
              </p>
            </div>

            {/* Question Stem */}
            <div className="space-y-4">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">{currentQ.question}</h2>

              {/* Options */}
              <div className="space-y-3">
                {currentQ.options.map((opt) => {
                  const isSelected = selectedOption === opt.id;
                  let optionStyle = "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700";
                  if (submitted) {
                    if (opt.isCorrect) {
                      optionStyle = "border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 font-semibold";
                    } else if (isSelected && !opt.isCorrect) {
                      optionStyle = "border-rose-600 bg-rose-50 dark:bg-rose-950/40 text-rose-900 dark:text-rose-200";
                    }
                  } else if (isSelected) {
                    optionStyle = "border-teal-600 bg-teal-50 dark:bg-teal-950/30 text-teal-900 dark:text-teal-200";
                  }

                  return (
                    <button
                      key={opt.id}
                      onClick={() => handleSelectOption(opt.id)}
                      disabled={submitted}
                      className={`w-full text-left p-4 rounded-xl border transition-all flex items-center gap-4 ${optionStyle}`}
                    >
                      <span className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center font-bold text-xs shrink-0">
                        {opt.id}
                      </span>
                      <span className="text-sm flex-1">{opt.text}</span>
                      {submitted && opt.isCorrect && <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />}
                    </button>
                  );
                })}
              </div>

              {!submitted ? (
                <button
                  onClick={handleSubmit}
                  disabled={!selectedOption}
                  className="px-6 py-3 bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-xl font-medium text-sm hover:opacity-90 disabled:opacity-50 transition-opacity mt-4 shadow-sm"
                >
                  Submit Answer
                </button>
              ) : (
                <div className="space-y-6 pt-4 border-t border-slate-200 dark:border-slate-800 animate-in fade-in">
                  <div className="space-y-2">
                    <h3 className="text-xs font-semibold uppercase text-teal-600 dark:text-teal-400 tracking-wider">Explanation</h3>
                    <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed bg-teal-50/50 dark:bg-teal-950/20 p-4 rounded-xl border border-teal-100 dark:border-teal-900/30">
                      {currentQ.explanation}
                    </p>
                  </div>

                  <div className="space-y-2">
                    <h3 className="text-xs font-semibold uppercase text-slate-500 dark:text-slate-400 tracking-wider">Educational Objective</h3>
                    <div className="p-4 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-900 dark:text-white">
                      {currentQ.educationalObjective}
                    </div>
                  </div>

                  <button
                    onClick={handleReset}
                    className="px-6 py-2.5 bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200 rounded-xl font-medium text-sm hover:opacity-90 transition-opacity"
                  >
                    Try Again / Reset
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
