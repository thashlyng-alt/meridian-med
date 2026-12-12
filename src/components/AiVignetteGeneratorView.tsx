import React, { useMemo, useState } from "react";
import { Sparkles, CheckCircle2, BookmarkPlus, Loader2, XCircle } from "lucide-react";

interface GeneratedVignette {
  id: string;
  specialty: string;
  difficultyLabel: string;
  vignette: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  pearl: string;
}

const SPECIALTY_OPTIONS = [
  "Cardiology",
  "Pulmonology",
  "Neurology",
  "Nephrology & Electrolytes",
  "Infectious Disease",
  "Gastroenterology",
  "Endocrinology",
  "Rheumatology",
  "OBGYN",
  "Paediatrics",
];

const SAMPLE_GENERATED_BANK: GeneratedVignette[] = [
  {
    id: "vig_1",
    specialty: "Internal Medicine & Cardiology",
    difficultyLabel: "High-Yield",
    vignette:
      "A 58-year-old male presents to the emergency department with acute-onset tearing chest pain radiating to the back. He has a 15-year history of poorly controlled hypertension. On physical examination, blood pressure is 185/110 mmHg in the right arm and 140/85 mmHg in the left arm. An early diastolic murmur is heard along the right sternal border. Chest radiograph demonstrates a widened mediastinum.",
    options: [
      "A) Acute Anterior ST-Elevation Myocardial Infarction",
      "B) Acute Type A Aortic Dissection",
      "C) Pulmonary Thromboembolism",
      "D) Acute Esophageal Rupture (Boerhaave Syndrome)",
    ],
    correctIndex: 1,
    explanation:
      "The clinical presentation of tearing chest pain radiating to the back, asymmetric blood pressures between arms (>20 mmHg difference), new diastolic murmur of aortic regurgitation, and widened mediastinum on chest X-ray are classic for Stanford Type A Aortic Dissection. Immediate surgical consultation and strict blood pressure and heart rate control (beta-blockers first, then vasodilators) are life-saving.",
    pearl:
      "Always check bilateral arm blood pressures in suspected acute aortic syndromes. Never start vasodilators before rate control (beta-blockers) to prevent reflex tachycardia worsening shear stress.",
  },
  {
    id: "vig_2",
    specialty: "Paediatrics & Pulmonology",
    difficultyLabel: "High-Yield",
    vignette:
      "A 3-year-old child is brought by parents with acute onset of barking cough, inspiratory stridor, and low-grade fever that began last evening. The symptoms are worse at night. On examination, the child is alert with no drooling, mild tachypnea, and inspiratory stridor at rest. Neck radiograph reveals subglottic tracheal narrowing ('steeple sign').",
    options: [
      "A) Acute Epiglottitis",
      "B) Croup (Laryngotracheobronchitis)",
      "C) Foreign Body Aspiration",
      "D) Bacterial Tracheitis",
    ],
    correctIndex: 1,
    explanation:
      "Barking cough, inspiratory stridor, low-grade fever, and the characteristic 'steeple sign' on AP neck radiography are pathognomonic for Croup (viral laryngotracheobronchitis, most commonly parainfluenza virus). Epiglottitis presents with toxic appearance, drooling, and thumbprint sign.",
    pearl:
      "Croup responds rapidly to a single dose of oral dexamethasone and nebulized epinephrine if stridor is present at rest.",
  },
];

