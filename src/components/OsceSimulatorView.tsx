import React, { useEffect, useState } from "react";
import {
  Activity,
  Stethoscope,
  Send,
  CheckCircle2,
  AlertCircle,
  Award,
  Play,
  Pause,
  RotateCcw,
  Clock,
  History,
  Plus,
  Trash2,
  X,
  XCircle,
  Volume2,
  VolumeX,
  Mic,
  MicOff,
  Download,
  BookmarkPlus,
  Sparkles,
  Loader2,
} from "lucide-react";
import type { ClinicalCase, NotebookSource, UserProfile, OsceChecklistStation, WeakSpotTopic } from "../types";

export interface OsceAiEvaluation {
  overallScore: number;
  domainScores: {
    history: number;
    clinicalReasoning: number;
    redFlags: number;
    communicationSbar: number;
  };
  strengths: string[];
  missedItems: string[];
  coachingFeedback: string;
  sampleSbarUpgrade: string;
}

export interface OsceAttempt {
  id: string;
  stationId: string;
  stationTitle: string;
  completedAt: string;
  scorePct: number;
  completedSteps: number;
  totalSteps: number;
  missedSteps: string[];
  orderedLabs: string[];
  elapsedSeconds: number;
  aiEvaluation?: OsceAiEvaluation;
}

interface OsceSimulatorViewProps {
  profile: UserProfile;
  attempts?: OsceAttempt[];
  onSaveAttempts?: (next: OsceAttempt[]) => void;
  cases?: ClinicalCase[];
  sources?: NotebookSource[];
  onSaveCardsToRecall?: (
    deckTitle: string,
    specialty: string,
    cards: Array<{ front: string; back: string; clinicalPearl: string; highYieldTag: string }>
  ) => void;
  onLogWeakSpot?: (topic: string, source: WeakSpotTopic["source"], detail: string) => void;
}

interface CustomOsceEntry {
  station: OsceChecklistStation;
  openingLine: string;
  vitals: string;
  focusedExam: string;
  availableTests: string[];
  replyRules: Array<{ keywords: string[]; reply: string }>;
  fallbackReply: string;
}

const OSCE_ATTEMPTS_STORAGE_KEY = "meridian_osce_attempts_v1";
const CUSTOM_OSCE_STORAGE_KEY = "meridian_custom_osce_stations_v1";

const INITIAL_STATIONS: OsceChecklistStation[] = [
  {
    id: "osce-1",
    courseId: "badr_clinical",
    title: "Acute Chest Pain & Shortness of Breath",
    durationMinutes: 7,
    scenario:
      "A 58-year-old male presents to the emergency department with sudden-onset retrosternal chest tightness radiating to the left arm and diaphoresis.",
    steps: [
      "Introduced self, verified patient identity, and established rapport.",
      "Asked about onset, provocation, quality, radiation, severity, and time (OPQRST).",
      "Inquired about cardiac risk factors (HTN, DM, smoking, family history).",
      "Performed focused cardiovascular and respiratory examination.",
      "Ordered 12-lead ECG, troponin, and chest X-ray promptly.",
      "Explained differential diagnosis (ACS vs PE vs Aortic Dissection) clearly.",
    ],
    examinerPearls: [
      "Look for calm bedside manner and empathetic tone.",
      "Never miss ruling out life-threatening pulmonary embolism or acute coronary syndrome.",
    ],
  },
  {
    id: "osce-2",
    courseId: "badr_clinical",
    title: "Chronic Cough & Night Sweats in Primary Care",
    durationMinutes: 7,
    scenario:
      "A 34-year-old female presents with a 6-week productive cough, low-grade evening fevers, and unintentional 4kg weight loss.",
    steps: [
      "Took thorough history of presenting complaint and duration.",
      "Asked targeted TB screening questions (contact history, night sweats, weight loss).",
      "Recommended sputum AFB smear, GeneXpert MTB/RIF assay, and chest radiograph.",
      "Discussed infection control and isolation counseling.",
      "Offered HIV counseling and testing as per national guidelines.",
    ],
    examinerPearls: [
      "Emphasize occupational and TB contact history in high-burden settings.",
      "Demonstrate structured infection prevention protocols.",
    ],
  },
  {
    id: "osce-3",
    courseId: "badr_clinical",
    title: "Severe Pre-eclampsia at 34 Weeks Gestation",
    durationMinutes: 7,
    scenario:
      "A 26-year-old G1P0 at 34 weeks gestation presents to the MOU with severe frontal headache, blurred vision, and epigastric discomfort.",
    steps: [
      "Checked blood pressure urgently (≥ 160/110 mmHg) and dipstick proteinuria.",
      "Screened for severe features: visual disturbances, hyperreflexia/clonus, RUQ pain, pulmonary oedema.",
      "Initiated IV MgSO₄ loading dose (4g IV over 20 min) + Pritchard/maintenance regimen.",
      "Started rapid-acting antihypertensive (Oral Nifedipine 10mg or IV Labetalol) to target < 150/100.",
      "Ordered FBC (platelets), U&E (creatinine), LFTs (ALT/AST for HELLP), and fetal CTG.",
      "Counselling & urgent obstetric escalation for stabilization and delivery planning.",
    ],
    examinerPearls: [
      "Always ask about fetal movements and vaginal bleeding alongside severe features.",
      "Monitor patellar reflexes, respiratory rate (≥16/min), and urine output (≥30 mL/h) on MgSO₄.",
    ],
  },
  {
    id: "osce-4",
    courseId: "badr_family",
    title: "Paediatric Acute Gastroenteritis & Dehydration",
    durationMinutes: 7,
    scenario:
      "A mother brings her 18-month-old toddler (11 kg) with 2 days of watery non-bloody diarrhoea and 4 episodes of vomiting today.",
    steps: [
      "Assessed IMCI general danger signs (unable to drink, lethargic, convulsions, vomiting everything).",
      "Evaluated hydration status: sunken eyes, skin pinch > 2 sec, restlessness, capillary refill.",
      "Calculated & prescribed Plan B oral rehydration (ORS 75 mL/kg over 4 hours = ~825 mL).",
      "Prescribed Zinc 20 mg daily for 10 days and advised continuing breastfeeding / feeds.",
      "Counselled mother clearly on danger signs requiring immediate return to clinic.",
    ],
    examinerPearls: [
      "Check the Road to Health Booklet (RtHB) for weight centile, Rotavirus vaccine, and HIV exposure.",
      "Avoid antidiarrhoeals and unnecessary antibiotics in watery viral gastroenteritis.",
    ],
  },
  {
    id: "osce-5",
    courseId: "badr_clinical",
    title: "Diabetic Ketoacidosis (DKA) Acute Stabilisation",
    durationMinutes: 7,
    scenario:
      "A 21-year-old known T1DM patient arrives in Casualty drowsy with deep rapid breathing, abdominal pain, and fruity breath after missing insulin for 2 days.",
    steps: [
      "Performed ABCDE primary survey, fingerprick glucose (HI / 29 mmol/L), urine/blood ketones.",
      "Started 0.9% NaCl fluid resuscitation (1000 mL over 1st hour) before insulin.",
      "Checked serum/VBG Potassium BEFORE starting fixed-rate Actrapid insulin (0.1 U/kg/h).",
      "Identified precipitating trigger (missed insulin vs occult UTI/pneumonia sepsis screen).",
      "Set hourly glucose, VBG pH/HCO₃⁻, and strict fluid balance monitoring targets.",
    ],
    examinerPearls: [
      "Never start IV insulin if K⁺ < 3.5 mmol/L — replace potassium first to avoid fatal arrhythmias.",
      "Switch fluids to 5% or 10% Dextrose once glucose drops < 14 mmol/L while keeping insulin running until ketones clear.",
    ],
  },
];

