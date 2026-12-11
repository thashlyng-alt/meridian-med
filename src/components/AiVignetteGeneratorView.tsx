import React, { useState } from "react";
import { Sparkles, Brain, CheckCircle2, AlertCircle, RefreshCw, BookmarkPlus, Award, Loader2 } from "lucide-react";

interface GeneratedVignette {
  id: string;
  specialty: string;
  vignette: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  pearl: string;
}

const SAMPLE_GENERATED_BANK: GeneratedVignette[] = [
  {
    id: "vig_1",
    specialty: "Internal Medicine & Cardiology",
    vignette: "A 58-year-old male presents to the emergency department with acute-onset tearing chest pain radiating to the back. He has a 15-year history of poorly controlled hypertension. On physical examination, blood pressure is 185/110 mmHg in the right arm and 140/85 mmHg in the left arm. A early diastolic murmur is heard along the right sternal border. Chest radiograph demonstrates widened mediastinum.",
    options: [
      "A) Acute Anterior ST-Elevation Myocardial Infarction",
      "B) Acute Type A Aortic Dissection",
      "C) Pulmonary Thromboembolism",
      "D) Acute Esophageal Rupture (Boerhaave Syndrome)"
    ],
    correctIndex: 1,
    explanation: "The clinical presentation of tearing chest pain radiating to the back, asymmetric blood pressures between arms (>20 mmHg difference), new diastolic murmur of aortic regurgitation, and widened mediastinum on chest X-ray are classic for Stanford Type A Aortic Dissection. Immediate surgical consultation and strict blood pressure/heart rate control (beta-blockers first, then vasodilators) are life-saving.",
    pearl: "Always check bilateral arm blood pressures in suspected acute aortic syndromes. Never start vasodilators before rate control (beta-blockers) to prevent reflex tachycardia worsening shear stress."
  },
  {
    id: "vig_2",
    specialty: "Pediatrics & Pulmonology",
    vignette: "A 3-year-old child is brought by parents with acute onset of barking cough, inspiratory stridor, and low-grade fever that began last evening. The symptoms are worse at night. On examination, the child is alert with no drooling, mild tachypnea, and inspiratory stridor at rest. Neck radiograph reveals subglottic tracheal narrowing ('steeple sign').",
    options: [
      "A) Acute Epiglottitis",
      "B) Croup (Laryngotracheobronchitis)",
      "C) Foreign Body Aspiration",
      "D) Bacterial Tracheitis"
    ],
    correctIndex: 1,
    explanation: "Barking cough, inspiratory stridor, low-grade fever, and the characteristic 'steeple sign' on AP neck radiography are pathognomonic for Croup (viral laryngotracheobronchitis, most commonly parainfluenza virus). Epiglottitis presents with toxic appearance, drooling, and thumbprint sign.",
    pearl: "Croup responds rapidly to a single dose of oral dexamethasone and nebulized epinephrine if stridor is present at rest."
  }
];

