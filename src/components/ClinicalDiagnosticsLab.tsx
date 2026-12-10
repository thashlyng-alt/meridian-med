import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Calculator,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Clock,
  Copy,
  Eye,
  FileText,
  Flame,
  Heart,
  HelpCircle,
  Info,
  AlertOctagon,
  Layers,
  MessageSquarePlus,
  Pause,
  Pill,
  Play,
  Plus,
  RotateCcw,
  Search,
  ShieldAlert,
  Sparkles,
  Stethoscope,
  Trash2,
  Volume2,
  VolumeX,
  Wind,
  X,
  Zap,
} from "lucide-react";
import type { UserProfile, WeakSpotTopic } from "../types";
import { FileDropzone } from "./FileDropzone";
import { extractAnyFile } from "../utils/fileVault";

interface ClinicalDiagnosticsLabProps {
  profile: UserProfile;
  onSaveCardsToRecall?: (
    title: string,
    specialty: string,
    cards: Array<{
      front: string;
      back: string;
      clinicalPearl: string;
      highYieldTag: string;
    }>
  ) => void;
  onAskTutor?: (prompt: string) => void;
  onLogWeakSpot?: (
    topic: string,
    source: WeakSpotTopic["source"],
    detail: string
  ) => void;
}

type LabModule = "ecg" | "differential" | "rx_advisor" | "abg" | "cxr" | "resus";

// ============================================================================
// 1. ECG DATA & RHYTHMS
// ============================================================================
interface EcgCase {
  id: string;
  name: string;
  rateBpm: number;
  rhythm: string;
  axis: string;
  leadsAffected: string;
  pathology: string;
  pathophysiology: string;
  initialManagementSA: string;
  clinicalTrap: string;
  svgPoints: string; // waveform representation for SVG
}

const ECG_CASES: EcgCase[] = [
  {
    id: "stemi_anterior",
    name: "Acute Anterior STEMI (V1–V4)",
    rateBpm: 95,
    rhythm: "Sinus tachycardia with tombstone ST-elevations",
    axis: "Normal (0° to +90°)",
    leadsAffected: "V1, V2, V3, V4 (Reciprocal ST depression in II, III, aVF)",
    pathology: "Acute thrombosis of the Left Anterior Descending (LAD) coronary artery causing transmural anteroseptal myocardial necrosis.",
    pathophysiology: "Transmural ischemia produces an uncompensated systolic injury current directed toward overlying anterior precordial electrodes (V1–V4), producing tall ST elevations ('tombstoning').",
    initialManagementSA: "Immediate Dual Antiplatelet Therapy (DAPT): Aspirin 300mg oral stat + Clopidogrel 300mg (or 600mg if primary PCI). Sublingual GTN (if SBP > 90 mmHg and no RV infarct). Stat primary PCI within 120 mins; if transfer delay > 120 mins, thrombolysis with Tenecteplase/Streptokinase within 30 mins as per SA STG/EML.",
    clinicalTrap: "Do NOT give nitrates if right ventricular infarct is suspected (inferior STEMI + RV involvement). Check V4R before administering vasodilators.",
    svgPoints: "0,50 15,50 20,44 25,50 35,50 40,55 45,15 50,70 54,42 60,32 75,32 90,40 105,50 140,50",
  },
  {
    id: "afib_rvr",
    name: "Atrial Fibrillation with Rapid Ventricular Response (RVR)",
    rateBpm: 142,
    rhythm: "Irregularly irregular, absence of distinct P waves, fibrillatory f-waves",
    axis: "Normal to leftward",
    leadsAffected: "Generalized (best seen in V1, II, III)",
    pathology: "Disorganized, chaotic atrial depolarization (rate 350–600 bpm) with variable AV nodal conduction velocity.",
    pathophysiology: "Multiple re-entrant wavelets in the atria prevent coordinated atrial contraction. The AV node acts as a physiological gatekeeper, conducting impulses irregularly, creating an irregularly irregular rhythm without P waves.",
    initialManagementSA: "Hemodynamically unstable (hypotension, pulmonary edema, chest pain): Immediate synchronized DC cardioversion (100–200 J). Hemodynamically stable: Rate control with beta-blocker (Bisoprolol or Metoprolol) or non-DHP CCB (Verapamil / Diltiazem). Calculate CHA₂DS₂-VASc score for anticoagulation (Warfarin target INR 2.0–3.0 or DOAC).",
    clinicalTrap: "In Wolff-Parkinson-White (WPW) syndrome with AFib, AV nodal blockers (Adenosine, Beta-blockers, CCBs, Digoxin) are CONTRAINDICATED as they can provoke fatal ventricular fibrillation via the accessory pathway.",
    svgPoints: "0,50 10,48 18,52 24,49 32,53 38,18 42,68 46,50 54,42 64,50 78,48 85,52 92,19 96,69 100,50 110,44 125,50 135,48 145,52 150,18 154,68 160,50",
  },
  {
    id: "vtach_monomorphic",
    name: "Monomorphic Ventricular Tachycardia (VT)",
    rateBpm: 180,
    rhythm: "Regular wide-complex tachycardia (QRS > 140 ms)",
    axis: "Extreme axis deviation ('Northwest axis': -90° to 180°)",
    leadsAffected: "Concordance across all precordial leads V1–V6",
    pathology: "Re-entrant circuit within ventricular myocardium, commonly around a prior post-MI myocardial scar.",
    pathophysiology: "Depolarization originates distal to the His bundle, propagating slowly through ventricular myocardium rather than the specialized Purkinje network, resulting in broad, abnormal QRS morphology and AV dissociation (fusion & capture beats).",
    initialManagementSA: "Unstable (pulseless): Immediate CPR + Defibrillation (200 J biphasic). Unstable (with pulse, SBP < 90): Synchronized DC cardioversion (100 J). Stable with pulse: IV Amiodarone 300mg over 20–60 mins followed by 900mg infusion over 24h as per SA STG.",
    clinicalTrap: "Never assume a wide-complex tachycardia is SVT with aberrancy. Always treat wide-complex tachycardia as Ventricular Tachycardia until proven otherwise.",
    svgPoints: "0,50 15,20 30,80 45,20 60,80 75,20 90,80 105,20 120,80 135,20 150,80 165,20 180,80 195,50",
  },
  {
    id: "hyperkalemia",
    name: "Severe Hyperkalemia (K⁺ > 7.0 mmol/L)",
    rateBpm: 58,
    rhythm: "Sinus bradycardia with PR prolongation, QRS widening & peaked T waves",
    axis: "Normal to leftward shift",
    leadsAffected: "Tall symmetrical peaked T waves prominent in II, III, V2–V5",
    pathology: "Critically elevated extracellular potassium concentration disrupting resting membrane potential and cardiac repolarization.",
    pathophysiology: "High extracellular K⁺ partially depolarizes the resting cardiac membrane potential, slowing phase 0 depolarization (QRS widening) and accelerating phase 3 repolarization, causing characteristic tall, symmetrical, narrow-base 'tented' T waves.",
    initialManagementSA: "1. Membrane stabilization: IV Calcium Gluconate 10% (10 mL over 5–10 mins) — does NOT lower K⁺, protects myocardium. 2. Intracellular shift: 50 mL 50% Dextrose + 10 IU Actrapid insulin IV over 15 mins + Salbutamol 10–20mg nebulized. 3. Elimination: IV Furosemide, Calcium Resonium, and urgent hemodialysis if refractory.",
    clinicalTrap: "Calcium gluconate does NOT lower serum potassium. If you forget insulin-dextrose and dialysis, the patient will revert into a sine wave pattern and cardiac arrest.",
    svgPoints: "0,50 15,50 20,44 26,50 42,50 46,62 52,22 58,66 64,50 72,50 82,12 92,50 130,50",
  },
];

// ============================================================================
// 2. DIFFERENTIAL SOLVER DATA
// ============================================================================
interface DifferentialCategory {
  id: string;
  chiefComplaint: string;
  demographicHint: string;
  cantMissEmergencies: Array<{
    name: string;
    probability: "High" | "Critical";
    distinguishingSigns: string;
    bestInitialTest: string;
    confirmatoryGoldStandard: string;
    saStgAction: string;
  }>;
  mostLikely: Array<{
    name: string;
    probability: "Common" | "Moderate";
    distinguishingSigns: string;
    bestInitialTest: string;
    saStgAction: string;
  }>;
  lookAlikesTraps: Array<{
    name: string;
    whyItMimics: string;
    highYieldPearl: string;
  }>;
}

const DIFFERENTIAL_PRESETS: DifferentialCategory[] = [
  {
    id: "chest_pain_acute",
    chiefComplaint: "Acute Central / Retrosternal Chest Pain",
    demographicHint: "54yo with HTN, smoker, presenting with sudden-onset crushing chest pressure & diaphoresis",
    cantMissEmergencies: [
      {
        name: "Acute Coronary Syndrome (STEMI / NSTEMI)",
        probability: "Critical",
        distinguishingSigns: "Radiation to left arm/jaw, diaphoresis, S4 gallop, elevated troponin, ST deviations.",
        bestInitialTest: "12-Lead ECG within 10 minutes of presentation.",
        confirmatoryGoldStandard: "Coronary Angiography (Catheterization).",
        saStgAction: "Aspirin 300mg + Clopidogrel 300mg stat, Sublingual GTN, primary PCI or thrombolysis within 30 min.",
      },
      {
        name: "Acute Aortic Dissection (Stanford Type A / B)",
        probability: "Critical",
        distinguishingSigns: "Abrupt maximal tearing/ripping pain radiating between shoulder blades, pulse deficit > 20 mmHg between arms, new aortic regurgitation murmur.",
        bestInitialTest: "Bedside Transthoracic/Transesophageal Echocardiogram or CT Angiography of the Aorta.",
        confirmatoryGoldStandard: "CT Aortogram (Contrast-enhanced CTA).",
        saStgAction: "Immediate IV beta-blockade (Labetalol or Esmolol) targeting SBP 100–120 mmHg and HR < 60 bpm before any vasodilator. Urgent cardiothoracic surgical consultation.",
      },
      {
        name: "Massive Pulmonary Embolism (PE)",
        probability: "Critical",
        distinguishingSigns: "Sudden pleuritic pain, acute dyspnea, tachycardia, hypoxemia, DVT signs, right ventricular strain on ECG (S1Q3T3).",
        bestInitialTest: "CT Pulmonary Angiography (CTPA) or bedside cardiac ultrasound (McConnell's sign).",
        confirmatoryGoldStandard: "CTPA.",
        saStgAction: "Immediate therapeutic anticoagulation (LMWH or UFH) unless contraindicated. Systemic thrombolysis with Alteplase if hemodynamically unstable (SBP < 90).",
      },
      {
        name: "Tension Pneumothorax",
        probability: "Critical",
        distinguishingSigns: "Unilateral absent breath sounds, tracheal deviation to contralateral side, distended neck veins, severe hypotension.",
        bestInitialTest: "Clinical diagnosis — DO NOT delay for chest radiograph!",
        confirmatoryGoldStandard: "Immediate clinical decompression.",
        saStgAction: "Immediate needle thoracocentesis (large bore cannula in 2nd intercostal space mid-clavicular or 5th intercostal space anterior axillary line), followed by intercostal drain (ICD) with underwater seal.",
      },
    ],
    mostLikely: [
      {
        name: "Gastroesophageal Reflux Disease (GERD) / Esophageal Spasm",
        probability: "Common",
        distinguishingSigns: "Burning retrosternal discomfort, related to meals and recumbency, relieved by antacids. Rule out cardiac first!",
        bestInitialTest: "Upper GI Endoscopy (after normal serial ECGs and troponins).",
        saStgAction: "Trial of oral Proton Pump Inhibitor (Omeprazole 20mg daily).",
      },
      {
        name: "Musculoskeletal Chest Wall Pain / Costochondritis",
        probability: "Common",
        distinguishingSigns: "Reproducible sharp tenderness on direct palpation of costochondral junctions, worsened by torso twisting.",
        bestInitialTest: "Physical examination & normal cardiac markers.",
        saStgAction: "Oral NSAIDs (Ibuprofen 400mg TDS with meals) and patient reassurance.",
      },
    ],
    lookAlikesTraps: [
      {
        name: "Acute Pericarditis",
        whyItMimics: "Presents with sharp retrosternal pain and widespread ST elevation.",
        highYieldPearl: "Pain is relieved by sitting up and leaning forward; worsened by lying supine. ECG shows diffuse concave ST elevations with PR-segment depression across multiple vascular territories.",
      },
      {
        name: "Boerhaave Syndrome (Esophageal Rupture)",
        whyItMimics: "Severe sudden chest/epigastric pain following forceful retching or vomiting.",
        highYieldPearl: "Look for subcutaneous emphysema (crepitus at neck) and mediastinal crunch (Hamman's sign). Confirm with Gastrografin swallow (not barium).",
      },
    ],
  },
  {
    id: "headache_thunderclap",
    chiefComplaint: "Acute Severe Headache / 'Thunderclap' Headache",
    demographicHint: "38yo female presenting with sudden severe headache reaching maximal intensity in < 1 minute ('worst headache of life')",
    cantMissEmergencies: [
      {
        name: "Subarachnoid Hemorrhage (SAH)",
        probability: "Critical",
        distinguishingSigns: "Instantaneous peak onset, neck stiffness, photophobia, transient loss of consciousness, retinal subhyaloid hemorrhages.",
        bestInitialTest: "Non-contrast Brain CT within 6 hours (sensitivity > 99%).",
        confirmatoryGoldStandard: "Lumbar Puncture at > 12 hours looking for xanthochromia (spectrophotometry) + CT Angiography.",
        saStgAction: "Oral Nimodipine 60mg 4-hourly to prevent secondary vasospasm, strict blood pressure control, urgent neurosurgical clipping or endovascular coiling.",
      },
      {
        name: "Cerebral Venous Sinus Thrombosis (CVST)",
        probability: "Critical",
        distinguishingSigns: "Headache worsened by lying flat / Valsalva, papilledema, seizures, focal neurological deficits in hypercoagulable or postpartum state.",
        bestInitialTest: "MR Venography (MRV) or CT Venogram.",
        confirmatoryGoldStandard: "MR Venography.",
        saStgAction: "Therapeutic anticoagulation with LMWH or Heparin even in the presence of secondary hemorrhagic venous infarction.",
      },
    ],
    mostLikely: [
      {
        name: "Acute Migraine Attack",
        probability: "Common",
        distinguishingSigns: "Gradual build-up over hours (rarely true instant peak), unilateral throbbing, nausea, aura, photophobia.",
        bestInitialTest: "Clinical diagnosis after excluding red flags.",
        saStgAction: "Oral Triptan (Sumatriptan 50mg) + Paracetamol / NSAID + Metoclopramide 10mg.",
      },
    ],
    lookAlikesTraps: [
      {
        name: "Reversible Cerebral Vasoconstriction Syndrome (RCVS)",
        whyItMimics: "Recurrent thunderclap headaches triggered by exertion, sexual intercourse, or sympathomimetics.",
        highYieldPearl: "CTA shows 'string of beads' segmental arterial constriction that resolves within 3 months.",
      },
    ],
  },
];

// ============================================================================
// 3. ANTIMICROBIAL & PRESCRIBING ADVISOR DATA
// ============================================================================
interface PrescribingGuideline {
  id: string;
  condition: string;
  severityCategory: string;
  firstLineRegimen: string;
  durationDays: string;
  penicillinAllergyAlternative: string;
  renalAdjustmentNote: string;
  pregnancySafety: "Safe (Cat A/B)" | "Use Caution (Cat C)" | "Contraindicated (Cat D/X)";
  highYieldStgPearls: string[];
}

const PRESCRIBING_GUIDELINES: PrescribingGuideline[] = [
  {
    id: "cap_severe",
    condition: "Community-Acquired Pneumonia (CAP) — Inpatient Adult",
    severityCategory: "Moderate–Severe (CURB-65 score ≥ 2)",
    firstLineRegimen: "Ceftriaxone 1g IV daily + Azithromycin 500mg oral daily (or Ampicillin 1g IV 6-hourly + Gentamicin if local protocol)",
    durationDays: "5–7 days (switch to oral Amoxicillin 1g 8-hourly once clinically stable)",
    penicillinAllergyAlternative: "Levofloxacin 500mg IV/oral daily OR Moxifloxacin 400mg oral daily",
    renalAdjustmentNote: "Ceftriaxone does NOT require dose adjustment for renal impairment (dual biliary/renal clearance). If using Levofloxacin: CrCl 20–50 mL/min: 250mg 24h; CrCl < 20 mL/min: 250mg 48h.",
    pregnancySafety: "Safe (Cat A/B)",
    highYieldStgPearls: [
      "Always calculate CURB-65: Confusion, Urea > 7, Resp Rate ≥ 30, BP < 90/60, Age ≥ 65.",
      "Switch from IV to oral therapy once patient is afebrile for 24–48 hours and tolerating oral intake.",
      "In South African STG, always screen for active pulmonary tuberculosis with sputum GeneXpert.",
    ],
  },
  {
    id: "meningitis_bacterial",
    condition: "Acute Bacterial Meningitis — Adult",
    severityCategory: "Medical Emergency",
    firstLineRegimen: "Ceftriaxone 2g IV 12-hourly (or 4g once daily) + Dexamethasone 10mg IV with or just before first dose",
    durationDays: "10–14 days for S. pneumoniae; 7 days for N. meningitidis",
    penicillinAllergyAlternative: "Chloramphenicol 1g IV 6-hourly OR Meropenem 2g IV 8-hourly",
    renalAdjustmentNote: "Ceftriaxone requires no dose adjustment. If Meropenem: CrCl 25–50 mL/min: 1g 8-hourly; CrCl 10–25: 500mg 12-hourly.",
    pregnancySafety: "Safe (Cat A/B)",
    highYieldStgPearls: [
      "Give Dexamethasone 10mg IV with or immediately before the first dose of antibiotics to prevent S. pneumoniae sensorineural hearing loss.",
      "If Listeria monocytogenes suspected (age > 50, immunocompromised, alcohol use, pregnancy): ADD Ampicillin 2g IV 4-hourly.",
      "Never delay antibiotic administration for imaging if lumbar puncture is postponed for CT scan.",
    ],
  },
  {
    id: "pyelonephritis_acute",
    condition: "Acute Pyelonephritis / Complicated UTI",
    severityCategory: "Inpatient / Severe Systemic",
    firstLineRegimen: "Gentamicin 5–6 mg/kg IV once daily OR Ceftriaxone 1g IV daily",
    durationDays: "7–10 days total (switch to oral Ciprofloxacin 500mg 12-hourly or Co-amoxiclav once apyrexial)",
    penicillinAllergyAlternative: "Gentamicin 5 mg/kg IV daily (check baseline renal function) OR Ciprofloxacin 400mg IV 12-hourly",
    renalAdjustmentNote: "Gentamicin is NEPHROTOXIC: check serum creatinine prior to dose. In renal failure (CrCl < 50 mL/min), do NOT give repeated unmonitored doses; measure trough levels or switch to Ceftriaxone.",
    pregnancySafety: "Use Caution (Cat C)",
    highYieldStgPearls: [
      "Avoid Fluoroquinolones (Ciprofloxacin) in pregnancy due to fetal cartilage arthropathy.",
      "Gentamicin once-daily dosing provides high peak concentration with post-antibiotic effect while minimizing renal accumulation.",
    ],
  },
];

// ============================================================================
// 4. ARTERIAL BLOOD GAS (ABG) & ACID-BASE DATA
// ============================================================================
interface AbgPreset {
  id: string;
  name: string;
  clinicalScenario: string;
  pH: number;
  pco2: number;
  hco3: number;
  na: number;
  cl: number;
  po2: number;
  managementSA: string;
}

const ABG_PRESETS: AbgPreset[] = [
  {
    id: "dka",
    name: "Diabetic Ketoacidosis (DKA)",
    clinicalScenario: "22yo Type 1 diabetic presenting with polyuria, vomiting, Kussmaul respirations, glucose 28 mmol/L, urine ketones 4+",
    pH: 7.22,
    pco2: 24,
    hco3: 10,
    na: 134,
    cl: 96,
    po2: 92,
    managementSA: "1. Aggressive IV fluid resuscitation: 0.9% Normal Saline (1L in 1st hour). 2. Fixed-rate IV Insulin infusion (0.1 units/kg/h) once K+ > 3.5. 3. Potassium replacement (add 20-40 mmol KCl per litre of fluid). Do NOT give sodium bicarbonate unless pH < 6.9.",
  },
  {
    id: "copd_acute",
    name: "Acute-on-Chronic COPD Exacerbation",
    clinicalScenario: "68yo heavy smoker with severe productive cough, wheezing, drowsiness, and CO2 retention",
    pH: 7.27,
    pco2: 66,
    hco3: 31,
    na: 138,
    cl: 98,
    po2: 52,
    managementSA: "Controlled oxygen therapy via Venturi mask (target SpO2 88-92%). Inhaled SABA + SAMA (Salbutamol + Ipratropium nebulized). Oral Prednisone 40mg daily x 5 days. Consider Non-Invasive Ventilation (NIV / BiPAP) for acute respiratory acidosis (pH < 7.35, PaCO2 > 45).",
  },
  {
    id: "lactic_acidosis",
    name: "Severe Sepsis & Lactic Acidosis",
    clinicalScenario: "55yo with urosepsis, BP 82/45, lactate 6.8 mmol/L, delayed capillary refill",
    pH: 7.18,
    pco2: 26,
    hco3: 9,
    na: 138,
    cl: 99,
    po2: 85,
    managementSA: "Sepsis 6 Protocol: 1. IV fluid bolus 30 mL/kg crystalloid. 2. Blood cultures before antibiotics. 3. Broad-spectrum IV antibiotics within 1 hour. 4. Serial serum lactates. 5. Vasopressor (Noradrenaline) if MAP < 65 after fluids. 6. Accurate urine output monitoring.",
  },
  {
    id: "emesis_alkalosis",
    name: "Severe Emesis / Pyloric Stenosis",
    clinicalScenario: "32yo with 3 days of intractable vomiting, lethargy, muscle cramps, hypokalemia",
    pH: 7.54,
    pco2: 48,
    hco3: 38,
    na: 136,
    cl: 86,
    po2: 88,
    managementSA: "IV 0.9% Normal Saline + KCl 20-40 mmol/L to restore intravascular volume and chloride deficit ('Chloride-responsive metabolic alkalosis'). Antiemetic (Ondansetron or Metoclopramide).",
  },
  {
    id: "diarrhea_nagma",
    name: "Normal Anion Gap Acidosis (Severe Diarrhea)",
    clinicalScenario: "28yo with 4 days of profuse watery choleraic diarrhea and severe dehydration",
    pH: 7.29,
    pco2: 30,
    hco3: 14,
    na: 138,
    cl: 115,
    po2: 95,
    managementSA: "Rehydration with Ringer's Lactate or WHO Oral Rehydration Solution (ORS). Bicarbonate loss via gastrointestinal tract produces hyperchloremic NAGMA.",
  },
];