const STATION_CLINICAL_DATA: Record<
  string,
  {
    openingLine: string;
    vitals: string;
    focusedExam: string;
    availableTests: string[];
    autoStepByLab?: Record<string, number>;
    fallbackReply: string;
    replyRules: Array<{ keywords: string[]; reply: string }>;
  }
> = {
  "osce-1": {
    openingLine:
      "Doctor... my chest feels really tight, like an elephant is sitting on it, and I can't catch my breath properly since about an hour ago.",
    vitals: "BP 104/68 mmHg · HR 106 bpm · RR 22/min · SpO₂ 93% RA · Temp 36.8°C",
    focusedExam:
      "Pale, diaphoretic, anxious. Dual heart sounds (S1, S2, faint S4), no murmurs. Bibasal fine crepitations; calves soft and non-tender.",
    availableTests: ["12-Lead ECG", "Cardiac Troponin T", "Chest X-Ray", "ABG", "Full Blood Count", "U&E"],
    autoStepByLab: { "12-Lead ECG": 4, "Cardiac Troponin T": 4 },
    fallbackReply:
      "I understand doctor. The tightness is still 7 out of 10 in the centre of my chest.",
    replyRules: [
      {
        keywords: ["pain", "hurt", "feel", "onset", "start", "radiat", "opqrst"],
        reply:
          "It started suddenly while I was walking up the stairs. It radiates into my left arm and jaw, and I feel quite nauseous.",
      },
      {
        keywords: ["smoke", "history", "hypertension", "pressure", "risk", "diabetes", "family"],
        reply:
          "I have high blood pressure and take amlodipine, though I missed a few tablets this week. I smoked a pack a day for 10 years until last year.",
      },
      {
        keywords: ["breath", "resp", "cough", "leg", "swelling"],
        reply:
          "My breathing feels shallow because of the chest pressure, no leg swelling or haemoptysis.",
      },
    ],
  },
  "osce-2": {
    openingLine:
      "Hello doctor, I've had this persistent cough for about six weeks now and I feel exhausted most evenings.",
    vitals: "BP 114/72 mmHg · HR 96 bpm · RR 20/min · SpO₂ 96% RA · Temp 37.9°C",
    focusedExam:
      "Thin appearance, mild pallor, palpable small cervical lymph nodes. Bronchial breath sounds and crackles over the right upper lung zone.",
    availableTests: ["Sputum GeneXpert", "Sputum AFB", "Chest X-Ray", "HIV Rapid Test", "Full Blood Count", "LFTs"],
    autoStepByLab: { "Chest X-Ray": 2, "Sputum GeneXpert": 2 },
    fallbackReply:
      "Yes doctor, it's mostly productive in the mornings and my clothes feel much looser lately.",
    replyRules: [
      {
        keywords: ["sweat", "fever", "weight", "appetite", "night"],
        reply:
          "I wake up drenched in sweat most nights and I've lost around 4 kilograms over the past month without trying.",
      },
      {
        keywords: ["contact", "home", "work", "tb", "family", "uncle"],
        reply:
          "My uncle who stays in the same house was diagnosed with TB three months ago, though he stopped taking his tablets early.",
      },
      {
        keywords: ["hiv", "test", "sputum", "mask", "isolat"],
        reply:
          "I haven't tested for HIV in over two years, doctor. I'm happy to wear a mask and do both the sputum and HIV test today.",
      },
    ],
  },
  "osce-3": {
    openingLine:
      "Doctor, my head is throbbing since this morning and I keep seeing little flashing lights in front of my eyes.",
    vitals: "BP 168/112 mmHg (repeat 166/110) · HR 92 bpm · RR 18/min · SpO₂ 98% · Urine 3+ Protein",
    focusedExam:
      "Alert but uncomfortable. Periorbital & pedal oedema. Brisk patellar reflexes (3+) with 2 beats of ankle clonus. Mild epigastric tenderness; symphysis-fundal height 33 cm, fetal heart 144 bpm.",
    availableTests: ["Urine Dipstick (Protein)", "FBC (Platelets)", "U&E (Creatinine)", "LFTs (HELLP)", "LDH & Uric Acid", "Fetal CTG"],
    autoStepByLab: { "Urine Dipstick (Protein)": 0, "FBC (Platelets)": 4 },
    fallbackReply:
      "The headache is right across my forehead and my upper stomach feels sore too. The baby has been kicking today.",
    replyRules: [
      {
        keywords: ["vision", "blur", "flash", "headache", "epigastric", "stomach", "pain"],
        reply:
          "Yes, the headache started at 6 am, paracetamol didn't help, and I have a dull pain right under my ribs on the right.",
      },
      {
        keywords: ["baby", "movement", "kick", "bleed", "fluid", "water", "contract"],
        reply:
          "I felt the baby move an hour ago. No vaginal bleeding, no fluid leaking, and no labour pains.",
      },
      {
        keywords: ["magnesium", "mgso4", "drip", "tablet", "deliver", "admit"],
        reply:
          "Thank you for explaining why I need the magnesium drip and blood pressure tablets urgently to keep me and my baby safe.",
      },
    ],
  },
  "osce-4": {
    openingLine:
      "Hello doctor, my 18-month-old has had watery runny tummy since two days ago and threw up four times today. I'm worried because he's very irritable.",
    vitals: "Weight 11 kg · HR 138 bpm · RR 34/min · Temp 37.6°C · Cap refill 2 sec",
    focusedExam:
      "Restless & irritable, drinks ORS eagerly when offered. Slightly sunken eyes, dry oral mucosa, abdominal skin pinch goes back slowly (~2 seconds). Abdomen soft, hyperactive bowel sounds.",
    availableTests: ["Fingerprick Glucose", "U&E (Na/K/Cr)", "Stool MCS (if bloody)", "RtHB Weight Check", "Urine Dipstick"],
    autoStepByLab: { "RtHB Weight Check": 1 },
    fallbackReply:
      "He hasn't had any blood in his stool, doctor. His last wet nappy was about 6 hours ago.",
    replyRules: [
      {
        keywords: ["drink", "feed", "breast", "vomit", "stool", "blood", "nappy", "wet", "urine"],
        reply:
          "He still drinks eagerly when I give small sips, no blood in the stool, and his nappy has been much drier since this morning.",
      },
      {
        keywords: ["ors", "rehydrat", "zinc", "plan b", "home", "danger", "return"],
        reply:
          "Okay, small frequent sips of ORS over 4 hours and the zinc tablets for 10 days. What signs mean I must bring him straight back?",
      },
      {
        keywords: ["card", "booklet", "rthb", "vaccine", "rotavirus", "hiv"],
        reply:
          "Here is his Road to Health Booklet—all his 14-week and 9-month vaccines are up to date and his weight was tracking on the 0 Z-score line.",
      },
    ],
  },
  "osce-5": {
    openingLine:
      "Doctor... I feel really dizzy, my tummy hurts, and I can't stop breathing fast... I ran out of my insulin pens two days ago.",
    vitals: "BP 94/58 mmHg · HR 122 bpm · RR 28/min (Kussmaul) · SpO₂ 98% RA · Temp 37.3°C · HGT: HI (>28 mmol/L)",
    focusedExam:
      "Drowsy (GCS 14/15), dry mucous membranes, ketotic breath, generalized mild abdominal tenderness without guarding. Poor skin turgor.",
    availableTests: ["VBG (pH, HCO3, K+)", "Urine Ketones", "U&E + Creatinine", "Serum Glucose", "Blood Cultures & FBC", "12-Lead ECG"],
    autoStepByLab: { "VBG (pH, HCO3, K+)": 2, "Urine Ketones": 0 },
    fallbackReply:
      "I skipped my Novorapid and Actraphane since Tuesday because the clinic ran out and I was nauseous.",
    replyRules: [
      {
        keywords: ["insulin", "miss", "skip", "trigger", "infect", "urine", "cough", "fever"],
        reply:
          "I couldn't get to the clinic for refills on Tuesday, and I started vomiting yesterday evening. No burning urine or cough.",
      },
      {
        keywords: ["potassium", "fluid", "saline", "drip", "k+", "blood"],
        reply:
          "My mouth feels so dry, please put up the drip. Are you waiting for my potassium result before the insulin drip?",
      },
      {
        keywords: ["pain", "breath", "vomit", "nausea"],
        reply:
          "The tummy pain started along with the vomiting last night; it feels crampy all over.",
      },
    ],
  },
};

