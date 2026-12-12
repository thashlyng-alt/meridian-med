import React, { useState } from "react";
import { Pill, Search, BookmarkPlus, CheckCircle2, ShieldAlert, BookOpen, Sparkles } from "lucide-react";
import type { Flashcard } from "../types";

interface DrugClassInfo {
  id: string;
  className: string;
  examples: string[];
  mechanism: string;
  indications: string[];
  sideEffects: string[];
  contraindications: string[];
  pearl: string;
}

const DRUG_DATABASE: DrugClassInfo[] = [
  {
    id: "drug_1",
    className: "ACE Inhibitors (ACE-i)",
    examples: ["Enalapril", "Lisinopril", "Ramipril"],
    mechanism: "Inhibits angiotensin-converting enzyme, preventing conversion of Angiotensin I to Angiotensin II and reducing bradykinin degradation.",
    indications: ["Hypertension", "Heart Failure with Reduced EF", "Diabetic Nephropathy", "Post-Myocardial Infarction"],
    sideEffects: ["Dry persistent cough (due to bradykinin buildup)", "Angioedema", "Hyperkalemia", "Acute kidney injury in bilateral renal artery stenosis"],
    contraindications: ["Pregnancy (Teratogenic)", "History of ACE-i induced angioedema", "Bilateral renal artery stenosis"],
    pearl: "Always monitor serum creatinine and potassium 1-2 weeks after initiating ACE inhibitors or increasing the dose."
  },
  {
    id: "drug_2",
    className: "Beta-Blockers (Cardioselective)",
    examples: ["Metoprolol", "Atenolol", "Bisoprolol"],
    mechanism: "Competitive antagonism of beta-1 adrenergic receptors in the heart, reducing heart rate, contractility, and myocardial oxygen demand.",
    indications: ["Hypertension", "Heart Failure (stable)", "Ischemic Heart Disease / Angina", "Rate control in Atrial Fibrillation"],
    sideEffects: ["Bradycardia", "Hypotension", "Fatigue", "Masking of hypoglycemia symptoms in diabetes"],
    contraindications: ["Decompensated heart failure", "Cardiogenic shock", "2nd or 3rd degree AV block", "Severe asthma/bronchospasm"],
    pearl: "Never abruptly discontinue beta-blockers due to the risk of rebound tachycardia and severe myocardial ischemia."
  },
  {
    id: "drug_3",
    className: "High-Intensity Statins",
    examples: ["Atorvastatin (40-80mg)", "Rosuvastatin (20-40mg)"],
    mechanism: "Inhibits HMG-CoA reductase, the rate-limiting enzyme in hepatic cholesterol synthesis, upregulating LDL receptors.",
    indications: ["Primary & Secondary Atherosclerotic Cardiovascular Disease (ASCVD) prevention", "Familial Hypercholesterolemia"],
    sideEffects: ["Myalgia & myopathy", "Elevated transaminases (hepatotoxicity)", "New-onset diabetes mellitus"],
    contraindications: ["Active liver disease", "Pregnancy and breastfeeding"],
    pearl: "Routine routine liver enzyme monitoring is no longer mandatory unless clinical symptoms of hepatotoxicity arise."
  }
];