export const AiVignetteGeneratorView: React.FC<{
  onSaveToRecall: (card: {
    front: string;
    back: string;
    clinicalPearl: string;
    highYieldTag: string;
  }) => void;
}> = ({ onSaveToRecall }) => {
  const [specialty, setSpecialty] = useState("Cardiology");
  const [difficulty, setDifficulty] = useState<"high_yield" | "expert">("high_yield");
  const [customFocus, setCustomFocus] = useState("");
  const [batchCount, setBatchCount] = useState<1 | 3>(1);
  const [isGenerating, setIsGenerating] = useState(false);
  const [vignettes, setVignettes] = useState<GeneratedVignette[]>(SAMPLE_GENERATED_BANK);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});
  const [savedStatus, setSavedStatus] = useState<Record<string, boolean>>({});
  const [genError, setGenError] = useState<string | null>(null);

  const stats = useMemo(() => {
    const answeredIds = Object.keys(revealed).filter((id) => revealed[id]);
    const correctCount = answeredIds.filter((id) => {
      const vig = vignettes.find((v) => v.id === id);
      return vig && selectedAnswers[id] === vig.correctIndex;
    }).length;
    return {
      answered: answeredIds.length,
      correct: correctCount,
      total: vignettes.length,
    };
  }, [revealed, selectedAnswers, vignettes]);

  const handleGenerate = async () => {
    setIsGenerating(true);
    setGenError(null);
    const trimmedFocus = customFocus.trim();
    const requestTopic = trimmedFocus
      ? `${specialty} Clinical Vignette — Focus: ${trimmedFocus}`
      : `${specialty} Clinical Vignette`;

    try {
      const resp = await fetch("/api/ai/quiz-lab", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic: requestTopic,
          questionCount: batchCount,
          difficulty,
          track: "uct_clinical",
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || "Failed to generate AI vignette.");
      }

      const questions = Array.isArray(data.questions) ? data.questions : [];
      if (questions.length === 0) {
        throw new Error("No vignette returned from AI.");
      }

      const stamp = Date.now();
      const newVignettes: GeneratedVignette[] = questions.map((q: any, idx: number) => ({
        id: `vig_${stamp}_${idx}`,
        specialty: q.topicTag ? `${specialty} · ${q.topicTag}` : specialty,
        difficultyLabel: difficulty === "expert" ? "Expert Board" : "High-Yield",
        vignette: q.stem,
        options: Array.isArray(q.options) ? q.options : [],
        correctIndex: typeof q.correctIndex === "number" ? q.correctIndex : 0,
        explanation: q.explanation || "",
        pearl: q.clinicalPearl || "",
      }));

      setVignettes((prev) => [...newVignettes, ...prev]);
    } catch (err) {
      setGenError(err instanceof Error ? err.message : "Failed to generate vignette.");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSelectAnswer = (vignetteId: string, optionIndex: number) => {
    setSelectedAnswers((prev) => ({ ...prev, [vignetteId]: optionIndex }));
    setRevealed((prev) => ({ ...prev, [vignetteId]: true }));
  };

  const handleSaveCard = (vig: GeneratedVignette) => {
    onSaveToRecall({
      front: `[Vignette · ${vig.specialty}] ${vig.vignette.slice(0, 180)}${vig.vignette.length > 180 ? "..." : ""}`,
      back: `Correct Answer: ${vig.options[vig.correctIndex]}\n\nRationale: ${vig.explanation}`,
      clinicalPearl: vig.pearl,
      highYieldTag: "board_review",
    });
    setSavedStatus((prev) => ({ ...prev, [vig.id]: true }));
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 py-6 space-y-8 animate-fadeIn">
      {/* Header */}
      <div className="space-y-4 border-b border-[var(--border-dim)] pb-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--color-accent)]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Clinical Vignette Studio</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[var(--text-primary)]">
              USMLE &amp; Board Clinical Case Generator
            </h1>
            <p className="text-sm text-[var(--text-muted)]">
              Generate high-yield or expert-level single-best-answer vignettes with rationales and one-click Recall saving.
            </p>
          </div>

          <div className="text-xs font-mono tabular-nums text-[var(--text-muted)] whitespace-nowrap shrink-0">
            {stats.total} cases · {stats.answered} answered · {stats.correct} correct
          </div>
        </div>

        {/* Generation Controls */}
        <div className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-4 flex flex-wrap items-center gap-3">
          <select
            aria-label="Clinical specialty"
            value={specialty}
            onChange={(e) => setSpecialty(e.target.value)}
            className="px-3 py-2 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-dim)] text-sm font-medium text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)] cursor-pointer"
          >
            {SPECIALTY_OPTIONS.map((sp) => (
              <option key={sp} value={sp}>
                {sp}
              </option>
            ))}
          </select>

          <input
            type="text"
            value={customFocus}
            onChange={(e) => setCustomFocus(e.target.value)}
            placeholder="Optional focus (e.g., Hyponatraemia, DKA, STEMI)..."
            className="flex-1 min-w-[200px] px-3.5 py-2 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-dim)] text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)]"
          />

          {/* Difficulty segmented control */}
          <div className="inline-flex items-center p-1 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] shrink-0">
            <button
              type="button"
              onClick={() => setDifficulty("high_yield")}
              className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                difficulty === "high_yield"
                  ? "bg-[var(--color-accent)] text-white"
                  : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              }`}
            >
              High-Yield
            </button>
            <button
              type="button"
              onClick={() => setDifficulty("expert")}
              className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                difficulty === "expert"
                  ? "bg-[var(--color-accent)] text-white"
                  : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              }`}
            >
              Expert Board
            </button>
          </div>

          {/* Count selector */}
          <div className="inline-flex items-center p-1 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] shrink-0">
            {([1, 3] as const).map((cnt) => (
              <button
                key={cnt}
                type="button"
                onClick={() => setBatchCount(cnt)}
                className={`px-2.5 py-1 rounded-lg text-xs font-mono tabular-nums font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  batchCount === cnt
                    ? "bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-dim)]"
                    : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                }`}
              >
                {cnt} {cnt === 1 ? "Case" : "Cases"}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={isGenerating}
            onClick={handleGenerate}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--color-accent)] text-white text-sm font-semibold hover:brightness-110 transition disabled:opacity-60 cursor-pointer whitespace-nowrap shrink-0"
          >
            {isGenerating ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            {isGenerating
              ? "Generating..."
              : `Generate ${batchCount === 1 ? "Vignette" : "3 Vignettes"}`}
          </button>
        </div>
      </div>

      {genError && (
        <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs">
          {genError}
        </div>
      )}

      {/* Vignettes Feed */}
      <div className="space-y-6">
        {vignettes.map((vig) => {
          const chosen = selectedAnswers[vig.id];
          const isRevealed = revealed[vig.id];
          const isSaved = savedStatus[vig.id];
          return (
            <div
              key={vig.id}
              className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-6 sm:p-8 space-y-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--border-dim)]">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                  <span className="font-semibold text-[var(--color-accent)]">
                    {vig.specialty}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{vig.difficultyLabel}</span>
                </div>

                <button
                  type="button"
                  disabled={isSaved}
                  onClick={() => handleSaveCard(vig)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-xs font-medium text-[var(--text-primary)] hover:border-[var(--color-accent)] transition cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
                >
                  <BookmarkPlus className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                  {isSaved ? "Saved to Recall Deck" : "Save to Recall"}
                </button>
              </div>

              <p className="text-[15px] sm:text-base text-[var(--text-primary)] leading-relaxed">
                {vig.vignette}
              </p>

              <div className="space-y-2.5 pt-1">
                <p className="text-xs font-semibold text-[var(--text-muted)]">
                  Select Single Best Answer
                </p>
                <div className="grid grid-cols-1 gap-2">
                  {vig.options.map((opt, optIdx) => {
                    let btnStyle =
                      "bg-[var(--bg-elevated)] border-[var(--border-dim)] text-[var(--text-primary)] hover:border-[var(--color-accent)]/50";
                    if (isRevealed) {
                      if (optIdx === vig.correctIndex) {
                        btnStyle =
                          "bg-emerald-500/15 border-emerald-500 text-emerald-800 dark:text-emerald-200 font-semibold";
                      } else if (chosen === optIdx) {
                        btnStyle =
                          "bg-rose-500/15 border-rose-500 text-rose-800 dark:text-rose-200";
                      }
                    }
                    return (
                      <button
                        key={optIdx}
                        type="button"
                        onClick={() => !isRevealed && handleSelectAnswer(vig.id, optIdx)}
                        className={`w-full text-left px-4 py-3 rounded-xl border text-xs sm:text-sm transition cursor-pointer flex items-center justify-between gap-3 ${btnStyle}`}
                      >
                        <span>{opt}</span>
                        {isRevealed && optIdx === vig.correctIndex && (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        )}
                        {isRevealed && chosen === optIdx && optIdx !== vig.correctIndex && (
                          <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {isRevealed && (
                <div className="rounded-xl border border-[var(--color-accent)]/30 bg-[var(--color-accent-soft)]/25 p-5 space-y-3">
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-[var(--color-accent)]">
                      Clinical Rationale &amp; Explanation
                    </p>
                    <p className="text-xs sm:text-sm text-[var(--text-primary)] leading-relaxed">
                      {vig.explanation}
                    </p>
                  </div>
                  {vig.pearl && (
                    <div className="pt-2.5 border-t border-[var(--color-accent)]/20 space-y-1">
                      <p className="text-xs font-semibold text-amber-700 dark:text-amber-300">
                        High-Yield Board Pearl
                      </p>
                      <p className="text-xs sm:text-sm text-[var(--text-primary)] leading-relaxed">
                        {vig.pearl}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
