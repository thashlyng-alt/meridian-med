import React, { useState, useMemo } from "react";
import {
  Activity,
  Calculator,
  Pill,
  CheckCircle2,
  BookmarkPlus,
  Sparkles,
  Layers,
  ArrowRight,
  TrendingUp,
} from "lucide-react";

interface NephronSegment {
  id: string;
  name: string;
  transporters: string[];
  waterPermeability: string;
  diureticTarget: string;
  electrolyteHandling: string;
  clinicalRelevance: string;
}

const NEPHRON_SEGMENTS: NephronSegment[] = [
  {
    id: "pct",
    name: "Proximal Convoluted Tubule (PCT)",
    transporters: ["Na+/H+ antiporter (NHE3)", "Na+/Glucose cotransporter (SGLT2)", "Carbonic Anhydrase (CA-IV and CA-II)"],
    waterPermeability: "Isosmotic reabsorption of water following solutes (~65% of filtered load).",
    diureticTarget: "Acetazolamide (Carbonic anhydrase inhibitor) & SGLT2 Inhibitors (Empagliflozin)",
    electrolyteHandling: "Reabsorbs ~65% Na+, K+, Cl-, and 100% of filtered glucose and amino acids. Generates and reabsorbs HCO3-.",
    clinicalRelevance: "Fanconi syndrome: Generalized PCT dysfunction leading to glucosuria with normal blood sugar, aminoaciduria, phosphaturia (rickets/osteomalacia), and Type 2 (Proximal) Renal Tubular Acidosis."
  },
  {
    id: "tal",
    name: "Thick Ascending Limb of Loop of Henle (TAL)",
    transporters: ["Na+/K+/2Cl- cotransporter (NKCC2)", "ROMK apical potassium channel", "Paracellular Ca2+ and Mg2+ lumen-positive gradient"],
    waterPermeability: "COMPLETELY IMPERMEABLE TO WATER (diluting segment).",
    diureticTarget: "Loop Diuretics (Furosemide, Bumetanide, Torsemide)",
    electrolyteHandling: "Reabsorbs ~25% of filtered Na+, K+, Cl-. Drives paracellular reabsorption of Ca2+ and Mg2+.",
    clinicalRelevance: "Bartter Syndrome: Autosomal recessive defect in NKCC2 cotransporter mimicking chronic loop diuretic use (severe hypokalemia, hypochloremic metabolic alkalosis, hypercalciuria with nephrocalcinosis)."
  },
  {
    id: "dct",
    name: "Early Distal Convoluted Tubule (DCT)",
    transporters: ["Na+/Cl- cotransporter (NCC)", "Apical TRPV5 calcium channel regulated by Parathyroid Hormone (PTH)"],
    waterPermeability: "COMPLETELY IMPERMEABLE TO WATER (further dilutes tubular fluid).",
    diureticTarget: "Thiazide Diuretics (Hydrochlorothiazide, Chlorthalidone)",
    electrolyteHandling: "Reabsorbs ~5% of filtered Na+ and Cl-. Active Ca2+ reabsorption stimulated by PTH.",
    clinicalRelevance: "Gitelman Syndrome: Autosomal recessive defect in NCC cotransporter mimicking chronic thiazide use (hypokalemic metabolic alkalosis, hypomagnesemia, but HYPOCALCIURIA)."
  },
  {
    id: "collecting_duct",
    name: "Cortical Collecting Duct (CCD)",
    transporters: ["Epithelial Sodium Channel (ENaC) on Principal cells", "H+-ATPase on alpha-Intercalated cells", "Aquaporin-2 under ADH control"],
    waterPermeability: "Variable: Highly permeable to water ONLY in the presence of Vasopressin / ADH (V2 receptor -> Aquaporin-2).",
    diureticTarget: "Potassium-Sparing Diuretics: Aldosterone antagonists (Spironolactone) & ENaC blockers (Amiloride)",
    electrolyteHandling: "Aldosterone stimulates ENaC Na+ reabsorption and K+ / H+ secretion into urine.",
    clinicalRelevance: "Liddle Syndrome: Gain-of-function mutation in ENaC causing constitutively active Na+ reabsorption (early hypertension, hypokalemia, metabolic alkalosis, but UNDETECTABLE aldosterone and renin)."
  }
];

