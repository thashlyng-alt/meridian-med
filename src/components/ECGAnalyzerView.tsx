import React, { useState } from "react";
import { Activity, HeartPulse, CheckCircle2, AlertTriangle, RefreshCw, ChevronRight, BookOpen, Stethoscope, Sparkles } from "lucide-react";

interface ECGStrip {
  id: string;
  name: string;
  category: "Arrhythmia" | "Ischemia / Infarction" | "Conduction Block" | "Normal";
  difficulty: "Foundation" | "Core" | "Advanced";
  heartRate: string;
  rhythm: string;
  prInterval: string;
  qrsDuration: string;
  stSegment: string;
  diagnosticCriteria: string[];
  clinicalSignificance: string;
  differentialDiagnoses: string[];
  management: string[];
  svgPattern?: string;
}

const ECG_STRIPS: ECGStrip[] = [
  {
    id: "ecg-1",
    name: "Normal Sinus Rhythm (NSR)",
    category: "Normal",
    difficulty: "Foundation",
    heartRate: "60–100 bpm",
    rhythm: "Regular",
    prInterval: "0.12–0.20 s (3–5 small squares)",
    qrsDuration: "<0.12 s (<3 small squares)",
    stSegment: "Isoelectric",
    diagnosticCriteria: [
      "P wave upright in leads I, II, aVF; inverted in aVR",
      "Each P wave followed by a narrow QRS complex",
      "Constant PR interval and consistent RR intervals"
    ],
    clinicalSignificance: "Normal electrical activation originating from the sinoatrial node.",
    differentialDiagnoses: ["Normal variant", "Sinus tachycardia/bradycardia"],
    management: ["No intervention required; baseline normal finding."],
    svgPattern: "normal"
  },
  {
    id: "ecg-2",
    name: "Atrial Fibrillation (A-Fib)",
    category: "Arrhythmia",
    difficulty: "Core",
    heartRate: "Variable (often 110–160 bpm if uncontrolled)",
    rhythm: "Irregularly irregular",
    prInterval: "Not measurable (no discrete P waves)",
    qrsDuration: "Normal (<0.12 s) unless aberrant conduction",
    stSegment: "May have underlying baseline fibrillatory waves",
    diagnosticCriteria: [
      "Absence of distinct P waves (replaced by erratic baseline f-waves)",
      "Irregularly irregular ventricular response (RR intervals chaotic)"
    ],
    clinicalSignificance: "Loss of atrial kick; risk of thrombus formation in left atrial appendage and systemic thromboembolism (stroke).",
    differentialDiagnoses: ["Multifocal atrial tachycardia (MAT)", "Atrial flutter with variable block", "Frequent PACs"],
    management: ["Rate control (beta blockers / diltiazem)", "Anticoagulation assessment (CHA2DS2-VASc)", "Rhythm control if indicated."]
  },
  {
    id: "ecg-3",
    name: "ST-Elevation Myocardial Infarction (STEMI - Anterior)",
    category: "Ischemia / Infarction",
    difficulty: "Advanced",
    heartRate: "Variable (often tachycardia due to pain/sympathetic tone)",
    rhythm: "Regular or secondary arrhythmia",
    prInterval: "Normal",
    qrsDuration: "Normal or widened if bundle branch block",
    stSegment: "St-segment elevation in V1–V4 (coved/tombstoning)",
    diagnosticCriteria: [
      "J-point elevation >=2mm in leads V2-V3 and >=1mm in other contiguous leads",
      "Hyperacute T waves followed by reciprocal depression in inferior leads (II, III, aVF)"
    ],
    clinicalSignificance: "Acute thrombotic occlusion of the Left Anterior Descending (LAD) coronary artery resulting in transmural myocardial necrosis.",
    differentialDiagnoses: ["Left ventricular hypertrophy (LVH)", "Early repolarization", "Pericarditis", "Brugada syndrome"],
    management: ["Immediate cardiology activation", "Dual antiplatelet therapy (Aspirin + P2Y12 inhibitor)", "Emergency primary PCI (<90 min door-to-balloon) or fibrinolysis."]
  },
  {
    id: "ecg-4",
    name: "Ventricular Tachycardia (VTach)",
    category: "Arrhythmia",
    difficulty: "Advanced",
    heartRate: "140–250 bpm",
    rhythm: "Regular wide complex tachycardia",
    prInterval: "Atrioventricular dissociation (P waves marching through)",
    qrsDuration: "Wide (>0.12 s, bizarre morphology)",
    stSegment: "Discordant ST changes",
    diagnosticCriteria: [
      "Three or more consecutive premature ventricular contractions (PVCs) at rate >100 bpm",
      "Wide QRS complexes with AV dissociation or capture/fusion beats"
    ],
    clinicalSignificance: "Potentially life-threatening tachyarrhythmia that can degenerate into ventricular fibrillation or cardiac arrest.",
    differentialDiagnoses: ["SVT with aberrancy", "Pre-excited AFib (Wolff-Parkinson-White)"],
    management: ["Check pulse. If pulseless: immediate CPR and defibrillation (shock). If stable with pulse: Amiodarone / Procainamide infusion or synchronized cardioversion."]
  },
  {
    id: "ecg-5",
    name: "Complete Heart Block (3rd Degree AV Block)",
    category: "Conduction Block",
    difficulty: "Core",
    heartRate: "Atrial rate normal (60–100), ventricular rate slow (20–40 bpm escape rhythm)",
    rhythm: "Regular atrial and regular ventricular, but completely independent",
    prInterval: "Variable / dissociated",
    qrsDuration: "Narrow (if junctional escape) or wide (if ventricular escape)",
    stSegment: "Normal or secondary changes",
    diagnosticCriteria: [
      "Complete failure of conduction from atria to ventricles",
      "P waves and QRS complexes have no relationship to each other (AV dissociation)"
    ],
    clinicalSignificance: "High risk of asystole, syncope (Stokes-Adams attacks), and hemodynamic collapse due to profound bradycardia.",
    differentialDiagnoses: ["2nd degree AV block Mobitz II", "High-grade AV block"],
    management: ["Atropine (temporary if narrow escape)", "Transcutaneous pacing", "Urgent cardiology consultation for permanent pacemaker insertion."]
  },
  {
    id: "ecg-6",
    name: "Supraventricular Tachycardia (SVT / AVNRT)",
    category: "Arrhythmia",
    difficulty: "Core",
    heartRate: "150–250 bpm (sudden onset and offset)",
    rhythm: "Regular narrow complex tachycardia",
    prInterval: "P waves often hidden within or immediately after QRS",
    qrsDuration: "Narrow (<0.12 s)",
    stSegment: "T-P wave fusion during severe tachycardia",
    diagnosticCriteria: [
      "Abrupt onset regular tachycardia with narrow QRS complexes",
      "P waves retrograde or buried in QRS"
    ],
    clinicalSignificance: "Re-entrant tachycardia utilizing dual AV nodal pathways. Can cause palpitations, chest discomfort, or heart failure in patients with structural heart disease.",
    differentialDiagnoses: ["Sinus tachycardia", "Atrial flutter with 2:1 block"],
    management: ["Vagal maneuvers (Valsalva, carotid massage)", "IV Adenosine rapid push (6mg then 12mg)", "Beta blockers or calcium channel blockers if refractory."]
  }
];

