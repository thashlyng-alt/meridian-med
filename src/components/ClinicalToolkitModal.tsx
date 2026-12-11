import React, { useEffect, useMemo, useRef, useState } from "react";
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
  Send,
  CheckCircle2,
  Baby,
  Droplets,
  Activity,
  HeartPulse,
  ShieldAlert,
  Copy,
  Check,
  Brain,
} from "lucide-react";
import type { FlashcardDeck, UserProfile } from "../types";

export interface CustomGuidelineItem {
  title: string;
  setting: string;
  firstLine: string;
  alert: string;
}

interface ClinicalToolkitModalProps {
  isOpen: boolean;
  onClose: () => void;
  decks: FlashcardDeck[];
  profile?: UserProfile;
  customGuidelines?: CustomGuidelineItem[];
  onSaveCustomGuidelines?: (next: CustomGuidelineItem[]) => void;
}

interface OSCEHistoryItem {
  role: "student" | "patient";
  text: string;
  examinerTip?: string;
  translation?: string;
}

type CalcMode = "renal" | "dka" | "ca_curb" | "paeds" | "wells" | "hemodynamics" | "gcs_chads";

export const ClinicalToolkitModal: React.FC<ClinicalToolkitModalProps> = ({
  isOpen,
  onClose,
  decks,
  profile,
  customGuidelines: syncedCustomGuidelines,
  onSaveCustomGuidelines,
}) => {
  const [activeTab, setActiveTab] = useState<"calc" | "voice" | "stg" | "anki">("calc");
  const [calcMode, setCalcMode] = useState<CalcMode>("renal");
  const [copiedCalc, setCopiedCalc] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        window.speechSynthesis?.cancel();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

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
    return Math.round((naMeasured + 0.288 * excessGlu) * 10) / 10;
  }, [naMeasured, glucoseMmol]);
  const anionGap = useMemo(
    () => Math.round((naMeasured - (clVal + hco3Val)) * 10) / 10,
    [naMeasured, clVal, hco3Val]
  );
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
  // 1E. WELLS CRITERIA (DVT & PE)
  // ==========================================
  const [wellsSubMode, setWellsSubMode] = useState<"dvt" | "pe">("pe");
  const [wellsDvtFlags, setWellsDvtFlags] = useState<Record<string, boolean>>({});
  const [wellsPeFlags, setWellsPeFlags] = useState<Record<string, boolean>>({});

  const wellsDvtCriteria = [
    { id: "cancer", label: "Active cancer (treatment < 6 mo or palliative)", pts: 1 },
    { id: "paralysis", label: "Paralysis, paresis, or recent leg cast", pts: 1 },
    { id: "bedridden", label: "Bedridden > 3 days or major surgery < 12 wks", pts: 1 },
    { id: "tenderness", label: "Localized tenderness along deep venous system", pts: 1 },
    { id: "entire_leg", label: "Entire leg swollen", pts: 1 },
    { id: "calf_diff", label: "Calf swelling > 3 cm vs asymptomatic leg", pts: 1 },
    { id: "pitting", label: "Pitting edema confined to symptomatic leg", pts: 1 },
    { id: "collateral", label: "Collateral superficial veins (non-varicose)", pts: 1 },
    { id: "prev_dvt", label: "Previously documented DVT", pts: 1 },
    { id: "alt_dx", label: "Alternative diagnosis at least as likely as DVT", pts: -2 },
  ];

  const wellsPeCriteria = [
    { id: "dvt_signs", label: "Clinical signs & symptoms of DVT", pts: 3 },
    { id: "pe_likely", label: "PE is #1 diagnosis OR equally likely", pts: 3 },
    { id: "hr_100", label: "Heart rate > 100 bpm", pts: 1.5 },
    { id: "immob", label: "Immobilization ≥ 3 days or surgery < 4 wks", pts: 1.5 },
    { id: "prev_vte", label: "Previous objectively diagnosed PE or DVT", pts: 1.5 },
    { id: "hemoptysis", label: "Hemoptysis", pts: 1 },
    { id: "malignancy", label: "Malignancy (active or treated < 6 mo)", pts: 1 },
  ];

  const wellsDvtScore = useMemo(
    () => wellsDvtCriteria.reduce((acc, c) => acc + (wellsDvtFlags[c.id] ? c.pts : 0), 0),
    [wellsDvtFlags]
  );

  const wellsPeScore = useMemo(
    () => wellsPeCriteria.reduce((acc, c) => acc + (wellsPeFlags[c.id] ? c.pts : 0), 0),
    [wellsPeFlags]
  );

  // ==========================================
  // 1F. HEMODYNAMICS, SHOCK INDEX & PARKLAND
  // ==========================================
  const [sbp, setSbp] = useState(96);
  const [dbp, setDbp] = useState(62);
  const [hr, setHr] = useState(112);
  const [hemoWeight, setHemoWeight] = useState(70);
  const [burnTbsa, setBurnTbsa] = useState(0);

  const mapVal = useMemo(() => Math.round((sbp + 2 * dbp) / 3), [sbp, dbp]);
  const pulsePressure = Math.max(0, sbp - dbp);
  const shockIndex = useMemo(() => (sbp > 0 ? Math.round((hr / sbp) * 100) / 100 : 0), [hr, sbp]);
  const sepsisBolusMl = Math.round(Math.max(0, hemoWeight) * 30);
  const parkland24h = Math.round(4 * Math.max(0, hemoWeight) * Math.max(0, burnTbsa));
  const parklandFirst8hRate = Math.round(parkland24h / 16);

  // ==========================================
  // 1G. GLASGOW COMA SCALE & CHA2DS2-VASc
  // ==========================================
  const [gcsEye, setGcsEye] = useState(4);
  const [gcsVerbal, setGcsVerbal] = useState(5);
  const [gcsMotor, setGcsMotor] = useState(6);
  const gcsTotal = gcsEye + gcsVerbal + gcsMotor;

  const [chadsFlags, setChadsFlags] = useState<Record<string, boolean>>({});
  const chadsCriteria = [
    { id: "chf", label: "CHF / LV dysfunction", pts: 1 },
    { id: "htn", label: "Hypertension", pts: 1 },
    { id: "age75", label: "Age ≥ 75 years", pts: 2 },
    { id: "dm", label: "Diabetes mellitus", pts: 1 },
    { id: "stroke", label: "Prior Stroke / TIA / TE", pts: 2 },
    { id: "vasc", label: "Vascular disease (prior MI, PAD, aortic plaque)", pts: 1 },
    { id: "age65", label: "Age 65–74 years", pts: 1 },
    { id: "female", label: "Sex category (Female)", pts: 1 },
  ];
  const chadsScore = useMemo(
    () =>
      chadsCriteria.reduce((acc, item) => {
        if (item.id === "age65" && chadsFlags.age75) return acc;
        return acc + (chadsFlags[item.id] ? item.pts : 0);
      }, 0),
    [chadsFlags]
  );

  const copyCalcSummary = async () => {
    let summary = "";
    if (calcMode === "renal") {
      summary = `Renal eCrCl (Cockcroft-Gault): ${crCl} mL/min (${weightBasis.toUpperCase()} ${effectiveWeight} kg, Age ${age}y, Cr ${creat} µmol/L, ${isFemale ? "Female" : "Male"}, BMI ${bmi} kg/m², IBW ${ibw} kg)`;
    } else if (calcMode === "dka") {
      summary = `DKA & Acid-Base: Corrected Na⁺ ${correctedNa} mmol/L (Measured Na⁺ ${naMeasured}, Glucose ${glucoseMmol} mmol/L) · Anion Gap ${anionGap} mmol/L · Winter's Expected PaCO₂ ${wintersMin}–${wintersMax} mmHg`;
    } else if (calcMode === "ca_curb") {
      summary = `Corrected Ca²⁺: ${correctedCa} mmol/L (Total ${caMeasured} mmol/L, Albumin ${albuminGl} g/L) · CURB-65 Score: ${curbScore}/5 (${curbScore >= 2 ? "Admit / Parenteral" : "Outpatient Rx"})`;
    } else if (calcMode === "paeds") {
      summary = `Paeds 4-2-1 Maintenance (${paedsWt} kg): ${paedsHourly} mL/hr (${paedsHourly * 24} mL/24h) · Shock Bolus (10–20 mL/kg): ${paedsWt * 10}–${paedsWt * 20} mL`;
    } else if (calcMode === "wells") {
      if (wellsSubMode === "dvt") {
        const tier = wellsDvtScore >= 2 ? "DVT Likely (Compression Doppler US)" : "DVT Unlikely (Order D-dimer)";
        summary = `Wells DVT Score: ${wellsDvtScore} — ${tier}`;
      } else {
        const tier = wellsPeScore > 4 ? "PE Likely (Order CTPA)" : "PE Unlikely (Order D-dimer / check PERC)";
        summary = `Wells PE Score: ${wellsPeScore} — ${tier}`;
      }
    } else if (calcMode === "hemodynamics") {
      summary = `Hemodynamics: BP ${sbp}/${dbp} mmHg · MAP ${mapVal} mmHg · PP ${pulsePressure} mmHg · Shock Index ${shockIndex} (HR ${hr}/min) · Sepsis 30 mL/kg Bolus (${hemoWeight} kg): ${sepsisBolusMl} mL${
        burnTbsa > 0
          ? ` · Parkland (${burnTbsa}% TBSA): ${parkland24h} mL/24h (First 8h: ${Math.round(parkland24h / 2)} mL @ ${parklandFirst8hRate} mL/hr)`
          : ""
      }`;
    } else if (calcMode === "gcs_chads") {
      const gcsNote = gcsTotal <= 8 ? "Severe TBI · Intubate / Airway Protection" : gcsTotal <= 12 ? "Moderate TBI" : "Mild TBI / Normal";
      summary = `GCS: ${gcsTotal}/15 (E${gcsEye} V${gcsVerbal} M${gcsMotor} — ${gcsNote}) · CHA₂DS₂-VASc Score: ${chadsScore}/9`;
    }

    try {
      await navigator.clipboard.writeText(summary);
      setCopiedCalc(true);
      window.setTimeout(() => setCopiedCalc(false), 1800);
    } catch {
      // Clipboard blocked in restricted context
    }
  };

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
  const [localCustomGuidelines, setLocalCustomGuidelines] = useState<CustomGuidelineItem[]>(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem("meridian_custom_guidelines") || "[]");
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const customGuidelines = syncedCustomGuidelines ?? localCustomGuidelines;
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
    link.download = `${deck.title.replace(/\s+/g, "_")}_flashcards.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (!isOpen) return null;

  const ownerTitle = profile?.preferredName
    ? `${profile.salutation ? `${profile.salutation} ` : ""}${profile.preferredName}'s Clinical Toolkit`
    : "Clinical Toolkit";

  const inputCls =
    "w-full px-3 py-1.5 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-surface)] text-[var(--text-primary)] tabular-nums focus:outline-none focus:border-[var(--color-accent)]";

  return (
    <div
      onClick={() => {
        window.speechSynthesis?.cancel();
        onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-2xl bg-[var(--bg-surface)] text-[var(--text-primary)] p-6 shadow-2xl border border-[var(--border-dim)]"
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-[var(--border-dim)]">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-[var(--color-accent-soft)] text-[var(--color-accent)]">
              <Calculator className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-lg tracking-tight">{ownerTitle}</h2>
              <p className="text-xs text-[var(--text-muted)]">
                UCT MBChB Bedside Calculators &amp; OSCE Safety
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              window.speechSynthesis?.cancel();
              onClose();
            }}
            aria-label="Close Clinical Toolkit"
            className="p-2 rounded-xl hover:bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Main Tab Switcher */}
        <div className="flex flex-wrap gap-1.5 my-4 border-b border-[var(--border-dim)] pb-3">
          {[
            { id: "calc", label: "Ward Calculators", icon: Calculator },
            { id: "voice", label: "Voice OSCE", icon: Mic },
            { id: "stg", label: "SA STG Search", icon: Search },
            { id: "anki", label: "Deck Export", icon: Download },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  window.speechSynthesis?.cancel();
                  setActiveTab(tab.id as any);
                }}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? "bg-[var(--color-accent)] text-white shadow-xs"
                    : "text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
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
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-[var(--text-muted)]">
                Select clinical formula · SI units
              </span>
              <button
                type="button"
                onClick={() => void copyCalcSummary()}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-elevated)] hover:border-[var(--color-accent)] text-[11px] font-medium text-[var(--text-primary)] whitespace-nowrap shrink-0 transition-colors"
              >
                {copiedCalc ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    Copied to clipboard
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                    Copy Note
                  </>
                )}
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)]">
              {[
                { id: "renal", label: "Renal eCrCl", icon: Droplets },
                { id: "dka", label: "DKA & Acid-Base", icon: Activity },
                { id: "ca_curb", label: "Ca²⁺ & CURB-65", icon: CheckCircle2 },
                { id: "paeds", label: "Paeds 4-2-1", icon: Baby },
                { id: "wells", label: "Wells DVT / PE", icon: ShieldAlert },
                { id: "hemodynamics", label: "MAP & Shock", icon: HeartPulse },
                { id: "gcs_chads", label: "GCS & CHA₂DS₂", icon: Brain },
              ].map((m) => {
                const Icon = m.icon;
                const active = calcMode === m.id;
                return (
                  <button
                    key={m.id}
                    onClick={() => setCalcMode(m.id as CalcMode)}
                    className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                      active
                        ? "bg-[var(--bg-surface)] text-[var(--color-accent)] shadow-xs border border-[var(--border-dim)]"
                        : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    {m.label}
                  </button>
                );
              })}
            </div>

            {calcMode === "renal" && (
              <div className="p-4 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-semibold text-sm">Cockcroft-Gault Creatinine Clearance (eCrCl)</h3>
                  <span className="text-[11px] font-mono tabular-nums text-[var(--text-muted)] whitespace-nowrap">
                    BMI <strong className="text-[var(--text-primary)]">{bmi}</strong> kg/m²
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div>
                    <label className="text-[var(--text-muted)] block mb-1">Age (yrs)</label>
                    <input type="number" value={age} onChange={(e) => setAge(Number(e.target.value))} className={inputCls} />
                  </div>
                  <div>
                    <label className="text-[var(--text-muted)] block mb-1">Weight (kg)</label>
                    <input type="number" value={weight} onChange={(e) => setWeight(Number(e.target.value))} className={inputCls} />
                  </div>
                  <div>
                    <label className="text-[var(--text-muted)] block mb-1">Height (cm)</label>
                    <input type="number" value={heightCm} onChange={(e) => setHeightCm(Number(e.target.value))} className={inputCls} />
                  </div>
                  <div>
                    <label className="text-[var(--text-muted)] block mb-1">Creatinine (µmol/L)</label>
                    <input type="number" value={creat} onChange={(e) => setCreat(Number(e.target.value))} className={inputCls} />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="text-[var(--text-muted)] block mb-1">Biological Sex</label>
                    <button
                      onClick={() => setIsFemale(!isFemale)}
                      className="w-full py-1.5 px-3 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-surface)] text-[var(--text-primary)] font-medium text-left"
                    >
                      {isFemale ? "Female (× 0.85)" : "Male (× 1.0)"}
                    </button>
                  </div>
                  <div>
                    <label className="text-[var(--text-muted)] block mb-1">Weight Basis</label>
                    <select
                      value={weightBasis}
                      onChange={(e) => setWeightBasis(e.target.value as any)}
                      className={inputCls}
                    >
                      <option value="actual">Actual ({weight} kg)</option>
                      <option value="ibw">Ideal ({ibw} kg)</option>
                      <option value="adj">Adjusted ({adjBw} kg)</option>
                    </select>
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-[var(--color-accent-soft)] border border-[var(--border-dim)] flex justify-between items-center">
                  <div>
                    <span className="text-xs text-[var(--color-accent)] font-medium">eCrCl ({weightBasis.toUpperCase()})</span>
                    <div className="text-2xl font-bold tabular-nums text-[var(--text-primary)]">
                      {crCl} <span className="text-xs font-normal text-[var(--text-muted)]">mL/min</span>
                    </div>
                  </div>
                  <div className="text-right text-[11px]">
                    {crCl < 30 ? (
                      <span className="text-rose-600 dark:text-rose-400 font-semibold">Severe (&lt; 30 mL/min)</span>
                    ) : crCl < 60 ? (
                      <span className="text-amber-600 dark:text-amber-400 font-semibold">Moderate (30–59)</span>
                    ) : (
                      <span className="text-emerald-600 dark:text-emerald-400 font-semibold">Normal / Mild (≥ 60)</span>
                    )}
                  </div>
                </div>
              </div>
            )}

            {calcMode === "dka" && (
              <div className="p-4 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] space-y-3">
                <h3 className="font-semibold text-sm">DKA Corrected Na⁺, Anion Gap &amp; Winter's Formula (SI Units)</h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div>
                    <label className="text-[var(--text-muted)] block mb-1">Measured Na⁺</label>
                    <input type="number" value={naMeasured} onChange={(e) => setNaMeasured(Number(e.target.value))} className={inputCls} />
                  </div>
                  <div>
                    <label className="text-[var(--text-muted)] block mb-1">Glucose (mmol/L)</label>
                    <input type="number" value={glucoseMmol} onChange={(e) => setGlucoseMmol(Number(e.target.value))} className={inputCls} />
                  </div>
                  <div>
                    <label className="text-[var(--text-muted)] block mb-1">Chloride (Cl⁻)</label>
                    <input type="number" value={clVal} onChange={(e) => setClVal(Number(e.target.value))} className={inputCls} />
                  </div>
                  <div>
                    <label className="text-[var(--text-muted)] block mb-1">HCO₃⁻ (mmol/L)</label>
                    <input type="number" value={hco3Val} onChange={(e) => setHco3Val(Number(e.target.value))} className={inputCls} />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                  <div className="p-3 rounded-xl bg-[var(--color-accent-soft)] border border-[var(--border-dim)]">
                    <span className="text-[var(--color-accent)] font-medium">Corrected Na⁺</span>
                    <div className="text-lg font-bold tabular-nums">{correctedNa} mmol/L</div>
                  </div>
                  <div className="p-3 rounded-xl bg-[var(--color-accent-soft)] border border-[var(--border-dim)]">
                    <span className="text-[var(--color-accent)] font-medium">Serum Anion Gap</span>
                    <div className="text-lg font-bold tabular-nums">{anionGap} mmol/L</div>
                  </div>
                  <div className="p-3 rounded-xl bg-[var(--color-accent-soft)] border border-[var(--border-dim)]">
                    <span className="text-[var(--color-accent)] font-medium">Expected PaCO₂</span>
                    <div className="text-lg font-bold tabular-nums">{wintersMin}–{wintersMax} mmHg</div>
                  </div>
                </div>
              </div>
            )}

            {calcMode === "ca_curb" && (
              <div className="p-4 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] space-y-4">
                <div className="space-y-2">
                  <h3 className="font-semibold text-sm">Corrected Calcium (NHLS SI Units)</h3>
                  <div className="grid grid-cols-3 gap-3 text-xs items-end">
                    <div>
                      <label className="text-[var(--text-muted)] block mb-1">Total Ca²⁺ (mmol/L)</label>
                      <input type="number" step="0.05" value={caMeasured} onChange={(e) => setCaMeasured(Number(e.target.value))} className={inputCls} />
                    </div>
                    <div>
                      <label className="text-[var(--text-muted)] block mb-1">Albumin (g/L)</label>
                      <input type="number" value={albuminGl} onChange={(e) => setAlbuminGl(Number(e.target.value))} className={inputCls} />
                    </div>
                    <div className="p-2.5 rounded-xl bg-[var(--color-accent-soft)] border border-[var(--border-dim)] text-center">
                      <span className="text-[11px] text-[var(--color-accent)] block font-medium">Corrected Ca²⁺</span>
                      <strong className="text-base tabular-nums">{correctedCa} mmol/L</strong>
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-[var(--border-dim)] space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-semibold text-sm">CURB-65 Pneumonia Severity</h3>
                    <span className="text-xs font-mono font-bold tabular-nums text-[var(--color-accent)]">
                      {curbScore}/5 · {curbScore >= 2 ? "Admit / Parenteral" : "Outpatient Rx"}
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
                      <label
                        key={item.label}
                        className="flex items-center gap-2 p-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-dim)] cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={item.val}
                          onChange={(e) => item.set(e.target.checked)}
                          className="accent-[var(--color-accent)]"
                        />
                        <span>{item.label}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {calcMode === "paeds" && (
              <div className="p-4 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] space-y-3">
                <h3 className="font-semibold text-sm">Red Cross Paeds 4-2-1 Maintenance Fluids &amp; Bolus</h3>
                <div className="text-xs space-y-1">
                  <label className="text-[var(--text-muted)] block">
                    Child Weight: <strong className="tabular-nums text-[var(--text-primary)]">{paedsWt} kg</strong>
                  </label>
                  <input
                    type="range"
                    min={2}
                    max={50}
                    value={paedsWt}
                    onChange={(e) => setPaedsWt(Number(e.target.value))}
                    className="w-full accent-[var(--color-accent)]"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                  <div className="p-3 rounded-xl bg-[var(--color-accent-soft)] border border-[var(--border-dim)]">
                    <span className="text-[var(--color-accent)] font-medium">Maintenance Rate</span>
                    <div className="text-lg font-bold tabular-nums">{paedsHourly} mL/hr</div>
                  </div>
                  <div className="p-3 rounded-xl bg-[var(--color-accent-soft)] border border-[var(--border-dim)]">
                    <span className="text-[var(--color-accent)] font-medium">24-Hour Total</span>
                    <div className="text-lg font-bold tabular-nums">{paedsHourly * 24} mL/day</div>
                  </div>
                  <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/40">
                    <span className="text-amber-700 dark:text-amber-300 font-medium">Shock Bolus (10–20 mL/kg)</span>
                    <div className="text-lg font-bold tabular-nums">{paedsWt * 10}–{paedsWt * 20} mL</div>
                  </div>
                </div>
                <p className="text-[11px] text-[var(--text-muted)]">
                  Use isotonic fluid (0.9% NaCl or Ringers Lactate) for boluses; 5% Dextrose in 0.45% or 0.9% NaCl for maintenance. Verify in SA Paeds STG.
                </p>
              </div>
            )}

            {calcMode === "wells" && (
              <div className="p-4 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <h3 className="font-semibold text-sm">Wells Pre-Test Probability</h3>
                  <div className="inline-flex p-0.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-dim)]">
                    <button
                      type="button"
                      onClick={() => setWellsSubMode("pe")}
                      className={`px-2.5 py-1 rounded-md text-xs font-semibold whitespace-nowrap transition-colors ${
                        wellsSubMode === "pe"
                          ? "bg-[var(--color-accent)] text-white"
                          : "text-[var(--text-muted)]"
                      }`}
                    >
                      Wells PE
                    </button>
                    <button
                      type="button"
                      onClick={() => setWellsSubMode("dvt")}
                      className={`px-2.5 py-1 rounded-md text-xs font-semibold whitespace-nowrap transition-colors ${
                        wellsSubMode === "dvt"
                          ? "bg-[var(--color-accent)] text-white"
                          : "text-[var(--text-muted)]"
                      }`}
                    >
                      Wells DVT
                    </button>
                  </div>
                </div>

                {wellsSubMode === "pe" ? (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
                      {wellsPeCriteria.map((c) => (
                        <label
                          key={c.id}
                          className="flex items-start justify-between gap-2 p-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-dim)] cursor-pointer"
                        >
                          <span className="flex items-start gap-2">
                            <input
                              type="checkbox"
                              checked={!!wellsPeFlags[c.id]}
                              onChange={(e) =>
                                setWellsPeFlags((prev) => ({ ...prev, [c.id]: e.target.checked }))
                              }
                              className="mt-0.5 accent-[var(--color-accent)]"
                            />
                            <span className="leading-snug">{c.label}</span>
                          </span>
                          <span className="font-mono text-[11px] font-semibold text-[var(--color-accent)] tabular-nums shrink-0">
                            +{c.pts}
                          </span>
                        </label>
                      ))}
                    </div>
                    <div className="p-3.5 rounded-xl bg-[var(--color-accent-soft)] border border-[var(--border-dim)] flex items-center justify-between gap-3">
                      <div>
                        <span className="text-xs text-[var(--color-accent)] font-medium">Wells PE Score</span>
                        <div className="text-2xl font-bold tabular-nums">{wellsPeScore} pts</div>
                      </div>
                      <div className="text-right text-xs">
                        <div className="font-semibold text-[var(--text-primary)]">
                          {wellsPeScore > 6
                            ? "High Probability (> 6)"
                            : wellsPeScore >= 2
                            ? "Moderate Probability (2–6)"
                            : "Low Probability (< 2)"}
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)]">
                          {wellsPeScore > 4
                            ? "Two-tier: PE Likely · Order CTPA"
                            : "Two-tier: PE Unlikely · Order D-dimer / check PERC"}
                        </div>
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
                      {wellsDvtCriteria.map((c) => (
                        <label
                          key={c.id}
                          className="flex items-start justify-between gap-2 p-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-dim)] cursor-pointer"
                        >
                          <span className="flex items-start gap-2">
                            <input
                              type="checkbox"
                              checked={!!wellsDvtFlags[c.id]}
                              onChange={(e) =>
                                setWellsDvtFlags((prev) => ({ ...prev, [c.id]: e.target.checked }))
                              }
                              className="mt-0.5 accent-[var(--color-accent)]"
                            />
                            <span className="leading-snug">{c.label}</span>
                          </span>
                          <span className="font-mono text-[11px] font-semibold text-[var(--color-accent)] tabular-nums shrink-0">
                            {c.pts > 0 ? `+${c.pts}` : c.pts}
                          </span>
                        </label>
                      ))}
                    </div>
                    <div className="p-3.5 rounded-xl bg-[var(--color-accent-soft)] border border-[var(--border-dim)] flex items-center justify-between gap-3">
                      <div>
                        <span className="text-xs text-[var(--color-accent)] font-medium">Wells DVT Score</span>
                        <div className="text-2xl font-bold tabular-nums">{wellsDvtScore} pts</div>
                      </div>
                      <div className="text-right text-xs">
                        <div className="font-semibold text-[var(--text-primary)]">
                          {wellsDvtScore >= 3
                            ? "High Risk (≥ 3 · ~53%)"
                            : wellsDvtScore >= 1
                            ? "Moderate Risk (1–2 · ~17%)"
                            : "Low Risk (≤ 0 · ~5%)"}
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)]">
                          {wellsDvtScore >= 2
                            ? "Two-tier: DVT Likely · Compression Doppler US"
                            : "Two-tier: DVT Unlikely · Order D-dimer"}
                        </div>
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}

            {calcMode === "hemodynamics" && (
              <div className="p-4 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] space-y-3">
                <h3 className="font-semibold text-sm">MAP, Shock Index &amp; Resuscitation Fluids</h3>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs">
                  <div>
                    <label className="text-[var(--text-muted)] block mb-1">SBP (mmHg)</label>
                    <input type="number" value={sbp} onChange={(e) => setSbp(Number(e.target.value))} className={inputCls} />
                  </div>
                  <div>
                    <label className="text-[var(--text-muted)] block mb-1">DBP (mmHg)</label>
                    <input type="number" value={dbp} onChange={(e) => setDbp(Number(e.target.value))} className={inputCls} />
                  </div>
                  <div>
                    <label className="text-[var(--text-muted)] block mb-1">HR (bpm)</label>
                    <input type="number" value={hr} onChange={(e) => setHr(Number(e.target.value))} className={inputCls} />
                  </div>
                  <div>
                    <label className="text-[var(--text-muted)] block mb-1">Weight (kg)</label>
                    <input type="number" value={hemoWeight} onChange={(e) => setHemoWeight(Number(e.target.value))} className={inputCls} />
                  </div>
                  <div>
                    <label className="text-[var(--text-muted)] block mb-1">Burn %TBSA</label>
                    <input type="number" min={0} max={100} value={burnTbsa} onChange={(e) => setBurnTbsa(Number(e.target.value))} className={inputCls} />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                  <div className="p-3 rounded-xl bg-[var(--color-accent-soft)] border border-[var(--border-dim)]">
                    <span className="text-[var(--color-accent)] font-medium">Mean Arterial Pressure</span>
                    <div className="text-lg font-bold tabular-nums">{mapVal} mmHg</div>
                    <span className="text-[11px] text-[var(--text-muted)]">
                      PP {pulsePressure} mmHg · {mapVal < 65 ? "Below 65 target" : "Perfusion ≥ 65"}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-[var(--color-accent-soft)] border border-[var(--border-dim)]">
                    <span className="text-[var(--color-accent)] font-medium">Shock Index (HR/SBP)</span>
                    <div className="text-lg font-bold tabular-nums">{shockIndex}</div>
                    <span
                      className={`text-[11px] font-medium ${
                        shockIndex >= 1
                          ? "text-rose-600 dark:text-rose-400"
                          : shockIndex >= 0.8
                          ? "text-amber-600 dark:text-amber-400"
                          : "text-[var(--text-muted)]"
                      }`}
                    >
                      {shockIndex >= 1 ? "Unstable (≥ 1.0)" : shockIndex >= 0.8 ? "Borderline (0.8–0.99)" : "Normal (0.5–0.7)"}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-[var(--color-accent-soft)] border border-[var(--border-dim)]">
                    <span className="text-[var(--color-accent)] font-medium">Sepsis Bolus (30 mL/kg)</span>
                    <div className="text-lg font-bold tabular-nums">{sepsisBolusMl} mL</div>
                    <span className="text-[11px] text-[var(--text-muted)]">Isotonic crystalloid</span>
                  </div>
                </div>

                {burnTbsa > 0 && (
                  <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/40 text-xs flex items-center justify-between gap-2 flex-wrap">
                    <div>
                      <span className="font-semibold text-amber-800 dark:text-amber-200">
                        Parkland Burn Resuscitation (4 mL × {hemoWeight} kg × {burnTbsa}% TBSA)
                      </span>
                      <p className="text-[11px] text-amber-700 dark:text-amber-300">
                        Give half in first 8h from time of burn, remainder over next 16h. Titrate to urine output 0.5 mL/kg/hr.
                      </p>
                    </div>
                    <div className="text-right tabular-nums">
                      <div className="text-base font-bold text-amber-900 dark:text-amber-100">{parkland24h} mL / 24h</div>
                      <div className="text-[11px] text-amber-700 dark:text-amber-300">
                        First 8h rate: {parklandFirst8hRate} mL/hr
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {calcMode === "gcs_chads" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-4 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-semibold text-sm">Glasgow Coma Scale (GCS)</h3>
                    <span className="text-sm font-bold text-[var(--color-accent)] tabular-nums">
                      {gcsTotal} / 15 (E{gcsEye} V{gcsVerbal} M{gcsMotor})
                    </span>
                  </div>
                  <div className="space-y-2">
                    <div>
                      <label className="text-[var(--text-muted)] block mb-1">Eye Opening (E)</label>
                      <select
                        value={gcsEye}
                        onChange={(e) => setGcsEye(Number(e.target.value))}
                        className={inputCls}
                      >
                        <option value={4}>4 — Spontaneous</option>
                        <option value={3}>3 — To speech / sound</option>
                        <option value={2}>2 — To pressure / pain</option>
                        <option value={1}>1 — None</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-[var(--text-muted)] block mb-1">Verbal Response (V)</label>
                      <select
                        value={gcsVerbal}
                        onChange={(e) => setGcsVerbal(Number(e.target.value))}
                        className={inputCls}
                      >
                        <option value={5}>5 — Oriented</option>
                        <option value={4}>4 — Confused conversation</option>
                        <option value={3}>3 — Inappropriate words</option>
                        <option value={2}>2 — Incomprehensible sounds</option>
                        <option value={1}>1 — None</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-[var(--text-muted)] block mb-1">Motor Response (M)</label>
                      <select
                        value={gcsMotor}
                        onChange={(e) => setGcsMotor(Number(e.target.value))}
                        className={inputCls}
                      >
                        <option value={6}>6 — Obeys commands</option>
                        <option value={5}>5 — Localizes pain</option>
                        <option value={4}>4 — Normal flexion (withdrawal)</option>
                        <option value={3}>3 — Abnormal flexion (decorticate)</option>
                        <option value={2}>2 — Extension (decerebrate)</option>
                        <option value={1}>1 — None</option>
                      </select>
                    </div>
                  </div>
                  <div
                    className={`p-3 rounded-xl border ${
                      gcsTotal <= 8
                        ? "bg-rose-50 dark:bg-rose-950/35 border-rose-300 dark:border-rose-800/40 text-rose-800 dark:text-rose-200"
                        : "bg-[var(--color-accent-soft)] border-[var(--border-dim)] text-[var(--text-primary)]"
                    }`}
                  >
                    <div className="font-semibold">
                      {gcsTotal <= 8
                        ? "Severe (GCS ≤ 8): Intubate & protect airway"
                        : gcsTotal <= 12
                        ? "Moderate brain injury (GCS 9–12)"
                        : "Mild / Intact consciousness (GCS 13–15)"}
                    </div>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-semibold text-sm">CHA₂DS₂-VASc (AF Stroke Risk)</h3>
                    <span className="text-sm font-bold text-[var(--color-accent)] tabular-nums">
                      Score: {chadsScore} / 9
                    </span>
                  </div>
                  <div className="space-y-1">
                    {chadsCriteria.map((c) => {
                      const disabled = c.id === "age65" && Boolean(chadsFlags.age75);
                      return (
                        <label
                          key={c.id}
                          className={`flex items-center justify-between gap-2 px-2 py-1 rounded-lg hover:bg-[var(--bg-surface)] cursor-pointer ${
                            disabled ? "opacity-45 pointer-events-none" : ""
                          }`}
                        >
                          <span className="flex items-center gap-2 text-[var(--text-primary)]">
                            <input
                              type="checkbox"
                              checked={Boolean(chadsFlags[c.id]) && !disabled}
                              onChange={(e) =>
                                setChadsFlags((prev) => ({
                                  ...prev,
                                  [c.id]: e.target.checked,
                                }))
                              }
                            />
                            {c.label}
                          </span>
                          <span className="font-mono text-[11px] font-semibold text-[var(--color-accent)]">
                            +{c.pts}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                  <div className="p-3 rounded-xl bg-[var(--color-accent-soft)] border border-[var(--border-dim)]">
                    <div className="font-semibold text-[var(--color-accent)]">
                      {chadsScore >= 2
                        ? "Oral Anticoagulation Recommended (DOAC / Warfarin)"
                        : chadsScore === 1
                        ? "Consider Anticoagulation (evaluate bleeding risk & sex)"
                        : "Low Stroke Risk — Anticoagulation typically omitted"}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: VOICE OSCE (FULL CONVERSATION + TEXT FALLBACK + GRADER) */}
        {activeTab === "voice" && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-[var(--text-muted)]">
                Speak out loud or type—your AI patient responds with live examiner tips.
              </p>
              <div className="flex items-center gap-2">
                <button
                  onClick={() =>
                    void sendQuestionToAiPatient(
                      "I have finished my consultation. Please step out of character as the Groote Schuur OSCE Examiner and score my history-taking strengths, missed red flags, and grade out of 10."
                    )
                  }
                  disabled={aiLoading}
                  className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-emerald-100 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200 whitespace-nowrap"
                >
                  Grade Station
                </button>
                <button
                  onClick={resetOsceSimulation}
                  className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)] hover:text-[var(--color-accent)] whitespace-nowrap"
                >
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
              className="w-full text-xs py-2 px-3 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[var(--text-primary)]"
            >
              <option value="A 45-year-old presenting with acute pleuritic chest pain and mild dyspnea.">
                Adult Pleuritic Chest Pain (PE vs Pneumonia)
              </option>
              <option value="A 22-year-old with known asthma presenting with acute severe wheezing and tightness.">
                Acute Severe Asthma Exacerbation
              </option>
              <option value="A 28-year-old Type 1 Diabetic presenting with vomiting, deep breathing, and severe weakness.">
                Diabetic Ketoacidosis (DKA Presentation)
              </option>
              <option value="A 34-year-old presenting with high fever, severe headache, photophobia, and neck stiffness.">
                Acute Bacterial Meningitis (Adult)
              </option>
            </select>

            <div className="p-3.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] space-y-2.5 max-h-[260px] overflow-y-auto">
              {osceHistory.map((item, idx) => (
                <div key={idx} className={`space-y-1 ${item.role === "student" ? "pl-6 text-right" : "pr-4"}`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-semibold text-[var(--text-muted)] uppercase">
                      {item.role === "student" ? profile?.preferredName || "Doctor" : "Patient / Examiner"}
                    </span>
                    {item.role === "patient" && (
                      <button
                        onClick={() => speakText(item.text)}
                        className="inline-flex items-center gap-1 text-[10px] text-[var(--color-accent)] hover:underline"
                      >
                        <Volume2 className="w-3 h-3" /> Listen
                      </button>
                    )}
                  </div>
                  <p
                    className={`text-xs p-2.5 rounded-xl border inline-block text-left leading-relaxed ${
                      item.role === "student"
                        ? "bg-[var(--color-accent)] text-white border-[var(--color-accent)]"
                        : "bg-[var(--bg-surface)] border-[var(--border-dim)] text-[var(--text-primary)]"
                    }`}
                  >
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
                  isListening
                    ? "bg-red-500 text-white animate-pulse"
                    : "bg-[var(--color-accent)] text-white hover:opacity-90"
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
                  className="flex-1 px-3 py-2 text-xs rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[var(--text-primary)]"
                />
                <button
                  type="submit"
                  disabled={aiLoading || !typedQuestion.trim()}
                  className="px-3 py-2 rounded-xl bg-[var(--text-primary)] text-[var(--bg-surface)] disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
            </div>
          </div>
        )}

        {/* TAB 3: SA STG & CUSTOM MANUALS */}
        {activeTab === "stg" && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800/60 text-xs text-amber-900 dark:text-amber-200 space-y-1 flex-1">
                <div className="flex items-center gap-1.5 font-bold">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>SA STG / EML Reference &amp; Custom Pack Manuals</span>
                </div>
                <p>Search standard South African hospital guidelines or add your own departmental manual notes below.</p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddManual((v) => !v)}
                className="px-3 py-2 rounded-xl bg-[var(--color-accent)] hover:opacity-90 text-white text-xs font-semibold whitespace-nowrap self-stretch flex items-center justify-center shadow-xs shrink-0"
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
                  if (onSaveCustomGuidelines) {
                    onSaveCustomGuidelines(next);
                  } else {
                    setLocalCustomGuidelines(next);
                    try {
                      localStorage.setItem("meridian_custom_guidelines", JSON.stringify(next));
                    } catch {
                      // ignore storage quota errors
                    }
                  }
                  setManualTitle("");
                  setManualFirstLine("");
                  setShowAddManual(false);
                }}
                className="p-3 rounded-xl border border-[var(--border-dim)] bg-[var(--color-accent-soft)] space-y-2"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    required
                    value={manualTitle}
                    onChange={(e) => setManualTitle(e.target.value)}
                    placeholder="Guideline / Pack Title (e.g. Paeds EM)"
                    className={inputCls}
                  />
                  <input
                    type="text"
                    value={manualSetting}
                    onChange={(e) => setManualSetting(e.target.value)}
                    placeholder="Setting (e.g. Emergency Dept)"
                    className={inputCls}
                  />
                </div>
                <textarea
                  rows={2}
                  required
                  value={manualFirstLine}
                  onChange={(e) => setManualFirstLine(e.target.value)}
                  placeholder="1st Line Management & Dosing..."
                  className={inputCls}
                />
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={manualAlert}
                    onChange={(e) => setManualAlert(e.target.value)}
                    placeholder="Safety Pearls / Warnings"
                    className={`flex-1 ${inputCls}`}
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 rounded-lg bg-[var(--color-accent)] hover:opacity-90 text-white text-xs font-semibold whitespace-nowrap"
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
              className="w-full px-3.5 py-2 text-xs rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[var(--text-primary)] outline-none focus:border-[var(--color-accent)]"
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
                  <div
                    key={i}
                    className="p-3.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="font-bold text-xs text-[var(--color-accent)]">{item.title}</h4>
                      <span className="text-[10px] text-[var(--text-muted)] font-mono shrink-0">{item.setting}</span>
                    </div>
                    <p className="text-xs text-[var(--text-primary)]">
                      <strong>1st Line:</strong> {item.firstLine}
                    </p>
                    <p className="text-[11px] text-amber-600 dark:text-amber-400 font-medium">{item.alert}</p>
                  </div>
                ))}
            </div>
          </div>
        )}

        {/* TAB 4: DECK EXPORT */}
        {activeTab === "anki" && (
          <div className="space-y-3">
            <p className="text-xs text-[var(--text-muted)]">
              Export your Active Recall decks into tab-delimited flashcard <code>.txt</code> files.
            </p>
            <div className="space-y-2">
              {decks.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)] italic">No decks yet.</p>
              ) : (
                decks.map((deck) => (
                  <div
                    key={deck.id}
                    className="flex items-center justify-between gap-3 p-3 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)]"
                  >
                    <div className="min-w-0">
                      <h4 className="font-bold text-xs truncate">{deck.title}</h4>
                      <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
                        {deck.cards.length} cards · {deck.specialty}
                      </span>
                    </div>
                    <button
                      onClick={() => exportToAnki(deck)}
                      className="px-3 py-1.5 rounded-lg bg-[var(--color-accent)] hover:opacity-90 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
                    >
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