export interface DrugInteractionItem {
  id: string;
  drugs: [string, string];
  severity: "critical" | "major" | "moderate";
  title: string;
  mechanism: string;
  clinicalRisk: string;
  management: string;
}

export const DRUG_INTERACTIONS_DB: DrugInteractionItem[] = [
  {
    id: "war_flucon",
    drugs: ["Warfarin", "Fluconazole"],
    severity: "critical",
    title: "Warfarin + Fluconazole (Profound Anticoagulation / Hemorrhage)",
    mechanism: "Fluconazole is a potent inhibitor of CYP2C9, the principal enzyme responsible for clearing the more potent S-enantiomer of warfarin.",
    clinicalRisk: "Marked increase in serum warfarin concentrations with rapid, unpredictable elevation of INR (often > 10.0), causing high risk of life-threatening gastrointestinal or intracranial bleeding.",
    management: "Avoid combination where possible. If antifungal therapy is mandatory, empirically reduce warfarin dose by 50% upon starting fluconazole and monitor INR every 24–48 hours until stable.",
  },
  {
    id: "clarith_simva",
    drugs: ["Clarithromycin", "Simvastatin"],
    severity: "critical",
    title: "Clarithromycin + Simvastatin (CYP3A4 Inhibition / Severe Rhabdomyolysis)",
    mechanism: "Clarithromycin is a powerful mechanism-based inhibitor of hepatic and intestinal CYP3A4, causing up to a 10-fold increase in simvastatin plasma AUC.",
    clinicalRisk: "Severe statin-induced skeletal muscle necrosis (rhabdomyolysis), acute renal failure from myoglobin cast nephropathy, and marked CK elevation.",
    management: "Simvastatin is CONTRAINDICATED with clarithromycin or erythromycin. Temporarily suspend Simvastatin during macrolide course, or switch antibiotic to Azithromycin (does not inhibit CYP3A4).",
  },
  {
    id: "ace_spiro",
    drugs: ["Enalapril (ACEi)", "Spironolactone"],
    severity: "major",
    title: "Enalapril (ACEi) + Spironolactone (Severe Synergistic Hyperkalemia)",
    mechanism: "Dual suppression of the renin-angiotensin-aldosterone axis reduces urinary potassium excretion in the cortical collecting duct.",
    clinicalRisk: "Severe, life-threatening hyperkalemia (K+ > 6.0 mmol/L), cardiac conduction abnormalities, bradyarrhythmias, and asystolic arrest.",
    management: "Use with caution in heart failure (target low-dose Spironolactone 12.5–25 mg daily). Check baseline U&E. Recheck serum K+ and creatinine at 1, 4, and 12 weeks. Withhold if baseline K+ > 5.0 or eGFR < 30 mL/min.",
  },
  {
    id: "amio_cital",
    drugs: ["Amiodarone", "Citalopram"],
    severity: "critical",
    title: "Amiodarone + Citalopram (Additive QTc Prolongation / Torsades de Pointes)",
    mechanism: "Both agents inhibit the rapid delayed rectifier potassium current (IKr / hERG channel) during phase 3 cardiac repolarization.",
    clinicalRisk: "Severe additive QTc interval prolongation (> 500 ms) predisposing to polymorphic ventricular tachycardia (Torsades de Pointes) and sudden cardiac death.",
    management: "Avoid combination. If antidepressant required in patients on amiodarone, prefer Sertraline at low doses with baseline and weekly 12-lead ECG monitoring. Keep K+ > 4.0 and Mg2+ > 0.8 mmol/L.",
  },
  {
    id: "sild_nitrate",
    drugs: ["Sildenafil", "Isosorbide Mononitrate / GTN"],
    severity: "critical",
    title: "Sildenafil + Nitrates (Profound Systemic Hypotension & Shock)",
    mechanism: "Nitrates generate nitric oxide, stimulating guanylate cyclase to produce cGMP. Sildenafil inhibits PDE5 degradation of cGMP, causing massive intracellular cGMP accumulation.",
    clinicalRisk: "Profound systemic arterial vasodilation, precipitous blood pressure collapse (SBP < 60 mmHg), myocardial hypoperfusion, and fatal cardiac arrest.",
    management: "ABSOLUTELY CONTRAINDICATED. Nitrates must not be administered within 24 hours of Sildenafil (or within 48 hours of Tadalafil). If chest pain occurs, treat with beta-blockers or morphine, NOT nitrates.",
  },
  {
    id: "gent_vanc",
    drugs: ["Gentamicin", "Vancomycin"],
    severity: "major",
    title: "Gentamicin + Vancomycin (Synergistic Nephrotoxicity & Ototoxicity)",
    mechanism: "Dual accumulation in renal proximal tubular cells causes mitochondrial oxidative stress; accumulation in inner ear endolymph damages auditory and vestibular hair cells.",
    clinicalRisk: "Rapid decline in glomerular filtration rate (AKI Stage 2/3) and irreversible high-frequency sensorineural hearing loss.",
    management: "Limit concurrent use to <= 3–5 days (e.g. initial empiric severe sepsis or enterococcal endocarditis). Perform daily therapeutic drug monitoring (TDM) of trough levels for both drugs. Discontinue aminoglycoside once culture results allow de-escalation.",
  },
  {
    id: "lith_nsaid",
    drugs: ["Lithium", "Ibuprofen (NSAID)"],
    severity: "major",
    title: "Lithium + Ibuprofen (NSAID) (Impaired Renal Clearance / Lithium Toxicity)",
    mechanism: "NSAIDs inhibit renal prostaglandin synthesis, reducing renal blood flow and glomerular filtration rate while promoting proximal tubular reabsorption of lithium.",
    clinicalRisk: "40–60% elevation in serum lithium levels within 3–7 days, precipitating acute lithium toxicity: coarse tremor, ataxia, hyperreflexia, slurred speech, confusion, seizures, and AKI.",
    management: "Avoid NSAIDs in patients taking lithium. Recommend Paracetamol or topical analgesics. If NSAID therapy is unavoidable, reduce lithium dose by 25–50% and monitor lithium level every 3 days.",
  },
  {
    id: "mtx_bactrim",
    drugs: ["Methotrexate", "Bactrim (TMP-SMX)"],
    severity: "critical",
    title: "Methotrexate + Bactrim (TMP-SMX) (Bone Marrow Aplasia & Pancytopenia)",
    mechanism: "Trimethoprim is an antifolate that synergizes with methotrexate inhibition of dihydrofolate reductase; sulfamethoxazole displaces methotrexate from plasma albumin and reduces renal tubular clearance.",
    clinicalRisk: "Life-threatening bone marrow suppression with severe pancytopenia, neutropenic sepsis, stomatitis, and acute liver failure.",
    management: "Avoid combination. Never prescribe TMP-SMX for urinary tract or respiratory infections in patients taking methotrexate for rheumatoid arthritis or psoriasis. Use alternative antibiotics.",
  },
  {
    id: "cipro_iron",
    drugs: ["Ciprofloxacin", "Ferrous Sulfate / Antacids"],
    severity: "moderate",
    title: "Ciprofloxacin + Ferrous Sulfate / Antacids (Chelation / Treatment Failure)",
    mechanism: "Ciprofloxacin forms an insoluble chelate complex with multivalent metallic cations (Fe2+, Al3+, Mg2+, Ca2+) in the gastrointestinal tract.",
    clinicalRisk: "Up to 80–90% reduction in oral ciprofloxacin absorption, causing subtherapeutic antibiotic levels and clinical treatment failure.",
    management: "Separate administration times: Administer oral Ciprofloxacin at least 2 hours BEFORE or 4 hours AFTER oral iron, antacids, or sucralfate.",
  },
  {
    id: "rifam_dolu",
    drugs: ["Rifampicin", "Dolutegravir"],
    severity: "major",
    title: "Rifampicin + Dolutegravir (CYP3A4 / UGT1A1 Induction / HIV Virological Failure)",
    mechanism: "Rifampicin is a potent transcriptional inducer of hepatic CYP3A4 and UGT1A1, dramatically accelerating dolutegravir metabolism and halving plasma trough levels.",
    clinicalRisk: "Subtherapeutic antiretroviral exposure, loss of viral suppression, and emergence of integrase inhibitor resistance.",
    management: "Per South African National ART Guidelines: Increase Dolutegravir dose to 50 mg 12-hourly (twice daily instead of once daily) for the entire duration of TB treatment and continue for 2 weeks after Rifampicin is completed.",
  },
  {
    id: "ace_nsaid_aki",
    drugs: ["Enalapril (ACEi)", "Ibuprofen (NSAID)"],
    severity: "major",
    title: "Enalapril + Ibuprofen (NSAID) (AKI 'Triple Whammy' Afferent/Efferent Collapse)",
    mechanism: "NSAIDs constrict the afferent glomerular arteriole (blocking prostaglandins) while ACE inhibitors dilate the efferent arteriole, sharply dropping intraglomerular filtration pressure (especially when combined with Furosemide).",
    clinicalRisk: "Acute kidney injury (rapid rise in creatinine), hyperkalemia, and loss of antihypertensive / heart failure control.",
    management: "Avoid systemic NSAIDs in patients on ACEi/ARBs or diuretics. Switch analgesia to Paracetamol and check U&E within 48 hours if already exposed.",
  },
  {
    id: "tdf_nsaid",
    drugs: ["Tenofovir (TDF)", "Ibuprofen (NSAID)"],
    severity: "major",
    title: "Tenofovir (TDF) + NSAID / Aminoglycoside (Proximal Tubular Nephrotoxicity)",
    mechanism: "NSAIDs reduce renal perfusion and inhibit organic anion transporters (OAT1/OAT3), raising intracellular Tenofovir (TDF) concentration in proximal convoluted tubule mitochondria.",
    clinicalRisk: "Fanconi syndrome, acute tubular necrosis, hypophosphatemia, and irreversible CKD progression in HIV patients on TLD.",
    management: "Avoid NSAIDs and aminoglycosides on TDF. Use Paracetamol for pain; switch TDF to Abacavir (ABC) or Tenofovir Alafenamide (TAF) if eGFR drops < 50 mL/min.",
  },
  {
    id: "tdf_gent",
    drugs: ["Tenofovir (TDF)", "Gentamicin"],
    severity: "critical",
    title: "Tenofovir (TDF) + Gentamicin (Synergistic Proximal Tubule Injury)",
    mechanism: "Both agents concentrate in proximal renal tubular epithelium causing additive mitochondrial toxicity and acute tubular necrosis.",
    clinicalRisk: "Severe non-oliguric or oliguric AKI, electrolyte wasting, and rapid drop in eGFR.",
    management: "Avoid aminoglycosides in patients on TDF; prefer Ceftriaxone where appropriate. If unavoidable, monitor serum creatinine daily and assess for ART switch.",
  },
  {
    id: "furo_gent",
    drugs: ["Furosemide", "Gentamicin"],
    severity: "major",
    title: "Furosemide + Gentamicin (Additive Ototoxicity & Volume-Depleted Nephrotoxicity)",
    mechanism: "Loop diuretics alter endolymphatic ion gradients and induce prerenal volume depletion, markedly increasing aminoglycoside uptake into cochlear hair cells and renal tubules.",
    clinicalRisk: "Permanent sensorineural hearing loss / vestibular toxicity and worsening acute kidney injury.",
    management: "Maintain euvolemia, avoid rapid IV Furosemide boluses alongside Gentamicin, and prefer non-aminoglycoside cover in fluid-overloaded patients.",
  },
];

export const AVAILABLE_INTERACTION_DRUGS = [
  "Warfarin",
  "Fluconazole",
  "Clarithromycin",
  "Simvastatin",
  "Enalapril (ACEi)",
  "Spironolactone",
  "Furosemide",
  "Amiodarone",
  "Citalopram",
  "Sildenafil",
  "Isosorbide Mononitrate / GTN",
  "Gentamicin",
  "Vancomycin",
  "Lithium",
  "Ibuprofen (NSAID)",
  "Methotrexate",
  "Bactrim (TMP-SMX)",
  "Ciprofloxacin",
  "Ferrous Sulfate / Antacids",
  "Rifampicin",
  "Dolutegravir",
  "Tenofovir (TDF)",
  "Metformin",
  "Enoxaparin",
];

const RENAL_SAFETY_RULES: Array<{
  drug: string;
  minCrCl: number;
  cautionCrCl: number;
  guidance: string;
}> = [
  {
    drug: "Metformin",
    minCrCl: 30,
    cautionCrCl: 45,
    guidance: "Contraindicated if CrCl < 30 mL/min (lactic acidosis risk). Max 1000 mg/day if CrCl 30–45 mL/min.",
  },
  {
    drug: "Tenofovir (TDF)",
    minCrCl: 50,
    cautionCrCl: 60,
    guidance: "SA ART STG: Avoid TDF if eGFR/CrCl < 50 mL/min — substitute with Abacavir (ABC) or TAF.",
  },
  {
    drug: "Spironolactone",
    minCrCl: 30,
    cautionCrCl: 50,
    guidance: "Withhold if CrCl < 30 mL/min or K+ > 5.0 mmol/L (severe hyperkalemia risk).",
  },
  {
    drug: "Enoxaparin",
    minCrCl: 15,
    cautionCrCl: 30,
    guidance: "CrCl < 30 mL/min: Halve therapeutic dose to 1 mg/kg ONCE daily (or switch to Unfractionated Heparin).",
  },
  {
    drug: "Gentamicin",
    minCrCl: 20,
    cautionCrCl: 50,
    guidance: "CrCl < 50 mL/min: Extend dosing interval / check pre-dose trough levels or switch to Ceftriaxone.",
  },
  {
    drug: "Vancomycin",
    minCrCl: 15,
    cautionCrCl: 50,
    guidance: "Renally cleared: Load 25 mg/kg once, then dose strictly by AUC/trough levels when CrCl < 50 mL/min.",
  },
  {
    drug: "Methotrexate",
    minCrCl: 30,
    cautionCrCl: 60,
    guidance: "Contraindicated if CrCl < 30 mL/min; reduce dose and monitor FBC closely if CrCl 30–60 mL/min.",
  },
  {
    drug: "Lithium",
    minCrCl: 30,
    cautionCrCl: 60,
    guidance: "100% renally excreted: CrCl < 60 mL/min causes rapid toxicity — halve dose and monitor serum levels.",
  },
  {
    drug: "Ibuprofen (NSAID)",
    minCrCl: 30,
    cautionCrCl: 60,
    guidance: "Avoid systemic NSAIDs whenever CrCl < 60 mL/min or in acute volume depletion.",
  },
  {
    drug: "Enalapril (ACEi)",
    minCrCl: 15,
    cautionCrCl: 30,
    guidance: "Start low (2.5 mg) and check U&E in 5–7 days if CrCl < 30 mL/min; stop if Cr rises > 30%.",
  },
];

// ============================================================================
// 5. CHEST X-RAY (CXR) IMAGING & ABCDE REVIEWER DATA
// ============================================================================
interface CxrCase {
  id: string;
  title: string;
  clinicalPresentation: string;
  abcdeAnalysis: {
    airway: string;
    breathing: string;
    cardiac: string;
    diaphragm: string;
    everything: string;
  };
  keyFindings: string[];
  confirmatorySteps: string;
  saStgManagement: string;
  classicSilhouetteSign: string;
}

const CXR_CASES: CxrCase[] = [
  {
    id: "rml_pneumonia",
    title: "Right Middle Lobe (RML) Consolidation",
    clinicalPresentation: "42yo male with acute rigors, fever 39°C, pleuritic right-sided chest pain, and rust-colored sputum.",
    abcdeAnalysis: {
      airway: "Trachea is centrally located without deviation.",
      breathing: "Dense wedge-shaped opacity in the right mid-to-lower zone with prominent air bronchograms.",
      cardiac: "Positive Silhouette Sign: The right heart border is completely obscured / lost by the adjacent consolidated middle lobe (medial segment of RML).",
      diaphragm: "Right hemidiaphragm is clearly visible (distinguishing RML from Right Lower Lobe consolidation, which obscures the diaphragm).",
      everything: "Costophrenic angles sharp, ribs intact, soft tissues normal.",
    },
    keyFindings: [
      "Loss of right heart border (positive silhouette sign).",
      "Air bronchograms (patent bronchi visible against fluid-filled alveolar exudate).",
      "Preservation of right hemidiaphragm silhouette.",
    ],
    classicSilhouetteSign: "Loss of the right atrial border = Middle lobe pathology; Loss of right hemidiaphragm = Lower lobe pathology.",
    confirmatorySteps: "Lateral chest radiograph confirms wedge opacity between horizontal and oblique fissures; sputum Gram stain & culture, blood cultures.",
    saStgManagement: "Empiric community-acquired pneumonia treatment: Amoxicillin 1g oral 8-hourly (outpatient) or Ceftriaxone 1g IV daily + Azithromycin 500mg oral daily (inpatient) as per SA STG.",
  },
  {
    id: "tension_pneumothorax",
    title: "Left Tension Pneumothorax",
    clinicalPresentation: "24yo male following motor vehicle collision with severe dyspnea, cyanosis, distended neck veins, and BP 75/40.",
    abcdeAnalysis: {
      airway: "Marked contralateral tracheal deviation to the RIGHT.",
      breathing: "Complete hyperlucency of the entire left hemithorax with total absence of lung markings; collapsed left lung stump visible at the hilum.",
      cardiac: "Severe mediastinal and cardiac displacement toward the right hemithorax with compression of superior/inferior vena cava.",
      diaphragm: "Depressed / flattened left hemidiaphragm with acute deep sulcus sign.",
      everything: "Subcutaneous emphysema over left lateral chest wall; fractured 4th and 5th left ribs.",
    },
    keyFindings: [
      "Absent vascular markings throughout left hemithorax with visible visceral pleural line.",
      "Contralateral mediastinal shift causing hemodynamic collapse.",
      "Deep sulcus sign in left costophrenic recess.",
    ],
    classicSilhouetteSign: "One-way valve mechanism traps air on inspiration, generating positive intrapleural pressure that kinks venous return.",
    confirmatorySteps: "DO NOT wait for CXR in an unstable patient! Immediate clinical diagnosis and decompression.",
    saStgManagement: "Stat needle thoracostomy (2nd intercostal space mid-clavicular line or 5th intercostal space anterior axillary line) followed immediately by formal intercostal drain (ICD) with underwater seal.",
  },
  {
    id: "pulmonary_edema",
    title: "Acute Cardiogenic Pulmonary Edema",
    clinicalPresentation: "67yo female with history of ischemic cardiomyopathy presenting with acute orthopnea, paroxysmal nocturnal dyspnea, and pink frothy sputum.",
    abcdeAnalysis: {
      airway: "Trachea central.",
      breathing: "Bilateral perihilar airspace consolidation ('Batwing' or 'Butterfly' distribution) with upper lobe venous diversion (cephalization). Kerley B lines visible at peripheral lung bases.",
      cardiac: "Cardiomegaly with Cardiothoracic Ratio (CTR) > 0.55 on PA projection.",
      diaphragm: "Bilateral blunting of costophrenic angles consistent with symmetric transudative pleural effusions.",
      everything: "Prominent pulmonary trunk and enlarged azygos vein shadow (> 10 mm).",
    },
    keyFindings: [
      "Perihilar batwing alveolar opacification.",
      "Kerley B lines (interstitial edema expanding horizontal interlobular septa).",
      "Cardiomegaly + bilateral pleural effusions.",
    ],
    classicSilhouetteSign: "Batwing pattern spares the peripheral 2-3 cm cortex of the lungs due to better lymphatic drainage at the cortex.",
    confirmatorySteps: "Echocardiogram (Ejection fraction assessment), NT-proBNP / BNP, serial troponins and 12-lead ECG.",
    saStgManagement: "High-flow oxygen / CPAP; IV Furosemide 40-80mg stat; Sublingual or IV GTN infusion (if SBP > 100); sit patient upright.",
  },
  {
    id: "apical_tb",
    title: "Post-Primary Pulmonary Tuberculosis (Apical Cavity)",
    clinicalPresentation: "34yo male presenting with 2-month history of productive cough, drenching night sweats, and unintentional 6kg weight loss.",
    abcdeAnalysis: {
      airway: "Trachea mildly retracted to the right due to apical fibro-atelectasis.",
      breathing: "Large thick-walled cavity (3.5 cm) in the right apex with internal lucency, surrounded by patchy fibrocalcific consolidations and 'tree-in-bud' nodularity.",
      cardiac: "Cardiac size normal.",
      diaphragm: "Right hemidiaphragm tented with elevation of the right pulmonary hilum (volume loss).",
      everything: "No rib erosion; apical pleural thickening present.",
    },
    keyFindings: [
      "Thick-walled cavity in upper lobe (classic site of high oxygen tension favoring M. tuberculosis proliferation).",
      "Surrounding satellite nodules and bronchogenic spread.",
      "Ipsilateral hilar elevation and volume loss.",
    ],
    classicSilhouetteSign: "Apical cavitation communicates with the bronchial tree, aerosolizing mycobacteria and conferring high transmission infectivity.",
    confirmatorySteps: "Sputum GeneXpert MTB/RIF (detects M. tuberculosis DNA and rifampicin resistance within 2 hours); mycobacterial smear & culture.",
    saStgManagement: "Immediate respiratory isolation (N95 mask). Standard national 4-drug fixed-dose combination (RHZE: Rifampicin, Isoniazid, Pyrazinamide, Ethambutol) for 2 months intensive phase, followed by RH for 4 months continuation phase.",
  },
];

