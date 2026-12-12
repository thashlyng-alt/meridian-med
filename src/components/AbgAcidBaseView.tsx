import React, { useState, useMemo } from "react";
import {
  Activity,
  Calculator,
  AlertCircle,
  CheckCircle2,
  BookmarkPlus,
  Sparkles,
  TrendingUp,
  RotateCcw,
  Info,
} from "lucide-react";

interface AbgPreset {
  id: string;
  name: string;
  description: string;
  pH: number;
  pCO2: number;
  hco3: number;
  na: number;
  cl: number;
  albumin?: number;
}

const ABG_PRESETS: AbgPreset[] = [
  {
    id: "dka",
    name: "Diabetic Ketoacidosis (DKA)",
    description: "21yo with polyuria, vomiting, and Kussmaul breathing. High anion gap acidosis with respiratory compensation.",
    pH: 7.18,
    pCO2: 20,
    hco3: 8,
    na: 135,
    cl: 98,
    albumin: 40,
  },
  {
    id: "copd",
    name: "Acute COPD Exacerbation",
    description: "68yo with severe dyspnea, somnolence, and barrel chest. Acute-on-chronic respiratory acidosis.",
    pH: 7.24,
    pCO2: 68,
    hco3: 32,
    na: 140,
    cl: 96,
    albumin: 40,
  },
  {
    id: "diarrhea",
    name: "Severe Diarrheal Loss (NAGMA)",
    description: "44yo with choleraic watery diarrhea. Normal anion gap hyperchloremic metabolic acidosis.",
    pH: 7.26,
    pCO2: 28,
    hco3: 13,
    na: 138,
    cl: 114,
    albumin: 40,
  },
  {
    id: "aspirin",
    name: "Salicylate (Aspirin) Overdose",
    description: "28yo with tinnitus, tachypnea, and diaphoresis. Classic mixed Respiratory Alkalosis + HAGMA.",
    pH: 7.42,
    pCO2: 24,
    hco3: 15,
    na: 140,
    cl: 102,
    albumin: 40,
  },
  {
    id: "mixed_vomit",
    name: "DKA with Severe Vomiting",
    description: "32yo with DKA and intractable vomiting. High Anion Gap Acidosis with superimposed Metabolic Alkalosis.",
    pH: 7.36,
    pCO2: 36,
    hco3: 20,
    na: 142,
    cl: 88,
    albumin: 40,
  },
];

