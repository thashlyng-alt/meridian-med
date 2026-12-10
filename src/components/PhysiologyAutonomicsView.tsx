import React, { useState } from "react";
import {
  Heart,
  Activity,
  Zap,
  TrendingUp,
  CheckCircle2,
  BookmarkPlus,
  Sparkles,
  Sliders,
  ShieldCheck,
  Search,
} from "lucide-react";

interface PvLoopState {
  id: string;
  name: string;
  condition: string;
  edv: number; // mL
  esv: number; // mL
  peakPressure: number; // mmHg
  pulsePressure: string;
  isovolumetricPhasesIntact: boolean;
  description: string;
  murmur: string;
  pearl: string;
}

const PV_LOOP_PRESETS: PvLoopState[] = [
  {
    id: "normal",
    name: "Normal Left Ventricular Loop",
    condition: "Normal resting physiology",
    edv: 120,
    esv: 50,
    peakPressure: 120,
    pulsePressure: "Normal (~40 mmHg)",
    isovolumetricPhasesIntact: true,
    description: "Stroke Volume = EDV (120) - ESV (50) = 70 mL. Ejection Fraction = 70 / 120 = 58%. Isovolumetric contraction and relaxation phases are vertical lines with constant volume.",
    murmur: "Normal S1 and S2 heart sounds; no pathological murmurs.",
    pearl: "Preload is approximated by End-Diastolic Volume (EDV). Afterload is approximated by mean arterial pressure or peak systolic ventricular pressure."
  },
  {
    id: "aortic_stenosis",
    name: "Aortic Valve Stenosis",
    condition: "Fixed LV outflow tract obstruction",
    edv: 120,
    esv: 65,
    peakPressure: 180,
    pulsePressure: "Pulsus parvus et tardus (narrow, delayed)",
    isovolumetricPhasesIntact: true,
    description: "Massive increase in peak systolic LV pressure required to overcome high stenotic valvular resistance. High afterload results in decreased stroke volume, increased ESV, and concentric LV hypertrophy.",
    murmur: "Harsh crescendo-decrescendo systolic ejection murmur radiating to carotids; soft or absent A2.",
    pearl: "Concentric hypertrophy decreases ventricular compliance, leading to prominent S4 gallop ('atrial kick' into stiff ventricle). Narrow pulse pressure with weak, delayed carotid pulse (pulsus parvus et tardus)."
  },
  {
    id: "aortic_regurg",
    name: "Aortic Valve Regurgitation",
    condition: "Incompetent aortic valve with diastolic backflow",
    edv: 180,
    esv: 60,
    peakPressure: 160,
    pulsePressure: "Markedly widened (e.g. 160/45 mmHg)",
    isovolumetricPhasesIntact: false,
    description: "No true isovolumetric relaxation because blood immediately re-enters LV from aorta during diastole. Massive eccentric hypertrophy increases EDV dramatically to accommodate regurgitant volume.",
    murmur: "Early high-pitched decrescendo diastolic murmur along left sternal border; Austin Flint murmur.",
    pearl: "Widened pulse pressure produces classic peripheral eponyms: Water-hammer / Corrigan pulse, de Musset sign (head bobbing), Quincke sign (nailbed capillary pulsations), and Duroziez sign (femoral bruit)."
  },
  {
    id: "mitral_regurg",
    name: "Mitral Valve Regurgitation",
    condition: "Incompetent mitral valve with systolic backflow into LA",
    edv: 160,
    esv: 40,
    peakPressure: 120,
    pulsePressure: "Normal or mildly widened",
    isovolumetricPhasesIntact: false,
    description: "No true isovolumetric contraction phase because blood immediately leaks back into low-pressure left atrium as soon as LV starts contracting. Total stroke volume is high, but forward stroke volume is reduced.",
    murmur: "Holosystolic (pansystolic) blowing murmur at cardiac apex radiating to the left axilla; S3 gallop.",
    pearl: "In chronic mitral regurgitation, LV afterload is actually low initially because the left atrium acts as a low-resistance 'pop-off' valve. If ejection fraction drops into the 'normal' range (e.g. 55%), severe LV systolic dysfunction is already present!"
  }
];

