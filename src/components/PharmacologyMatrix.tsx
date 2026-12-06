import React, { useState } from "react";
import { Pill, Search, ShieldAlert, Sparkles, BookOpen, Stethoscope, ChevronRight } from "lucide-react";

interface DrugCard {
  id: string;
  name: string;
  genericName: string;
  category: "Vasopressors & Inotropes" | "Antibiotics & Antimicrobials" | "Antiarrhythmics" | "Analgesics & Sedatives" | "Diuretics & Nephrology";
  mechanism: string;
  indications: string[];
  dosing: string;
  adverseEffects: string[];
  pearls: string[];
  highYield: boolean;
}

const PHARMACOLOGY_DRUGS: DrugCard[] = [
  {
    id: "ph-1",
    name: "Epinephrine (Adrenaline)",
    genericName: "Epinephrine",
    category: "Vasopressors & Inotropes",
    mechanism: "Non-selective alpha-1, alpha-2, beta-1, and beta-2 adrenergic agonist. Increases vascular tone, myocardial contractility, and heart rate.",
    indications: ["Cardiac arrest (VF/pVT, asystole, PEA)", "Anaphylactic shock", "Severe asthma refractory to nebulizers"],
    dosing: "Cardiac Arrest: 1 mg IV/IO every 3-5 min. Anaphylaxis: 0.3–0.5 mg IM (1:1000) into anterolateral thigh.",
    adverseEffects: ["Tachycardia / palpitations", "Hypertension", "Myocardial ischemia / angina", "Hyperglycemia"],
    pearls: ["Always verify concentration: 1:1,000 is for IM injection only; 1:10,000 is for IV push."],
    highYield: true
  },
  {
    id: "ph-2",
    name: "Norepinephrine (Levophed)",
    genericName: "Norepinephrine bitartrate",
    category: "Vasopressors & Inotropes",
    mechanism: "Potent alpha-1 and moderate beta-1 agonist. Causes intense peripheral vasoconstriction with modest inotropy.",
    indications: ["First-line vasopressor for septic shock", "Cardiogenic or vasodilatory shock refractory to fluid resuscitation"],
    dosing: "Initial infusion: 2–12 mcg/min, titrated to maintain MAP >= 65 mmHg.",
    adverseEffects: ["Severe peripheral vasoconstriction (risk of digital/limb ischemia)", "Reflex bradycardia", "Arrhythmias"],
    pearls: ["Preferentially administered via central venous catheter to prevent extravasation necrosis."],
    highYield: true
  },
  {
    id: "ph-3",
    name: "Ceftriaxone (Rocephin)",
    genericName: "Ceftriaxone sodium",
    category: "Antibiotics & Antimicrobials",
    mechanism: "Third-generation cephalosporin. Binds penicillin-binding proteins, inhibiting bacterial cell wall synthesis. Broad gram-negative and streptococcal coverage.",
    indications: ["Community-acquired pneumonia", "Meningitis (excellent CSF penetration)", "Spontaneous bacterial peritonitis", "Gonococcal infections"],
    dosing: "1–2 g IV/IM once daily (higher doses for meningitis: 2 g q12h).",
    adverseEffects: ["Biliary pseudolithiasis (calcium ceftriaxone precipitation)", "Diarrhea / C. difficile colitis", "Hypersensitivity reactions"],
    pearls: ["DO NOT mix with calcium-containing IV solutions (e.g., Lactated Ringer's) in neonates due to fatal precipitation. No renal dose adjustment needed."],
    highYield: true
  },
  {
    id: "ph-4",
    name: "Amiodarone (Cordarone)",
    genericName: "Amiodarone hydrochloride",
    category: "Antiarrhythmics",
    mechanism: "Class III antiarrhythmic agent. Prolongs action potential duration and refractoriness; blocks sodium, potassium, and calcium channels, plus non-competitive alpha/beta blockade.",
    indications: ["Pulseless VT/VF refractory to defibrillation", "Hemodynamically stable ventricular tachycardia", "Rate control of refractory atrial fibrillation in heart failure"],
    dosing: "Cardiac arrest: 300 mg IV push (may follow with 150 mg). Infusion: 1 mg/min for 6h then 0.5 mg/min.",
    adverseEffects: ["Hypotension and bradycardia (especially with rapid IV push)", "Pulmonary fibrosis", "Thyroid dysfunction (hypo/hyper)", "Corneal microdeposits"],
    pearls: ["Requires long-term monitoring of pulmonary function tests, thyroid function tests, and liver function tests."],
    highYield: true
  },
  {
    id: "ph-5",
    name: "Furosemide (Lasix)",
    genericName: "Furosemide",
    category: "Diuretics & Nephrology",
    mechanism: "Loop diuretic. Inhibits the Na+/K+/2Cl- cotransporter in the thick ascending limb of the loop of Henle, promoting profound water and electrolyte excretion.",
    indications: ["Acute decompensated heart failure with volume overload", "Pulmonary edema", "Severe hypercalcemia"],
    dosing: "Initial IV: 20–40 mg IV bolus (or >= total daily oral home dose).",
    adverseEffects: ["Hypokalemia, hypomagnesemia, hyponatremia", "Hypovolemia and prerenal acute kidney injury", "Ototoxicity (with rapid high-dose IV push)"],
    pearls: ["Push slowly (over 1–2 minutes) to minimize ototoxicity risk."],
    highYield: true
  }
];

