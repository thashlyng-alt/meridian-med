import React, { useMemo, useRef, useState } from "react";
import {
  X,
  Calculator,
  Mic,
  Search,
  Download,
  Volume2,
  AlertTriangle,
  Loader2,
  RotateCcw,
  Sparkles,
  Send,
  CheckCircle2,
  Baby,
  Droplets,
  Activity,
} from "lucide-react";
import type { FlashcardDeck, UserProfile } from "../types";

interface ClinicalToolkitModalProps {
  isOpen: boolean;
  onClose: () => void;
  decks: FlashcardDeck[];
  profile?: UserProfile;
}

interface OSCEHistoryItem {
  role: "student" | "patient";
  text: string;
  examinerTip?: string;
  translation?: string;
}

type CalcMode = "renal" | "dka" | "ca_curb" | "paeds";

export const ClinicalToolkitModal: React.FC<ClinicalToolkitModalProps> = ({
  isOpen,
  onClose,
  decks,
  profile,
}) => {
  const [activeTab, setActiveTab] = useState<"calc" | "voice" | "stg" | "anki">("calc");
  const [calcMode, setCalcMode] = useState<CalcMode>("renal");

  // ==========================================
  // 1A. RENAL (Cockcroft-Gault + IBW / AdjBW)
  // ==========================================
  const [age, setAge] = useState(52);
  const [weight, setWeight] = useState(78);
  const [heightCm, setHeightCm] = useState(172);
  const [creat, setCreat] = useState(110);
  const [isFemale, setIsFemale] = useState(false);
  const [weightBasis, setWeightBasis] = useState<"actual" | "ibw" | "adj">("actual");

  const heightInches = heightCm / 2.54;
  const inchesOver5Ft = Math.max(0, heightInches - 60);
  const ibw = useMemo(() => {
    const base = isFemale ? 45.5 : 50.0;
    return Math.round((base + 2.3 * inchesOver5Ft) * 10) / 10;
  }, [isFemale, inchesOver5Ft]);
  const adjBw = useMemo(() => Math.round((ibw + 0.4 * (weight - ibw)) * 10) / 10, [ibw, weight]);
  const bmi = useMemo(() => {
    const m = heightCm / 100;
    return m > 0 ? Math.round((weight / (m * m)) * 10) / 10 : 0;
  }, [heightCm, weight]);
  const effectiveWeight = weightBasis === "ibw" ? ibw : weightBasis === "adj" ? adjBw : weight;
  const crCl = useMemo(() => {
    if (!creat || creat <= 0) return 0;
    const factor = isFemale ? 0.85 : 1.0;
    return Math.round((((140 - age) * effectiveWeight) / (0.814 * creat)) * factor);
  }, [age, effectiveWeight, creat, isFemale]);

  // ==========================================
  // 1B. DKA & ACID-BASE (SI mmol/L)
  // ==========================================
  const [naMeasured, setNaMeasured] = useState(128);
  const [glucoseMmol, setGlucoseMmol] = useState(28);
  const [clVal, setClVal] = useState(94);
  const [hco3Val, setHco3Val] = useState(10);

  const correctedNa = useMemo(() => {
    const excessGlu = Math.max(0, glucoseMmol - 5.6);
    // Katz formula adapted for SI mmol/L: +0.288 mmol/L Na per 1 mmol/L glucose > 5.6
    return Math.round((naMeasured + 0.288 * excessGlu) * 10) / 10;
  }, [naMeasured, glucoseMmol]);
  const anionGap = useMemo(() => Math.round((naMeasured - (clVal + hco3Val)) * 10) / 10, [naMeasured, clVal, hco3Val]);
  const wintersMin = Math.round((1.5 * hco3Val + 8 - 2) * 10) / 10;
  const wintersMax = Math.round((1.5 * hco3Val + 8 + 2) * 10) / 10;

  // ==========================================
  // 1C. CORRECTED CALCIUM & CURB-65
  // ==========================================
  const [caMeasured, setCaMeasured] = useState(2.05);
  const [albuminGl, setAlbuminGl] = useState(26);
  const [curbC, setCurbC] = useState(false);
  const [curbU, setCurbU] = useState(false);
  const [curbR, setCurbR] = useState(false);
  const [curbB, setCurbB] = useState(false);
  const [curb65, setCurb65] = useState(false);

  const correctedCa = useMemo(() => {
    // SI: Ca_corr = Ca + 0.02 * (40 - albumin g/L)
    return Math.round((caMeasured + 0.02 * (40 - albuminGl)) * 100) / 100;
  }, [caMeasured, albuminGl]);
  const curbScore = [curbC, curbU, curbR, curbB, curb65].filter(Boolean).length;

  // ==========================================
  // 1D. PAEDS MAINTENANCE FLUIDS (4-2-1)
  // ==========================================
  const [paedsWt, setPaedsWt] = useState(14);
  const paedsHourly = useMemo(() => {
    if (paedsWt <= 0) return 0;
    if (paedsWt <= 10) return Math.round(paedsWt * 4);
    if (paedsWt <= 20) return Math.round(40 + (paedsWt - 10) * 2);
    return Math.round(60 + (paedsWt - 20) * 1);
  }, [paedsWt]);

  // ==========================================
  // 2. REAL AI VOICE OSCE SIMULATOR
  // ==========================================
  const [osceScenario, setOsceScenario] = useState<string>(
    "A 45-year-old presenting with acute pleuritic chest pain and mild dyspnea."
  );
  const [isListening, setIsListening] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const [typedQuestion, setTypedQuestion] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const initialOsceState: OSCEHistoryItem[] = [
    {
      role: "patient",
      text: "Molo ugqirha. Good day, doctor. I have had this sharp chest pain since yesterday evening and it feels harder to breathe.",
      examinerTip:
        "Begin with open-ended rapport, clarify exact onset and character, and screen for red flags (hemoptysis, calf swelling, syncope).",
    },
  ];
  const [osceHistory, setOsceHistory] = useState<OSCEHistoryItem[]>(initialOsceState);
  const osceHistoryRef = useRef<OSCEHistoryItem[]>(initialOsceState);

  const updateOsceHistory = (next: OSCEHistoryItem[]) => {
    osceHistoryRef.current = next;
    setOsceHistory(next);
  };

  const sendQuestionToAiPatient = async (userText: string) => {
    if (!userText.trim() || aiLoading) return;

    const nextHistory: OSCEHistoryItem[] = [
      ...osceHistoryRef.current,
      { role: "student", text: userText.trim() },
    ];
    updateOsceHistory(nextHistory);
    setTypedQuestion("");
    setAiLoading(true);

    try {
      const response = await fetch("/api/ai/badr-osce", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          courseId: "badr_clinical",
          stationTitle: `Simulated Patient Consultation: ${osceScenario}`,
          studentMessage: userText.trim(),
          history: nextHistory.map((h) => ({
            role: h.role,
            content: h.text,
          })),
          profile,
        }),
      });

      const data = await response.json();
      if (response.ok && data.patientReply) {
        updateOsceHistory([
          ...nextHistory,
          {
            role: "patient",
            text: data.patientReply,
            examinerTip: data.examinerTip,
            translation: data.translation,
          },
        ]);
      } else {
        updateOsceHistory([
          ...nextHistory,
          {
            role: "patient",
            text: "I feel very dizzy and short of breath, doctor... can you please check my chest?",
            examinerTip: data.error || "Check ABCDE, vitals, and oxygen saturation.",
          },
        ]);
      }
    } catch {
      updateOsceHistory([
        ...nextHistory,
        {
          role: "patient",
          text: "The pain catches my breath whenever I take a deep breath in, doctor.",
          examinerTip: "Pleuritic feature. Differentiate PE, pneumonia, and pericarditis.",
        },
      ]);
    } finally {
      setAiLoading(false);
    }
  };

  const startVoiceRecognition = () => {
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setVoiceNotice("Speech recognition is unavailable in this browser — type your history question below.");
      return;
    }
    setVoiceNotice(null);

    const recognition = new SpeechRecognition();
    recognition.lang = "en-ZA";
    recognition.continuous = false;
    recognition.interimResults = false;

    recognition.onstart = () => setIsListening(true);
    recognition.onend = () => setIsListening(false);
    recognition.onerror = () => setIsListening(false);
    recognition.onresult = (event: any) => {
      const text = event.results[0][0].transcript;
      void sendQuestionToAiPatient(text);
    };
    recognition.start();
  };

  const speakText = (text: string) => {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.pitch = 1.0;
    utterance.rate = 0.96;
    window.speechSynthesis.speak(utterance);
  };

  const resetOsceSimulation = () => {
    window.speechSynthesis?.cancel();
    updateOsceHistory([
      {
        role: "patient",
        text: "Molo ugqirha. Good day, doctor. Thank you for seeing me. I am feeling unwell.",
        examinerTip: "Introduce yourself, confirm patient details, and clarify the presenting complaint.",
      },
    ]);
  };

  // ==========================================
  // 3. SA STG QUICK-REFERENCE
  // ==========================================
  const [searchQuery, setSearchQuery] = useState("");
  const [showAddManual, setShowAddManual] = useState(false);
  const [manualTitle, setManualTitle] = useState("");
  const [manualSetting, setManualSetting] = useState("Departmental Protocol");
  const [manualFirstLine, setManualFirstLine] = useState("");
  const [manualAlert, setManualAlert] = useState("⚠️ Verify locally");
  const [customGuidelines, setCustomGuidelines] = useState<
    Array<{ title: string; setting: string; firstLine: string; alert: string }>
  >(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem("meridian_custom_guidelines") || "[]");
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const stgGuidelines = [
    {
      title: "Community-Acquired Pneumonia (Adult)",
      setting: "PHC & Hospital Level STG",
      firstLine:
        "Outpatient (CURB-65 0–1): Amoxicillin 1 g PO 8-hourly × 5 days (or Azithromycin 500 mg daily × 3 days if penicillin-allergic). Admitted (CURB-65 ≥ 2): Ampicillin 1–2 g IV 6-hourly + Ceftriaxone 1–2 g IV daily if severe.",
      alert:
        "CURB-65: Confusion, Urea > 7 mmol/L, RR ≥ 30, BP < 90/60, Age ≥ 65. If ≥ 2, admit. ⚠️ Verify in SA STG/EML.",
    },
    {
      title: "Diabetic Ketoacidosis (DKA)",
      setting: "Adult Hospital Level STG (Emergency)",
      firstLine:
        "Fluids: 0.9% NaCl 1000 mL in 1st hour, then 1000 mL with 20 mmol KCl in 2nd hour. Insulin: Actrapid 0.1 units/kg/hour IV infusion.",
      alert:
        "Check K⁺ before insulin: if K⁺ < 3.5 mmol/L, hold insulin until K⁺ repleted. Switch to 5% or 10% Dextrose once glucose < 14 mmol/L. ⚠️ Verify in SA STG/EML.",
    },
    {
      title: "Acute Bacterial Meningitis (Adult)",
      setting: "Adult Hospital Level STG (Emergency)",
      firstLine:
        "Ceftriaxone 2 g IV 12-hourly. Add Ampicillin 2 g IV 4-hourly if age > 50, pregnant, or immunocompromised (Listeria). Adjunct: Dexamethasone 10 mg IV with/before first dose.",
      alert:
        "Never delay antibiotics for LP or CT head if septic or focal deficit present. ⚠️ Verify in SA STG/EML.",
    },
    {
      title: "Acute Severe Asthma Exacerbation",
      setting: "Adult Hospital Level & PHC STG",
      firstLine:
        "Oxygen (target SpO₂ 93–95%). Salbutamol 5 mg + Ipratropium 0.5 mg nebulised every 20–30 min in 1st hour. Hydrocortisone 100–200 mg IV or Prednisone 40 mg PO immediately.",
      alert:
        "Life-threatening: Silent chest, cyanosis, bradycardia, normal/high PaCO₂. Give IV MgSO₄ 2 g over 20 min; call ICU. ⚠️ Verify in SA STG/EML.",
    },
  ];

  const filteredSTG = stgGuidelines.filter(
    (g) =>
      g.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      g.firstLine.toLowerCase().includes(searchQuery.toLowerCase()) ||
      g.alert.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const exportToAnki = (deck: FlashcardDeck) => {
    const tsvContent = deck.cards
      .map(
        (c) =>
          `${c.front.replace(/\t/g, " ")}\t${c.back.replace(/\t/g, " ")}<br><small><i>${
            c.clinicalPearl || ""
          }</i></small>\t${c.highYieldTag || ""}`
      )
      .join("\n");

    const blob = new Blob([tsvContent], { type: "text/tab-separated-values;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${deck.title.replace(/\s+/g, "_")}_anki.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (!isOpen) return null;

  const ownerTitle = profile?.preferredName
    ? `${profile.salutation ? `${profile.salutation} ` : ""}${profile.preferredName}'s Clinical Toolkit`
    : "Clinical Toolkit";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
      <div className="w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-3xl bg-white dark:bg-[#1E1F20] text-slate-900 dark:text-slate-100 p-6 shadow-2xl border border-slate-200 dark:border-slate-800">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400">
              <Calculator className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-lg">{ownerTitle}</h2>
              <p className="text-xs text-slate-500">UCT MBChB Bedside Calculators & OSCE Safety</p>
            </div>
          </div>
          <button
            onClick={() => {
              window.speechSynthesis?.cancel();
              onClose();
            }}
            className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Main Tab Switcher */}
        <div className="flex flex-wrap gap-2 my-4 border-b border-slate-100 dark:border-slate-800 pb-2">
          {[
            { id: "calc", label: "Ward Calculators", icon: Calculator },
            { id: "voice", label: "Voice OSCE (AI Patient)", icon: Mic },
            { id: "stg", label: "SA STG Quick-Search", icon: Search },
            { id: "anki", label: "Anki Export", icon: Download },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  window.speechSynthesis?.cancel();
                  setActiveTab(tab.id as any);
                }}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-all ${
                  activeTab === tab.id
                    ? "bg-blue-600 text-white shadow-xs"
                    : "text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* TAB 1: WARD CALCULATORS */}
        {activeTab === "calc" && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-1.5 p-1 rounded-2xl bg-slate-100 dark:bg-slate-900">
              {[
                { id: "renal", label: "Renal eCrCl", icon: Droplets },
                { id: "dka", label: "DKA & Acid-Base", icon: Activity },
                { id: "ca_curb", label: "Ca²⁺ & CURB-65", icon: CheckCircle2 },
                { id: "paeds", label: "Paeds 4-2-1 Fluids", icon: Baby },
              ].map((m) => {
                const Icon = m.icon;
                return (
                  <button
                    key={m.id}
                    onClick={() => setCalcMode(m.id as CalcMode)}
                    className={`flex-1 min-w-[120px] inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                      calcMode === m.id
                        ? "bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-xs"
                        : "text-slate-500"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {m.label}
                  </button>
                );
              })}
            </div>

            {calcMode === "renal" && (
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/60 dark:border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-sm">Cockcroft-Gault Creatinine Clearance (eCrCl)</h3>
                  <span className="text-[11px] font-mono text-slate-500">BMI: <strong>{bmi}</strong> kg/m²</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div>
                    <label className="text-slate-500 block mb-1">Age (yrs)</label>
                    <input type="number" value={age} onChange={(e) => setAge(Number(e.target.value))} className="w-full px-3 py-1.5 rounded-lg border dark:bg-slate-800 dark:border-slate-700" />
                  </div>
                  <div>
                    <label className="text-slate-500 block mb-1">Weight (kg)</label>
                    <input type="number" value={weight} onChange={(e) => setWeight(Number(e.target.value))} className="w-full px-3 py-1.5 rounded-lg border dark:bg-slate-800 dark:border-slate-700" />
                  </div>
                  <div>
                    <label className="text-slate-500 block mb-1">Height (cm)</label>
                    <input type="number" value={heightCm} onChange={(e) => setHeightCm(Number(e.target.value))} className="w-full px-3 py-1.5 rounded-lg border dark:bg-slate-800 dark:border-slate-700" />
                  </div>
                  <div>
                    <label className="text-slate-500 block mb-1">Creatinine (µmol/L)</label>
                    <input type="number" value={creat} onChange={(e) => setCreat(Number(e.target.value))} className="w-full px-3 py-1.5 rounded-lg border dark:bg-slate-800 dark:border-slate-700" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="text-slate-500 block mb-1">Biological Sex</label>
                    <button onClick={() => setIsFemale(!isFemale)} className="w-full py-1.5 rounded-lg border dark:bg-slate-800 dark:border-slate-700 font-medium">
                      {isFemale ? "Female (× 0.85)" : "Male (× 1.0)"}
                    </button>
                  </div>
                  <div>
                    <label className="text-slate-500 block mb-1">Weight Basis</label>
                    <select value={weightBasis} onChange={(e) => setWeightBasis(e.target.value as any)} className="w-full py-1.5 px-2 rounded-lg border dark:bg-slate-800 dark:border-slate-700 font-medium">
                      <option value="actual">Actual ({weight} kg)</option>
                      <option value="ibw">Ideal ({ibw} kg)</option>
                      <option value="adj">Adjusted ({adjBw} kg)</option>
                    </select>
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900/40 flex justify-between items-center">
                  <div>
                    <span className="text-xs text-blue-600 dark:text-blue-400 font-medium">eCrCl ({weightBasis.toUpperCase()})</span>
                    <div className="text-2xl font-bold text-blue-900 dark:text-blue-100">{crCl} <span className="text-xs font-normal">mL/min</span></div>
                  </div>
                  <div className="text-right text-[11px] text-slate-500">
                    {crCl < 30 ? <span className="text-red-500 font-semibold">⚠️ Severe (&lt; 30 mL/min)</span> : crCl < 60 ? <span className="text-amber-600 font-medium">Moderate (30–59)</span> : <span className="text-emerald-600 font-medium">✓ ≥ 60 mL/min</span>}
                  </div>
                </div>
              </div>
            )}

            {calcMode === "dka" && (
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/60 dark:border-slate-800 space-y-3">
                <h3 className="font-semibold text-sm">DKA Corrected Na⁺, Anion Gap & Winter's Formula (SI Units)</h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div>
                    <label className="text-slate-500 block mb-1">Measured Na⁺</label>
                    <input type="number" value={naMeasured} onChange={(e) => setNaMeasured(Number(e.target.value))} className="w-full px-3 py-1.5 rounded-lg border dark:bg-slate-800 dark:border-slate-700" />
                  </div>
                  <div>
                    <label className="text-slate-500 block mb-1">Glucose (mmol/L)</label>
                    <input type="number" value={glucoseMmol} onChange={(e) => setGlucoseMmol(Number(e.target.value))} className="w-full px-3 py-1.5 rounded-lg border dark:bg-slate-800 dark:border-slate-700" />
                  </div>
                  <div>
                    <label className="text-slate-500 block mb-1">Chloride (Cl⁻)</label>
                    <input type="number" value={clVal} onChange={(e) => setClVal(Number(e.target.value))} className="w-full px-3 py-1.5 rounded-lg border dark:bg-slate-800 dark:border-slate-700" />
                  </div>
                  <div>
                    <label className="text-slate-500 block mb-1">HCO₃⁻ (mmol/L)</label>
                    <input type="number" value={hco3Val} onChange={(e) => setHco3Val(Number(e.target.value))} className="w-full px-3 py-1.5 rounded-lg border dark:bg-slate-800 dark:border-slate-700" />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                  <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900/40">
                    <span className="text-blue-600 dark:text-blue-400">Corrected Na⁺</span>
                    <div className="text-lg font-bold">{correctedNa} mmol/L</div>
                  </div>
                  <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900/40">
                    <span className="text-blue-600 dark:text-blue-400">Serum Anion Gap</span>
                    <div className="text-lg font-bold">{anionGap} mmol/L</div>
                  </div>
                  <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900/40">
                    <span className="text-blue-600 dark:text-blue-400">Expected PaCO₂</span>
                    <div className="text-lg font-bold">{wintersMin}–{wintersMax} mmHg</div>
                  </div>
                </div>
              </div>
            )}

            {calcMode === "ca_curb" && (
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/60 dark:border-slate-800 space-y-4">
                <div className="space-y-2">
                  <h3 className="font-semibold text-sm">Corrected Calcium (NHLS SI Units)</h3>
                  <div className="grid grid-cols-3 gap-3 text-xs items-end">
                    <div>
                      <label className="text-slate-500 block mb-1">Total Ca²⁺ (mmol/L)</label>
                      <input type="number" step="0.05" value={caMeasured} onChange={(e) => setCaMeasured(Number(e.target.value))} className="w-full px-3 py-1.5 rounded-lg border dark:bg-slate-800 dark:border-slate-700" />
                    </div>
                    <div>
                      <label className="text-slate-500 block mb-1">Albumin (g/L)</label>
                      <input type="number" value={albuminGl} onChange={(e) => setAlbuminGl(Number(e.target.value))} className="w-full px-3 py-1.5 rounded-lg border dark:bg-slate-800 dark:border-slate-700" />
                    </div>
                    <div className="p-2.5 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-center">
                      <span className="text-[11px] text-blue-600 dark:text-blue-400 block">Corrected Ca²⁺</span>
                      <strong className="text-base">{correctedCa} mmol/L</strong>
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold text-sm">CURB-65 Pneumonia Severity</h3>
                    <span className="text-xs font-mono font-bold text-blue-600 dark:text-blue-400">
                      Score: {curbScore}/5 ({curbScore >= 2 ? "Admit / Parenteral" : "Outpatient Rx"})
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
                    {[
                      { label: "Confusion (new)", val: curbC, set: setCurbC },
                      { label: "Urea > 7 mmol/L", val: curbU, set: setCurbU },
                      { label: "Resp Rate ≥ 30/min", val: curbR, set: setCurbR },
                      { label: "BP < 90/60 mmHg", val: curbB, set: setCurbB },
                      { label: "Age ≥ 65 years", val: curb65, set: setCurb65 },
                    ].map((item) => (
                      <label key={item.label} className="flex items-center gap-2 p-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 cursor-pointer">
                        <input type="checkbox" checked={item.val} onChange={(e) => item.set(e.target.checked)} className="accent-blue-600" />
                        <span>{item.label}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {calcMode === "paeds" && (
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/60 dark:border-slate-800 space-y-3">
                <h3 className="font-semibold text-sm">Red Cross Paeds 4-2-1 Maintenance Fluids & Bolus</h3>
                <div className="text-xs space-y-1">
                  <label className="text-slate-500 block">Child Weight (kg): <strong>{paedsWt} kg</strong></label>
                  <input type="range" min={2} max={50} value={paedsWt} onChange={(e) => setPaedsWt(Number(e.target.value))} className="w-full accent-blue-600" />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                  <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/40">
                    <span className="text-blue-600 dark:text-blue-400">Maintenance Rate</span>
                    <div className="text-lg font-bold">{paedsHourly} mL/hr</div>
                  </div>
                  <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/40">
                    <span className="text-blue-600 dark:text-blue-400">24-Hour Total</span>
                    <div className="text-lg font-bold">{paedsHourly * 24} mL/day</div>
                  </div>
                  <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40">
                    <span className="text-amber-700 dark:text-amber-300">Shock Bolus (10–20 mL/kg)</span>
                    <div className="text-lg font-bold">{paedsWt * 10}–{paedsWt * 20} mL</div>
                  </div>
                </div>
                <p className="text-[11px] text-slate-500">Use isotonic fluid (0.9% NaCl or Ringers Lactate) for boluses; 5% Dextrose in 0.45% or 0.9% NaCl for maintenance. ⚠️ Verify in SA Paeds STG.</p>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: VOICE OSCE (FULL CONVERSATION + TEXT FALLBACK + GRADER) */}
        {activeTab === "voice" && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-slate-500">Speak out loud or type—your AI patient responds with live examiner tips.</p>
              <div className="flex items-center gap-2">
                <button
                  onClick={() =>
                    void sendQuestionToAiPatient(
                      "I have finished my consultation. Please step out of character as the Groote Schuur OSCE Examiner and score my history-taking strengths, missed red flags, and grade out of 10."
                    )
                  }
                  disabled={aiLoading}
                  className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-emerald-100 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200"
                >
                  ✓ Grade Station
                </button>
                <button onClick={resetOsceSimulation} className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-blue-600">
                  <RotateCcw className="w-3 h-3" /> Reset
                </button>
              </div>
            </div>

            <select
              value={osceScenario}
              onChange={(e) => {
                setOsceScenario(e.target.value);
                resetOsceSimulation();
              }}
              className="w-full text-xs py-1.5 px-2.5 rounded-xl border border-slate-200 dark:border-slate-800 dark:bg-slate-900"
            >
              <option value="A 45-year-old presenting with acute pleuritic chest pain and mild dyspnea.">Adult Pleuritic Chest Pain (PE vs Pneumonia)</option>
              <option value="A 22-year-old with known asthma presenting with acute severe wheezing and tightness.">Acute Severe Asthma Exacerbation</option>
              <option value="A 28-year-old Type 1 Diabetic presenting with vomiting, deep breathing, and severe weakness.">Diabetic Ketoacidosis (DKA Presentation)</option>
              <option value="A 34-year-old presenting with high fever, severe headache, photophobia, and neck stiffness.">Acute Bacterial Meningitis (Adult)</option>
            </select>

            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/60 dark:border-slate-800 space-y-2.5 max-h-[260px] overflow-y-auto">
              {osceHistory.map((item, idx) => (
                <div key={idx} className={`space-y-1 ${item.role === "student" ? "pl-6 text-right" : "pr-4"}`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-semibold text-slate-400 uppercase">
                      {item.role === "student" ? profile?.preferredName || "Doctor" : "Patient / Examiner"}
                    </span>
                    {item.role === "patient" && (
                      <button onClick={() => speakText(item.text)} className="inline-flex items-center gap-1 text-[10px] text-blue-600 dark:text-blue-400 hover:underline">
                        <Volume2 className="w-3 h-3" /> Listen
                      </button>
                    )}
                  </div>
                  <p className={`text-xs p-2.5 rounded-xl border inline-block text-left leading-relaxed ${
                    item.role === "student"
                      ? "bg-blue-600 text-white border-blue-600"
                      : "bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700"
                  }`}>
                    {item.text}
                  </p>
                  {item.examinerTip && (
                    <div className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-[11px] text-emerald-800 dark:text-emerald-200 text-left">
                      <strong>Examiner Tip:</strong> {item.examinerTip}
                    </div>
                  )}
                </div>
              ))}
            </div>

            {voiceNotice && (
              <div className="px-3 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/50 text-[11px] text-amber-800 dark:text-amber-200 flex items-center justify-between gap-2">
                <span>{voiceNotice}</span>
                <button
                  type="button"
                  onClick={() => setVoiceNotice(null)}
                  className="text-amber-600 hover:text-amber-800"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <div className="flex gap-2">
              <button
                onClick={startVoiceRecognition}
                disabled={aiLoading}
                className={`px-4 py-2 rounded-xl font-semibold text-xs inline-flex items-center gap-1.5 shrink-0 ${
                  isListening ? "bg-red-500 text-white animate-pulse" : "bg-blue-600 text-white hover:bg-blue-700"
                }`}
              >
                {aiLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Mic className="w-3.5 h-3.5" />}
                {isListening ? "Listening..." : "Speak"}
              </button>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void sendQuestionToAiPatient(typedQuestion);
                }}
                className="flex-1 flex gap-1.5"
              >
                <input
                  type="text"
                  value={typedQuestion}
                  onChange={(e) => setTypedQuestion(e.target.value)}
                  placeholder="Or type your history question here..."
                  className="flex-1 px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 dark:bg-slate-800"
                />
                <button type="submit" disabled={aiLoading || !typedQuestion.trim()} className="px-3 py-2 rounded-xl bg-slate-800 dark:bg-slate-200 text-white dark:text-slate-900 disabled:opacity-50">
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
            </div>
          </div>
        )}

        {/* TAB 3: SA STG & CUSTOM MANUALS */}
        {activeTab === "stg" && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800/60 text-xs text-amber-900 dark:text-amber-200 space-y-1 flex-1 mr-2">
                <div className="flex items-center gap-1.5 font-bold">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>SA STG / EML Reference & Custom Pack Manuals</span>
                </div>
                <p>Search standard South African hospital guidelines or add your own custom departmental / EM pack manual notes below.</p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddManual((v) => !v)}
                className="px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold whitespace-nowrap self-stretch flex items-center justify-center shadow-xs"
              >
                {showAddManual ? "Cancel" : "+ Add Manual"}
              </button>
            </div>
            {showAddManual && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!manualTitle.trim() || !manualFirstLine.trim()) return;
                  const next = [
                    ...customGuidelines,
                    {
                      title: manualTitle.trim(),
                      setting: manualSetting.trim() || "Departmental Protocol",
                      firstLine: manualFirstLine.trim(),
                      alert: manualAlert.trim() || "⚠️ Verify locally",
                    },
                  ];
                  setCustomGuidelines(next);
                  try {
                    localStorage.setItem("meridian_custom_guidelines", JSON.stringify(next));
                  } catch {
                    // ignore storage quota errors
                  }
                  setManualTitle("");
                  setManualFirstLine("");
                  setShowAddManual(false);
                }}
                className="p-3 rounded-xl border border-blue-200 dark:border-blue-800/60 bg-blue-50/40 dark:bg-blue-950/20 space-y-2"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    required
                    value={manualTitle}
                    onChange={(e) => setManualTitle(e.target.value)}
                    placeholder="Guideline / Pack Title (e.g. Paeds EM)"
                    className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 outline-none"
                  />
                  <input
                    type="text"
                    value={manualSetting}
                    onChange={(e) => setManualSetting(e.target.value)}
                    placeholder="Setting (e.g. Emergency Dept)"
                    className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 outline-none"
                  />
                </div>
                <textarea
                  rows={2}
                  required
                  value={manualFirstLine}
                  onChange={(e) => setManualFirstLine(e.target.value)}
                  placeholder="1st Line Management & Dosing..."
                  className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 outline-none"
                />
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={manualAlert}
                    onChange={(e) => setManualAlert(e.target.value)}
                    placeholder="Safety Pearls / Warnings"
                    className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 outline-none"
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                  >
                    Save
                  </button>
                </div>
              </form>
            )}
            <input
              type="text"
              placeholder="Search guidelines (e.g. pneumonia, DKA, custom manuals)..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 dark:bg-slate-800 outline-none"
            />
            <div className="space-y-2.5 max-h-[300px] overflow-y-auto pr-1">
              {[...stgGuidelines, ...customGuidelines]
                .filter(
                  (g) =>
                    g.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
                    g.firstLine.toLowerCase().includes(searchQuery.toLowerCase()) ||
                    g.alert.toLowerCase().includes(searchQuery.toLowerCase())
                )
                .map((item, i) => (
                  <div key={i} className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/30 space-y-1">
                    <div className="flex items-center justify-between">
                      <h4 className="font-bold text-xs text-blue-600 dark:text-blue-400">{item.title}</h4>
                      <span className="text-[10px] text-slate-400 font-mono">{item.setting}</span>
                    </div>
                    <p className="text-xs text-slate-700 dark:text-slate-300"><strong>1st Line:</strong> {item.firstLine}</p>
                    <p className="text-[11px] text-amber-600 dark:text-amber-400 font-medium">{item.alert}</p>
                  </div>
                ))}
            </div>
          </div>
        )}

        {/* TAB 4: ANKI EXPORT */}
        {activeTab === "anki" && (
          <div className="space-y-3">
            <p className="text-xs text-slate-500">Export your Active Recall decks into Anki-compatible <code>.txt</code> files.</p>
            <div className="space-y-2">
              {decks.length === 0 ? (
                <p className="text-xs text-slate-400 italic">No decks yet.</p>
              ) : (
                decks.map((deck) => (
                  <div key={deck.id} className="flex items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/40">
                    <div>
                      <h4 className="font-bold text-xs">{deck.title}</h4>
                      <span className="text-[11px] text-slate-400">{deck.cards.length} cards · {deck.specialty}</span>
                    </div>
                    <button onClick={() => exportToAnki(deck)} className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5">
                      <Download className="w-3.5 h-3.5" /> Export .txt
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
