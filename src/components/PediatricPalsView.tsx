import React, { useState, useMemo } from "react";
import {
  Baby,
  Calculator,
  AlertTriangle,
  Zap,
  Activity,
  CheckCircle2,
  BookmarkPlus,
  Sparkles,
  Heart,
  Syringe,
  ShieldCheck,
  Search,
} from "lucide-react";

interface MilestoneAgeGroup {
  ageLabel: string;
  ageMonths: number;
  grossMotor: string[];
  fineMotor: string[];
  speechLanguage: string[];
  socialEmotional: string[];
  redFlags: string[];
}

const MILESTONES_DATA: MilestoneAgeGroup[] = [
  {
    ageLabel: "2 Months",
    ageMonths: 2,
    grossMotor: ["Lifts head when prone", "Movements become smoother, less jerky"],
    fineMotor: ["Follows items across midline with eyes", "Briefly holds rattle when placed in hand"],
    speechLanguage: ["Coos and makes gurgling sounds", "Turns head towards pleasant voices"],
    socialEmotional: ["Social smile appears", "Calms down briefly when spoken to or held"],
    redFlags: ["No social smile by 8 weeks", "Persistent head lag when pulled to sit", "Does not respond to loud sounds"],
  },
  {
    ageLabel: "6 Months",
    ageMonths: 6,
    grossMotor: ["Rolls over both directions (front to back, back to front)", "Sits with or without hand support"],
    fineMotor: ["Passes objects hand-to-hand (palmar grasp)", "Reaches for dangling toys with both hands"],
    speechLanguage: ["Babbles with consonant sounds (ba-ba, ma-ma)", "Responds to own name"],
    socialEmotional: ["Recognizes familiar faces and begins stranger wariness", "Enjoys looking in mirror"],
    redFlags: ["Cannot hold head steady", "Does not roll over in either direction", "No babbling or laughing"],
  },
  {
    ageLabel: "9 Months",
    ageMonths: 9,
    grossMotor: ["Sits unsupported steadily", "Crawls or creeps on hands and knees", "Pulls to stand"],
    fineMotor: ["Immature pincer grasp (thumb and index side)", "Bangs two objects together"],
    speechLanguage: ["Understands 'no'", "Makes repetitive sounds (mama, dada non-specifically)"],
    socialEmotional: ["Stranger anxiety peaks", "Has favorite toys", "Plays peek-a-boo"],
    redFlags: ["Cannot sit without support", "Does not bear weight on legs with support", "Cannot transfer objects between hands"],
  },
  {
    ageLabel: "12 Months (1 Year)",
    ageMonths: 12,
    grossMotor: ["Cruises along furniture", "May take first independent steps or stand alone"],
    fineMotor: ["Mature neat pincer grasp (tips of thumb and index)", "Drops toys into container and releases"],
    speechLanguage: ["1–3 specific words with meaning (e.g. 'Mama', 'Dada', 'baba')", "Responds to simple verbal requests"],
    socialEmotional: ["Shy with strangers, cries when parents leave (separation anxiety)", "Points to objects of interest"],
    redFlags: ["Cannot stand when supported", "No single words with meaning", "Does not point or wave bye-bye"],
  },
  {
    ageLabel: "18 Months",
    ageMonths: 18,
    grossMotor: ["Walks alone steadily", "Pulls toys while walking", "Runs stiffly"],
    fineMotor: ["Builds tower of 3–4 cubes", "Scribbles spontaneously", "Uses spoon and cup with some spilling"],
    speechLanguage: ["Says 10–20 words", "Points to named body parts"],
    socialEmotional: ["Pretend play starts (e.g. feeding doll)", "Clings to caregivers in new situations"],
    redFlags: ["Not walking independently", "Fewer than 6 words", "No pretend play or pointing to show things"],
  },
  {
    ageLabel: "2 Years",
    ageMonths: 24,
    grossMotor: ["Runs well, kicks a ball forward", "Walks up and down stairs two feet per step"],
    fineMotor: ["Builds tower of 6–7 cubes", "Turns book pages one at a time", "Copies vertical line"],
    speechLanguage: ["2-word phrases ('want milk', 'big dog')", "Vocabulary > 50 words; 50% intelligible to strangers"],
    socialEmotional: ["Parallel play alongside other children", "Defiant behavior ('terrible twos')", "Imitates adults"],
    redFlags: ["No 2-word spontaneous phrases", "Cannot follow simple instructions", "Persistent toe walking"],
  },
  {
    ageLabel: "3 Years",
    ageMonths: 36,
    grossMotor: ["Rides a tricycle", "Walks upstairs alternating feet", "Stands on one foot for 3–5 seconds"],
    fineMotor: ["Builds tower of 9–10 cubes", "Copies a circle", "Snips with scissors"],
    speechLanguage: ["3–4 word sentences; speech is 75% intelligible to strangers", "Asks 'why?'"],
    socialEmotional: ["Takes turns in games", "Shows affection for friends", "Toilet trained during daytime"],
    redFlags: ["Unclear speech (<75% intelligible)", "Cannot jump or climb stairs", "Cannot copy a circle"],
  },
];