interface DiureticClass {
  className: string;
  agents: string[];
  siteOfAction: string;
  molecularTarget: string;
  urineElectrolyteEffect: string;
  acidBaseEffect: string;
  calciumEffect: string;
  pearl: string;
}

const DIURETICS_DATA: DiureticClass[] = [
  {
    className: "Carbonic Anhydrase Inhibitors",
    agents: ["Acetazolamide", "Dorzolamide (topical)"],
    siteOfAction: "Proximal Convoluted Tubule (PCT)",
    molecularTarget: "Inhibits membrane and cytoplasmic Carbonic Anhydrase, preventing HCO3- reabsorption",
    urineElectrolyteEffect: "Increases urine Na+, K+, and HCO3- (alkalinizes urine)",
    acidBaseEffect: "Normal Anion Gap Hyperchloremic Metabolic Acidosis (Type 2 RTA)",
    calciumEffect: "Promotes calcium phosphate stone precipitation due to alkaline urine",
    pearl: "Clinical uses: Glaucoma (decreases aqueous humor production), Idiopathic Intracranial Hypertension (pseudotumor cerebri), and Altitude Sickness prophylaxis (compensatory metabolic acidosis stimulates ventilation)."
  },
  {
    className: "Loop Diuretics",
    agents: ["Furosemide", "Bumetanide", "Torsemide", "Ethacrynic acid (non-sulfa)"],
    siteOfAction: "Thick Ascending Limb (TAL) of Loop of Henle",
    molecularTarget: "Inhibits Na+/K+/2Cl- cotransporter (NKCC2), abolishing the corticomedullary osmotic gradient",
    urineElectrolyteEffect: "Massive excretion of Na+, Cl-, K+, and H+",
    acidBaseEffect: "Hypokalemic, Hypochloremic Metabolic Alkalosis",
    calciumEffect: "HYPOCALCEMIA & Hypercalciuria ('Loops LOSE calcium')",
    pearl: "Mnemonic for Loop Diuretic Toxicities: OHH DANG! Ototoxicity, Hypokalemia/Hypomagnesemia/Hypocalcemia, Dehydration, Allergy (sulfa), Nephritis (interstitial), Gout (hyperuricemia)."
  },
  {
    className: "Thiazide Diuretics",
    agents: ["Hydrochlorothiazide (HCTZ)", "Chlorthalidone", "Indapamide", "Metolazone"],
    siteOfAction: "Early Distal Convoluted Tubule (DCT)",
    molecularTarget: "Inhibits Na+/Cl- cotransporter (NCC)",
    urineElectrolyteEffect: "Increases urine Na+, Cl-, and K+",
    acidBaseEffect: "Hypokalemic Metabolic Alkalosis",
    calciumEffect: "HYPERCALCEMIA & Hypocalciuria ('Thiazides TAKE calcium')",
    pearl: "Mnemonic for Thiazide Toxicities: HyperGLUC! HyperGlycemia, HyperLipidemia, HyperUricemia (gout flare), and HyperCalcemia. Ideal first-line antihypertensive in osteoporotic patients due to calcium-sparing effect!"
  },
  {
    className: "Potassium-Sparing Diuretics",
    agents: ["Spironolactone, Eplerenone (Aldosterone antagonists)", "Amiloride, Triamterene (ENaC blockers)"],
    siteOfAction: "Cortical Collecting Tubule (Principal Cells)",
    molecularTarget: "Competitively blocks mineralocorticoid receptors or directly blocks ENaC sodium channels",
    urineElectrolyteEffect: "Mild natriuresis with POTASSIUM RETENTION",
    acidBaseEffect: "Hyperkalemic Metabolic Acidosis (Type 4 RTA profile)",
    calciumEffect: "No significant direct calcium effect",
    pearl: "Spironolactone also blocks androgen receptors, causing gynecomastia, decreased libido, and impotence in males. Eplerenone is a more selective aldosterone blocker with minimal antiandrogenic side effects!"
  }
];

