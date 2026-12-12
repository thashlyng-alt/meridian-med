import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Award,
  Baby,
  Bookmark,
  BookOpen,
  Calculator,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Droplets,
  ExternalLink,
  FileText,
  FlaskConical,
  Globe,
  HeartPulse,
  Hospital,
  Layers,
  ListChecks,
  Loader2,
  MessageSquare,
  Mic,
  MicOff,
  Moon,
  Pill,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Trash2,
  Volume2,
  VolumeX,
  WifiOff,
  X,
} from "lucide-react";
import type { BodySystemId, NotebookSource, UserProfile } from "../types";
import {
  SA_CLINICAL_LEXICON,
  SA_LEXICON_CATEGORIES,
  type SaLexiconCategory,
} from "../data/saLexiconData";

export interface ProcedureItem {
  id: string;
  procedureName: string;
  patientHospitalNo: string;
  date: string;
  hospital: string;
  supervisor: string;
  signedOff: boolean;
  notes: string;
}

export interface PatientEncounter {
  id: string;
  chiefComplaint: string;
  diagnosis: string;
  wardOrDept: string;
  stgManagement: string;
  date: string;
  pearl: string;
  systemTag?: BodySystemId;
  sentToNotebook?: boolean;
}

export interface ShiftEntry {
  id: string;
  date: string;
  ward: string;
  shiftHours: number;
  sleepHours: number;
  fatigueIndex: number;
}

export interface SavedResearchItem {
  id: string;
  title: string;
  source: string;
  year: string;
  authors: string;
  abstract: string;
  url?: string;
  savedAt: string;
}

interface WardLogProps {
  profile: UserProfile;
  procedures: ProcedureItem[];
  encounters: PatientEncounter[];
  shifts: ShiftEntry[];
  savedArticles: SavedResearchItem[];
  onSaveProcedures: (next: ProcedureItem[]) => void;
  onSaveEncounters: (next: PatientEncounter[]) => void;
  onSaveShifts: (next: ShiftEntry[]) => void;
  onSaveArticles: (next: SavedResearchItem[]) => void;
  onAddSourceToNotebook?: (src: Omit<NotebookSource, "id" | "addedAt">) => void;
  onSaveCardsToRecall?: (
    deckTitle: string,
    specialty: string,
    cards: Array<{ front: string; back: string; clinicalPearl: string; highYieldTag: string }>
  ) => void;
  bedsideBoard?: BedsidePatientCard[];
  onSaveBedsideBoard?: (next: BedsidePatientCard[]) => void;
  onAddTaskToPlanner?: (task: {
    title: string;
    dueDate: string;
    category: "lecture_review" | "recall" | "qbank" | "anatomy_lab" | "rest";
    estimatedMinutes: number;
  }) => void;
  jumpToFormulary?: {
    subTab: "drugs" | "nhls" | "lexicon";
    search: string;
    timestamp: number;
  } | null;
}

interface BedsideJobItem {
  id: string;
  text: string;
  done: boolean;
}

export interface BedsidePatientCard {
  id: string;
  bedCode: string;
  workingDx: string;
  acuity: "Stable" | "Watch" | "Urgent";
  notes: string;
  jobs: BedsideJobItem[];
  updatedAt: string;
}

const BEDSIDE_STORAGE_KEY = "meridian_ward_bedside_board_v1";

export const DEFAULT_BEDSIDE_BOARD: BedsidePatientCard[] = [
  {
    id: "bed-1",
    bedCode: "Med Ward C3 · Bed 04",
    workingDx: "Community-Acquired Pneumonia + AKI Stage 1",
    acuity: "Watch",
    notes: "Review CURB-65, fluid balance, and morning sputum GeneXpert.",
    jobs: [
      { id: "job-1", text: "Chase NHLS U&E + CRP", done: false },
      { id: "job-2", text: "Verify IV Ceftriaxone day 2 chart", done: true },
      { id: "job-3", text: "Repeat afternoon bedside vitals & SpO2", done: false },
    ],
    updatedAt: new Date().toISOString().split("T")[0],
  },
  {
    id: "bed-2",
    bedCode: "Surg Ward E1 · Bed 11",
    workingDx: "Post-op Day 1 Laparoscopic Appendicectomy",
    acuity: "Stable",
    notes: "Tolerating oral sips; mobilize early.",
    jobs: [
      { id: "job-4", text: "Inspect wound dressing & drain output", done: false },
      { id: "job-5", text: "Prepare TTO analgesia script if pain controlled", done: false },
    ],
    updatedAt: new Date().toISOString().split("T")[0],
  },
];

const PROCEDURE_TARGETS: Array<{ name: string; target: number }> = [
  { name: "IV Cannulation & Phlebotomy", target: 5 },
  { name: "Arterial Blood Gas (ABG) Sampling", target: 3 },
  { name: "Urinary Catheterization", target: 3 },
  { name: "Lumbar Puncture (LP)", target: 2 },
  { name: "Suturing & Wound Care", target: 4 },
  { name: "Nasogastric (NG) Tube Insertion", target: 2 },
  { name: "Normal Vaginal Delivery (NVD)", target: 5 },
  { name: "Chest Drain Insertion & Care", target: 2 },
];

const SHORT_RADAR_LABELS: Record<string, string> = {
  "IV Cannulation & Phlebotomy": "IV / Bloods",
  "Arterial Blood Gas (ABG) Sampling": "ABG",
  "Urinary Catheterization": "Catheter",
  "Lumbar Puncture (LP)": "LP",
  "Suturing & Wound Care": "Suturing",
  "Nasogastric (NG) Tube Insertion": "NG Tube",
  "Normal Vaginal Delivery (NVD)": "NVD",
  "Chest Drain Insertion & Care": "Chest Drain",
};

