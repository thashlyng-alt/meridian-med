import React, { useState } from "react";
import {
  BookA,
  Search,
  BookmarkPlus,
  CheckCircle2,
  Sparkles,
  Hospital,
  ShieldCheck,
  Stethoscope,
  Copy,
  Check,
} from "lucide-react";

interface LexiconEntry {
  id: string;
  term: string;
  expansion: string;
  category: "Prescriptions & Orders" | "Resuscitation & ED" | "SA Public Sector" | "Surgical & Theater" | "Ward Colloquialisms";
  definition: string;
  internTip: string;
}

const LEXICON_DATABASE: LexiconEntry[] = [
  {
    id: "lex_1",
    term: "NBM",
    expansion: "Nil By Mouth (Nil Per Os / NPO)",
    category: "Prescriptions & Orders",
    definition: "Withholding all oral food and fluid intake. Standard preparation before general anesthesia, gastrointestinal endoscopy, or in suspected bowel obstruction/acute abdomen.",
    internTip: "Always clarify with the surgical registrar whether the patient can take their essential morning cardiac or antihypertensive medications with a sip of water."
  },
  {
    id: "lex_2",
    term: "TTO",
    expansion: "To Take Out (Discharge Medications)",
    category: "Prescriptions & Orders",
    definition: "Hospital discharge prescription issued to patients containing home medications, dosage schedules, and warning precautions.",
    internTip: "Write TTOs the afternoon prior to anticipated discharge to prevent pharmacy bottlenecks and early bed turnaround delays."
  },
  {
    id: "lex_3",
    term: "GXM",
    expansion: "Group and Cross-Match",
    category: "Prescriptions & Orders",
    definition: "Testing recipient blood against prospective donor units for ABO, Rh, and minor red blood cell antibodies to prepare compatible packed red blood cells for imminent transfusion.",
    internTip: "Distinguish from 'Group & Screen' (G&S), which tests the recipient's blood group without reserving actual blood units."
  },
  {
    id: "lex_4",
    term: "EUC / U&E",
    expansion: "Electrolytes, Urea, and Creatinine (Urea & Electrolytes)",
    category: "Prescriptions & Orders",
    definition: "Standard venous chemistry panel measuring serum sodium, potassium, chloride, bicarbonate, urea, and creatinine to evaluate renal function and electrolyte homeostasis.",
    internTip: "Check potassium immediately in any patient presenting with arrhythmias, ECG changes, or diabetic ketoacidosis before starting insulin."
  },
  {
    id: "lex_5",
    term: "ROSC",
    expansion: "Return of Spontaneous Circulation",
    category: "Resuscitation & ED",
    definition: "Resumption of a sustained native cardiac perfusion rhythm and palpable central pulse following cardiac arrest and cardiopulmonary resuscitation (CPR).",
    internTip: "Immediately initiate targeted post-cardiac arrest care: target normoxia (SpO₂ 94–98%), normocapnia (PaCO₂ 35–45), avoid hypotension (MAP ≥ 65 mmHg), and evaluate for emergent coronary angiography."
  },
  {
    id: "lex_6",
    term: "BHT",
    expansion: "Bed Head Ticket",
    category: "SA Public Sector",
    definition: "South African and commonwealth public hospital inpatient folder kept at the patient's bedside or ward station containing nursing vitals charts, doctor progress notes, and treatment sheets.",
    internTip: "Always date, time (24-hour format), and legibly sign all BHT entries with your designation and HPCSA registration number."
  },
  {
    id: "lex_7",
    term: "GeneXpert (Xpert MTB/RIF)",
    expansion: "GeneXpert Mycobacterium Tuberculosis / Rifampicin Resistance",
    category: "SA Public Sector",
    definition: "Cartridge-based nucleic acid amplification test (CBNAAT) providing rapid automated detection of Mycobacterium tuberculosis and rifampicin resistance within 2 hours.",
    internTip: "Send early-morning sputum in patients with cough > 2 weeks, fever, night sweats, or unintentional weight loss. Rifampicin resistance warrants immediate Multi-Drug Resistant (MDR-TB) protocol."
  },
  {
    id: "lex_8",
    term: "EUA",
    expansion: "Examination Under Anesthesia",
    category: "Surgical & Theater",
    definition: "Physical examination of a patient performed in operating theater under general or regional anesthesia to overcome pain, guarding, or sphincter spasm (e.g. pelvic or perianal examinations).",
    internTip: "Essential for accurate staging in pelvic malignancies or inspecting complex perianal fistulae without causing patient distress."
  },
  {
    id: "lex_9",
    term: "Bounceback",
    expansion: "Unscheduled Early Readmission",
    category: "Ward Colloquialisms",
    definition: "A patient discharged from the emergency department or ward who unexpectedly returns with decompensated symptoms within 48–72 hours.",
    internTip: "Treat all bouncebacks with a high index of suspicion. Do not assume the initial diagnosis was correct; re-examine from first principles."
  },
  {
    id: "lex_10",
    term: "Turfing",
    expansion: "Inter-specialty Patient Transfer / Referral",
    category: "Ward Colloquialisms",
    definition: "Colloquial term describing the referral of a medically complex or multimorbid patient from one clinical service to another.",
    internTip: "When consulting another team, have a focused, clear clinical question ready rather than a generic review request."
  }
];

