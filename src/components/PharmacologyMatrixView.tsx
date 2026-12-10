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
    <div className="max-w-6xl mx-auto p-6 space-y-8 animate-fadeIn">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[var(--border-color)] pb-6">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium bg-[var(--color-accent-soft)] text-[var(--color-accent)] mb-2">
            <Pill className="w-3.5 h-3.5" />
            <span>Clinical Pharmacology & Therapeutics</span>
          </div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">Pharmacology & Drug Interactions Matrix</h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">Explore high-yield drug classes, mechanisms of action, side effects, and save clinical flashcards.</p>
        </div>
        <div className="relative">
          <Search className="absolute left-3.5 top-3 w-4 h-4 text-[var(--text-secondary)]" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search drug class or example..."
            className="w-full md:w-72 pl-10 pr-4 py-2.5 rounded-xl bg-[var(--surface-color)] border border-[var(--border-color)] text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)]"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* List */}
        <div className="space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">Drug Classes ({filtered.length})</h3>
          {filtered.map(drug => (
            <div
              key={drug.id}
              onClick={() => setSelectedDrug(drug)}
              className={`p-4 rounded-2xl border cursor-pointer transition space-y-2 ${
                selectedDrug.id === drug.id
                  ? "border-[var(--color-accent)] bg-[var(--color-accent-soft)]/30 shadow-sm"
                  : "border-[var(--border-color)] bg-[var(--surface-color)] hover:border-[var(--color-accent)]/50"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold px-2 py-0.5 rounded bg-[var(--surface-hover)] text-[var(--text-primary)]">
                  {drug.examples[0]}
                </span>
                <span className="text-xs text-[var(--text-secondary)]">{drug.examples.length} agents</span>
              </div>
              <h4 className="font-bold text-sm text-[var(--text-primary)]">{drug.className}</h4>
            </div>
          ))}
        </div>

        {/* Detail */}
        <div className="lg:col-span-2 rounded-2xl border border-[var(--border-color)] bg-[var(--surface-color)] p-6 shadow-sm space-y-6">
          <div className="flex items-center justify-between border-b border-[var(--border-color)] pb-4">
            <div>
              <h2 className="text-xl font-bold text-[var(--text-primary)]">{selectedDrug.className}</h2>
              <p className="text-xs font-medium text-[var(--text-secondary)] mt-1">Examples: {selectedDrug.examples.join(", ")}</p>
            </div>
            <button
              type="button"
              onClick={() => handleSaveCard(selectedDrug)}
              disabled={savedStatus[selectedDrug.id]}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium transition cursor-pointer ${
                savedStatus[selectedDrug.id]
                  ? "bg-emerald-500/10 text-emerald-600 border border-emerald-500/30"
                  : "bg-[var(--surface-hover)] text-[var(--text-primary)] hover:border-[var(--color-accent)]"
              }`}
            >
              {savedStatus[selectedDrug.id] ? <CheckCircle2 className="w-4 h-4" /> : <BookmarkPlus className="w-4 h-4" />}
              <span>{savedStatus[selectedDrug.id] ? "Saved to Recall" : "Save Flashcard"}</span>
            </button>
          </div>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">Mechanism of Action</h3>
              <p className="text-sm text-[var(--text-primary)] font-serif leading-relaxed">{selectedDrug.mechanism}</p>
            </div>

            <div className="space-y-1.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">Primary Indications</h3>
              <div className="flex flex-wrap gap-1.5">
                {selectedDrug.indications.map((ind, i) => (
                  <span key={i} className="px-3 py-1 rounded-full text-xs font-medium bg-[var(--surface-hover)] border border-[var(--border-color)] text-[var(--text-primary)]">
                    {ind}
                  </span>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-rose-600">Major Side Effects</h3>
              <ul className="list-disc list-inside text-sm text-[var(--text-primary)] space-y-1">
                {selectedDrug.sideEffects.map((se, i) => (
                  <li key={i}>{se}</li>
                ))}
              </ul>
            </div>

            <div className="space-y-1.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-amber-600">Contraindications</h3>
              <ul className="list-disc list-inside text-sm text-[var(--text-primary)] space-y-1">
                {selectedDrug.contraindications.map((ci, i) => (
                  <li key={i}>{ci}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="rounded-xl border border-[var(--color-accent)]/30 bg-[var(--color-accent-soft)]/40 p-4 space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-[var(--color-accent)] uppercase tracking-wider">
              <Sparkles className="w-4 h-4" />
              <span>High-Yield Pharmacology Pearl</span>
            </div>
            <p className="text-sm text-[var(--text-primary)] font-serif leading-relaxed">{selectedDrug.pearl}</p>
          </div>
        </div>
      </div>
    </div>
  );
};