export const PediatricPalsView: React.FC<{
  onSaveToRecall: (card: {
    front: string;
    back: string;
    clinicalPearl: string;
    highYieldTag: string;
  }) => void;
}> = ({ onSaveToRecall }) => {
  const [activeTab, setActiveTab] = useState<"resus" | "milestones">("resus");

  // Resus State
  const [ageYears, setAgeYears] = useState<number>(3);
  const [customWeight, setCustomWeight] = useState<string>("");
  const [savedStatus, setSavedStatus] = useState<Record<string, boolean>>({});

  // Milestones State
  const [selectedMilestone, setSelectedMilestone] = useState<MilestoneAgeGroup>(
    MILESTONES_DATA[3] // 12 months
  );

  // Weight Calculation: formula (Age + 4) * 2 for children 1-10 years
  const calculatedWeight = useMemo(() => {
    if (customWeight && !isNaN(Number(customWeight)) && Number(customWeight) > 0) {
      return Number(customWeight);
    }
    if (ageYears <= 0) return 4; // Newborn average ~4kg
    return (ageYears + 4) * 2;
  }, [ageYears, customWeight]);

  // PALS Calculations based on weight and age
  const palsData = useMemo(() => {
    const wt = calculatedWeight;
    const ettUncuffed = (ageYears / 4) + 4;
    const ettCuffed = (ageYears / 4) + 3.5;
    const ettDepth = Math.round(ettUncuffed * 3);

    const defibFirst = Math.round(wt * 2);
    const defibSubsequent = Math.round(wt * 4);
    const cardioversion = Math.round(wt * 1);

    const fluidBolus = Math.round(wt * 20); // 20 mL/kg
    const fluidCardiogenic = Math.round(wt * 10); // 10 mL/kg

    const epiDoseMg = (wt * 0.01).toFixed(2); // 0.01 mg/kg
    const epiVolMl = (wt * 0.1).toFixed(1); // 1:10,000 (0.1 mg/mL) -> 0.1 mL/kg

    const amiodaroneMg = Math.round(wt * 5); // 5 mg/kg
    const atropineMg = Math.max(0.1, Math.min(0.5, wt * 0.02)).toFixed(2); // 0.02 mg/kg, min 0.1, max 0.5 child
    const d10wMl = Math.round(wt * 2); // 2 mL/kg D10W
    const midazolamMg = (wt * 0.15).toFixed(2); // 0.15 mg/kg buccal/IM

    // Vital signs normal ranges
    let hrRange = "80–120 bpm";
    let rrRange = "20–30 bpm";
    let minSystolic = 70 + (2 * ageYears);

    if (ageYears < 1) {
      hrRange = "100–160 bpm";
      rrRange = "30–60 bpm";
      minSystolic = 70;
    } else if (ageYears >= 10) {
      hrRange = "60–100 bpm";
      rrRange = "12–20 bpm";
      minSystolic = 90;
    }

    return {
      weightKg: wt,
      ettUncuffed: ettUncuffed.toFixed(1),
      ettCuffed: ettCuffed.toFixed(1),
      ettDepth,
      defibFirst,
      defibSubsequent,
      cardioversion,
      fluidBolus,
      fluidCardiogenic,
      epiDoseMg,
      epiVolMl,
      amiodaroneMg,
      atropineMg,
      d10wMl,
      midazolamMg,
      hrRange,
      rrRange,
      minSystolic,
    };
  }, [calculatedWeight, ageYears]);

  const handleSaveResusCard = () => {
    onSaveToRecall({
      front: `[PALS Resuscitation - ${ageYears}yo Child (~${palsData.weightKg} kg)]\nWhat are the emergency defibrillation doses, ETT sizes, and 1:10,000 epinephrine volume?`,
      back: `• Weight: ~${palsData.weightKg} kg\n• Defibrillation: 1st shock ${palsData.defibFirst} J (2 J/kg), subsequent ${palsData.defibSubsequent} J (4 J/kg)\n• ETT Tube: ${palsData.ettUncuffed} mm uncuffed, ${palsData.ettCuffed} mm cuffed (depth ${palsData.ettDepth} cm)\n• Epinephrine (1:10,000): ${palsData.epiVolMl} mL (${palsData.epiDoseMg} mg)\n• Fluid Bolus: ${palsData.fluidBolus} mL (20 mL/kg crystalloid)`,
      clinicalPearl: "PALS Formula for ETT Size: Uncuffed = (Age/4) + 4; Cuffed = (Age/4) + 3.5. Defibrillation starts at 2 J/kg, titrating to 4 J/kg.",
      highYieldTag: "pediatric_pals",
    });
    setSavedStatus((prev) => ({ ...prev, resus: true }));
  };

  const handleSaveMilestoneCard = (m: MilestoneAgeGroup) => {
    onSaveToRecall({
      front: `[Pediatric Milestones - ${m.ageLabel}]\nWhat are the cardinal gross motor, speech, and red flag developmental indicators?`,
      back: `• Gross Motor: ${m.grossMotor.join(", ")}\n• Fine Motor: ${m.fineMotor.join(", ")}\n• Speech & Language: ${m.speechLanguage.join(", ")}\n• Social: ${m.socialEmotional.join(", ")}\n\nRed Flags: ${m.redFlags.join(", ")}`,
      clinicalPearl: `Key milestone check at ${m.ageLabel}: Always assess red flags such as lack of social smile at 8w, inability to sit unsupported at 9m, or no single words at 12m.`,
      highYieldTag: "pediatric_milestones",
    });
    setSavedStatus((prev) => ({ ...prev, [m.ageLabel]: true }));
  };

  return (
    <div className="max-w-6xl mx-auto p-4 md:p-6 space-y-6 animate-fadeIn">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[var(--border-color)] pb-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium bg-[var(--color-accent-soft)] text-[var(--color-accent)] mb-1">
            <Baby className="w-3.5 h-3.5" />
            <span>Pediatric Clinical Medicine</span>
          </div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">
            Pediatric Resuscitation & Milestones Toolkit
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Broselow-aligned PALS emergency weight and drug dosing, alongside developmental red flag surveillance.
          </p>
        </div>

        {/* Tab Toggle */}
        <div className="flex items-center rounded-xl border border-[var(--border-color)] bg-[var(--surface-color)] p-1">
          <button
            type="button"
            onClick={() => setActiveTab("resus")}
            className={`px-4 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
              activeTab === "resus"
                ? "bg-[var(--color-accent)] text-white shadow-sm"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            <span>PALS Resuscitation</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("milestones")}
            className={`px-4 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
              activeTab === "milestones"
                ? "bg-[var(--color-accent)] text-white shadow-sm"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Baby className="w-3.5 h-3.5" />
            <span>Developmental Milestones</span>
          </button>
        </div>
      </div>

      {/* PALS Resuscitation Tab */}
      {activeTab === "resus" && (
        <div className="space-y-6">
          {/* Controls Card */}
          <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-color)] p-5 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-bold text-[var(--text-primary)] flex items-center gap-2">
                  <Calculator className="w-4 h-4 text-[var(--color-accent)]" />
                  <span>Patient Demographics & Weight Calculator</span>
                </h3>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  Uses the validated pediatric formula: Weight (kg) = (Age in years + 4) × 2
                </p>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleSaveResusCard}
                  disabled={savedStatus.resus}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-medium transition cursor-pointer ${
                    savedStatus.resus
                      ? "bg-emerald-500/10 text-emerald-600 border border-emerald-500/30"
                      : "bg-[var(--surface-hover)] text-[var(--text-primary)] hover:border-[var(--color-accent)]"
                  }`}
                >
                  {savedStatus.resus ? <CheckCircle2 className="w-3.5 h-3.5" /> : <BookmarkPlus className="w-3.5 h-3.5" />}
                  <span>{savedStatus.resus ? "Saved to Recall" : "Save PALS Flashcard"}</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)] mb-1">
                  Age in Years ({ageYears} yo)
                </label>
                <input
                  type="range"
                  min={1}
                  max={12}
                  value={ageYears}
                  onChange={(e) => {
                    setAgeYears(Number(e.target.value));
                    setCustomWeight("");
                  }}
                  className="w-full accent-[var(--color-accent)] cursor-pointer"
                />
                <div className="flex justify-between text-[11px] font-mono text-[var(--text-secondary)] mt-1">
                  <span>1 yo</span>
                  <span>6 yo</span>
                  <span>12 yo</span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)] mb-1">
                  Exact Scale Weight (Optional Override)
                </label>
                <div className="relative">
                  <input
                    type="number"
                    value={customWeight}
                    onChange={(e) => setCustomWeight(e.target.value)}
                    placeholder={`Estimated: ${calculatedWeight} kg`}
                    className="w-full px-3 py-1.5 rounded-xl border border-[var(--border-color)] bg-[var(--surface-hover)] text-xs text-[var(--text-primary)] font-mono focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)]"
                  />
                  <span className="absolute right-3 top-2 text-xs text-[var(--text-secondary)] font-mono">
                    kg
                  </span>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-[var(--color-accent-soft)] border border-[var(--color-accent)]/30 flex items-center justify-between">
                <div>
                  <span className="block text-[11px] font-bold text-[var(--color-accent)] uppercase">
                    Calculated Weight
                  </span>
                  <span className="text-2xl font-mono font-bold text-[var(--text-primary)]">
                    {palsData.weightKg} kg
                  </span>
                </div>
                <div className="text-right text-[11px] font-mono text-[var(--text-secondary)]">
                  <span>Systolic 5th %ile:</span>
                  <span className="block font-bold text-[var(--text-primary)]">≥ {palsData.minSystolic} mmHg</span>
                </div>
              </div>
            </div>
          </div>

          {/* Dosing & Equipment Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Airway & Tube Sizing */}
            <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-color)] p-5 shadow-sm space-y-3">
              <div className="flex items-center gap-2 border-b border-[var(--border-color)] pb-2 text-[var(--text-primary)]">
                <ShieldCheck className="w-4 h-4 text-emerald-500" />
                <h4 className="text-sm font-bold">Airway & ETT Equipment</h4>
              </div>
              <div className="space-y-2 text-xs font-mono">
                <div className="flex justify-between p-2 rounded-lg bg-[var(--surface-hover)]">
                  <span className="text-[var(--text-secondary)]">Uncuffed ETT:</span>
                  <span className="font-bold text-[var(--text-primary)]">{palsData.ettUncuffed} mm ID</span>
                </div>
                <div className="flex justify-between p-2 rounded-lg bg-[var(--surface-hover)]">
                  <span className="text-[var(--text-secondary)]">Cuffed ETT:</span>
                  <span className="font-bold text-[var(--text-primary)]">{palsData.ettCuffed} mm ID</span>
                </div>
                <div className="flex justify-between p-2 rounded-lg bg-[var(--surface-hover)]">
                  <span className="text-[var(--text-secondary)]">Depth at Lip:</span>
                  <span className="font-bold text-[var(--text-primary)]">{palsData.ettDepth} cm</span>
                </div>
                <div className="text-[11px] text-[var(--text-secondary)] font-sans pt-1">
                  Formula: Uncuffed = (Age/4) + 4 · Depth = ETT × 3
                </div>
              </div>
            </div>

            {/* Defibrillation & Resus Energy */}
            <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-color)] p-5 shadow-sm space-y-3">
              <div className="flex items-center gap-2 border-b border-[var(--border-color)] pb-2 text-[var(--text-primary)]">
                <Zap className="w-4 h-4 text-amber-500" />
                <h4 className="text-sm font-bold">Defibrillation Joules</h4>
              </div>
              <div className="space-y-2 text-xs font-mono">
                <div className="flex justify-between p-2 rounded-lg bg-[var(--surface-hover)]">
                  <span className="text-[var(--text-secondary)]">1st Shock (2 J/kg):</span>
                  <span className="font-bold text-amber-600 dark:text-amber-400">{palsData.defibFirst} Joules</span>
                </div>
                <div className="flex justify-between p-2 rounded-lg bg-[var(--surface-hover)]">
                  <span className="text-[var(--text-secondary)]">Subsequent (4 J/kg):</span>
                  <span className="font-bold text-rose-600 dark:text-rose-400">{palsData.defibSubsequent} Joules</span>
                </div>
                <div className="flex justify-between p-2 rounded-lg bg-[var(--surface-hover)]">
                  <span className="text-[var(--text-secondary)]">Sync Cardioversion (1 J/kg):</span>
                  <span className="font-bold text-[var(--text-primary)]">{palsData.cardioversion} Joules</span>
                </div>
                <div className="text-[11px] text-[var(--text-secondary)] font-sans pt-1">
                  Max subsequent shock is 10 J/kg or adult max (200 J).
                </div>
              </div>
            </div>

            {/* Emergency Drugs & Fluids */}
            <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-color)] p-5 shadow-sm space-y-3">
              <div className="flex items-center gap-2 border-b border-[var(--border-color)] pb-2 text-[var(--text-primary)]">
                <Syringe className="w-4 h-4 text-rose-500" />
                <h4 className="text-sm font-bold">Emergency Drugs & Fluids</h4>
              </div>
              <div className="space-y-2 text-xs font-mono">
                <div className="flex justify-between p-2 rounded-lg bg-[var(--surface-hover)]">
                  <span className="text-[var(--text-secondary)]">Epi (1:10,000 IV/IO):</span>
                  <span className="font-bold text-rose-600">{palsData.epiVolMl} mL ({palsData.epiDoseMg} mg)</span>
                </div>
                <div className="flex justify-between p-2 rounded-lg bg-[var(--surface-hover)]">
                  <span className="text-[var(--text-secondary)]">Fluid Bolus (20 mL/kg):</span>
                  <span className="font-bold text-[var(--text-primary)]">{palsData.fluidBolus} mL Saline</span>
                </div>
                <div className="flex justify-between p-2 rounded-lg bg-[var(--surface-hover)]">
                  <span className="text-[var(--text-secondary)]">D10W for Hypoglycemia:</span>
                  <span className="font-bold text-[var(--text-primary)]">{palsData.d10wMl} mL (2 mL/kg)</span>
                </div>
                <div className="flex justify-between p-2 rounded-lg bg-[var(--surface-hover)]">
                  <span className="text-[var(--text-secondary)]">Amiodarone (5 mg/kg):</span>
                  <span className="font-bold text-[var(--text-primary)]">{palsData.amiodaroneMg} mg</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Developmental Milestones Tab */}
      {activeTab === "milestones" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Milestone Age Picker */}
          <div className="lg:col-span-4 space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-2">
              Developmental Screening Stages
            </h3>
            {MILESTONES_DATA.map((m) => (
              <div
                key={m.ageLabel}
                onClick={() => setSelectedMilestone(m)}
                className={`p-3.5 rounded-2xl border cursor-pointer transition space-y-1 ${
                  selectedMilestone.ageLabel === m.ageLabel
                    ? "border-[var(--color-accent)] bg-[var(--color-accent-soft)]/30 shadow-sm"
                    : "border-[var(--border-color)] bg-[var(--surface-color)] hover:border-[var(--color-accent)]/50"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-[var(--text-primary)]">{m.ageLabel}</span>
                  <span className="text-xs text-rose-500 font-semibold">{m.redFlags.length} Red Flags</span>
                </div>
                <p className="text-xs text-[var(--text-secondary)] line-clamp-1">
                  {m.grossMotor[0]} · {m.speechLanguage[0]}
                </p>
              </div>
            ))}
          </div>

          {/* Milestone Details Card */}
          <div className="lg:col-span-8 rounded-2xl border border-[var(--border-color)] bg-[var(--surface-color)] p-6 shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--border-color)] pb-4">
              <div>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[var(--color-accent-soft)] text-[var(--color-accent)]">
                  Developmental Assessment
                </span>
                <h2 className="text-xl font-bold text-[var(--text-primary)] mt-1">
                  Milestones at {selectedMilestone.ageLabel}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => handleSaveMilestoneCard(selectedMilestone)}
                disabled={savedStatus[selectedMilestone.ageLabel]}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-medium transition cursor-pointer shrink-0 ${
                  savedStatus[selectedMilestone.ageLabel]
                    ? "bg-emerald-500/10 text-emerald-600 border border-emerald-500/30"
                    : "bg-[var(--surface-hover)] text-[var(--text-primary)] hover:border-[var(--color-accent)]"
                }`}
              >
                {savedStatus[selectedMilestone.ageLabel] ? <CheckCircle2 className="w-3.5 h-3.5" /> : <BookmarkPlus className="w-3.5 h-3.5" />}
                <span>{savedStatus[selectedMilestone.ageLabel] ? "Saved to Recall" : "Save Milestone Card"}</span>
              </button>
            </div>

            {/* 4 Spheres of Development */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Gross Motor */}
              <div className="p-4 rounded-xl border border-[var(--border-color)] bg-[var(--surface-hover)] space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--color-accent)]">
                  1. Gross Motor
                </h4>
                <ul className="text-xs text-[var(--text-primary)] space-y-1 list-disc list-inside">
                  {selectedMilestone.grossMotor.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </div>

              {/* Fine Motor & Vision */}
              <div className="p-4 rounded-xl border border-[var(--border-color)] bg-[var(--surface-hover)] space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--color-accent)]">
                  2. Fine Motor & Vision
                </h4>
                <ul className="text-xs text-[var(--text-primary)] space-y-1 list-disc list-inside">
                  {selectedMilestone.fineMotor.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </div>

              {/* Speech & Language */}
              <div className="p-4 rounded-xl border border-[var(--border-color)] bg-[var(--surface-hover)] space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--color-accent)]">
                  3. Speech & Hearing
                </h4>
                <ul className="text-xs text-[var(--text-primary)] space-y-1 list-disc list-inside">
                  {selectedMilestone.speechLanguage.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </div>

              {/* Social & Emotional */}
              <div className="p-4 rounded-xl border border-[var(--border-color)] bg-[var(--surface-hover)] space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--color-accent)]">
                  4. Social & Adaptive
                </h4>
                <ul className="text-xs text-[var(--text-primary)] space-y-1 list-disc list-inside">
                  {selectedMilestone.socialEmotional.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Red Flags Alert Box */}
            <div className="p-4 rounded-xl border border-rose-500/30 bg-rose-500/10 space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold text-rose-600 uppercase tracking-wider">
                <AlertTriangle className="w-4 h-4 text-rose-600" />
                <span>Developmental Red Flags Requiring Referral</span>
              </div>
              <ul className="text-xs text-[var(--text-primary)] space-y-1 list-disc list-inside">
                {selectedMilestone.redFlags.map((flag, idx) => (
                  <li key={idx} className="font-medium text-rose-700 dark:text-rose-300">
                    {flag}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