function detectPotentialPhi(text: string): Array<{ label: string; sample: string }> {
  if (!text) return [];
  const findings: Array<{ label: string; sample: string }> = [];
  const patterns: Array<{ label: string; regex: RegExp }> = [
    { label: "SA ID Number", regex: /\b\d{13}\b/g },
    { label: "Phone Number", regex: /(?:\+27|0)\s*\d{2}[\s-]?\d{3}[\s-]?\d{4}\b/g },
    { label: "Email Address", regex: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi },
    { label: "Hospital / Folder ID", regex: /\b(?:Folder|MRN|Hosp(?:ital)?\s*(?:No|ID|#)?)\s*:?\s*[A-Z]?-?\d{4,10}\b|\bH-\d{4,10}\b/gi },
    { label: "Named Patient", regex: /\b(?:Mr|Mrs|Ms|Miss)\.?\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+)?\b/g },
    { label: "Date of Birth", regex: /\b(?:DOB|Born)\s*:?\s*\d{1,4}[/-]\d{1,2}[/-]\d{1,4}\b/gi },
  ];
  for (const p of patterns) {
    const matches = text.match(p.regex);
    if (matches && matches.length > 0) {
      findings.push({ label: p.label, sample: matches[0] });
    }
  }
  return findings;
}

function scrubPhiText(text: string): string {
  if (!text) return text;
  return text
    .replace(/\b\d{13}\b/g, "[REDACTED ID]")
    .replace(/(?:\+27|0)\s*\d{2}[\s-]?\d{3}[\s-]?\d{4}\b/g, "[REDACTED PHONE]")
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[REDACTED EMAIL]")
    .replace(/\b(?:Folder|MRN|Hosp(?:ital)?\s*(?:No|ID|#)?)\s*:?\s*[A-Z]?-?\d{4,10}\b|\bH-\d{4,10}\b/gi, "[FOLDER REDACTED]")
    .replace(/\b(?:Mr|Mrs|Ms|Miss)\.?\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+)?\b/g, "[PATIENT]")
    .replace(/\b(?:DOB|Born)\s*:?\s*\d{1,4}[/-]\d{1,2}[/-]\d{1,4}\b/gi, "[DOB REDACTED]");
}

const OFFLINE_EMERGENCY_PACKS: SavedResearchItem[] = [
  {
    id: "off-anaphylaxis",
    title: "SA STG Emergency Protocol: Acute Anaphylaxis (Adult & Paeds)",
    source: "SA STG / EML Offline Pack",
    year: "Offline Cache",
    authors: "National Essential Medicines List Committee",
    abstract:
      "Immediate Adrenaline (Epinephrine) 1:1000 IM into anterolateral thigh: Adults 0.5 mg (0.5 mL); Children >12y 0.5 mg; 6–12y 0.3 mg (0.3 mL); <6y 0.15 mg (0.15 mL). Repeat every 5–15 min if no response. Lay flat with legs elevated (unless respiratory distress). High-flow O2, IV 0.9% NaCl bolus 20 mL/kg for hypotension. Adjuncts after adrenaline: Hydrocortisone 200 mg IV, Promethazine/Chlorphenamine, nebulised Salbutamol for bronchospasm. Verify in SA STG/EML.",
    savedAt: "Built-in Offline Reference",
  },
  {
    id: "off-dka",
    title: "SA STG Emergency Protocol: Diabetic Ketoacidosis (DKA)",
    source: "SA STG / EML Offline Pack",
    year: "Offline Cache",
    authors: "Adult Hospital Level STG",
    abstract:
      "Diagnostic triad: Glucose > 11 mmol/L (or known DM), Ketonemia/Ketonuria ≥ 2+, Acidosis (pH < 7.3 or HCO₃⁻ < 15 mmol/L). Resuscitation: 0.9% NaCl 1000 mL over 1st hour, then 1000 mL over 2 hours (monitor fluid overload). Potassium: Check K⁺ before starting insulin! If K⁺ < 3.5 mmol/L, hold insulin and infuse 40 mmol KCl/L; if K⁺ 3.5–5.5, add 20–40 mmol KCl per litre. Insulin: Actrapid 0.1 units/kg/h fixed-rate IV infusion. Switch to 5% or 10% Dextrose once glucose < 14 mmol/L while continuing insulin until ketones clear. Verify in SA STG/EML.",
    savedAt: "Built-in Offline Reference",
  },
  {
    id: "off-status",
    title: "SA STG Emergency Protocol: Status Epilepticus",
    source: "SA STG / EML Offline Pack",
    year: "Offline Cache",
    authors: "Adult & Paediatric Hospital STG",
    abstract:
      "0–5 min: Airway protection, O2, check fingerprick glucose immediately (give 50 mL 50% Dextrose IV if glucose < 3.5 mmol/L; give Thiamine 100 mg IV before dextrose if alcohol use/malnutrition suspected). 5–15 min: Lorazepam 4 mg IV over 2 min (0.1 mg/kg in paeds, max 4 mg) OR Diazepam 10 mg IV/PR, repeat once after 5–10 min if seizing. 15–30 min: Phenytoin 20 mg/kg IV infusion in 0.9% NaCl (max rate 50 mg/min with ECG/BP monitoring) OR Sodium Valproate 20–40 mg/kg IV OR Levetiracetam 60 mg/kg IV. >30–45 min: RSI & ICU ventilation with Propofol/Midazolam infusion. Verify in SA STG/EML.",
    savedAt: "Built-in Offline Reference",
  },
  {
    id: "off-sepsis",
    title: "Sepsis & Septic Shock Bundle (Rural & District Hospital Guide)",
    source: "SA STG / Surviving Sepsis Offline Pack",
    year: "Offline Cache",
    authors: "Clinical Clerkship Survival Pack",
    abstract:
      "Within 1 hour ('Golden Hour'): 1. High-flow O2 if SpO₂ < 94%. 2. Two large-bore IV lines; draw blood cultures (x2 sets), FBC, U&E, LFT, Lactate, Malaria RDT if endemic. 3. Broad-spectrum IV antibiotics immediately (e.g. Ceftriaxone 2g IV or Amoxicillin-Clavulanate + Gentamicin per suspected focus). 4. Crystalloid bolus 30 mL/kg (Ringers Lactate / 0.9% NaCl) over 1–3 hours if hypotensive or lactate ≥ 4 mmol/L. 5. Catheterize & target UOP ≥ 0.5 mL/kg/h. 6. Noradrenaline infusion if MAP remains < 65 mmHg after adequate fluid resuscitation. Verify in SA STG/EML.",
    savedAt: "Built-in Offline Reference",
  },
];

export const INITIAL_WARD_PROCEDURES: ProcedureItem[] = [
  {
    id: "p1",
    procedureName: "IV Cannulation & Phlebotomy",
    patientHospitalNo: "H-482910",
    date: "2026-12-02",
    hospital: "Groote Schuur Hospital (GSH)",
    supervisor: "Dr. N. Mthethwa",
    signedOff: true,
    notes: "Successful 18G cannula in right antecubital fossa on first attempt.",
  },
  {
    id: "p2",
    procedureName: "Arterial Blood Gas (ABG) Sampling",
    patientHospitalNo: "H-992381",
    date: "2026-12-03",
    hospital: "Tygerberg Hospital",
    supervisor: "Dr. K. Van Der Merwe",
    signedOff: true,
    notes: "Modified Allen test performed. Radial artery puncture successful.",
  },
];

export const INITIAL_WARD_ENCOUNTERS: PatientEncounter[] = [
  {
    id: "e1",
    chiefComplaint: "Acute shortness of breath and pleuritic chest pain",
    diagnosis: "Moderate Pulmonary Embolism (PE) · Right Heart Strain",
    wardOrDept: "Emergency Department (ED)",
    stgManagement:
      "Enoxaparin 1 mg/kg SC 12-hourly + Oxygen therapy targeting SpO2 92–96% + CTPA confirmed lobar filling defect.",
    date: "2026-12-03",
    pearl: "Always calculate Wells score and check D-dimer or proceed to CTPA before anticoagulation.",
    systemTag: "cardiovascular",
  },
];

export const INITIAL_WARD_SHIFTS: ShiftEntry[] = [
  {
    id: "s1",
    date: "2026-12-03",
    ward: "Internal Medicine Call (Ward G16)",
    shiftHours: 24,
    sleepHours: 4,
    fatigueIndex: 68,
  },
];

export interface SaDrugEntry {
  name: string;
  drugClass: string;
  category: "anti_infective" | "cardio_anticoag" | "resus_endo" | "obs_neuro_analgesia";
  adultDose: string;
  paedsDose: string;
  renalNote: string;
  saPearl: string;
}

export const SA_STG_FORMULARY: SaDrugEntry[] = [
  {
    name: "Ceftriaxone",
    drugClass: "3rd-Gen Cephalosporin",
    category: "anti_infective",
    adultDose: "1–2 g IV/IM daily; Bacterial meningitis: 2 g IV 12-hourly.",
    paedsDose: "50–80 mg/kg/dose IV/IM daily (Meningitis: 50 mg/kg IV 12-hourly, max 4 g/day).",
    renalNote: "No routine adjustment unless combined severe hepatic + renal failure (max 2 g/day).",
    saPearl: "Do NOT mix with calcium-containing IV fluids (e.g. Ringers Lactate) in the same line; avoid in jaundiced neonates (use Cefotaxime).",
  },
  {
    name: "Amoxicillin-Clavulanate (Co-Amoxiclav)",
    drugClass: "Beta-Lactam / Inhibitor",
    category: "anti_infective",
    adultDose: "875/125 mg PO 12-hourly OR 1.2 g IV 8-hourly (moderate/severe CAP, bite wounds, PID/sepsis).",
    paedsDose: "Oral (suspension): 25–45 mg/kg/day (Amox component) div 8–12h; IV: 30 mg/kg 8-hourly.",
    renalNote: "CrCl 10–30 mL/min: 1.2 g IV then 600 mg IV 12h; CrCl <10: 600 mg IV 24h.",
    saPearl: "Monitor cholestatic LFTs if prolonged course; check penicillin allergy (urticaria/anaphylaxis = contraindicated).",
  },
  {
    name: "Gentamicin",
    drugClass: "Aminoglycoside",
    category: "anti_infective",
    adultDose: "5 mg/kg IV once daily (extended-interval dosing in normal renal function).",
    paedsDose: "5–7.5 mg/kg/dose IV/IM once daily (Neonatal sepsis: 5 mg/kg OD with Ampicillin).",
    renalNote: "Accumulates rapidly in AKI/CKD — extend interval to 36–48h and monitor trough levels (<1 mg/L) + creatinine.",
    saPearl: "Synergistic with Ampicillin/Penicillin for endocarditis & neonatal sepsis; nephrotoxic & ototoxic (avoid with Furosemide).",
  },
  {
    name: "RHZE (Rifafour e-275)",
    drugClass: "First-Line Anti-TB (Intensive Phase 2 months)",
    category: "anti_infective",
    adultDose: "Weight-banded PO daily: 30–37 kg = 2 tabs · 38–54 kg = 3 tabs · 55–70 kg = 4 tabs · >70 kg = 5 tabs.",
    paedsDose: "R 15 mg/kg, H 10 mg/kg, Z 35 mg/kg, E 20 mg/kg daily + Pyridoxine.",
    renalNote: "Adjust Ethambutol & Pyrazinamide to 3× weekly if CrCl <30 mL/min; Rifampicin & Isoniazid are hepatically cleared.",
    saPearl: "Always prescribe Pyridoxine (Vit B6 25 mg OD) to prevent peripheral neuropathy; watch for DILI (ALT >3× ULN with symptoms or >5× ULN).",
  },
  {
    name: "TLD (Tenofovir / Lamivudine / Dolutegravir)",
    drugClass: "SA First-Line ART (300/300/50 mg)",
    category: "anti_infective",
    adultDose: "1 tablet PO once daily. With Rifampicin TB co-treatment: add Dolutegravir 50 mg PO 12 hours after TLD!",
    paedsDose: "Paeds pDTG dispersible 10 mg tabs weight-banded + ABC/3TC (avoid TDF under 35 kg / <10y).",
    renalNote: "Avoid TDF if eGFR <50 mL/min — switch to Abacavir (ABC) or Tenofovir Alafenamide (TAF) per SA National ART Guideline.",
    saPearl: "Check baseline Cr/eGFR and screen for TB/cryptococcal meningitis before starting ART to prevent fatal IRIS.",
  },
  {
    name: "Fluconazole",
    drugClass: "Triazole Antifungal",
    category: "anti_infective",
    adultDose: "Cryptococcal consolidation (weeks 2–10): 800 mg PO OD; maintenance: 200 mg PO OD; Oesophageal candidiasis: 200 mg OD.",
    paedsDose: "6–12 mg/kg PO/IV once daily (max 400–800 mg/day).",
    renalNote: "CrCl ≤50 mL/min: give full loading dose on day 1, then reduce maintenance dose by 50%.",
    saPearl: "High-dose Fluconazole (1200 mg/d) + Flucytosine/Amphotericin B is critical in CrAg+ CM; prolongs QT interval.",
  },
  {
    name: "Adrenaline (Epinephrine) 1:1000",
    drugClass: "Sympathomimetic Resuscitation",
    category: "resus_endo",
    adultDose: "Anaphylaxis: 0.5 mg (0.5 mL of 1:1000) IM anterolateral thigh q5–15 min. Cardiac arrest: 1 mg (10 mL of 1:10 000) IV q3–5 min.",
    paedsDose: "Anaphylaxis IM: >12y 0.5 mg · 6–12y 0.3 mg · <6y 0.15 mg. Arrest IV/IO: 0.01 mg/kg (0.1 mL/kg of 1:10 000).",
    renalNote: "No renal dose reduction in acute emergency resuscitation.",
    saPearl: "IM anterolateral thigh is route of choice in anaphylaxis — NEVER give IV bolus 1:1000 undiluted outside cardiac arrest.",
  },
  {
    name: "Actrapid (Short-Acting Soluble Insulin)",
    drugClass: "Insulin (DKA / Hyperkalaemia)",
    category: "resus_endo",
    adultDose: "DKA: 0.1 units/kg/h fixed-rate IV infusion (check K⁺ >3.5 first!). Severe Hyperkalaemia: 10 units IV + 50 mL 50% Dextrose over 15 min.",
    paedsDose: "Paeds DKA: 0.05–0.1 units/kg/h AFTER 1 hour of IV 0.9% NaCl resuscitation (no IV insulin bolus in children!).",
    renalNote: "Renal clearance reduced in AKI/CKD — higher hypoglycaemia risk; monitor HGT hourly.",
    saPearl: "In DKA, hold insulin if K⁺ <3.5 mmol/L and replace potassium first to avoid lethal hypokalaemia.",
  },
  {
    name: "Hydrocortisone",
    drugClass: "Systemic Corticosteroid",
    category: "resus_endo",
    adultDose: "Acute severe asthma / Anaphylaxis / Adrenal crisis: 100–200 mg IV stat, then 100 mg IV 6–8 hourly.",
    paedsDose: "4 mg/kg IV stat (max 100 mg), then 2 mg/kg IV 6-hourly.",
    renalNote: "No renal adjustment required.",
    saPearl: "Give early in acute asthma exacerbations alongside SABA + Ipratropium; monitor capillary glucose.",
  },
  {
    name: "Salbutamol + Ipratropium Nebulisation",
    drugClass: "SABA + SAMA Bronchodilator",
    category: "resus_endo",
    adultDose: "Salbutamol 5 mg + Ipratropium 0.5 mg nebulised back-to-back (q20min × 3 in first hour) with O₂.",
    paedsDose: "Salbutamol 2.5 mg (<5y) or 5 mg (≥5y) + Ipratropium 0.25 mg (<12y) nebulised; or MDI+spacer 4–10 puffs.",
    renalNote: "No renal adjustment required.",
    saPearl: "Drives K⁺ intracellularly (also used as adjunct in hyperkalaemia: 10–20 mg nebulised Salbutamol).",
  },
  {
    name: "Furosemide",
    drugClass: "Loop Diuretic",
    category: "cardio_anticoag",
    adultDose: "Acute pulmonary oedema: 40–80 mg slow IV bolus (or 2× usual daily oral dose); Maintenance: 20–80 mg PO OD/BD.",
    paedsDose: "0.5–1 mg/kg/dose IV or PO 6–12 hourly (max 6 mg/kg/day).",
    renalNote: "Higher doses often needed in CKD to achieve natriuresis; avoid if anuric/obstructed or hypotensive.",
    saPearl: "Monitor K⁺, Na⁺, Mg²⁺, and creatinine closely; ototoxic at rapid high-dose IV push (>4 mg/min).",
  },
  {
    name: "Enalapril",
    drugClass: "ACE Inhibitor",
    category: "cardio_anticoag",
    adultDose: "Hypertension/HFrEF: Start 2.5–5 mg PO OD/BD, titrate up to 10–20 mg PO BD as tolerated.",
    paedsDose: "0.1 mg/kg/day PO in 1–2 divided doses (titrate carefully with BP & renal monitoring).",
    renalNote: "Start low (2.5 mg) in CKD; hold if K⁺ >5.5 mmol/L, bilateral renal artery stenosis, or Cr rises >30%.",
    saPearl: "Contraindicated in pregnancy (teratogenic) and previous ACEi angioedema — common SA cause of bradykinin cough.",
  },
  {
    name: "Amlodipine",
    drugClass: "Dihydropyridine Calcium Channel Blocker",
    category: "cardio_anticoag",
    adultDose: "5 mg PO once daily, increase to 10 mg PO once daily after 2–4 weeks if BP uncontrolled.",
    paedsDose: "0.1–0.2 mg/kg PO once daily (max 5–10 mg/day).",
    renalNote: "No renal adjustment needed; reduce starting dose (2.5 mg) in severe hepatic impairment.",
    saPearl: "Safe first-line antihypertensive per SA STG; warn patients about benign ankle oedema (not fluid overload).",
  },
  {
    name: "Enoxaparin",
    drugClass: "Low-Molecular-Weight Heparin (LMWH)",
    category: "cardio_anticoag",
    adultDose: "DVT/PE/ACS treatment: 1 mg/kg SC 12-hourly (or 1.5 mg/kg OD). Prophylaxis: 40 mg SC once daily.",
    paedsDose: "Treatment >2 months: 1 mg/kg SC 12-hourly (Infants <2m: 1.5 mg/kg SC 12h).",
    renalNote: "CRITICAL: If CrCl <30 mL/min, reduce treatment dose to 1 mg/kg SC ONCE daily and prophylaxis to 20–30 mg OD (or use UFH).",
    saPearl: "Protamine sulphate only partially (~60%) reverses Enoxaparin bleeding; check baseline platelets & CrCl before prescribing.",
  },
  {
    name: "Warfarin",
    drugClass: "Vitamin K Antagonist",
    category: "cardio_anticoag",
    adultDose: "Start 5 mg PO once daily (2.5 mg if elderly/malnourished/hepatic disease); titrate strictly to INR target (2.0–3.0, mechanical valves 2.5–3.5).",
    paedsDose: "0.1–0.2 mg/kg PO daily loading, titrated to INR.",
    renalNote: "Cleared hepatically, but bleeding risk rises sharply in CKD; check INR closely.",
    saPearl: "Major CYP450 interactions in SA wards: Rifampicin induces (INR drops), Fluconazole/Cotrimoxazole/Erythromycin inhibit (INR spikes). Reversal: Vit K 5–10 mg IV + FFP/PCC.",
  },
  {
    name: "Magnesium Sulphate (Eclampsia)",
    drugClass: "Obs Eclampsia / Severe Pre-Eclampsia",
    category: "obs_neuro_analgesia",
    adultDose: "SA Pritchard Regimen: 4 g IV in 200 mL 0.9% NaCl over 20 min + 5 g IM each buttock (14 g load), then 5 g IM alternate buttocks q4h × 24h after last fit/delivery.",
    paedsDose: "Acute severe asthma refractory: 40–50 mg/kg IV (max 2 g) over 20 min.",
    renalNote: "Excreted 100% by kidneys! Hold maintenance dose if UOP <30 mL/h, RR <16/min, or absent patellar reflexes.",
    saPearl: "Antidote for MgSO₄ toxicity (respiratory depression / loss of reflexes): Calcium Gluconate 10% 10 mL IV slow push over 3–5 min.",
  },
  {
    name: "Oxytocin",
    drugClass: "Uterotonic (PPH Prevention & Treatment)",
    category: "obs_neuro_analgesia",
    adultDose: "AMTSL prophylaxis: 10 IU IM immediately after shoulder/baby delivery. PPH infusion: 20 IU in 1 L 0.9% NaCl at 125–250 mL/h (max 40 IU).",
    paedsDose: "Not applicable in paediatrics.",
    renalNote: "Avoid rapid undiluted IV push (causes severe hypotension); water intoxication risk with prolonged high-volume infusion.",
    saPearl: "First-line uterotonic in SA ESMOE guidelines; combine with uterine massage, TXA 1 g IV within 3h, and Ergometrine (avoid in HTN).",
  },
  {
    name: "Lorazepam",
    drugClass: "Benzodiazepine (Status Epilepticus)",
    category: "obs_neuro_analgesia",
    adultDose: "4 mg slow IV over 2 min (repeat once after 5–10 min if still fitting). Acute agitation: 1–2 mg PO/IM.",
    paedsDose: "0.1 mg/kg IV/IO slow push (max 4 mg/dose).",
    renalNote: "Safer than Diazepam/Midazolam in hepatic or renal impairment (glucuronidated, no active metabolites).",
    saPearl: "Always check fingerprick glucose BEFORE/WITH benzodiazepine; load Phenytoin 20 mg/kg IV or Valproate if seizures persist.",
  },
  {
    name: "Paracetamol",
    drugClass: "Non-Opioid Analgesic / Antipyretic",
    category: "obs_neuro_analgesia",
    adultDose: "1 g PO/IV 6-hourly (max 4 g/24h; reduce max to 2 g/day if <50 kg or chronic liver/alcohol disease).",
    paedsDose: "15 mg/kg/dose PO 6-hourly (max 60–75 mg/kg/day).",
    renalNote: "Safe at standard dosing intervals in renal failure (preferred over NSAIDs in AKI/CKD).",
    saPearl: "Overdose antidote: N-acetylcysteine (NAC) IV protocol plotted against 4-hour serum paracetamol level on Rumack-Matthew nomogram.",
  },
  {
    name: "Morphine Sulphate",
    drugClass: "Strong Opioid Analgesic",
    category: "obs_neuro_analgesia",
    adultDose: "Acute severe pain / ACS / Pulmonary oedema: Titrate 2–5 mg IV slowly (over 5 min) OR 5–10 mg SC/IM q4h; Oral immediate-release 5–15 mg q4h.",
    paedsDose: "0.05–0.1 mg/kg IV slow bolus q4h or 0.2 mg/kg PO q4h.",
    renalNote: "CAUTION in CrCl <30 mL/min: active metabolite (M6G) accumulates causing prolonged respiratory depression — use Fentanyl or extend intervals.",
    saPearl: "Always prescribe a stimulant laxative (Senna) + antiemetic when starting regular opioids; reverse respiratory depression with Naloxone 0.4 mg IV.",
  },
];

interface NhlsRefItem {
  analyte: string;
  panel: "fbc_coag" | "ue_renal" | "lft" | "abg_met" | "csf_fluids";
  normalRange: string;
  criticalFlag?: string;
  clinicalNote: string;
}

const NHLS_SI_RANGES: NhlsRefItem[] = [
  { analyte: "Haemoglobin (Hb)", panel: "fbc_coag", normalRange: "M: 13.0–17.0 g/dL · F: 12.0–15.0 g/dL", criticalFlag: "< 7.0 g/dL", clinicalNote: "SA transfusion trigger typically <7 g/dL (or <8 g/dL in ACS/symptomatic)." },
  { analyte: "White Cell Count (WCC)", panel: "fbc_coag", normalRange: "4.0–11.0 × 10⁹/L", criticalFlag: "< 1.0 or > 50 × 10⁹/L", clinicalNote: "Neutropenic sepsis emergency if ANC < 0.5 × 10⁹/L + temp ≥ 38°C." },
  { analyte: "Platelets", panel: "fbc_coag", normalRange: "150–450 × 10⁹/L", criticalFlag: "< 20 × 10⁹/L", clinicalNote: "LP generally requires platelets > 50 × 10⁹/L; check clotting before invasive lines." },
  { analyte: "INR / PT", panel: "fbc_coag", normalRange: "0.9–1.2 (Warfarin VTE/AF: 2.0–3.0)", criticalFlag: "> 5.0", clinicalNote: "Mechanical mitral valve target usually 2.5–3.5." },
  { analyte: "Sodium (Na⁺)", panel: "ue_renal", normalRange: "136–145 mmol/L", criticalFlag: "< 120 or > 160 mmol/L", clinicalNote: "Never correct chronic hyponatraemia/hypernatraemia > 8–10 mmol/L per 24h (ODS/cerebral oedema risk)." },
  { analyte: "Potassium (K⁺)", panel: "ue_renal", normalRange: "3.5–5.1 mmol/L", criticalFlag: "< 2.5 or > 6.5 mmol/L", clinicalNote: "ECG immediately if K⁺ ≥ 6.0 (peaked T waves, wide QRS) -> Calcium Gluconate 10% IV stat!" },
  { analyte: "Urea", panel: "ue_renal", normalRange: "2.1–7.1 mmol/L", criticalFlag: "> 30 mmol/L (uraemia)", clinicalNote: "Urea > 7 mmol/L scores +1 in CURB-65 pneumonia severity." },
  { analyte: "Creatinine", panel: "ue_renal", normalRange: "M: 64–104 µmol/L · F: 49–90 µmol/L", criticalFlag: "AKI rise ≥ 26.5 µmol/L in 48h", clinicalNote: "Use SI µmol/L in SA labs (divide by 88.4 to convert to mg/dL)." },
  { analyte: "Calcium (Corrected)", panel: "ue_renal", normalRange: "2.15–2.55 mmol/L", criticalFlag: "< 1.80 or > 3.20 mmol/L", clinicalNote: "Corrected Ca = Measured Ca + 0.02 × (40 − Albumin g/L)." },
  { analyte: "Magnesium (Mg²⁺)", panel: "ue_renal", normalRange: "0.63–1.05 mmol/L", criticalFlag: "< 0.40 mmol/L", clinicalNote: "Low Mg²⁺ prevents correction of refractory hypokalaemia & hypocalcaemia." },
  { analyte: "Phosphate (PO₄³⁻)", panel: "ue_renal", normalRange: "0.78–1.42 mmol/L", criticalFlag: "< 0.32 mmol/L", clinicalNote: "Monitor closely in refeeding syndrome, DKA recovery, and CKD-MBD." },
  { analyte: "ALT / AST", panel: "lft", normalRange: "ALT < 40 U/L · AST < 40 U/L", criticalFlag: "> 1000 U/L", clinicalNote: "AST:ALT > 2:1 classic for alcoholic hepatitis; >1000 U/L suggests ischaemia, paracetamol, or viral hepatitis." },
  { analyte: "ALP / GGT", panel: "lft", normalRange: "ALP 40–129 U/L · GGT < 60 U/L", clinicalNote: "Elevated ALP + GGT confirms hepatobiliary (cholestatic) source rather than bone." },
  { analyte: "Total Bilirubin", panel: "lft", normalRange: "5–21 µmol/L", clinicalNote: "Clinical jaundice usually visible once total bilirubin > 40–50 µmol/L." },
  { analyte: "Albumin", panel: "lft", normalRange: "35–52 g/L", clinicalNote: "Essential for SAAG calculation and correcting serum calcium." },
  { analyte: "ABG pH", panel: "abg_met", normalRange: "7.35–7.45", criticalFlag: "< 7.20 or > 7.60", clinicalNote: "Always pair with PaCO₂, HCO₃⁻, Lactate, and Anion Gap [Na⁺ − (Cl⁻ + HCO₃⁻), normal 8–12]." },
  { analyte: "ABG PaCO₂ & PaO₂", panel: "abg_met", normalRange: "PaCO₂ 4.7–6.0 kPa · PaO₂ 10.5–13.5 kPa", criticalFlag: "PaO₂ < 8.0 kPa (Resp Failure)", clinicalNote: "NHLS uses kPa (multiply kPa × 7.5 for mmHg). Type 2 RF = PaO₂ < 8 kPa + PaCO₂ > 6 kPa." },
  { analyte: "ABG HCO₃⁻ & Lactate", panel: "abg_met", normalRange: "HCO₃⁻ 22–26 mmol/L · Lactate 0.5–2.2 mmol/L", criticalFlag: "Lactate ≥ 4.0 mmol/L", clinicalNote: "Lactate ≥ 2 mmol/L flags tissue hypoperfusion/sepsis; < 15 mmol/L HCO₃⁻ supports DKA." },
  { analyte: "Fasting / Random Glucose", panel: "abg_met", normalRange: "Fasting 3.9–5.5 mmol/L · 2h OGTT < 7.8", criticalFlag: "< 3.0 or > 20 mmol/L", clinicalNote: "DM diagnosis: Fasting ≥ 7.0 mmol/L, Random/2h OGTT ≥ 11.1 mmol/L, or HbA1c ≥ 6.5%." },
  { analyte: "CSF Profile (Adult Normal)", panel: "csf_fluids", normalRange: "Prot 0.15–0.45 g/L · Gluc ≥ 60% serum · WCC < 5 lymph/µL", criticalFlag: "Bacterial: PMNs, High Prot, Gluc < 40%", clinicalNote: "TB Meningitis: Lymphocyte-predominant, very high protein (>1 g/L), low glucose, raised ADA; always send CrAg if HIV+." },
  { analyte: "Light's Criteria (Pleural Exudate)", panel: "csf_fluids", normalRange: "Exudate if ≥1: Pleural:Serum Prot > 0.5 · LDH > 0.6 · Pleural LDH > 2/3 ULN", clinicalNote: "SA exudate classic = TB pleural effusion (ADA > 30–40 U/L, lymphocytic) vs parapneumonic vs malignancy." },
  { analyte: "SAAG (Ascitic Fluid Gradient)", panel: "csf_fluids", normalRange: "Serum Albumin − Ascitic Albumin ≥ 11 g/L = Portal HTN", clinicalNote: "SAAG ≥ 11 g/L: cirrhosis, heart failure, Budd-Chiari. SAAG < 11 g/L: TB peritonitis, peritoneal carcinomatosis." },
];

type WardTab = "procedures" | "bedside" | "sbar" | "encounters" | "fatigue" | "calculators" | "formulary" | "research";
type CalcTool = "paeds" | "renal" | "wells" | "curb65";

export const WardLogView: React.FC<WardLogProps> = ({
  profile,
  procedures,
  encounters,
  shifts,
  savedArticles,
  onSaveProcedures,
  onSaveEncounters,
  onSaveShifts,
  onSaveArticles,
  onAddSourceToNotebook,
  onSaveCardsToRecall,
  bedsideBoard: syncedBedsideBoard,
  onSaveBedsideBoard,
  onAddTaskToPlanner,
  jumpToFormulary,
}) => {
  const [activeTab, setActiveTab] = useState<WardTab>("procedures");

  // Bedside Round Job Board State
  const [localBedsideBoard, setLocalBedsideBoard] = useState<BedsidePatientCard[]>(() => {
    try {
      const raw = localStorage.getItem(BEDSIDE_STORAGE_KEY);
      if (!raw) return DEFAULT_BEDSIDE_BOARD;
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_BEDSIDE_BOARD;
    } catch {
      return DEFAULT_BEDSIDE_BOARD;
    }
  });
  const bedsideBoard = syncedBedsideBoard ?? localBedsideBoard;
  const updateBedsideBoard = (
    updater: (prev: BedsidePatientCard[]) => BedsidePatientCard[]
  ) => {
    const next = updater(bedsideBoard);
    if (onSaveBedsideBoard) {
      onSaveBedsideBoard(next);
    } else {
      setLocalBedsideBoard(next);
    }
  };
  const [newBedCode, setNewBedCode] = useState("");
  const [newBedDx, setNewBedDx] = useState("");
  const [newBedAcuity, setNewBedAcuity] = useState<"Stable" | "Watch" | "Urgent">("Watch");
  const [newBedJob, setNewBedJob] = useState("");
  const [jobDrafts, setJobDrafts] = useState<Record<string, string>>({});

  useEffect(() => {
    if (onSaveBedsideBoard) return;
    try {
      localStorage.setItem(BEDSIDE_STORAGE_KEY, JSON.stringify(bedsideBoard));
    } catch {
      // ignore storage errors
    }
  }, [bedsideBoard, onSaveBedsideBoard]);

  // Procedure Logbook Filters & Modal
  const [procSearch, setProcSearch] = useState("");
  const [procFilter, setProcFilter] = useState<"all" | "signed" | "pending">("all");
  const [showProcModal, setShowProcModal] = useState(false);
  const [procName, setProcName] = useState(PROCEDURE_TARGETS[0].name);
  const [procHospNo, setProcHospNo] = useState("");
  const [procHospital, setProcHospital] = useState("Groote Schuur Hospital (GSH)");
  const [procSupervisor, setProcSupervisor] = useState("");
  const [procNotes, setProcNotes] = useState("");

  // Patient Encounters & Quick-Capture Pearl State
  const [quickPearlText, setQuickPearlText] = useState("");
  const [quickPearlSystem, setQuickPearlSystem] = useState<BodySystemId>("all");
const [isDictating, setIsDictating] = useState(false);
  const recognitionRef = useRef<any>(null);
  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        /* ignore */
      }
    };
  }, []);
  const [encSearch, setEncSearch] = useState("");
  const [showEncModal, setShowEncModal] = useState(false);
  const [encChief, setEncChief] = useState("");
  const [encDx, setEncDx] = useState("");
  const [encWard, setEncWard] = useState("Medical Ward");
  const [encStg, setEncStg] = useState("");
  const [encPearl, setEncPearl] = useState("");
  const [encSystem, setEncSystem] = useState<BodySystemId>("all");
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Fatigue Calculator State
  const [shiftWard, setShiftWard] = useState("Medical Call / Casualty");
  const [shiftHours, setShiftHours] = useState<number>(24);
  const [consecutiveShifts, setConsecutiveShifts] = useState<number>(2);
  const [sleepHoursGotten, setSleepHoursGotten] = useState<number>(4);

  // Live Medical Search & Offline Library State
  const [searchQuery, setSearchQuery] = useState("");
  const [searchEngine, setSearchEngine] = useState<"europepmc" | "wikipedia">("europepmc");
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searchResults, setSearchResults] = useState<SavedResearchItem[]>([]);
  const [researchSubTab, setResearchSubTab] = useState<"search" | "offline">("search");

  // Offline SA STG Drug Formulary, NHLS SI & SA Clinical Lexicon Reference State
  const [formularySubTab, setFormularySubTab] = useState<"drugs" | "nhls" | "lexicon">("drugs");
  const [formularySearch, setFormularySearch] = useState("");
  const [drugCatFilter, setDrugCatFilter] = useState<"all" | SaDrugEntry["category"]>("all");
  const [nhlsPanelFilter, setNhlsPanelFilter] = useState<"all" | NhlsRefItem["panel"]>("all");
  const [lexiconCatFilter, setLexiconCatFilter] = useState<"all" | SaLexiconCategory>("all");

  useEffect(() => {
    if (!jumpToFormulary) return;
    setActiveTab("formulary");
    setFormularySubTab(jumpToFormulary.subTab);
    setFormularySearch(jumpToFormulary.search);
    setLexiconCatFilter("all");
  }, [jumpToFormulary]);

  // Printable Consultant Sign-Off Portfolio State
  const [showPortfolioPrint, setShowPortfolioPrint] = useState(false);
  const [portfolioHospitalFilter, setPortfolioHospitalFilter] = useState<string>("all");
  const [portfolioIncludeEncounters, setPortfolioIncludeEncounters] = useState<boolean>(true);
  const [portfolioPopiaSafe, setPortfolioPopiaSafe] = useState<boolean>(false);
  const [portfolioRotationTitle, setPortfolioRotationTitle] = useState<string>("MBChB Clinical Clerkship Portfolio");

  // Offline Clinical Calculators & Paeds Dosing State
  const [activeCalc, setActiveCalc] = useState<CalcTool>("paeds");
  const [paedsWeightKg, setPaedsWeightKg] = useState<number>(14);
  const [paedsAgeYears, setPaedsAgeYears] = useState<number>(3);
  const [renalAge, setRenalAge] = useState<number>(58);
  const [renalWeight, setRenalWeight] = useState<number>(72);
  const [renalSex, setRenalSex] = useState<"male" | "female">("female");
  const [renalUnit, setRenalUnit] = useState<"umol" | "mgdl">("umol");
  const [renalCreatVal, setRenalCreatVal] = useState<number>(115);
  const [wellsFlags, setWellsFlags] = useState<{
    dvtSigns: boolean;
    peLikely: boolean;
    hrOver100: boolean;
    immobOrSurgery: boolean;
    prevPeDvt: boolean;
    haemoptysis: boolean;
    malignancy: boolean;
  }>({
    dvtSigns: false,
    peLikely: true,
    hrOver100: true,
    immobOrSurgery: false,
    prevPeDvt: false,
    haemoptysis: false,
    malignancy: false,
  });
  const [curbFlags, setCurbFlags] = useState<{
    confusion: boolean;
    ureaOver7: boolean;
    rr30Plus: boolean;
    lowBp: boolean;
    age65Plus: boolean;
  }>({
    confusion: false,
    ureaOver7: false,
    rr30Plus: false,
    lowBp: false,
    age65Plus: false,
  });

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg(null), 3200);
  };

  // SBAR Clinical Handover Generator State
  const SBAR_TEMPLATES = [
    {
      title: "Acute Hypoxic Deterioration (CAP)",
      urgency: "Urgent / Deteriorating" as const,
      resus: "Full Code" as const,
      situation:
        "Calling from Med Ward C3 regarding acute desaturation and respiratory distress in Bed 04, down from 94% to 84% on room air over the last 30 minutes.",
      background:
        "Admitted 36 hours ago with Severe CAP (CURB-65 = 3) and Stage 1 AKI. Comorbidities: T2DM and RVD on TLD. Currently receiving IV Ceftriaxone 1g daily and IV crystalloids.",
      vitals: { bp: "102/64", hr: "118", rr: "32", spo2: "88% on 4L NP", temp: "38.7°C", gcs: "14/15 (mildly confused)" },
      assessment:
        "Right lower zone bronchial breathing with coarse crackles. ABG shows pH 7.30, PaO2 54 mmHg, PaCO2 46, Lactate 2.4. Suspect worsening consolidation and respiratory exhaustion.",
      recommendation:
        "Immediate registrar bedside review. Placed on 40% Venturi mask. Request urgent portable CXR and discuss HFNC / ICU high-care transfer.",
    },
    {
      title: "Post-Op Surgical Sepsis / Peritonitis",
      urgency: "Critical Escalation" as const,
      resus: "Full Code" as const,
      situation:
        "Post-op Day 2 open appendicectomy in Bed 11 with new severe tachycardia, localized rebound tenderness, and fever of 39.2°C.",
      background:
        "Perforated appendicitis with local peritonitis. Currently receiving IV Cefotaxime + Metronidazole.",
      vitals: { bp: "88/50", hr: "134", rr: "26", spo2: "95% room air", temp: "39.2°C", gcs: "15/15" },
      assessment:
        "Tender distended abdomen with involuntary guarding. Oliguria (15 mL/h last 2 hours). Sepsis induced shock with suspected pelvic collection or anastomotic leak.",
      recommendation:
        "Urgent surgical registrar bedside review. Initiated Sepsis-6: 1L Ringer's Lactate bolus, blood cultures drawn, repeat lactate, and urgent abdominal CT with IV contrast.",
    },
    {
      title: "Night Call Routine Cross-Cover Handover",
      urgency: "Routine Ward Round" as const,
      resus: "Full Code" as const,
      situation:
        "Routine night call cross-cover briefing for Med Ward G16 (28 beds). 3 patients require active monitoring overnight.",
      background:
        "Bed 07 (DKA on sliding scale), Bed 14 (GI bleed post-endoscopy), Bed 22 (New NSTEMI awaiting morning transfer).",
      vitals: { bp: "128/76", hr: "78", rr: "16", spo2: "98% room air", temp: "36.8°C", gcs: "15/15" },
      assessment:
        "All 3 patients currently hemodynamically stable. Bed 07 blood ketones down to 1.1 mmol/L; Bed 14 Hb stable at 8.9 g/dL.",
      recommendation:
        "Chase midnight POC glucose and blood gas for Bed 07; check morning fasting FBC for Bed 14; call day team at 07:30 handoff.",
    },
    {
      title: "Severe Hyperkalemia (K+ > 6.8 mmol/L)",
      urgency: "Critical Escalation" as const,
      resus: "Full Code" as const,
      situation:
        "Emergency callback from NHLS lab: Bed 09 has critical serum potassium of 7.1 mmol/L and serum creatinine of 420 µmol/L.",
      background:
        "Known end-stage renal disease on maintenance hemodialysis, missed last dialysis session 2 days ago.",
      vitals: { bp: "146/92", hr: "52", rr: "20", spo2: "97% room air", temp: "36.5°C", gcs: "15/15" },
      assessment:
        "ECG shows peaked tall T waves, PR prolongation, and loss of P wave amplitude. Imminent risk of ventricular fibrillation.",
      recommendation:
        "Initiating emergency C-BIG-K-DROP protocol: 10% Calcium Gluconate 10 mL IV over 5 min stat, followed by Actrapid 10U in 50 mL 50% Dextrose and urgent Nephrology contact for emergency hemodialysis.",
    },
  ];

  const [sbarPatientRef, setSbarPatientRef] = useState<string>("Med Ward C3 · Bed 04 - 58yo M");
  const [sbarResusStatus, setSbarResusStatus] = useState<"Full Code" | "DNAR" | "Palliative">("Full Code");
  const [sbarUrgency, setSbarUrgency] = useState<"Routine Ward Round" | "Urgent / Deteriorating" | "Critical Escalation">(
    "Urgent / Deteriorating"
  );
  const [sbarSituation, setSbarSituation] = useState<string>(
    "Calling from Med Ward C3 regarding acute desaturation and respiratory distress in Bed 04, down from 94% to 84% on room air over the last 30 minutes."
  );
  const [sbarBackground, setSbarBackground] = useState<string>(
    "Admitted 36 hours ago with Severe CAP (CURB-65 = 3) and Stage 1 AKI. Comorbidities: T2DM and RVD on TLD. Currently receiving IV Ceftriaxone 1g daily and IV crystalloids."
  );
  const [sbarVitalsBp, setSbarVitalsBp] = useState<string>("102/64");
  const [sbarVitalsHr, setSbarVitalsHr] = useState<string>("118");
  const [sbarVitalsRr, setSbarVitalsRr] = useState<string>("32");
  const [sbarVitalsSpo2, setSbarVitalsSpo2] = useState<string>("88% on 4L NP");
  const [sbarVitalsTemp, setSbarVitalsTemp] = useState<string>("38.7°C");
  const [sbarVitalsGcs, setSbarVitalsGcs] = useState<string>("14/15");
  const [sbarAssessment, setSbarAssessment] = useState<string>(
    "Right lower zone bronchial breathing with coarse crackles. ABG shows pH 7.30, PaO2 54 mmHg, PaCO2 46, Lactate 2.4. Suspect worsening consolidation and respiratory exhaustion."
  );
  const [sbarRecommendation, setSbarRecommendation] = useState<string>(
    "Immediate registrar bedside review. Placed on 40% Venturi mask. Request urgent portable CXR and discuss HFNC / ICU high-care transfer."
  );
  const [sbarCopied, setSbarCopied] = useState<boolean>(false);
  const [sbarSpeaking, setSbarSpeaking] = useState<boolean>(false);

  const generatedSbarScript = useMemo(() => {
    return (
      `=== SBAR CLINICAL HANDOVER REPORT ===\n` +
      `PATIENT: ${sbarPatientRef} | STATUS: ${sbarResusStatus} | PRIORITY: ${sbarUrgency}\n\n` +
      `[S - SITUATION]\n${sbarSituation}\n\n` +
      `[B - BACKGROUND]\n${sbarBackground}\n\n` +
      `[A - ASSESSMENT]\n` +
      `Vitals: BP ${sbarVitalsBp} mmHg · HR ${sbarVitalsHr} bpm · RR ${sbarVitalsRr} bpm · SpO2 ${sbarVitalsSpo2} · Temp ${sbarVitalsTemp} · GCS ${sbarVitalsGcs}\n` +
      `Impression: ${sbarAssessment}\n\n` +
      `[R - RECOMMENDATION & ACTIONS REQUESTED]\n${sbarRecommendation}`
    );
  }, [
    sbarPatientRef,
    sbarResusStatus,
    sbarUrgency,
    sbarSituation,
    sbarBackground,
    sbarVitalsBp,
    sbarVitalsHr,
    sbarVitalsRr,
    sbarVitalsSpo2,
    sbarVitalsTemp,
    sbarVitalsGcs,
    sbarAssessment,
    sbarRecommendation,
  ]);

  const sbarPhiFindings = useMemo(
    () =>
      detectPotentialPhi(
        [sbarPatientRef, sbarSituation, sbarBackground, sbarAssessment, sbarRecommendation].join("\n")
      ),
    [sbarPatientRef, sbarSituation, sbarBackground, sbarAssessment, sbarRecommendation]
  );

  const handleScrubSbarPhi = () => {
    setSbarPatientRef((prev) => scrubPhiText(prev));
    setSbarSituation((prev) => scrubPhiText(prev));
    setSbarBackground((prev) => scrubPhiText(prev));
    setSbarAssessment((prev) => scrubPhiText(prev));
    setSbarRecommendation((prev) => scrubPhiText(prev));
    showToast("POPIA / HIPAA check complete: patient identifiers scrubbed.");
  };

  const handleCopySbarScript = async () => {
    try {
      await navigator.clipboard.writeText(generatedSbarScript);
      setSbarCopied(true);
      showToast(
        sbarPhiFindings.length > 0
          ? "Copied SBAR script (note: identifiers detected — consider scrubbing before sharing externally)."
          : "Copied SBAR Handover script to clipboard!"
      );
      window.setTimeout(() => setSbarCopied(false), 2400);
    } catch {}
  };

  const handleToggleSbarSpeech = (script: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      showToast("Speech synthesis not supported in this browser.");
      return;
    }
    if (sbarSpeaking) {
      window.speechSynthesis.cancel();
      setSbarSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(script);
    utterance.rate = 1.0;
    utterance.pitch = 1.0;
    utterance.onend = () => setSbarSpeaking(false);
    utterance.onerror = () => setSbarSpeaking(false);
    setSbarSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  const handleImportFromBedside = (card: BedsidePatientCard) => {
    setSbarPatientRef(`${card.bedCode} — ${card.workingDx}`);
    setSbarSituation(
      `Calling regarding patient in ${card.bedCode} with working diagnosis of ${card.workingDx}. Priority: ${card.acuity}.`
    );
    setSbarBackground(
      `Current ward notes: ${card.notes || "Admitted under internal medicine / surgery"}. Active round jobs: ${card.jobs.map((j) => j.text).join("; ")}.`
    );
    setSbarRecommendation(
      `Requesting team review for ${card.bedCode}. Outstanding actions: ${
        card.jobs.filter((j) => !j.done).map((j) => j.text).join(", ") || "continue routine management"
      }.`
    );
    showToast(`Loaded "${card.bedCode}" into SBAR Handover`);
  };

  const handleLoadSbarTemplate = (tmpl: (typeof SBAR_TEMPLATES)[0]) => {
    setSbarUrgency(tmpl.urgency);
    setSbarResusStatus(tmpl.resus);
    setSbarSituation(tmpl.situation);
    setSbarBackground(tmpl.background);
    setSbarVitalsBp(tmpl.vitals.bp);
    setSbarVitalsHr(tmpl.vitals.hr);
    setSbarVitalsRr(tmpl.vitals.rr);
    setSbarVitalsSpo2(tmpl.vitals.spo2);
    setSbarVitalsTemp(tmpl.vitals.temp);
    setSbarVitalsGcs(tmpl.vitals.gcs);
    setSbarAssessment(tmpl.assessment);
    setSbarRecommendation(tmpl.recommendation);
    showToast(`Loaded template: "${tmpl.title}"`);
  };

  const handlePromoteSbarToEncounter = () => {
    const newEnc: PatientEncounter = {
      id: "enc-" + Date.now(),
      chiefComplaint: sbarSituation.slice(0, 120),
      diagnosis: sbarPatientRef,
      wardOrDept: "Ward Handover / SBAR",
      stgManagement: sbarRecommendation,
      date: new Date().toISOString().split("T")[0],
      pearl: `SBAR Handover Pearl: ${sbarAssessment.slice(0, 160)}`,
      systemTag: "respiratory",
    };
    onSaveEncounters([newEnc, ...encounters]);
    showToast("Promoted SBAR Handover into Clinical Encounters log!");
  };

  // =========================================================================
  // 1. PROCEDURE HANDLERS & CSV PORTFOLIO EXPORT
  // =========================================================================
  const filteredProcedures = useMemo(() => {
    return procedures.filter((p) => {
      if (procFilter === "signed" && !p.signedOff) return false;
      if (procFilter === "pending" && p.signedOff) return false;
      if (!procSearch.trim()) return true;
      const q = procSearch.toLowerCase();
      return (
        p.procedureName.toLowerCase().includes(q) ||
        p.hospital.toLowerCase().includes(q) ||
        p.supervisor.toLowerCase().includes(q) ||
        p.patientHospitalNo.toLowerCase().includes(q)
      );
    });
  }, [procedures, procFilter, procSearch]);

  const handleAddProcedure = (e: React.FormEvent) => {
    e.preventDefault();
    if (!procHospNo.trim()) return;
    const newItem: ProcedureItem = {
      id: `proc-${Date.now()}`,
      procedureName: procName,
      patientHospitalNo: procHospNo.trim(),
      date: new Date().toISOString().split("T")[0],
      hospital: procHospital.trim() || "Groote Schuur Hospital",
      supervisor: procSupervisor.trim() || "Attending Physician",
      signedOff: false,
      notes: procNotes.trim(),
    };
    onSaveProcedures([newItem, ...procedures]);
    setProcHospNo("");
    setProcSupervisor("");
    setProcNotes("");
    setShowProcModal(false);
    showToast("Procedure logged to portfolio");
  };

  const handleExportProceduresCsv = () => {
    const header = ["Date", "Procedure", "Folder ID", "Hospital", "Supervisor", "Status", "Notes"];
    const rows = procedures.map((p) => [
      p.date,
      `"${p.procedureName.replace(/"/g, '""')}"`,
      `"${p.patientHospitalNo.replace(/"/g, '""')}"`,
      `"${p.hospital.replace(/"/g, '""')}"`,
      `"${p.supervisor.replace(/"/g, '""')}"`,
      p.signedOff ? "Signed Off" : "Pending Signature",
      `"${(p.notes || "").replace(/"/g, '""')}"`,
    ]);
    const csv = [header.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `Meridian_WardLog_${(profile.preferredName || "Student").replace(/\s+/g, "_")}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 5000);
    showToast("Portfolio CSV exported");
  };

  // =========================================================================
  // 2. ENCOUNTERS & VOICE PEARL CAPTURE
  // =========================================================================
  const filteredEncounters = useMemo(() => {
    if (!encSearch.trim()) return encounters;
    const q = encSearch.toLowerCase();
    return encounters.filter(
      (e) =>
        e.diagnosis.toLowerCase().includes(q) ||
        e.chiefComplaint.toLowerCase().includes(q) ||
        e.pearl.toLowerCase().includes(q) ||
        e.wardOrDept.toLowerCase().includes(q)
    );
  }, [encounters, encSearch]);

const handleVoiceDictatePearl = () => {
    if (isDictating && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        /* ignore */
      }
      setIsDictating(false);
      return;
    }
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      showToast("Voice dictation not supported in this browser — type your pearl directly.");
      return;
    }
    const recognition = new SpeechRecognition();
    recognitionRef.current = recognition;
    recognition.lang = "en-ZA";
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.onstart = () => setIsDictating(true);
    recognition.onend = () => {
      setIsDictating(false);
      recognitionRef.current = null;
    };
    recognition.onerror = () => {
      setIsDictating(false);
      recognitionRef.current = null;
    };
    recognition.onresult = (event: any) => {
      const transcript = event.results?.[0]?.[0]?.transcript || "";
      if (transcript) {
        setQuickPearlText((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
    };
    recognition.start();
  };

  const handleSaveQuickPearl = (sendToNotebook: boolean) => {
    if (!quickPearlText.trim()) return;
    const clean = quickPearlText.trim();
    const newItem: PatientEncounter = {
      id: `enc-${Date.now()}`,
      chiefComplaint: "Ward Round Quick-Capture Pearl",
      diagnosis: clean.length > 65 ? `${clean.slice(0, 62)}...` : clean,
      wardOrDept: "Ward Round",
      stgManagement: "Captured during clinical round — verify against SA STG/EML.",
      date: new Date().toISOString().split("T")[0],
      pearl: clean,
      systemTag: quickPearlSystem,
      sentToNotebook: sendToNotebook && Boolean(onAddSourceToNotebook),
    };
    onSaveEncounters([newItem, ...encounters]);
    if (sendToNotebook && onAddSourceToNotebook) {
      onAddSourceToNotebook({
        title: `Ward Pearl (${newItem.date}): ${newItem.diagnosis.slice(0, 42)}`,
        kind: "case_excerpt",
        systemTag: quickPearlSystem,
        selected: true,
        content: `Captured Ward-Round Clinical Pearl (${newItem.date})\n\n${clean}`,
      });
      showToast("Pearl saved to WardLog & added to Study Notebook");
    } else {
      showToast("Ward pearl saved to Encounter Journal");
    }
    setQuickPearlText("");
  };

  const handleAddEncounter = (e: React.FormEvent) => {
    e.preventDefault();
    if (!encChief.trim() || !encDx.trim()) return;
    const newItem: PatientEncounter = {
      id: `enc-${Date.now()}`,
      chiefComplaint: encChief.trim(),
      diagnosis: encDx.trim(),
      wardOrDept: encWard.trim() || "Medical Ward",
      stgManagement: encStg.trim() || "Manage per SA STG/EML.",
      date: new Date().toISOString().split("T")[0],
      pearl: encPearl.trim(),
      systemTag: encSystem,
    };
    onSaveEncounters([newItem, ...encounters]);
    setEncChief("");
    setEncDx("");
    setEncStg("");
    setEncPearl("");
    setShowEncModal(false);
    showToast("Patient encounter saved");
  };

  const handleSendEncounterToNotebook = (enc: PatientEncounter) => {
    if (!onAddSourceToNotebook) return;
    onAddSourceToNotebook({
      title: `Ward Case: ${enc.diagnosis.slice(0, 45)}`,
      kind: "case_excerpt",
      systemTag: enc.systemTag || "all",
      selected: true,
      content: `Clinical Encounter (${enc.date} · ${enc.wardOrDept})\n\nPresentation: ${enc.chiefComplaint}\nDiagnosis: ${enc.diagnosis}\nSA STG Management: ${enc.stgManagement}\nClinical Pearl: ${enc.pearl || "N/A"}`,
    });
    onSaveEncounters(
      encounters.map((item) => (item.id === enc.id ? { ...item, sentToNotebook: true } : item))
    );
    showToast("Case sent to Study Notebook sources");
  };

  const handleSendEncounterToRecall = (enc: PatientEncounter) => {
    if (!onSaveCardsToRecall) return;
    onSaveCardsToRecall("Ward Pearls & Encounters", enc.wardOrDept || "Clinical Clerkship", [
      {
        front: `${enc.diagnosis} — Presentation: ${enc.chiefComplaint}. What is the key SA STG management or bedside pearl?`,
        back: `${enc.stgManagement}${enc.pearl ? `\n\nClinical Pearl: ${enc.pearl}` : ""}`,
        clinicalPearl: enc.pearl || enc.stgManagement,
        highYieldTag: enc.wardOrDept || "Ward Round",
      },
    ]);
    showToast("Flashcard saved to Active Recall (Ward Pearls deck)");
  };

  const handleAddBedsidePatient = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBedCode.trim() || !newBedDx.trim()) return;
    const item: BedsidePatientCard = {
      id: `bed-${Date.now()}`,
      bedCode: newBedCode.trim(),
      workingDx: newBedDx.trim(),
      acuity: newBedAcuity,
      notes: "",
      jobs: newBedJob.trim()
        ? [{ id: `job-${Date.now()}`, text: newBedJob.trim(), done: false }]
        : [],
      updatedAt: new Date().toISOString().split("T")[0],
    };
    updateBedsideBoard((prev) => [item, ...prev]);
    setNewBedCode("");
    setNewBedDx("");
    setNewBedJob("");
    showToast("Anonymized bedside slot added");
  };

  const handleToggleBedsideJob = (cardId: string, jobId: string) => {
    updateBedsideBoard((prev) =>
      prev.map((c) =>
        c.id === cardId
          ? {
              ...c,
              jobs: c.jobs.map((j) => (j.id === jobId ? { ...j, done: !j.done } : j)),
            }
          : c
      )
    );
  };

  const handleAddBedsideJob = (cardId: string) => {
    const draft = (jobDrafts[cardId] || "").trim();
    if (!draft) return;
    updateBedsideBoard((prev) =>
      prev.map((c) =>
        c.id === cardId
          ? {
              ...c,
              jobs: [...c.jobs, { id: `job-${Date.now()}`, text: draft, done: false }],
            }
          : c
      )
    );
    setJobDrafts((prev) => ({ ...prev, [cardId]: "" }));
  };

  const handlePromoteBedsideToEncounter = (card: BedsidePatientCard) => {
    const jobSummary = card.jobs.map((j) => `${j.done ? "[Done]" : "[Pending]"} ${j.text}`).join("; ");
    const newEnc: PatientEncounter = {
      id: `enc-${Date.now()}`,
      chiefComplaint: `Ward round (${card.bedCode}) · Acuity: ${card.acuity}`,
      diagnosis: card.workingDx,
      wardOrDept: card.bedCode.split("·")[0]?.trim() || "Ward Round",
      stgManagement: card.notes || jobSummary || "Verify against SA STG/EML.",
      date: new Date().toISOString().split("T")[0],
      pearl: jobSummary ? `Round tasks: ${jobSummary}` : card.notes,
      systemTag: "all",
    };
    onSaveEncounters([newEnc, ...encounters]);
    showToast("Logged to Encounters & Pearls");
  };

  // =========================================================================
  // 3. FATIGUE & SHIFT TRACKER
  // =========================================================================
  const fatigueScore = Math.min(
    100,
    Math.max(
      0,
      Math.round((shiftHours / 12) * 24 + consecutiveShifts * 12 + Math.max(0, 9 - sleepHoursGotten) * 6)
    )
  );
  const recommendedRecoverySleep = Math.max(8, Math.min(12, Math.round(8 + (shiftHours - 12) * 0.15 + Math.max(0, 7 - sleepHoursGotten) * 0.5)));

  const totalHoursLast7 = useMemo(
    () => shifts.slice(0, 7).reduce((acc, s) => acc + (s.shiftHours || 0), 0),
    [shifts]
  );

  const handleLogShift = () => {
    const entry: ShiftEntry = {
      id: `shift-${Date.now()}`,
      date: new Date().toISOString().split("T")[0],
      ward: shiftWard.trim() || "Hospital Shift",
      shiftHours,
      sleepHours: sleepHoursGotten,
      fatigueIndex: fatigueScore,
    };
    onSaveShifts([entry, ...shifts]);
    showToast("Shift logged to duty tracker");
  };

  // =========================================================================
  // 4. MEDICAL SEARCH ENGINE (EUROPE PMC / PUBMED & WIKIPEDIA) + OFFLINE
  // =========================================================================
  const executeMedicalSearch = async (queryOverride?: string) => {
    const q = (queryOverride ?? searchQuery).trim();
    if (!q) return;
    if (!navigator.onLine) {
      setSearchError("You are currently offline. Switch to the Offline Library tab to read your saved papers and SA STG emergency packs.");
      return;
    }

    setSearchLoading(true);
    setSearchError(null);
    setResearchSubTab("search");

    try {
      if (searchEngine === "europepmc") {
        const res = await fetch(
          `https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=${encodeURIComponent(
            q
          )}&format=json&resultType=core&pageSize=8`
        );
        if (!res.ok) throw new Error("Unable to reach Europe PMC / PubMed index.");
        const data = await res.json();
        const items = (data?.resultList?.result || []) as any[];
        const mapped: SavedResearchItem[] = items.map((r, idx) => ({
          id: `epmc-${r.id || r.pmid || idx}-${Date.now()}`,
          title: r.title || "Untitled Article",
          source: r.journalTitle || r.source || "PubMed / Europe PMC",
          year: r.pubYear ? String(r.pubYear) : "Recent",
          authors: r.authorString || "Medical Literature",
          abstract: r.abstractText
            ? String(r.abstractText).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()
            : "Abstract unavailable in preview. Open full record or search another clinical query.",
          url: r.pmid
            ? `https://pubmed.ncbi.nlm.nih.gov/${r.pmid}/`
            : r.pmcid
            ? `https://europepmc.org/article/PMC/${r.pmcid}`
            : `https://europepmc.org/search?query=${encodeURIComponent(q)}`,
          savedAt: new Date().toISOString().split("T")[0],
        }));
        setSearchResults(mapped);
        if (mapped.length === 0) {
          setSearchError(`No peer-reviewed articles matched "${q}". Try broader clinical terms.`);
        }
      } else {
        const res = await fetch(
          `https://en.wikipedia.org/w/api.php?origin=*&action=query&list=search&srsearch=${encodeURIComponent(
            q
          )}&srlimit=8&format=json`
        );
        if (!res.ok) throw new Error("Unable to reach Wikipedia Medical reference.");
        const data = await res.json();
        const items = (data?.query?.search || []) as any[];
        const mapped: SavedResearchItem[] = items.map((r) => ({
          id: `wiki-${r.pageid}-${Date.now()}`,
          title: r.title,
          source: "Wikipedia Clinical Reference",
          year: "Live Encyclopedia",
          authors: "Medical Reference Summary",
          abstract: String(r.snippet || "").replace(/<[^>]+>/g, "") + "...",
          url: `https://en.wikipedia.org/wiki/${encodeURIComponent(r.title.replace(/ /g, "_"))}`,
          savedAt: new Date().toISOString().split("T")[0],
        }));
        setSearchResults(mapped);
        if (mapped.length === 0) {
          setSearchError(`No medical encyclopedia entries matched "${q}".`);
        }
      }
    } catch (err: any) {
      setSearchError(err?.message || "Search failed. Check your connection or switch to Offline Library.");
    } finally {
      setSearchLoading(false);
    }
  };

  const handleRunMedicalSearch = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    void executeMedicalSearch();
  };

  const isArticleSavedOffline = (title: string) =>
    savedArticles.some((a) => a.title.toLowerCase() === title.toLowerCase());

  const handleToggleSaveOffline = (item: SavedResearchItem) => {
    if (isArticleSavedOffline(item.title)) {
      onSaveArticles(savedArticles.filter((a) => a.title.toLowerCase() !== item.title.toLowerCase()));
      showToast("Removed from offline cache");
    } else {
      onSaveArticles([{ ...item, savedAt: new Date().toISOString().split("T")[0] }, ...savedArticles]);
      showToast("Saved for offline reading (plane / rural wards)");
    }
  };

  const handleSendArticleToNotebook = (item: SavedResearchItem) => {
    if (!onAddSourceToNotebook) return;
    onAddSourceToNotebook({
      title: `${item.title.slice(0, 50)} (${item.year})`,
      kind: "studio_saved",
      systemTag: "all",
      selected: true,
      content: `${item.title}\nSource: ${item.source} (${item.year})\nAuthors: ${item.authors}\n\n${item.abstract}`,
    });
    showToast("Article added to Study Notebook sources");
  };

  const combinedOfflineLibrary = useMemo(
    () => [...savedArticles, ...OFFLINE_EMERGENCY_PACKS],
    [savedArticles]
  );

  // Derived Offline Calculator Computations
  const paedsCalc = useMemo(() => {
    const w = Math.max(1, Math.min(120, Number(paedsWeightKg) || 1));
    const dayMaint =
      w <= 10 ? w * 100 : w <= 20 ? 1000 + (w - 10) * 50 : 1500 + (w - 20) * 20;
    const hrMaint = dayMaint / 24;
    return {
      weight: w,
      dayMaint: Math.round(dayMaint),
      hrMaint: hrMaint.toFixed(1),
      bolus20: Math.min(1000, Math.round(w * 20)),
      bolus10: Math.min(500, Math.round(w * 10)),
      dextrose10Ml: Math.min(250, Math.round(w * 2)),
      adrenalineArrestMg: Math.min(1, w * 0.01).toFixed(2),
      adrenalineArrestMl: Math.min(10, w * 0.1).toFixed(1),
      adrenalineAnaphyMg: Math.min(0.5, w * 0.01).toFixed(2),
      adrenalineAnaphyMl: Math.min(0.5, w * 0.01).toFixed(2),
      amiodaroneMg: Math.min(300, Math.round(w * 5)),
      defib4J: Math.min(200, Math.round(w * 4)),
      lorazepamMg: Math.min(4, w * 0.1).toFixed(2),
      ceftriaxoneMg: Math.min(2000, Math.round(w * 80)),
      ettUncuffed: paedsAgeYears >= 1 ? ((paedsAgeYears / 4) + 4).toFixed(1) : "3.5",
      ettCuffed: paedsAgeYears >= 1 ? ((paedsAgeYears / 4) + 3.5).toFixed(1) : "3.0",
    };
  }, [paedsWeightKg, paedsAgeYears]);

  const renalCalc = useMemo(() => {
    const age = Math.max(18, Math.min(110, Number(renalAge) || 18));
    const wt = Math.max(25, Math.min(250, Number(renalWeight) || 70));
    const rawCr =
      renalUnit === "umol"
        ? Math.max(15, Number(renalCreatVal) || 80)
        : Math.max(0.2, Number(renalCreatVal) || 1.0);
    const crMgDl = renalUnit === "umol" ? rawCr / 88.4 : rawCr;
    const crUmol = renalUnit === "umol" ? rawCr : rawCr * 88.4;

    const cg = Math.round(
      (((140 - age) * wt) / (72 * crMgDl)) * (renalSex === "female" ? 0.85 : 1)
    );
    const kappa = renalSex === "female" ? 0.7 : 0.9;
    const alpha = renalSex === "female" ? -0.241 : -0.302;
    const egfr = Math.round(
      142 *
        Math.pow(Math.min(crMgDl / kappa, 1), alpha) *
        Math.pow(Math.max(crMgDl / kappa, 1), -1.2) *
        Math.pow(0.9938, age) *
        (renalSex === "female" ? 1.012 : 1)
    );

    const stage =
      egfr >= 90
        ? "G1 (Normal / High)"
        : egfr >= 60
        ? "G2 (Mildly Decreased)"
        : egfr >= 45
        ? "G3a (Mild-Moderate)"
        : egfr >= 30
        ? "G3b (Moderate-Severe)"
        : egfr >= 15
        ? "G4 (Severely Decreased)"
        : "G5 (Kidney Failure)";

    return { crMgDl: crMgDl.toFixed(2), crUmol: Math.round(crUmol), cg, egfr, stage };
  }, [renalAge, renalWeight, renalSex, renalUnit, renalCreatVal]);

  const wellsScore = useMemo(() => {
    return (
      (wellsFlags.dvtSigns ? 3 : 0) +
      (wellsFlags.peLikely ? 3 : 0) +
      (wellsFlags.hrOver100 ? 1.5 : 0) +
      (wellsFlags.immobOrSurgery ? 1.5 : 0) +
      (wellsFlags.prevPeDvt ? 1.5 : 0) +
      (wellsFlags.haemoptysis ? 1 : 0) +
      (wellsFlags.malignancy ? 1 : 0)
    );
  }, [wellsFlags]);

  const curbScore = useMemo(() => {
    return (
      (curbFlags.confusion ? 1 : 0) +
      (curbFlags.ureaOver7 ? 1 : 0) +
      (curbFlags.rr30Plus ? 1 : 0) +
      (curbFlags.lowBp ? 1 : 0) +
      (curbFlags.age65Plus ? 1 : 0)
    );
  }, [curbFlags]);

  const uniqueHospitals = useMemo(() => {
    const set = new Set(procedures.map((p) => p.hospital).filter(Boolean));
    return Array.from(set);
  }, [procedures]);

  const printableProcedures = useMemo(() => {
    if (portfolioHospitalFilter === "all") return procedures;
    return procedures.filter((p) => p.hospital === portfolioHospitalFilter);
  }, [procedures, portfolioHospitalFilter]);

  const handleSendCalcToNotebook = (title: string, summary: string) => {
    if (!onAddSourceToNotebook) return;
    onAddSourceToNotebook({
      title,
      kind: "studio_saved",
      systemTag: "all",
      selected: true,
      content: summary,
    });
    showToast("Calculation summary saved to Study Notebook");
  };

  const filteredFormularyDrugs = useMemo(() => {
    const q = formularySearch.trim().toLowerCase();
    return SA_STG_FORMULARY.filter((d) => {
      if (drugCatFilter !== "all" && d.category !== drugCatFilter) return false;
      if (!q) return true;
      return (
        d.name.toLowerCase().includes(q) ||
        d.drugClass.toLowerCase().includes(q) ||
        d.adultDose.toLowerCase().includes(q) ||
        d.paedsDose.toLowerCase().includes(q) ||
        d.saPearl.toLowerCase().includes(q)
      );
    });
  }, [formularySearch, drugCatFilter]);

  const filteredNhlsRanges = useMemo(() => {
    const q = formularySearch.trim().toLowerCase();
    return NHLS_SI_RANGES.filter((r) => {
      if (nhlsPanelFilter !== "all" && r.panel !== nhlsPanelFilter) return false;
      if (!q) return true;
      return (
        r.analyte.toLowerCase().includes(q) ||
        r.normalRange.toLowerCase().includes(q) ||
        (r.criticalFlag || "").toLowerCase().includes(q) ||
        r.clinicalNote.toLowerCase().includes(q)
      );
    });
  }, [formularySearch, nhlsPanelFilter]);

  const filteredLexiconEntries = useMemo(() => {
    const q = formularySearch.trim().toLowerCase();
    return SA_CLINICAL_LEXICON.filter((item) => {
      if (lexiconCatFilter !== "all" && item.category !== lexiconCatFilter) return false;
      if (!q) return true;
      return (
        item.term.toLowerCase().includes(q) ||
        item.expansion.toLowerCase().includes(q) ||
        item.context.toLowerCase().includes(q) ||
        item.wardTip.toLowerCase().includes(q)
      );
    });
  }, [formularySearch, lexiconCatFilter]);

  return (
    <div className="flex-1 flex flex-col h-full bg-[var(--bg-canvas)] text-[var(--text-primary)] overflow-hidden relative print:h-auto print:overflow-visible print:block print:bg-white print:text-black">
      {/* Toast Notification */}
      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl bg-[var(--color-accent)] text-white text-xs font-semibold shadow-lg flex items-center gap-2 print:hidden animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Header */}
      <div className={`px-6 py-4 bg-[var(--bg-surface)] border-b border-[var(--border-dim)] flex flex-col lg:flex-row lg:items-center justify-between gap-3 shrink-0 ${showPortfolioPrint ? "print:hidden" : ""}`}>
        <div>
          <div className="flex items-center gap-2 text-xs text-[var(--text-muted)] mb-0.5">
            <Hospital className="w-3.5 h-3.5 text-[var(--color-accent)]" />
            <span>Clinical Clerkship Suite</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{procedures.filter((p) => p.signedOff).length} signed procedures</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{combinedOfflineLibrary.length} offline packs</span>
          </div>
          <h1 className="font-display text-xl font-bold tracking-tight">
            WardLog &amp; Procedural Competency
          </h1>
        </div>

        {/* Segmented Tab Switcher */}
        <div className="flex items-center p-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] overflow-x-auto max-w-full shrink-0">
          <button
            onClick={() => setActiveTab("procedures")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              activeTab === "procedures"
                ? "bg-[var(--bg-surface)] text-[var(--color-accent)] shadow-xs"
                : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Award className="w-3.5 h-3.5" />
            <span>Procedure Logbook</span>
          </button>

          <button
            onClick={() => setActiveTab("bedside")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              activeTab === "bedside"
                ? "bg-[var(--bg-surface)] text-[var(--color-accent)] shadow-xs"
                : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            }`}
          >
            <ListChecks className="w-3.5 h-3.5" />
            <span>Bedside Board</span>
          </button>

          <button
            onClick={() => setActiveTab("sbar")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              activeTab === "sbar"
                ? "bg-[var(--bg-surface)] text-[var(--color-accent)]"
                : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>SBAR Handover</span>
          </button>

          <button
            onClick={() => setActiveTab("encounters")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              activeTab === "encounters"
                ? "bg-[var(--bg-surface)] text-[var(--color-accent)]"
                : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Encounters &amp; Pearls</span>
          </button>

          <button
            onClick={() => setActiveTab("fatigue")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              activeTab === "fatigue"
                ? "bg-[var(--bg-surface)] text-[var(--color-accent)]"
                : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Moon className="w-3.5 h-3.5" />
            <span>Duty &amp; Fatigue</span>
          </button>

          <button
            onClick={() => setActiveTab("calculators")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              activeTab === "calculators"
                ? "bg-[var(--bg-surface)] text-[var(--color-accent)]"
                : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Calculator className="w-3.5 h-3.5" />
            <span>Offline Calculators</span>
          </button>

          <button
            onClick={() => setActiveTab("formulary")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              activeTab === "formulary"
                ? "bg-[var(--bg-surface)] text-[var(--color-accent)]"
                : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Pill className="w-3.5 h-3.5" />
            <span>Drugs, Labs &amp; Lexicon</span>
          </button>

          <button
            onClick={() => setActiveTab("research")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              activeTab === "research"
                ? "bg-[var(--bg-surface)] text-[var(--color-accent)]"
                : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            <span>Medical Search &amp; Offline</span>
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className={`flex-1 overflow-y-auto p-4 sm:p-6 ${showPortfolioPrint ? "print:hidden" : ""}`}>
        {/* ================================================================= */}
        {/* TAB 1: PROCEDURE LOGBOOK & COMPETENCY TARGETS                     */}
        {/* ================================================================= */}
        {activeTab === "procedures" && (
          <div className="max-w-5xl mx-auto space-y-6">
            {/* Action Bar */}
            <div className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-dim)] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-bold">Procedural Competency Portfolio</h2>
                <p className="text-xs text-[var(--text-muted)]">
                  Track signed procedures against rotation quotas and print or export for consultant sign-off.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  onClick={() => setShowPortfolioPrint(true)}
                  className="px-3.5 py-2 rounded-xl border border-[var(--border-dim)] hover:bg-[var(--bg-elevated)] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Printer className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                  Printable / PDF Portfolio
                </button>
                <button
                  onClick={handleExportProceduresCsv}
                  className="px-3.5 py-2 rounded-xl border border-[var(--border-dim)] hover:bg-[var(--bg-elevated)] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export CSV
                </button>
                <button
                  onClick={() => setShowProcModal(true)}
                  className="px-4 py-2 rounded-xl bg-[var(--color-accent)] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap hover:opacity-90 transition-opacity"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Log Procedure
                </button>
              </div>
            </div>

            {/* Required Competency Progress Matrix + SVG Radar */}
            <div className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-dim)] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-[var(--text-muted)]">
                  Core Clerkship Quota Progress &amp; Competency Radar
                </h3>
                <span className="text-xs font-mono tabular-nums text-[var(--text-muted)]">
                  Total Logged: {procedures.length} · Verified: {procedures.filter((p) => p.signedOff).length}
                </span>
              </div>

              {(() => {
                const axes = PROCEDURE_TARGETS.map((target) => {
                  const signedCount = procedures.filter(
                    (p) => p.procedureName === target.name && p.signedOff
                  ).length;
                  const ratio = Math.min(1, signedCount / target.target);
                  return {
                    ...target,
                    short: SHORT_RADAR_LABELS[target.name] || target.name,
                    signedCount,
                    ratio,
                    pct: Math.round(ratio * 100),
                  };
                });
                const totalRequired = axes.reduce((s, a) => s + a.target, 0);
                const totalSignedCapped = axes.reduce(
                  (s, a) => s + Math.min(a.target, a.signedCount),
                  0
                );
                const overallQuotaPct =
                  totalRequired > 0 ? Math.round((totalSignedCapped / totalRequired) * 100) : 0;

                const cx = 130;
                const cy = 120;
                const maxR = 76;
                const n = axes.length;
                const pointAt = (idx: number, radius: number) => {
                  const angle = (Math.PI * 2 * idx) / n - Math.PI / 2;
                  return {
                    x: cx + radius * Math.cos(angle),
                    y: cy + radius * Math.sin(angle),
                  };
                };
                const polyString = (rScale: number[]) =>
                  axes
                    .map((_, i) => {
                      const p = pointAt(i, Math.max(6, maxR * rScale[i]));
                      return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
                    })
                    .join(" ");

                return (
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
                    {/* SVG Competency Radar */}
                    <div className="lg:col-span-4 flex flex-col items-center justify-center p-3 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)]">
                      <svg
                        viewBox="0 0 260 240"
                        className="w-full max-w-[250px] h-auto select-none"
                        role="img"
                        aria-label="Procedural Competency Radar Chart"
                      >
                        {[0.25, 0.5, 0.75, 1].map((ring) => (
                          <polygon
                            key={ring}
                            points={axes
                              .map((_, i) => {
                                const p = pointAt(i, maxR * ring);
                                return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
                              })
                              .join(" ")}
                            fill="none"
                            stroke="var(--border-dim)"
                            strokeWidth={ring === 1 ? 1.2 : 0.8}
                            strokeDasharray={ring < 1 ? "2 2" : undefined}
                          />
                        ))}
                        {axes.map((_, i) => {
                          const outer = pointAt(i, maxR);
                          return (
                            <line
                              key={i}
                              x1={cx}
                              y1={cy}
                              x2={outer.x}
                              y2={outer.y}
                              stroke="var(--border-dim)"
                              strokeWidth={0.8}
                            />
                          );
                        })}
                        <polygon
                          points={polyString(axes.map((a) => a.ratio))}
                          fill="var(--color-accent)"
                          fillOpacity={0.22}
                          stroke="var(--color-accent)"
                          strokeWidth={2}
                        />
                        {axes.map((a, i) => {
                          const dot = pointAt(i, Math.max(6, maxR * a.ratio));
                          const labelPt = pointAt(i, maxR + 18);
                          const anchor =
                            labelPt.x < cx - 10
                              ? "end"
                              : labelPt.x > cx + 10
                              ? "start"
                              : "middle";
                          return (
                            <g key={a.name}>
                              <circle
                                cx={dot.x}
                                cy={dot.y}
                                r={3}
                                fill="var(--color-accent)"
                              />
                              <text
                                x={labelPt.x}
                                y={labelPt.y + 3}
                                textAnchor={anchor}
                                fontSize="9.5"
                                fontWeight="600"
                                fill="var(--text-muted)"
                              >
                                {a.short}
                              </text>
                            </g>
                          );
                        })}
                      </svg>
                      <div className="text-center text-[11px] text-[var(--text-muted)] mt-1">
                        Overall Quota Readiness:{" "}
                        <strong className="font-mono tabular-nums text-[var(--color-accent)]">
                          {overallQuotaPct}%
                        </strong>{" "}
                        (<span className="font-mono tabular-nums">{totalSignedCapped}/{totalRequired}</span>)
                      </div>
                    </div>

                    {/* Quota Grid */}
                    <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {axes.map((axis) => (
                        <button
                          key={axis.name}
                          type="button"
                          onClick={() => {
                            setProcName(axis.name);
                            setShowProcModal(true);
                          }}
                          className="text-left p-3 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] hover:border-[var(--color-accent)] transition-colors space-y-2 cursor-pointer"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold line-clamp-1">{axis.name}</span>
                            <span className="text-xs font-mono tabular-nums font-semibold text-[var(--color-accent)] shrink-0">
                              {axis.signedCount}/{axis.target}
                            </span>
                          </div>
                          <div className="w-full h-1.5 rounded-full bg-[var(--bg-canvas)] overflow-hidden">
                            <div
                              className={`h-full transition-all ${
                                axis.pct >= 100 ? "bg-emerald-600" : "bg-[var(--color-accent)]"
                              }`}
                              style={{ width: `${axis.pct}%` }}
                            />
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* Search & Filter Row */}
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={procSearch}
                  onChange={(e) => setProcSearch(e.target.value)}
                  placeholder="Search by procedure, hospital, folder ID, or supervisor..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-surface)] text-xs outline-none focus:border-[var(--color-accent)]"
                />
              </div>
              <div className="flex items-center p-1 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-dim)] shrink-0">
                {(
                  [
                    { id: "all", label: "All" },
                    { id: "signed", label: "Signed Off" },
                    { id: "pending", label: "Pending" },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    onClick={() => setProcFilter(f.id)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                      procFilter === f.id
                        ? "bg-[var(--color-accent)] text-white"
                        : "text-[var(--text-muted)]"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Procedure Entries */}
            {filteredProcedures.length === 0 ? (
              <div className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-dim)] p-8 text-center space-y-2">
                <p className="text-sm font-semibold">No matching procedures found</p>
                <p className="text-xs text-[var(--text-muted)]">
                  Log a new clinical procedure or clear your active filter.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredProcedures.map((proc) => (
                  <div
                    key={proc.id}
                    className="p-4 rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs text-[var(--text-muted)] flex items-center gap-1.5">
                          <span>{proc.hospital}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{proc.date}</span>
                        </div>
                        <h3 className="font-bold text-sm mt-1">{proc.procedureName}</h3>
                      </div>
                      <button
                        onClick={() => {
                          const next = procedures.map((p) =>
                            p.id === proc.id ? { ...p, signedOff: !p.signedOff } : p
                          );
                          onSaveProcedures(next);
                        }}
                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1 shrink-0 ${
                          proc.signedOff
                            ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800"
                            : "bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300 border border-amber-200 dark:border-amber-800"
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {proc.signedOff ? "Signed Off" : "Pending Sign-Off"}
                      </button>
                    </div>

                    <div className="text-xs text-[var(--text-muted)] space-y-1">
                      <div>
                        Folder ID: <strong className="font-mono text-[var(--text-primary)]">{proc.patientHospitalNo}</strong>
                        <span className="mx-1.5">·</span>
                        Supervisor: <strong className="text-[var(--text-primary)]">{proc.supervisor}</strong>
                      </div>
                      {proc.notes && (
                        <p className="text-xs text-[var(--text-primary)] pt-1 border-t border-[var(--border-dim)]">
                          {proc.notes}
                        </p>
                      )}
                    </div>

                    <div className="flex justify-end pt-2 border-t border-[var(--border-dim)]">
                      <button
                        onClick={() => onSaveProcedures(procedures.filter((p) => p.id !== proc.id))}
                        className="text-xs text-rose-600 dark:text-rose-400 hover:underline inline-flex items-center gap-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ================================================================= */}
        {/* TAB 2: BEDSIDE ROUND JOB LIST                                     */}
        {/* ================================================================= */}
        {activeTab === "bedside" && (
          <div className="max-w-5xl mx-auto space-y-6">
            <form
              onSubmit={handleAddBedsidePatient}
              className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-dim)] p-5 space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold">Ward-Round Bedside Job List</h2>
                  <p className="text-xs text-[var(--text-muted)]">
                    Anonymized ward codes only (e.g. Med C3 · Bed 04). Never enter patient names, IDs, or folder numbers.
                  </p>
                </div>
                <span className="text-xs font-mono tabular-nums text-[var(--text-muted)]">
                  {bedsideBoard.length} active slots ·{" "}
                  {bedsideBoard.reduce((acc, c) => acc + c.jobs.filter((j) => !j.done).length, 0)} pending jobs
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
                <input
                  type="text"
                  required
                  value={newBedCode}
                  onChange={(e) => setNewBedCode(e.target.value)}
                  placeholder="Anonymized Bed (e.g. Med C3 · Bed 7)"
                  className="px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] outline-none focus:border-[var(--color-accent)]"
                />
                <input
                  type="text"
                  required
                  value={newBedDx}
                  onChange={(e) => setNewBedDx(e.target.value)}
                  placeholder="Working Diagnosis (e.g. DKA / Pyelonephritis)"
                  className="px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] outline-none focus:border-[var(--color-accent)]"
                />
                <select
                  value={newBedAcuity}
                  onChange={(e) => setNewBedAcuity(e.target.value as any)}
                  className="px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] outline-none focus:border-[var(--color-accent)]"
                >
                  <option value="Stable">Priority: Stable</option>
                  <option value="Watch">Priority: Watch</option>
                  <option value="Urgent">Priority: Urgent</option>
                </select>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newBedJob}
                    onChange={(e) => setNewBedJob(e.target.value)}
                    placeholder="First round job (e.g. Chase U&E)"
                    className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] outline-none focus:border-[var(--color-accent)]"
                  />
                  <button
                    type="submit"
                    className="px-3.5 py-2 rounded-xl bg-[var(--color-accent)] text-white font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    + Add
                  </button>
                </div>
              </div>
            </form>

            {bedsideBoard.length === 0 ? (
              <div className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-dim)] p-8 text-center text-xs text-[var(--text-muted)]">
                Bedside board is empty. Add an anonymized bed slot above before morning ward rounds.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {bedsideBoard.map((card) => {
                  const doneCount = card.jobs.filter((j) => j.done).length;
                  return (
                    <div
                      key={card.id}
                      className="p-5 rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] space-y-3 flex flex-col justify-between"
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-xs text-[var(--text-muted)] flex items-center gap-1.5">
                              <span className="font-mono">{card.bedCode}</span>
                              <span aria-hidden="true">·</span>
                              <span
                                className={`font-semibold ${
                                  card.acuity === "Urgent"
                                    ? "text-rose-600 dark:text-rose-400"
                                    : card.acuity === "Watch"
                                    ? "text-amber-600 dark:text-amber-400"
                                    : "text-emerald-600 dark:text-emerald-400"
                                }`}
                              >
                                {card.acuity}
                              </span>
                            </div>
                            <h3 className="font-bold text-sm mt-0.5">{card.workingDx}</h3>
                          </div>
                          <span className="text-xs font-mono tabular-nums text-[var(--text-muted)] shrink-0">
                            {doneCount}/{card.jobs.length} done
                          </span>
                        </div>

                        {card.notes && (
                          <p className="text-xs text-[var(--text-muted)]">{card.notes}</p>
                        )}

                        <div className="space-y-1.5">
                          {card.jobs.map((job) => (
                            <button
                              key={job.id}
                              type="button"
                              onClick={() => handleToggleBedsideJob(card.id, job.id)}
                              className={`w-full text-left px-3 py-2 rounded-xl border text-xs flex items-center gap-2 transition-colors cursor-pointer ${
                                job.done
                                  ? "bg-[var(--bg-elevated)] border-[var(--border-dim)] text-[var(--text-muted)] line-through"
                                  : "bg-[var(--bg-canvas)] border-[var(--border-dim)] text-[var(--text-primary)] hover:border-[var(--color-accent)]"
                              }`}
                            >
                              <CheckCircle2
                                className={`w-4 h-4 shrink-0 ${
                                  job.done ? "text-emerald-600 dark:text-emerald-400" : "text-[var(--text-muted)]"
                                }`}
                              />
                              <span className="flex-1">{job.text}</span>
                            </button>
                          ))}
                        </div>

                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={jobDrafts[card.id] || ""}
                            onChange={(e) =>
                              setJobDrafts((prev) => ({ ...prev, [card.id]: e.target.value }))
                            }
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                handleAddBedsideJob(card.id);
                              }
                            }}
                            placeholder="Add round task (e.g. Check INR, consent)..."
                            className="flex-1 px-3 py-1.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-xs outline-none focus:border-[var(--color-accent)]"
                          />
                          <button
                            type="button"
                            onClick={() => handleAddBedsideJob(card.id)}
                            className="px-3 py-1.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] hover:border-[var(--color-accent)] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            + Task
                          </button>
                        </div>
                      </div>

                      <div className="pt-3 border-t border-[var(--border-dim)] flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-3 flex-wrap">
                          <button
                            type="button"
                            onClick={() => handlePromoteBedsideToEncounter(card)}
                            className="font-semibold text-[var(--color-accent)] hover:underline inline-flex items-center gap-1 cursor-pointer"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            Log to Encounters
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              handleImportFromBedside(card);
                              setActiveTab("sbar");
                            }}
                            className="font-semibold text-sky-600 dark:text-sky-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                            To SBAR
                          </button>
                          {onSaveCardsToRecall && (
                            <button
                              type="button"
                              onClick={() => {
                                onSaveCardsToRecall("Ward Pearls & Encounters", "Ward Rounds", [
                                  {
                                    front: `${card.workingDx} (${card.bedCode}) — Key bedside jobs & clinical plan?`,
                                    back:
                                      card.jobs.map((j) => `• ${j.text}`).join("\n") +
                                      (card.notes ? `\n\nNotes: ${card.notes}` : ""),
                                    clinicalPearl: card.notes || card.workingDx,
                                    highYieldTag: "Ward Round",
                                  },
                                ]);
                                showToast("Bedside summary converted to Active Recall card");
                              }}
                              className="font-semibold text-emerald-700 dark:text-emerald-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Layers className="w-3.5 h-3.5" />
                              To Recall Card
                            </button>
                          )}
                          {onAddTaskToPlanner && (
                            <button
                              type="button"
                              onClick={() => {
                                const openJobs = card.jobs
                                  .filter((j) => !j.done)
                                  .map((j) => j.text)
                                  .slice(0, 2)
                                  .join("; ");
                                onAddTaskToPlanner({
                                  title: `Ward follow-up: ${card.workingDx}${openJobs ? ` (${openJobs})` : ""}`,
                                  dueDate: new Date().toISOString().split("T")[0],
                                  category: "lecture_review",
                                  estimatedMinutes: 20,
                                });
                                showToast("Follow-up task added to Study Planner");
                              }}
                              className="font-semibold text-[var(--color-accent)] hover:underline inline-flex items-center gap-1 cursor-pointer"
                            >
                              <ListChecks className="w-3.5 h-3.5" />
                              + Planner
                            </button>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            updateBedsideBoard((prev) => prev.filter((item) => item.id !== card.id))
                          }
                          className="text-rose-600 dark:text-rose-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Discharge / Clear
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ================================================================= */}
        {/* TAB 3: SBAR CLINICAL HANDOVER & PRESENTATION BUILDER              */}
        {/* ================================================================= */}
        {activeTab === "sbar" && (
          <div className="max-w-5xl mx-auto space-y-6">
            {/* Header Card with Quick Import & Rehearsal */}
            <div className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-dim)] p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <MessageSquare className="w-5 h-5 text-[var(--color-accent)]" />
                    <h2 className="text-base font-bold">SBAR Ward Handover &amp; Presentation Builder</h2>
                  </div>
                  <p className="text-xs text-[var(--text-muted)] mt-0.5">
                    Standardized Situation-Background-Assessment-Recommendation tool for on-call consultant calls, shift sign-outs, and ICU transfers.
                  </p>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => handleToggleSbarSpeech(generatedSbarScript)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors ${
                      sbarSpeaking
                        ? "bg-rose-500/15 border-rose-500/40 text-rose-600"
                        : "border-[var(--border-dim)] hover:bg-[var(--bg-elevated)]"
                    }`}
                  >
                    {sbarSpeaking ? (
                      <>
                        <VolumeX className="w-3.5 h-3.5" />
                        <span>Stop Voice</span>
                      </>
                    ) : (
                      <>
                        <Volume2 className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                        <span>Rehearse Verbal</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleCopySbarScript}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--color-accent)] text-white text-xs font-semibold hover:opacity-95 transition-opacity"
                  >
                    {sbarCopied ? <Check className="w-3.5 h-3.5" /> : <FileText className="w-3.5 h-3.5" />}
                    <span>{sbarCopied ? "Copied Script" : "Copy Handover"}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handlePromoteSbarToEncounter}
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-[var(--border-dim)] text-xs font-medium hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer"
                  >
                    <span>+ Log Encounter</span>
                  </button>

                  {onSaveCardsToRecall && (
                    <button
                      type="button"
                      onClick={() => {
                        onSaveCardsToRecall("Ward Pearls & Encounters", "SBAR Handovers", [
                          {
                            front: `SBAR Case (${sbarPatientRef || "Ward Patient"}): ${sbarSituation.slice(0, 140)}`,
                            back: `Assessment: ${sbarAssessment}\n\nRecommendation: ${sbarRecommendation}`,
                            clinicalPearl: sbarRecommendation.slice(0, 180) || sbarAssessment.slice(0, 180),
                            highYieldTag: "SBAR Pearl",
                          },
                        ]);
                        showToast("SBAR handover saved to Active Recall!");
                      }}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-[var(--border-dim)] text-xs font-medium hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer"
                    >
                      <Layers className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                      <span>To Recall</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleScrubSbarPhi}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      sbarPhiFindings.length > 0
                        ? "border-amber-400 bg-amber-500/15 text-amber-800 dark:text-amber-200 hover:bg-amber-500/25"
                        : "border-[var(--border-dim)] hover:bg-[var(--bg-elevated)] text-[var(--text-primary)]"
                    }`}
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                    <span>
                      {sbarPhiFindings.length > 0
                        ? `Scrub Identifiers (${sbarPhiFindings.length})`
                        : "POPIA Safe Check"}
                    </span>
                  </button>

                  {onAddTaskToPlanner && (
                    <button
                      type="button"
                      onClick={() => {
                        onAddTaskToPlanner({
                          title: `Read up SBAR case: ${sbarPatientRef || sbarSituation.slice(0, 50)}`,
                          dueDate: new Date().toISOString().split("T")[0],
                          category: "lecture_review",
                          estimatedMinutes: 25,
                        });
                        showToast("SBAR review task added to Study Planner");
                      }}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-[var(--border-dim)] text-xs font-medium hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer"
                    >
                      <ListChecks className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                      <span>+ Planner</span>
                    </button>
                  )}
                </div>
              </div>

              {sbarPhiFindings.length > 0 && (
                <div className="p-3 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900 dark:text-amber-200">
                  <div className="flex items-center gap-2 min-w-0">
                    <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                    <span className="leading-snug">
                      <strong>POPIA / HIPAA Guardrail:</strong> Detected{" "}
                      {sbarPhiFindings.map((f) => `${f.label} (${f.sample})`).join(", ")}. Scrub before copying outside the ward.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleScrubSbarPhi}
                    className="px-3 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Scrub Identifiers
                  </button>
                </div>
              )}

              {/* Bedside Board 1-Click Import & Templates */}
              <div className="pt-3 border-t border-[var(--border-dim)] flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
                {/* 1-Click Bedside Board Import */}
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-semibold text-[var(--text-muted)] text-[11px]">
                    Import Bedside Slot:
                  </span>
                  {bedsideBoard.length === 0 ? (
                    <span className="text-[11px] text-[var(--text-muted)] italic">No beds on board</span>
                  ) : (
                    bedsideBoard.map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => handleImportFromBedside(b)}
                        className="px-2.5 py-1 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-elevated)] hover:border-[var(--color-accent)] text-[11px] font-medium transition-colors"
                      >
                        {b.bedCode}
                      </button>
                    ))
                  )}
                </div>

                {/* Scenarios Preset Bar */}
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="font-semibold text-[var(--text-muted)] text-[11px]">
                    Templates:
                  </span>
                  {SBAR_TEMPLATES.map((tmpl, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleLoadSbarTemplate(tmpl)}
                      className="px-2 py-0.5 rounded-md border border-[var(--border-dim)] hover:border-[var(--color-accent)] text-[10px] font-medium transition-colors"
                    >
                      {tmpl.title.split(" ")[0]}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* SBAR Interactive Form Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Left Column: S & B */}
              <div className="space-y-5">
                {/* Situation (S) */}
                <div className="p-5 rounded-2xl border border-sky-200 dark:border-sky-900/40 bg-sky-50/30 dark:bg-sky-950/10 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded-lg bg-sky-600 text-white font-bold font-mono text-xs flex items-center justify-center">
                        S
                      </span>
                      <h3 className="font-bold text-xs text-sky-900 dark:text-sky-200">
                        Situation (Who &amp; What)
                      </h3>
                    </div>
                    <div className="flex items-center gap-2">
                      <select
                        value={sbarUrgency}
                        onChange={(e) => setSbarUrgency(e.target.value as any)}
                        className="px-2 py-1 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-surface)] text-[11px] font-semibold"
                      >
                        <option value="Routine Ward Round">Routine Ward Round</option>
                        <option value="Urgent / Deteriorating">Urgent / Deteriorating</option>
                        <option value="Critical Escalation">Critical Escalation</option>
                      </select>
                      <select
                        value={sbarResusStatus}
                        onChange={(e) => setSbarResusStatus(e.target.value as any)}
                        className="px-2 py-1 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-surface)] text-[11px] font-semibold"
                      >
                        <option value="Full Code">Full Code</option>
                        <option value="DNAR">DNAR</option>
                        <option value="Palliative">Palliative</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-[var(--text-muted)] mb-1">
                      Patient Reference &amp; Location
                    </label>
                    <input
                      type="text"
                      value={sbarPatientRef}
                      onChange={(e) => setSbarPatientRef(e.target.value)}
                      placeholder="e.g. Ward C3 · Bed 04 - 58yo M"
                      className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-surface)] text-xs font-semibold"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-[var(--text-muted)] mb-1">
                      Core Immediate Concern / Reason for Call
                    </label>
                    <textarea
                      rows={3}
                      value={sbarSituation}
                      onChange={(e) => setSbarSituation(e.target.value)}
                      placeholder="State what is happening right now..."
                      className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-surface)] text-xs leading-relaxed"
                    />
                  </div>
                </div>

                {/* Background (B) */}
                <div className="p-5 rounded-2xl border border-amber-200 dark:border-amber-900/40 bg-amber-50/30 dark:bg-amber-950/10 space-y-3">
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-lg bg-amber-600 text-white font-bold font-mono text-xs flex items-center justify-center">
                      B
                    </span>
                    <h3 className="font-bold text-xs text-amber-900 dark:text-amber-200">
                      Background (Admission, History &amp; Current Rx)
                    </h3>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-[var(--text-muted)] mb-1">
                      Admission Reason, Comorbidities &amp; Hospital Course
                    </label>
                    <textarea
                      rows={4}
                      value={sbarBackground}
                      onChange={(e) => setSbarBackground(e.target.value)}
                      placeholder="Admission diagnosis, relevant PMHx (e.g. RVD, DM, HTN), current medications, recent surgeries..."
                      className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-surface)] text-xs leading-relaxed"
                    />
                  </div>
                </div>
              </div>

              {/* Right Column: A & R */}
              <div className="space-y-5">
                {/* Assessment (A) */}
                <div className="p-5 rounded-2xl border border-purple-200 dark:border-purple-900/40 bg-purple-50/30 dark:bg-purple-950/10 space-y-3">
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-lg bg-purple-600 text-white font-bold font-mono text-xs flex items-center justify-center">
                      A
                    </span>
                    <h3 className="font-bold text-xs text-purple-900 dark:text-purple-200">
                      Assessment (Bedside Vitals &amp; Impression)
                    </h3>
                  </div>

                  {/* Vitals Grid */}
                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <div>
                      <label className="block text-[10px] text-[var(--text-muted)] font-mono">BP (mmHg)</label>
                      <input
                        type="text"
                        value={sbarVitalsBp}
                        onChange={(e) => setSbarVitalsBp(e.target.value)}
                        className="w-full px-2 py-1.5 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-surface)] text-xs font-semibold tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-[var(--text-muted)] font-mono">HR (bpm)</label>
                      <input
                        type="text"
                        value={sbarVitalsHr}
                        onChange={(e) => setSbarVitalsHr(e.target.value)}
                        className="w-full px-2 py-1.5 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-surface)] text-xs font-semibold tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-[var(--text-muted)] font-mono">RR (/min)</label>
                      <input
                        type="text"
                        value={sbarVitalsRr}
                        onChange={(e) => setSbarVitalsRr(e.target.value)}
                        className="w-full px-2 py-1.5 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-surface)] text-xs font-semibold tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-[var(--text-muted)] font-mono">SpO2</label>
                      <input
                        type="text"
                        value={sbarVitalsSpo2}
                        onChange={(e) => setSbarVitalsSpo2(e.target.value)}
                        className="w-full px-2 py-1.5 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-surface)] text-xs font-semibold tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-[var(--text-muted)] font-mono">Temp (°C)</label>
                      <input
                        type="text"
                        value={sbarVitalsTemp}
                        onChange={(e) => setSbarVitalsTemp(e.target.value)}
                        className="w-full px-2 py-1.5 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-surface)] text-xs font-semibold tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-[var(--text-muted)] font-mono">GCS</label>
                      <input
                        type="text"
                        value={sbarVitalsGcs}
                        onChange={(e) => setSbarVitalsGcs(e.target.value)}
                        className="w-full px-2 py-1.5 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-surface)] text-xs font-semibold tabular-nums"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-[var(--text-muted)] mb-1">
                      Clinical Impression &amp; Critical NHLS/ABG Findings
                    </label>
                    <textarea
                      rows={3}
                      value={sbarAssessment}
                      onChange={(e) => setSbarAssessment(e.target.value)}
                      placeholder="What you think the problem is, key lab/imaging abnormalities..."
                      className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-surface)] text-xs leading-relaxed"
                    />
                  </div>
                </div>

                {/* Recommendation (R) */}
                <div className="p-5 rounded-2xl border border-emerald-200 dark:border-emerald-900/40 bg-emerald-50/30 dark:bg-emerald-950/10 space-y-3">
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-lg bg-emerald-600 text-white font-bold font-mono text-xs flex items-center justify-center">
                      R
                    </span>
                    <h3 className="font-bold text-xs text-emerald-900 dark:text-emerald-200">
                      Recommendation &amp; Specific Action
                    </h3>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-[var(--text-muted)] mb-1">
                      Clear Ask &amp; Escalation Plan
                    </label>
                    <textarea
                      rows={3}
                      value={sbarRecommendation}
                      onChange={(e) => setSbarRecommendation(e.target.value)}
                      placeholder="State what you want done, how fast you need review, investigations to order, contingency triggers..."
                      className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-surface)] text-xs leading-relaxed"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Live Handover Script Preview Card */}
            <div className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs text-[var(--color-accent)] font-bold">
                  Generated Verbal Presentation Script (Ready to Deliver)
                </span>
                <span className="text-[11px] text-[var(--text-muted)] font-mono">
                  Read aloud to registrar / senior consultant
                </span>
              </div>
              <pre className="p-4 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] font-mono text-xs whitespace-pre-wrap leading-relaxed text-[var(--text-primary)]">
                {generatedSbarScript}
              </pre>
            </div>
          </div>
        )}

        {/* ================================================================= */}
        {/* TAB 2: PATIENT ENCOUNTERS & VOICE PEARL CAPTURE                   */}
        {/* ================================================================= */}
        {activeTab === "encounters" && (
          <div className="max-w-5xl mx-auto space-y-6">
            {/* Quick-Capture Ward Pearl Bar */}
            <div className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-dim)] p-5 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold">Ward-Round Pearl Quick-Capture</h2>
                  <p className="text-xs text-[var(--text-muted)]">
                    Dictate or type a pearl from rounds and send it straight to your Study Notebook.
                  </p>
                </div>
                <button
                  onClick={() => setShowEncModal(true)}
                  className="px-4 py-2 rounded-xl border border-[var(--border-dim)] hover:bg-[var(--bg-elevated)] text-xs font-semibold inline-flex items-center gap-1.5 self-start sm:self-auto whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" /> Full Case Encounter
                </button>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <button
                  type="button"
                  onClick={handleVoiceDictatePearl}
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 shrink-0 ${
                    isDictating
                      ? "bg-red-600 text-white"
                      : "bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-dim)]"
                  }`}
                >
                  {isDictating ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                  {isDictating ? "Listening..." : "Voice Capture"}
                </button>

                <input
                  type="text"
                  value={quickPearlText}
                  onChange={(e) => setQuickPearlText(e.target.value)}
                  placeholder="e.g. Always check V4R on inferior STEMI before giving nitrates..."
                  className="flex-1 px-3.5 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-xs outline-none focus:border-[var(--color-accent)]"
                />

                <select
                  value={quickPearlSystem}
                  onChange={(e) => setQuickPearlSystem(e.target.value as BodySystemId)}
                  className="px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-xs"
                >
                  <option value="all">All Systems</option>
                  <option value="cardiovascular">Cardiovascular</option>
                  <option value="respiratory">Respiratory</option>
                  <option value="nervous">Neurology</option>
                  <option value="digestive">Gastrointestinal</option>
                  <option value="renal">Renal</option>
                </select>

                <button
                  type="button"
                  onClick={() => handleSaveQuickPearl(true)}
                  disabled={!quickPearlText.trim()}
                  className="px-4 py-2 rounded-xl bg-[var(--color-accent)] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50 whitespace-nowrap hover:opacity-90 transition-opacity"
                >
                  <Send className="w-3.5 h-3.5" />
                  Save &amp; Send to Notebook
                </button>
              </div>
            </div>

            {/* Search Encounters */}
            <div className="relative">
              <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-2.5" />
              <input
                type="text"
                value={encSearch}
                onChange={(e) => setEncSearch(e.target.value)}
                placeholder="Filter encounters by diagnosis, symptom, ward, or pearl..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-surface)] text-xs outline-none focus:border-[var(--color-accent)]"
              />
            </div>

            {/* Encounter Cards */}
            <div className="space-y-3">
              {filteredEncounters.map((enc) => (
                <div
                  key={enc.id}
                  className="p-5 rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs text-[var(--text-muted)] flex items-center gap-1.5">
                      <span>{enc.wardOrDept}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{enc.date}</span>
                    </div>
                    <div className="flex items-center gap-3 flex-wrap">
                      {onSaveCardsToRecall && (
                        <button
                          type="button"
                          onClick={() => handleSendEncounterToRecall(enc)}
                          className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Layers className="w-3.5 h-3.5" />
                          To Recall Card
                        </button>
                      )}
                      {onAddSourceToNotebook && (
                        <button
                          onClick={() => handleSendEncounterToNotebook(enc)}
                          className="text-xs font-semibold text-[var(--color-accent)] hover:underline inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          {enc.sentToNotebook ? "Synced to Notebook" : "Send to Notebook"}
                        </button>
                      )}
                      <button
                        onClick={() => onSaveEncounters(encounters.filter((e) => e.id !== enc.id))}
                        className="text-xs text-red-600 dark:text-red-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Delete
                      </button>
                    </div>
                  </div>

                  <div>
                    <h3 className="font-bold text-sm text-[var(--text-primary)]">{enc.diagnosis}</h3>
                    <p className="text-xs text-[var(--text-muted)] mt-0.5">
                      Presentation: {enc.chiefComplaint}
                    </p>
                  </div>

                  <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] text-xs leading-relaxed text-[var(--text-primary)]">
                    <strong>SA STG Management:</strong> {enc.stgManagement}
                  </div>

                  {enc.pearl && (
                    <p className="text-xs text-[var(--text-muted)]">
                      <strong className="text-[var(--text-primary)]">Clinical Pearl:</strong> {enc.pearl}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ================================================================= */}
        {/* TAB 3: DUTY & SLEEP FATIGUE MONITOR                               */}
        {/* ================================================================= */}
        {activeTab === "fatigue" && (
          <div className="max-w-4xl mx-auto space-y-6">
            <div className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-dim)] p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-[var(--text-primary)]">Clerkship Duty &amp; Sleep Fatigue Calculator</h2>
                  <p className="text-xs text-[var(--text-muted)]">
                    Log shift hours and evaluate cognitive fatigue risk before ward rounds or driving home post-call.
                  </p>
                </div>
                <span className="text-xs font-mono tabular-nums text-[var(--text-muted)]">
                  Last 7 Shifts: {totalHoursLast7} hrs
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
                <div>
                  <label className="block text-[var(--text-muted)] mb-1 font-semibold">
                    Ward / Call Unit
                  </label>
                  <input
                    type="text"
                    value={shiftWard}
                    onChange={(e) => setShiftWard(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[var(--text-primary)] outline-none focus:border-[var(--color-accent)]"
                  />
                </div>

                <div>
                  <label className="block text-[var(--text-muted)] mb-1 font-semibold">
                    Shift Length (Hours)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={48}
                    value={shiftHours}
                    onChange={(e) => setShiftHours(Number(e.target.value) || 8)}
                    className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[var(--text-primary)] font-mono tabular-nums font-bold outline-none focus:border-[var(--color-accent)]"
                  />
                </div>

                <div>
                  <label className="block text-[var(--text-muted)] mb-1 font-semibold">
                    Consecutive Work Days
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={14}
                    value={consecutiveShifts}
                    onChange={(e) => setConsecutiveShifts(Number(e.target.value) || 1)}
                    className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[var(--text-primary)] font-mono tabular-nums font-bold outline-none focus:border-[var(--color-accent)]"
                  />
                </div>

                <div>
                  <label className="block text-[var(--text-muted)] mb-1 font-semibold">
                    Sleep in Last 24h (Hours)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={16}
                    value={sleepHoursGotten}
                    onChange={(e) => setSleepHoursGotten(Number(e.target.value) || 0)}
                    className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[var(--text-primary)] font-mono tabular-nums font-bold outline-none focus:border-[var(--color-accent)]"
                  />
                </div>
              </div>

              {/* Risk Assessment Output */}
              <div
                className={`p-5 rounded-2xl border space-y-2 ${
                  fatigueScore >= 75
                    ? "bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-800 text-red-900 dark:text-red-200"
                    : fatigueScore >= 45
                    ? "bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200"
                    : "bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-semibold block">Clinical Fatigue Risk Assessment</span>
                    <div className="text-2xl font-bold font-mono tabular-nums">
                      {fatigueScore} / 100 ·{" "}
                      {fatigueScore >= 75 ? "High Impairment" : fatigueScore >= 45 ? "Moderate Load" : "Rested"}
                    </div>
                  </div>
                  <button
                    onClick={handleLogShift}
                    className="px-4 py-2 rounded-xl bg-[var(--color-accent)] hover:brightness-110 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                  >
                    + Log Shift to History
                  </button>
                </div>
                <p className="text-xs leading-relaxed">
                  {fatigueScore >= 75
                    ? `Post-call alert: 24h+ sustained wakefulness impairs reaction time similarly to 0.10% blood alcohol concentration. Double-check weight-based drug calculations and aim for ${recommendedRecoverySleep} hours of recovery sleep before driving.`
                    : fatigueScore >= 45
                    ? `Moderate fatigue load: Use checklists for high-risk prescriptions (insulin, anticoagulants, KCl) and target ${recommendedRecoverySleep} hours sleep tonight.`
                    : "Cognitive alertness is within normal baseline range."}
                </p>
              </div>
            </div>

            {/* Shift Log Table */}
            <div className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-dim)] overflow-hidden">
              <div className="px-5 py-3 border-b border-[var(--border-dim)] flex items-center justify-between">
                <h3 className="text-xs font-bold text-[var(--text-primary)]">Logged Shift Roster</h3>
                <span className="text-xs font-mono tabular-nums text-[var(--text-muted)]">
                  {shifts.length} shifts recorded
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-[var(--bg-elevated)] text-[var(--text-muted)] border-b border-[var(--border-dim)]">
                    <tr>
                      <th className="py-2.5 px-4 font-semibold">Date</th>
                      <th className="py-2.5 px-4 font-semibold">Ward / Call</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Duration</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Sleep</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Fatigue Index</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-dim)]">
                    {shifts.map((s) => (
                      <tr key={s.id} className="hover:bg-[var(--bg-elevated)]/60">
                        <td className="py-2.5 px-4 font-mono tabular-nums text-[var(--text-primary)]">{s.date}</td>
                        <td className="py-2.5 px-4 font-medium text-[var(--text-primary)]">{s.ward}</td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[var(--text-primary)]">{s.shiftHours}h</td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[var(--text-primary)]">{s.sleepHours}h</td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-[var(--text-primary)]">
                          {s.fatigueIndex}/100
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          <button
                            onClick={() => onSaveShifts(shifts.filter((item) => item.id !== s.id))}
                            className="text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                          >
                            Remove
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ================================================================= */}
        {/* TAB 4: MEDICAL SEARCH ENGINE & OFFLINE EMERGENCY LIBRARY          */}
        {/* ================================================================= */}
        {activeTab === "research" && (
          <div className="max-w-5xl mx-auto space-y-5">
            {/* Search Bar & Mode Switcher */}
            <div className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-dim)] p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-[var(--text-primary)]">Medical Evidence Search &amp; Offline Library</h2>
                  <p className="text-xs text-[var(--text-muted)]">
                    Search PubMed / Europe PMC abstracts live or access saved articles &amp; SA STG packs offline.
                  </p>
                </div>

                <div className="flex items-center p-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] shrink-0">
                  <button
                    onClick={() => setResearchSubTab("search")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                      researchSubTab === "search"
                        ? "bg-[var(--bg-surface)] text-[var(--color-accent)]"
                        : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    Live Search
                  </button>
                  <button
                    onClick={() => setResearchSubTab("offline")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors inline-flex items-center gap-1.5 cursor-pointer ${
                      researchSubTab === "offline"
                        ? "bg-[var(--bg-surface)] text-[var(--color-accent)]"
                        : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    <WifiOff className="w-3 h-3" />
                    Offline Library ({combinedOfflineLibrary.length})
                  </button>
                </div>
              </div>

              {researchSubTab === "search" && (
                <>
                  <form onSubmit={handleRunMedicalSearch} className="flex flex-col sm:flex-row gap-2">
                    <select
                      value={searchEngine}
                      onChange={(e) => setSearchEngine(e.target.value as "europepmc" | "wikipedia")}
                      className="px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[var(--text-primary)] text-xs font-semibold focus:outline-none focus:border-[var(--color-accent)]"
                    >
                      <option value="europepmc">PubMed / Europe PMC</option>
                      <option value="wikipedia">Medical Encyclopedia</option>
                    </select>
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search clinical trials, guidelines, pathology (e.g. DKA management, cryptococcal meningitis)..."
                      className="flex-1 px-3.5 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[var(--text-primary)] text-xs outline-none focus:border-[var(--color-accent)]"
                    />
                    <button
                      type="submit"
                      disabled={searchLoading || !searchQuery.trim()}
                      className="px-4 py-2 rounded-xl bg-[var(--color-accent)] hover:brightness-110 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50 whitespace-nowrap cursor-pointer"
                    >
                      {searchLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                      Search
                    </button>
                  </form>

                  {/* Quick Topic Chips + External Launch Links */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[var(--text-muted)]">Quick search:</span>
                      {["Diabetic Ketoacidosis", "Tuberculous Meningitis", "Preeclampsia Magnesium", "Community Acquired Pneumonia"].map(
                        (topic) => (
                          <button
                            key={topic}
                            type="button"
                            onClick={() => {
                              setSearchQuery(topic);
                              void executeMedicalSearch(topic);
                            }}
                            className="text-[var(--color-accent)] hover:underline font-medium cursor-pointer"
                          >
                            {topic}
                          </button>
                        )
                      )}
                    </div>
                    <div className="flex items-center gap-3 text-[var(--text-muted)]">
                      <a
                        href={`https://scholar.google.com/scholar?q=${encodeURIComponent(searchQuery || "South Africa STG clinical guideline")}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 hover:text-[var(--color-accent)]"
                      >
                        Google Scholar <ExternalLink className="w-3 h-3" />
                      </a>
                      <a
                        href={`https://pubmed.ncbi.nlm.nih.gov/?term=${encodeURIComponent(searchQuery || "South Africa clinical guideline")}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 hover:text-[var(--color-accent)]"
                      >
                        PubMed Web <ExternalLink className="w-3 h-3" />
                      </a>
                      <a
                        href="https://radiopaedia.org/"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 hover:text-[var(--color-accent)]"
                      >
                        Radiopaedia <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                </>
              )}
            </div>

            {searchError && researchSubTab === "search" && (
              <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200">
                {searchError}
              </div>
            )}

            {/* Results / Offline Library List */}
            {researchSubTab === "search" ? (
              searchResults.length === 0 && !searchLoading ? (
                <div className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-dim)] p-8 text-center space-y-2">
                  <BookOpen className="w-6 h-6 text-[var(--color-accent)] mx-auto" />
                  <h3 className="text-sm font-bold text-[var(--text-primary)]">Search Medical Literature Without Broken Frames</h3>
                  <p className="text-xs text-[var(--text-muted)] max-w-lg mx-auto">
                    Query peer-reviewed PubMed / Europe PMC abstracts directly inside Meridian Med, save key papers for offline plane/rural study, or jump to your built-in SA STG Emergency Packs.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {searchResults.map((item) => {
                    const saved = isArticleSavedOffline(item.title);
                    return (
                      <div
                        key={item.id}
                        className="p-5 rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] space-y-2.5"
                      >
                        <div className="text-xs text-[var(--text-muted)] flex flex-wrap items-center gap-1.5">
                          <span className="font-semibold text-[var(--color-accent)]">{item.source}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{item.year}</span>
                          <span aria-hidden="true">·</span>
                          <span className="line-clamp-1">{item.authors}</span>
                        </div>
                        <h3 className="font-bold text-sm leading-snug text-[var(--text-primary)]">{item.title}</h3>
                        <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                          {item.abstract}
                        </p>
                        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[var(--border-dim)]">
                          <button
                            onClick={() => handleToggleSaveOffline(item)}
                            className={`text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                              saved ? "text-emerald-600 dark:text-emerald-400" : "text-[var(--color-accent)] hover:underline"
                            }`}
                          >
                            <Bookmark className="w-3.5 h-3.5" />
                            {saved ? "Saved Offline ✓" : "Save for Offline"}
                          </button>
                          {onAddSourceToNotebook && (
                            <button
                              onClick={() => handleSendArticleToNotebook(item)}
                              className="text-xs font-semibold text-[var(--text-primary)] hover:underline inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Sparkles className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                              Add to Study Notebook
                            </button>
                          )}
                          {item.url && (
                            <a
                              href={item.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-xs text-[var(--text-muted)] hover:underline inline-flex items-center gap-1 ml-auto"
                            >
                              Open Full Record <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )
            ) : (
              <div className="space-y-3">
                {combinedOfflineLibrary.map((item) => {
                  const isBuiltIn = item.id.startsWith("off-");
                  return (
                    <div
                      key={item.id}
                      className="p-5 rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] space-y-2.5"
                    >
                      <div className="text-xs text-[var(--text-muted)] flex flex-wrap items-center gap-1.5">
                        <span className="font-semibold text-[var(--color-accent)]">{item.source}</span>
                        <span aria-hidden="true">·</span>
                        <span>{item.savedAt}</span>
                      </div>
                      <h3 className="font-bold text-sm leading-snug text-[var(--text-primary)]">{item.title}</h3>
                      <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                        {item.abstract}
                      </p>
                      <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[var(--border-dim)]">
                        {onAddSourceToNotebook && (
                          <button
                            onClick={() => handleSendArticleToNotebook(item)}
                            className="text-xs font-semibold text-[var(--color-accent)] hover:underline inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                            Send to Study Notebook
                          </button>
                        )}
                        {!isBuiltIn && (
                          <button
                            onClick={() => handleToggleSaveOffline(item)}
                            className="text-xs text-red-600 dark:text-red-400 hover:underline inline-flex items-center gap-1 ml-auto cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Remove Offline Copy
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ================================================================= */}
        {/* TAB 4: OFFLINE CLINICAL CALCULATORS & PAEDS WEIGHT DOSING         */}
        {/* ================================================================= */}
        {activeTab === "calculators" && (
          <div className="max-w-5xl mx-auto space-y-5">
            {/* Sub-header & Tool Switcher */}
            <div className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-dim)] p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-1.5 text-xs text-emerald-700 dark:text-emerald-400 font-semibold mb-0.5">
                  <WifiOff className="w-3.5 h-3.5" />
                  <span>100% Offline Ready · NHLS SI Units &amp; SA STG Aligned</span>
                </div>
                <h2 className="text-base font-bold text-[var(--text-primary)]">Bedside Clinical Calculators &amp; Paeds Dosing</h2>
              </div>

              <div className="flex flex-wrap items-center p-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] gap-1">
                {(
                  [
                    { id: "paeds", label: "Paeds Weight Dosing", icon: Baby },
                    { id: "renal", label: "eGFR & CrCl", icon: Droplets },
                    { id: "wells", label: "Wells PE Score", icon: HeartPulse },
                    { id: "curb65", label: "CURB-65", icon: Stethoscope },
                  ] as const
                ).map((t) => {
                  const Icon = t.icon;
                  return (
                    <button
                      key={t.id}
                      onClick={() => setActiveCalc(t.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
                        activeCalc === t.id
                          ? "bg-[var(--bg-surface)] text-[var(--color-accent)]"
                          : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{t.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 1. PAEDS WEIGHT-BASED DOSING & MAINTENANCE FLUIDS */}
            {activeCalc === "paeds" && (
              <div className="space-y-4">
                <div className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-dim)] p-5 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end text-xs">
                    <div>
                      <label className="block text-[var(--text-muted)] mb-1 font-semibold">
                        Child Weight (kg)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={120}
                        step="0.5"
                        value={paedsWeightKg}
                        onChange={(e) => setPaedsWeightKg(Number(e.target.value) || 1)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[var(--text-primary)] font-mono tabular-nums text-base font-bold outline-none focus:border-[var(--color-accent)]"
                      />
                    </div>
                    <div>
                      <label className="block text-[var(--text-muted)] mb-1 font-semibold">
                        Age (Years · for ETT / APLS Est.)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={14}
                        step="1"
                        value={paedsAgeYears}
                        onChange={(e) => setPaedsAgeYears(Number(e.target.value) || 0)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[var(--text-primary)] font-mono tabular-nums text-base font-bold outline-none focus:border-[var(--color-accent)]"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => setPaedsWeightKg((paedsAgeYears + 4) * 2)}
                      className="px-3.5 py-2.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[var(--color-accent)]/40 font-semibold text-xs text-left sm:text-center cursor-pointer"
                    >
                      Use APLS Est: ({paedsAgeYears} + 4) × 2 ={" "}
                      <span className="font-mono tabular-nums text-[var(--color-accent)]">
                        {(paedsAgeYears + 4) * 2} kg
                      </span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    <div className="p-4 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] space-y-1">
                      <span className="text-[11px] font-semibold text-[var(--text-muted)]">
                        Maintenance Fluids (Holliday-Segar)
                      </span>
                      <div className="text-xl font-bold font-mono tabular-nums text-[var(--color-accent)]">
                        {paedsCalc.hrMaint} mL/hr
                      </div>
                      <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                        {paedsCalc.dayMaint} mL / 24h (4-2-1 rule)
                      </p>
                    </div>

                    <div className="p-4 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] space-y-1">
                      <span className="text-[11px] font-semibold text-[var(--text-muted)]">
                        Shock Bolus (0.9% NaCl / RL)
                      </span>
                      <div className="text-xl font-bold font-mono tabular-nums text-[var(--text-primary)]">
                        {paedsCalc.bolus20} mL (20 mL/kg)
                      </div>
                      <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                        Use {paedsCalc.bolus10} mL (10 mL/kg) in SAM / cardiac
                      </p>
                    </div>

                    <div className="p-4 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] space-y-1">
                      <span className="text-[11px] font-semibold text-[var(--text-muted)]">
                        Hypoglycaemia (10% Dextrose IV)
                      </span>
                      <div className="text-xl font-bold font-mono tabular-nums text-[var(--text-primary)]">
                        {paedsCalc.dextrose10Ml} mL
                      </div>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        2 mL/kg slow IV push + recheck HGT in 15 min
                      </p>
                    </div>

                    <div className="p-4 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] space-y-1">
                      <span className="text-[11px] font-semibold text-[var(--text-muted)]">
                        Adrenaline Arrest (1:10,000 IV/IO)
                      </span>
                      <div className="text-xl font-bold font-mono tabular-nums text-red-600 dark:text-red-400">
                        {paedsCalc.adrenalineArrestMl} mL ({paedsCalc.adrenalineArrestMg} mg)
                      </div>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        Anaphylaxis 1:1,000 IM: {paedsCalc.adrenalineAnaphyMl} mL ({paedsCalc.adrenalineAnaphyMg} mg)
                      </p>
                    </div>

                    <div className="p-4 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] space-y-1">
                      <span className="text-[11px] font-semibold text-[var(--text-muted)]">
                        Defibrillation &amp; Amiodarone
                      </span>
                      <div className="text-xl font-bold font-mono tabular-nums text-[var(--text-primary)]">
                        {paedsCalc.defib4J} J · {paedsCalc.amiodaroneMg} mg
                      </div>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        4 J/kg shock · Amiodarone 5 mg/kg IV/IO
                      </p>
                    </div>

                    <div className="p-4 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] space-y-1">
                      <span className="text-[11px] font-semibold text-[var(--text-muted)]">
                        Seizure / Sepsis &amp; Airway
                      </span>
                      <div className="text-base font-bold font-mono tabular-nums text-[var(--text-primary)]">
                        Lorazepam {paedsCalc.lorazepamMg} mg · Ceftriaxone {paedsCalc.ceftriaxoneMg} mg
                      </div>
                      <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                        ETT size: {paedsCalc.ettCuffed} cuffed / {paedsCalc.ettUncuffed} uncuffed
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-dim)] text-[11px] text-[var(--text-muted)]">
                    <span>Always double-check dilutions &amp; maximum adult caps before administering.</span>
                    {onAddSourceToNotebook && (
                      <button
                        type="button"
                        onClick={() =>
                          handleSendCalcToNotebook(
                            `Paeds Emergency Sheet (${paedsCalc.weight} kg)`,
                            `Paediatric Weight-Based Dosing Sheet (${paedsCalc.weight} kg, ~${paedsAgeYears}y)\n• Maintenance Fluids: ${paedsCalc.hrMaint} mL/hr (${paedsCalc.dayMaint} mL/24h)\n• Shock Bolus (20 mL/kg): ${paedsCalc.bolus20} mL\n• 10% Dextrose Bolus (2 mL/kg): ${paedsCalc.dextrose10Ml} mL\n• Adrenaline Arrest 1:10,000 IV: ${paedsCalc.adrenalineArrestMl} mL (${paedsCalc.adrenalineArrestMg} mg)\n• Adrenaline Anaphylaxis 1:1,000 IM: ${paedsCalc.adrenalineAnaphyMl} mL\n• Defib 4 J/kg: ${paedsCalc.defib4J} J | Lorazepam 0.1 mg/kg: ${paedsCalc.lorazepamMg} mg`
                          )
                        }
                        className="text-xs font-semibold text-[var(--color-accent)] hover:underline inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5" /> Save to Study Notebook
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* 2. RENAL FUNCTION (COCKCROFT-GAULT CrCl & CKD-EPI 2021 eGFR) */}
            {activeCalc === "renal" && (
              <div className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-dim)] p-5 space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
                  <div>
                    <label className="block text-[var(--text-muted)] mb-1 font-semibold">
                      Age (Years)
                    </label>
                    <input
                      type="number"
                      min={18}
                      max={110}
                      value={renalAge}
                      onChange={(e) => setRenalAge(Number(e.target.value) || 18)}
                      className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[var(--text-primary)] font-mono tabular-nums font-bold outline-none focus:border-[var(--color-accent)]"
                    />
                  </div>
                  <div>
                    <label className="block text-[var(--text-muted)] mb-1 font-semibold">
                      Sex
                    </label>
                    <select
                      value={renalSex}
                      onChange={(e) => setRenalSex(e.target.value as "male" | "female")}
                      className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[var(--text-primary)] font-semibold outline-none focus:border-[var(--color-accent)]"
                    >
                      <option value="female">Female</option>
                      <option value="male">Male</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[var(--text-muted)] mb-1 font-semibold">
                      Weight (kg · for CrCl)
                    </label>
                    <input
                      type="number"
                      min={25}
                      max={250}
                      value={renalWeight}
                      onChange={(e) => setRenalWeight(Number(e.target.value) || 70)}
                      className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[var(--text-primary)] font-mono tabular-nums font-bold outline-none focus:border-[var(--color-accent)]"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[var(--text-muted)] font-semibold">
                        Serum Creatinine
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          if (renalUnit === "umol") {
                            setRenalUnit("mgdl");
                            setRenalCreatVal(Number((renalCreatVal / 88.4).toFixed(2)));
                          } else {
                            setRenalUnit("umol");
                            setRenalCreatVal(Math.round(renalCreatVal * 88.4));
                          }
                        }}
                        className="text-[11px] font-semibold text-[var(--color-accent)] hover:underline cursor-pointer"
                      >
                        Switch to {renalUnit === "umol" ? "mg/dL" : "µmol/L (NHLS)"}
                      </button>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        step={renalUnit === "umol" ? "1" : "0.1"}
                        value={renalCreatVal}
                        onChange={(e) => setRenalCreatVal(Number(e.target.value) || 1)}
                        className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[var(--text-primary)] font-mono tabular-nums font-bold outline-none focus:border-[var(--color-accent)]"
                      />
                      <span className="text-xs font-mono text-[var(--text-muted)] shrink-0">
                        {renalUnit === "umol" ? "µmol/L" : "mg/dL"}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="p-4 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] space-y-1">
                    <span className="text-xs font-semibold text-[var(--text-muted)]">
                      CKD-EPI 2021 eGFR (Race-Free)
                    </span>
                    <div className="text-2xl font-bold font-mono tabular-nums text-[var(--color-accent)]">
                      {renalCalc.egfr} mL/min/1.73m²
                    </div>
                    <p className="text-xs font-medium text-[var(--text-primary)]">{renalCalc.stage}</p>
                  </div>

                  <div className="p-4 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] space-y-1">
                    <span className="text-xs font-semibold text-[var(--text-muted)]">
                      Cockcroft-Gault CrCl (Drug Dosing)
                    </span>
                    <div className="text-2xl font-bold font-mono tabular-nums text-[var(--text-primary)]">
                      {renalCalc.cg} mL/min
                    </div>
                    <p className="text-xs text-[var(--text-muted)] tabular-nums">
                      Equiv. Cr: {renalCalc.crUmol} µmol/L ({renalCalc.crMgDl} mg/dL)
                    </p>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
                  <strong>SA STG / Ward Prescribing Note:</strong>{" "}
                  {renalCalc.cg < 30
                    ? "Severe renal impairment (CrCl < 30 mL/min): Avoid Metformin (lactic acidosis risk), avoid NSAIDs, reduce Enoxaparin to 1 mg/kg SC OD, and adjust Tenofovir/Aminoglycosides/Vancomycin."
                    : renalCalc.cg < 50
                    ? "Moderate renal impairment (CrCl 30–49 mL/min): Check Tenofovir (TDF) eligibility (consider ABC/TAF per SA HIV guidelines) and review antibiotic renal dosing intervals."
                    : "Adequate baseline clearance for standard adult dosing; still monitor nephrotoxins in acute illness or sepsis."}
                </div>
              </div>
            )}

            {/* 3. WELLS SCORE FOR PULMONARY EMBOLISM */}
            {activeCalc === "wells" && (
              <div className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-dim)] p-5 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
                  {(
                    [
                      { key: "dvtSigns", label: "Clinical signs and symptoms of DVT", pts: "+3.0" },
                      { key: "peLikely", label: "PE is #1 diagnosis OR equally likely", pts: "+3.0" },
                      { key: "hrOver100", label: "Heart rate > 100 bpm", pts: "+1.5" },
                      { key: "immobOrSurgery", label: "Immobilisation ≥ 3 days or surgery in past 4 wks", pts: "+1.5" },
                      { key: "prevPeDvt", label: "Previous objectively diagnosed PE or DVT", pts: "+1.5" },
                      { key: "haemoptysis", label: "Haemoptysis", pts: "+1.0" },
                      { key: "malignancy", label: "Malignancy (on treatment, past 6 mo, or palliative)", pts: "+1.0" },
                    ] as const
                  ).map((item) => {
                    const checked = wellsFlags[item.key];
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() =>
                          setWellsFlags((prev) => ({ ...prev, [item.key]: !prev[item.key] }))
                        }
                        className={`p-3 rounded-xl border text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                          checked
                            ? "border-[var(--color-accent)] bg-[var(--color-accent-soft)]"
                            : "border-[var(--border-dim)] bg-[var(--bg-elevated)] hover:border-[var(--color-accent)]/40"
                        }`}
                      >
                        <span className="font-medium text-[var(--text-primary)]">{item.label}</span>
                        <span className="font-mono tabular-nums font-bold text-[var(--color-accent)] shrink-0">
                          {item.pts}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="p-4 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="text-xs text-[var(--text-muted)] font-semibold">
                      Wells Score Result
                    </div>
                    <div className="text-2xl font-bold font-mono tabular-nums text-[var(--text-primary)]">
                      {wellsScore.toFixed(1)} pts ·{" "}
                      {wellsScore > 4 ? "PE Likely (> 4)" : "PE Unlikely (≤ 4)"}
                    </div>
                    <p className="text-xs text-[var(--text-muted)] mt-1">
                      {wellsScore > 4
                        ? "Proceed directly to CTPA (or V/Q scan if renal failure/pregnancy) and evaluate for empiric anticoagulation."
                        : "Check quantitative D-dimer: if negative, PE is safely excluded; if positive, proceed to CTPA."}
                    </p>
                  </div>
                  {onAddSourceToNotebook && (
                    <button
                      type="button"
                      onClick={() =>
                        handleSendCalcToNotebook(
                          `Wells PE Score (${wellsScore.toFixed(1)} pts)`,
                          `Wells PE Score: ${wellsScore.toFixed(1)} (${wellsScore > 4 ? "PE Likely >4" : "PE Unlikely ≤4"})\nNext step: ${wellsScore > 4 ? "CTPA diagnostic imaging." : "Quantitative D-dimer first."}`
                        )
                      }
                      className="px-3.5 py-2 rounded-xl bg-[var(--color-accent)] hover:brightness-110 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Save to Notebook
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* 4. CURB-65 PNEUMONIA SEVERITY */}
            {activeCalc === "curb65" && (
              <div className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-dim)] p-5 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 text-xs">
                  {(
                    [
                      { key: "confusion", title: "C · Confusion", sub: "New onset / AMT ≤ 8" },
                      { key: "ureaOver7", title: "U · Urea > 7", sub: "NHLS > 7 mmol/L" },
                      { key: "rr30Plus", title: "R · Resp Rate ≥ 30", sub: "Breaths / minute" },
                      { key: "lowBp", title: "B · Low BP", sub: "SBP < 90 or DBP ≤ 60" },
                      { key: "age65Plus", title: "65 · Age ≥ 65", sub: "Years" },
                    ] as const
                  ).map((item) => {
                    const active = curbFlags[item.key];
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() =>
                          setCurbFlags((prev) => ({ ...prev, [item.key]: !prev[item.key] }))
                        }
                        className={`p-3 rounded-xl border text-left space-y-1 transition-colors cursor-pointer ${
                          active
                            ? "border-[var(--color-accent)] bg-[var(--color-accent-soft)]"
                            : "border-[var(--border-dim)] bg-[var(--bg-elevated)] hover:border-[var(--color-accent)]/40"
                        }`}
                      >
                        <div className="font-bold text-[var(--text-primary)]">{item.title}</div>
                        <div className="text-[11px] text-[var(--text-muted)]">{item.sub}</div>
                      </button>
                    );
                  })}
                </div>

                <div className="p-4 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] space-y-1.5">
                  <div className="text-xs text-[var(--text-muted)] font-semibold">
                    CURB-65 Severity &amp; SA STG Disposition
                  </div>
                  <div className="text-2xl font-bold font-mono tabular-nums text-[var(--text-primary)]">
                    Score {curbScore} / 5 ·{" "}
                    {curbScore <= 1 ? "Low Risk (Outpatient)" : curbScore === 2 ? "Moderate Risk (Admit)" : "Severe CAP (High Care / ICU)"}
                  </div>
                  <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                    {curbScore <= 1
                      ? "30-day mortality ~1.5%. Consider outpatient management: SA STG Amoxicillin 1 g PO 8-hourly for 5 days (check HIV/TB differential if chronic cough or atypical course)."
                      : curbScore === 2
                      ? "30-day mortality ~9%. Admit for observation and IV/oral Amoxicillin-Clavulanate + Macrolide (Azithromycin/Clarithromycin) if atypical coverage needed."
                      : "30-day mortality 15–40%. Severe CAP: Admit urgently, blood cultures + sputum MCS/GeneXpert, Ceftriaxone 2 g IV + Azithromycin, assess for High Care / ICU & oxygen."}
                  </p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ================================================================= */}
        {/* TAB 6: OFFLINE SA DRUG FORMULARY, NHLS SI & CLINICAL LEXICON         */}
        {/* ================================================================= */}
        {activeTab === "formulary" && (
          <div className="max-w-5xl mx-auto space-y-5">
            <div className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-dim)] p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-400 font-semibold mb-0.5">
                    <WifiOff className="w-3.5 h-3.5" />
                    <span>Offline Ward Pocket Guide · SA STG, NHLS &amp; Clinical Lexicon</span>
                  </div>
                  <h2 className="text-base font-bold text-[var(--text-primary)]">
                    {formularySubTab === "drugs"
                      ? "SA STG/EML Drug Formulary"
                      : formularySubTab === "nhls"
                      ? "NHLS SI Laboratory Reference"
                      : "South African Clinical Lexicon & Abbreviations"}
                  </h2>
                  <p className="text-xs text-[var(--text-muted)]">
                    {formularySubTab === "lexicon"
                      ? "Instant offline directory of hospital shorthand, maternity/IMCI cards, ART acronyms, and ward clinic terms."
                      : "Instant bedside adult/paeds dosing, renal adjustments, and South African NHLS laboratory SI ranges without Wi-Fi."}
                  </p>
                </div>

                <div className="flex flex-wrap items-center p-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] shrink-0 gap-1">
                  <button
                    type="button"
                    onClick={() => setFormularySubTab("drugs")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                      formularySubTab === "drugs"
                        ? "bg-[var(--bg-surface)] text-[var(--color-accent)]"
                        : "text-[var(--text-muted)]"
                    }`}
                  >
                    <Pill className="w-3.5 h-3.5" />
                    Formulary ({SA_STG_FORMULARY.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormularySubTab("nhls")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                      formularySubTab === "nhls"
                        ? "bg-[var(--bg-surface)] text-[var(--color-accent)]"
                        : "text-[var(--text-muted)]"
                    }`}
                  >
                    <FlaskConical className="w-3.5 h-3.5" />
                    NHLS Labs ({NHLS_SI_RANGES.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormularySubTab("lexicon")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                      formularySubTab === "lexicon"
                        ? "bg-[var(--bg-surface)] text-[var(--color-accent)]"
                        : "text-[var(--text-muted)]"
                    }`}
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    SA Lexicon ({SA_CLINICAL_LEXICON.length})
                  </button>
                </div>
              </div>

              {/* Search & Category Filter */}
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={formularySearch}
                    onChange={(e) => setFormularySearch(e.target.value)}
                    placeholder={
                      formularySubTab === "drugs"
                        ? "Search SA STG drugs (e.g. Ceftriaxone, RHZE, Enoxaparin, MgSO4)..."
                        : formularySubTab === "nhls"
                        ? "Search NHLS labs (e.g. Creatinine, K+, ABG, CSF, SAAG)..."
                        : "Search SA abbreviations & ward terms (e.g. TTO, WBOT, RtHB, NVD, RHT, SATS)..."
                    }
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-xs outline-none focus:border-[var(--color-accent)]"
                  />
                </div>
                {formularySubTab === "drugs" ? (
                  <select
                    value={drugCatFilter}
                    onChange={(e) => setDrugCatFilter(e.target.value as any)}
                    className="px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-xs font-semibold"
                  >
                    <option value="all">All Drug Classes</option>
                    <option value="anti_infective">Antibiotics, TB &amp; HIV</option>
                    <option value="resus_endo">Resuscitation &amp; Endocrine</option>
                    <option value="cardio_anticoag">Cardiovascular &amp; Anticoagulants</option>
                    <option value="obs_neuro_analgesia">Obstetrics, Neuro &amp; Analgesia</option>
                  </select>
                ) : formularySubTab === "nhls" ? (
                  <select
                    value={nhlsPanelFilter}
                    onChange={(e) => setNhlsPanelFilter(e.target.value as any)}
                    className="px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-xs font-semibold"
                  >
                    <option value="all">All NHLS Panels</option>
                    <option value="fbc_coag">FBC &amp; Coagulation</option>
                    <option value="ue_renal">U&amp;E, Electrolytes &amp; Renal</option>
                    <option value="lft">Liver Function Tests (LFTs)</option>
                    <option value="abg_met">ABG (kPa) &amp; Metabolic</option>
                    <option value="csf_fluids">CSF, Light&apos;s Criteria &amp; SAAG</option>
                  </select>
                ) : (
                  <select
                    value={lexiconCatFilter}
                    onChange={(e) => setLexiconCatFilter(e.target.value as any)}
                    className="px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-xs font-semibold"
                  >
                    <option value="all">All Lexicon Categories</option>
                    {SA_LEXICON_CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>

            {formularySubTab === "drugs" ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredFormularyDrugs.map((drug) => (
                  <div
                    key={drug.name}
                    className="p-5 rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] space-y-2.5 flex flex-col justify-between"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-[11px] font-semibold text-[var(--color-accent)]">
                            {drug.drugClass}
                          </div>
                          <h3 className="text-sm font-bold">{drug.name}</h3>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              const txt = `${drug.name} (${drug.drugClass})\nAdult: ${drug.adultDose}\nPaeds: ${drug.paedsDose}\nRenal/Precautions: ${drug.renalNote}\nSA STG Pearl: ${drug.saPearl}`;
                              navigator.clipboard?.writeText(txt).catch(() => {});
                              showToast(`Copied ${drug.name} dosing`);
                            }}
                            title="Copy dosing summary"
                            className="p-1.5 rounded-lg border border-[var(--border-dim)] hover:bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          {onAddSourceToNotebook && (
                            <button
                              type="button"
                              onClick={() => {
                                onAddSourceToNotebook({
                                  title: `SA STG Drug Card: ${drug.name}`,
                                  kind: "lecture_notes",
                                  systemTag: "all",
                                  selected: true,
                                  content: `${drug.name} (${drug.drugClass})\nAdult: ${drug.adultDose}\nPaeds: ${drug.paedsDose}\nRenal/Hepatic: ${drug.renalNote}\nSA STG Pearl: ${drug.saPearl}`,
                                });
                                showToast(`Sent ${drug.name} card to Study Notebook`);
                              }}
                              className="px-2.5 py-1 rounded-lg border border-[var(--border-dim)] hover:bg-[var(--bg-elevated)] text-[11px] font-semibold shrink-0 cursor-pointer"
                            >
                              + Notebook
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="text-xs space-y-1.5 leading-relaxed">
                        <div>
                          <strong>Adult:</strong> {drug.adultDose}
                        </div>
                        <div>
                          <strong>Paeds:</strong> {drug.paedsDose}
                        </div>
                        <div className="text-amber-700 dark:text-amber-300">
                          <strong>Renal / Precautions:</strong> {drug.renalNote}
                        </div>
                      </div>
                    </div>

                    <div className="p-2.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] text-[11px] leading-relaxed">
                      <strong>SA STG Ward Pearl:</strong> {drug.saPearl}
                    </div>
                  </div>
                ))}
              </div>
            ) : formularySubTab === "nhls" ? (
              <div className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-dim)] overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-[var(--bg-elevated)] text-[var(--text-muted)] border-b border-[var(--border-dim)]">
                      <tr>
                        <th className="py-3 px-4 font-semibold">Analyte / Criterion</th>
                        <th className="py-3 px-4 font-semibold">NHLS SI Reference Range</th>
                        <th className="py-3 px-4 font-semibold">Panic / Critical</th>
                        <th className="py-3 px-4 font-semibold">Clinical Interpretation Pearl</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-dim)]">
                      {filteredNhlsRanges.map((row) => (
                        <tr key={row.analyte} className="hover:bg-[var(--bg-elevated)]/60">
                          <td className="py-3 px-4 font-bold whitespace-nowrap">{row.analyte}</td>
                          <td className="py-3 px-4 font-mono tabular-nums text-[var(--color-accent)]">
                            {row.normalRange}
                          </td>
                          <td className="py-3 px-4 font-mono tabular-nums text-red-600 dark:text-red-400 font-semibold">
                            {row.criticalFlag || "—"}
                          </td>
                          <td className="py-3 px-4 text-[var(--text-muted)] leading-relaxed">
                            {row.clinicalNote}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {filteredLexiconEntries.length === 0 ? (
                  <div className="md:col-span-2 p-8 rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] text-center text-xs text-[var(--text-muted)]">
                    No matching South African clinical abbreviation found. Try searching &ldquo;TTO&rdquo;, &ldquo;WBOT&rdquo;, or &ldquo;NVD&rdquo;.
                  </div>
                ) : (
                  filteredLexiconEntries.map((entry) => {
                    const catLabel =
                      SA_LEXICON_CATEGORIES.find((c) => c.id === entry.category)?.label ||
                      entry.category;
                    return (
                      <div
                        key={entry.term}
                        className="p-4 rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] flex flex-col justify-between gap-2.5"
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <span className="text-[10.5px] font-semibold text-[var(--color-accent)]">
                                {catLabel}
                              </span>
                              <h3 className="text-sm font-bold text-[var(--text-primary)]">
                                {entry.term} ·{" "}
                                <span className="font-medium text-[var(--text-muted)]">
                                  {entry.expansion}
                                </span>
                              </h3>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  const txt = `${entry.term} (${entry.expansion})\n${entry.context}\nWard Pearl: ${entry.wardTip}`;
                                  navigator.clipboard?.writeText(txt).catch(() => {});
                                  showToast(`Copied ${entry.term} note`);
                                }}
                                title="Copy abbreviation note"
                                className="p-1.5 rounded-lg border border-[var(--border-dim)] hover:bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                              {onAddSourceToNotebook && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onAddSourceToNotebook({
                                      title: `SA Lexicon: ${entry.term}`,
                                      kind: "lecture_notes",
                                      systemTag: "all",
                                      selected: true,
                                      content: `${entry.term} — ${entry.expansion}\nContext: ${entry.context}\nWard Pearl: ${entry.wardTip}`,
                                    });
                                    showToast(`Saved ${entry.term} to Study Notebook`);
                                  }}
                                  className="px-2 py-1 rounded-lg border border-[var(--border-dim)] hover:bg-[var(--bg-elevated)] text-[10.5px] font-semibold shrink-0 cursor-pointer"
                                >
                                  + Notebook
                                </button>
                              )}
                            </div>
                          </div>
                          <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                            {entry.context}
                          </p>
                        </div>
                        <div className="p-2.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] text-[11px] leading-relaxed text-[var(--text-primary)]">
                          <strong>Ward Pearl:</strong> {entry.wardTip}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Log Procedure Modal */}
      {showProcModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-[var(--bg-surface)] text-[var(--text-primary)] p-6 space-y-4 shadow-2xl border border-[var(--border-dim)]">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base">Log Clinical Procedure</h3>
              <button onClick={() => setShowProcModal(false)} className="p-1 rounded-lg hover:bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAddProcedure} className="space-y-3 text-xs">
              <div>
                <label className="block text-[var(--text-muted)] mb-1 font-semibold">Procedure</label>
                <select
                  value={procName}
                  onChange={(e) => setProcName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[var(--text-primary)] outline-none focus:border-[var(--color-accent)]"
                >
                  {PROCEDURE_TARGETS.map((p) => (
                    <option key={p.name} value={p.name}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[var(--text-muted)] mb-1 font-semibold">
                  Patient Folder / Hospital ID (Anonymized)
                </label>
                <input
                  type="text"
                  required
                  value={procHospNo}
                  onChange={(e) => setProcHospNo(e.target.value)}
                  placeholder="e.g. H-129481"
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[var(--text-primary)] outline-none focus:border-[var(--color-accent)]"
                />
              </div>
              <div>
                <label className="block text-[var(--text-muted)] mb-1 font-semibold">Hospital / Facility</label>
                <input
                  type="text"
                  value={procHospital}
                  onChange={(e) => setProcHospital(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[var(--text-primary)] outline-none focus:border-[var(--color-accent)]"
                />
              </div>
              <div>
                <label className="block text-[var(--text-muted)] mb-1 font-semibold">Supervising Doctor</label>
                <input
                  type="text"
                  value={procSupervisor}
                  onChange={(e) => setProcSupervisor(e.target.value)}
                  placeholder="e.g. Dr. Mthethwa"
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[var(--text-primary)] outline-none focus:border-[var(--color-accent)]"
                />
              </div>
              <div>
                <label className="block text-[var(--text-muted)] mb-1 font-semibold">Notes &amp; Reflections</label>
                <textarea
                  value={procNotes}
                  onChange={(e) => setProcNotes(e.target.value)}
                  rows={2}
                  placeholder="e.g. Radial ABG successful on first attempt..."
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[var(--text-primary)] outline-none focus:border-[var(--color-accent)]"
                />
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowProcModal(false)}
                  className="flex-1 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[var(--text-primary)] font-semibold cursor-pointer hover:border-[var(--color-accent)]/40"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2 rounded-xl bg-[var(--color-accent)] hover:brightness-110 text-white font-semibold cursor-pointer"
                >
                  Save Entry
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Log Patient Encounter Modal */}
      {showEncModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-[var(--bg-surface)] text-[var(--text-primary)] p-6 space-y-4 shadow-2xl border border-[var(--border-dim)]">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base">Log Patient Encounter</h3>
              <button onClick={() => setShowEncModal(false)} className="p-1 rounded-lg hover:bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAddEncounter} className="space-y-3 text-xs">
              <div>
                <label className="block text-[var(--text-muted)] mb-1 font-semibold">Chief Complaint</label>
                <input
                  type="text"
                  required
                  value={encChief}
                  onChange={(e) => setEncChief(e.target.value)}
                  placeholder="e.g. Acute pleuritic chest pain"
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[var(--text-primary)] outline-none focus:border-[var(--color-accent)]"
                />
              </div>
              <div>
                <label className="block text-[var(--text-muted)] mb-1 font-semibold">Working Diagnosis</label>
                <input
                  type="text"
                  required
                  value={encDx}
                  onChange={(e) => setEncDx(e.target.value)}
                  placeholder="e.g. Pulmonary Embolism"
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[var(--text-primary)] outline-none focus:border-[var(--color-accent)]"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[var(--text-muted)] mb-1 font-semibold">Ward / Dept</label>
                  <input
                    type="text"
                    value={encWard}
                    onChange={(e) => setEncWard(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[var(--text-primary)] outline-none focus:border-[var(--color-accent)]"
                  />
                </div>
                <div>
                  <label className="block text-[var(--text-muted)] mb-1 font-semibold">Body System</label>
                  <select
                    value={encSystem}
                    onChange={(e) => setEncSystem(e.target.value as BodySystemId)}
                    className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[var(--text-primary)] outline-none focus:border-[var(--color-accent)]"
                  >
                    <option value="all">General</option>
                    <option value="cardiovascular">Cardiovascular</option>
                    <option value="respiratory">Respiratory</option>
                    <option value="nervous">Neurology</option>
                    <option value="digestive">Gastrointestinal</option>
                    <option value="renal">Renal</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-[var(--text-muted)] mb-1 font-semibold">SA STG Management Plan</label>
                <textarea
                  required
                  value={encStg}
                  onChange={(e) => setEncStg(e.target.value)}
                  rows={2}
                  placeholder="e.g. Enoxaparin 1 mg/kg SC 12-hourly..."
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[var(--text-primary)] outline-none focus:border-[var(--color-accent)]"
                />
              </div>
              <div>
                <label className="block text-[var(--text-muted)] mb-1 font-semibold">Clinical Pearl</label>
                <input
                  type="text"
                  value={encPearl}
                  onChange={(e) => setEncPearl(e.target.value)}
                  placeholder="e.g. Always calculate Wells score first"
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[var(--text-primary)] outline-none focus:border-[var(--color-accent)]"
                />
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowEncModal(false)}
                  className="flex-1 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[var(--text-primary)] font-semibold cursor-pointer hover:border-[var(--color-accent)]/40"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2 rounded-xl bg-[var(--color-accent)] hover:brightness-110 text-white font-semibold cursor-pointer"
                >
                  Save Encounter
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Printable Consultant Sign-Off Portfolio Modal */}
      {showPortfolioPrint && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 print:static print:bg-white print:p-0 print:block">
          <div className="w-full max-w-4xl max-h-[92vh] flex flex-col rounded-2xl bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xl border border-[var(--border-dim)] overflow-hidden print:max-w-none print:max-h-none print:rounded-none print:shadow-none print:border-none print:overflow-visible print:bg-white print:text-black">
            {/* Modal Controls (hidden when printing) */}
            <div className="px-6 py-4 border-b border-[var(--border-dim)] flex flex-wrap items-center justify-between gap-3 bg-[var(--bg-elevated)] print:hidden">
              <div>
                <h3 className="font-bold text-base">Consultant Sign-Off Portfolio (Print / Save PDF)</h3>
                <p className="text-xs text-[var(--text-muted)]">
                  Filter by hospital or rotation, then click Print / Save as PDF.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={portfolioHospitalFilter}
                  onChange={(e) => setPortfolioHospitalFilter(e.target.value)}
                  className="px-3 py-1.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-surface)] text-[var(--text-primary)] text-xs font-medium outline-none focus:border-[var(--color-accent)]"
                >
                  <option value="all">All Hospitals ({procedures.length})</option>
                  {uniqueHospitals.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-surface)] text-xs font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={portfolioIncludeEncounters}
                    onChange={(e) => setPortfolioIncludeEncounters(e.target.checked)}
                  />
                  Include Cases ({encounters.length})
                </label>
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-surface)] text-xs font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={portfolioPopiaSafe}
                    onChange={(e) => setPortfolioPopiaSafe(e.target.checked)}
                  />
                  POPIA Redact IDs
                </label>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-4 py-1.5 rounded-xl bg-[var(--color-accent)] hover:brightness-110 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print / Save PDF
                </button>
                <button
                  type="button"
                  onClick={() => setShowPortfolioPrint(false)}
                  className="p-1.5 rounded-lg hover:bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Printable A4 Portfolio Sheet */}
            <div className="flex-1 overflow-y-auto p-6 sm:p-8 bg-white text-[#111827] space-y-6 print:overflow-visible print:p-0">
              {/* Document Header */}
              <div className="border-b-2 border-[#111827] pb-4 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[#4B5563]">
                    {profile.institution || "University of Cape Town · Faculty of Health Sciences"}
                  </div>
                  <input
                    type="text"
                    value={portfolioRotationTitle}
                    onChange={(e) => setPortfolioRotationTitle(e.target.value)}
                    aria-label="Portfolio document title"
                    className="text-xl font-bold tracking-tight bg-transparent border-b border-dashed border-transparent hover:border-[#9CA3AF] focus:border-[#0B57D0] outline-none w-full sm:w-96 print:border-none"
                  />
                  <div className="text-xs text-[#374151] mt-1">
                    Student: <strong>{profile.salutation ? `${profile.salutation} ` : ""}{profile.preferredName}</strong>
                    {" · "}
                    <span>{profile.yearLabel}</span>
                  </div>
                </div>
                <div className="text-xs text-right font-mono tabular-nums text-[#374151]">
                  <div>Generated: {new Date().toISOString().split("T")[0]}</div>
                  <div>
                    Verified Procedures: {printableProcedures.filter((p) => p.signedOff).length} / {printableProcedures.length}
                  </div>
                </div>
              </div>

              {/* Section 1: Core Competency Quota Summary */}
              <div className="space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#374151]">
                  1. Core Procedural Competency Summary
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  {PROCEDURE_TARGETS.map((target) => {
                    const count = printableProcedures.filter(
                      (p) => p.procedureName === target.name && p.signedOff
                    ).length;
                    return (
                      <div key={target.name} className="p-2 border border-[#D1D5DB] rounded-lg">
                        <div className="font-semibold line-clamp-1">{target.name}</div>
                        <div className="font-mono tabular-nums text-[#1F2937] mt-0.5">
                          Signed: {count} / {target.target}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Section 2: Procedure Log Table with Signature Column */}
              <div className="space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#374151]">
                  2. Clinical Procedure Log &amp; Supervisor Verification
                </h4>
                <table className="w-full text-[11px] border-collapse border border-[#D1D5DB]">
                  <thead>
                    <tr className="bg-[#F3F4F6] text-left">
                      <th className="border border-[#D1D5DB] p-2">Date</th>
                      <th className="border border-[#D1D5DB] p-2">Procedure</th>
                      <th className="border border-[#D1D5DB] p-2">Folder ID</th>
                      <th className="border border-[#D1D5DB] p-2">Hospital</th>
                      <th className="border border-[#D1D5DB] p-2">Supervisor</th>
                      <th className="border border-[#D1D5DB] p-2">Status</th>
                      <th className="border border-[#D1D5DB] p-2 w-28">Sign / Initials</th>
                    </tr>
                  </thead>
                  <tbody>
                    {printableProcedures.map((p) => (
                      <tr key={p.id}>
                        <td className="border border-[#D1D5DB] p-2 font-mono tabular-nums whitespace-nowrap">{p.date}</td>
                        <td className="border border-[#D1D5DB] p-2 font-semibold">
                          {p.procedureName}
                          {p.notes && (
                            <div className="font-normal text-[#4B5563] text-[10px] mt-0.5">
                              {portfolioPopiaSafe ? scrubPhiText(p.notes) : p.notes}
                            </div>
                          )}
                        </td>
                        <td className="border border-[#D1D5DB] p-2 font-mono tabular-nums">
                          {portfolioPopiaSafe ? "[REDACTED]" : p.patientHospitalNo}
                        </td>
                        <td className="border border-[#D1D5DB] p-2">{p.hospital}</td>
                        <td className="border border-[#D1D5DB] p-2">{p.supervisor}</td>
                        <td className="border border-[#D1D5DB] p-2 font-semibold">
                          {p.signedOff ? "Signed Off" : "Pending"}
                        </td>
                        <td className="border border-[#D1D5DB] p-2"></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Section 3: Optional Patient Encounters Summary */}
              {portfolioIncludeEncounters && encounters.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#374151]">
                    3. Representative Patient Case Encounters ({encounters.length})
                  </h4>
                  <table className="w-full text-[11px] border-collapse border border-[#D1D5DB]">
                    <thead>
                      <tr className="bg-[#F3F4F6] text-left">
                        <th className="border border-[#D1D5DB] p-2">Date</th>
                        <th className="border border-[#D1D5DB] p-2">Unit</th>
                        <th className="border border-[#D1D5DB] p-2">Diagnosis &amp; Presentation</th>
                        <th className="border border-[#D1D5DB] p-2">SA STG Management / Pearl</th>
                      </tr>
                    </thead>
                    <tbody>
                      {encounters.map((enc) => (
                        <tr key={enc.id}>
                          <td className="border border-[#D1D5DB] p-2 font-mono tabular-nums whitespace-nowrap">{enc.date}</td>
                          <td className="border border-[#D1D5DB] p-2">{enc.wardOrDept}</td>
                          <td className="border border-[#D1D5DB] p-2">
                            <strong>{portfolioPopiaSafe ? scrubPhiText(enc.diagnosis) : enc.diagnosis}</strong>
                            <div className="text-[#4B5563]">
                              {portfolioPopiaSafe ? scrubPhiText(enc.chiefComplaint) : enc.chiefComplaint}
                            </div>
                          </td>
                          <td className="border border-[#D1D5DB] p-2">
                            {portfolioPopiaSafe ? scrubPhiText(enc.stgManagement) : enc.stgManagement}
                            {enc.pearl && (
                              <div className="italic mt-0.5">
                                Pearl: {portfolioPopiaSafe ? scrubPhiText(enc.pearl) : enc.pearl}
                              </div>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Section 4: Consultant / Registrar Final Sign-Off Block */}
              <div className="pt-4 border-t border-[#9CA3AF] grid grid-cols-1 sm:grid-cols-3 gap-6 text-xs">
                <div className="space-y-6">
                  <div className="font-semibold">Consultant / Supervising Registrar Name</div>
                  <div className="border-b border-[#374151] h-5" />
                </div>
                <div className="space-y-6">
                  <div className="font-semibold">HPCSA No. &amp; Signature</div>
                  <div className="border-b border-[#374151] h-5" />
                </div>
                <div className="space-y-2">
                  <div className="font-semibold">Date &amp; Official Hospital Stamp</div>
                  <div className="border border-dashed border-[#6B7280] rounded-lg h-16" />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