export const PharmacologyMatrixView: React.FC<{
  onSaveToRecall: (card: { front: string; back: string; clinicalPearl: string; highYieldTag: string }) => void;
}> = ({ onSaveToRecall }) => {
  const [search, setSearch] = useState("");
  const [selectedDrug, setSelectedDrug] = useState<DrugClassInfo>(DRUG_DATABASE[0]);
  const [savedStatus, setSavedStatus] = useState<Record<string, boolean>>({});

  const filtered = DRUG_DATABASE.filter(d =>
    d.className.toLowerCase().includes(search.toLowerCase()) ||
    d.examples.some(ex => ex.toLowerCase().includes(search.toLowerCase()))
  );

  const handleSaveCard = (drug: DrugClassInfo) => {
    onSaveToRecall({
      front: `[Pharmacology] What is the mechanism, major side effects, and contraindications of ${drug.className}?`,
      back: `Mechanism: ${drug.mechanism}\n\nSide Effects: ${drug.sideEffects.join(", ")}\n\nContraindications: ${drug.contraindications.join(", ")}`,
      clinicalPearl: drug.pearl,
      highYieldTag: "pharmacology",
    });
    setSavedStatus(prev => ({ ...prev, [drug.id]: true }));
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 space-y-5 animate-fadeIn">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[var(--border-dim)] pb-4">
        <div>
          <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--color-accent)] mb-1">
            <Pill className="w-3.5 h-3.5" />
            <span>Clinical Pharmacology &amp; Therapeutics</span>
          </div>
          <h1 className="font-display text-xl sm:text-2xl font-semibold text-[var(--text-primary)]">
            Pharmacology &amp; Drug Interactions Matrix
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-0.5">
            Explore high-yield drug classes, mechanisms of action, side effects, and save clinical flashcards.
          </p>
        </div>
        <div className="relative">
          <Search className="absolute left-3.5 top-3 w-4 h-4 text-[var(--text-muted)]" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search drug class or example..."
            className="w-full md:w-72 pl-10 pr-4 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-dim)] text-xs sm:text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)]"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* List */}
        <div className="space-y-2.5">
          <h3 className="text-xs font-semibold text-[var(--text-muted)] tabular-nums">Drug Classes ({filtered.length})</h3>
          {filtered.map(drug => (
            <div
              key={drug.id}
              onClick={() => setSelectedDrug(drug)}
              className={`p-3.5 rounded-xl border cursor-pointer transition space-y-1.5 ${
                selectedDrug.id === drug.id
                  ? "border-[var(--color-accent)] bg-[var(--color-accent-soft)]/35"
                  : "border-[var(--border-dim)] bg-[var(--bg-surface)] hover:border-[var(--color-accent)]/50"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium px-2 py-0.5 rounded-md bg-[var(--bg-elevated)] border border-[var(--border-dim)] text-[var(--text-primary)]">
                  {drug.examples[0]}
                </span>
                <span className="text-xs text-[var(--text-muted)] tabular-nums">{drug.examples.length} agents</span>
              </div>
              <h4 className="font-semibold text-sm text-[var(--text-primary)]">{drug.className}</h4>
            </div>
          ))}
        </div>

        {/* Detail */}
        <div className="lg:col-span-2 rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--border-dim)] pb-4">
            <div>
              <h2 className="font-display text-xl font-semibold text-[var(--text-primary)]">{selectedDrug.className}</h2>
              <p className="text-xs font-medium text-[var(--text-muted)] mt-0.5">Examples: {selectedDrug.examples.join(", ")}</p>
            </div>
            <button
              type="button"
              onClick={() => handleSaveCard(selectedDrug)}
              disabled={savedStatus[selectedDrug.id]}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium border transition cursor-pointer whitespace-nowrap shrink-0 ${
                savedStatus[selectedDrug.id]
                  ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/30"
                  : "bg-[var(--bg-elevated)] border-[var(--border-dim)] text-[var(--text-primary)] hover:border-[var(--color-accent)]"
              }`}
            >
              {savedStatus[selectedDrug.id] ? <CheckCircle2 className="w-4 h-4" /> : <BookmarkPlus className="w-4 h-4" />}
              <span>{savedStatus[selectedDrug.id] ? "Saved to Recall" : "Save Flashcard"}</span>
            </button>
          </div>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <h3 className="text-xs font-semibold text-[var(--text-muted)]">Mechanism of Action</h3>
              <p className="text-xs sm:text-sm text-[var(--text-primary)] leading-relaxed">{selectedDrug.mechanism}</p>
            </div>

            <div className="space-y-1.5">
              <h3 className="text-xs font-semibold text-[var(--text-muted)]">Primary Indications</h3>
              <div className="flex flex-wrap gap-1.5">
                {selectedDrug.indications.map((ind, i) => (
                  <span key={i} className="px-2.5 py-1 rounded-md text-xs font-medium bg-[var(--bg-elevated)] border border-[var(--border-dim)] text-[var(--text-primary)]">
                    {ind}
                  </span>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <h3 className="text-xs font-semibold text-rose-600 dark:text-rose-400">Major Side Effects</h3>
              <ul className="list-disc list-inside text-xs sm:text-sm text-[var(--text-primary)] space-y-1">
                {selectedDrug.sideEffects.map((se, i) => (
                  <li key={i}>{se}</li>
                ))}
              </ul>
            </div>

            <div className="space-y-1.5">
              <h3 className="text-xs font-semibold text-amber-600 dark:text-amber-400">Contraindications</h3>
              <ul className="list-disc list-inside text-xs sm:text-sm text-[var(--text-primary)] space-y-1">
                {selectedDrug.contraindications.map((ci, i) => (
                  <li key={i}>{ci}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="rounded-xl border border-[var(--color-accent)]/30 bg-[var(--color-accent-soft)]/35 p-4 space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--color-accent)]">
              <Sparkles className="w-4 h-4" />
              <span>High-Yield Pharmacology Pearl</span>
            </div>
            <p className="text-xs sm:text-sm text-[var(--text-primary)] leading-relaxed">{selectedDrug.pearl}</p>
          </div>
        </div>
      </div>
    </div>
  );
};