export const AiVignetteGeneratorView: React.FC<{
  onSaveToRecall: (card: { front: string; back: string; clinicalPearl: string; highYieldTag: string }) => void;
}> = ({ onSaveToRecall }) => {
  const [specialty, setSpecialty] = useState("Cardiology");
  const [difficulty, setDifficulty] = useState<"high_yield" | "expert">("high_yield");
  const [isGenerating, setIsGenerating] = useState(false);
  const [vignettes, setVignettes] = useState<GeneratedVignette[]>(SAMPLE_GENERATED_BANK);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});
  const [savedStatus, setSavedStatus] = useState<Record<string, boolean>>({});
  const [genError, setGenError] = useState<string | null>(null);

  const handleGenerate = async () => {
    setIsGenerating(true);
    setGenError(null);
    try {
      const resp = await fetch("/api/ai/quiz-lab", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic: `${specialty} Clinical Vignette`,
          questionCount: 1,
          difficulty,
          track: "uct_clinical",
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || "Failed to generate AI vignette.");
      }
      const q = data.questions?.[0];
      if (q) {
        const newVignette: GeneratedVignette = {
          id: `vig_${Date.now()}`,
          specialty,
          vignette: q.stem,
          options: q.options,
          correctIndex: q.correctIndex,
          explanation: q.explanation,
          pearl: q.clinicalPearl,
        };
        setVignettes([newVignette, ...vignettes]);
      } else {
        throw new Error("No vignette returned from AI.");
      }
    } catch (err) {
      setGenError(err instanceof Error ? err.message : "Failed to generate vignette.");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSelectAnswer = (vignetteId: string, optionIndex: number) => {
    setSelectedAnswers(prev => ({ ...prev, [vignetteId]: optionIndex }));
    setRevealed(prev => ({ ...prev, [vignetteId]: true }));
  };

  const handleSaveCard = (vig: GeneratedVignette) => {
    onSaveToRecall({
      front: `[AI Vignette - ${vig.specialty}] ${vig.vignette.slice(0, 160)}...`,
      back: `Correct Answer: ${vig.options[vig.correctIndex]}\n\nRationale: ${vig.explanation}`,
      clinicalPearl: vig.pearl,
      highYieldTag: "board_review",
    });
    setSavedStatus(prev => ({ ...prev, [vig.id]: true }));
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 py-6 space-y-8 animate-fadeIn">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[var(--border-dim)] pb-6">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium bg-[var(--color-accent-soft)] text-[var(--color-accent)] mb-2">
            <Sparkles className="w-3.5 h-3.5" />
            <span>AI Clinical Vignette Studio</span>
          </div>
          <h1 className="font-display text-2xl font-bold text-[var(--text-primary)]">USMLE &amp; Board Clinical Case Generator</h1>
          <p className="text-sm text-[var(--text-muted)] mt-1">Generate high-yield clinical vignettes with differential diagnosis breakdowns &amp; instant recall saving.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={specialty}
            onChange={e => setSpecialty(e.target.value)}
            className="px-3 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-dim)] text-sm font-medium text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)] cursor-pointer"
          >
            <option value="Cardiology">Cardiology</option>
            <option value="Pulmonology">Pulmonology</option>
            <option value="Rheumatology">Rheumatology</option>
            <option value="Neurology">Neurology</option>
            <option value="Infectious Disease">Infectious Disease</option>
            <option value="OBGYN">OBGYN</option>
          </select>
          <button
            type="button"
            disabled={isGenerating}
            onClick={handleGenerate}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--color-accent)] text-white text-sm font-semibold hover:brightness-110 transition disabled:opacity-60 cursor-pointer"
          >
            {isGenerating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            {isGenerating ? "Generating Vignette..." : "Generate New Vignette"}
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
            <div key={vig.id} className="rounded-3xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-6 md:p-8 space-y-5 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--border-dim)]">
                <span className="text-xs font-semibold px-3 py-1 rounded-full bg-[var(--color-accent-soft)] text-[var(--color-accent)]">
                  {vig.specialty}
                </span>
                <button
                  type="button"
                  disabled={isSaved}
                  onClick={() => handleSaveCard(vig)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-xs font-medium text-[var(--text-primary)] hover:border-[var(--color-accent)] transition cursor-pointer disabled:opacity-60"
                >
                  <BookmarkPlus className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                  {isSaved ? "Saved to Recall Deck" : "Save to Recall"}
                </button>
              </div>

              <p className="text-sm md:text-base font-serif text-[var(--text-primary)] leading-relaxed">
                {vig.vignette}
              </p>

              <div className="space-y-2 pt-2">
                <p className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Select Best Answer:</p>
                <div className="grid grid-cols-1 gap-2">
                  {vig.options.map((opt, optIdx) => {
                    let btnStyle = "bg-[var(--bg-elevated)] border-[var(--border-dim)] text-[var(--text-primary)] hover:border-[var(--color-accent)]/50";
                    if (isRevealed) {
                      if (optIdx === vig.correctIndex) {
                        btnStyle = "bg-emerald-500/15 border-emerald-500 text-emerald-800 dark:text-emerald-200 font-semibold";
                      } else if (chosen === optIdx) {
                        btnStyle = "bg-rose-500/15 border-rose-500 text-rose-800 dark:text-rose-200";
                      }
                    }
                    return (
                      <button
                        key={optIdx}
                        type="button"
                        onClick={() => !isRevealed && handleSelectAnswer(vig.id, optIdx)}
                        className={`w-full text-left p-3.5 rounded-2xl border text-xs md:text-sm transition cursor-pointer flex items-center justify-between gap-3 ${btnStyle}`}
                      >
                        <span>{opt}</span>
                        {isRevealed && optIdx === vig.correctIndex && (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {isRevealed && (
                <div className="rounded-2xl border border-[var(--color-accent)]/30 bg-[var(--color-accent-soft)]/20 p-5 space-y-3 animate-in fade-in duration-200">
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-[var(--color-accent)]">Clinical Rationale &amp; Explanation</p>
                    <p className="text-xs md:text-sm text-[var(--text-primary)] leading-relaxed">{vig.explanation}</p>
                  </div>
                  {vig.pearl && (
                    <div className="pt-2 border-t border-[var(--color-accent)]/20 space-y-1">
                      <p className="text-xs font-semibold text-amber-700 dark:text-amber-300">High-Yield Board Pearl</p>
                      <p className="text-xs md:text-sm text-[var(--text-primary)] leading-relaxed">{vig.pearl}</p>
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
