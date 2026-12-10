import React, { useState } from "react";
import {
  ShieldCheck,
  Pill,
  Activity,
  CheckCircle2,
  BookmarkPlus,
  Sparkles,
  AlertTriangle,
  Clock,
  Search,
} from "lucide-react";

interface InfectionSyndrome {
  id: string;
  name: string;
  severity: "Outpatient / Mild" | "Inpatient / Moderate" | "Severe / ICU";
  commonPathogens: string[];
  firstLineTherapy: string;
  penicillinAllergyAlternative: string;
  duration: string;
  clinicalPearls: string;
}

const INFECTION_SYNDROMES: InfectionSyndrome[] = [
  {
    id: "cap",
    name: "Community-Acquired Pneumonia (CAP)",
    severity: "Inpatient / Moderate",
    commonPathogens: ["Streptococcus pneumoniae", "Mycoplasma pneumoniae", "Haemophilus influenzae", "Legionella pneumophila"],
    firstLineTherapy: "IV Ceftriaxone (1–2g daily) PLUS Oral/IV Azithromycin (500mg daily) OR Oral Amoxicillin-Clavulanate + Clarithromycin",
    penicillinAllergyAlternative: "Respiratory Fluoroquinolone (Levofloxacin 750mg daily or Moxifloxacin 400mg daily)",
    duration: "5 days minimum (provided patient is afebrile for 48 hours and clinically stable)",
    clinicalPearls: "Calculate CURB-65 score: Confusion, Urea > 7 mmol/L, RR ≥ 30, BP < 90/60, Age ≥ 65. Score 0–1 = Outpatient; 2 = Inpatient ward; ≥3 = Consider ICU."
  },
  {
    id: "meningitis",
    name: "Acute Bacterial Meningitis",
    severity: "Severe / ICU",
    commonPathogens: ["Streptococcus pneumoniae", "Neisseria meningitidis", "Listeria monocytogenes (in age >50 or neonates/immunocompromised)"],
    firstLineTherapy: "IV Ceftriaxone (2g Q12H) PLUS IV Vancomycin (15–20 mg/kg Q8–12H) PLUS IV Ampicillin (2g Q4H for Listeria coverage if age >50)",
    penicillinAllergyAlternative: "IV Vancomycin PLUS IV Moxifloxacin PLUS IV Trimethoprim-Sulfamethoxazole (for Listeria)",
    duration: "10–14 days (Pneumococcal); 7 days (Meningococcal); 21 days (Listeria)",
    clinicalPearls: "Administer IV Dexamethasone (10mg) with or just before the first dose of antibiotics to reduce neurological sequelae and sensorineural hearing loss in S. pneumoniae meningitis."
  },
  {
    id: "pyelonephritis",
    name: "Acute Uncomplicated Pyelonephritis",
    severity: "Inpatient / Moderate",
    commonPathogens: ["Escherichia coli (75–95%)", "Klebsiella pneumoniae", "Proteus mirabilis", "Enterococcus faecalis"],
    firstLineTherapy: "IV Ceftriaxone (1g daily) OR Oral Ciprofloxacin (500mg BD for 7 days, if local fluoroquinolone resistance is <10%)",
    penicillinAllergyAlternative: "Oral Ciprofloxacin (500mg BD) or IV Gentamicin (5 mg/kg once daily)",
    duration: "7 days (Ciprofloxacin); 10–14 days (Beta-lactams/Ceftriaxone)",
    clinicalPearls: "Never use Nitrofurantoin or Fosfomycin for pyelonephritis! They do not achieve adequate renal tissue/parenchymal penetration and are only indicated for lower tract cystitis."
  },
  {
    id: "sepsis_hour1",
    name: "Sepsis & Septic Shock (Hour-1 Sepsis Bundle)",
    severity: "Severe / ICU",
    commonPathogens: ["Gram-negative bacilli (E. coli, Klebsiella)", "Staphylococcus aureus", "Streptococci"],
    firstLineTherapy: "Broad-spectrum antipseudomonal beta-lactam (Piperacillin-Tazobactam 4.5g Q6H or Meropenem 1g Q8H) PLUS Vancomycin (if MRSA suspected)",
    penicillinAllergyAlternative: "Meropenem (if non-anaphylactic) OR Ciprofloxacin + Vancomycin + Metronidazole",
    duration: "De-escalate based on 48h blood culture susceptibility; typically 7 days",
    clinicalPearls: "Hour-1 Sepsis Bundle: 1. Measure lactate; 2. Blood cultures BEFORE antibiotics; 3. Administer broad-spectrum antibiotics; 4. Rapid 30 mL/kg crystalloid for hypotension or lactate ≥4; 5. Norepinephrine for MAP <65 mmHg."
  }
];

