import type { BodySystemId } from "../types";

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

export interface BedsideJobItem {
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