const HS_AND_TS = [
  { id: "hypovolemia", title: "Hypovolemia", category: "H", clue: "Collapsed neck veins, trauma, active bleeding, dehydration", intervention: "2x large-bore IVs, rapid crystalloid / blood products (MTP)" },
  { id: "hypoxia", title: "Hypoxia", category: "H", clue: "Cyanosis, airway soiling, desaturation, displaced ETT", intervention: "100% FiO2, bag-valve-mask, verify ETT position with EtCO2" },
  { id: "hydrogen", title: "Hydrogen ion (Acidosis)", category: "H", clue: "Known DKA, severe sepsis, ABG pH < 7.0", intervention: "Adequate minute ventilation; consider NaHCO3 50–100 mmol IV" },
  { id: "hypo_hyper_k", title: "Hypo- / Hyperkalemia", category: "H", clue: "Renal failure, peaked T waves, wide QRS", intervention: "10% Calcium Gluconate 10–30 mL IV + Insulin-Dextrose + Salbutamol" },
  { id: "hypothermia", title: "Hypothermia", category: "H", clue: "Drowning, cold exposure, core temp < 32°C", intervention: "Active internal core rewarming; continue CPR until warm" },
  { id: "tension_ptx", title: "Tension Pneumothorax", category: "T", clue: "Tracheal deviation, unilateral hyper-resonance, distended neck veins", intervention: "Needle decompression 2nd ICS MCL or finger thoracostomy 5th ICS" },
  { id: "tamponade", title: "Cardiac Tamponade", category: "T", clue: "Beck's triad (muffled heart sounds, distended neck veins, hypotension)", intervention: "Ultrasound-guided emergency subxiphoid pericardiocentesis" },
  { id: "toxins", title: "Toxins / Overdose", category: "T", clue: "Pinpoint pupils (opioids), wide QRS (TCAs), bradycardia (CCB/BB)", intervention: "Naloxone, Flumazenil, High-dose Insulin, Sodium Bicarb" },
  { id: "thrombosis_pulm", title: "Thrombosis (Pulmonary PE)", category: "T", clue: "Acute RV strain, sudden collapse, DVT history", intervention: "Thrombolysis with Alteplase / Tenecteplase during CPR; 60–90m CPR" },
  { id: "thrombosis_cor", title: "Thrombosis (Coronary STEMI)", category: "T", clue: "Chest pain preceding arrest, post-ROSC ST elevations", intervention: "Post-ROSC 12-lead ECG, immediate cath lab activation for primary PCI" },
];