export const RenalPhysiologyView: React.FC<{
  onSaveToRecall: (card: {
    front: string;
    back: string;
    clinicalPearl: string;
    highYieldTag: string;
  }) => void;
}> = ({ onSaveToRecall }) => {
  const [activeTab, setActiveTab] = useState<"nephron" | "diuretics" | "clearance">("diuretics");
  const [selectedSegment, setSelectedSegment] = useState<NephronSegment>(NEPHRON_SEGMENTS[1]);
  const [selectedDiuretic, setSelectedDiuretic] = useState<DiureticClass>(DIURETICS_DATA[1]);
  const [savedStatus, setSavedStatus] = useState<Record<string, boolean>>({});

  // Clearance Calculator Inputs
  const [uInulin, setUInulin] = useState<number>(100); // mg/mL
  const [pInulin, setPInulin] = useState<number>(1); // mg/mL
  const [urineFlowV, setUrineFlowV] = useState<number>(1.2); // mL/min
  const [uPah, setUPah] = useState<number>(500); // mg/mL
  const [pPah, setPPah] = useState<number>(1); // mg/mL
  const [hematocrit, setHematocrit] = useState<number>(0.45); // 45%

  const clearanceResults = useMemo(() => {
    const safePInulin = Math.max(0.01, Number.isFinite(pInulin) ? pInulin : 1);
    const safePPah = Math.max(0.01, Number.isFinite(pPah) ? pPah : 1);
    const safeHct = Math.min(0.85, Math.max(0.05, Number.isFinite(hematocrit) ? hematocrit : 0.45));
    const safeUInulin = Math.max(0, Number.isFinite(uInulin) ? uInulin : 0);
    const safeUPah = Math.max(0, Number.isFinite(uPah) ? uPah : 0);
    const safeV = Math.max(0, Number.isFinite(urineFlowV) ? urineFlowV : 0);

    const gfr = (safeUInulin * safeV) / safePInulin; // mL/min
    const rpf = (safeUPah * safeV) / safePPah; // mL/min
    const rbf = rpf / (1 - safeHct);
    const ff = rpf > 0 ? (gfr / rpf) * 100 : 0; // %

    return {
      gfr: Math.round(gfr),
      rpf: Math.round(rpf),
      rbf: Math.round(rbf),
      ff: Math.round(ff),
    };
  }, [uInulin, pInulin, urineFlowV, uPah, pPah, hematocrit]);

  const handleSaveDiureticCard = (d: DiureticClass) => {
    onSaveToRecall({
      front: `[Preclinical Renal Pharmacology - ${d.className}]\nWhat is the site of action, molecular target, acid-base effect, and calcium effect of ${d.className}?`,
      back: `• Site: ${d.siteOfAction}\n• Target: ${d.molecularTarget}\n• Acid-Base: ${d.acidBaseEffect}\n• Calcium Handling: ${d.calciumEffect}\n• Examples: ${d.agents.join(", ")}`,
      clinicalPearl: d.pearl,
      highYieldTag: "renal_physiology",
    });
    setSavedStatus((prev) => ({ ...prev, [d.className]: true }));
  };

  const handleSaveClearanceCard = () => {
    onSaveToRecall({
      front: `[Preclinical Renal Physiology - Clearance & Hemodynamics]\nHow are GFR, RPF, RBF, and Filtration Fraction (FF) calculated, and what are their normal values?`,
      back: `• GFR = Inulin Clearance = (U_inulin × V) / P_inulin (~100–125 mL/min)\n• RPF = PAH Clearance = (U_PAH × V) / P_PAH (~600 mL/min)\n• RBF = RPF / (1 - Hematocrit) (~1000–1200 mL/min, 20–25% of cardiac output)\n• Filtration Fraction (FF) = GFR / RPF (Normal ~20%)\n\nArteriole Regulation:\n• Constrict Afferent: GFR ↓, RPF ↓, FF unchanged\n• Constrict Efferent: GFR ↑, RPF ↓, FF ↑`,
      clinicalPearl: "Inulin is freely filtered, neither reabsorbed nor secreted -> clearance equals GFR! PAH is completely cleared from blood by filtration and active secretion -> clearance equals RPF!",
      highYieldTag: "renal_clearance",
    });
    setSavedStatus((prev) => ({ ...prev, clearance: true }));
  };

  return (
    <div className="max-w-6xl mx-auto p-4 md:p-6 space-y-6 animate-fadeIn">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[var(--border-color)] pb-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium bg-[var(--color-accent-soft)] text-[var(--color-accent)] mb-1">
            <Activity className="w-3.5 h-3.5" />
            <span>Preclinical Basic Sciences & Renal Physiology</span>
          </div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">
            Renal Physiology, Nephron & Diuretics Compass
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Segmental tubular transport, GFR clearance formulas, and diuretic electrolyte signatures.
          </p>
        </div>

        {/* Tab Toggle */}
        <div className="flex items-center rounded-xl border border-[var(--border-color)] bg-[var(--surface-color)] p-1">
          <button
            type="button"
            onClick={() => setActiveTab("diuretics")}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
              activeTab === "diuretics"
                ? "bg-[var(--color-accent)] text-white shadow-sm"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Pill className="w-3.5 h-3.5" />
            <span>Diuretic Classes</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("nephron")}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
              activeTab === "nephron"
                ? "bg-[var(--color-accent)] text-white shadow-sm"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Nephron Segments</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("clearance")}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
              activeTab === "clearance"
                ? "bg-[var(--color-accent)] text-white shadow-sm"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Calculator className="w-3.5 h-3.5" />
            <span>Clearance Calculator</span>
          </button>
        </div>
      </div>

      {/* Diuretics Tab */}
      {activeTab === "diuretics" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-2">
              Major Diuretic Classes
            </h3>
            {DIURETICS_DATA.map((d) => (
              <div
                key={d.className}
                onClick={() => setSelectedDiuretic(d)}
                className={`p-3.5 rounded-2xl border cursor-pointer transition space-y-1 ${
                  selectedDiuretic.className === d.className
                    ? "border-[var(--color-accent)] bg-[var(--color-accent-soft)]/30 shadow-sm"
                    : "border-[var(--border-color)] bg-[var(--surface-color)] hover:border-[var(--color-accent)]/50"
                }`}
              >
                <h4 className="text-sm font-bold text-[var(--text-primary)]">{d.className}</h4>
                <p className="text-xs text-[var(--text-secondary)] line-clamp-1">{d.siteOfAction}</p>
              </div>
            ))}
          </div>

          <div className="lg:col-span-8 rounded-2xl border border-[var(--border-color)] bg-[var(--surface-color)] p-6 shadow-sm space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--border-color)] pb-4">
              <div>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[var(--color-accent-soft)] text-[var(--color-accent)]">
                  {selectedDiuretic.siteOfAction}
                </span>
                <h2 className="text-xl font-bold text-[var(--text-primary)] mt-1">
                  {selectedDiuretic.className}
                </h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  Agents: {selectedDiuretic.agents.join(", ")}
                </p>
              </div>

              <button
                type="button"
                onClick={() => handleSaveDiureticCard(selectedDiuretic)}
                disabled={savedStatus[selectedDiuretic.className]}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium transition cursor-pointer shrink-0 ${
                  savedStatus[selectedDiuretic.className]
                    ? "bg-emerald-500/10 text-emerald-600 border border-emerald-500/30"
                    : "bg-[var(--surface-hover)] text-[var(--text-primary)] hover:border-[var(--color-accent)]"
                }`}
              >
                {savedStatus[selectedDiuretic.className] ? (
                  <CheckCircle2 className="w-4 h-4" />
                ) : (
                  <BookmarkPlus className="w-4 h-4" />
                )}
                <span>{savedStatus[selectedDiuretic.className] ? "Saved to Recall" : "Save Diuretic Card"}</span>
              </button>
            </div>

            {/* Molecular Target & Acid Base */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 font-mono text-xs">
              <div className="p-3.5 rounded-xl bg-[var(--surface-hover)] border border-[var(--border-color)] space-y-1">
                <span className="text-[11px] font-sans font-bold uppercase tracking-wider text-[var(--color-accent)] block">
                  Molecular Transporter Target
                </span>
                <p className="text-xs text-[var(--text-primary)] font-serif leading-relaxed">
                  {selectedDiuretic.molecularTarget}
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-[var(--surface-hover)] border border-[var(--border-color)] space-y-1">
                <span className="text-[11px] font-sans font-bold uppercase tracking-wider text-rose-600 block">
                  Acid-Base & Potassium Effect
                </span>
                <p className="text-xs text-[var(--text-primary)] font-serif leading-relaxed">
                  {selectedDiuretic.acidBaseEffect}
                </p>
              </div>
            </div>

            {/* Calcium Handling Highlight */}
            <div className="p-4 rounded-xl border border-indigo-500/30 bg-indigo-500/10 space-y-1">
              <div className="text-xs font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
                Calcium Excretion & Handling
              </div>
              <p className="text-xs text-[var(--text-primary)] font-bold font-mono">
                {selectedDiuretic.calciumEffect}
              </p>
            </div>

            {/* Board Pearl */}
            <div className="rounded-xl border border-[var(--color-accent)]/30 bg-[var(--color-accent-soft)]/30 p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-bold text-[var(--color-accent)] uppercase tracking-wider">
                <Sparkles className="w-4 h-4" />
                <span>Preclinical Renal Pharmacology Pearl</span>
              </div>
              <p className="text-xs text-[var(--text-primary)] leading-relaxed font-serif">
                {selectedDiuretic.pearl}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Nephron Segments Tab */}
      {activeTab === "nephron" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-2">
              Tubular Segments
            </h3>
            {NEPHRON_SEGMENTS.map((seg) => (
              <div
                key={seg.id}
                onClick={() => setSelectedSegment(seg)}
                className={`p-3.5 rounded-2xl border cursor-pointer transition space-y-1 ${
                  selectedSegment.id === seg.id
                    ? "border-[var(--color-accent)] bg-[var(--color-accent-soft)]/30 shadow-sm"
                    : "border-[var(--border-color)] bg-[var(--surface-color)] hover:border-[var(--color-accent)]/50"
                }`}
              >
                <h4 className="text-sm font-bold text-[var(--text-primary)]">{seg.name}</h4>
                <p className="text-xs text-[var(--text-secondary)] line-clamp-1">{seg.transporters[0]}</p>
              </div>
            ))}
          </div>

          <div className="lg:col-span-8 rounded-2xl border border-[var(--border-color)] bg-[var(--surface-color)] p-6 shadow-sm space-y-5">
            <div className="border-b border-[var(--border-color)] pb-3">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[var(--color-accent-soft)] text-[var(--color-accent)]">
                Nephron Transport Physiology
              </span>
              <h2 className="text-xl font-bold text-[var(--text-primary)] mt-1">
                {selectedSegment.name}
              </h2>
            </div>

            <div className="space-y-3 font-mono text-xs">
              <div className="p-3.5 rounded-xl border border-[var(--border-color)] bg-[var(--surface-hover)] space-y-1">
                <span className="font-sans font-bold text-[var(--color-accent)] block uppercase tracking-wider text-[11px]">
                  Key Transporters & Channels
                </span>
                <ul className="text-xs text-[var(--text-primary)] font-serif list-disc list-inside space-y-0.5">
                  {selectedSegment.transporters.map((tr, i) => (
                    <li key={i}>{tr}</li>
                  ))}
                </ul>
              </div>

              <div className="p-3.5 rounded-xl border border-[var(--border-color)] bg-[var(--surface-hover)] space-y-1">
                <span className="font-sans font-bold text-[var(--color-accent)] block uppercase tracking-wider text-[11px]">
                  Water Permeability & Solute Transport
                </span>
                <p className="text-xs text-[var(--text-primary)] font-serif">
                  {selectedSegment.waterPermeability}
                </p>
              </div>

              <div className="p-3.5 rounded-xl border border-rose-500/30 bg-rose-500/10 space-y-1">
                <span className="font-sans font-bold text-rose-700 dark:text-rose-300 block uppercase tracking-wider text-[11px]">
                  Clinical Genetic Correlate
                </span>
                <p className="text-xs text-[var(--text-primary)] font-serif">
                  {selectedSegment.clinicalRelevance}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Clearance Calculator Tab */}
      {activeTab === "clearance" && (
        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-color)] p-6 shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--border-color)] pb-4">
            <div>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[var(--color-accent-soft)] text-[var(--color-accent)]">
                Quantitative Renal Clearance
              </span>
              <h2 className="text-xl font-bold text-[var(--text-primary)] mt-1">
                GFR, RPF & Filtration Fraction (FF) Calculator
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Inulin Clearance = GFR · PAH Clearance = RPF · FF = GFR / RPF (~20%)
              </p>
            </div>

            <button
              type="button"
              onClick={handleSaveClearanceCard}
              disabled={savedStatus.clearance}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium transition cursor-pointer shrink-0 ${
                savedStatus.clearance
                  ? "bg-emerald-500/10 text-emerald-600 border border-emerald-500/30"
                  : "bg-[var(--surface-hover)] text-[var(--text-primary)] hover:border-[var(--color-accent)]"
              }`}
            >
              {savedStatus.clearance ? <CheckCircle2 className="w-4 h-4" /> : <BookmarkPlus className="w-4 h-4" />}
              <span>{savedStatus.clearance ? "Saved to Recall" : "Save Clearance Card"}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs font-mono">
            <div className="p-4 rounded-xl border border-[var(--border-color)] bg-[var(--surface-hover)] space-y-3">
              <span className="font-bold font-sans text-[var(--text-primary)] block">Inulin Variables (GFR)</span>
              <div>
                <label className="block text-[11px] text-[var(--text-secondary)] mb-1">Urine Inulin (U_inulin): {uInulin} mg/mL</label>
                <input
                  type="range" min={10} max={200} value={uInulin}
                  onChange={(e) => setUInulin(Number(e.target.value))}
                  className="w-full accent-[var(--color-accent)] cursor-pointer"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[var(--text-secondary)] mb-1">Urine Flow Rate (V): {urineFlowV} mL/min</label>
                <input
                  type="range" min={0.5} max={3.0} step={0.1} value={urineFlowV}
                  onChange={(e) => setUrineFlowV(Number(e.target.value))}
                  className="w-full accent-[var(--color-accent)] cursor-pointer"
                />
              </div>
            </div>

            <div className="p-4 rounded-xl border border-[var(--border-color)] bg-[var(--surface-hover)] space-y-3">
              <span className="font-bold font-sans text-[var(--text-primary)] block">PAH Variables (RPF)</span>
              <div>
                <label className="block text-[11px] text-[var(--text-secondary)] mb-1">Urine PAH (U_PAH): {uPah} mg/mL</label>
                <input
                  type="range" min={100} max={800} value={uPah}
                  onChange={(e) => setUPah(Number(e.target.value))}
                  className="w-full accent-[var(--color-accent)] cursor-pointer"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[var(--text-secondary)] mb-1">Hematocrit (Hct): {Math.round(hematocrit * 100)}%</label>
                <input
                  type="range" min={0.25} max={0.60} step={0.01} value={hematocrit}
                  onChange={(e) => setHematocrit(Number(e.target.value))}
                  className="w-full accent-[var(--color-accent)] cursor-pointer"
                />
              </div>
            </div>

            {/* Computed Results */}
            <div className="p-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 flex flex-col justify-center space-y-2 text-center">
              <div>
                <span className="text-[11px] font-sans text-emerald-800 dark:text-emerald-300 font-bold block uppercase">
                  Calculated GFR
                </span>
                <span className="text-2xl font-bold font-mono text-[var(--text-primary)]">
                  {clearanceResults.gfr} mL/min
                </span>
              </div>
              <div>
                <span className="text-[11px] font-sans text-emerald-800 dark:text-emerald-300 font-bold block uppercase">
                  Filtration Fraction (FF)
                </span>
                <span className="text-xl font-bold font-mono text-[var(--color-accent)]">
                  {clearanceResults.ff}%
                </span>
              </div>
              <div className="text-[11px] text-[var(--text-secondary)] font-sans">
                RPF: {clearanceResults.rpf} mL/min · RBF: {clearanceResults.rbf} mL/min
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