interface AutonomicReceptor {
  name: string;
  gProtein: "Gq" | "Gi" | "Gs" | "Gi (M2) & Gq (M3)";
  secondMessenger: string;
  majorLocations: string[];
  keyPhysiologicalEffects: string[];
  pharmacologyAgents: { agonists: string[]; antagonists: string[] };
}

const AUTONOMIC_RECEPTORS: AutonomicReceptor[] = [
  {
    name: "Alpha-1 (alpha1)",
    gProtein: "Gq",
    secondMessenger: "Phospholipase C -> IP3 & DAG -> Intracellular Calcium release",
    majorLocations: ["Vascular smooth muscle", "Pupillary dilator muscle", "Bladder trigone & internal sphincter", "Prostate"],
    keyPhysiologicalEffects: [
      "Vasoconstriction (increases systemic vascular resistance & BP)",
      "Pupillary mydriasis (radial muscle contraction)",
      "Urinary retention (contracts internal urethral sphincter)",
      "Glycogenolysis in liver"
    ],
    pharmacologyAgents: {
      agonists: ["Phenylephrine", "Midodrine", "Methoxamine"],
      antagonists: ["Prazosin", "Doxazosin", "Tamsulosin (alpha-1A selective for BPH)"]
    }
  },
  {
    name: "Alpha-2 (alpha2)",
    gProtein: "Gi",
    secondMessenger: "Inhibits Adenylyl Cyclase -> Decreases cAMP",
    majorLocations: ["Presynaptic adrenergic nerve terminals", "Pancreatic beta cells", "Platelets", "Ciliary epithelium"],
    keyPhysiologicalEffects: [
      "Negative feedback inhibition of Norepinephrine release",
      "Decreased insulin secretion from pancreatic beta cells",
      "Platelet aggregation",
      "Decreased aqueous humor production"
    ],
    pharmacologyAgents: {
      agonists: ["Clonidine (hypertension/withdrawal)", "Methyldopa (safe in pregnancy)", "Brimonidine (glaucoma)"],
      antagonists: ["Yohimbine", "Mirtazapine (alpha-2 antagonist used for depression)"]
    }
  },
  {
    name: "Beta-1 (beta1)",
    gProtein: "Gs",
    secondMessenger: "Stimulates Adenylyl Cyclase -> Increases cAMP -> Protein Kinase A",
    majorLocations: ["Heart (SA node, AV node, myocytes)", "Renal Juxtaglomerular (JG) cells"],
    keyPhysiologicalEffects: [
      "Positive inotropy (contractility)",
      "Positive chronotropy (heart rate)",
      "Positive dromotropy (conduction velocity through AV node)",
      "Renin release from JG apparatus (activates RAAS cascade)"
    ],
    pharmacologyAgents: {
      agonists: ["Dobutamine (cardiogenic shock)", "Isoproterenol", "Epinephrine (low dose)"],
      antagonists: ["Metoprolol", "Atenolol", "Bisoprolol", "Esmolol (cardioselective)"]
    }
  },
  {
    name: "Beta-2 (beta2)",
    gProtein: "Gs",
    secondMessenger: "Stimulates Adenylyl Cyclase -> Increases cAMP -> Smooth muscle relaxation",
    majorLocations: ["Bronchial smooth muscle", "Skeletal muscle vascular beds", "Uterine myometrium", "Pancreatic beta cells"],
    keyPhysiologicalEffects: [
      "Bronchodilation",
      "Vasodilation (decreases diastolic BP and afterload in skeletal muscle beds)",
      "Tocolysis (uterine smooth muscle relaxation)",
      "Hypokalemia (drives potassium into cells via Na+/K+ ATPase activation)"
    ],
    pharmacologyAgents: {
      agonists: ["Albuterol / Salbutamol", "Salmeterol", "Terbutaline (tocolysis)", "Mirabegron (beta-3)"],
      antagonists: ["Propranolol", "Timolol", "Nadolol (non-selective beta-blockers)"]
    }
  },
  {
    name: "Muscarinic M2 & M3",
    gProtein: "Gi (M2) & Gq (M3)",
    secondMessenger: "M2: Decreases cAMP; M3: Increases IP3/DAG & Calcium",
    majorLocations: ["M2: Heart (SA/AV nodes); M3: Exocrine glands, smooth muscle, vascular endothelium (NO release)"],
    keyPhysiologicalEffects: [
      "M2: Bradycardia & decreased AV node conduction velocity",
      "M3: Bronchoconstriction & increased mucus secretion",
      "M3: Pupillary miosis (sphincter pupillae) & ciliary muscle accommodation",
      "M3: Salivation, lacrimation, urination, defecation (DUMBBELSS)"
    ],
    pharmacologyAgents: {
      agonists: ["Bethanechol (urinary retention)", "Pilocarpine (glaucoma)", "Methacholine (asthma challenge)"],
      antagonists: ["Atropine (organophosphate poisoning)", "Ipratropium (COPD)", "Oxybutynin (urge incontinence)"]
    }
  }
];