export const AbgAcidBaseView: React.FC<{
  onSaveToRecall: (card: {
    front: string;
    back: string;
    clinicalPearl: string;
    highYieldTag: string;
  }) => void;
}> = ({ onSaveToRecall }) => {
  const [pH, setPH] = useState<number>(7.18);
  const [pCO2, setPCO2] = useState<number>(20);
  const [hco3, setHco3] = useState<number>(8);
  const [na, setNa] = useState<number>(135);
  const [cl, setCl] = useState<number>(98);
  const [albumin, setAlbumin] = useState<number>(40);
  const [savedStatus, setSavedStatus] = useState<boolean>(false);

  // Apply a preset
  const handleSelectPreset = (p: AbgPreset) => {
    setPH(p.pH);
    setPCO2(p.pCO2);
    setHco3(p.hco3);
    setNa(p.na);
    setCl(p.cl);
    setAlbumin(p.albumin || 40);
    setSavedStatus(false);
  };

  // 5-Step Diagnostic Calculation
  const interpretation = useMemo(() => {
    // 1. Primary Status
    let primaryAcidemia = pH < 7.35;
    let primaryAlkalemia = pH > 7.45;
    let normalPh = !primaryAcidemia && !primaryAlkalemia;

    let primaryStatusText = normalPh
      ? "Normal pH (7.35–7.45) — Check for mixed acid-base disorders"
      : primaryAcidemia
      ? "Acidemia (pH < 7.35)"
      : "Alkalemia (pH > 7.45)";

    // 2. Primary Process
    let isMetabolicAcidosis = hco3 < 22;
    let isRespiratoryAcidosis = pCO2 > 45;
    let isMetabolicAlkalosis = hco3 > 26;
    let isRespiratoryAlkalosis = pCO2 < 35;

    let primaryDisorders: string[] = [];
    if (primaryAcidemia) {
      if (isMetabolicAcidosis) primaryDisorders.push("Metabolic Acidosis");
      if (isRespiratoryAcidosis) primaryDisorders.push("Respiratory Acidosis");
    } else if (primaryAlkalemia) {
      if (isMetabolicAlkalosis) primaryDisorders.push("Metabolic Alkalosis");
      if (isRespiratoryAlkalosis) primaryDisorders.push("Respiratory Alkalosis");
    } else {
      if (isMetabolicAcidosis) primaryDisorders.push("Metabolic Acidosis");
      if (isRespiratoryAcidosis) primaryDisorders.push("Respiratory Acidosis");
      if (isMetabolicAlkalosis) primaryDisorders.push("Metabolic Alkalosis");
      if (isRespiratoryAlkalosis) primaryDisorders.push("Respiratory Alkalosis");
    }

    // 3. Anion Gap Calculation
    const unadjustedAg = na - (cl + hco3);
    // Albumin adjustment: for each 10g/L drop below 40, add 2.5 mEq/L
    const agAdjustment = (40 - albumin) * 0.25;
    const adjustedAg = unadjustedAg + (agAdjustment > 0 ? agAdjustment : 0);
    const hasHighAg = adjustedAg > 12;

    // 4. Compensation Analysis (Winter's formula for Metabolic Acidosis)
    let compensationText = "";
    if (isMetabolicAcidosis) {
      const expectedPco2 = 1.5 * hco3 + 8;
      const lowerBound = expectedPco2 - 2;
      const upperBound = expectedPco2 + 2;

      if (pCO2 >= lowerBound && pCO2 <= upperBound) {
        compensationText = `Appropriate Respiratory Compensation (Expected PaCO₂: ${lowerBound.toFixed(1)}–${upperBound.toFixed(1)} mmHg, Measured: ${pCO2} mmHg)`;
      } else if (pCO2 > upperBound) {
        compensationText = `Concurrent Respiratory Acidosis (Measured PaCO₂ ${pCO2} mmHg > Expected ${upperBound.toFixed(1)} mmHg)`;
      } else {
        compensationText = `Concurrent Respiratory Alkalosis (Measured PaCO₂ ${pCO2} mmHg < Expected ${lowerBound.toFixed(1)} mmHg)`;
      }
    } else if (isRespiratoryAcidosis) {
      // Acute vs chronic compensation
      const acuteExpectedHco3 = 24 + ((pCO2 - 40) / 10) * 1;
      const chronicExpectedHco3 = 24 + ((pCO2 - 40) / 10) * 3.5;
      compensationText = `Respiratory Acidosis Compensation Guide: Acute expected HCO₃⁻ ~${acuteExpectedHco3.toFixed(1)}, Chronic expected ~${chronicExpectedHco3.toFixed(1)} mEq/L (Measured: ${hco3} mEq/L)`;
    } else if (isMetabolicAlkalosis) {
      const expectedPco2 = 0.7 * (hco3 - 24) + 40;
      compensationText = `Metabolic Alkalosis: Expected PaCO₂ = 0.7 × (HCO₃⁻ - 24) + 40 ≈ ${expectedPco2.toFixed(1)} ± 2 mmHg (Measured: ${pCO2} mmHg)`;
    }

    // 5. Delta Gap / Delta-Delta Ratio for HAGMA
    let deltaText = "";
    let deltaRatio = 0;
    if (hasHighAg && hco3 < 24) {
      const deltaAg = adjustedAg - 12;
      const deltaHco3 = 24 - hco3;
      deltaRatio = deltaHco3 > 0 ? deltaAg / deltaHco3 : 0;

      if (deltaRatio < 0.8) {
        deltaText = `Delta Ratio: ${deltaRatio.toFixed(2)} (< 0.8) -> Mixed High Anion Gap & Normal Anion Gap Metabolic Acidosis (e.g., DKA + Diarrhea or RTA)`;
      } else if (deltaRatio >= 0.8 && deltaRatio <= 2.0) {
        deltaText = `Delta Ratio: ${deltaRatio.toFixed(2)} (0.8–2.0) -> Pure High Anion Gap Metabolic Acidosis (e.g., uncomplicated DKA or Lactic Acidosis)`;
      } else {
        deltaText = `Delta Ratio: ${deltaRatio.toFixed(2)} (> 2.0) -> Mixed High Anion Gap Acidosis + Superimposed Metabolic Alkalosis (e.g., DKA with Vomiting)`;
      }
    }

    return {
      primaryStatusText,
      primaryDisorders: primaryDisorders.length > 0 ? primaryDisorders : ["Eucapnic / Eubasic"],
      unadjustedAg,
      adjustedAg: Number(adjustedAg.toFixed(1)),
      hasHighAg,
      compensationText,
      deltaText,
      deltaRatio: Number(deltaRatio.toFixed(2)),
    };
  }, [pH, pCO2, hco3, na, cl, albumin]);

  const handleSaveCard = () => {
    onSaveToRecall({
      front: `[ABG Interpretation]\npH: ${pH} · PaCO₂: ${pCO2} mmHg · HCO₃⁻: ${hco3} mEq/L\nNa⁺: ${na} · Cl⁻: ${cl} · Albumin: ${albumin} g/L\nWhat is the primary disorder, Anion Gap, and compensation status?`,
      back: `• Primary Status: ${interpretation.primaryStatusText}\n• Primary Disorder(s): ${interpretation.primaryDisorders.join(" + ")}\n• Anion Gap: ${interpretation.adjustedAg} mEq/L (${interpretation.hasHighAg ? "High Anion Gap" : "Normal Anion Gap"})\n• Compensation: ${interpretation.compensationText || "None specified"}\n${interpretation.deltaText ? `• ${interpretation.deltaText}` : ""}`,
      clinicalPearl: "Winter's formula for metabolic acidosis: Expected PaCO₂ = 1.5 × [HCO₃⁻] + 8 ± 2. If measured PaCO₂ > expected, there is concurrent respiratory acidosis (failure of hyperventilation).",
      highYieldTag: "abg_acid_base",
    });
    setSavedStatus(true);
  };

  return (
    <div className="max-w-6xl mx-auto p-4 md:p-6 space-y-6 animate-fadeIn">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[var(--border-dim)] pb-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--color-accent)] mb-1">
            <Activity className="w-3.5 h-3.5" />
            <span>Acid-Base & Critical Care Diagnostics</span>
          </div>
          <h1 className="font-display text-xl sm:text-2xl font-semibold text-[var(--text-primary)]">
            Arterial Blood Gas (ABG) & Acid-Base Wizard
          </h1>
          <p className="text-sm text-[var(--text-muted)]">
            Automated 5-step diagnostic breakdown with Winter's formula compensation, albumin-adjusted Anion Gap, and Delta-Delta ratio.
          </p>
        </div>

        <button
          type="button"
          onClick={handleSaveCard}
          disabled={savedStatus}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-medium transition cursor-pointer whitespace-nowrap shrink-0 border ${
            savedStatus
              ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
              : "bg-[var(--color-accent)] border-transparent text-white hover:brightness-110"
          }`}
        >
          {savedStatus ? <CheckCircle2 className="w-4 h-4" /> : <BookmarkPlus className="w-4 h-4" />}
          <span>{savedStatus ? "Saved to Recall" : "Save ABG Flashcard"}</span>
        </button>
      </div>

      {/* Preset Buttons */}
      <div className="space-y-2">
        <span className="text-xs font-semibold text-[var(--text-muted)] block">
          Clinical Exam Presets
        </span>
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {ABG_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => handleSelectPreset(p)}
              className="px-3 py-1.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-surface)] hover:border-[var(--color-accent)] text-xs font-medium text-[var(--text-primary)] transition cursor-pointer whitespace-nowrap shrink-0"
            >
              {p.name}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Input Laboratory Sliders & Values */}
        <div className="lg:col-span-5 rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[var(--border-dim)] pb-3">
            <h3 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
              <Calculator className="w-4 h-4 text-[var(--color-accent)] shrink-0" />
              <span>Patient ABG & Electrolyte Inputs</span>
            </h3>
            <button
              type="button"
              onClick={() => handleSelectPreset(ABG_PRESETS[0])}
              className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
              title="Reset to default"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset</span>
            </button>
          </div>

          <div className="space-y-4">
            {/* pH */}
            <div className="space-y-1">
              <div className="flex justify-between text-xs font-mono tabular-nums">
                <span className="text-[var(--text-primary)] font-semibold">Arterial pH</span>
                <span className={`font-semibold ${pH < 7.35 ? "text-rose-600 dark:text-rose-400" : pH > 7.45 ? "text-indigo-600 dark:text-indigo-400" : "text-emerald-600 dark:text-emerald-400"}`}>
                  {pH.toFixed(2)} (Normal: 7.35–7.45)
                </span>
              </div>
              <input
                type="range"
                min={6.9}
                max={7.7}
                step={0.01}
                value={pH}
                onChange={(e) => setPH(Number(e.target.value))}
                className="w-full accent-[var(--color-accent)] cursor-pointer"
              />
            </div>

            {/* PaCO2 */}
            <div className="space-y-1">
              <div className="flex justify-between text-xs font-mono tabular-nums">
                <span className="text-[var(--text-primary)] font-semibold">PaCO₂ (mmHg)</span>
                <span className="font-semibold text-[var(--text-primary)]">
                  {pCO2} mmHg (Normal: 35–45)
                </span>
              </div>
              <input
                type="range"
                min={10}
                max={90}
                step={1}
                value={pCO2}
                onChange={(e) => setPCO2(Number(e.target.value))}
                className="w-full accent-[var(--color-accent)] cursor-pointer"
              />
            </div>

            {/* HCO3 */}
            <div className="space-y-1">
              <div className="flex justify-between text-xs font-mono tabular-nums">
                <span className="text-[var(--text-primary)] font-semibold">HCO₃⁻ (mEq/L)</span>
                <span className="font-semibold text-[var(--text-primary)]">
                  {hco3} mEq/L (Normal: 22–26)
                </span>
              </div>
              <input
                type="range"
                min={4}
                max={50}
                step={1}
                value={hco3}
                onChange={(e) => setHco3(Number(e.target.value))}
                className="w-full accent-[var(--color-accent)] cursor-pointer"
              />
            </div>

            {/* Electrolytes Grid */}
            <div className="grid grid-cols-3 gap-3 pt-2">
              <div>
                <label className="block text-[11px] font-mono font-semibold text-[var(--text-muted)] mb-1">
                  Na⁺ (mEq/L)
                </label>
                <input
                  type="number"
                  value={na}
                  onChange={(e) => setNa(Number(e.target.value))}
                  className="w-full px-3 py-1.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-xs font-mono tabular-nums text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-mono font-semibold text-[var(--text-muted)] mb-1">
                  Cl⁻ (mEq/L)
                </label>
                <input
                  type="number"
                  value={cl}
                  onChange={(e) => setCl(Number(e.target.value))}
                  className="w-full px-3 py-1.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-xs font-mono tabular-nums text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-mono font-semibold text-[var(--text-muted)] mb-1">
                  Albumin (g/L)
                </label>
                <input
                  type="number"
                  value={albumin}
                  onChange={(e) => setAlbumin(Number(e.target.value))}
                  className="w-full px-3 py-1.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-xs font-mono tabular-nums text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)]"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Diagnostic Analysis Output */}
        <div className="lg:col-span-7 space-y-4">
          <div className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-5 sm:p-6 space-y-5">
            <div>
              <span className="text-xs font-medium text-[var(--color-accent)]">
                Automated Diagnostic Result
              </span>
              <h2 className="text-xl font-semibold text-[var(--text-primary)] mt-1">
                {interpretation.primaryDisorders.join(" + ")}
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                {interpretation.primaryStatusText}
              </p>
            </div>

            {/* Metric Summary Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 font-mono tabular-nums text-xs">
              <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] text-center">
                <span className="block text-[11px] font-sans text-[var(--text-muted)]">Anion Gap</span>
                <span className={`text-lg font-semibold ${interpretation.hasHighAg ? "text-rose-600 dark:text-rose-400" : "text-emerald-600 dark:text-emerald-400"}`}>
                  {interpretation.adjustedAg} mEq/L
                </span>
                <span className="block text-[11px] text-[var(--text-muted)] font-sans">
                  {interpretation.hasHighAg ? "Elevated (>12)" : "Normal (8–12)"}
                </span>
              </div>

              <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] text-center">
                <span className="block text-[11px] font-sans text-[var(--text-muted)]">PaCO₂ Offset</span>
                <span className="text-lg font-semibold text-[var(--text-primary)]">
                  {pCO2 < 35 ? "Hypocapnia" : pCO2 > 45 ? "Hypercapnia" : "Eucapnia"}
                </span>
                <span className="block text-[11px] text-[var(--text-muted)] font-sans">
                  {pCO2} mmHg
                </span>
              </div>

              <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] text-center col-span-2 sm:col-span-1">
                <span className="block text-[11px] font-sans text-[var(--text-muted)]">Delta-Delta Ratio</span>
                <span className="text-lg font-semibold text-[var(--color-accent)]">
                  {interpretation.deltaRatio > 0 ? interpretation.deltaRatio : "N/A"}
                </span>
                <span className="block text-[11px] text-[var(--text-muted)] font-sans">
                  ΔAG / ΔHCO₃⁻
                </span>
              </div>
            </div>

            {/* Compensation Details */}
            {interpretation.compensationText && (
              <div className="p-4 rounded-xl border border-indigo-500/30 bg-indigo-500/10 space-y-1">
                <div className="text-xs font-semibold text-indigo-700 dark:text-indigo-300 flex items-center gap-1.5">
                  <TrendingUp className="w-3.5 h-3.5 shrink-0" />
                  <span>Winter's Formula & Compensation Status</span>
                </div>
                <p className="text-xs text-[var(--text-primary)] leading-relaxed">
                  {interpretation.compensationText}
                </p>
              </div>
            )}

            {/* Delta-Delta Explanation */}
            {interpretation.deltaText && (
              <div className="p-4 rounded-xl border border-amber-500/30 bg-amber-500/10 space-y-1">
                <div className="text-xs font-semibold text-amber-700 dark:text-amber-300 flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>Delta-Delta Ratio Mixed Disorder Analysis</span>
                </div>
                <p className="text-xs text-[var(--text-primary)] leading-relaxed">
                  {interpretation.deltaText}
                </p>
              </div>
            )}

            {/* Etiology Mnemonic Guide */}
            <div className="rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] p-4 space-y-2">
              <span className="text-xs font-semibold text-[var(--text-muted)] block">
                Clinical Etiology Memory Aids
              </span>
              <div className="text-xs text-[var(--text-primary)] space-y-1 leading-relaxed">
                <p>
                  <strong className="text-rose-600 dark:text-rose-400">High Anion Gap (GOLD MARK):</strong> Glycols, Oxoproline, L-lactate, D-lactate, Methanol, Aspirin (Salicylates), Renal Failure (Uremia), Ketoacidosis (DKA, AKA, Starvation).
                </p>
                <p>
                  <strong className="text-emerald-600 dark:text-emerald-400">Normal Anion Gap (HARDCARP):</strong> Hyperalimentation, Acetazolamide, Renal Tubular Acidosis, Diarrhea, Chlorine (hyperchloremic), Addison's disease, Retroperitoneal fistulae, Pancreatic drainage.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
