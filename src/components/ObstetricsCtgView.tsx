import React, { useState, useMemo } from "react";
import {
  Heart,
  Baby,
  Activity,
  AlertTriangle,
  CheckCircle2,
  BookmarkPlus,
  Sparkles,
  ShieldAlert,
  Calculator,
  Search,
} from "lucide-react";

interface CtgCase {
  id: string;
  title: string;
  gestation: string;
  clinicalContext: string;
  riskStatus: "Low Risk" | "High Risk";
  contractions: string;
  baselineRate: number; // bpm
  variability: string;
  accelerations: string;
  decelerations: string;
  category: "Normal (Category I)" | "Suspicious (Category II)" | "Pathological (Category III)";
  management: string;
  pearl: string;
}

const CTG_CASES: CtgCase[] = [
  {
    id: "ctg_normal",
    title: "Normal Reassuring CTG (Category I)",
    gestation: "39+2 weeks",
    clinicalContext: "Primigravida in active spontaneous labor with clear liquor.",
    riskStatus: "Low Risk",
    contractions: "4 contractions per 10 minutes, lasting 45 seconds each",
    baselineRate: 135,
    variability: "Normal (10–15 bpm)",
    accelerations: "Present (>15 bpm rise for >15s above baseline)",
    decelerations: "None",
    category: "Normal (Category I)",
    management: "Continue routine intermittent auscultation or continuous CTG surveillance. Reassuring fetal status.",
    pearl: "Presence of accelerations indicates a non-acidemic fetus with an intact autonomic nervous system."
  },
  {
    id: "ctg_late",
    title: "Late Decelerations & Uteroplacental Insufficiency",
    gestation: "41+1 weeks",
    clinicalContext: "Post-dates pregnancy induced with oxytocin. Dark blood per vaginam and uterine hypertonus.",
    riskStatus: "High Risk",
    contractions: "6 contractions per 10 minutes (Tachysystole / Hyperstimulation)",
    baselineRate: 155,
    variability: "Reduced (<5 bpm for >30 minutes)",
    accelerations: "Absent",
    decelerations: "Repetitive late decelerations (nadir occurs after peak of contraction, slow recovery)",
    category: "Pathological (Category III)",
    management: "Immediately stop oxytocin infusion. Administer IV fluid bolus, maternal left lateral tilt, high-flow O2. If decelerations persist, perform emergent Cesarean section.",
    pearl: "Late decelerations reflect fetal hypoxia and metabolic acidemia due to reduced placental perfusion during and immediately following uterine contraction."
  },
  {
    id: "ctg_variable",
    title: "Deep Variable Decelerations (Cord Compression)",
    gestation: "38+4 weeks",
    clinicalContext: "Spontaneous rupture of membranes 2 hours ago. Sudden rapid drop in fetal heart rate.",
    riskStatus: "High Risk",
    contractions: "3–4 contractions per 10 minutes",
    baselineRate: 140,
    variability: "Moderate (10 bpm)",
    accelerations: "Present before and after contractions ('shouldering')",
    decelerations: "Abrupt drop >15 bpm with steep onset (<30s to nadir), V-shaped with rapid recovery",
    category: "Suspicious (Category II)",
    management: "Perform urgent digital vaginal examination to rule out cord prolapse. Change maternal posture (left lateral or knee-chest), consider amnioinfusion if oligohydramnios present.",
    pearl: "Variable decelerations are caused by umbilical cord occlusion (baroreceptor response). 'Shouldering' (transient acceleration before and after deceleration) is a reassuring compensatory reflex."
  },
  {
    id: "ctg_sinusoidal",
    title: "Sinusoidal Fetal Heart Rate Pattern",
    gestation: "34+0 weeks",
    clinicalContext: "Rh-negative mother with high anti-D titers, or acute severe fetomaternal hemorrhage following motor vehicle trauma.",
    riskStatus: "High Risk",
    contractions: "Irregular uterine activity",
    baselineRate: 130,
    variability: "Smooth, regular undulating wave (frequency 3–5 cycles/min, amplitude 5–15 bpm)",
    accelerations: "Absent",
    decelerations: "Absent (undulating sine-wave appearance)",
    category: "Pathological (Category III)",
    management: "True emergency! Indicates severe fetal anemia or acute anoxia. Immediate intrauterine blood transfusion or emergent delivery.",
    pearl: "A true sinusoidal pattern is ominous and represents severe fetal anemia, severe hypoxia, or twin-to-twin transfusion. Differentiate from pseudo-sinusoidal pattern seen temporarily after maternal narcotic administration."
  }
];

