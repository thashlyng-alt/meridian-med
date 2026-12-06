import React, { useState } from "react";
import { Stethoscope, Search, CheckCircle2, AlertTriangle, Sparkles, BookOpen, ChevronRight, Activity } from "lucide-react";

interface DifferentialItem {
  id: string;
  category: "Chest Pain" | "Dyspnea" | "Acute Abdomen" | "Neurology" | "Rheumatology";
  condition: string;
  keyFeatures: string[];
  goldStandardTest: string;
  differentiatingPearls: string;
  urgency: "Emergent" | "Urgent" | "Subacute";
}

const DIFFERENTIALS: DifferentialItem[] = [
  {
    id: "diff-1",
    category: "Chest Pain",
    condition: "Acute Myocardial Infarction (STEMI/NSTEMI)",
    keyFeatures: ["Crushing substernal pressure", "Radiation to jaw/left arm", "Associated diaphoresis and nausea"],
    goldStandardTest: "12-Lead ECG & High-Sensitivity Troponin I/T",
    differentiatingPearls: "Pain is typically unrelieved by rest or nitroglycerin; ST elevations or dynamic T-wave inversions confirm acute occlusion.",
    urgency: "Emergent"
  },
  {
    id: "diff-2",
    category: "Chest Pain",
    condition: "Acute Aortic Dissection",
    keyFeatures: ["Sudden-onset tearing or ripping chest/back pain", "Pulse deficit or blood pressure asymmetry (>20 mmHg between arms)", "Widened mediastinum on chest X-ray"],
    goldStandardTest: "CT Aortogram (CTA Chest) or Transesophageal Echocardiogram (TEE)",
    differentiatingPearls: "Type A dissection involves ascending aorta (surgical emergency); Type B involves descending aorta (medical management).",
    urgency: "Emergent"
  },
  {
    id: "diff-3",
    category: "Chest Pain",
    condition: "Pulmonary Embolism (PE)",
    keyFeatures: ["Acute unexplained dyspnea", "Pleuritic chest pain", "Tachycardia, tachypnea, or DVT risk factors"],
    goldStandardTest: "CT Pulmonary Angiography (CTPA) or V/Q Scan",
    differentiatingPearls: "Wells or Geneva score combined with D-dimer rule-out. ECG classically shows S1Q3T3 pattern or sinus tachycardia.",
    urgency: "Emergent"
  },
  {
    id: "diff-4",
    category: "Dyspnea",
    condition: "Acute Decompensated Heart Failure (ADHF)",
    keyFeatures: ["Orthopnea, paroxysmal nocturnal dyspnea", "Bilateral basilar crackles, S3 gallop", "Peripheral pitting edema"],
    goldStandardTest: "Elevated BNP / NT-proBNP & Echocardiogram",
    differentiatingPearls: "Chest X-ray shows pulmonary vascular congestion, Kerley B lines, pleural effusions, and cardiomegaly.",
    urgency: "Urgent"
  },
  {
    id: "diff-5",
    category: "Acute Abdomen",
    condition: "Acute Appendicitis",
    keyFeatures: ["Periumbilical pain migrating to McBurney's point (RLQ)", "Anorexia, nausea, low-grade fever", "Psoas and obturator signs positive"],
    goldStandardTest: "Abdominal CT with contrast (or Ultrasound in children/pregnant patients)",
    differentiatingPearls: "Anorexia is one of the most sensitive early findings; absence of anorexia should raise suspicion for alternative diagnosis.",
    urgency: "Urgent"
  }
];