export const ECGAnalyzerView: React.FC = () => {
  const [selectedStripId, setSelectedStripId] = useState<string>(ECG_STRIPS[0].id);
  const [filterCategory, setFilterCategory] = useState<string>("All");
  const [quizMode, setQuizMode] = useState<boolean>(false);
  const [quizAnswer, setQuizAnswer] = useState<string>("");
  const [quizSubmitted, setQuizSubmitted] = useState<boolean>(false);
  const [savedToast, setSavedToast] = useState<boolean>(false);

  const selectedStrip = ECG_STRIPS.find((s) => s.id === selectedStripId) || ECG_STRIPS[0];

  const filteredStrips = ECG_STRIPS.filter((s) => {
    if (filterCategory === "All") return true;
    return s.category === filterCategory;
  });

  const handleSaveToRecall = () => {
    try {
      const raw = localStorage.getItem("meridian_med_decks_v2");
      let decks = raw ? JSON.parse(raw) : [];
      let targetDeck = decks.find((d: any) => d.title === "Clinical Telemetry & Pharmacology High-Yield");
      const front = `Identify ECG Rhythm & Criteria: ${selectedStrip.name}`;
      const back = `Rate/Rhythm: ${selectedStrip.heartRate}, ${selectedStrip.rhythm}. Criteria: ${selectedStrip.diagnosticCriteria.join("; ")}`;
      const pearl = selectedStrip.clinicalSignificance;

      const newCard = {
        id: `card-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        front,
        back,
        clinicalPearl: pearl,
        highYieldTag: "ECG Board High-Yield",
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
          specialty: "Emergency & Cardiology",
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
      <div className="bg-gradient-to-r from-rose-900 via-slate-900 to-indigo-950 text-white rounded-2xl p-8 shadow-xl border border-rose-800/30 relative">
        {savedToast && (
          <div className="absolute top-4 right-4 bg-emerald-600 text-white px-4 py-2 rounded-xl text-xs font-bold shadow-lg animate-in fade-in flex items-center gap-2">
            <Sparkles className="w-4 h-4" /> Added to Active Recall Spaced Repetition Deck!
          </div>
        )}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-rose-400 text-xs font-semibold tracking-wider uppercase">
              <Activity className="w-4 h-4" /> Clinical Telemetry & Emergency Cardiology
            </div>
            <h1 className="text-3xl font-bold tracking-tight">Interactive ECG & Rhythm Lab</h1>
            <p className="text-slate-300 max-w-2xl text-sm leading-relaxed">
              Master high-yield ECG interpretation, interval measurements, acute ischemia criteria, and emergency cardiac life support algorithms for clinical rotations and board exams.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => setQuizMode(!quizMode)}
              className={`px-4 py-2.5 rounded-xl font-medium text-sm transition-all flex items-center gap-2 shadow-sm ${
                quizMode ? "bg-rose-600 text-white hover:bg-rose-500" : "bg-white/10 hover:bg-white/20 text-white border border-white/10"
              }`}
            >
              <HeartPulse className="w-4 h-4" /> {quizMode ? "Exit Interpretation Drill" : "Start Spot Quiz"}
            </button>
          </div>
        </div>
      </div>

      {quizMode ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-8 shadow-sm space-y-6">
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
            <div>
              <span className="text-xs font-semibold uppercase text-rose-600 dark:text-rose-400 tracking-wider">Spot Diagnosis Drill</span>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">What is the primary rhythm diagnosis for this clinical strip?</h2>
            </div>
            <button
              onClick={() => {
                setQuizSubmitted(false);
                setQuizAnswer("");
                const rand = ECG_STRIPS[Math.floor(Math.random() * ECG_STRIPS.length)];
                setSelectedStripId(rand.id);
              }}
              className="text-xs text-indigo-600 dark:text-indigo-400 font-medium flex items-center gap-1 hover:underline"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Next Strip
            </button>
          </div>

          <div className="p-6 bg-slate-950 rounded-xl text-emerald-400 font-mono text-center space-y-3 shadow-inner">
            <div className="flex items-center justify-center gap-6 text-xs text-slate-400">
              <span>Rate: {selectedStrip.heartRate}</span>
              <span>·</span>
              <span>Rhythm: {selectedStrip.rhythm}</span>
              <span>·</span>
              <span>PR: {selectedStrip.prInterval}</span>
            </div>
            <div className="py-8 tracking-widest text-lg sm:text-2xl font-bold select-none overflow-x-auto whitespace-nowrap">
              ~/\_/\___/\_/\___/~/\_/\___/\_/\___/~
            </div>
            <p className="text-xs text-slate-400 italic">Simulating lead II rhythm strip waveform telemetry</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {ECG_STRIPS.map((strip) => (
              <button
                key={strip.id}
                onClick={() => setQuizAnswer(strip.name)}
                className={`p-4 rounded-xl text-left border transition-all text-sm font-medium ${
                  quizAnswer === strip.name
                    ? "border-rose-600 bg-rose-50 dark:bg-rose-950/40 text-rose-900 dark:text-rose-200"
                    : "border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 text-slate-800 dark:text-slate-200"
                }`}
              >
                {strip.name}
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between pt-4">
            <button
              onClick={() => setQuizSubmitted(true)}
              disabled={!quizAnswer}
              className="px-6 py-2.5 bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-xl font-medium text-sm hover:opacity-90 disabled:opacity-50 transition-opacity"
            >
              Submit Diagnosis
            </button>
            {quizSubmitted && (
              <div className="flex items-center gap-2">
                {quizAnswer === selectedStrip.name ? (
                  <span className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-semibold text-sm">
                    <CheckCircle2 className="w-4 h-4" /> Correct! Excellent interpretation.
                  </span>
                ) : (
                  <span className="flex items-center gap-1.5 text-rose-600 dark:text-rose-400 font-semibold text-sm">
                    <AlertTriangle className="w-4 h-4" /> Incorrect. Correct diagnosis: {selectedStrip.name}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Sidebar List */}
          <div className="lg:col-span-4 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Rhythm Library</h2>
              <div className="flex gap-1">
                {["All", "Arrhythmia", "Ischemia / Infarction", "Conduction Block"].map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setFilterCategory(cat)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-lg transition-colors ${
                      filterCategory === cat
                        ? "bg-slate-900 dark:bg-white text-white dark:text-slate-900"
                        : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                    }`}
                  >
                    {cat.split(" ")[0]}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              {filteredStrips.map((strip) => {
                const isSelected = strip.id === selectedStripId;
                return (
                  <button
                    key={strip.id}
                    onClick={() => setSelectedStripId(strip.id)}
                    className={`w-full text-left p-4 rounded-xl border transition-all flex items-center justify-between ${
                      isSelected
                        ? "border-rose-600 bg-rose-50/50 dark:bg-rose-950/20 shadow-sm"
                        : "border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-white dark:bg-slate-900"
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                          strip.difficulty === "Foundation" ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300" :
                          strip.difficulty === "Core" ? "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300" :
                          "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300"
                        }`}>
                          {strip.difficulty}
                        </span>
                        <span className="text-xs text-slate-500 dark:text-slate-400">{strip.category}</span>
                      </div>
                      <h3 className="font-semibold text-slate-900 dark:text-white text-sm">{strip.name}</h3>
                    </div>
                    <ChevronRight className={`w-4 h-4 text-slate-400 transition-transform ${isSelected ? "translate-x-1 text-rose-600" : ""}`} />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Main Strip Details */}
          <div className="lg:col-span-8 space-y-6">
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-6 shadow-sm relative">
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
                <div>
                  <div className="flex items-center gap-2 text-xs font-semibold text-rose-600 dark:text-rose-400 uppercase tracking-wider">
                    <span>{selectedStrip.category}</span>
                    <span>·</span>
                    <span>{selectedStrip.difficulty} Level</span>
                  </div>
                  <h2 className="text-2xl font-bold text-slate-900 dark:text-white mt-1">{selectedStrip.name}</h2>
                </div>
                <button
                  onClick={handleSaveToRecall}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all shadow-sm"
                >
                  <Sparkles className="w-3.5 h-3.5" /> Save to Active Recall
                </button>
              </div>

              {/* Simulated ECG Strip Waveform */}
              <div className="bg-slate-950 rounded-xl p-6 text-emerald-400 font-mono space-y-2 shadow-inner border border-slate-800">
                <div className="flex items-center justify-between text-xs text-slate-400 border-b border-slate-800 pb-2">
                  <span>LEAD II · 25 mm/s · 10 mm/mV</span>
                  <span className="text-emerald-400 font-semibold animate-pulse">● LIVE TELEMETRY</span>
                </div>
                <div className="py-6 tracking-widest text-base sm:text-xl font-bold overflow-x-auto whitespace-nowrap select-none">
                  {selectedStrip.id === "ecg-3" ? "—_—_—_—[ ST ELEVATION ]—_—_—_—" :
                   selectedStrip.id === "ecg-4" ? "~~~/\_/\_/\_/\_/\_/\_/\_/\_~~~" :
                   "~/\_/\___/\_/\___/~/\_/\___/\_/\___/~"}
                </div>
              </div>

              {/* Measurements Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-700">
                  <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase">Heart Rate</div>
                  <div className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">{selectedStrip.heartRate}</div>
                </div>
                <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-700">
                  <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase">Rhythm</div>
                  <div className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">{selectedStrip.rhythm}</div>
                </div>
                <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-700">
                  <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase">PR Interval</div>
                  <div className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">{selectedStrip.prInterval}</div>
                </div>
                <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-700">
                  <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase">QRS Width</div>
                  <div className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">{selectedStrip.qrsDuration}</div>
                </div>
              </div>

              {/* Diagnostic Criteria */}
              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-rose-600" /> Diagnostic Criteria
                </h3>
                <ul className="space-y-2">
                  {selectedStrip.diagnosticCriteria.map((crit, idx) => (
                    <li key={idx} className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-300">
                      <span className="w-1.5 h-1.5 rounded-full bg-rose-600 mt-2 shrink-0" />
                      <span>{crit}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Clinical Significance & Management */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-2 border-t border-slate-200 dark:border-slate-800">
                <div className="space-y-2">
                  <h4 className="text-xs font-semibold uppercase text-slate-500 dark:text-slate-400 tracking-wider">Clinical Significance</h4>
                  <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{selectedStrip.clinicalSignificance}</p>
                </div>
                <div className="space-y-2">
                  <h4 className="text-xs font-semibold uppercase text-slate-500 dark:text-slate-400 tracking-wider">Emergency Management</h4>
                  <ul className="space-y-1.5">
                    {selectedStrip.management.map((m, idx) => (
                      <li key={idx} className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300">
                        <span className="font-bold text-emerald-600">→</span>
                        <span>{m}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