export const ObstetricsCtgView: React.FC<{
  onSaveToRecall: (card: {
    front: string;
    back: string;
    clinicalPearl: string;
    highYieldTag: string;
  }) => void;
}> = ({ onSaveToRecall }) => {
  const [activeTab, setActiveTab] = useState<"ctg" | "bishop" | "pph">("ctg");
  const [selectedCase, setSelectedCase] = useState<CtgCase>(CTG_CASES[0]);
  const [savedStatus, setSavedStatus] = useState<Record<string, boolean>>({});

  // Bishop Score State
  const [dilation, setDilation] = useState<number>(1); // 0, 1, 2, 3
  const [effacement, setEffacement] = useState<number>(1); // 0, 1, 2, 3
  const [station, setStation] = useState<number>(1); // 0, 1, 2, 3
  const [consistency, setConsistency] = useState<number>(1); // 0, 1, 2
  const [position, setPosition] = useState<number>(1); // 0, 1, 2

  const totalBishopScore = useMemo(() => {
    return dilation + effacement + station + consistency + position;
  }, [dilation, effacement, station, consistency, position]);

  const handleSaveCtgCard = (c: CtgCase) => {
    onSaveToRecall({
      front: `[Obstetrics CTG - ${c.title}]\nAssess DR C BRAVADO:\n• Contractions: ${c.contractions}\n• Baseline: ${c.baselineRate} bpm · Variability: ${c.variability}\n• Accels: ${c.accelerations} · Decels: ${c.decelerations}\nWhat is the Category and immediate clinical management?`,
      back: `• Category: ${c.category}\n• Key Pathophysiology: ${c.pearl}\n\nImmediate Management:\n${c.management}`,
      clinicalPearl: c.pearl,
      highYieldTag: "obstetrics_ctg",
    });
    setSavedStatus((prev) => ({ ...prev, [c.id]: true }));
  };

  const handleSaveBishopCard = () => {
    onSaveToRecall({
      front: `[Obstetrics - Bishop Score for Induction of Labor]\nWhat are the 5 components of the Bishop Score and what score indicates a favorable cervix for induction?`,
      back: `5 Components (Max 13 points):\n1. Cervical Dilation (0-3)\n2. Effacement length (0-3)\n3. Fetal Station (-3 to +3) (0-3)\n4. Cervical Consistency (Firm=0, Medium=1, Soft=2)\n5. Cervical Position (Posterior=0, Mid=1, Anterior=2)\n\nInterpretation:\n• Score ≥ 8: Favorable cervix (high likelihood of successful vaginal delivery, proceed with amniotomy/oxytocin)\n• Score ≤ 6: Unfavorable cervix (requires cervical ripening with prostaglandins or balloon catheter)`,
      clinicalPearl: "A Bishop score of 8 or more confers the same likelihood of vaginal delivery as spontaneous onset of labor.",
      highYieldTag: "obstetrics_bishop",
    });
    setSavedStatus((prev) => ({ ...prev, bishop: true }));
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 space-y-5 animate-fadeIn">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[var(--border-dim)] pb-4">
        <div>
          <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--color-accent)] mb-1">
            <Baby className="w-3.5 h-3.5" />
            <span>Obstetrics &amp; Labor Ward Medicine</span>
          </div>
          <h1 className="font-display text-xl sm:text-2xl font-semibold text-[var(--text-primary)]">
            Obstetrics &amp; Cardiotocography (CTG) Lab
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-muted)]">
            DR C BRAVADO fetal monitoring, Bishop induction score calculator, and emergency PPH 4 Ts protocol.
          </p>
        </div>

        {/* Tab Toggle */}
        <div className="flex items-center rounded-xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-1 overflow-x-auto no-scrollbar shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab("ctg")}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              activeTab === "ctg"
                ? "bg-[var(--color-accent)] text-white"
                : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            <span>CTG Fetal Tracing</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("bishop")}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              activeTab === "bishop"
                ? "bg-[var(--color-accent)] text-white"
                : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Calculator className="w-3.5 h-3.5" />
            <span>Bishop Score</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("pph")}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              activeTab === "pph"
                ? "bg-[var(--color-accent)] text-white"
                : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            }`}
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>PPH 4 Ts Protocol</span>
          </button>
        </div>
      </div>

      {/* CTG Tab */}
      {activeTab === "ctg" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Tracing Picker */}
          <div className="lg:col-span-4 space-y-2">
            <h3 className="text-xs font-semibold text-[var(--text-muted)] mb-2">
              Clinical Fetal Heart Tracings
            </h3>
            {CTG_CASES.map((c) => (
              <div
                key={c.id}
                onClick={() => setSelectedCase(c)}
                className={`p-3.5 rounded-xl border cursor-pointer transition space-y-1 ${
                  selectedCase.id === c.id
                    ? "border-[var(--color-accent)] bg-[var(--color-accent-soft)]/35"
                    : "border-[var(--border-dim)] bg-[var(--bg-surface)] hover:border-[var(--color-accent)]/50"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[var(--text-primary)]">{c.title}</span>
                  <span className="text-[11px] font-mono tabular-nums font-semibold text-[var(--color-accent)] shrink-0">
                    {c.baselineRate} bpm
                  </span>
                </div>
                <p className="text-xs text-[var(--text-muted)] line-clamp-1">
                  {c.category}
                </p>
              </div>
            ))}
          </div>

          {/* DR C BRAVADO Analysis Card */}
          <div className="lg:col-span-8 rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-5 sm:p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--border-dim)] pb-4">
              <div>
                <span className="text-xs font-medium text-[var(--color-accent)] tabular-nums">
                  Gestation: {selectedCase.gestation} · {selectedCase.riskStatus}
                </span>
                <h2 className="font-display text-xl font-semibold text-[var(--text-primary)] mt-0.5">
                  {selectedCase.title}
                </h2>
                <p className="text-xs text-[var(--text-muted)]">{selectedCase.clinicalContext}</p>
              </div>

              <button
                type="button"
                onClick={() => handleSaveCtgCard(selectedCase)}
                disabled={savedStatus[selectedCase.id]}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium border transition cursor-pointer whitespace-nowrap shrink-0 ${
                  savedStatus[selectedCase.id]
                    ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/30"
                    : "bg-[var(--bg-elevated)] border-[var(--border-dim)] text-[var(--text-primary)] hover:border-[var(--color-accent)]"
                }`}
              >
                {savedStatus[selectedCase.id] ? (
                  <CheckCircle2 className="w-4 h-4" />
                ) : (
                  <BookmarkPlus className="w-4 h-4" />
                )}
                <span>{savedStatus[selectedCase.id] ? "Saved to Recall" : "Save CTG Flashcard"}</span>
              </button>
            </div>

            {/* DR C BRAVADO Systematic Box */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 font-mono text-xs">
              <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)]">
                <span className="block text-[11px] text-[var(--text-muted)] font-sans">DR · Risk Status</span>
                <span className="font-semibold text-[var(--text-primary)] text-sm">{selectedCase.riskStatus}</span>
              </div>
              <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)]">
                <span className="block text-[11px] text-[var(--text-muted)] font-sans">C · Contractions</span>
                <span className="font-semibold text-[var(--text-primary)] text-xs">{selectedCase.contractions.slice(0, 18)}...</span>
              </div>
              <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)]">
                <span className="block text-[11px] text-[var(--text-muted)] font-sans">BRA · Baseline Rate</span>
                <span className="font-semibold text-emerald-600 dark:text-emerald-400 text-sm tabular-nums">{selectedCase.baselineRate} bpm</span>
              </div>
              <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)]">
                <span className="block text-[11px] text-[var(--text-muted)] font-sans">V · Variability</span>
                <span className="font-semibold text-[var(--text-primary)] text-xs">{selectedCase.variability}</span>
              </div>
              <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)]">
                <span className="block text-[11px] text-[var(--text-muted)] font-sans">A · Accelerations</span>
                <span className="font-semibold text-[var(--text-primary)] text-xs">{selectedCase.accelerations}</span>
              </div>
              <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)]">
                <span className="block text-[11px] text-[var(--text-muted)] font-sans">D · Decelerations</span>
                <span className="font-semibold text-rose-600 dark:text-rose-400 text-xs">{selectedCase.decelerations.slice(0, 20)}...</span>
              </div>
            </div>

            {/* Overall Impression & Management */}
            <div className="p-4 rounded-xl border border-[var(--color-accent)]/30 bg-[var(--bg-elevated)] space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[var(--color-accent)]">
                  Overall Impression (O)
                </span>
                <span className="px-2 py-0.5 rounded-md text-xs font-semibold bg-[var(--color-accent-soft)] text-[var(--color-accent)]">
                  {selectedCase.category}
                </span>
              </div>
              <p className="text-xs text-[var(--text-primary)] leading-relaxed">
                <strong>Management:</strong> {selectedCase.management}
              </p>
            </div>

            {/* Board Pearl */}
            <div className="rounded-xl border border-[var(--color-accent)]/30 bg-[var(--color-accent-soft)]/30 p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--color-accent)]">
                <Sparkles className="w-4 h-4" />
                <span>Obstetric Attending CTG Pearl</span>
              </div>
              <p className="text-xs text-[var(--text-primary)] leading-relaxed">
                {selectedCase.pearl}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Bishop Score Tab */}
      {activeTab === "bishop" && (
        <div className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-5 sm:p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--border-dim)] pb-4">
            <div>
              <span className="text-xs font-medium text-[var(--color-accent)]">
                Cervical Ripeness Assessment
              </span>
              <h2 className="font-display text-xl font-semibold text-[var(--text-primary)] mt-0.5 tabular-nums">
                Bishop Score Calculator (Total: {totalBishopScore} / 13)
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                {totalBishopScore >= 8
                  ? "Score ≥ 8: Favorable cervix (High success rate for spontaneous/induced vaginal delivery)"
                  : "Score ≤ 6: Unfavorable cervix (Requires cervical ripening agent, e.g. PGE2 / Foley balloon)"}
              </p>
            </div>

            <button
              type="button"
              onClick={handleSaveBishopCard}
              disabled={savedStatus.bishop}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium border transition cursor-pointer whitespace-nowrap shrink-0 ${
                savedStatus.bishop
                  ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/30"
                  : "bg-[var(--bg-elevated)] border-[var(--border-dim)] text-[var(--text-primary)] hover:border-[var(--color-accent)]"
              }`}
            >
              {savedStatus.bishop ? <CheckCircle2 className="w-4 h-4" /> : <BookmarkPlus className="w-4 h-4" />}
              <span>{savedStatus.bishop ? "Saved to Recall" : "Save Bishop Card"}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs font-mono">
            {/* Dilation */}
            <div className="p-4 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] space-y-2">
              <span className="font-semibold text-[var(--text-primary)] block font-sans">1. Dilation (cm)</span>
              <div className="grid grid-cols-4 gap-1">
                {[0, 1, 2, 3].map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setDilation(val)}
                    className={`py-1.5 rounded-lg text-center tabular-nums transition cursor-pointer ${
                      dilation === val ? "bg-[var(--color-accent)] text-white font-semibold" : "bg-[var(--bg-surface)] text-[var(--text-muted)] border border-[var(--border-dim)]"
                    }`}
                  >
                    {val === 0 ? "<1cm" : val === 1 ? "1–2cm" : val === 2 ? "3–4cm" : ">5cm"} ({val})
                  </button>
                ))}
              </div>
            </div>

            {/* Effacement */}
            <div className="p-4 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] space-y-2">
              <span className="font-semibold text-[var(--text-primary)] block font-sans">2. Effacement (%)</span>
              <div className="grid grid-cols-4 gap-1">
                {[0, 1, 2, 3].map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setEffacement(val)}
                    className={`py-1.5 rounded-lg text-center tabular-nums transition cursor-pointer ${
                      effacement === val ? "bg-[var(--color-accent)] text-white font-semibold" : "bg-[var(--bg-surface)] text-[var(--text-muted)] border border-[var(--border-dim)]"
                    }`}
                  >
                    {val === 0 ? "0–30%" : val === 1 ? "40–50%" : val === 2 ? "60–70%" : "≥80%"} ({val})
                  </button>
                ))}
              </div>
            </div>

            {/* Station */}
            <div className="p-4 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] space-y-2">
              <span className="font-semibold text-[var(--text-primary)] block font-sans">3. Fetal Station</span>
              <div className="grid grid-cols-4 gap-1">
                {[0, 1, 2, 3].map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setStation(val)}
                    className={`py-1.5 rounded-lg text-center tabular-nums transition cursor-pointer ${
                      station === val ? "bg-[var(--color-accent)] text-white font-semibold" : "bg-[var(--bg-surface)] text-[var(--text-muted)] border border-[var(--border-dim)]"
                    }`}
                  >
                    {val === 0 ? "-3" : val === 1 ? "-2" : val === 2 ? "-1/0" : "+1/+2"} ({val})
                  </button>
                ))}
              </div>
            </div>

            {/* Consistency */}
            <div className="p-4 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] space-y-2">
              <span className="font-semibold text-[var(--text-primary)] block font-sans">4. Consistency</span>
              <div className="grid grid-cols-3 gap-1">
                {[0, 1, 2].map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setConsistency(val)}
                    className={`py-1.5 rounded-lg text-center tabular-nums transition cursor-pointer ${
                      consistency === val ? "bg-[var(--color-accent)] text-white font-semibold" : "bg-[var(--bg-surface)] text-[var(--text-muted)] border border-[var(--border-dim)]"
                    }`}
                  >
                    {val === 0 ? "Firm" : val === 1 ? "Medium" : "Soft"} ({val})
                  </button>
                ))}
              </div>
            </div>

            {/* Position */}
            <div className="p-4 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] space-y-2">
              <span className="font-semibold text-[var(--text-primary)] block font-sans">5. Position</span>
              <div className="grid grid-cols-3 gap-1">
                {[0, 1, 2].map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setPosition(val)}
                    className={`py-1.5 rounded-lg text-center tabular-nums transition cursor-pointer ${
                      position === val ? "bg-[var(--color-accent)] text-white font-semibold" : "bg-[var(--bg-surface)] text-[var(--text-muted)] border border-[var(--border-dim)]"
                    }`}
                  >
                    {val === 0 ? "Posterior" : val === 1 ? "Mid" : "Anterior"} ({val})
                  </button>
                ))}
              </div>
            </div>

            {/* Result Box */}
            <div className={`p-4 rounded-xl border flex flex-col justify-center items-center text-center ${
              totalBishopScore >= 8 ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-800 dark:text-emerald-300" : "bg-amber-500/10 border-amber-500/30 text-amber-800 dark:text-amber-300"
            }`}>
              <span className="text-xs font-semibold font-sans">Calculated Bishop</span>
              <span className="text-3xl font-mono tabular-nums font-bold">{totalBishopScore} / 13</span>
              <span className="text-[11px] font-sans mt-0.5">{totalBishopScore >= 8 ? "Favorable for Induction" : "Ripening Required"}</span>
            </div>
          </div>
        </div>
      )}

      {/* PPH 4 Ts Protocol Tab */}
      {activeTab === "pph" && (
        <div className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-5 sm:p-6 space-y-5">
          <div className="border-b border-[var(--border-dim)] pb-3">
            <span className="text-xs font-semibold text-rose-600 dark:text-rose-400">
              Obstetric Emergency
            </span>
            <h2 className="font-display text-xl font-semibold text-[var(--text-primary)] mt-0.5">
              Postpartum Hemorrhage (PPH) 4 Ts Protocol
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Primary PPH = Blood loss ≥ 500 mL after vaginal delivery or ≥ 1000 mL after Cesarean within 24 hours.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl border border-rose-500/30 bg-rose-500/10 space-y-2">
              <h3 className="text-sm font-semibold text-rose-700 dark:text-rose-300">1. Tone (70% of PPH) — Uterine Atony</h3>
              <p className="text-xs text-[var(--text-primary)] leading-relaxed">
                Boggy, non-contracted uterus. Risk factors: prolonged labor, chorioamnionitis, multiparity, multiple gestation, polyhydramnios.
              </p>
              <div className="text-xs font-mono font-semibold text-rose-700 dark:text-rose-300">
                Action: Bimanual uterine compression, Oxytocin (10–20 IU IV), Ergometrine (0.2mg IM - avoid in HTN), Misoprostol (800mcg PR).
              </div>
            </div>

            <div className="p-4 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] space-y-2">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">2. Trauma (20% of PPH) — Lacerations</h3>
              <p className="text-xs text-[var(--text-primary)] leading-relaxed">
                Firm contracted uterus with continuous trickle of bright red blood. Cervical, vaginal, or perineal tears; uterine rupture or inversion.
              </p>
              <div className="text-xs font-mono font-semibold text-[var(--color-accent)]">
                Action: Good lighting, speculum examination, direct surgical suture repair; manual replacement of inverted uterus.
              </div>
            </div>

            <div className="p-4 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] space-y-2">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">3. Tissue (10% of PPH) — Retained Products</h3>
              <p className="text-xs text-[var(--text-primary)] leading-relaxed">
                Retained cotyledons, succenturiate placental lobe, or placenta accreta spectrum.
              </p>
              <div className="text-xs font-mono font-semibold text-[var(--color-accent)]">
                Action: Inspect expelled placenta for missing cotyledons; manual exploration of uterine cavity under anesthesia or bedside ultrasound.
              </div>
            </div>

            <div className="p-4 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] space-y-2">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">4. Thrombin (1% of PPH) — Coagulopathy</h3>
              <p className="text-xs text-[var(--text-primary)] leading-relaxed">
                Pre-existing bleeding disorder (von Willebrand) or acquired DIC (placental abruption, severe preeclampsia, amniotic fluid embolism).
              </p>
              <div className="text-xs font-mono font-semibold text-[var(--color-accent)]">
                Action: Tranexamic Acid (TXA 1g IV within 3h of bleeding onset), massive transfusion protocol (1:1:1), FFP, Cryoprecipitate.
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
