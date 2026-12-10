import React, { useState } from "react";
import { Sparkles, Brain, CheckCircle2, AlertCircle, RefreshCw, BookmarkPlus, Award } from "lucide-react";
import type { Flashcard } from "../types";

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

  const handleGenerate = () => {
    setIsGenerating(true);
    setTimeout(() => {
      const newVignette: GeneratedVignette = {
        id: `vig_${Date.now()}`,
        specialty,
        vignette: `A 45-year-old female presents with progressive fatigue, symmetrical polyarthralgia involving MCP and PIP joints of both hands, and morning stiffness lasting over 90 minutes for the past 3 months. Laboratory tests show positive anti-cyclic citrullinated peptide (anti-CCP) antibodies and elevated ESR.`,
        options: [
          "A) Osteoarthritis",
          "B) Rheumatoid Arthritis",
          "C) Systemic Lupus Erythematosus",
          "D) Psoriatic Arthritis"
        ],
        correctIndex: 1,
        explanation: "Symmetrical MCP and PIP joint involvement, morning stiffness > 1 hour, and positive anti-CCP antibodies (highly specific) establish the diagnosis of Rheumatoid Arthritis.",
        pearl: "Anti-CCP antibodies have a specificity of ~95% for Rheumatoid Arthritis and often appear years before joint erosions."
      };
      setVignettes([newVignette, ...vignettes]);
      setIsGenerating(false);
    }, 1200);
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
    <div className="max-w-6xl mx-auto p-6 space-y-8 animate-fadeIn">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[var(--border-color)] pb-6">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium bg-[var(--color-accent-soft)] text-[var(--color-accent)] mb-2">
            <Sparkles className="w-3.5 h-3.5" />
            <span>AI Clinical Vignette Studio</span>
          </div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">USMLE & Board Clinical Case Generator</h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">Generate high-yield clinical vignettes with differential diagnosis breakdowns & instant recall saving.</p>
        </div>
        <div className="flex items-center gap-3">
          <select
            value={specialty}
            onChange={e => setSpecialty(e.target.value)}
            className="px-3 py-2 rounded-xl bg-[var(--surface-color)] border border-[var(--border-color)] text-sm font-medium text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)]"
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
            onClick={handleGenerate}
            disabled={isGenerating}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--color-accent)] text-white font-medium shadow-sm hover:opacity-95 transition cursor-pointer disabled:opacity-60"
          >
            {isGenerating ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            <span>{isGenerating ? "Synthesizing..." : "Generate Vignette"}</span>
          </button>
        </div>
      </div>

      {/* Vignettes Feed */}
      <div className="space-y-6">
        {vignettes.map((vig, idx) => {
          const userAns = selectedAnswers[vig.id];
          const isRevealed = revealed[vig.id];
          const isSaved = savedStatus[vig.id];

          return (
            <div key={vig.id} className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-color)] p-6 shadow-sm space-y-5">
              <div className="flex items-center justify-between border-b border-[var(--border-color)] pb-3">
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-md text-xs font-semibold bg-[var(--color-accent-soft)] text-[var(--color-accent)]">
                    Case #{vignettes.length - idx}
                  </span>
                  <span className="text-xs font-medium text-[var(--text-secondary)]">{vig.specialty}</span>
                </div>
                <button
                  type="button"
                  onClick={() => handleSaveCard(vig)}
                  disabled={isSaved}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                    isSaved
                      ? "bg-emerald-500/10 text-emerald-600 border border-emerald-500/30"
                      : "bg-[var(--surface-hover)] text-[var(--text-primary)] hover:border-[var(--color-accent)]"
                  }`}
                >
                  {isSaved ? <CheckCircle2 className="w-3.5 h-3.5" /> : <BookmarkPlus className="w-3.5 h-3.5" />}
                  <span>{isSaved ? "Saved to Active Recall" : "Save to Recall"}</span>
                </button>
              </div>

              <p className="text-base text-[var(--text-primary)] leading-relaxed font-serif">{vig.vignette}</p>

              <div className="space-y-2.5 pt-2">
                {vig.options.map((opt, optIdx) => {
                  let btnStyle = "border-[var(--border-color)] bg-[var(--surface-hover)] text-[var(--text-primary)]";
                  if (isRevealed) {
                    if (optIdx === vig.correctIndex) {
                      btnStyle = "border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-semibold";
                    } else if (userAns === optIdx) {
                      btnStyle = "border-rose-500 bg-rose-500/10 text-rose-700 dark:text-rose-300 font-semibold";
                    }
                  } else if (userAns === optIdx) {
                    btnStyle = "border-[var(--color-accent)] bg-[var(--color-accent-soft)] text-[var(--color-accent)]";
                  }

                  return (
                    <button
                      key={optIdx}
                      type="button"
                      onClick={() => handleSelectAnswer(vig.id, optIdx)}
                      className={`w-full text-left px-4 py-3 rounded-xl border text-sm transition cursor-pointer flex items-center justify-between ${btnStyle}`}
                    >
                      <span>{opt}</span>
                      {isRevealed && optIdx === vig.correctIndex && (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 ml-2" />
                      )}
                    </button>
                  );
                })}
              </div>

              {isRevealed && (
                <div className="rounded-xl border border-[var(--color-accent)]/30 bg-[var(--color-accent-soft)]/40 p-4 space-y-3 mt-4 animate-fadeIn">
                  <div className="flex items-center gap-2 text-xs font-bold text-[var(--color-accent)] uppercase tracking-wider">
                    <Brain className="w-4 h-4" />
                    <span>Expert Rationale & Clinical Pearl</span>
                  </div>
                  <p className="text-sm text-[var(--text-primary)] leading-relaxed">{vig.explanation}</p>
                  <div className="pt-2 border-t border-[var(--color-accent)]/20 text-xs font-medium text-[var(--text-secondary)]">
                    <span className="font-bold text-[var(--color-accent)]">High-Yield Pearl:</span> {vig.pearl}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