function formatCountdown(totalSec: number): string {
  const safe = Math.max(0, totalSec);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export const OsceSimulatorView: React.FC<OsceSimulatorViewProps> = ({
  profile,
  attempts: syncedAttempts,
  onSaveAttempts,
  cases = [],
  sources = [],
  onSaveCardsToRecall,
  onLogWeakSpot,
}) => {
  const [debriefSavedMsg, setDebriefSavedMsg] = useState<string | null>(null);
  const [customStations, setCustomStations] = useState<CustomOsceEntry[]>(() => {
    try {
      const raw = localStorage.getItem(CUSTOM_OSCE_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [showBuilder, setShowBuilder] = useState(false);
  const [customTitle, setCustomTitle] = useState("");
  const [customDuration, setCustomDuration] = useState(7);
  const [customScenario, setCustomScenario] = useState("");
  const [customVitals, setCustomVitals] = useState(
    "BP 118/74 mmHg · HR 92 bpm · RR 18/min · SpO₂ 97% RA · Temp 37.1°C"
  );
  const [customTestsText, setCustomTestsText] = useState(
    "FBC, U&E, CRP, Blood Glucose, Targeted Imaging"
  );
  const [customStepsText, setCustomStepsText] = useState(
    "Introduce self, confirm identity & obtain verbal consent\nTake focused history (onset, duration, red flags)\nPerform targeted systemic examination\nOrder and interpret first-line investigations\nDiscuss differential diagnosis & STG management plan clearly"
  );

  const stations = React.useMemo(
    () => [...customStations.map((c) => c.station), ...INITIAL_STATIONS],
    [customStations]
  );

  const getStationClinicalMeta = (stId: string) => {
    const custom = customStations.find((c) => c.station.id === stId);
    if (custom) return custom;
    return STATION_CLINICAL_DATA[stId] || STATION_CLINICAL_DATA["osce-1"];
  };

  const [activeStation, setActiveStation] = useState<OsceChecklistStation>(INITIAL_STATIONS[0]);
  const [messages, setMessages] = useState<Array<{ role: "patient" | "doctor"; text: string }>>([
    {
      role: "patient",
      text: "Doctor... my chest feels really tight, like an elephant is sitting on it, and I can't catch my breath properly since about an hour ago.",
    },
  ]);
  const [inputMessage, setInputMessage] = useState("");
  const [orderedLabs, setOrderedLabs] = useState<string[]>([]);
  const [completedSteps, setCompletedSteps] = useState<number[]>([]);
  const [evalSubmitted, setEvalSubmitted] = useState(false);
  const [showVitalsExam, setShowVitalsExam] = useState(false);
  const [aiGrading, setAiGrading] = useState(false);
  const [aiEvalError, setAiEvalError] = useState<string | null>(null);
  const [aiEvaluation, setAiEvaluation] = useState<OsceAiEvaluation | null>(null);
  const [liveAiPatient, setLiveAiPatient] = useState(true);
  const [patientTyping, setPatientTyping] = useState(false);
  const [autoSpeakPatient, setAutoSpeakPatient] = useState(false);
  const [isListeningMic, setIsListeningMic] = useState(false);
  const speechRecRef = React.useRef<any>(null);
  const chatEndRef = React.useRef<HTMLDivElement>(null);
  const speechRecognitionSupported =
    typeof window !== "undefined" &&
    Boolean((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);

  // Station 7-minute countdown timer
  const [secondsLeft, setSecondsLeft] = useState<number>(INITIAL_STATIONS[0].durationMinutes * 60);
  const [timerRunning, setTimerRunning] = useState<boolean>(false);

  // Persistent attempt history
  const [localAttempts, setLocalAttempts] = useState<OsceAttempt[]>(() => {
    try {
      const raw = localStorage.getItem(OSCE_ATTEMPTS_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const attempts = syncedAttempts ?? localAttempts;
  const [showHistory, setShowHistory] = useState(false);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, patientTyping]);

  useEffect(() => {
    return () => {
      try {
        speechRecRef.current?.stop?.();
      } catch {
        // ignore
      }
      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  useEffect(() => {
    if (!timerRunning || evalSubmitted) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning, evalSubmitted]);

  const startStationSession = (st: OsceChecklistStation) => {
    const meta = getStationClinicalMeta(st.id);
    setActiveStation(st);
    setMessages([
      {
        role: "patient",
        text: meta.openingLine,
      },
    ]);
    setOrderedLabs([]);
    setCompletedSteps([]);
    setEvalSubmitted(false);
    setShowVitalsExam(false);
    setAiEvaluation(null);
    setAiEvalError(null);
    setSecondsLeft(st.durationMinutes * 60);
    setTimerRunning(false);
    setShowHistory(false);
  };

  const persistCustomStations = (next: CustomOsceEntry[]) => {
    setCustomStations(next);
    try {
      localStorage.setItem(CUSTOM_OSCE_STORAGE_KEY, JSON.stringify(next));
    } catch {
      /* ignore storage errors */
    }
  };

  const handlePrefillFromCase = (caseId: string) => {
    const c = cases.find((item) => item.id === caseId);
    if (!c) return;
    setCustomTitle(c.title);
    setCustomScenario(c.patientVignette);
    const derivedSteps = [
      "Introduce self, confirm patient identity & ask open-ended opening question",
      ...c.learningObjectives.slice(0, 5).map((o) => o.text),
      "Summarise assessment & communicate next diagnostic / SA STG management steps",
    ];
    setCustomStepsText(derivedSteps.join("\n"));
  };

  const handlePrefillFromSource = (sourceId: string) => {
    const src = sources.find((s) => s.id === sourceId);
    if (!src) return;
    setCustomTitle(`${src.title.slice(0, 48)} Station`);
    const lines = src.content
      .split(/\n+/)
      .map((l) => l.replace(/^[-*•\d.]+\s*/, "").trim())
      .filter((l) => l.length > 20);
    setCustomScenario(
      `Focused clinical encounter based on "${src.title}": ${lines[0] || src.content.slice(0, 220)}`
    );
    const steps =
      lines.slice(0, 4).length > 0
        ? [
            "Introduce self, obtain consent & explore presenting complaint",
            ...lines.slice(0, 4).map((l) => `Check / explain: ${l.slice(0, 120)}`),
            "Safety-netting & clear patient counselling",
          ]
        : customStepsText.split("\n");
    setCustomStepsText(steps.join("\n"));
  };

  const handleCreateCustomStation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customTitle.trim() || !customScenario.trim()) return;
    const id = `osce-custom-${Date.now()}`;
    const steps = customStepsText
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);
    const tests = customTestsText
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
    const scenarioClean = customScenario.trim();
    const newEntry: CustomOsceEntry = {
      station: {
        id,
        courseId: "badr_clinical",
        title: customTitle.trim(),
        durationMinutes: customDuration,
        scenario: scenarioClean,
        steps:
          steps.length > 0
            ? steps
            : ["Focused history", "Targeted physical exam", "Investigations & management"],
        examinerPearls: [
          "Structured history + clear explanation in plain language.",
          "Tie physical exam and investigations back to the differential diagnosis.",
        ],
      },
      openingLine: `Doctor, thank you for seeing me. ${scenarioClean.slice(0, 180)}`,
      vitals: customVitals.trim() || "BP 120/76 mmHg · HR 86 bpm · RR 16/min · SpO₂ 98% RA",
      focusedExam: `Focused exam relevant to ${customTitle.trim()}. Compare against normal findings and correlate with history.`,
      availableTests:
        tests.length > 0 ? tests : ["FBC", "U&E", "CRP", "ECG", "Targeted Imaging"],
      fallbackReply:
        "I appreciate you asking carefully, doctor—please check my vitals or order investigations if needed, and talk me through what you think is going on.",
      replyRules: [
        {
          keywords: ["pain", "symptom", "start", "when", "feel", "how long"],
          reply: `Regarding my symptoms: ${scenarioClean}`,
        },
        {
          keywords: ["history", "medication", "allergy", "past", "medical"],
          reply:
            "I don't have known drug allergies, and I brought my clinic card so we can check my chronic meds together.",
        },
        {
          keywords: ["plan", "test", "diagnosis", "mean", "treat", "next"],
          reply: "Thank you for explaining that clearly, doctor. What is the immediate next step for me?",
        },
      ],
    };

    const next = [newEntry, ...customStations];
    persistCustomStations(next);
    setShowBuilder(false);
    setCustomTitle("");
    setCustomScenario("");
    startStationSession(newEntry.station);
  };

  const resetCurrentTimer = () => {
    setTimerRunning(false);
    setSecondsLeft(activeStation.durationMinutes * 60);
  };

  const handleSpeakPatient = (text: string) => {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.rate = 0.94;
    window.speechSynthesis.speak(utter);
  };

  const handleToggleMicDictation = () => {
    if (!speechRecognitionSupported) return;
    if (isListeningMic) {
      try {
        speechRecRef.current?.stop?.();
      } catch {
        // ignore
      }
      setIsListeningMic(false);
      return;
    }
    const SpeechRec =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) return;
    const rec = new SpeechRec();
    rec.lang = "en-ZA";
    rec.interimResults = true;
    rec.continuous = false;
    const startingText = inputMessage.trim();
    rec.onresult = (event: any) => {
      let transcript = "";
      for (let i = 0; i < event.results.length; i++) {
        transcript += event.results[i][0]?.transcript || "";
      }
      setInputMessage(
        startingText ? `${startingText} ${transcript.trim()}` : transcript.trim()
      );
    };
    rec.onerror = () => setIsListeningMic(false);
    rec.onend = () => setIsListeningMic(false);
    speechRecRef.current = rec;
    setIsListeningMic(true);
    rec.start();
  };

  const getKeywordFallbackReply = (userText: string) => {
    const lower = userText.toLowerCase();
    const meta = getStationClinicalMeta(activeStation.id);
    const matched = meta.replyRules.find((r) =>
      r.keywords.some((kw) => lower.includes(kw))
    );
    return matched ? matched.reply : meta.fallbackReply;
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputMessage.trim() || patientTyping) return;

    if (!timerRunning && !evalSubmitted && secondsLeft > 0) {
      setTimerRunning(true);
    }

    if (isListeningMic) {
      try {
        speechRecRef.current?.stop?.();
      } catch {
        // ignore
      }
      setIsListeningMic(false);
    }

    const userText = inputMessage.trim();
    const priorHistory = messages;
    setMessages((prev) => [...prev, { role: "doctor", text: userText }]);
    setInputMessage("");

    const pushPatientReply = (reply: string) => {
      setMessages((prev) => [...prev, { role: "patient", text: reply }]);
      if (autoSpeakPatient) {
        handleSpeakPatient(reply);
      }
    };

    if (liveAiPatient && navigator.onLine) {
      setPatientTyping(true);
      try {
        const meta = getStationClinicalMeta(activeStation.id);
        const resp = await fetch("/api/ai/osce-patient-turn", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            stationTitle: activeStation.title,
            scenario: activeStation.scenario,
            vitals: meta.vitals,
            focusedExam: meta.focusedExam,
            orderedLabs,
            history: priorHistory,
            doctorMessage: userText,
            track: profile?.yearLabel || "uct_clinical",
          }),
        });
        const data = await resp.json();
        if (resp.ok && data?.patientReply) {
          pushPatientReply(String(data.patientReply));
          setPatientTyping(false);
          return;
        }
      } catch {
        // fall back cleanly to deterministic station rules
      }
      setPatientTyping(false);
    }

    window.setTimeout(() => {
      pushPatientReply(getKeywordFallbackReply(userText));
    }, 380);
  };

  const handleOrderTest = (testName: string) => {
    if (orderedLabs.includes(testName)) return;
    if (!timerRunning && !evalSubmitted && secondsLeft > 0) {
      setTimerRunning(true);
    }
    setOrderedLabs((prev) => [...prev, testName]);

    const meta = STATION_CLINICAL_DATA[activeStation.id];
    const stepIdx = meta?.autoStepByLab?.[testName];
    if (typeof stepIdx === "number" && !completedSteps.includes(stepIdx)) {
      setCompletedSteps((prev) => [...prev, stepIdx]);
    }
  };

  const handleToggleStep = (index: number) => {
    setCompletedSteps((prev) =>
      prev.includes(index) ? prev.filter((i) => i !== index) : [...prev, index]
    );
  };

  const persistAttemptList = (updated: OsceAttempt[]) => {
    if (onSaveAttempts) {
      onSaveAttempts(updated);
    } else {
      setLocalAttempts(updated);
      try {
        localStorage.setItem(OSCE_ATTEMPTS_STORAGE_KEY, JSON.stringify(updated));
      } catch {
        // ignore storage quota errors
      }
    }
  };

  const handleScoreAndSaveStation = () => {
    setTimerRunning(false);
    setEvalSubmitted(true);

    const total = activeStation.steps.length;
    const completed = completedSteps.length;
    const scorePct = total > 0 ? Math.round((completed / total) * 100) : 0;
    const missedSteps = activeStation.steps.filter((_, idx) => !completedSteps.includes(idx));
    const totalSec = activeStation.durationMinutes * 60;
    const elapsedSeconds = Math.max(0, totalSec - secondsLeft);

    const newAttempt: OsceAttempt = {
      id: `osce_${Date.now()}`,
      stationId: activeStation.id,
      stationTitle: activeStation.title,
      completedAt: new Date().toISOString(),
      scorePct,
      completedSteps: completed,
      totalSteps: total,
      missedSteps,
      orderedLabs: [...orderedLabs],
      elapsedSeconds,
      ...(aiEvaluation ? { aiEvaluation } : {}),
    };

    persistAttemptList([newAttempt, ...attempts].slice(0, 25));

    if (onLogWeakSpot && missedSteps.length > 0) {
      onLogWeakSpot(
        `OSCE: ${activeStation.title}`,
        "quiz",
        `Missed OSCE steps: ${missedSteps.slice(0, 2).join(" | ")}`
      );
    }
  };

  const handleAiExaminerGrade = async () => {
    if (aiGrading) return;
    setAiGrading(true);
    setAiEvalError(null);
    setTimerRunning(false);
    try {
      const resp = await fetch("/api/ai/osce-grade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          stationTitle: activeStation.title,
          scenario: activeStation.scenario,
          steps: activeStation.steps,
          completedSteps,
          orderedLabs,
          transcript: messages,
          track: profile?.yearLabel || "clinical",
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || "Unable to grade OSCE consultation.");
      }

      const evaluation: OsceAiEvaluation = {
        overallScore: Number(data.overallScore) || 0,
        domainScores: {
          history: Number(data.domainScores?.history) || 0,
          clinicalReasoning: Number(data.domainScores?.clinicalReasoning) || 0,
          redFlags: Number(data.domainScores?.redFlags) || 0,
          communicationSbar: Number(data.domainScores?.communicationSbar) || 0,
        },
        strengths: Array.isArray(data.strengths) ? data.strengths : [],
        missedItems: Array.isArray(data.missedItems) ? data.missedItems : [],
        coachingFeedback: String(data.coachingFeedback || ""),
        sampleSbarUpgrade: String(data.sampleSbarUpgrade || ""),
      };

      setAiEvaluation(evaluation);
      setEvalSubmitted(true);

      const total = activeStation.steps.length;
      const completed = completedSteps.length;
      const checklistPct = total > 0 ? Math.round((completed / total) * 100) : 0;
      const missedSteps = activeStation.steps.filter((_, idx) => !completedSteps.includes(idx));
      const totalSec = activeStation.durationMinutes * 60;
      const elapsedSeconds = Math.max(0, totalSec - secondsLeft);

      const existingIdx = attempts.findIndex(
        (a) => a.stationId === activeStation.id && Date.now() - new Date(a.completedAt).getTime() < 5 * 60 * 1000
      );

      if (existingIdx >= 0) {
        const updated = attempts.map((a, idx) =>
          idx === existingIdx ? { ...a, aiEvaluation: evaluation } : a
        );
        persistAttemptList(updated);
      } else {
        const newAttempt: OsceAttempt = {
          id: `osce_${Date.now()}`,
          stationId: activeStation.id,
          stationTitle: activeStation.title,
          completedAt: new Date().toISOString(),
          scorePct: checklistPct,
          completedSteps: completed,
          totalSteps: total,
          missedSteps,
          orderedLabs: [...orderedLabs],
          elapsedSeconds,
          aiEvaluation: evaluation,
        };
        persistAttemptList([newAttempt, ...attempts].slice(0, 25));
      }

      if (onLogWeakSpot && evaluation.missedItems.length > 0) {
        onLogWeakSpot(
          `OSCE Coach: ${activeStation.title}`,
          "quiz",
          evaluation.missedItems.slice(0, 2).join(" | ")
        );
      }
    } catch (err) {
      setAiEvalError(err instanceof Error ? err.message : "Failed to run AI OSCE examiner.");
    } finally {
      setAiGrading(false);
    }
  };

  const handleDownloadDebriefMarkdown = () => {
    const meta = getStationClinicalMeta(activeStation.id);
    const totalSec = activeStation.durationMinutes * 60;
    const elapsed = Math.max(0, totalSec - secondsLeft);
    const lines: string[] = [
      `# OSCE Debrief: ${activeStation.title}`,
      `Score: ${currentScorePct}% (${completedSteps.length}/${activeStation.steps.length}) | Elapsed: ${formatCountdown(elapsed)}`,
      ...(aiEvaluation ? [`AI Examiner Overall Score: ${aiEvaluation.overallScore}%`] : []),
      "",
      "## Case Scenario",
      activeStation.scenario,
      "",
      "## Bedside Vitals & Focused Exam",
      `- **Vitals:** ${meta.vitals}`,
      `- **Focused Exam:** ${meta.focusedExam}`,
      orderedLabs.length > 0 ? `- **Ordered Labs:** ${orderedLabs.join(", ")}` : "- **Ordered Labs:** None",
      "",
      "## Examiner Checklist",
      ...activeStation.steps.map(
        (step, idx) => `- [${completedSteps.includes(idx) ? "x" : " "}] ${step}`
      ),
      "",
      ...(aiEvaluation
        ? [
            "## AI Examiner Rubric Evaluation",
            `- History: ${aiEvaluation.domainScores.history}%`,
            `- Clinical Reasoning: ${aiEvaluation.domainScores.clinicalReasoning}%`,
            `- Red Flags & Safety: ${aiEvaluation.domainScores.redFlags}%`,
            `- Communication & SBAR: ${aiEvaluation.domainScores.communicationSbar}%`,
            "",
            `**Coaching Feedback:** ${aiEvaluation.coachingFeedback}`,
            "",
            "**Strengths:**",
            ...aiEvaluation.strengths.map((s) => `- ${s}`),
            "",
            "**Missed Items:**",
            ...aiEvaluation.missedItems.map((m) => `- ${m}`),
            "",
            `**Model SBAR Upgrade:** ${aiEvaluation.sampleSbarUpgrade}`,
            "",
          ]
        : []),
      "## Examiner Pearls",
      ...activeStation.examinerPearls.map((p) => `- ${p}`),
      "",
      "## Consultation Transcript",
      ...messages.map((m) => `**${m.role === "doctor" ? "Doctor" : "Patient"}:** ${m.text}`),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `osce-debrief-${activeStation.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 36)}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSaveDebriefToRecall = () => {
    if (!onSaveCardsToRecall) return;
    const missedSteps = activeStation.steps.filter((_, idx) => !completedSteps.includes(idx));
    const cards =
      missedSteps.length > 0
        ? missedSteps.map((step) => ({
            front: `OSCE Station (${activeStation.title}): Essential missed rubric step?`,
            back: `${step}\n\nCase Context: ${activeStation.scenario}`,
            clinicalPearl: activeStation.examinerPearls.join(" · "),
            highYieldTag: "OSCE Missed Step",
          }))
        : [
            {
              front: `OSCE Station (${activeStation.title}): Core examiner pearls & key management priorities?`,
              back: activeStation.examinerPearls.join("\n"),
              clinicalPearl: activeStation.steps.slice(0, 3).join(" · "),
              highYieldTag: "OSCE Pearl",
            },
          ];
    onSaveCardsToRecall("OSCE Examiner Debriefs", "Clinical OSCE Prep", cards);
    setDebriefSavedMsg(
      `Saved ${cards.length} card${cards.length === 1 ? "" : "s"} to Active Recall!`
    );
    window.setTimeout(() => setDebriefSavedMsg(null), 2600);
  };

  const totalDurationSec = activeStation.durationMinutes * 60;
  const currentScorePct =
    activeStation.steps.length > 0
      ? Math.round((completedSteps.length / activeStation.steps.length) * 100)
      : 0;
  const averageScore =
    attempts.length > 0
      ? Math.round(attempts.reduce((sum, a) => sum + a.scorePct, 0) / attempts.length)
      : null;

  const activeStationClinical = getStationClinicalMeta(activeStation.id);
  const availableTests = activeStationClinical.availableTests;

  return (
    <div className="flex-1 flex flex-col lg:flex-row h-full bg-[var(--bg-canvas)] text-[var(--text-primary)] overflow-y-auto lg:overflow-hidden">
      {/* Left: Station List, History & Rubric */}
      <div className="w-full lg:w-96 shrink-0 border-b lg:border-b-0 lg:border-r border-[var(--border-dim)] flex flex-col bg-[var(--bg-surface)] lg:overflow-y-auto">
        <div className="p-4 border-b border-[var(--border-dim)] space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--color-accent)]">
              <Stethoscope className="w-3.5 h-3.5" />
              OSCE Simulator
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setShowBuilder((v) => !v);
                  setShowHistory(false);
                }}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold border whitespace-nowrap transition-colors cursor-pointer ${
                  showBuilder
                    ? "bg-[var(--color-accent)] text-white border-[var(--color-accent)]"
                    : "bg-[var(--color-accent-soft)] border-[var(--color-accent)]/30 text-[var(--color-accent)] hover:brightness-95"
                }`}
              >
                <Plus className="w-3.5 h-3.5" />
                Build
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowHistory((v) => !v);
                  setShowBuilder(false);
                }}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border whitespace-nowrap transition-colors cursor-pointer ${
                  showHistory
                    ? "bg-[var(--color-accent)] text-white border-[var(--color-accent)]"
                    : "bg-[var(--bg-elevated)] border-[var(--border-dim)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                }`}
              >
                <History className="w-3.5 h-3.5" />
                History · <span className="tabular-nums">{attempts.length}</span>
              </button>
            </div>
          </div>
          <h1 className="text-xl font-bold tracking-tight">Clinical Encounter Stations</h1>
          <p className="text-xs text-[var(--text-muted)]">
            {profile?.preferredName ? `${profile.preferredName}'s timed` : "Timed"} standardized patient stations &amp; examiner rubrics.
          </p>
        </div>

        {showHistory ? (
          <div className="p-4 space-y-3 flex-1 overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold text-[var(--text-muted)]">
                Past Station Attempts
              </h2>
              {averageScore !== null && (
                <span className="text-xs font-semibold tabular-nums text-[var(--color-accent)]">
                  Avg {averageScore}%
                </span>
              )}
            </div>

            {attempts.length === 0 ? (
              <div className="p-4 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] text-xs text-[var(--text-muted)]">
                No scored OSCE stations yet. Complete a checklist and click Score &amp; Save Station to record your trend.
              </div>
            ) : (
              <div className="space-y-2.5">
                {attempts.map((att) => {
                  const targetStation = stations.find((s) => s.id === att.stationId) || stations[0];
                  return (
                    <div
                      key={att.id}
                      className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="font-semibold text-xs truncate">{att.stationTitle}</h3>
                          <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                            {new Date(att.completedAt).toLocaleDateString()} · {formatCountdown(att.elapsedSeconds)} elapsed
                          </p>
                        </div>
                        <span
                          className={`text-sm font-bold tabular-nums shrink-0 ${
                            att.scorePct >= 80
                              ? "text-emerald-600 dark:text-emerald-400"
                              : att.scorePct >= 60
                              ? "text-amber-600 dark:text-amber-400"
                              : "text-rose-600 dark:text-rose-400"
                          }`}
                        >
                          {att.scorePct}%
                        </span>
                      </div>
                      <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                        Rubric: {att.completedSteps}/{att.totalSteps} · Labs ordered: {att.orderedLabs.length}
                        {att.aiEvaluation ? ` · AI Examiner: ${att.aiEvaluation.overallScore}%` : ""}
                      </p>
                      {att.missedSteps.length > 0 && (
                        <p className="text-[11px] text-rose-600 dark:text-rose-400 line-clamp-2">
                          Missed: {att.missedSteps[0]}
                        </p>
                      )}
                      {att.aiEvaluation?.coachingFeedback && (
                        <p className="text-[11px] text-[var(--text-muted)] line-clamp-2">
                          Coach: {att.aiEvaluation.coachingFeedback}
                        </p>
                      )}
                      <button
                        type="button"
                        onClick={() => startStationSession(targetStation)}
                        className="text-[11px] font-semibold text-[var(--color-accent)] hover:underline"
                      >
                        Re-run this station →
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : showBuilder ? (
          <form
            onSubmit={handleCreateCustomStation}
            className="p-4 space-y-3 flex-1 overflow-y-auto text-xs"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-sm">Build Custom OSCE Station</h2>
              <button
                type="button"
                onClick={() => setShowBuilder(false)}
                className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {(cases.length > 0 || sources.length > 0) && (
              <div className="p-2.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] space-y-2">
                <span className="block text-[11px] font-semibold text-[var(--color-accent)]">
                  Auto-fill from your Case or Lecture Note
                </span>
                {cases.length > 0 && (
                  <select
                    defaultValue=""
                    onChange={(e) => {
                      if (e.target.value) handlePrefillFromCase(e.target.value);
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-[11px]"
                  >
                    <option value="">Load from Clinical Case...</option>
                    {cases.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                )}
                {sources.length > 0 && (
                  <select
                    defaultValue=""
                    onChange={(e) => {
                      if (e.target.value) handlePrefillFromSource(e.target.value);
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-[11px]"
                  >
                    <option value="">Load from Notebook Source...</option>
                    {sources.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.title}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            )}

            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-2">
                <label className="block text-[11px] font-medium text-[var(--text-muted)] mb-1">
                  Station Title
                </label>
                <input
                  type="text"
                  required
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  placeholder="e.g., Acute Anaemia Counselling"
                  className="w-full px-2.5 py-1.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[var(--text-muted)] mb-1">
                  Minutes
                </label>
                <select
                  value={customDuration}
                  onChange={(e) => setCustomDuration(Number(e.target.value))}
                  className="w-full px-2 py-1.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)]"
                >
                  <option value={5}>5 min</option>
                  <option value={7}>7 min</option>
                  <option value={10}>10 min</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-[var(--text-muted)] mb-1">
                Patient Scenario / Prompt
              </label>
              <textarea
                rows={3}
                required
                value={customScenario}
                onChange={(e) => setCustomScenario(e.target.value)}
                placeholder="Patient age, presentation, and setting..."
                className="w-full p-2.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-[var(--text-muted)] mb-1">
                Vitals Strip
              </label>
              <input
                type="text"
                value={customVitals}
                onChange={(e) => setCustomVitals(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-[var(--text-muted)] mb-1">
                Orderable Labs / Tests (comma-separated)
              </label>
              <input
                type="text"
                value={customTestsText}
                onChange={(e) => setCustomTestsText(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-[var(--text-muted)] mb-1">
                Examiner Checklist Steps (1 per line)
              </label>
              <textarea
                rows={4}
                value={customStepsText}
                onChange={(e) => setCustomStepsText(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)]"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2 rounded-xl bg-[var(--color-accent)] text-white font-semibold hover:brightness-110 cursor-pointer"
            >
              Launch Custom OSCE Station
            </button>
          </form>
        ) : (
          <>
            <div className="p-4 space-y-2.5">
              <h2 className="text-xs font-semibold text-[var(--text-muted)]">
                Select Station ({stations.length})
              </h2>
              {stations.map((st) => {
                const selected = activeStation.id === st.id;
                const isCustom = st.id.startsWith("osce-custom-");
                return (
                  <div
                    key={st.id}
                    onClick={() => startStationSession(st)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        startStationSession(st);
                      }
                    }}
                    className={`w-full text-left p-3.5 rounded-xl border transition-colors cursor-pointer ${
                      selected
                        ? "border-[var(--color-accent)] bg-[var(--color-accent-soft)]"
                        : "border-[var(--border-dim)] bg-[var(--bg-elevated)] hover:border-[var(--border-bright)]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-mono text-[var(--color-accent)] tabular-nums">
                        {st.durationMinutes} min{isCustom ? " · Custom" : " station"}
                      </span>
                      {isCustom && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            const remaining = customStations.filter(
                              (c) => c.station.id !== st.id
                            );
                            persistCustomStations(remaining);
                            if (activeStation.id === st.id) {
                              startStationSession(
                                remaining[0]?.station || INITIAL_STATIONS[0]
                              );
                            }
                          }}
                          title="Delete custom station"
                          className="p-1 text-[var(--text-muted)] hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                    <h3 className="font-semibold text-sm mt-0.5">{st.title}</h3>
                    <p className="text-xs text-[var(--text-muted)] line-clamp-2 mt-1">{st.scenario}</p>
                  </div>
                );
              })}
            </div>

            {/* Rubric Checklist */}
            <div className="p-4 border-t border-[var(--border-dim)] mt-auto space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-[var(--text-muted)]">
                  Examiner Rubric
                </h3>
                <span className="text-xs font-bold tabular-nums text-[var(--text-primary)]">
                  {completedSteps.length} / {activeStation.steps.length} · {currentScorePct}%
                </span>
              </div>
              <div className="space-y-1.5">
                {activeStation.steps.map((step, idx) => {
                  const checked = completedSteps.includes(idx);
                  return (
                    <button
                      key={idx}
                      onClick={() => handleToggleStep(idx)}
                      className={`w-full text-left p-2.5 rounded-xl border text-xs flex items-start gap-2.5 transition-colors ${
                        checked
                          ? "bg-emerald-50 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200"
                          : "border-[var(--border-dim)] bg-[var(--bg-elevated)] hover:border-[var(--border-bright)]"
                      }`}
                    >
                      <CheckCircle2
                        className={`w-4 h-4 shrink-0 mt-0.5 ${
                          checked ? "text-emerald-600 dark:text-emerald-400" : "text-[var(--text-muted)]"
                        }`}
                      />
                      <span className="leading-snug">{step}</span>
                    </button>
                  );
                })}
              </div>

              <div className="space-y-2">
                <button
                  type="button"
                  onClick={handleScoreAndSaveStation}
                  className="w-full py-2.5 px-3 rounded-xl bg-[var(--color-accent)] hover:opacity-90 text-white text-xs font-semibold flex items-center justify-center gap-2 transition-opacity cursor-pointer"
                >
                  <Award className="w-4 h-4" />
                  {evalSubmitted ? "Saved · Score Again" : "Score & Save Station"}
                </button>
                <button
                  type="button"
                  onClick={handleAiExaminerGrade}
                  disabled={aiGrading}
                  className="w-full py-2.5 px-3 rounded-xl border border-[var(--color-accent)]/40 bg-[var(--color-accent-soft)] text-[var(--color-accent)] hover:brightness-95 text-xs font-semibold flex items-center justify-center gap-2 transition disabled:opacity-50 cursor-pointer"
                >
                  {aiGrading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Grading Consultation...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      {aiEvaluation ? "Re-run AI Examiner Coach" : "AI Examiner Grade & Coach"}
                    </>
                  )}
                </button>
                {aiEvalError && (
                  <p className="text-[11px] text-rose-600 dark:text-rose-400">{aiEvalError}</p>
                )}
              </div>
            </div>
          </>
        )}
      </div>

      {/* Right: Patient Chat & Investigation Panel */}
      <div className="flex-1 flex flex-col min-h-0 bg-[var(--bg-canvas)]">
        {/* Station Banner + 7-Min Countdown Timer */}
        <div className="p-4 bg-[var(--bg-surface)] border-b border-[var(--border-dim)] flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="text-xs font-mono text-[var(--color-accent)]">
              Standardized Patient Encounter · {activeStation.durationMinutes} min bell
            </span>
            <h2 className="text-lg font-bold tracking-tight truncate">{activeStation.title}</h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setLiveAiPatient((v) => !v)}
              title="Toggle live Gemini AI Standardized Patient dialogue (falls back offline automatically)"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                liveAiPatient
                  ? "bg-[var(--color-accent-soft)] border-[var(--color-accent)]/50 text-[var(--color-accent)]"
                  : "bg-[var(--bg-elevated)] border-[var(--border-dim)] text-[var(--text-muted)]"
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              {liveAiPatient ? "Live AI Patient" : "Scripted Patient"}
            </button>
            <button
              type="button"
              onClick={() => {
                setAutoSpeakPatient((v) => {
                  if (v && "speechSynthesis" in window) {
                    window.speechSynthesis.cancel();
                  }
                  return !v;
                });
              }}
              title="Automatically read patient responses aloud"
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                autoSpeakPatient
                  ? "bg-[var(--color-accent-soft)] border-[var(--color-accent)]/50 text-[var(--color-accent)]"
                  : "bg-[var(--bg-elevated)] border-[var(--border-dim)] text-[var(--text-muted)]"
              }`}
            >
              {autoSpeakPatient ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">Voice</span>
            </button>
            <div
              className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-mono font-semibold tabular-nums ${
                secondsLeft === 0
                  ? "bg-rose-50 dark:bg-rose-950/40 border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300"
                  : secondsLeft <= 60
                  ? "bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800 text-amber-700 dark:text-amber-300"
                  : "bg-[var(--bg-elevated)] border-[var(--border-dim)] text-[var(--text-primary)]"
              }`}
            >
              <Clock className="w-3.5 h-3.5 text-[var(--color-accent)]" />
              <span>{formatCountdown(secondsLeft)}</span>
            </div>
            <button
              type="button"
              onClick={() => setTimerRunning((r) => !r)}
              disabled={secondsLeft === 0 || evalSubmitted}
              aria-label={timerRunning ? "Pause station timer" : "Start station timer"}
              className="p-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] hover:border-[var(--color-accent)] text-[var(--text-primary)] disabled:opacity-40 transition-colors cursor-pointer"
            >
              {timerRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={resetCurrentTimer}
              aria-label="Reset station timer"
              className="p-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] hover:border-[var(--color-accent)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Clinical Scenario Context + Toggleable Bedside Vitals & Exam */}
        <div className="p-3.5 bg-[var(--bg-elevated)] border-b border-[var(--border-dim)] text-xs space-y-2.5">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-[var(--color-accent)] shrink-0 mt-0.5" />
              <div>
                <span className="font-bold">Case Prompt: </span>
                <span className="text-[var(--text-primary)]">{activeStation.scenario}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowVitalsExam((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                showVitalsExam
                  ? "bg-[var(--color-accent)] text-white border-[var(--color-accent)]"
                  : "bg-[var(--bg-surface)] border-[var(--border-dim)] text-[var(--text-primary)] hover:border-[var(--color-accent)]"
              }`}
            >
              <Activity className="w-3.5 h-3.5" />
              {showVitalsExam ? "Hide Vitals & Exam" : "Examine Vitals & Findings"}
            </button>
          </div>

          {showVitalsExam && (
            <div className="p-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-dim)] grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
              <div>
                <span className="text-[11px] font-semibold text-[var(--color-accent)]">
                  Bedside Observations
                </span>
                <p className="font-mono tabular-nums text-[var(--text-primary)] mt-0.5 leading-relaxed">
                  {activeStationClinical.vitals}
                </p>
              </div>
              <div>
                <span className="text-[11px] font-semibold text-[var(--color-accent)]">
                  Focused Physical Exam
                </span>
                <p className="text-[var(--text-primary)] mt-0.5 leading-relaxed">
                  {activeStationClinical.focusedExam}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Examiner Feedback Card (Shown after scoring or AI evaluation) */}
        {(evalSubmitted || aiEvaluation) && (
          <div className="mx-4 sm:mx-6 mt-4 p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--color-accent)]/40 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <Award className="w-4 h-4 text-[var(--color-accent)]" />
                <h3 className="font-bold text-sm">Examiner Station Debrief</h3>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-bold tabular-nums text-[var(--color-accent)]">
                  Checklist: {currentScorePct}%{aiEvaluation ? ` · AI Coach: ${aiEvaluation.overallScore}%` : ""} · {formatCountdown(totalDurationSec - secondsLeft)} elapsed
                </span>
                {!aiEvaluation && (
                  <button
                    type="button"
                    onClick={handleAiExaminerGrade}
                    disabled={aiGrading}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--color-accent)] text-white text-[11px] font-semibold hover:brightness-110 disabled:opacity-50 whitespace-nowrap cursor-pointer"
                  >
                    {aiGrading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
                    {aiGrading ? "Grading..." : "AI Coach Grade"}
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleDownloadDebriefMarkdown}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[11px] font-medium text-[var(--text-primary)] hover:border-[var(--color-accent)] whitespace-nowrap cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                  Debrief .md
                </button>
                {onSaveCardsToRecall && (
                  <button
                    type="button"
                    onClick={handleSaveDebriefToRecall}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[11px] font-medium text-[var(--color-accent)] hover:border-[var(--color-accent)] whitespace-nowrap cursor-pointer"
                  >
                    <BookmarkPlus className="w-3.5 h-3.5" />
                    Save Missed/Pearls
                  </button>
                )}
              </div>
            </div>
            {debriefSavedMsg && (
              <p className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                {debriefSavedMsg}
              </p>
            )}
            {aiEvaluation && (
              <div className="p-3.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] space-y-3">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                  {(
                    [
                      { label: "History", val: aiEvaluation.domainScores.history },
                      { label: "Reasoning", val: aiEvaluation.domainScores.clinicalReasoning },
                      { label: "Red Flags", val: aiEvaluation.domainScores.redFlags },
                      { label: "SBAR / Comm", val: aiEvaluation.domainScores.communicationSbar },
                    ] as const
                  ).map((d) => (
                    <div key={d.label} className="space-y-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-[var(--text-muted)]">{d.label}</span>
                        <span className="font-mono tabular-nums font-semibold text-[var(--color-accent)]">
                          {d.val}%
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-[var(--bg-surface)] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[var(--color-accent)] transition-all"
                          style={{ width: `${Math.min(100, Math.max(0, d.val))}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                {aiEvaluation.coachingFeedback && (
                  <p className="text-xs text-[var(--text-primary)] leading-relaxed">
                    <strong className="text-[var(--color-accent)]">Examiner Feedback: </strong>
                    {aiEvaluation.coachingFeedback}
                  </p>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  {aiEvaluation.strengths.length > 0 && (
                    <div className="space-y-1">
                      <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                        Observed Strengths
                      </p>
                      <ul className="space-y-1 text-[var(--text-muted)]">
                        {aiEvaluation.strengths.map((s, idx) => (
                          <li key={idx} className="flex items-start gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                            <span>{s}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {aiEvaluation.missedItems.length > 0 && (
                    <div className="space-y-1">
                      <p className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                        Priority Missed Questions / Actions
                      </p>
                      <ul className="space-y-1 text-[var(--text-muted)]">
                        {aiEvaluation.missedItems.map((m, idx) => (
                          <li key={idx} className="flex items-start gap-1.5">
                            <XCircle className="w-3.5 h-3.5 text-rose-500 shrink-0 mt-0.5" />
                            <span>{m}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                {aiEvaluation.sampleSbarUpgrade && (
                  <div className="p-2.5 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-surface)] text-xs">
                    <span className="text-[11px] font-semibold text-[var(--color-accent)] block mb-0.5">
                      Model SBAR Handover Upgrade
                    </span>
                    <p className="text-[var(--text-primary)] leading-relaxed">
                      {aiEvaluation.sampleSbarUpgrade}
                    </p>
                  </div>
                )}
              </div>
            )}
            {activeStation.steps.some((_, idx) => !completedSteps.includes(idx)) && (
              <div className="space-y-1">
                <p className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                  Missed Checklist Items:
                </p>
                <ul className="space-y-1 text-xs text-[var(--text-muted)]">
                  {activeStation.steps
                    .filter((_, idx) => !completedSteps.includes(idx))
                    .map((missed, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <XCircle className="w-3.5 h-3.5 text-rose-500 shrink-0 mt-0.5" />
                        <span>{missed}</span>
                      </li>
                    ))}
                </ul>
              </div>
            )}
            <div className="pt-2 border-t border-[var(--border-dim)] text-xs space-y-1">
              <p className="font-semibold text-[var(--text-primary)]">Examiner Pearls:</p>
              {activeStation.examinerPearls.map((p, idx) => (
                <p key={idx} className="text-[var(--text-muted)]">
                  · {p}
                </p>
              ))}
            </div>
          </div>
        )}

        {/* Chat Feed */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {messages.map((m, idx) => (
            <div
              key={idx}
              className={`flex flex-col ${m.role === "doctor" ? "items-end" : "items-start"}`}
            >
              <div className="flex items-center gap-2 mb-1 px-1">
                <span className="text-[10px] font-mono uppercase text-[var(--text-muted)]">
                  {m.role === "doctor" ? "You (Doctor)" : "Standardized Patient"}
                </span>
                {m.role === "patient" && (
                  <button
                    type="button"
                    onClick={() => handleSpeakPatient(m.text)}
                    className="p-1 rounded text-[var(--color-accent)] hover:bg-[var(--color-accent-soft)] transition-colors inline-flex items-center gap-1 text-[10px]"
                    title="Listen to Patient Voice"
                  >
                    <Volume2 className="w-3 h-3" />
                    <span>Listen</span>
                  </button>
                )}
              </div>
              <div
                className={`max-w-xl rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                  m.role === "doctor"
                    ? "bg-[var(--color-accent)] text-white rounded-tr-sm"
                    : "bg-[var(--bg-surface)] border border-[var(--border-dim)] rounded-tl-sm"
                }`}
              >
                {m.text}
              </div>
            </div>
          ))}
          {patientTyping && (
            <div className="flex flex-col items-start">
              <span className="text-[10px] font-mono uppercase text-[var(--text-muted)] mb-1 px-1">
                Standardized Patient
              </span>
              <div className="rounded-2xl rounded-tl-sm px-4 py-3 bg-[var(--bg-surface)] border border-[var(--border-dim)] text-xs text-[var(--text-muted)] inline-flex items-center gap-2">
                <span className="meridian-thinking-dots text-[var(--color-accent)]">
                  <span />
                  <span />
                  <span />
                </span>
                <span>Patient responding...</span>
              </div>
            </div>
          )}
          <div ref={chatEndRef} />
        </div>

        {/* Quick Investigations Bar */}
        <div className="p-3 bg-[var(--bg-surface)] border-t border-[var(--border-dim)] flex flex-wrap items-center gap-2">
          <span className="text-xs font-mono uppercase text-[var(--text-muted)] mr-1">Order Labs:</span>
          {availableTests.map((test) => {
            const ordered = orderedLabs.includes(test);
            return (
              <button
                key={test}
                onClick={() => handleOrderTest(test)}
                className={`px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap transition-colors border cursor-pointer ${
                  ordered
                    ? "bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 border-emerald-300 dark:border-emerald-700"
                    : "bg-[var(--bg-elevated)] hover:border-[var(--border-bright)] border-[var(--border-dim)] text-[var(--text-primary)]"
                }`}
              >
                {ordered ? `✓ ${test} Ready` : `+ ${test}`}
              </button>
            );
          })}
        </div>

        {/* Input Form + Voice Mic Dictation */}
        <form
          onSubmit={handleSendMessage}
          className="p-4 bg-[var(--bg-surface)] border-t border-[var(--border-dim)] flex items-center gap-2.5"
        >
          {speechRecognitionSupported && (
            <button
              type="button"
              onClick={handleToggleMicDictation}
              title={isListeningMic ? "Stop voice dictation" : "Speak history question via microphone"}
              className={`p-3 rounded-xl border transition-colors shrink-0 cursor-pointer ${
                isListeningMic
                  ? "bg-rose-600 border-rose-600 text-white"
                  : "bg-[var(--bg-elevated)] border-[var(--border-dim)] text-[var(--text-muted)] hover:text-[var(--color-accent)] hover:border-[var(--color-accent)]"
              }`}
            >
              {isListeningMic ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>
          )}
          <input
            type="text"
            value={inputMessage}
            onChange={(e) => setInputMessage(e.target.value)}
            placeholder={
              isListeningMic
                ? "Listening... speak your consultation question clearly"
                : "Ask history question, explain diagnosis, or give management plan..."
            }
            className="flex-1 px-4 py-2.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--color-accent)]"
          />
          <button
            type="submit"
            disabled={!inputMessage.trim() || patientTyping}
            className="p-3 rounded-xl bg-[var(--color-accent)] hover:opacity-90 disabled:opacity-50 text-white transition-opacity shrink-0 cursor-pointer"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
};