export const PharmacologyMatrix: React.FC = () => {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [selectedDrugId, setSelectedDrugId] = useState(PHARMACOLOGY_DRUGS[0].id);
  const [savedToast, setSavedToast] = useState(false);

  const selectedDrug = PHARMACOLOGY_DRUGS.find((d) => d.id === selectedDrugId) || PHARMACOLOGY_DRUGS[0];

  const filteredDrugs = PHARMACOLOGY_DRUGS.filter((d) => {
    const matchesSearch = d.name.toLowerCase().includes(searchQuery.toLowerCase()) || d.mechanism.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCat = selectedCategory === "All" || d.category === selectedCategory;
    return matchesSearch && matchesCat;
  });

  const handleSaveToRecall = () => {
    try {
      const raw = localStorage.getItem("meridian_med_decks_v2");
      let decks = raw ? JSON.parse(raw) : [];
      let targetDeck = decks.find((d: any) => d.title === "Clinical Telemetry & Pharmacology High-Yield");
      const front = `Drug: ${selectedDrug.name} (${selectedDrug.genericName})`;
      const back = `Mechanism: ${selectedDrug.mechanism}\n\nDosing: ${selectedDrug.dosing}`;
      const pearl = selectedDrug.pearls[0] || "Key board high-yield pharmacology agent.";

      const newCard = {
        id: `card-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        front,
        back,
        clinicalPearl: pearl,
        highYieldTag: "Pharm Board High-Yield",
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
          title: "Clinical Telemetry & Pharmacology High-Yield",
          specialty: "Emergency & Pharmacology",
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

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-8">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-emerald-950 via-slate-900 to-indigo-950 text-white rounded-2xl p-8 shadow-xl border border-emerald-800/30 relative">
        {savedToast && (
          <div className="absolute top-4 right-4 bg-emerald-600 text-white px-4 py-2 rounded-xl text-xs font-bold shadow-lg animate-in fade-in flex items-center gap-2">
            <Sparkles className="w-4 h-4" /> Added to Active Recall Spaced Repetition Deck!
          </div>
        )}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-emerald-400 text-xs font-semibold tracking-wider uppercase">
              <Pill className="w-4 h-4" /> Ward Therapeutics & Clinical Pharmacology
            </div>
            <h1 className="text-3xl font-bold tracking-tight">Pharmacology & Drug Matrix</h1>
            <p className="text-slate-300 max-w-2xl text-sm leading-relaxed">
              High-yield medication profiles, mechanisms of action, acute dosing, toxicities, and clinical ward pearls for OSCEs and safe prescribing.
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Sidebar Search & List */}
        <div className="lg:col-span-4 space-y-4">
          <div className="relative">
            <Search className="absolute left-3.5 top-3 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search drugs or mechanisms..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div className="flex flex-wrap gap-1">
            {["All", "Vasopressors & Inotropes", "Antibiotics & Antimicrobials", "Antiarrhythmics", "Diuretics & Nephrology"].map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-2.5 py-1 text-xs font-medium rounded-lg transition-colors ${
                  selectedCategory === cat
                    ? "bg-slate-900 dark:bg-white text-white dark:text-slate-900"
                    : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                }`}
              >
                {cat.split(" ")[0]}
              </button>
            ))}
          </div>

          <div className="space-y-2">
            {filteredDrugs.map((drug) => {
              const isSelected = drug.id === selectedDrugId;
              return (
                <button
                  key={drug.id}
                  onClick={() => setSelectedDrugId(drug.id)}
                  className={`w-full text-left p-4 rounded-xl border transition-all flex items-center justify-between ${
                    isSelected
                      ? "border-emerald-600 bg-emerald-50/50 dark:bg-emerald-950/20 shadow-sm"
                      : "border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-white dark:bg-slate-900"
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      {drug.highYield && (
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                          High Yield
                        </span>
                      )}
                      <span className="text-xs text-slate-500 dark:text-slate-400">{drug.category.split(" ")[0]}</span>
                    </div>
                    <h3 className="font-semibold text-slate-900 dark:text-white text-sm">{drug.name}</h3>
                  </div>
                  <ChevronRight className={`w-4 h-4 text-slate-400 transition-transform ${isSelected ? "translate-x-1 text-emerald-600" : ""}`} />
                </button>
              );
            })}
          </div>
        </div>

        {/* Main Drug Details */}
        <div className="lg:col-span-8 space-y-6">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-8 space-y-6 shadow-sm relative">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">
                  <span>{selectedDrug.category}</span>
                  <span>·</span>
                  <span>Generic: {selectedDrug.genericName}</span>
                </div>
                <h2 className="text-2xl font-bold text-slate-900 dark:text-white mt-1">{selectedDrug.name}</h2>
              </div>
              <button
                onClick={handleSaveToRecall}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all shadow-sm"
              >
                <Sparkles className="w-3.5 h-3.5" /> Save to Active Recall
              </button>
            </div>

            <div className="space-y-2">
              <h3 className="text-xs font-semibold uppercase text-slate-500 dark:text-slate-400 tracking-wider">Mechanism of Action</h3>
              <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed bg-slate-50 dark:bg-slate-800/50 p-4 rounded-xl border border-slate-200 dark:border-slate-700">{selectedDrug.mechanism}</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                  <Stethoscope className="w-4 h-4 text-emerald-600" /> Indications
                </h3>
                <ul className="space-y-2">
                  {selectedDrug.indications.map((ind, idx) => (
                    <li key={idx} className="flex items-start gap-2 text-sm text-slate-700 dark:text-slate-300">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 mt-2 shrink-0" />
                      <span>{ind}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-rose-600" /> Adverse Effects & Risks
                </h3>
                <ul className="space-y-2">
                  {selectedDrug.adverseEffects.map((ae, idx) => (
                    <li key={idx} className="flex items-start gap-2 text-sm text-slate-700 dark:text-slate-300">
                      <span className="w-1.5 h-1.5 rounded-full bg-rose-600 mt-2 shrink-0" />
                      <span>{ae}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <h3 className="text-xs font-semibold uppercase text-slate-500 dark:text-slate-400 tracking-wider">Acute Dosing</h3>
              <div className="p-4 bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/50 rounded-xl text-sm font-medium text-amber-900 dark:text-amber-200">
                {selectedDrug.dosing}
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="text-xs font-semibold uppercase text-slate-500 dark:text-slate-400 tracking-wider">Clinical Ward Pearls</h3>
              <div className="space-y-2">
                {selectedDrug.pearls.map((p, idx) => (
                  <div key={idx} className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-300 bg-emerald-50/50 dark:bg-emerald-950/20 p-3 rounded-xl border border-emerald-100 dark:border-emerald-900/30">
                    <Sparkles className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{p}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