export const DifferentialMatrixView: React.FC = () => {
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedDiffId, setSelectedDiffId] = useState<string>(DIFFERENTIALS[0].id);
  const [savedToast, setSavedToast] = useState<boolean>(false);

  const selectedDiff = DIFFERENTIALS.find((d) => d.id === selectedDiffId) || DIFFERENTIALS[0];

  const filteredDiffs = DIFFERENTIALS.filter((d) => {
    const matchesCat = selectedCategory === "All" || d.category === selectedCategory;
    const matchesSearch = d.condition.toLowerCase().includes(searchQuery.toLowerCase()) || d.keyFeatures.some((f) => f.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesCat && matchesSearch;
  });

  const handleSaveToRecall = () => {
    try {
      const raw = localStorage.getItem("meridian_med_decks_v2");
      let decks = raw ? JSON.parse(raw) : [];
      let targetDeck = decks.find((d: any) => d.title === "Clinical Differential Diagnosis High-Yield");
      const front = `Differential Diagnosis (${selectedDiff.category}): ${selectedDiff.condition}`;
      const back = `Gold Standard Test: ${selectedDiff.goldStandardTest}\n\nDifferentiating Pearls: ${selectedDiff.differentiatingPearls}`;
      const pearl = selectedDiff.keyFeatures[0] || "Key clinical presentation feature.";

      const newCard = {
        id: `card-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        front,
        back,
        clinicalPearl: pearl,
        highYieldTag: "Clinical Reasoning High-Yield",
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
          title: "Clinical Differential Diagnosis High-Yield",
          specialty: "Clinical Reasoning",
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
      <div className="bg-gradient-to-r from-violet-950 via-slate-900 to-indigo-950 text-white rounded-2xl p-8 shadow-xl border border-violet-800/30 relative">
        {savedToast && (
          <div className="absolute top-4 right-4 bg-emerald-600 text-white px-4 py-2 rounded-xl text-xs font-bold shadow-lg animate-in fade-in flex items-center gap-2">
            <Sparkles className="w-4 h-4" /> Added to Active Recall Spaced Repetition Deck!
          </div>
        )}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-violet-400 text-xs font-semibold tracking-wider uppercase">
              <Stethoscope className="w-4 h-4" /> Clinical Reasoning & Differential Matrix
            </div>
            <h1 className="text-3xl font-bold tracking-tight">Differential Diagnosis & Symptom Analyzer</h1>
            <p className="text-slate-300 max-w-2xl text-sm leading-relaxed">
              Compare overlapping clinical presentations, distinguishing physical exam signs, gold-standard diagnostic workups, and urgency stratifications for ward rotations.
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Sidebar */}
        <div className="lg:col-span-4 space-y-4">
          <div className="relative">
            <Search className="absolute left-3.5 top-3 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search conditions or symptoms..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-violet-500"
            />
          </div>

          <div className="flex flex-wrap gap-1">
            {["All", "Chest Pain", "Dyspnea", "Acute Abdomen"].map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-2.5 py-1 text-xs font-medium rounded-lg transition-colors ${
                  selectedCategory === cat
                    ? "bg-slate-900 dark:bg-white text-white dark:text-slate-900"
                    : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="space-y-2">
            {filteredDiffs.map((d) => {
              const isSelected = d.id === selectedDiffId;
              return (
                <button
                  key={d.id}
                  onClick={() => setSelectedDiffId(d.id)}
                  className={`w-full text-left p-4 rounded-xl border transition-all flex items-center justify-between ${
                    isSelected
                      ? "border-violet-600 bg-violet-50/50 dark:bg-violet-950/20 shadow-sm"
                      : "border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-white dark:bg-slate-900"
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                        d.urgency === "Emergent" ? "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300" :
                        "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
                      }`}>
                        {d.urgency}
                      </span>
                      <span className="text-xs text-slate-500 dark:text-slate-400">{d.category}</span>
                    </div>
                    <h3 className="font-semibold text-slate-900 dark:text-white text-sm">{d.condition}</h3>
                  </div>
                  <ChevronRight className={`w-4 h-4 text-slate-400 transition-transform ${isSelected ? "translate-x-1 text-violet-600" : ""}`} />
                </button>
              );
            })}
          </div>
        </div>

        {/* Main Details */}
        <div className="lg:col-span-8 space-y-6">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-8 space-y-6 shadow-sm relative">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold text-violet-600 dark:text-violet-400 uppercase tracking-wider">
                  <span>{selectedDiff.category}</span>
                  <span>·</span>
                  <span>{selectedDiff.urgency} Priority</span>
                </div>
                <h2 className="text-2xl font-bold text-slate-900 dark:text-white mt-1">{selectedDiff.condition}</h2>
              </div>
              <button
                onClick={handleSaveToRecall}
                className="px-4 py-2 bg-violet-600 hover:bg-violet-500 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all shadow-sm"
              >
                <Sparkles className="w-3.5 h-3.5" /> Save to Active Recall
              </button>
            </div>

            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-violet-600" /> Key Presentation Features
              </h3>
              <ul className="space-y-2">
                {selectedDiff.keyFeatures.map((feat, idx) => (
                  <li key={idx} className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-300">
                    <span className="w-1.5 h-1.5 rounded-full bg-violet-600 mt-2 shrink-0" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase text-slate-500 dark:text-slate-400 tracking-wider">Gold-Standard Diagnostic Test</h4>
                <div className="p-4 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-bold text-slate-900 dark:text-white">
                  {selectedDiff.goldStandardTest}
                </div>
              </div>
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase text-slate-500 dark:text-slate-400 tracking-wider">Differentiating Pearl</h4>
                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed bg-violet-50/50 dark:bg-violet-950/20 p-4 rounded-xl border border-violet-100 dark:border-violet-900/30">
                  {selectedDiff.differentiatingPearls}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
