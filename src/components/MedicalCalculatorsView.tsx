import React, { useState } from "react";
import { Calculator, Activity, Sparkles, CheckCircle2, ChevronRight, Stethoscope } from "lucide-react";

export const MedicalCalculatorsView: React.FC = () => {
  const [activeCalc, setActiveCalc] = useState<"anion_gap" | "calcium" | "crcl" | "curb65">("anion_gap");

  // Anion Gap State
  const [na, setNa] = useState<number>(140);
  const [cl, setCl] = useState<number>(104);
  const [hco3, setHco3] = useState<number>(24);
  const anionGap = na - (cl + hco3);

  // Corrected Calcium State
  const [serumCa, setSerumCa] = useState<number>(8.5);
  const [albumin, setAlbumin] = useState<number>(3.0);
  const correctedCa = serumCa + 0.8 * (4.0 - albumin);

  // Cockcroft-Gault CrCl State
  const [age, setAge] = useState<number>(65);
  const [weightKg, setWeightKg] = useState<number>(70);
  const [scr, setScr] = useState<number>(1.2);
  const [isFemale, setIsFemale] = useState<boolean>(false);
  const crclRaw = ((140 - age) * weightKg) / (72 * scr);
  const crcl = isFemale ? crclRaw * 0.85 : crclRaw;

  // CURB-65 State
  const [confused, setConfused] = useState<boolean>(false);
  const [ureaHigh, setUreaHigh] = useState<boolean>(false);
  const [resprateHigh, setResprateHigh] = useState<boolean>(false);
  const [bpLow, setBpLow] = useState<boolean>(false);
  const [age65, setAge65] = useState<boolean>(false);
  const curbScore = (confused ? 1 : 0) + (ureaHigh ? 1 : 0) + (resprateHigh ? 1 : 0) + (bpLow ? 1 : 0) + (age65 ? 1 : 0);

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-8">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-indigo-950 via-slate-900 to-purple-950 text-white rounded-2xl p-8 shadow-xl border border-indigo-800/30">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-indigo-400 text-xs font-semibold tracking-wider uppercase">
              <Calculator className="w-4 h-4" /> Evidence-Based Clinical Decision Rules
            </div>
            <h1 className="text-3xl font-bold tracking-tight">Clinical Calculators & Formulas</h1>
            <p className="text-slate-300 max-w-2xl text-sm leading-relaxed">
              High-yield bedside clinical calculators for acid-base status, renal clearance, electrolyte correction, and pneumonia risk stratification.
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Calculator Selector Sidebar */}
        <div className="lg:col-span-4 space-y-4">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Calculators</h2>
          <div className="space-y-2">
            {[
              { id: "anion_gap", label: "Anion Gap (Na - (Cl + HCO3))", desc: "Metabolic acidosis differential" },
              { id: "calcium", label: "Corrected Calcium for Albumin", desc: "True calcium status in hypoalbuminemia" },
              { id: "crcl", label: "Cockcroft-Gault Creatinine Clearance", desc: "Renal dosing estimation" },
              { id: "curb65", label: "CURB-65 Pneumonia Severity", desc: "Mortality & hospital admission guide" },
            ].map((calc) => {
              const isSelected = activeCalc === calc.id;
              return (
                <button
                  key={calc.id}
                  onClick={() => setActiveCalc(calc.id as any)}
                  className={`w-full text-left p-4 rounded-xl border transition-all flex items-center justify-between ${
                    isSelected
                      ? "border-indigo-600 bg-indigo-50/50 dark:bg-indigo-950/20 shadow-sm"
                      : "border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-white dark:bg-slate-900"
                  }`}
                >
                  <div className="space-y-1">
                    <h3 className="font-semibold text-slate-900 dark:text-white text-sm">{calc.label}</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{calc.desc}</p>
                  </div>
                  <ChevronRight className={`w-4 h-4 text-slate-400 transition-transform ${isSelected ? "translate-x-1 text-indigo-600" : ""}`} />
                </button>
              );
            })}
          </div>
        </div>

        {/* Main Calculator Display */}
        <div className="lg:col-span-8 space-y-6">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-8 space-y-6 shadow-sm">
            {activeCalc === "anion_gap" && (
              <div className="space-y-6">
                <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
                  <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Serum Anion Gap Calculator</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Formula: Na⁺ - (Cl⁻ + HCO₃⁻) (Normal: 8–12 mEq/L)</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Sodium (Na⁺) mEq/L</label>
                    <input
                      type="number"
                      value={na}
                      onChange={(e) => setNa(Number(e.target.value))}
                      className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold text-slate-900 dark:text-white"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Chloride (Cl⁻) mEq/L</label>
                    <input
                      type="number"
                      value={cl}
                      onChange={(e) => setCl(Number(e.target.value))}
                      className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold text-slate-900 dark:text-white"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Bicarbonate (HCO₃⁻) mEq/L</label>
                    <input
                      type="number"
                      value={hco3}
                      onChange={(e) => setHco3(Number(e.target.value))}
                      className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold text-slate-900 dark:text-white"
                    />
                  </div>
                </div>

                <div className="p-6 bg-indigo-50 dark:bg-indigo-950/30 rounded-2xl border border-indigo-200 dark:border-indigo-900/50 flex items-center justify-between">
                  <div>
                    <div className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider">Calculated Anion Gap</div>
                    <div className="text-3xl font-extrabold text-slate-900 dark:text-white mt-1">{anionGap} mEq/L</div>
                  </div>
                  <div className={`px-4 py-2 rounded-xl text-xs font-bold ${
                    anionGap > 12 ? "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300" : "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                  }`}>
                    {anionGap > 12 ? "High Anion Gap Metabolic Acidosis (MUDPILES)" : "Normal Anion Gap (Normal AG)"}
                  </div>
                </div>
              </div>
            )}

            {activeCalc === "calcium" && (
              <div className="space-y-6">
                <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
                  <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Corrected Calcium for Albumin</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Formula: Measured Ca + 0.8 * (4.0 - Albumin)</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Measured Calcium (mg/dL)</label>
                    <input
                      type="number"
                      step="0.1"
                      value={serumCa}
                      onChange={(e) => setSerumCa(Number(e.target.value))}
                      className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold text-slate-900 dark:text-white"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Serum Albumin (g/dL)</label>
                    <input
                      type="number"
                      step="0.1"
                      value={albumin}
                      onChange={(e) => setAlbumin(Number(e.target.value))}
                      className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold text-slate-900 dark:text-white"
                    />
                  </div>
                </div>

                <div className="p-6 bg-indigo-50 dark:bg-indigo-950/30 rounded-2xl border border-indigo-200 dark:border-indigo-900/50 flex items-center justify-between">
                  <div>
                    <div className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider">Corrected Calcium</div>
                    <div className="text-3xl font-extrabold text-slate-900 dark:text-white mt-1">{correctedCa.toFixed(2)} mg/dL</div>
                  </div>
                  <div className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                    Normal: 8.5–10.5 mg/dL
                  </div>
                </div>
              </div>
            )}

            {activeCalc === "crcl" && (
              <div className="space-y-6">
                <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
                  <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Cockcroft-Gault Creatinine Clearance</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Estimates GFR for drug dosing adjustments</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Age (years)</label>
                    <input
                      type="number"
                      value={age}
                      onChange={(e) => setAge(Number(e.target.value))}
                      className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold text-slate-900 dark:text-white"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Weight (kg)</label>
                    <input
                      type="number"
                      value={weightKg}
                      onChange={(e) => setWeightKg(Number(e.target.value))}
                      className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold text-slate-900 dark:text-white"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Serum Creatinine (mg/dL)</label>
                    <input
                      type="number"
                      step="0.1"
                      value={scr}
                      onChange={(e) => setScr(Number(e.target.value))}
                      className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold text-slate-900 dark:text-white"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    id="femaleCheck"
                    checked={isFemale}
                    onChange={(e) => setIsFemale(e.target.checked)}
                    className="w-4 h-4 rounded text-indigo-600"
                  />
                  <label htmlFor="femaleCheck" className="text-sm font-medium text-slate-700 dark:text-slate-300">Patient is female (multiply by 0.85)</label>
                </div>

                <div className="p-6 bg-indigo-50 dark:bg-indigo-950/30 rounded-2xl border border-indigo-200 dark:border-indigo-900/50 flex items-center justify-between">
                  <div>
                    <div className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider">Estimated CrCl</div>
                    <div className="text-3xl font-extrabold text-slate-900 dark:text-white mt-1">{crcl.toFixed(1)} mL/min</div>
                  </div>
                </div>
              </div>
            )}

            {activeCalc === "curb65" && (
              <div className="space-y-6">
                <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
                  <h2 className="text-2xl font-bold text-slate-900 dark:text-white">CURB-65 Pneumonia Severity Score</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Predicts mortality and triage for community-acquired pneumonia</p>
                </div>

                <div className="space-y-3">
                  {[
                    { label: "Confusion (new disorientation)", checked: confused, set: setConfused },
                    { label: "Uremia: Blood Urea Nitrogen > 19 mg/dL (> 7 mmol/L)", checked: ureaHigh, set: setUreaHigh },
                    { label: "Respiratory Rate >= 30 breaths/min", checked: resprateHigh, set: setResprateHigh },
                    { label: "Blood Pressure: Systolic < 90 mmHg or Diastolic <= 60 mmHg", checked: bpLow, set: setBpLow },
                    { label: "Age >= 65 years old", checked: age65, set: setAge65 },
                  ].map((item, idx) => (
                    <label key={idx} className="flex items-center gap-3 p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={item.checked}
                        onChange={(e) => item.set(e.target.checked)}
                        className="w-4 h-4 rounded text-indigo-600"
                      />
                      <span className="text-sm font-medium text-slate-800 dark:text-slate-200">{item.label}</span>
                    </label>
                  ))}
                </div>

                <div className="p-6 bg-indigo-50 dark:bg-indigo-950/30 rounded-2xl border border-indigo-200 dark:border-indigo-900/50 flex items-center justify-between">
                  <div>
                    <div className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider">CURB-65 Score</div>
                    <div className="text-3xl font-extrabold text-slate-900 dark:text-white mt-1">{curbScore} / 5</div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
                      {curbScore <= 1 ? "Low risk (consider outpatient treatment)" :
                       curbScore === 2 ? "Moderate risk (short inpatient admission or close outpatient)" :
                       "High risk (urgent hospitalization / ICU evaluation)"}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