export const PhysiologyAutonomicsView: React.FC<{
  onSaveToRecall: (card: {
    front: string;
    back: string;
    clinicalPearl: string;
    highYieldTag: string;
  }) => void;
}> = ({ onSaveToRecall }) => {
  const [activeTab, setActiveTab] = useState<"pv_loops" | "autonomics">("pv_loops");
  const [selectedLoop, setSelectedLoop] = useState<PvLoopState>(PV_LOOP_PRESETS[0]);
  const [savedStatus, setSavedStatus] = useState<Record<string, boolean>>({});

  const handleSaveLoopCard = (loop: PvLoopState) => {
    onSaveToRecall({
      front: `[Preclinical Physiology - PV Loops: ${loop.name}]\nHow do EDV, ESV, peak pressure, and isovolumetric phases change in ${loop.name}?`,
      back: `• Condition: ${loop.condition}\n• EDV: ${loop.edv} mL · ESV: ${loop.esv} mL\n• Peak LV Pressure: ${loop.peakPressure} mmHg\n• Pulse Pressure: ${loop.pulsePressure}\n• Isovolumetric Phases: ${loop.isovolumetricPhasesIntact ? "Intact" : "Lost / Distorted"}\n\nKey Mechanism: ${loop.description}\nMurmur: ${loop.murmur}`,
      clinicalPearl: loop.pearl,
      highYieldTag: "physiology",
    });
    setSavedStatus((prev) => ({ ...prev, [loop.id]: true }));
  };

  const handleSaveReceptorCard = (rec: AutonomicReceptor) => {
    onSaveToRecall({
      front: `[Preclinical Autonomic Pharmacology - ${rec.name}]\nWhat G-protein, second messenger, major locations, and physiological effects characterize ${rec.name}?`,
      back: `• G-Protein: ${rec.gProtein}\n• Second Messenger: ${rec.secondMessenger}\n• Locations: ${rec.majorLocations.join(", ")}\n• Effects: ${rec.keyPhysiologicalEffects.join(", ")}\n\nAgonists: ${rec.pharmacologyAgents.agonists.join(", ")}\nAntagonists: ${rec.pharmacologyAgents.antagonists.join(", ")}`,
      clinicalPearl: `G-Protein mnemonic: HAVe 1 M&M (H1, A1, V1, M1, M3 = Gq). MAD 2s (M2, A2, D2 = Gi). All others are Gs (B1, B2, B3, D1, H2, V2).`,
      highYieldTag: "autonomic_physiology",
    });
    setSavedStatus((prev) => ({ ...prev, [rec.name]: true }));
  };

  return (
    <div className="max-w-6xl mx-auto p-4 md:p-6 space-y-6 animate-fadeIn">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[var(--border-color)] pb-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium bg-[var(--color-accent-soft)] text-[var(--color-accent)] mb-1">
            <Heart className="w-3.5 h-3.5" />
            <span>Preclinical Basic Sciences & Hemodynamics</span>
          </div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">
            Physiology & Autonomics Simulator
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Ventricular Pressure-Volume loops, Frank-Starling mechanics, and autonomic G-protein receptor pharmacodynamics.
          </p>
        </div>

        {/* Tab Toggle */}
        <div className="flex items-center rounded-xl border border-[var(--border-color)] bg-[var(--surface-color)] p-1">
          <button
            type="button"
            onClick={() => setActiveTab("pv_loops")}
            className={`px-4 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
              activeTab === "pv_loops"
                ? "bg-[var(--color-accent)] text-white shadow-sm"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            <span>Pressure-Volume Loops</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("autonomics")}
            className={`px-4 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
              activeTab === "autonomics"
                ? "bg-[var(--color-accent)] text-white shadow-sm"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            <span>Autonomic Receptors</span>
          </button>
        </div>
      </div>

      {/* PV Loops Tab */}
      {activeTab === "pv_loops" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Preset Buttons */}
          <div className="lg:col-span-4 space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-2">
              Valvular & Hemodynamic States
            </h3>
            {PV_LOOP_PRESETS.map((loop) => (
              <div
                key={loop.id}
                onClick={() => setSelectedLoop(loop)}
                className={`p-3.5 rounded-2xl border cursor-pointer transition space-y-1 ${
                  selectedLoop.id === loop.id
                    ? "border-[var(--color-accent)] bg-[var(--color-accent-soft)]/30 shadow-sm"
                    : "border-[var(--border-color)] bg-[var(--surface-color)] hover:border-[var(--color-accent)]/50"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-[var(--text-primary)]">{loop.name}</span>
                  <span className="text-xs font-mono text-[var(--text-secondary)]">{loop.peakPressure} mmHg</span>
                </div>
                <p className="text-xs text-[var(--text-secondary)] line-clamp-1">
                  {loop.condition}
                </p>
              </div>
            ))}
          </div>

          {/* PV Loop Diagrammatic Card */}
          <div className="lg:col-span-8 rounded-2xl border border-[var(--border-color)] bg-[var(--surface-color)] p-6 shadow-sm space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--border-color)] pb-4">
              <div>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[var(--color-accent-soft)] text-[var(--color-accent)]">
                  Hemodynamic PV Loop
                </span>
                <h2 className="text-xl font-bold text-[var(--text-primary)] mt-1">
                  {selectedLoop.name}
                </h2>
                <p className="text-xs text-[var(--text-secondary)]">{selectedLoop.condition}</p>
              </div>

              <button
                type="button"
                onClick={() => handleSaveLoopCard(selectedLoop)}
                disabled={savedStatus[selectedLoop.id]}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium transition cursor-pointer shrink-0 ${
                  savedStatus[selectedLoop.id]
                    ? "bg-emerald-500/10 text-emerald-600 border border-emerald-500/30"
                    : "bg-[var(--surface-hover)] text-[var(--text-primary)] hover:border-[var(--color-accent)]"
                }`}
              >
                {savedStatus[selectedLoop.id] ? (
                  <CheckCircle2 className="w-4 h-4" />
                ) : (
                  <BookmarkPlus className="w-4 h-4" />
                )}
                <span>{savedStatus[selectedLoop.id] ? "Saved to Recall" : "Save PV Flashcard"}</span>
              </button>
            </div>

            {/* Loop Metric Stats */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono text-xs">
              <div className="p-3 rounded-xl bg-[var(--surface-hover)] border border-[var(--border-color)] text-center">
                <span className="block text-[11px] font-sans text-[var(--text-secondary)]">End-Diastolic Vol (Preload)</span>
                <span className="text-lg font-bold text-[var(--text-primary)]">{selectedLoop.edv} mL</span>
              </div>
              <div className="p-3 rounded-xl bg-[var(--surface-hover)] border border-[var(--border-color)] text-center">
                <span className="block text-[11px] font-sans text-[var(--text-secondary)]">End-Systolic Vol (ESV)</span>
                <span className="text-lg font-bold text-[var(--text-primary)]">{selectedLoop.esv} mL</span>
              </div>
              <div className="p-3 rounded-xl bg-[var(--surface-hover)] border border-[var(--border-color)] text-center">
                <span className="block text-[11px] font-sans text-[var(--text-secondary)]">Peak Systolic Pressure</span>
                <span className="text-lg font-bold text-rose-600">{selectedLoop.peakPressure} mmHg</span>
              </div>
              <div className="p-3 rounded-xl bg-[var(--surface-hover)] border border-[var(--border-color)] text-center">
                <span className="block text-[11px] font-sans text-[var(--text-secondary)]">Stroke Volume</span>
                <span className="text-lg font-bold text-emerald-600">
                  {selectedLoop.edv - selectedLoop.esv} mL
                </span>
              </div>
            </div>

            {/* Simulated PV Loop Graph Canvas */}
            <div className="p-6 rounded-2xl border border-[var(--border-color)] bg-neutral-950 text-neutral-100 font-mono text-xs space-y-4">
              <div className="flex items-center justify-between text-neutral-400 border-b border-neutral-800 pb-2">
                <span className="text-emerald-400 font-bold">LEFT VENTRICULAR PRESSURE (Y) vs VOLUME (X)</span>
                <span>PULSE PRESSURE: {selectedLoop.pulsePressure}</span>
              </div>

              <div className="p-4 rounded-xl bg-neutral-900 border border-neutral-800 space-y-2">
                <div className="text-neutral-300 font-serif leading-relaxed">
                  {selectedLoop.description}
                </div>
                <div className="text-amber-400 text-xs font-sans">
                  <strong>Auscultatory Finding:</strong> {selectedLoop.murmur}
                </div>
              </div>
            </div>

            {/* Board Examination Pearl */}
            <div className="rounded-xl border border-[var(--color-accent)]/30 bg-[var(--color-accent-soft)]/30 p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-bold text-[var(--color-accent)] uppercase tracking-wider">
                <Sparkles className="w-4 h-4" />
                <span>Preclinical Cardiovascular Physiology Pearl</span>
              </div>
              <p className="text-xs text-[var(--text-primary)] leading-relaxed font-serif">
                {selectedLoop.pearl}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Autonomic Receptors Tab */}
      {activeTab === "autonomics" && (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl border border-[var(--border-color)] bg-[var(--surface-color)] text-xs text-[var(--text-secondary)]">
            <strong className="text-[var(--text-primary)]">High-Yield G-Protein Rule:</strong> HAVe 1 M&M (H1, Alpha-1, V1, M1, M3 = Gq / Phospholipase C / Calcium). MAD 2s (M2, Alpha-2, D2 = Gi / Inhibits cAMP). All remaining receptors are Gs (Beta-1, Beta-2, Beta-3, D1, H2, V2 = Stimulates cAMP).
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {AUTONOMIC_RECEPTORS.map((rec) => (
              <div
                key={rec.name}
                className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-color)] p-5 shadow-sm space-y-3 flex flex-col justify-between"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="px-2.5 py-0.5 rounded text-xs font-mono font-bold bg-[var(--color-accent-soft)] text-[var(--color-accent)]">
                      {rec.name}
                    </span>
                    <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-[var(--surface-hover)] text-[var(--text-primary)]">
                      {rec.gProtein} Linked
                    </span>
                  </div>

                  <div>
                    <span className="text-[11px] font-mono text-[var(--text-secondary)] block">
                      Second Messenger: {rec.secondMessenger}
                    </span>
                  </div>

                  <div className="space-y-1">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                      Key Target Actions:
                    </span>
                    <ul className="text-xs text-[var(--text-primary)] space-y-0.5 list-disc list-inside">
                      {rec.keyPhysiologicalEffects.map((eff, i) => (
                        <li key={i}>{eff}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="p-3 rounded-xl bg-[var(--surface-hover)] border border-[var(--border-color)] text-xs space-y-1">
                    <div className="text-[var(--color-accent)] font-bold">Representative Pharmacology:</div>
                    <div><span className="text-[var(--text-secondary)]">Agonists:</span> {rec.pharmacologyAgents.agonists.join(", ")}</div>
                    <div><span className="text-[var(--text-secondary)]">Antagonists:</span> {rec.pharmacologyAgents.antagonists.join(", ")}</div>
                  </div>
                </div>

                <div className="pt-3 border-t border-[var(--border-color)] flex justify-end">
                  <button
                    type="button"
                    onClick={() => handleSaveReceptorCard(rec)}
                    disabled={savedStatus[rec.name]}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium transition cursor-pointer ${
                      savedStatus[rec.name]
                        ? "bg-emerald-500/10 text-emerald-600 border border-emerald-500/30"
                        : "bg-[var(--surface-hover)] border border-[var(--border-color)] text-[var(--text-primary)] hover:border-[var(--color-accent)]"
                    }`}
                  >
                    {savedStatus[rec.name] ? <CheckCircle2 className="w-3.5 h-3.5" /> : <BookmarkPlus className="w-3.5 h-3.5" />}
                    <span>{savedStatus[rec.name] ? "Saved to Recall" : "Save Autonomic Card"}</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