export const WardLexiconView: React.FC<{
  onSaveToRecall: (card: {
    front: string;
    back: string;
    clinicalPearl: string;
    highYieldTag: string;
  }) => void;
}> = ({ onSaveToRecall }) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [savedStatus, setSavedStatus] = useState<Record<string, boolean>>({});

  const categories = [
    "all",
    "Prescriptions & Orders",
    "Resuscitation & ED",
    "SA Public Sector",
    "Surgical & Theater",
    "Ward Colloquialisms",
  ];

  const filteredEntries = LEXICON_DATABASE.filter((item) => {
    const matchesCat =
      selectedCategory === "all" || item.category === selectedCategory;
    const matchesSearch =
      item.term.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.expansion.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.definition.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.internTip.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCat && matchesSearch;
  });

  const handleCopy = (item: LexiconEntry) => {
    navigator.clipboard.writeText(
      `${item.term}: ${item.expansion}\n${item.definition}\nIntern Tip: ${item.internTip}`
    );
    setCopiedId(item.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleSaveCard = (item: LexiconEntry) => {
    onSaveToRecall({
      front: `[Ward Lexicon & Abbreviation] What does "${item.term}" stand for and what is its clinical significance on ward rounds?`,
      back: `• Full Expansion: ${item.expansion}\n• Definition: ${item.definition}\n• Category: ${item.category}\n\nIntern Ward Tip: ${item.internTip}`,
      clinicalPearl: item.internTip,
      highYieldTag: "ward_lexicon",
    });
    setSavedStatus((prev) => ({ ...prev, [item.id]: true }));
  };

  return (
    <div className="max-w-6xl mx-auto p-4 md:p-6 space-y-6 animate-fadeIn">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[var(--border-color)] pb-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium bg-[var(--color-accent-soft)] text-[var(--color-accent)] mb-1">
            <BookA className="w-3.5 h-3.5" />
            <span>Hospital Ward Dictionary</span>
          </div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">
            Ward Acronyms & Clinical Slang Lexicon
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Decipher cryptic hospital abbreviations, prescription jargon, and public sector hospital terminology.
          </p>
        </div>

        {/* Search Input */}
        <div className="relative">
          <Search className="absolute left-3 top-2.5 w-4 h-4 text-[var(--text-secondary)]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search acronym or term..."
            className="w-full md:w-72 pl-9 pr-3 py-2 rounded-xl border border-[var(--border-color)] bg-[var(--surface-color)] text-xs text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)]"
          />
        </div>
      </div>

      {/* Category Pills */}
      <div className="flex flex-wrap gap-2">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setSelectedCategory(cat)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
              selectedCategory === cat
                ? "bg-[var(--color-accent)] text-white shadow-sm"
                : "border border-[var(--border-color)] bg-[var(--surface-color)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            {cat === "all" ? "All Categories" : cat}
          </button>
        ))}
      </div>

      {/* Entries List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredEntries.map((item) => (
          <div
            key={item.id}
            className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-color)] p-5 shadow-sm space-y-3 flex flex-col justify-between"
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="px-2.5 py-0.5 rounded text-xs font-mono font-bold bg-[var(--color-accent-soft)] text-[var(--color-accent)]">
                  {item.term}
                </span>
                <span className="text-[11px] font-medium text-[var(--text-secondary)]">
                  {item.category}
                </span>
              </div>

              <div>
                <h3 className="text-sm font-bold text-[var(--text-primary)]">
                  {item.expansion}
                </h3>
                <p className="text-xs text-[var(--text-primary)] leading-relaxed mt-1 font-serif">
                  {item.definition}
                </p>
              </div>

              {/* Intern Practical Tip */}
              <div className="p-3 rounded-xl bg-[var(--surface-hover)] border border-[var(--border-color)] space-y-1">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-[var(--color-accent)] uppercase">
                  <Sparkles className="w-3 h-3" />
                  <span>Ward Round Survival Tip</span>
                </div>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  {item.internTip}
                </p>
              </div>
            </div>

            {/* Bottom Actions */}
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border-color)]">
              <button
                type="button"
                onClick={() => handleCopy(item)}
                className="p-1.5 rounded-lg border border-[var(--border-color)] bg-[var(--surface-hover)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition cursor-pointer"
                title="Copy term definition"
              >
                {copiedId === item.id ? (
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
              </button>
              <button
                type="button"
                onClick={() => handleSaveCard(item)}
                disabled={savedStatus[item.id]}
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                  savedStatus[item.id]
                    ? "bg-emerald-500/10 text-emerald-600 border border-emerald-500/30"
                    : "bg-[var(--surface-hover)] border border-[var(--border-color)] text-[var(--text-primary)] hover:border-[var(--color-accent)]"
                }`}
              >
                {savedStatus[item.id] ? (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                ) : (
                  <BookmarkPlus className="w-3.5 h-3.5" />
                )}
                <span>{savedStatus[item.id] ? "Saved" : "Save Flashcard"}</span>
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