export const AntimicrobialGuideView: React.FC<{
  onSaveToRecall: (card: {
    front: string;
    back: string;
    clinicalPearl: string;
    highYieldTag: string;
  }) => void;
}> = ({ onSaveToRecall }) => {
  const [selectedSyndrome, setSelectedSyndrome] = useState<InfectionSyndrome>(INFECTION_SYNDROMES[0]);
  const [savedStatus, setSavedStatus] = useState<Record<string, boolean>>({});
  const [search, setSearch] = useState("");

  const filtered = INFECTION_SYNDROMES.filter(
    (s) =>
      s.name.toLowerCase().includes(search.toLowerCase()) ||
      s.commonPathogens.some((p) => p.toLowerCase().includes(search.toLowerCase())) ||
      s.firstLineTherapy.toLowerCase().includes(search.toLowerCase())
  );

  const handleSaveCard = (syn: InfectionSyndrome) => {
    onSaveToRecall({
      front: `[Antimicrobial Stewardship - ${syn.name}]\nWhat are the common pathogens, first-line empiric antibiotics, and pen-allergic alternatives?`,
      back: `• Pathogens: ${syn.commonPathogens.join(", ")}\n• 1st Line: ${syn.firstLineTherapy}\n• Penicillin Allergy: ${syn.penicillinAllergyAlternative}\n• Duration: ${syn.duration}`,
      clinicalPearl: syn.clinicalPearls,
      highYieldTag: "antimicrobial_stewardship",
    });
    setSavedStatus((prev) => ({ ...prev, [syn.id]: true }));
  };

  return (
    <div className="max-w-6xl mx-auto p-4 md:p-6 space-y-6 animate-fadeIn">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[var(--border-color)] pb-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium bg-[var(--color-accent-soft)] text-[var(--color-accent)] mb-1">
            <Pill className="w-3.5 h-3.5" />
            <span>Infectious Diseases & Pharmacology</span>
          </div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">
            Antimicrobial Stewardship & Empiric Compass
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Syndrome-based empiric antibiotic regimens, pathogen spectrum coverage, and Hour-1 sepsis protocols.
          </p>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-2.5 w-4 h-4 text-[var(--text-secondary)]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search syndrome or antibiotic..."
            className="w-full md:w-64 pl-9 pr-3 py-1.5 rounded-xl border border-[var(--border-color)] bg-[var(--surface-color)] text-xs text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)]"
          />
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Syndromes List Sidebar */}
        <div className="lg:col-span-4 space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-2">
            Clinical Infection Syndromes ({filtered.length})
          </h3>
          {filtered.map((syn) => {
            const isSelected = selectedSyndrome.id === syn.id;
            return (
              <div
                key={syn.id}
                onClick={() => setSelectedSyndrome(syn)}
                className={`p-3.5 rounded-2xl border cursor-pointer transition space-y-1 ${
                  isSelected
                    ? "border-[var(--color-accent)] bg-[var(--color-accent-soft)]/30 shadow-sm"
                    : "border-[var(--border-color)] bg-[var(--surface-color)] hover:border-[var(--color-accent)]/50"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-[var(--text-primary)]">{syn.name}</span>
                  <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-[var(--surface-hover)] text-[var(--color-accent)]">
                    {syn.severity}
                  </span>
                </div>
                <p className="text-xs text-[var(--text-secondary)] line-clamp-1">
                  {syn.commonPathogens.slice(0, 2).join(", ")}
                </p>
              </div>
            );
          })}
        </div>

        {/* Selected Syndrome Details */}
        <div className="lg:col-span-8 rounded-2xl border border-[var(--border-color)] bg-[var(--surface-color)] p-6 shadow-sm space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--border-color)] pb-4">
            <div>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[var(--color-accent-soft)] text-[var(--color-accent)]">
                Acquired Infection · {selectedSyndrome.severity}
              </span>
              <h2 className="text-xl font-bold text-[var(--text-primary)] mt-1">
                {selectedSyndrome.name}
              </h2>
            </div>

            <button
              type="button"
              onClick={() => handleSaveCard(selectedSyndrome)}
              disabled={savedStatus[selectedSyndrome.id]}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium transition cursor-pointer shrink-0 ${
                savedStatus[selectedSyndrome.id]
                  ? "bg-emerald-500/10 text-emerald-600 border border-emerald-500/30"
                  : "bg-[var(--surface-hover)] text-[var(--text-primary)] hover:border-[var(--color-accent)]"
              }`}
            >
              {savedStatus[selectedSyndrome.id] ? (
                <CheckCircle2 className="w-4 h-4" />
              ) : (
                <BookmarkPlus className="w-4 h-4" />
              )}
              <span>{savedStatus[selectedSyndrome.id] ? "Saved to Recall" : "Save Antibiotic Card"}</span>
            </button>
          </div>

          {/* Pathogen Spectrum */}
          <div className="space-y-1.5">
            <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
              Predominant Causative Pathogens
            </span>
            <div className="flex flex-wrap gap-1.5">
              {selectedSyndrome.commonPathogens.map((path, idx) => (
                <span
                  key={idx}
                  className="px-3 py-1 rounded-full text-xs font-mono font-medium bg-[var(--surface-hover)] border border-[var(--border-color)] text-[var(--text-primary)]"
                >
                  {path}
                </span>
              ))}
            </div>
          </div>

          {/* First Line Empiric Therapy */}
          <div className="p-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 space-y-1.5">
            <div className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>First-Line Empiric Antimicrobial Regimen</span>
            </div>
            <p className="text-sm font-mono font-bold text-[var(--text-primary)]">
              {selectedSyndrome.firstLineTherapy}
            </p>
            <div className="text-xs text-[var(--text-secondary)] font-sans pt-1">
              <strong>Duration of Therapy:</strong> {selectedSyndrome.duration}
            </div>
          </div>

          {/* Penicillin Allergy Alternative */}
          <div className="p-4 rounded-xl border border-amber-500/30 bg-amber-500/10 space-y-1.5">
            <div className="text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300 flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>Severe Penicillin Allergy Alternative</span>
            </div>
            <p className="text-xs font-mono font-semibold text-[var(--text-primary)]">
              {selectedSyndrome.penicillinAllergyAlternative}
            </p>
          </div>

          {/* Clinical Pearls */}
          <div className="rounded-xl border border-[var(--color-accent)]/30 bg-[var(--color-accent-soft)]/30 p-4 space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-bold text-[var(--color-accent)] uppercase tracking-wider">
              <Sparkles className="w-4 h-4" />
              <span>Infectious Disease Attending Pearl</span>
            </div>
            <p className="text-xs text-[var(--text-primary)] leading-relaxed font-serif">
              {selectedSyndrome.clinicalPearls}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