export const ClinicalDiagnosticsLab: React.FC<ClinicalDiagnosticsLabProps> = ({
  profile,
  onSaveCardsToRecall,
  onAskTutor,
  onLogWeakSpot,
}) => {
  const [activeTab, setActiveTab] = useState<LabModule>("ecg");
  const [labToast, setLabToast] = useState<string | null>(null);

  const showLabToast = (msg: string) => {
    setLabToast(msg);
    window.setTimeout(() => setLabToast(null), 2600);
  };

  // Resuscitation & Acute Care State
  const [selectedResus, setSelectedResus] = useState<
    "acls_arrest" | "anaphylaxis" | "sepsis6" | "status_epilepticus" | "hyperkalemia"
  >("acls_arrest");
  const [arrestRhythmType, setArrestRhythmType] = useState<"shockable" | "non_shockable">("shockable");
  const [cprSeconds, setCprSeconds] = useState<number>(120);
  const [cprRunning, setCprRunning] = useState<boolean>(false);
  const [cprCycleCount, setCprCycleCount] = useState<number>(1);
  const [epiDoseCount, setEpiDoseCount] = useState<number>(0);
  const [shocksDelivered, setShocksDelivered] = useState<number>(0);
  const [metronomeActive, setMetronomeActive] = useState<boolean>(false);
  const [eliminatedHsAndTs, setEliminatedHsAndTs] = useState<Record<string, boolean>>({});
  const [copiedResusNote, setCopiedResusNote] = useState<boolean>(false);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const metronomeIntervalRef = useRef<number | null>(null);

  // Metronome audio click generator (110 bpm ~ 545ms)
  const playMetronomeBeep = () => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === "suspended") {
        void ctx.resume();
      }
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.04);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.05);
    } catch {
      // Audio autoplay restrictions
    }
  };

  useEffect(() => {
    if (metronomeActive && cprRunning) {
      metronomeIntervalRef.current = window.setInterval(playMetronomeBeep, 545); // 110 bpm
    } else {
      if (metronomeIntervalRef.current) {
        window.clearInterval(metronomeIntervalRef.current);
        metronomeIntervalRef.current = null;
      }
    }
    return () => {
      if (metronomeIntervalRef.current) {
        window.clearInterval(metronomeIntervalRef.current);
      }
    };
  }, [metronomeActive, cprRunning]);

  // CPR 2-minute cycle timer countdown
  useEffect(() => {
    if (!cprRunning) return;
    const timer = window.setInterval(() => {
      setCprSeconds((prev) => {
        if (prev <= 1) {
          setCprCycleCount((c) => c + 1);
          return 120;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cprRunning]);

  const handleCopyResusNote = async () => {
    let text = "";
    if (selectedResus === "acls_arrest") {
      text = `=== ACLS CARDIAC ARREST CODE LOG ===\nRhythm Track: ${arrestRhythmType === "shockable" ? "Shockable (VF / Pulseless VT)" : "Non-Shockable (PEA / Asystole)"}\nCPR Cycles Completed: ${cprCycleCount}\nDefibrillations Delivered: ${shocksDelivered}\nEpinephrine 1mg IV Doses: ${epiDoseCount}\nReversible Causes Evaluated (5 H's & 5 T's):\n` +
        HS_AND_TS.map((item) => `- [${eliminatedHsAndTs[item.id] ? "X" : " "}] ${item.title}: ${item.intervention}`).join("\n");
    } else if (selectedResus === "anaphylaxis") {
      text = `=== ACUTE ANAPHYLAXIS RESUSCITATION NOTE ===\nFirst-line: Adrenaline 1:1000 IM anterolateral thigh administered (Adult 0.5 mg = 0.5 mL).\nPosition: Patient flat, legs elevated. High-flow O2 (15 L/min non-rebreather).\nFluids: Rapid crystalloid bolus 1–2 L 0.9% NaCl running.\nAdjuncts: IV Hydrocortisone 200 mg + IV Promethazine 25 mg given.`;
    } else if (selectedResus === "sepsis6") {
      text = `=== SEPSIS-6 / HOUR-1 BUNDLE INITIATION ===\nGive 3: High-flow O2, Broad-spectrum IV Antibiotics, 30 mL/kg Crystalloid bolus.\nTake 3: Blood cultures x2 sets drawn, Blood lactate measured, Foley catheter inserted for hourly UOP.\nTarget: MAP >= 65 mmHg, Lactate clearance > 20% in 2h, UOP >= 0.5 mL/kg/h.`;
    } else if (selectedResus === "status_epilepticus") {
      text = `=== STATUS EPILEPTICUS RESUSCITATION LOG ===\n0–5m: Airway protected, 100% O2, POC Glucose verified.\n5–10m: First-line Lorazepam 4 mg IV given (or Diazepam 10 mg IV).\n10–20m: Second-line Levetiracetam 60 mg/kg IV infusion running.\nICU & Anesthetic team alerted for refractory RSI if seizure > 20 mins.`;
    } else {
      text = `=== ACUTE HYPERKALEMIA (C-BIG-K-DROP) RESUSCITATION ===\n1. Myocardial stabilization: 10% Calcium Gluconate 10 mL IV over 5 mins.\n2. Intracellular shift: 10U Actrapid Insulin in 50 mL 50% Dextrose over 20 min + Salbutamol 10 mg nebulised.\n3. Potassium elimination: Furosemide 40 mg IV + emergent nephrology consult for hemodialysis.`;
    }
    try {
      await navigator.clipboard.writeText(text);
      setCopiedResusNote(true);
      window.setTimeout(() => setCopiedResusNote(false), 2000);
    } catch {}
  };

  // ECG Module State
  const [selectedEcg, setSelectedEcg] = useState<EcgCase>(ECG_CASES[0]);
  const [showEcgAnswer, setShowEcgAnswer] = useState<boolean>(false);
  const [ecgReadStep, setEcgReadStep] = useState<number>(1);

  // Differential Solver State
  const [selectedDiffPreset, setSelectedDiffPreset] = useState<DifferentialCategory>(DIFFERENTIAL_PRESETS[0]);
  const [diffSearchQuery, setDiffSearchQuery] = useState<string>("");
  const [selectedEmergency, setSelectedEmergency] = useState<any | null>(null);

  // Prescribing Advisor State
  const [selectedRx, setSelectedRx] = useState<PrescribingGuideline>(PRESCRIBING_GUIDELINES[0]);
  const [patientWeightKg, setPatientWeightKg] = useState<number>(70);
  const [patientSerumCr, setPatientSerumCr] = useState<number>(85); // µmol/L
  const [patientAge, setPatientAge] = useState<number>(45);
  const [patientGender, setPatientGender] = useState<"male" | "female">("male");
  const [hasPenicillinAllergy, setHasPenicillinAllergy] = useState<boolean>(false);

  // Multi-Drug Interaction State
  const [rxSubTab, setRxSubTab] = useState<"stg" | "interactions">("stg");
  const [selectedInteractionDrugs, setSelectedInteractionDrugs] = useState<string[]>([
    "Warfarin",
    "Fluconazole",
  ]);
  const [customDrugSearch, setCustomDrugSearch] = useState<string>("");

  const detectedInteractions = useMemo(() => {
    const list: DrugInteractionItem[] = [];
    const lowerSelected = selectedInteractionDrugs.map((d) => d.toLowerCase());

    for (const item of DRUG_INTERACTIONS_DB) {
      const drugA = item.drugs[0].toLowerCase();
      const drugB = item.drugs[1].toLowerCase();

      const hasA = lowerSelected.some((d) => drugA.includes(d) || d.includes(drugA));
      const hasB = lowerSelected.some((d) => drugB.includes(d) || d.includes(drugB));

      if (hasA && hasB) {
        list.push(item);
      }
    }
    return list;
  }, [selectedInteractionDrugs]);

  // Cockcroft-Gault CrCl calculation (shared by STG advisor & Drug Safety Checker)
  const calculatedCrCl = Math.round(
    (((140 - patientAge) * patientWeightKg) / (0.814 * (patientSerumCr || 80))) *
      (patientGender === "female" ? 0.85 : 1.0)
  );

  const detectedRenalAlerts = useMemo(() => {
    const lowerSelected = selectedInteractionDrugs.map((d) => d.toLowerCase());
    return RENAL_SAFETY_RULES.filter((rule) => {
      const matched = lowerSelected.some(
        (d) => d === rule.drug.toLowerCase() || d.includes(rule.drug.toLowerCase())
      );
      return matched && calculatedCrCl < rule.cautionCrCl;
    }).map((rule) => ({
      ...rule,
      level: calculatedCrCl < rule.minCrCl ? ("critical" as const) : ("caution" as const),
    }));
  }, [selectedInteractionDrugs, calculatedCrCl]);

  const [copiedInteractionNote, setCopiedInteractionNote] = useState<boolean>(false);

  const handleCopyInteractionReport = async () => {
    const header = `=== CLINICAL PHARMACOVIGILANCE & DRUG-DRUG INTERACTION REPORT ===\nDate: ${new Date().toLocaleDateString()}\nPatient Renal Context (Cockcroft-Gault CrCl): ${calculatedCrCl} mL/min (Serum Cr ${patientSerumCr} µmol/L, ${patientWeightKg} kg)\nScreened Regimen (${selectedInteractionDrugs.length} drugs): ${selectedInteractionDrugs.join(", ")}\n\n`;
    const renalBlock =
      detectedRenalAlerts.length === 0
        ? ""
        : `RENAL THRESHOLD ALERTS (CrCl ${calculatedCrCl} mL/min):\n` +
          detectedRenalAlerts
            .map((r) => `- [${r.level.toUpperCase()}] ${r.drug}: ${r.guidance}`)
            .join("\n") +
          "\n\n";
    const details =
      detectedInteractions.length === 0
        ? "No major CYP3A4/CYP2C9 or pharmacodynamic interactions detected among current selected agents.\n"
        : detectedInteractions
            .map(
              (item, idx) =>
                `[${idx + 1}] ${item.title} (Severity: ${item.severity.toUpperCase()})\n` +
                `- Mechanism: ${item.mechanism}\n` +
                `- Clinical Risk: ${item.clinicalRisk}\n` +
                `- Management / STG Rule: ${item.management}\n`
            )
            .join("\n");
    try {
      await navigator.clipboard.writeText(header + renalBlock + details);
      setCopiedInteractionNote(true);
      window.setTimeout(() => setCopiedInteractionNote(false), 2000);
    } catch {}
  };

  const handleToggleInteractionDrug = (drugName: string) => {
    setSelectedInteractionDrugs((prev) =>
      prev.includes(drugName) ? prev.filter((d) => d !== drugName) : [...prev, drugName]
    );
  };

  // ABG Calculator State
  const [selectedAbgPreset, setSelectedAbgPreset] = useState<AbgPreset>(ABG_PRESETS[0]);
  const [abgPh, setAbgPh] = useState<number>(ABG_PRESETS[0].pH);
  const [abgPco2, setAbgPco2] = useState<number>(ABG_PRESETS[0].pco2);
  const [abgHco3, setAbgHco3] = useState<number>(ABG_PRESETS[0].hco3);
  const [abgNa, setAbgNa] = useState<number>(ABG_PRESETS[0].na);
  const [abgCl, setAbgCl] = useState<number>(ABG_PRESETS[0].cl);
  const [abgPo2, setAbgPo2] = useState<number>(ABG_PRESETS[0].po2);

  const [droppedFeedback, setDroppedFeedback] = useState<string | null>(null);

  const handleDiagnosticFileDrop = async (files: File[]) => {
    if (files.length === 0) return;
    const file = files[0];
    const parsed = await extractAnyFile(file, { maxPdfPages: 10 });
    const text = (parsed.fullText || parsed.previewText).toLowerCase();

    if (text.includes("arrest") || text.includes("acls") || text.includes("resus") || text.includes("cpr") || text.includes("anaphylaxis") || text.includes("sepsis")) {
      setActiveTab("resus");
      setDroppedFeedback(`Extracted "${file.name}" → Routed to Emergency Resuscitation Protocols`);
    } else if (text.includes("ph") || text.includes("pco2") || text.includes("hco3") || text.includes("bicarb")) {
      setActiveTab("abg");
      setDroppedFeedback(`Extracted "${file.name}" → Routed to ABG Acid-Base Calculator`);
    } else if (text.includes("cxr") || text.includes("chest x-ray") || text.includes("silhouette") || text.includes("consolidation") || text.includes("pneumothorax")) {
      setActiveTab("cxr");
      setDroppedFeedback(`Extracted "${file.name}" → Routed to CXR Systematic Reviewer`);
    } else if (text.includes("ecg") || text.includes("stemi") || text.includes("fibrillation") || text.includes("lead") || text.includes("qrs")) {
      setActiveTab("ecg");
      setDroppedFeedback(`Extracted "${file.name}" → Routed to 12-Lead ECG Rhythm Simulator`);
    } else if (text.includes("crcl") || text.includes("creatinine") || text.includes("dosage") || text.includes("antibiotic")) {
      setActiveTab("rx_advisor");
      setDroppedFeedback(`Extracted "${file.name}" → Routed to SA STG Prescribing Advisor`);
    } else {
      setActiveTab("differential");
      setDiffSearchQuery(file.name.replace(/\.[^/.]+$/, ""));
      setDroppedFeedback(`Extracted "${file.name}" → Routed to Emergency Differential Solver`);
    }
  };

  const handleSelectAbgPreset = (preset: AbgPreset) => {

    setSelectedAbgPreset(preset);
    setAbgPh(preset.pH);
    setAbgPco2(preset.pco2);
    setAbgHco3(preset.hco3);
    setAbgNa(preset.na);
    setAbgCl(preset.cl);
    setAbgPo2(preset.po2);
  };

  // ABG Calculations
  const anionGap = Math.round((abgNa - (abgCl + abgHco3)) * 10) / 10;
  const isHighAnionGap = anionGap > 12;
  const expectedWintersPco2 = Math.round((1.5 * abgHco3 + 8) * 10) / 10;
  const wintersLower = Math.round((expectedWintersPco2 - 2) * 10) / 10;
  const wintersUpper = Math.round((expectedWintersPco2 + 2) * 10) / 10;
  const deltaBicarb = 24 - abgHco3;
  const deltaGap = anionGap - 12;
  const deltaRatio = deltaBicarb !== 0 ? Math.round((deltaGap / deltaBicarb) * 100) / 100 : 1;

  // Acid-Base Interpretation Engine
  const getAbgAnalysis = () => {
    let phStatus = "Normal pH (7.35–7.45)";
    if (abgPh < 7.35) phStatus = "Acidemia (pH < 7.35)";
    else if (abgPh > 7.45) phStatus = "Alkalemia (pH > 7.45)";

    let primaryDisorder = "Normal Acid-Base Profile";
    let compensationNote = "";
    let deltaNote = "";

    if (abgPh < 7.35) {
      if (abgHco3 < 22 && abgPco2 > 45) {
        primaryDisorder = "Mixed Metabolic and Respiratory Acidosis";
        compensationNote = "Dual respiratory and metabolic failure (e.g., cardiopulmonary arrest or sepsis with hypoventilation).";
      } else if (abgHco3 < 22) {
        primaryDisorder = isHighAnionGap
          ? "High Anion Gap Metabolic Acidosis (HAGMA)"
          : "Normal Anion Gap Metabolic Acidosis (NAGMA / Hyperchloremic)";

        if (abgPco2 < wintersLower) {
          compensationNote = `Concomitant Respiratory Alkalosis: Measured PaCO2 (${abgPco2} mmHg) is lower than Winter's formula expected range (${wintersLower}–${wintersUpper} mmHg). Patient is hyperventilating beyond expected compensation.`;
        } else if (abgPco2 > wintersUpper) {
          compensationNote = `Concomitant Respiratory Acidosis: Measured PaCO2 (${abgPco2} mmHg) is higher than Winter's formula expected range (${wintersLower}–${wintersUpper} mmHg). Ventilatory exhaustion or intrinsic lung disease.`;
        } else {
          compensationNote = `Appropriate Respiratory Compensation: Measured PaCO2 (${abgPco2} mmHg) falls cleanly within Winter's compensation range (${wintersLower}–${wintersUpper} mmHg).`;
        }

        if (isHighAnionGap) {
          if (deltaRatio < 0.8) {
            deltaNote = `Delta-Delta ratio is ${deltaRatio} (< 0.8): Mixed HAGMA + NAGMA. Bicarbonate drop exceeds the rise in anion gap (e.g., DKA with severe diarrhea or renal tubular acidosis).`;
          } else if (deltaRatio > 2.0) {
            deltaNote = `Delta-Delta ratio is ${deltaRatio} (> 2.0): Mixed HAGMA + pre-existing Metabolic Alkalosis (e.g., DKA with persistent emesis or baseline COPD CO2 retention).`;
          } else {
            deltaNote = `Delta-Delta ratio is ${deltaRatio} (0.8–2.0): Pure High Anion Gap Metabolic Acidosis (uncomplicated HAGMA).`;
          }
        }
      } else if (abgPco2 > 45) {
        primaryDisorder = "Primary Respiratory Acidosis";
        const expectedAcuteHco3 = Math.round((24 + ((abgPco2 - 40) / 10) * 1) * 10) / 10;
        const expectedChronicHco3 = Math.round((24 + ((abgPco2 - 40) / 10) * 3.5) * 10) / 10;
        compensationNote = `Acute compensation expects HCO3 ~${expectedAcuteHco3} mmol/L; Chronic compensation expects HCO3 ~${expectedChronicHco3} mmol/L. Current HCO3 is ${abgHco3} mmol/L.`;
      }
    } else if (abgPh > 7.45) {
      if (abgHco3 > 26 && abgPco2 < 35) {
        primaryDisorder = "Mixed Metabolic and Respiratory Alkalosis";
        compensationNote = "Combined hyperventilation and elevated bicarbonate.";
      } else if (abgHco3 > 26) {
        primaryDisorder = "Primary Metabolic Alkalosis";
        const expectedAlkalosisPco2 = Math.round((0.7 * (abgHco3 - 24) + 40) * 10) / 10;
        compensationNote = `Expected PaCO2 compensation: ~${expectedAlkalosisPco2} mmHg (measured: ${abgPco2} mmHg). Assess urinary chloride to distinguish saline-responsive from saline-resistant alkalosis.`;
      } else if (abgPco2 < 35) {
        primaryDisorder = "Primary Respiratory Alkalosis";
        compensationNote = "Alveolar hyperventilation (e.g., pulmonary embolism, early sepsis, salicylate intoxication, anxiety, mechanical overventilation).";
      }
    } else {
      if (isHighAnionGap) {
        primaryDisorder = "High Anion Gap Metabolic Acidosis (Masked by mixed disorder)";
        deltaNote = `Anion Gap is elevated (${anionGap} mmol/L > 12). A high anion gap is NEVER physiological, even when pH is strictly normal.`;
      } else if (abgHco3 < 22 || abgPco2 < 35 || abgHco3 > 26 || abgPco2 > 45) {
        primaryDisorder = "Fully Compensated Acid-Base Disturbance";
        compensationNote = "pH has returned to the normal range through active renal or pulmonary compensatory shifts.";
      }
    }

    let oxygenationStatus = "Adequate Oxygenation";
    if (abgPo2 < 60) {
      oxygenationStatus = "Severe Hypoxemic Respiratory Failure (PaO2 < 60 mmHg / SpO2 < 90% on room air)";
    } else if (abgPo2 < 80) {
      oxygenationStatus = "Mild-to-Moderate Hypoxemia (PaO2 60–80 mmHg)";
    }

    return {
      phStatus,
      primaryDisorder,
      compensationNote,
      deltaNote,
      oxygenationStatus,
    };
  };

  // CXR Module State
  const [selectedCxr, setSelectedCxr] = useState<CxrCase>(CXR_CASES[0]);
  const [activeAbcdeStep, setActiveAbcdeStep] = useState<"airway" | "breathing" | "cardiac" | "diaphragm" | "everything">("airway");
  const [showCxrSilhouetteHint, setShowCxrSilhouetteHint] = useState<boolean>(true);

  const abgResult = getAbgAnalysis();

  return (
    <div className="flex-1 flex flex-col h-full bg-[var(--bg-canvas)] text-[var(--text-primary)] overflow-hidden">
      {/* Header Banner */}
      <div className="px-6 py-4 bg-[var(--bg-surface)] border-b border-[var(--border-dim)] flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--color-accent)] mb-0.5">
            <Zap className="w-3.5 h-3.5" />
            <span>AMBOSS &amp; STG-Grade Clinical Diagnostics Lab</span>
          </div>
          <h1 className="text-xl font-bold tracking-tight">Diagnostics, ECG &amp; Imaging Suite</h1>
          <p className="text-xs text-[var(--text-muted)]">
            12-Lead ECG simulator, emergency differential solver, SA STG prescribing advisor, ABG acid-base calculator &amp; CXR reviewer.
          </p>
        </div>

        {/* Tab Switcher */}
        <div className="flex items-center p-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] overflow-x-auto max-w-full shrink-0">
          <button
            onClick={() => setActiveTab("ecg")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
              activeTab === "ecg"
                ? "bg-[var(--bg-surface)] text-[var(--color-accent)] shadow-xs"
                : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            <span>ECG Simulator</span>
          </button>

          <button
            onClick={() => setActiveTab("differential")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
              activeTab === "differential"
                ? "bg-[var(--bg-surface)] text-[var(--color-accent)] shadow-xs"
                : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            }`}
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>Differential Solver</span>
          </button>

          <button
            onClick={() => setActiveTab("rx_advisor")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
              activeTab === "rx_advisor"
                ? "bg-[var(--bg-surface)] text-[var(--color-accent)] shadow-xs"
                : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Pill className="w-3.5 h-3.5" />
            <span>Prescribing Guide</span>
          </button>

          <button
            onClick={() => setActiveTab("abg")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
              activeTab === "abg"
                ? "bg-[var(--bg-surface)] text-[var(--color-accent)] shadow-xs"
                : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Wind className="w-3.5 h-3.5" />
            <span>ABG Calculator</span>
          </button>

          <button
            onClick={() => setActiveTab("cxr")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
              activeTab === "cxr"
                ? "bg-[var(--bg-surface)] text-[var(--color-accent)] shadow-xs"
                : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>CXR Reviewer</span>
          </button>

          <button
            onClick={() => setActiveTab("resus")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
              activeTab === "resus"
                ? "bg-[var(--bg-surface)] text-[var(--color-accent)] shadow-xs"
                : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            <span>Resus & Acute Care</span>
          </button>
        </div>
      </div>

      {/* Main Body */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
        {/* Universal Diagnostic Drop Box */}
        <div className="max-w-5xl mx-auto">
          <div className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-3 shadow-xs">
            <FileDropzone
              compact
              title="Drop ECG strip, CXR report, ABG panel, or patient lab PDF here"
              subtitle="Automatically detects investigation type and routes to the right diagnostic analyzer"
              onFilesSelected={handleDiagnosticFileDrop}
            />
            {droppedFeedback && (
              <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 text-center pt-2">
                ✓ {droppedFeedback}
              </p>
            )}
            {labToast && (
              <p className="text-[11px] font-semibold text-[var(--color-accent)] text-center pt-2">
                ✓ {labToast}
              </p>
            )}
          </div>
        </div>

        {/* ================================================================= */}
        {/* TAB 1: 12-LEAD ECG & RHYTHM SIMULATOR                            */}
        {/* ================================================================= */}
        {activeTab === "ecg" && (

          <div className="max-w-5xl mx-auto space-y-6">
            {/* Case Selection Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {ECG_CASES.map((item) => (
                <button
                  key={item.id}
                  onClick={() => {
                    setSelectedEcg(item);
                    setShowEcgAnswer(false);
                    setEcgReadStep(1);
                  }}
                  className={`text-left p-3.5 rounded-2xl border transition-colors ${
                    selectedEcg.id === item.id
                      ? "border-[var(--color-accent)] bg-[var(--color-accent-soft)] shadow-xs"
                      : "border-[var(--border-dim)] bg-[var(--bg-surface)] hover:border-[var(--border-bright)]"
                  }`}
                >
                  <span className="text-[10px] font-mono uppercase text-[var(--color-accent)] font-bold tabular-nums">
                    {item.rateBpm} BPM
                  </span>
                  <h3 className="font-semibold text-xs mt-0.5 line-clamp-1">{item.name}</h3>
                  <p className="text-[11px] text-[var(--text-muted)] mt-1 line-clamp-1">
                    {item.leadsAffected}
                  </p>
                </button>
              ))}
            </div>

            {/* Rhythm Strip Display (Standard ECG Grid) */}
            <div className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-6 shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[var(--border-dim)] pb-3">
                <div className="flex items-center gap-2">
                  <Activity className="w-5 h-5 text-rose-600 dark:text-rose-400" />
                  <div>
                    <h2 className="text-base font-bold">{selectedEcg.name}</h2>
                    <span className="text-xs font-mono text-[var(--text-muted)] tabular-nums">
                      Paper Speed: 25 mm/s · Voltage: 10 mm/mV · Lead II Continuous Strip
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    onClick={() => setShowEcgAnswer((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--color-accent)] text-white text-xs font-semibold hover:opacity-90 transition-opacity whitespace-nowrap cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{showEcgAnswer ? "Hide Interpretation" : "Reveal Answer & Management"}</span>
                  </button>
                  {onSaveCardsToRecall && (
                    <button
                      type="button"
                      onClick={() => {
                        onSaveCardsToRecall("Diagnostics & ECG Pearls", "ECG Interpretation", [
                          {
                            front: `12-Lead ECG (${selectedEcg.rateBpm} bpm · ${selectedEcg.leadsAffected}): ${selectedEcg.rhythm}`,
                            back: `${selectedEcg.name} — ${selectedEcg.initialManagementSA}`,
                            clinicalPearl: selectedEcg.clinicalTrap,
                            highYieldTag: "ECG",
                          },
                        ]);
                        showLabToast(`Saved "${selectedEcg.name}" to Active Recall`);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-xs font-semibold text-[var(--color-accent)] hover:border-[var(--color-accent)] whitespace-nowrap cursor-pointer"
                    >
                      <Layers className="w-3.5 h-3.5" />
                      + Flashcard
                    </button>
                  )}
                  {onAskTutor && (
                    <button
                      type="button"
                      onClick={() =>
                        onAskTutor(
                          `Walk me through this ECG step-by-step: ${selectedEcg.name} (${selectedEcg.rateBpm} bpm, ${selectedEcg.rhythm}). Explain pathophysiology (${selectedEcg.pathophysiology}), SA STG management, and this trap: ${selectedEcg.clinicalTrap}`
                        )
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--color-accent)] whitespace-nowrap cursor-pointer"
                    >
                      <MessageSquarePlus className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                      Discuss
                    </button>
                  )}
                  {onLogWeakSpot && (
                    <button
                      type="button"
                      onClick={() => {
                        onLogWeakSpot(selectedEcg.name, "quiz", selectedEcg.clinicalTrap);
                        showLabToast(`Flagged "${selectedEcg.name}" in Weak Spots`);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-amber-300 dark:border-amber-800/60 bg-amber-50 dark:bg-amber-950/30 text-xs font-semibold text-amber-700 dark:text-amber-300 whitespace-nowrap cursor-pointer"
                    >
                      <AlertTriangle className="w-3.5 h-3.5" />
                      Flag Weak Spot
                    </button>
                  )}
                </div>
              </div>

              {/* Realistic ECG Paper Graphic */}
              <div
                className="w-full h-44 rounded-2xl border border-rose-300 dark:border-rose-950/60 overflow-hidden relative flex items-center shadow-inner"
                style={{
                  backgroundColor: "#fff5f5",
                  backgroundImage: `
                    linear-gradient(to right, rgba(239, 68, 68, 0.18) 1px, transparent 1px),
                    linear-gradient(to bottom, rgba(239, 68, 68, 0.18) 1px, transparent 1px),
                    linear-gradient(to right, rgba(239, 68, 68, 0.4) 1px, transparent 1px),
                    linear-gradient(to bottom, rgba(239, 68, 68, 0.4) 1px, transparent 1px)
                  `,
                  backgroundSize: "6px 6px, 6px 6px, 30px 30px, 30px 30px",
                }}
              >
                {/* Calibration Box */}
                <div className="absolute left-3 bottom-3 text-[10px] font-mono text-rose-700 bg-rose-100/80 px-2 py-0.5 rounded">
                  1 mV = 10 mm
                </div>

                {/* Waveform SVG */}
                <svg className="w-full h-full" viewBox="0 0 400 100" preserveAspectRatio="none">
                  {/* Waveform repeat 1 */}
                  <polyline
                    fill="none"
                    stroke="#b91c1c"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={selectedEcg.svgPoints}
                  />
                  {/* Repeated waveform for continuity */}
                  <g transform="translate(140, 0)">
                    <polyline
                      fill="none"
                      stroke="#b91c1c"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points={selectedEcg.svgPoints}
                    />
                  </g>
                  <g transform="translate(280, 0)">
                    <polyline
                      fill="none"
                      stroke="#b91c1c"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points={selectedEcg.svgPoints}
                    />
                  </g>
                </svg>
              </div>

              {/* 5-Step Systematic Clinical Read Tool */}
              <div className="p-4 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] space-y-3">
                <span className="text-xs font-mono uppercase tracking-wider text-[var(--color-accent)] font-bold">
                  Systematic 5-Step ECG Read Checklist
                </span>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {[
                    { step: 1, title: "1. Rate", value: `${selectedEcg.rateBpm} bpm` },
                    { step: 2, title: "2. Rhythm", value: selectedEcg.rhythm.split(" ")[0] },
                    { step: 3, title: "3. Axis", value: selectedEcg.axis.split(" ")[0] },
                    { step: 4, title: "4. Hypertrophy", value: "Sokolow Normal" },
                    { step: 5, title: "5. Infarction", value: selectedEcg.leadsAffected.split(" ")[0] },
                  ].map((s) => (
                    <button
                      key={s.step}
                      onClick={() => setEcgReadStep(s.step)}
                      className={`p-2 rounded-xl text-left border transition-all ${
                        ecgReadStep === s.step
                          ? "bg-[var(--bg-surface)] border-[var(--color-accent)] shadow-xs"
                          : "border-transparent hover:bg-[var(--bg-surface)]/70"
                      }`}
                    >
                      <span className="block text-[11px] font-bold text-[var(--text-muted)]">
                        {s.title}
                      </span>
                      <span className="text-xs font-semibold truncate block mt-0.5 tabular-nums">{s.value}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Revealed Analysis & Management */}
              {showEcgAnswer && (
                <div className="p-5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/25 border border-emerald-200 dark:border-emerald-800/40 space-y-4">
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    <div>
                      <h4 className="font-bold text-sm text-emerald-900 dark:text-emerald-200">
                        Definitive Diagnosis: {selectedEcg.name}
                      </h4>
                      <p className="text-xs text-emerald-800/90 dark:text-emerald-300/90 mt-1 leading-relaxed">
                        {selectedEcg.pathophysiology}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-emerald-200/60 dark:border-emerald-800/40 text-xs">
                    <div>
                      <span className="font-bold text-emerald-900 dark:text-emerald-200 block mb-1">
                        First-Line Management (SA STG / Resus):
                      </span>
                      <p className="leading-relaxed text-emerald-800 dark:text-emerald-300">
                        {selectedEcg.initialManagementSA}
                      </p>
                    </div>

                    <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/50">
                      <span className="font-bold text-amber-900 dark:text-amber-200 flex items-center gap-1.5 mb-1">
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                        High-Yield Exam Trap:
                      </span>
                      <p className="leading-relaxed text-amber-800 dark:text-amber-300">
                        {selectedEcg.clinicalTrap}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ================================================================= */}
        {/* TAB 2: CLINICAL DIFFERENTIAL MATRIX & SOLVER                      */}
        {/* ================================================================= */}
        {activeTab === "differential" && (
          <div className="max-w-5xl mx-auto space-y-6">
            {/* Chief Complaint Selector */}
            <div className="rounded-3xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-6 shadow-xs space-y-4">
              <div>
                <span className="text-xs font-mono uppercase tracking-wider text-[var(--color-accent)] font-bold">
                  AMBOSS-Style Diagnostic Probability Matrix
                </span>
                <h2 className="text-lg font-bold mt-1">Select Chief Complaint or Symptom Presentation</h2>
              </div>

              <div className="flex flex-wrap gap-2">
                {DIFFERENTIAL_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    onClick={() => {
                      setSelectedDiffPreset(preset);
                      setSelectedEmergency(null);
                    }}
                    className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all whitespace-nowrap ${
                      selectedDiffPreset.id === preset.id
                        ? "bg-[var(--color-accent)] text-white shadow-xs"
                        : "bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[var(--border-bright)] border border-[var(--border-dim)]"
                    }`}
                  >
                    {preset.chiefComplaint}
                  </button>
                ))}
              </div>

              <div className="p-3 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-center gap-2">
                  <Info className="w-4 h-4 text-[var(--color-accent)] shrink-0" />
                  <span>
                    <strong>Clinical Vignette: </strong>
                    {selectedDiffPreset.demographicHint}
                  </span>
                </div>
                {(onSaveCardsToRecall || onAskTutor) && (
                  <div className="flex items-center gap-1.5 shrink-0">
                    {onSaveCardsToRecall && (
                      <button
                        type="button"
                        onClick={() => {
                          const mustNotMiss = selectedDiffPreset.cantMissEmergencies
                            .map((e) => e.name)
                            .join(", ");
                          onSaveCardsToRecall("Diagnostics & ECG Pearls", "Differential Diagnosis", [
                            {
                              front: `Presentation: ${selectedDiffPreset.chiefComplaint} (${selectedDiffPreset.demographicHint}) — Top Must-Not-Miss Emergencies?`,
                              back: mustNotMiss || selectedDiffPreset.mostLikely.map((m) => m.name).join(", "),
                              clinicalPearl: `Watch for traps: ${selectedDiffPreset.lookAlikesTraps.map((t) => t.name).slice(0, 3).join(", ")}`,
                              highYieldTag: selectedDiffPreset.chiefComplaint,
                            },
                          ]);
                          showLabToast(`Saved "${selectedDiffPreset.chiefComplaint}" matrix card`);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-surface)] text-[11px] font-semibold text-[var(--color-accent)] hover:border-[var(--color-accent)] whitespace-nowrap cursor-pointer"
                      >
                        <Layers className="w-3 h-3" />
                        + Flashcard
                      </button>
                    )}
                    {onAskTutor && (
                      <button
                        type="button"
                        onClick={() =>
                          onAskTutor(
                            `Run a focused Socratic diagnostic approach to ${selectedDiffPreset.chiefComplaint} (${selectedDiffPreset.demographicHint}), comparing the must-not-miss emergencies (${selectedDiffPreset.cantMissEmergencies.map((e) => e.name).join(", ")}) and bedside rule-out investigations.`
                          )
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-surface)] text-[11px] font-semibold text-[var(--text-primary)] hover:border-[var(--color-accent)] whitespace-nowrap cursor-pointer"
                      >
                        <MessageSquarePlus className="w-3 h-3 text-[var(--color-accent)]" />
                        Discuss
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Differential Breakdown: Can't Miss vs Most Likely vs Look-Alikes */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Column 1: Must Not Miss Emergencies */}
              <div className="rounded-3xl border border-rose-200 dark:border-rose-900/40 bg-rose-50/30 dark:bg-rose-950/10 p-5 space-y-4">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="w-5 h-5 text-rose-600" />
                  <div>
                    <h3 className="font-bold text-sm text-rose-900 dark:text-rose-200">
                      Must-Not-Miss Emergencies
                    </h3>
                    <span className="text-[11px] text-rose-700 dark:text-rose-400">Rule out immediately</span>
                  </div>
                </div>

                <div className="space-y-3">
                  {selectedDiffPreset.cantMissEmergencies.map((em, idx) => (
                    <div
                      key={idx}
                      onClick={() => setSelectedEmergency(em)}
                      className="p-3.5 rounded-2xl bg-[var(--bg-surface)] border border-rose-200 dark:border-rose-800/40 shadow-xs cursor-pointer hover:border-rose-500 transition-all space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-xs">{em.name}</span>
                        <span className="text-[10px] font-mono font-bold text-rose-700 dark:text-rose-300 shrink-0 tabular-nums">
                          {em.probability}
                        </span>
                      </div>
                      <p className="text-[11px] text-[var(--text-muted)] leading-relaxed line-clamp-2">
                        {em.distinguishingSigns}
                      </p>
                      <div className="text-[11px] font-medium text-[var(--color-accent)] flex items-center gap-1 pt-1">
                        <span>Best Initial: {em.bestInitialTest}</span>
                        <ArrowRight className="w-3 h-3" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Column 2: Most Likely Diagnoses */}
              <div className="rounded-3xl border border-[var(--border-dim)] bg-[var(--bg-elevated)]/60 p-5 space-y-4">
                <div className="flex items-center gap-2">
                  <ClipboardList className="w-5 h-5 text-[var(--color-accent)]" />
                  <div>
                    <h3 className="font-bold text-sm text-[var(--text-primary)]">
                      Most Common / Likely
                    </h3>
                    <span className="text-[11px] text-[var(--text-muted)]">High pre-test probability</span>
                  </div>
                </div>

                <div className="space-y-3">
                  {selectedDiffPreset.mostLikely.map((lk, idx) => (
                    <div
                      key={idx}
                      className="p-3.5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-dim)] shadow-xs space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-xs">{lk.name}</span>
                        <span className="text-[10px] font-mono font-bold text-[var(--color-accent)] shrink-0 tabular-nums">
                          {lk.probability}
                        </span>
                      </div>
                      <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                        {lk.distinguishingSigns}
                      </p>
                      <div className="p-2 rounded-xl bg-[var(--bg-elevated)] text-[11px]">
                        <strong>First-line STG: </strong>
                        <span>{lk.saStgAction}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Column 3: Exam Traps & Look-Alikes */}
              <div className="rounded-3xl border border-amber-200 dark:border-amber-900/40 bg-amber-50/30 dark:bg-amber-950/10 p-5 space-y-4">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5 text-amber-600" />
                  <div>
                    <h3 className="font-bold text-sm text-amber-900 dark:text-amber-200">
                      Look-Alikes & Exam Traps
                    </h3>
                    <span className="text-[11px] text-amber-700 dark:text-amber-400">High-yield board pearls</span>
                  </div>
                </div>

                <div className="space-y-3">
                  {selectedDiffPreset.lookAlikesTraps.map((tr, idx) => (
                    <div
                      key={idx}
                      className="p-3.5 rounded-2xl bg-[var(--bg-surface)] border border-amber-200 dark:border-amber-800/40 shadow-xs space-y-2"
                    >
                      <span className="font-bold text-xs text-amber-900 dark:text-amber-200 block">
                        {tr.name}
                      </span>
                      <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                        <strong>Why it mimics: </strong>
                        {tr.whyItMimics}
                      </p>
                      <div className="p-2.5 rounded-xl bg-amber-100/70 dark:bg-amber-950/40 text-[11px] text-amber-900 dark:text-amber-200 leading-snug">
                        <strong>Key Distinction: </strong>
                        {tr.highYieldPearl}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Emergency Detail Focus Modal / Card */}
            {selectedEmergency && (
              <div className="p-5 rounded-3xl border border-[var(--color-accent)] bg-[var(--bg-surface)] shadow-md space-y-3 animate-in fade-in duration-200">
                <div className="flex items-center justify-between border-b border-[var(--border-dim)] pb-2">
                  <div className="flex items-center gap-2">
                    <ShieldAlert className="w-5 h-5 text-rose-600" />
                    <h3 className="text-sm font-bold">{selectedEmergency.name} — Workup & STG Action</h3>
                  </div>
                  <button
                    onClick={() => setSelectedEmergency(null)}
                    className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  >
                    Close
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs pt-1">
                  <div>
                    <span className="font-bold text-[var(--text-muted)] block mb-1">
                      Best Initial Screening:
                    </span>
                    <p className="font-semibold text-[var(--color-accent)]">
                      {selectedEmergency.bestInitialTest}
                    </p>
                  </div>

                  <div>
                    <span className="font-bold text-[var(--text-muted)] block mb-1">
                      Confirmatory Gold Standard:
                    </span>
                    <p className="font-semibold text-emerald-700 dark:text-emerald-300">
                      {selectedEmergency.confirmatoryGoldStandard}
                    </p>
                  </div>

                  <div>
                    <span className="font-bold text-[var(--text-muted)] block mb-1">
                      Emergency STG Treatment:
                    </span>
                    <p className="leading-relaxed">{selectedEmergency.saStgAction}</p>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ================================================================= */}
        {/* TAB 3: STG & ANTIMICROBIAL PRESCRIBING ADVISOR                   */}
        {/* ================================================================= */}
        {activeTab === "rx_advisor" && (
          <div className="max-w-5xl mx-auto space-y-6">
            {/* Sub-Tab Navigation Switcher */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-dim)] shadow-xs">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setRxSubTab("stg")}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                    rxSubTab === "stg"
                      ? "bg-[var(--color-accent)] text-white shadow-xs"
                      : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  Condition STG &amp; Renal CrCl
                </button>
                <button
                  type="button"
                  onClick={() => setRxSubTab("interactions")}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors flex items-center gap-1.5 ${
                    rxSubTab === "interactions"
                      ? "bg-[var(--color-accent)] text-white shadow-xs"
                      : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <ShieldAlert className="w-3.5 h-3.5" />
                  <span>Drug-Drug Interaction Checker</span>
                  {detectedInteractions.length > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-rose-600 text-white font-bold leading-none">
                      {detectedInteractions.length}
                    </span>
                  )}
                </button>
              </div>

              <span className="text-[11px] text-[var(--text-muted)] font-mono">
                {rxSubTab === "stg" ? "SA STG / EML Hospital Guidelines" : "Pharmacovigilance CYP & Pharmacodynamic Safety"}
              </span>
            </div>

            {/* SUB-VIEW 1: CONDITION STG & RENAL CRCL */}
            {rxSubTab === "stg" && (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Prescribing Selector */}
                <div className="lg:col-span-2 rounded-3xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-6 shadow-xs space-y-4">
                  <div>
                    <span className="text-xs font-mono uppercase tracking-wider text-[var(--color-accent)] font-bold">
                      South African STG/EML Hospital Prescribing
                    </span>
                    <h2 className="text-lg font-bold mt-1">Select Clinical Condition</h2>
                  </div>

                <div className="flex flex-wrap gap-2">
                  {PRESCRIBING_GUIDELINES.map((g) => (
                    <button
                      key={g.id}
                      onClick={() => setSelectedRx(g)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all whitespace-nowrap ${
                        selectedRx.id === g.id
                          ? "bg-[var(--color-accent)] text-white shadow-xs"
                          : "bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-dim)] hover:border-[var(--border-bright)]"
                      }`}
                    >
                      {g.condition}
                    </button>
                  ))}
                </div>

                {/* Patient Context Toggles */}
                <div className="p-4 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      id="penicillinAllergy"
                      checked={hasPenicillinAllergy}
                      onChange={(e) => setHasPenicillinAllergy(e.target.checked)}
                      className="rounded accent-[var(--color-accent)] w-4 h-4"
                    />
                    <label htmlFor="penicillinAllergy" className="font-semibold cursor-pointer">
                      Patient Has Penicillin / Beta-Lactam Allergy
                    </label>
                  </div>

                  <span className="text-emerald-700 dark:text-emerald-300 font-semibold text-[11px]">
                    Pregnancy Safety: {selectedRx.pregnancySafety}
                  </span>
                </div>

                {/* Prescribing Guidance Card */}
                <div className="space-y-4 pt-2">
                  <div className="p-4 rounded-2xl border border-[var(--border-dim)] bg-[var(--color-accent-soft)] space-y-2">
                    <span className="text-xs font-bold text-[var(--text-primary)] block">
                      {hasPenicillinAllergy
                        ? "Penicillin-Allergic Alternative Regimen:"
                        : "First-Line Empiric Regimen (SA STG):"}
                    </span>
                    <p className="text-sm font-semibold text-[var(--color-accent)]">
                      {hasPenicillinAllergy
                        ? selectedRx.penicillinAllergyAlternative
                        : selectedRx.firstLineRegimen}
                    </p>
                    <span className="text-xs text-[var(--text-muted)] block tabular-nums">
                      Standard Duration: {selectedRx.durationDays}
                    </span>
                  </div>

                  {/* Renal Adjustment Callout */}
                  <div className="p-4 rounded-2xl border border-amber-200 dark:border-amber-900/40 bg-amber-50/30 dark:bg-amber-950/15 space-y-1">
                    <span className="text-xs font-bold text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
                      <Calculator className="w-3.5 h-3.5 text-amber-600" />
                      Renal Dose Adjustment & Pharmacokinetics:
                    </span>
                    <p className="text-xs text-amber-800 dark:text-amber-300 leading-relaxed">
                      {selectedRx.renalAdjustmentNote}
                    </p>
                  </div>

                  {/* High-Yield Clinical Pearls */}
                  <div className="p-4 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-dim)] space-y-2">
                    <span className="text-xs font-mono uppercase tracking-wider text-[var(--color-accent)] font-bold">
                      National STG Clinical Pearls & Ward Rules:
                    </span>
                    <ul className="space-y-1.5 text-xs text-[var(--text-primary)]">
                      {selectedRx.highYieldStgPearls.map((pearl, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                          <span>{pearl}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>

              {/* Side Panel: Cockcroft-Gault Renal Function Calculator */}
              <div className="rounded-3xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-6 shadow-xs space-y-5">
                <div className="flex items-center gap-2">
                  <Calculator className="w-5 h-5 text-[var(--color-accent)]" />
                  <div>
                    <h3 className="font-bold text-sm">Cockcroft-Gault CrCl</h3>
                    <span className="text-[11px] text-[var(--text-muted)]">
                      Estimate creatinine clearance for drug dosing
                    </span>
                  </div>
                </div>

                <div className="space-y-3 text-xs">
                  <div>
                    <label className="block text-[11px] font-medium text-[var(--text-muted)] mb-1">
                      Patient Age (Years)
                    </label>
                    <input
                      type="number"
                      value={patientAge}
                      onChange={(e) => setPatientAge(Number(e.target.value) || 18)}
                      className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-xs font-semibold tabular-nums"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-[var(--text-muted)] mb-1">
                      Weight (kg)
                    </label>
                    <input
                      type="number"
                      value={patientWeightKg}
                      onChange={(e) => setPatientWeightKg(Number(e.target.value) || 40)}
                      className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-xs font-semibold tabular-nums"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-[var(--text-muted)] mb-1">
                      Serum Creatinine (µmol/L)
                    </label>
                    <input
                      type="number"
                      value={patientSerumCr}
                      onChange={(e) => setPatientSerumCr(Number(e.target.value) || 50)}
                      className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-xs font-semibold tabular-nums"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-[var(--text-muted)] mb-1">
                      Gender
                    </label>
                    <div className="flex gap-2">
                      <button
                        onClick={() => setPatientGender("male")}
                        className={`flex-1 py-1.5 rounded-xl border text-xs font-semibold ${
                          patientGender === "male"
                            ? "bg-[var(--color-accent)] text-white border-[var(--color-accent)]"
                            : "border-[var(--border-dim)]"
                        }`}
                      >
                        Male
                      </button>
                      <button
                        onClick={() => setPatientGender("female")}
                        className={`flex-1 py-1.5 rounded-xl border text-xs font-semibold ${
                          patientGender === "female"
                            ? "bg-[var(--color-accent)] text-white border-[var(--color-accent)]"
                            : "border-[var(--border-dim)]"
                        }`}
                      >
                        Female (0.85)
                      </button>
                    </div>
                  </div>
                </div>

                {/* Result Card */}
                <div className="p-4 rounded-2xl bg-[var(--color-accent-soft)] border border-[var(--color-accent)]/30 text-center space-y-1">
                  <span className="text-[10px] font-mono uppercase text-[var(--color-accent)] font-bold">
                    Estimated Creatinine Clearance
                  </span>
                  <div className="text-2xl font-bold font-mono text-[var(--color-accent)] tabular-nums">
                    {calculatedCrCl} <span className="text-xs font-normal">mL/min</span>
                  </div>
                  <span className="text-[11px] text-[var(--text-muted)] block">
                    {calculatedCrCl > 60
                      ? "Normal Renal Function"
                      : calculatedCrCl >= 30
                      ? "Moderate Impairment (Dose reduction likely)"
                      : "Severe Impairment (Check STG cutoffs)"}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* SUB-VIEW 2: MULTI-DRUG INTERACTION & SAFETY CHECKER */}
          {rxSubTab === "interactions" && (
            <div className="space-y-6">
              {/* Control Header & Presets */}
              <div className="rounded-3xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-6 shadow-xs space-y-5">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <ShieldAlert className="w-5 h-5 text-[var(--color-accent)]" />
                      <h2 className="text-base font-bold">Drug-Drug Interaction &amp; Pharmacovigilance Screen</h2>
                    </div>
                    <p className="text-xs text-[var(--text-muted)] mt-1">
                      Cross-checks CYP3A4/CYP2C9 enzyme inhibition, QT interval prolongation, hyperkalemia, and additive nephrotoxicity across South African STG and hospital regimens.
                    </p>
                  </div>

                  <div className="flex items-center gap-2 self-start md:self-auto shrink-0">
                    <button
                      type="button"
                      onClick={handleCopyInteractionReport}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--border-dim)] text-xs font-semibold hover:bg-[var(--bg-elevated)] transition-colors"
                    >
                      {copiedInteractionNote ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          <span className="text-emerald-700 dark:text-emerald-300">Copied Report</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy Report</span>
                        </>
                      )}
                    </button>
                    {selectedInteractionDrugs.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setSelectedInteractionDrugs([])}
                        className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-rose-200 dark:border-rose-900/40 text-rose-600 text-xs font-medium hover:bg-rose-50 dark:hover:bg-rose-950/20 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Clear All</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Patient Renal Context Strip (CrCl / eGFR Integration) */}
                <div className="p-3.5 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-3 flex-wrap">
                    <span className="font-semibold text-[var(--text-primary)]">
                      Patient CrCl Context:
                    </span>
                    <span
                      className={`font-mono font-bold tabular-nums px-2 py-0.5 rounded-lg border ${
                        calculatedCrCl < 30
                          ? "bg-rose-500/15 border-rose-500/40 text-rose-700 dark:text-rose-300"
                          : calculatedCrCl < 60
                          ? "bg-amber-500/15 border-amber-500/40 text-amber-700 dark:text-amber-300"
                          : "bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300"
                      }`}
                    >
                      {calculatedCrCl} mL/min
                    </span>
                    <label className="inline-flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                      <span>Serum Cr (µmol/L):</span>
                      <input
                        type="number"
                        min={20}
                        max={1200}
                        value={patientSerumCr}
                        onChange={(e) => setPatientSerumCr(Math.max(20, Number(e.target.value) || 80))}
                        className="w-20 px-2 py-1 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-surface)] text-xs font-mono tabular-nums text-[var(--text-primary)]"
                      />
                    </label>
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[11px] text-[var(--text-muted)] mr-1">Quick Renal Preset:</span>
                    {[
                      { label: "Normal (Cr 85)", cr: 85 },
                      { label: "CKD3 (Cr 165)", cr: 165 },
                      { label: "Severe AKI (Cr 320)", cr: 320 },
                    ].map((rp) => (
                      <button
                        key={rp.label}
                        type="button"
                        onClick={() => setPatientSerumCr(rp.cr)}
                        className={`px-2 py-1 rounded-lg border text-[11px] font-medium transition-colors cursor-pointer ${
                          patientSerumCr === rp.cr
                            ? "border-[var(--color-accent)] bg-[var(--color-accent-soft)] text-[var(--color-accent)]"
                            : "border-[var(--border-dim)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                        }`}
                      >
                        {rp.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Polypharmacy & SA Ward Regimen Quick Presets */}
                <div className="space-y-2">
                  <span className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)] font-semibold block">
                    SA Ward Regimens &amp; High-Yield Scenarios (1-Click Presets)
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {[
                      { label: "SA TB/HIV Co-therapy (TDF + Dolutegravir + Rifampicin)", drugs: ["Rifampicin", "Dolutegravir", "Tenofovir (TDF)"] },
                      { label: "AKI 'Triple Whammy' (ACEi + NSAID + Furosemide)", drugs: ["Enalapril (ACEi)", "Ibuprofen (NSAID)", "Furosemide"] },
                      { label: "CHF Quadruple Check (ACEi + Spironolactone + Furosemide)", drugs: ["Enalapril (ACEi)", "Spironolactone", "Furosemide"] },
                      { label: "Diabetes + Renal VTE (Metformin + Enoxaparin)", drugs: ["Metformin", "Enoxaparin"] },
                      { label: "Warfarin + Fluconazole (CYP2C9)", drugs: ["Warfarin", "Fluconazole"] },
                      { label: "Post-STEMI Sepsis (Simvastatin + Clarithromycin)", drugs: ["Simvastatin", "Clarithromycin", "Enalapril (ACEi)"] },
                      { label: "Arrhythmia QT Prolongation (Amiodarone + Citalopram)", drugs: ["Amiodarone", "Citalopram"] },
                      { label: "ED + Angina Shock (Sildenafil + Nitrates)", drugs: ["Sildenafil", "Isosorbide Mononitrate / GTN"] },
                      { label: "Dual Nephrotoxicity (Gentamicin + Vancomycin)", drugs: ["Gentamicin", "Vancomycin"] },
                      { label: "Rheumatology Pancytopenia (Methotrexate + Bactrim)", drugs: ["Methotrexate", "Bactrim (TMP-SMX)"] },
                    ].map((preset, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setSelectedInteractionDrugs(preset.drugs)}
                        className="px-2.5 py-1 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-elevated)] hover:border-[var(--color-accent)] text-[11px] font-medium transition-colors cursor-pointer"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Active Regimen Chips */}
                <div className="space-y-2 pt-2 border-t border-[var(--border-dim)]">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[var(--text-primary)]">
                      Current Patient Regimen ({selectedInteractionDrugs.length} drug{selectedInteractionDrugs.length === 1 ? "" : "s"} loaded):
                    </span>
                    <span className="text-[11px] text-[var(--text-muted)] font-mono">
                      Click chips below to add or remove
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 min-h-[38px] p-2.5 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-dim)]">
                    {selectedInteractionDrugs.length === 0 ? (
                      <span className="text-xs text-[var(--text-muted)] italic px-1">
                        No medications loaded. Tap available medications below or load a preset above to test interactions.
                      </span>
                    ) : (
                      selectedInteractionDrugs.map((drug) => (
                        <span
                          key={drug}
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[var(--color-accent)] text-white text-xs font-semibold shadow-2xs animate-in fade-in"
                        >
                          <Pill className="w-3 h-3" />
                          <span>{drug}</span>
                          <button
                            type="button"
                            onClick={() => handleToggleInteractionDrug(drug)}
                            className="p-0.5 rounded-full hover:bg-black/20 text-white/90 hover:text-white"
                            aria-label={`Remove ${drug}`}
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))
                    )}
                  </div>
                </div>

                {/* Available Drugs Filter & Chip Bank */}
                <div className="space-y-2 pt-2">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)] font-semibold">
                      Available Hospital Medications Database
                    </span>
                    <div className="relative w-48 sm:w-60">
                      <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
                      <input
                        type="text"
                        placeholder="Filter drugs..."
                        value={customDrugSearch}
                        onChange={(e) => setCustomDrugSearch(e.target.value)}
                        className="w-full pl-8 pr-2.5 py-1 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-xs font-medium placeholder:text-[var(--text-muted)]"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {AVAILABLE_INTERACTION_DRUGS.filter((d) =>
                      d.toLowerCase().includes(customDrugSearch.toLowerCase())
                    ).map((drug) => {
                      const isSelected = selectedInteractionDrugs.includes(drug);
                      return (
                        <button
                          key={drug}
                          type="button"
                          onClick={() => handleToggleInteractionDrug(drug)}
                          className={`px-2.5 py-1 rounded-xl text-xs font-medium transition-all flex items-center gap-1.5 border ${
                            isSelected
                              ? "bg-[var(--color-accent-soft)] text-[var(--color-accent)] border-[var(--color-accent)] font-semibold"
                              : "bg-[var(--bg-surface)] text-[var(--text-primary)] border-[var(--border-dim)] hover:border-[var(--color-accent)]"
                          }`}
                        >
                          {isSelected ? (
                            <Check className="w-3 h-3 text-[var(--color-accent)]" />
                          ) : (
                            <Plus className="w-3 h-3 text-[var(--text-muted)]" />
                          )}
                          <span>{drug}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Safety Outcome Header Banner */}
              {selectedInteractionDrugs.length < 2 ? (
                <div className="p-4 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-dim)] text-center text-xs text-[var(--text-muted)]">
                  Please select at least 2 medications above to calculate pharmacodynamic and pharmacokinetic collisions.
                </div>
              ) : detectedInteractions.length === 0 ? (
                <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center gap-3">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                  <div>
                    <h4 className="text-xs font-bold text-emerald-900 dark:text-emerald-200">
                      No Known Severe CYP or Pharmacodynamic Collisions Flagged
                    </h4>
                    <p className="text-[11px] text-emerald-700 dark:text-emerald-300 mt-0.5">
                      Selected regimen has no recorded high-risk CYP3A4/2C9 inhibition, severe QT prolongation, or additive nephrotoxic synergies in our critical database. Always exercise clinical judgment.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex items-center gap-3">
                  <AlertOctagon className="w-5 h-5 text-rose-600 shrink-0" />
                  <div>
                    <h4 className="text-xs font-bold text-rose-900 dark:text-rose-200">
                      {detectedInteractions.length} Clinically Significant Drug Interaction(s) Flagged!
                    </h4>
                    <p className="text-[11px] text-rose-700 dark:text-rose-300 mt-0.5">
                      High-risk pharmacodynamic or CYP collisions detected in this combination. Review mechanism, organ risks, and STG dose adjustment rules below.
                    </p>
                  </div>
                </div>
              )}

              {/* Renal Dose & Contraindication Alerts based on Live CrCl */}
              {detectedRenalAlerts.length > 0 && (
                <div className="rounded-2xl border border-amber-300 dark:border-amber-900/60 bg-amber-50/40 dark:bg-amber-950/20 p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs font-bold text-amber-900 dark:text-amber-200">
                    <span>
                      Renal Threshold Alerts at CrCl {calculatedCrCl} mL/min ({detectedRenalAlerts.length})
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {detectedRenalAlerts.map((alert) => (
                      <div
                        key={alert.drug}
                        className="text-xs p-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-dim)] flex flex-col sm:flex-row sm:items-center justify-between gap-1.5"
                      >
                        <div>
                          <span className="font-semibold text-[var(--text-primary)]">{alert.drug}: </span>
                          <span className="text-[var(--text-muted)]">{alert.guidance}</span>
                        </div>
                        <span
                          className={`text-[10px] font-semibold shrink-0 ${
                            alert.level === "critical"
                              ? "text-rose-600 dark:text-rose-400"
                              : "text-amber-600 dark:text-amber-400"
                          }`}
                        >
                          {alert.level === "critical" ? "Hold / Avoid" : "Adjust Dose"}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Detected Interaction Cards */}
              {detectedInteractions.length > 0 && (
                <div className="space-y-4">
                  {detectedInteractions.map((item) => (
                    <div
                      key={item.id}
                      className={`rounded-3xl border p-5 shadow-xs space-y-3 transition-all ${
                        item.severity === "critical"
                          ? "border-rose-300 dark:border-rose-900/60 bg-rose-50/40 dark:bg-rose-950/20"
                          : item.severity === "major"
                          ? "border-amber-300 dark:border-amber-900/60 bg-amber-50/40 dark:bg-amber-950/20"
                          : "border-blue-300 dark:border-blue-900/60 bg-blue-50/40 dark:bg-blue-950/20"
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[var(--border-dim)]/50 pb-3">
                        <div className="flex items-center gap-2">
                          {item.severity === "critical" ? (
                            <AlertOctagon className="w-5 h-5 text-rose-600 shrink-0" />
                          ) : item.severity === "major" ? (
                            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
                          ) : (
                            <Info className="w-5 h-5 text-blue-600 shrink-0" />
                          )}
                          <h3 className="text-sm font-bold">{item.title}</h3>
                        </div>
                        <span
                          className={`text-[10px] font-mono uppercase font-bold px-2 py-0.5 rounded-full self-start sm:self-auto ${
                            item.severity === "critical"
                              ? "bg-rose-600 text-white"
                              : item.severity === "major"
                              ? "bg-amber-600 text-white"
                              : "bg-blue-600 text-white"
                          }`}
                        >
                          {item.severity} Risk
                        </span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs pt-1">
                        <div className="p-3 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-dim)] space-y-1">
                          <span className="font-bold text-[10px] uppercase font-mono text-[var(--color-accent)] block">
                            Pharmacological Mechanism
                          </span>
                          <p className="text-[11px] text-[var(--text-primary)] leading-relaxed">
                            {item.mechanism}
                          </p>
                        </div>

                        <div className="p-3 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-dim)] space-y-1">
                          <span className="font-bold text-[10px] uppercase font-mono text-rose-600 block">
                            Clinical Hazard &amp; Toxicity
                          </span>
                          <p className="text-[11px] text-[var(--text-primary)] leading-relaxed">
                            {item.clinicalRisk}
                          </p>
                        </div>

                        <div className="p-3 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-dim)] space-y-1">
                          <span className="font-bold text-[10px] uppercase font-mono text-emerald-600 block">
                            Recommended STG Management
                          </span>
                          <p className="text-[11px] text-[var(--text-primary)] leading-relaxed font-medium">
                            {item.management}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

        {/* ================================================================= */}
        {/* TAB 4: ARTERIAL BLOOD GAS (ABG) & ACID-BASE CALCULATOR            */}
        {/* ================================================================= */}
        {activeTab === "abg" && (
          <div className="max-w-5xl mx-auto space-y-6">
            {/* Presets Header */}
            <div className="bg-[var(--bg-surface)] rounded-3xl border border-[var(--border-dim)] p-5 shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold flex items-center gap-2">
                    <Wind className="w-5 h-5 text-[var(--color-accent)]" />
                    Arterial Blood Gas & Acid-Base Diagnostic Engine
                  </h2>
                  <p className="text-xs text-[var(--text-muted)]">
                    Calculates primary acid-base disorder, Winter&apos;s formula respiratory compensation, Serum Anion Gap, and Delta-Delta (Δ-Δ) ratio.
                  </p>
                </div>
                <span className="text-[11px] font-mono font-semibold text-[var(--color-accent)] self-start sm:self-auto">
                  Henderson-Hasselbalch · Winter&apos;s Protocol
                </span>
              </div>

              {/* Case Preset Buttons */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
                {ABG_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    onClick={() => handleSelectAbgPreset(preset)}
                    className={`p-2.5 rounded-2xl border text-left transition-all ${
                      selectedAbgPreset.id === preset.id
                        ? "border-[var(--color-accent)] bg-[var(--color-accent-soft)] shadow-xs"
                        : "border-[var(--border-dim)] bg-[var(--bg-elevated)] hover:border-[var(--border-bright)]"
                    }`}
                  >
                    <span className="text-[10px] font-mono text-[var(--color-accent)] font-bold block tabular-nums">
                      pH {preset.pH} · PaCO₂ {preset.pco2}
                    </span>
                    <span className="text-xs font-semibold block truncate mt-0.5">{preset.name}</span>
                  </button>
                ))}
              </div>

              {/* Clinical Scenario Banner */}
              <div className="p-3.5 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] flex items-start gap-3">
                <Info className="w-4 h-4 text-[var(--color-accent)] shrink-0 mt-0.5" />
                <div className="text-xs">
                  <span className="font-semibold text-[var(--text-primary)]">Active Vignette: </span>
                  <span className="text-[var(--text-muted)]">{selectedAbgPreset.clinicalScenario}</span>
                </div>
              </div>
            </div>

            {/* Interactive Grid: Sliders / Inputs & Real-Time Math */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left Column: Blood Gas & Electrolyte Inputs */}
              <div className="lg:col-span-5 rounded-3xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-6 shadow-xs space-y-5">
                <div className="flex items-center justify-between pb-3 border-b border-[var(--border-dim)]">
                  <h3 className="font-bold text-sm flex items-center gap-2">
                    <Calculator className="w-4 h-4 text-[var(--color-accent)]" />
                    Measured Laboratory Values
                  </h3>
                  <span className="text-[11px] text-[var(--text-muted)]">Adjust values in real-time</span>
                </div>

                <div className="space-y-4">
                  {/* pH Slider & Input */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-semibold">Arterial pH</label>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[11px] font-mono text-[var(--text-muted)] tabular-nums">Ref: 7.35–7.45</span>
                        <input
                          type="number"
                          step="0.01"
                          value={abgPh}
                          onChange={(e) => setAbgPh(Number(e.target.value) || 7.4)}
                          className="w-16 px-2 py-0.5 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-xs font-mono font-bold text-right text-[var(--color-accent)] tabular-nums"
                        />
                      </div>
                    </div>
                    <input
                      type="range"
                      min="6.80"
                      max="7.80"
                      step="0.01"
                      value={abgPh}
                      onChange={(e) => setAbgPh(Number(e.target.value))}
                      className="w-full accent-[var(--color-accent)]"
                    />
                    <div className="flex justify-between text-[10px] text-[var(--text-muted)] px-0.5 tabular-nums">
                      <span>Severe Acidemia (6.80)</span>
                      <span>7.40</span>
                      <span>Severe Alkalemia (7.80)</span>
                    </div>
                  </div>

                  {/* PaCO2 */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-semibold">PaCO₂ (Respiratory Parameter)</label>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[11px] font-mono text-[var(--text-muted)] tabular-nums">Ref: 35–45 mmHg</span>
                        <input
                          type="number"
                          value={abgPco2}
                          onChange={(e) => setAbgPco2(Number(e.target.value) || 40)}
                          className="w-16 px-2 py-0.5 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-xs font-mono font-bold text-right tabular-nums"
                        />
                      </div>
                    </div>
                    <input
                      type="range"
                      min="10"
                      max="100"
                      value={abgPco2}
                      onChange={(e) => setAbgPco2(Number(e.target.value))}
                      className="w-full accent-[var(--color-accent)]"
                    />
                  </div>

                  {/* HCO3- */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-semibold">HCO₃⁻ (Metabolic Parameter)</label>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[11px] font-mono text-[var(--text-muted)] tabular-nums">Ref: 22–26 mmol/L</span>
                        <input
                          type="number"
                          value={abgHco3}
                          onChange={(e) => setAbgHco3(Number(e.target.value) || 24)}
                          className="w-16 px-2 py-0.5 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-xs font-mono font-bold text-right tabular-nums"
                        />
                      </div>
                    </div>
                    <input
                      type="range"
                      min="4"
                      max="50"
                      value={abgHco3}
                      onChange={(e) => setAbgHco3(Number(e.target.value))}
                      className="w-full accent-[var(--color-accent)]"
                    />
                  </div>

                  {/* Electrolytes: Na+ and Cl- */}
                  <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[var(--border-dim)]">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] font-semibold">Serum Na⁺</label>
                        <span className="text-[10px] text-[var(--text-muted)] tabular-nums">135–145</span>
                      </div>
                      <div className="relative">
                        <input
                          type="number"
                          value={abgNa}
                          onChange={(e) => setAbgNa(Number(e.target.value) || 140)}
                          className="w-full px-3 py-1.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-xs font-mono font-semibold tabular-nums"
                        />
                        <span className="absolute right-2.5 top-2 text-[10px] text-[var(--text-muted)]">mmol/L</span>
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] font-semibold">Serum Cl⁻</label>
                        <span className="text-[10px] text-[var(--text-muted)] tabular-nums">98–106</span>
                      </div>
                      <div className="relative">
                        <input
                          type="number"
                          value={abgCl}
                          onChange={(e) => setAbgCl(Number(e.target.value) || 100)}
                          className="w-full px-3 py-1.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-xs font-mono font-semibold tabular-nums"
                        />
                        <span className="absolute right-2.5 top-2 text-[10px] text-[var(--text-muted)]">mmol/L</span>
                      </div>
                    </div>
                  </div>

                  {/* Arterial PaO2 */}
                  <div className="pt-2 border-t border-[var(--border-dim)]">
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] font-semibold">PaO₂ (Arterial Oxygenation)</label>
                      <span className="text-[10px] text-[var(--text-muted)] tabular-nums">Ref: 80–100 mmHg</span>
                    </div>
                    <div className="relative">
                      <input
                        type="number"
                        value={abgPo2}
                        onChange={(e) => setAbgPo2(Number(e.target.value) || 90)}
                        className="w-full px-3 py-1.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-xs font-mono font-semibold tabular-nums"
                      />
                      <span className="absolute right-2.5 top-2 text-[10px] text-[var(--text-muted)]">mmHg</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Column: Real-time Analysis, Winter's Compensation, AG & Management */}
              <div className="lg:col-span-7 space-y-5">
                {/* Primary Diagnosis Banner */}
                <div className="rounded-3xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-6 shadow-xs space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[var(--border-dim)]">
                    <div>
                      <span className="text-[10px] font-mono uppercase text-[var(--color-accent)] font-bold">
                        Diagnostic Synthesis
                      </span>
                      <h3 className="text-lg font-bold text-[var(--text-primary)]">
                        {abgResult.primaryDisorder}
                      </h3>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`text-xs font-semibold ${
                          abgPh < 7.35
                            ? "text-rose-600 dark:text-rose-400"
                            : abgPh > 7.45
                            ? "text-amber-600 dark:text-amber-400"
                            : "text-emerald-600 dark:text-emerald-400"
                        }`}
                      >
                        {abgResult.phStatus}
                      </span>
                      {onSaveCardsToRecall && (
                        <button
                          type="button"
                          onClick={() => {
                            onSaveCardsToRecall("Diagnostics & ECG Pearls", "Acid-Base & ABG", [
                              {
                                front: `ABG Panel: pH ${abgPh}, PaCO₂ ${abgPco2}, HCO₃⁻ ${abgHco3}, Anion Gap ${anionGap} — Primary Disorder & Compensation?`,
                                back: `${abgResult.primaryDisorder}. ${abgResult.compensationNote || ""} ${abgResult.deltaNote || ""}`.trim(),
                                clinicalPearl: selectedAbgPreset.managementSA,
                                highYieldTag: "ABG",
                              },
                            ]);
                            showLabToast("Saved ABG interpretation card to Active Recall");
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[11px] font-semibold text-[var(--color-accent)] hover:border-[var(--color-accent)] whitespace-nowrap cursor-pointer"
                        >
                          <Layers className="w-3 h-3" />
                          + Card
                        </button>
                      )}
                      {onAskTutor && (
                        <button
                          type="button"
                          onClick={() =>
                            onAskTutor(
                              `Explain this ABG step-by-step: pH ${abgPh}, PaCO2 ${abgPco2} mmHg, HCO3 ${abgHco3} mmol/L, Anion Gap ${anionGap}, Delta ratio ${deltaRatio}. Primary diagnosis: ${abgResult.primaryDisorder}. Discuss Winter's/compensation check and SA STG treatment.`
                            )
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[11px] font-semibold text-[var(--text-primary)] hover:border-[var(--color-accent)] whitespace-nowrap cursor-pointer"
                        >
                          <MessageSquarePlus className="w-3 h-3 text-[var(--color-accent)]" />
                          Discuss
                        </button>
                      )}
                    </div>
                  </div>

                  {/* 3 Metric Summary Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {/* Anion Gap */}
                    <div className="p-3.5 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] text-center">
                      <span className="text-[10px] text-[var(--text-muted)] uppercase font-mono font-bold block">
                        Serum Anion Gap
                      </span>
                      <div className="text-xl font-bold font-mono text-[var(--color-accent)] my-0.5 tabular-nums">
                        {anionGap} <span className="text-[11px] font-normal">mmol/L</span>
                      </div>
                      <span
                        className={`text-[10px] font-semibold inline-block tabular-nums ${
                          isHighAnionGap
                            ? "text-rose-600 dark:text-rose-400"
                            : "text-[var(--text-muted)]"
                        }`}
                      >
                        {isHighAnionGap ? "Elevated (> 12)" : "Normal (8–12)"}
                      </span>
                    </div>

                    {/* Winter's Expected PaCO2 */}
                    <div className="p-3.5 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] text-center">
                      <span className="text-[10px] text-[var(--text-muted)] uppercase font-mono font-bold block">
                        Winter&apos;s PaCO₂ Target
                      </span>
                      <div className="text-xl font-bold font-mono text-[var(--text-primary)] my-0.5 tabular-nums">
                        {wintersLower}–{wintersUpper} <span className="text-[11px] font-normal">mmHg</span>
                      </div>
                      <span className="text-[10px] text-[var(--text-muted)] font-mono block tabular-nums">
                        (1.5 × {abgHco3}) + 8 ± 2
                      </span>
                    </div>

                    {/* Delta-Delta Ratio */}
                    <div className="p-3.5 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] text-center">
                      <span className="text-[10px] text-[var(--text-muted)] uppercase font-mono font-bold block">
                        Delta-Delta (Δ-Δ)
                      </span>
                      <div className="text-xl font-bold font-mono text-[var(--text-primary)] my-0.5 tabular-nums">
                        {deltaRatio}
                      </div>
                      <span className="text-[10px] text-[var(--text-muted)] font-mono block">
                        (Δ AG / Δ HCO₃⁻)
                      </span>
                    </div>
                  </div>

                  {/* Compensation & Pathophysiology Notes */}
                  <div className="space-y-2 text-xs">
                    {abgResult.compensationNote && (
                      <div className="p-3 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] flex items-start gap-2.5">
                        <CheckCircle2 className="w-4 h-4 text-[var(--color-accent)] shrink-0 mt-0.5" />
                        <div>
                          <span className="font-semibold text-[var(--text-primary)]">Compensation: </span>
                          <span className="text-[var(--text-muted)]">{abgResult.compensationNote}</span>
                        </div>
                      </div>
                    )}

                    {abgResult.deltaNote && (
                      <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/25 border border-amber-200 dark:border-amber-900/40 flex items-start gap-2.5">
                        <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                        <div>
                          <span className="font-semibold text-amber-900 dark:text-amber-200">Delta Ratio Analysis: </span>
                          <span className="text-amber-800 dark:text-amber-300">{abgResult.deltaNote}</span>
                        </div>
                      </div>
                    )}

                    {/* Oxygenation Status */}
                    <div className="p-3 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] flex items-center justify-between text-xs">
                      <span className="font-medium text-[var(--text-muted)]">Oxygenation Status:</span>
                      <span className={`font-semibold font-mono tabular-nums ${abgPo2 < 60 ? "text-rose-600 dark:text-rose-400 font-bold" : "text-[var(--text-primary)]"}`}>
                        {abgResult.oxygenationStatus}
                      </span>
                    </div>
                  </div>

                  {/* SA STG Management Protocol */}
                  <div className="pt-3 border-t border-[var(--border-dim)] space-y-2">
                    <div className="flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-[var(--color-accent)]" />
                      <h4 className="font-bold text-xs">SA STG / Emergency Clinical Protocol</h4>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-[var(--color-accent-soft)] border border-[var(--color-accent)]/20 text-xs leading-relaxed text-[var(--text-primary)]">
                      {selectedAbgPreset.managementSA}
                    </div>
                  </div>
                </div>

                {/* High-Yield Board Exam Differential Mnemonics Card */}
                <div className="rounded-3xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-5 shadow-xs space-y-3">
                  <h4 className="font-bold text-xs flex items-center gap-2">
                    <Flame className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                    High-Yield Acidosis Differential Pearls (GOLD MARK & MUDPILES)
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="p-3 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-dim)]">
                      <span className="font-bold text-[var(--color-accent)] block mb-1">
                        High AG Acidosis (GOLD MARK):
                      </span>
                      <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                        <strong className="text-[var(--text-primary)]">G</strong>lycols,{" "}
                        <strong className="text-[var(--text-primary)]">O</strong>xoproline (paracetamol),{" "}
                        <strong className="text-[var(--text-primary)]">L</strong>-Lactate,{" "}
                        <strong className="text-[var(--text-primary)]">D</strong>-Lactate,{" "}
                        <strong className="text-[var(--text-primary)]">M</strong>ethanol,{" "}
                        <strong className="text-[var(--text-primary)]">A</strong>spirin (Salicylate),{" "}
                        <strong className="text-[var(--text-primary)]">R</strong>enal failure (Uremia),{" "}
                        <strong className="text-[var(--text-primary)]">K</strong>etoacidosis (DKA, starvation, alcohol).
                      </p>
                    </div>

                    <div className="p-3 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-dim)]">
                      <span className="font-bold text-[var(--color-accent)] block mb-1">
                        Normal AG Acidosis (HARDASS):
                      </span>
                      <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                        <strong className="text-[var(--text-primary)]">H</strong>yperalimentation,{" "}
                        <strong className="text-[var(--text-primary)]">A</strong>cetazolamide,{" "}
                        <strong className="text-[var(--text-primary)]">R</strong>enal Tubular Acidosis (Types 1, 2, 4),{" "}
                        <strong className="text-[var(--text-primary)]">D</strong>iarrhea / GI bicarbonate fistula,{" "}
                        <strong className="text-[var(--text-primary)]">A</strong>ddison&apos;s disease,{" "}
                        <strong className="text-[var(--text-primary)]">S</strong>pironolactone,{" "}
                        <strong className="text-[var(--text-primary)]">S</strong>aline (0.9% NaCl resuscitation excess).
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ================================================================= */}
        {/* TAB 5: CHEST X-RAY (CXR) & IMAGING ABCDE REVIEWER                 */}
        {/* ================================================================= */}
        {activeTab === "cxr" && (
          <div className="max-w-5xl mx-auto space-y-6">
            {/* Header & Case Picker */}
            <div className="bg-[var(--bg-surface)] rounded-3xl border border-[var(--border-dim)] p-5 shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold flex items-center gap-2">
                    <FileText className="w-5 h-5 text-[var(--color-accent)]" />
                    Systematic CXR & Thoracic Imaging Reviewer
                  </h2>
                  <p className="text-xs text-[var(--text-muted)]">
                    Master the systematic ABCDE radiological review method with interactive board-exam silhouette sign correlations.
                  </p>
                </div>
                <span className="text-[11px] font-mono font-semibold text-[var(--color-accent)] self-start sm:self-auto">
                  RCR · AMBOSS Imaging Standard
                </span>
              </div>

              {/* Case Selection Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {CXR_CASES.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => {
                      setSelectedCxr(item);
                      setActiveAbcdeStep("airway");
                    }}
                    className={`p-3.5 rounded-2xl border text-left transition-all ${
                      selectedCxr.id === item.id
                        ? "border-[var(--color-accent)] bg-[var(--color-accent-soft)] shadow-xs"
                        : "border-[var(--border-dim)] bg-[var(--bg-elevated)] hover:border-[var(--border-bright)]"
                    }`}
                  >
                    <span className="text-[10px] font-mono uppercase text-[var(--color-accent)] font-bold block">
                      Case Study
                    </span>
                    <h3 className="font-semibold text-xs mt-0.5 line-clamp-1">{item.title}</h3>
                    <p className="text-[11px] text-[var(--text-muted)] mt-1 line-clamp-2">
                      {item.clinicalPresentation}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            {/* Systematic Review Workspace */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left Column: Interactive Anatomical Radiographic Schematic */}
              <div className="lg:col-span-6 rounded-3xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-6 shadow-xs flex flex-col space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Eye className="w-4 h-4 text-[var(--color-accent)]" />
                    <h3 className="font-bold text-sm">Radiographic Anatomy & Pathology</h3>
                  </div>
                  <span className="text-[10px] font-mono text-[var(--text-muted)]">
                    PA Projection Simulator
                  </span>
                </div>

                {/* ABCDE Interactive Step Selector Bar */}
                <div className="flex items-center p-1 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] overflow-x-auto">
                  {(
                    [
                      { key: "airway", label: "A - Airway" },
                      { key: "breathing", label: "B - Breathing" },
                      { key: "cardiac", label: "C - Cardiac" },
                      { key: "diaphragm", label: "D - Diaphragm" },
                      { key: "everything", label: "E - Extras" },
                    ] as const
                  ).map((step) => (
                    <button
                      key={step.key}
                      onClick={() => setActiveAbcdeStep(step.key)}
                      className={`flex-1 py-1.5 px-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                        activeAbcdeStep === step.key
                          ? "bg-[var(--color-accent)] text-white shadow-xs"
                          : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      {step.label}
                    </button>
                  ))}
                </div>

                {/* Radiographic Schematic Canvas (SVG) */}
                <div className="relative rounded-2xl bg-[#090C10] border border-[#21262D] p-4 flex items-center justify-center overflow-hidden aspect-[4/3.6]">
                  {/* Subtle Grid / Film texture */}
                  <div className="absolute inset-0 opacity-10 bg-[radial-gradient(#388bfd_1px,transparent_1px)] [background-size:16px_16px]" />

                  {/* SVG Anatomical Diagram */}
                  <svg
                    viewBox="0 0 360 320"
                    className="w-full h-full max-h-[300px] select-none"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    {/* Thoracic Wall & Rib Clavicles */}
                    <g opacity="0.4" stroke="#484F58" strokeWidth="1.5" fill="none">
                      {/* Spine */}
                      <path d="M180,10 L180,310" strokeDasharray="4 4" strokeWidth="2" />
                      {/* Clavicles */}
                      <path d="M180,50 Q130,42 70,55" />
                      <path d="M180,50 Q230,42 290,55" />
                      {/* Rib Arches */}
                      <path d="M180,80 Q110,75 55,115" />
                      <path d="M180,80 Q250,75 305,115" />
                      <path d="M180,120 Q105,115 50,165" />
                      <path d="M180,120 Q255,115 310,165" />
                      <path d="M180,160 Q100,160 50,215" />
                      <path d="M180,160 Q260,160 310,215" />
                      <path d="M180,200 Q95,205 52,260" />
                      <path d="M180,200 Q265,205 308,260" />
                    </g>

                    {/* LUNG FIELDS */}
                    {/* Right Lung Outline */}
                    <path
                      d="M172,55 C150,55 90,90 80,170 C75,230 70,270 95,280 C135,270 160,265 172,250 Z"
                      fill={selectedCxr.id === "tension_pneumothorax" ? "#0F141C" : "#0D1117"}
                      stroke={activeAbcdeStep === "breathing" ? "#58A6FF" : "#30363D"}
                      strokeWidth={activeAbcdeStep === "breathing" ? "2.5" : "1.5"}
                    />

                    {/* Left Lung Outline */}
                    <path
                      d="M188,55 C210,55 270,90 280,170 C285,230 290,270 265,280 C225,270 200,265 188,250 Z"
                      fill={selectedCxr.id === "tension_pneumothorax" ? "#040608" : "#0D1117"}
                      stroke={activeAbcdeStep === "breathing" ? "#58A6FF" : "#30363D"}
                      strokeWidth={activeAbcdeStep === "breathing" ? "2.5" : "1.5"}
                    />

                    {/* PATHOLOGY OVERLAYS */}
                    {/* Case 1: RML Consolidation (Right Mid Zone) */}
                    {selectedCxr.id === "rml_pneumonia" && (
                      <g>
                        <path
                          d="M90,160 Q135,160 170,175 Q150,230 110,230 Q85,200 90,160 Z"
                          fill="rgba(255, 255, 255, 0.75)"
                          filter="blur(1px)"
                        />
                        {/* Air Bronchograms */}
                        <path d="M135,170 L125,195 M125,195 L115,215 M125,195 L135,210" stroke="#000" strokeWidth="1.5" />
                        <text x="100" y="250" fill="#79C0FF" fontSize="10" fontFamily="sans-serif">
                          Air Bronchograms
                        </text>
                      </g>
                    )}

                    {/* Case 2: Left Tension Pneumothorax */}
                    {selectedCxr.id === "tension_pneumothorax" && (
                      <g>
                        {/* Collapsed left lung stump at hilum */}
                        <ellipse cx="205" cy="150" rx="14" ry="28" fill="#30363D" stroke="#8B949E" strokeWidth="1.5" />
                        {/* Hyperlucent markings text */}
                        <text x="215" y="190" fill="#FF7B72" fontSize="10" fontFamily="sans-serif">
                          Absent Vascular Markings
                        </text>
                        {/* Deep Sulcus Sign */}
                        <path d="M265,278 L285,305" stroke="#F85149" strokeWidth="2.5" strokeDasharray="3 2" />
                        <text x="230" y="305" fill="#F85149" fontSize="9" fontFamily="sans-serif">
                          Deep Sulcus
                        </text>
                      </g>
                    )}

                    {/* Case 3: Cardiogenic Pulmonary Edema */}
                    {selectedCxr.id === "pulmonary_edema" && (
                      <g>
                        {/* Batwing bilateral perihilar haziness */}
                        <ellipse cx="140" cy="165" rx="32" ry="42" fill="rgba(255, 255, 255, 0.45)" filter="blur(3px)" />
                        <ellipse cx="220" cy="165" rx="32" ry="42" fill="rgba(255, 255, 255, 0.45)" filter="blur(3px)" />
                        {/* Kerley B lines at base */}
                        <path d="M72,250 L88,250 M74,258 L92,258 M76,266 L94,266" stroke="#fff" strokeWidth="1.5" />
                        <path d="M288,250 L272,250 M286,258 L268,258 M284,266 L266,266" stroke="#fff" strokeWidth="1.5" />
                        <text x="145" y="125" fill="#79C0FF" fontSize="10" fontFamily="sans-serif" textAnchor="middle">
                          Batwing Edema
                        </text>
                      </g>
                    )}

                    {/* Case 4: Apical TB Cavitation */}
                    {selectedCxr.id === "apical_tb" && (
                      <g>
                        {/* Thick-walled cavity in right apex */}
                        <circle cx="128" cy="85" r="18" fill="#0D1117" stroke="#fff" strokeWidth="3.5" />
                        {/* Surrounding infiltrates */}
                        <circle cx="112" cy="75" r="4" fill="rgba(255,255,255,0.6)" />
                        <circle cx="145" cy="105" r="5" fill="rgba(255,255,255,0.6)" />
                        <text x="75" y="65" fill="#D29922" fontSize="9" fontFamily="sans-serif">
                          3.5cm Cavity
                        </text>
                      </g>
                    )}

                    {/* AIRWAY (Trachea & Carina) */}
                    <g
                      stroke={activeAbcdeStep === "airway" ? "#388BFD" : "#8B949E"}
                      strokeWidth={activeAbcdeStep === "airway" ? "3" : "2"}
                      fill="none"
                    >
                      {/* Tracheal path: deviated if tension pneumo or TB */}
                      {selectedCxr.id === "tension_pneumothorax" ? (
                        <path d="M180,25 Q170,80 160,120" stroke="#F85149" strokeWidth="3" />
                      ) : selectedCxr.id === "apical_tb" ? (
                        <path d="M180,25 Q174,80 172,120" stroke="#D29922" strokeWidth="2.5" />
                      ) : (
                        <path d="M180,25 L180,120" />
                      )}
                      {/* Bronchi / Carina bifurcation */}
                      <path d="M180,120 L155,145" />
                      <path d="M180,120 L205,145" />
                    </g>

                    {/* CARDIAC SILHOUETTE */}
                    <path
                      d={
                        selectedCxr.id === "pulmonary_edema"
                          ? "M175,120 C155,140 120,180 120,230 C120,270 235,275 245,230 C245,185 205,140 185,120 Z" // Cardiomegaly CTR > 0.55
                          : selectedCxr.id === "tension_pneumothorax"
                          ? "M160,120 C145,140 125,180 125,230 C125,265 195,270 205,230 C205,185 180,140 165,120 Z" // Shifted rightward
                          : "M175,120 C165,140 145,180 145,225 C145,260 215,265 225,225 C225,185 195,140 185,120 Z" // Normal
                      }
                      fill="rgba(255, 255, 255, 0.15)"
                      stroke={
                        activeAbcdeStep === "cardiac"
                          ? "#FF7B72"
                          : selectedCxr.id === "rml_pneumonia"
                          ? "#F85149" // Obscured right border
                          : "#8B949E"
                      }
                      strokeWidth={activeAbcdeStep === "cardiac" ? "3" : "1.5"}
                      strokeDasharray={selectedCxr.id === "rml_pneumonia" ? "3 3" : undefined}
                    />

                    {/* DIAPHRAGM & COSTOPHRENIC ANGLES */}
                    <g
                      stroke={activeAbcdeStep === "diaphragm" ? "#3FB950" : "#8B949E"}
                      strokeWidth={activeAbcdeStep === "diaphragm" ? "3" : "2"}
                      fill="none"
                    >
                      {/* Right Dome */}
                      <path
                        d={
                          selectedCxr.id === "apical_tb"
                            ? "M75,278 Q125,240 175,255" // Tented diaphragm
                            : "M75,278 Q125,248 175,255"
                        }
                      />
                      {/* Left Dome */}
                      <path
                        d={
                          selectedCxr.id === "tension_pneumothorax"
                            ? "M185,258 Q240,278 285,302" // Flattened / depressed left dome
                            : selectedCxr.id === "pulmonary_edema"
                            ? "M185,258 Q235,252 270,275" // Blunted angles (effusion)
                            : "M185,258 Q235,252 285,278"
                        }
                      />
                    </g>
                  </svg>

                  {/* Active Step HUD Tag */}
                  <div className="absolute top-3 left-3 px-2 py-0.5 rounded-md bg-black/80 border border-[#30363D] text-[10px] font-mono text-[#58A6FF]">
                    Focus: {activeAbcdeStep.toUpperCase()}
                  </div>
                </div>

                {/* Toggle Silhouette Sign Hint */}
                <button
                  onClick={() => setShowCxrSilhouetteHint(!showCxrSilhouetteHint)}
                  className="flex items-center justify-between text-xs px-3.5 py-2 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] text-[var(--color-accent)] hover:opacity-90 font-medium"
                >
                  <span className="flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Radiological Silhouette Sign Principle</span>
                  </span>
                  <ChevronRight
                    className={`w-3.5 h-3.5 transition-transform ${showCxrSilhouetteHint ? "rotate-90" : ""}`}
                  />
                </button>

                {showCxrSilhouetteHint && (
                  <div className="p-3.5 rounded-2xl bg-[var(--color-accent-soft)] border border-[var(--color-accent)]/20 text-xs text-[var(--text-primary)] leading-relaxed">
                    <strong className="text-[var(--color-accent)]">The Silhouette Sign: </strong>
                    {selectedCxr.classicSilhouetteSign}
                  </div>
                )}
              </div>

              {/* Right Column: Step Breakdown, Pearls & SA STG Emergency Protocols */}
              <div className="lg:col-span-6 space-y-5">
                {/* Active ABCDE Step Finding Card */}
                <div className="rounded-3xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-6 shadow-xs space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--border-dim)]">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-xl bg-[var(--color-accent)] text-white flex items-center justify-center font-bold text-xs uppercase">
                        {activeAbcdeStep[0]}
                      </div>
                      <div>
                        <h4 className="font-bold text-sm capitalize">{activeAbcdeStep} Analysis</h4>
                        <span className="text-[11px] text-[var(--text-muted)]">
                          Systematic search pattern for {selectedCxr.title}
                        </span>
                      </div>
                    </div>
                    {(onSaveCardsToRecall || onAskTutor) && (
                      <div className="flex items-center gap-1.5">
                        {onSaveCardsToRecall && (
                          <button
                            type="button"
                            onClick={() => {
                              onSaveCardsToRecall("Diagnostics & ECG Pearls", "Chest Radiology", [
                                {
                                  front: `CXR Diagnosis: ${selectedCxr.title} (${selectedCxr.clinicalPresentation}) — Key Radiographic Signs & Management?`,
                                  back: `${selectedCxr.keyFindings.join(" · ")}\n\nSA STG: ${selectedCxr.saStgManagement}`,
                                  clinicalPearl: selectedCxr.classicSilhouetteSign,
                                  highYieldTag: "CXR",
                                },
                              ]);
                              showLabToast(`Saved "${selectedCxr.title}" card to Active Recall`);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[11px] font-semibold text-[var(--color-accent)] hover:border-[var(--color-accent)] whitespace-nowrap cursor-pointer"
                          >
                            <Layers className="w-3 h-3" />
                            + Flashcard
                          </button>
                        )}
                        {onAskTutor && (
                          <button
                            type="button"
                            onClick={() =>
                              onAskTutor(
                                `Explain the CXR ABCDE findings and silhouette sign for ${selectedCxr.title}: ${selectedCxr.keyFindings.join("; ")}. How do we confirm and manage this per SA STG (${selectedCxr.saStgManagement})?`
                              )
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[11px] font-semibold text-[var(--text-primary)] hover:border-[var(--color-accent)] whitespace-nowrap cursor-pointer"
                          >
                            <MessageSquarePlus className="w-3 h-3 text-[var(--color-accent)]" />
                            Discuss
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Finding Text */}
                  <div className="p-4 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] text-xs leading-relaxed text-[var(--text-primary)]">
                    {selectedCxr.abcdeAnalysis[activeAbcdeStep]}
                  </div>

                  {/* Key Radiographic Checklist */}
                  <div className="space-y-2">
                    <h5 className="font-bold text-xs flex items-center gap-1.5 text-[var(--text-muted)] uppercase tracking-wide">
                      <ClipboardList className="w-3.5 h-3.5" />
                      Key Radiological Hallmarks
                    </h5>
                    <div className="space-y-1.5">
                      {selectedCxr.keyFindings.map((finding, idx) => (
                        <div
                          key={idx}
                          className="flex items-start gap-2 p-2.5 rounded-xl bg-[var(--bg-elevated)] text-xs text-[var(--text-primary)]"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                          <span>{finding}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Confirmatory Diagnostics */}
                  <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/40 text-xs space-y-1">
                    <div className="flex items-center gap-1.5 text-amber-900 dark:text-amber-200 font-semibold">
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                      Confirmatory / Immediate Next Steps
                    </div>
                    <p className="text-amber-800 dark:text-amber-300 leading-relaxed">
                      {selectedCxr.confirmatorySteps}
                    </p>
                  </div>

                  {/* SA STG / Clinical Management */}
                  <div className="pt-3 border-t border-[var(--border-dim)] space-y-2">
                    <div className="flex items-center gap-2">
                      <Stethoscope className="w-4 h-4 text-[var(--color-accent)]" />
                      <h4 className="font-bold text-xs">SA STG / Clinical Resuscitation Protocol</h4>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-[var(--color-accent-soft)] border border-[var(--color-accent)]/20 text-xs leading-relaxed text-[var(--text-primary)]">
                      {selectedCxr.saStgManagement}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ================================================================= */}
        {/* TAB 6: EMERGENCY RESUSCITATION & ACUTE ALGORITHMS                */}
        {/* ================================================================= */}
        {activeTab === "resus" && (
          <div className="max-w-6xl mx-auto space-y-6">
            {/* Resus Header & Protocol Switcher */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-3xl border border-[var(--border-dim)] bg-[var(--bg-surface)] shadow-xs">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-2xl bg-rose-500/10 text-rose-600 dark:text-rose-400">
                  <Zap className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display text-sm font-semibold text-[var(--text-primary)]">
                    Emergency Resuscitation &amp; Acute Care Algorithms
                  </h3>
                  <p className="text-xs text-[var(--text-muted)]">
                    ACLS Adult Cardiac Arrest · Anaphylaxis · Sepsis-6 · Status Epilepticus · Hyperkalemia
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {onSaveCardsToRecall && (
                  <button
                    type="button"
                    onClick={() => {
                      const protoMeta: Record<typeof selectedResus, { title: string; back: string; pearl: string }> = {
                        acls_arrest: {
                          title: "ACLS Cardiac Arrest: Shockable vs Non-Shockable Sequence",
                          back: "Shockable (VF/pVT): Defib 200J q2min + Adrenaline 1mg IV after 2nd shock + Amiodarone 300mg IV after 3rd. Non-shockable (PEA/Asystole): CPR + Adrenaline 1mg IV stat & treat 5 H's & 5 T's.",
                          pearl: "High-quality CPR 100–120/min, 5–6cm depth, minimize interruptions.",
                        },
                        anaphylaxis: {
                          title: "Acute Anaphylaxis First-Line Resuscitation",
                          back: "Adrenaline 1:1000 0.5 mg IM anterolateral mid-thigh (0.01 mg/kg pediatric max 0.5 mg) repeat q5–15min + supine legs elevated + high-flow O2 + 1–2 L 0.9% NaCl.",
                          pearl: "Never delay IM adrenaline for antihistamines or hydrocortisone.",
                        },
                        sepsis6: {
                          title: "Sepsis-6 / Hour-1 Resuscitation Bundle",
                          back: "Give 3: High-flow O2, Broad-spectrum IV antibiotics, 30 mL/kg crystalloid bolus. Take 3: 2x blood cultures BEFORE antibiotics, Lactate, Hourly urine output (>= 0.5 mL/kg/h).",
                          pearl: "Start Noradrenaline if MAP < 65 mmHg after 30 mL/kg fluid bolus.",
                        },
                        status_epilepticus: {
                          title: "Status Epilepticus Stepwise Protocol (> 5 min)",
                          back: "0–5m: ABC + Glucose check. 5–10m: Lorazepam 4 mg IV (or Midazolam 10 mg IM/buccal). 10–20m: Levetiracetam 60 mg/kg IV or Valproate 40 mg/kg IV or Phenytoin 20 mg/kg IV.",
                          pearl: "Escalate to RSI + Propofol/Midazolam infusion if refractory > 20–30 mins.",
                        },
                        hyperkalemia: {
                          title: "Severe Hyperkalemia (C-BIG-K-Drop) Protocol",
                          back: "1. Calcium Gluconate 10% 10–30 mL IV (stabilizes myocardium). 2. Salbutamol 10–20mg neb + 10U Actrapid Insulin in 50mL 50% Dextrose (shifts K+). 3. Furosemide / binder / Dialysis.",
                          pearl: "Calcium gluconate does NOT lower serum potassium.",
                        },
                      };
                      const p = protoMeta[selectedResus];
                      onSaveCardsToRecall("Diagnostics & ECG Pearls", "Resuscitation", [
                        {
                          front: p.title,
                          back: p.back,
                          clinicalPearl: p.pearl,
                          highYieldTag: "Resus",
                        },
                      ]);
                      showLabToast("Saved resuscitation card to Active Recall");
                    }}
                    className="px-3 py-1.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] hover:border-[var(--color-accent)] text-xs font-semibold text-[var(--color-accent)] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Layers className="w-3.5 h-3.5" />
                    <span>+ Protocol Card</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleCopyResusNote}
                  className="px-3 py-1.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] hover:border-[var(--color-accent)] text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  {copiedResusNote ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span className="text-emerald-600">Copied Code Note!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy Resus Note</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Protocol Selector Pills */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {[
                { id: "acls_arrest", label: "ACLS Cardiac Arrest", icon: Heart },
                { id: "anaphylaxis", label: "Acute Anaphylaxis", icon: ShieldAlert },
                { id: "sepsis6", label: "Sepsis-6 / Hour-1 Bundle", icon: Activity },
                { id: "status_epilepticus", label: "Status Epilepticus", icon: AlertTriangle },
                { id: "hyperkalemia", label: "Hyperkalemia (C-BIG-K)", icon: Flame },
              ].map((proto) => {
                const Icon = proto.icon;
                const active = selectedResus === proto.id;
                return (
                  <button
                    key={proto.id}
                    type="button"
                    onClick={() => setSelectedResus(proto.id as any)}
                    className={`flex items-center gap-2 px-3.5 py-2 rounded-2xl text-xs font-semibold whitespace-nowrap transition-colors border ${
                      active
                        ? "bg-[var(--color-accent)] border-transparent text-white shadow-xs"
                        : "bg-[var(--bg-surface)] border-[var(--border-dim)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{proto.label}</span>
                  </button>
                );
              })}
            </div>

            {/* PROTOCOL 1: ACLS CARDIAC ARREST */}
            {selectedResus === "acls_arrest" && (
              <div className="space-y-6">
                {/* 2-Minute CPR & Code Command Center */}
                <div className="p-6 rounded-3xl border border-rose-300 dark:border-rose-900/60 bg-gradient-to-br from-rose-50/50 via-[var(--bg-surface)] to-[var(--bg-surface)] dark:from-rose-950/20 dark:via-[var(--bg-surface)] dark:to-[var(--bg-surface)] shadow-xs space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <span className="text-[10px] font-mono font-semibold tracking-wider uppercase text-rose-600 dark:text-rose-400">
                        Code Command Center · High-Quality CPR Loop
                      </span>
                      <h4 className="font-display text-lg font-bold text-[var(--text-primary)]">
                        Cycle {cprCycleCount} · 2-Minute Rhythm &amp; Pulse Check Loop
                      </h4>
                      <p className="text-xs text-[var(--text-muted)]">
                        Target 100–120 compressions/min, 5–6 cm depth, complete chest recoil, minimize interruptions.
                      </p>
                    </div>

                    {/* Digital Countdown Timer & Metronome Control */}
                    <div className="flex items-center gap-3">
                      <div className="flex items-center gap-2 px-4 py-2 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-dim)] shadow-xs">
                        <Clock className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                        <span className="font-mono text-xl font-bold tabular-nums text-[var(--text-primary)]">
                          {Math.floor(cprSeconds / 60)}:
                          {String(cprSeconds % 60).padStart(2, "0")}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => setCprRunning((r) => !r)}
                        className={`p-2.5 rounded-2xl text-white shadow-xs transition-colors ${
                          cprRunning
                            ? "bg-amber-600 hover:bg-amber-700"
                            : "bg-rose-600 hover:bg-rose-700"
                        }`}
                        title={cprRunning ? "Pause CPR Cycle" : "Start CPR Cycle"}
                      >
                        {cprRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setCprRunning(false);
                          setCprSeconds(120);
                        }}
                        className="p-2.5 rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] hover:border-[var(--color-accent)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
                        title="Reset 2-Minute Timer"
                      >
                        <RotateCcw className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => setMetronomeActive((m) => !m)}
                        className={`flex items-center gap-1.5 px-3 py-2 rounded-2xl text-xs font-semibold border transition-colors ${
                          metronomeActive
                            ? "bg-emerald-600 border-transparent text-white shadow-xs"
                            : "bg-[var(--bg-surface)] border-[var(--border-dim)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                        }`}
                        title="Audio CPR Metronome (110 bpm clicks)"
                      >
                        {metronomeActive ? (
                          <>
                            <Volume2 className="w-3.5 h-3.5" />
                            <span>110 bpm Click ON</span>
                          </>
                        ) : (
                          <>
                            <VolumeX className="w-3.5 h-3.5" />
                            <span>Metronome</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Track Selection & Action Buttons */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-[var(--border-dim)]">
                    {/* Rhythm Branch Selector */}
                    <div className="space-y-2">
                      <label className="text-xs font-semibold block text-[var(--text-muted)] uppercase tracking-wide">
                        Arrest Rhythm Branch
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setArrestRhythmType("shockable")}
                          className={`p-3 rounded-2xl text-left border transition-colors ${
                            arrestRhythmType === "shockable"
                              ? "bg-rose-600 text-white border-transparent shadow-xs"
                              : "bg-[var(--bg-surface)] border-[var(--border-dim)] text-[var(--text-primary)]"
                          }`}
                        >
                          <p className="font-bold text-xs">Shockable Track</p>
                          <p className={`text-[11px] ${arrestRhythmType === "shockable" ? "text-white/80" : "text-[var(--text-muted)]"}`}>
                            VF / Pulseless VT
                          </p>
                        </button>
                        <button
                          type="button"
                          onClick={() => setArrestRhythmType("non_shockable")}
                          className={`p-3 rounded-2xl text-left border transition-colors ${
                            arrestRhythmType === "non_shockable"
                              ? "bg-indigo-600 text-white border-transparent shadow-xs"
                              : "bg-[var(--bg-surface)] border-[var(--border-dim)] text-[var(--text-primary)]"
                          }`}
                        >
                          <p className="font-bold text-xs">Non-Shockable Track</p>
                          <p className={`text-[11px] ${arrestRhythmType === "non_shockable" ? "text-white/80" : "text-[var(--text-muted)]"}`}>
                            PEA / Asystole
                          </p>
                        </button>
                      </div>
                    </div>

                    {/* Resus Medication & Shock Counters */}
                    <div className="space-y-2">
                      <label className="text-xs font-semibold block text-[var(--text-muted)] uppercase tracking-wide">
                        Quick Action Counters
                      </label>
                      <div className="flex flex-wrap items-center gap-2">
                        {arrestRhythmType === "shockable" && (
                          <button
                            type="button"
                            onClick={() => setShocksDelivered((s) => s + 1)}
                            className="flex-1 px-3 py-2.5 rounded-2xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-xs transition-colors"
                          >
                            <Zap className="w-3.5 h-3.5" />
                            <span>Shock Delivered (200J): {shocksDelivered}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setEpiDoseCount((d) => d + 1)}
                          className="flex-1 px-3 py-2.5 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-xs transition-colors"
                        >
                          <Pill className="w-3.5 h-3.5" />
                          <span>Epinephrine 1mg IV: {epiDoseCount}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Step-by-Step Flowchart Card for Selected Rhythm */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Left: Stepwise Protocol Steps */}
                  <div className="rounded-3xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-6 space-y-4 shadow-xs">
                    <div className="flex items-center justify-between pb-3 border-b border-[var(--border-dim)]">
                      <h5 className="font-display text-sm font-bold">
                        {arrestRhythmType === "shockable" ? "⚡ VF / Pulseless VT Protocol" : "🛑 PEA / Asystole Protocol"}
                      </h5>
                      <span className="text-[11px] font-mono text-[var(--color-accent)] font-semibold">
                        AHA / ERC / Resus Council SA
                      </span>
                    </div>

                    {arrestRhythmType === "shockable" ? (
                      <div className="space-y-3 text-xs leading-relaxed">
                        <div className="p-3 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] space-y-1">
                          <p className="font-bold text-rose-600 dark:text-rose-400">Step 1: Shock Immediately</p>
                          <p className="text-[var(--text-primary)]">
                            Deliver 1 shock (200 J biphasic). Instantly resume CPR without checking pulse or rhythm for 2 full minutes.
                          </p>
                        </div>
                        <div className="p-3 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] space-y-1">
                          <p className="font-bold text-rose-600 dark:text-rose-400">Step 2: Rhythm Check &amp; Shock 2 + Epinephrine</p>
                          <p className="text-[var(--text-primary)]">
                            After 2 mins CPR, brief rhythm check (&lt; 5s). If still VF/pVT, deliver Shock 2. Resume CPR instantly. Establish IV/IO access and administer <strong>Epinephrine 1 mg IV stat</strong> (repeat every 3–5 mins / alternate cycle).
                          </p>
                        </div>
                        <div className="p-3 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] space-y-1">
                          <p className="font-bold text-rose-600 dark:text-rose-400">Step 3: Shock 3 + Amiodarone Stat</p>
                          <p className="text-[var(--text-primary)]">
                            If still refractory VF/pVT after Shock 3, give <strong>Amiodarone 300 mg IV bolus</strong> (diluted in 20 mL 5% Dextrose) or Lidocaine 1–1.5 mg/kg. Prepare second dose <strong>Amiodarone 150 mg IV</strong> after shock 5.
                          </p>
                        </div>
                        <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/40 text-amber-900 dark:text-amber-200 space-y-1">
                          <p className="font-bold">Airway &amp; Capnography Tip:</p>
                          <p className="text-amber-800 dark:text-amber-300">
                            Continuous waveform capnography: PETCO2 &lt; 10 mmHg indicates inadequate compressions; sudden persistent jump to &gt; 35–40 mmHg is the earliest indicator of ROSC (Return of Spontaneous Circulation).
                          </p>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-3 text-xs leading-relaxed">
                        <div className="p-3 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] space-y-1">
                          <p className="font-bold text-indigo-600 dark:text-indigo-400">Step 1: Resume CPR &amp; Early Epinephrine</p>
                          <p className="text-[var(--text-primary)]">
                            Do NOT shock asystole or PEA. Immediately start high-quality CPR for 2 mins. Give <strong>Epinephrine 1 mg IV as soon as possible</strong>, then repeat Q3–5 minutes.
                          </p>
                        </div>
                        <div className="p-3 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] space-y-1">
                          <p className="font-bold text-indigo-600 dark:text-indigo-400">Step 2: 2-Minute Rhythm &amp; Pulse Checks</p>
                          <p className="text-[var(--text-primary)]">
                            Every 2 minutes, check rhythm: if asystole/PEA persists, continue CPR. If an organized rhythm appears, check carotid pulse for max 10 seconds. If shockable VF/pVT develops, switch immediately to the shockable pathway.
                          </p>
                        </div>
                        <div className="p-3 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] space-y-1">
                          <p className="font-bold text-indigo-600 dark:text-indigo-400">Step 3: Relentlessly Target Reversible Causes</p>
                          <p className="text-[var(--text-primary)]">
                            Survival from PEA/asystole requires finding and treating the underlying reversible trigger. Actively eliminate the 5 H's and 5 T's below.
                          </p>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Right: Interactive 5 H's and 5 T's Elimination Tracker */}
                  <div className="rounded-3xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-6 space-y-3 shadow-xs">
                    <div className="flex items-center justify-between pb-2 border-b border-[var(--border-dim)]">
                      <div>
                        <h5 className="font-display text-sm font-bold">5 H's &amp; 5 T's Reversible Causes</h5>
                        <p className="text-[11px] text-[var(--text-muted)]">
                          Click each item as your resuscitation team rules it out or treats it
                        </p>
                      </div>
                      <span className="text-xs font-mono font-bold text-[var(--color-accent)]">
                        {Object.values(eliminatedHsAndTs).filter(Boolean).length}/10 Evaluated
                      </span>
                    </div>

                    <div className="space-y-1.5 max-h-[360px] overflow-y-auto pr-1">
                      {HS_AND_TS.map((item) => {
                        const checked = Boolean(eliminatedHsAndTs[item.id]);
                        return (
                          <div
                            key={item.id}
                            onClick={() =>
                              setEliminatedHsAndTs((prev) => ({
                                ...prev,
                                [item.id]: !prev[item.id],
                              }))
                            }
                            className={`p-3 rounded-2xl border cursor-pointer transition-colors text-xs flex items-start gap-2.5 ${
                              checked
                                ? "bg-emerald-50 dark:bg-emerald-950/20 border-emerald-300 dark:border-emerald-800"
                                : "bg-[var(--bg-elevated)] border-[var(--border-dim)] hover:border-[var(--color-accent)]"
                            }`}
                          >
                            <div className="mt-0.5">
                              {checked ? (
                                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                              ) : (
                                <div className="w-4 h-4 rounded-full border border-[var(--border-dim)]" />
                              )}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between gap-2">
                                <span className={`font-bold ${checked ? "line-through text-emerald-700 dark:text-emerald-300" : "text-[var(--text-primary)]"}`}>
                                  {item.title}
                                </span>
                                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[var(--bg-surface)] text-[var(--text-muted)]">
                                  {item.category}
                                </span>
                              </div>
                              <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                                <strong>Clue:</strong> {item.clue}
                              </p>
                              <p className="text-[11px] text-[var(--color-accent)] mt-0.5 font-medium">
                                <strong>Bedside Action:</strong> {item.intervention}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* PROTOCOL 2: ACUTE ANAPHYLAXIS */}
            {selectedResus === "anaphylaxis" && (
              <div className="rounded-3xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-6 shadow-xs space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[var(--border-dim)]">
                  <div>
                    <h4 className="font-display text-base font-bold text-rose-600 dark:text-rose-400">
                      Emergency Anaphylaxis Resuscitation Protocol
                    </h4>
                    <p className="text-xs text-[var(--text-muted)]">
                      Standard Treatment Guidelines &amp; Essential Medicines List (SA STG/EML)
                    </p>
                  </div>
                  <div className="px-3 py-1.5 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400 text-xs font-semibold">
                    First-Line: Adrenaline IM (Never IV Bolus!)
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="p-4 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] space-y-2">
                    <p className="text-xs font-bold text-rose-600 dark:text-rose-400">1. IM Adrenaline Dosing</p>
                    <p className="text-xs leading-relaxed text-[var(--text-primary)]">
                      Inject <strong>Adrenaline 1:1000 (1 mg/mL) IM</strong> into the anterolateral mid-thigh immediately:
                    </p>
                    <ul className="text-xs space-y-1 text-[var(--text-muted)]">
                      <li>• <strong>Adult &gt; 12y:</strong> 0.5 mg (0.5 mL)</li>
                      <li>• <strong>Child 6–12y:</strong> 0.3 mg (0.3 mL)</li>
                      <li>• <strong>Child &lt; 6y:</strong> 0.15 mg (0.15 mL)</li>
                    </ul>
                    <p className="text-[11px] text-amber-700 dark:text-amber-300 font-semibold pt-1">
                      Repeat every 5–15 mins if clinical response is inadequate.
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] space-y-2">
                    <p className="text-xs font-bold text-rose-600 dark:text-rose-400">2. Positioning &amp; Fluids</p>
                    <p className="text-xs leading-relaxed text-[var(--text-primary)]">
                      <strong>Posture:</strong> Lie patient flat with legs elevated. <em>Never stand or sit up abruptly</em> (causes catastrophic empty-ventricle arrest).
                    </p>
                    <p className="text-xs leading-relaxed text-[var(--text-primary)]">
                      <strong>Oxygen:</strong> 15 L/min via non-rebreather mask.
                    </p>
                    <p className="text-xs leading-relaxed text-[var(--text-primary)]">
                      <strong>Fluids:</strong> 1–2 L 0.9% NaCl or Ringer's Lactate stat in adults (20 mL/kg in children).
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] space-y-2">
                    <p className="text-xs font-bold text-rose-600 dark:text-rose-400">3. Second-Line Adjuncts</p>
                    <p className="text-xs leading-relaxed text-[var(--text-primary)]">
                      <strong>IV Hydrocortisone:</strong> 200 mg IV in adults (4 mg/kg in children) to reduce biphasic late reactions (4–8h).
                    </p>
                    <p className="text-xs leading-relaxed text-[var(--text-primary)]">
                      <strong>Antihistamine:</strong> Promethazine 25–50 mg IV/IM or Chlorphenamine.
                    </p>
                    <p className="text-xs leading-relaxed text-[var(--text-primary)]">
                      <strong>Bronchospasm:</strong> Salbutamol 5 mg nebulised every 20 mins.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* PROTOCOL 3: SEPSIS-6 & HOUR-1 BUNDLE */}
            {selectedResus === "sepsis6" && (
              <div className="rounded-3xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-6 shadow-xs space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[var(--border-dim)]">
                  <div>
                    <h4 className="font-display text-base font-bold text-emerald-700 dark:text-emerald-400">
                      Sepsis-6 / Hour-1 Golden Resuscitation Bundle
                    </h4>
                    <p className="text-xs text-[var(--text-muted)]">
                      Surviving Sepsis Campaign &amp; South African National Guidelines
                    </p>
                  </div>
                  <div className="px-3 py-1.5 rounded-xl bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-xs font-semibold">
                    Complete all 6 steps within 60 minutes
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Give 3 */}
                  <div className="space-y-3">
                    <h5 className="font-bold text-xs uppercase tracking-wide text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4" />
                      3 Interventions to GIVE:
                    </h5>
                    <div className="space-y-2 text-xs">
                      <div className="p-3 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-dim)]">
                        <strong className="text-[var(--text-primary)]">1. Oxygen:</strong> Titrate high-flow oxygen to maintain SpO2 94–98% (88–92% in chronic hypercapnic respiratory failure / COPD).
                      </div>
                      <div className="p-3 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-dim)]">
                        <strong className="text-[var(--text-primary)]">2. IV Antibiotics:</strong> Administer maximum therapeutic empiric IV broad-spectrum antibiotics within 1 hour (e.g. Ceftriaxone 2g IV + Gentamicin 5mg/kg per SA STG).
                      </div>
                      <div className="p-3 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-dim)]">
                        <strong className="text-[var(--text-primary)]">3. IV Fluid Resuscitation:</strong> Rapid crystalloid bolus <strong>30 mL/kg</strong> (Ringer's Lactate or 0.9% NaCl) for hypotension (MAP &lt; 65 mmHg) or serum lactate ≥ 4.0 mmol/L.
                      </div>
                    </div>
                  </div>

                  {/* Take 3 */}
                  <div className="space-y-3">
                    <h5 className="font-bold text-xs uppercase tracking-wide text-sky-700 dark:text-sky-400 flex items-center gap-1.5">
                      <ClipboardList className="w-4 h-4" />
                      3 Investigations to TAKE:
                    </h5>
                    <div className="space-y-2 text-xs">
                      <div className="p-3 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-dim)]">
                        <strong className="text-[var(--text-primary)]">4. Blood Cultures:</strong> Draw 2 sets (aerobic + anaerobic) from separate venepuncture sites BEFORE starting antimicrobial therapy.
                      </div>
                      <div className="p-3 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-dim)]">
                        <strong className="text-[var(--text-primary)]">5. Blood Lactate:</strong> Obtain point-of-care venous or arterial lactate. Remeasure at 2–4 hours to guide resuscitation (target lactate clearance &gt; 20%).
                      </div>
                      <div className="p-3 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-dim)]">
                        <strong className="text-[var(--text-primary)]">6. Urine Output:</strong> Place an indwelling urinary catheter with hourly urometer. Target strict urine output ≥ 0.5 mL/kg/h.
                      </div>
                    </div>
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/40 text-xs text-amber-900 dark:text-amber-200 space-y-1">
                  <strong>Refractory Septic Shock Alert:</strong> If MAP remains &lt; 65 mmHg after 30 mL/kg fluid bolus, start <strong>Noradrenaline (Norepinephrine)</strong> infusion via central/dedicated line (titrate 0.05–0.5 mcg/kg/min).
                </div>
              </div>
            )}

            {/* PROTOCOL 4: STATUS EPILEPTICUS */}
            {selectedResus === "status_epilepticus" && (
              <div className="rounded-3xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-6 shadow-xs space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[var(--border-dim)]">
                  <div>
                    <h4 className="font-display text-base font-bold text-indigo-600 dark:text-indigo-400">
                      Status Epilepticus Stepwise Escalation
                    </h4>
                    <p className="text-xs text-[var(--text-muted)]">
                      Time-critical protocol for ongoing seizure activity &gt; 5 minutes
                    </p>
                  </div>
                  <div className="px-3 py-1.5 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 text-xs font-semibold">
                    Time is Brain: Stop within 30 min
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div className="p-4 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] space-y-2">
                    <span className="text-[10px] font-mono font-bold text-[var(--color-accent)]">0 – 5 MINUTES</span>
                    <p className="font-bold text-xs text-[var(--text-primary)]">Airway &amp; Glucose Check</p>
                    <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                      Protect airway, high-flow O2, check capillary blood glucose immediately (give 50 mL 50% Dextrose if hypoglycemic). Establish IV access.
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] space-y-2">
                    <span className="text-[10px] font-mono font-bold text-[var(--color-accent)]">5 – 10 MINUTES</span>
                    <p className="font-bold text-xs text-[var(--text-primary)]">1st-Line Benzodiazepine</p>
                    <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                      <strong>Lorazepam 4 mg IV</strong> over 2 min (or <strong>Diazepam 10 mg IV</strong> at 2–5 mg/min; or <strong>Midazolam 10 mg buccal/IM</strong>). Repeat once after 5 mins if still seizing.
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] space-y-2">
                    <span className="text-[10px] font-mono font-bold text-[var(--color-accent)]">10 – 20 MINUTES</span>
                    <p className="font-bold text-xs text-[var(--text-primary)]">2nd-Line IV Antiepileptic</p>
                    <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                      <strong>Levetiracetam (Keppra) 60 mg/kg IV</strong> (max 4.5 g) over 10 min OR <strong>Sodium Valproate 40 mg/kg IV</strong> over 10 min OR <strong>Phenytoin 20 mg/kg IV</strong> (max 50 mg/min, cardiac monitor).
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] space-y-2">
                    <span className="text-[10px] font-mono font-bold text-[var(--color-accent)]">&gt; 20 – 30 MINUTES</span>
                    <p className="font-bold text-xs text-[var(--text-primary)]">Refractory: RSI &amp; ICU</p>
                    <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                      General anesthesia &amp; endotracheal intubation with <strong>Propofol</strong> infusion (2–10 mg/kg/h) or <strong>Midazolam</strong> infusion. Continuous EEG monitoring in ICU.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* PROTOCOL 5: HYPERKALEMIA (C-BIG-K-DROP) */}
            {selectedResus === "hyperkalemia" && (
              <div className="rounded-3xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-6 shadow-xs space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[var(--border-dim)]">
                  <div>
                    <h4 className="font-display text-base font-bold text-amber-600 dark:text-amber-400">
                      Acute Severe Hyperkalemia (K⁺ &gt; 6.5 mmol/L or ECG Changes)
                    </h4>
                    <p className="text-xs text-[var(--text-muted)]">
                      The Classic &ldquo;C-BIG-K-Drop&rdquo; Resuscitation Pathway
                    </p>
                  </div>
                  <div className="px-3 py-1.5 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 text-xs font-semibold">
                    1. Stabilize Myocardium First!
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                  <div className="p-4 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] space-y-2">
                    <p className="font-bold text-amber-600 dark:text-amber-400">1. C: Calcium (Membrane Stabilization)</p>
                    <p className="leading-relaxed text-[var(--text-primary)]">
                      <strong>10% Calcium Gluconate:</strong> 10–30 mL IV slow push over 5–10 min (or 10% Calcium Chloride 10 mL via central line).
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      Does NOT lower potassium level; immediately restores cardiac resting potential and prevents lethal VF arrest. Lasts 30–60 mins; repeat if ECG widens.
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] space-y-2">
                    <p className="font-bold text-amber-600 dark:text-amber-400">2. BIG: Drive K⁺ into Cells</p>
                    <p className="leading-relaxed text-[var(--text-primary)]">
                      <strong>B (Beta-2):</strong> Salbutamol 10–20 mg nebulised in 4 mL saline over 15 mins.
                    </p>
                    <p className="leading-relaxed text-[var(--text-primary)]">
                      <strong>I &amp; G (Insulin &amp; Glucose):</strong> 10 units Actrapid insulin in 50 mL 50% Dextrose (or 100 mL 20% Dextrose) infused over 20–30 min.
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      Lowers serum K⁺ by 0.5–1.2 mmol/L within 15–30 mins.
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] space-y-2">
                    <p className="font-bold text-amber-600 dark:text-amber-400">3. K &amp; Drop: Eliminate K⁺ from Body</p>
                    <p className="leading-relaxed text-[var(--text-primary)]">
                      <strong>K (Kayexalate / Patiromer):</strong> Sodium polystyrene sulfonate 15–30 g PO/PR.
                    </p>
                    <p className="leading-relaxed text-[var(--text-primary)]">
                      <strong>Drop (Diuresis / Dialysis):</strong> Furosemide 40–80 mg IV if renal function permits.
                    </p>
                    <p className="text-[11px] text-rose-600 dark:text-rose-400 font-semibold">
                      Alert Nephrology for urgent Hemodialysis if anuric, refractory, or severe metabolic acidosis.
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
