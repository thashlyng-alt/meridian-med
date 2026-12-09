import type {
  BodySystemId,
  ClinicalCase,
  CourseId,
  CourseResourceKind,
  CourseUpload,
  ExamMilestone,
  ExamTrack,
  FlashcardDeck,
  LanguagePhrase,
  NotebookSource,
  OsceChecklistStation,
  SpecificTermPeriod,
  StudyTask,
  TutorMode,
  TutorPersona,
  UserProfile,
  WorkspacePresetId,
  WorkspaceView,
} from "../types";

export const DEFAULT_USER_PROFILE: UserProfile = {
  preferredName: "Thashlyn",
  salutation: "Dr.",
  institution: "University of Cape Town (UCT)",
  yearLabel: "MBChB Clinical & Pre-Clinical",
  tutorPersona: "study_buddy",
  customInstructions:
    "Align teaching with UCT PBL cases, Integrated Health Systems, BaDR OSCEs, South African Standard Treatment Guidelines / Essential Medicines List (STG/EML), and AMBOSS-level pathophysiology precision.",
  accentTheme: "gemini",
  visibleViews: [
    "notebook",
    "anatomy",
    "cases",
    "recall",
    "study_lab",
    "planner",
    "courses",
    "resources_vault",
    "diagnostics_lab",
    "osce_sim",
    "ward_log",
    "arcade",
    "offline_backup",
  ],

  defaultView: "notebook",
  courseOrder: [
    "ihs",
    "badr_core",
    "badr_clinical",
    "badr_family",
    "badr_isixhosa",
    "badr_afrikaans",
  ],
  activeWorkspacePreset: "custom",
  notebookLayout: "sources_chat",
  quickPrompts: [
    {
      id: "qp-amboss",
      label: "AMBOSS-style breakdown",
      prompt:
        "Give me an AMBOSS-style structured summary (Etiology, Pathophysiology, Clinical Features, Diagnostics, First-line SA/UCT Management, Exam Traps) for what I'm currently studying.",
    },
    {
      id: "qp-trap",
      label: "High-yield exam trap",
      prompt:
        "What is the #1 exam trap or look-alike differential students miss on this topic?",
    },
    {
      id: "qp-teach",
      label: "Explain like I'm on ward round",
      prompt:
        "Coach me through how I would present this cleanly on a Groote Schuur ward round or OSCE station.",
    },
    {
      id: "qp-quiz",
      label: "1 rapid check question",
      prompt:
        "Ask me one crisp single-best-answer question to test my understanding right now, and wait for my reply.",
    },
  ],
};
  
export const WORKSPACE_PRESETS: Array<{
  id: Exclude<WorkspacePresetId, "custom">;
  label: string;
  description: string;
  defaultView: WorkspaceView;
  visibleViews: WorkspaceView[];
  courseOrder: CourseId[];
  tutorPersona: TutorPersona;
  track: ExamTrack;
}> = [
  {
    id: "preclin_anatomy",
    label: "Pre-Clin · Anatomy & Systems",
    description: "Puts 3D Atlas, Notebook & Cases first for organ block weeks",
    defaultView: "anatomy",
    visibleViews: ["notebook", "anatomy", "cases", "resources_vault", "recall", "courses", "planner", "arcade"],
    courseOrder: ["ihs", "badr_core", "badr_clinical", "badr_family", "badr_isixhosa", "badr_afrikaans"],
    tutorPersona: "mnemonic_coach",
    track: "uct_preclin",
  },
  {
    id: "clinical_ward",
    label: "Clinical Ward · GSH & STG",
    description: "Puts Cases, WardLog, Diagnostics & Study Notebook first for clerkships",
    defaultView: "cases",
    visibleViews: ["cases", "notebook", "ward_log", "resources_vault", "diagnostics_lab", "planner", "recall", "courses", "anatomy", "arcade"],
    courseOrder: ["badr_clinical", "badr_family", "ihs", "badr_isixhosa", "badr_afrikaans", "badr_core"],
    tutorPersona: "amboss_attending",
    track: "uct_clinical",
  },
  {
    id: "badr_osce",
    label: "BaDR & OSCE Prep",
    description: "Opens to Clinical Skills, OSCE Sim, Diagnostics & Languages first",
    defaultView: "courses",
    visibleViews: ["courses", "osce_sim", "diagnostics_lab", "ward_log", "resources_vault", "notebook", "cases", "recall", "planner", "anatomy", "arcade"],
    courseOrder: ["badr_clinical", "badr_isixhosa", "badr_afrikaans", "badr_family", "badr_core", "ihs"],
    tutorPersona: "socratic_registrar",
    track: "uct_final",
  },
  {
    id: "exam_crunch",
    label: "Exam Crunch · Recall Focus",
    description: "Leads with Active Recall, Past Papers, Cases & Notebook resets",
    defaultView: "recall",
    visibleViews: ["recall", "resources_vault", "notebook", "cases", "planner", "arcade", "courses", "anatomy"],
    courseOrder: ["ihs", "badr_clinical", "badr_core", "badr_family", "badr_isixhosa", "badr_afrikaans"],
    tutorPersona: "study_buddy",
    track: "uct_clinical",
  },
];
  

export const PERSONA_META: Record<
  TutorPersona,
  { label: string; description: string }
> = {
  study_buddy: {
    label: "Supportive Study Buddy",
    description:
      "Warm, encouraging study partner who breaks tough UCT blocks into memorable steps",
  },
  amboss_attending: {
    label: "AMBOSS Clinical Educator",
    description:
      "Razor-sharp, structured, evidence-backed pathophysiology & next-best-step precision",
  },
  socratic_registrar: {
    label: "Ward Registrar (Socratic)",
    description:
      "Guides you with bedside ward-round questioning without giving away the diagnosis early",
  },
  mnemonic_coach: {
    label: "Visual & Mnemonic Coach",
    description:
      "Turns dense pathways and drug tables into playful analogies and memory hooks",
  },
};

export const TRACK_LABELS: Record<
  ExamTrack,
  { short: string; full: string }
> = {
  uct_preclin: {
    short: "UCT Pre-Clin",
    full: "UCT MBChB Years 1–3 (PBL & Mechanisms)",
  },
  uct_clinical: {
    short: "UCT Clinical",
    full: "UCT Clinical / Groote Schuur (STG & Clerkships)",
  },
  uct_final: {
    short: "UCT OSCE / Final",
    full: "UCT Final MBChB & OSCE Readiness",
  },
  amboss_intl: {
    short: "AMBOSS / Boards",
    full: "AMBOSS & International Board Benchmark",
  },
};

export function getTrackLabel(track: string): { short: string; full: string } {
  if (track in TRACK_LABELS) {
    return TRACK_LABELS[track as ExamTrack];
  }
  return TRACK_LABELS.uct_clinical;
}

export const MODE_META: Record<
  TutorMode,
  { label: string; description: string; shortHint: string }
> = {
  synthesis: {
    label: "Deep Synthesis",
    description:
      "AMBOSS-grade mechanisms + citations across your uploaded slides and notes",
    shortHint: "Synthesize slides & mechanisms",
  },
  socratic: {
    label: "Study Buddy Coach",
    description: "Coaches you step-by-step without spoiling the diagnosis",
    shortHint: "Guided reasoning together",
  },
  drill: {
    label: "Practice Vignette",
    description: "Turns your cases and objectives into board & UCT MCQs",
    shortHint: "Test yourself on cases",
  },
  planner: {
    label: "Teaching Plan",
    description:
      "Formulates efficient exam-prep teaching plans from your slides & LOs",
    shortHint: "Build learning & teaching plan",
  },
};

export interface BodySystemMeta {
  id: BodySystemId;
  name: string;
  shortName: string;
  tagline: string;
  accentBg: string;
  accentText: string;
  swatchHex: string;
}

export const BODY_SYSTEMS: BodySystemMeta[] = [
  {
    id: "cardiovascular",
    name: "Cardiovascular",
    shortName: "Cardio",
    tagline: "Heart · Great vessels · Hemodynamics",
    accentBg: "bg-rose-50 dark:bg-rose-950/35",
    accentText: "text-rose-700 dark:text-rose-300",
    swatchHex: "#E15A64",
  },
  {
    id: "respiratory",
    name: "Respiratory",
    shortName: "Pulm",
    tagline: "Airways · Alveoli · Gas exchange",
    accentBg: "bg-sky-50 dark:bg-sky-950/35",
    accentText: "text-sky-700 dark:text-sky-300",
    swatchHex: "#3B9AE1",
  },
  {
    id: "nervous",
    name: "Nervous System",
    shortName: "Neuro",
    tagline: "Brain · Spinal cord · Plexuses",
    accentBg: "bg-violet-50 dark:bg-violet-950/35",
    accentText: "text-violet-700 dark:text-violet-300",
    swatchHex: "#8B6CE8",
  },
  {
    id: "digestive",
    name: "Digestive & Liver",
    shortName: "GI / Hep",
    tagline: "Stomach · Liver · Intestines",
    accentBg: "bg-amber-50 dark:bg-amber-950/35",
    accentText: "text-amber-700 dark:text-amber-300",
    swatchHex: "#D98A2B",
  },
  {
    id: "renal",
    name: "Renal & Reproductive",
    shortName: "Renal / Repro",
    tagline: "Kidneys · Bladder · Male & Female Repro",
    accentBg: "bg-emerald-50 dark:bg-emerald-950/35",
    accentText: "text-emerald-700 dark:text-emerald-300",
    swatchHex: "#2F9E77",
  },
  {
    id: "skeletal",
    name: "Skeletal System",
    shortName: "Skeletal",
    tagline: "Cranium · Spine · Thorax · Limbs",
    accentBg: "bg-slate-100 dark:bg-slate-800/60",
    accentText: "text-slate-700 dark:text-slate-300",
    swatchHex: "#94A3B8",
  },
  {
    id: "muscular",
    name: "Muscular System",
    shortName: "Muscular",
    tagline: "Torso · Limbs · Compartment layers",
    accentBg: "bg-red-50 dark:bg-red-950/35",
    accentText: "text-red-700 dark:text-red-300",
    swatchHex: "#C95252",
  },
  {
    id: "lymphatic",
    name: "Lymphatic System",
    shortName: "Lymph",
    tagline: "Thoracic duct · Nodes · Thymus & Spleen",
    accentBg: "bg-green-50 dark:bg-green-950/35",
    accentText: "text-green-700 dark:text-green-300",
    swatchHex: "#1FA855",
  },
  {
    id: "integumentary",
    name: "Integumentary System",
    shortName: "Skin / Integ",
    tagline: "Epidermis · Dermis · Subcutis · Fascia",
    accentBg: "bg-orange-50 dark:bg-orange-950/35",
    accentText: "text-orange-700 dark:text-orange-300",
    swatchHex: "#E08E6D",
  },
];

export const TERM_PERIODS: Array<{
  id: SpecificTermPeriod;
  short: string;
  label: string;
}> = [
  { id: "sem5", short: "Sem 5", label: "Year 3 · Semester 5 (Cases 14–22)" },
  { id: "sem6", short: "Sem 6", label: "Year 3 · Semester 6" },
  { id: "sem3", short: "Sem 3", label: "Year 2 · Semester 3" },
  { id: "sem4", short: "Sem 4", label: "Year 2 · Semester 4" },
  { id: "term1", short: "Term 1", label: "Term 1 · Foundation Block" },
  { id: "term2", short: "Term 2", label: "Term 2 · Core Systems" },
  { id: "midyear_exam", short: "Mid-Year", label: "Mid-Year Assessment" },
  { id: "term3", short: "Term 3", label: "Term 3 · Clinical Integration" },
  { id: "term4", short: "Term 4", label: "Term 4 · Consolidation" },
  { id: "final_exam", short: "Finals & OSCE", label: "Final MBChB & OSCEs" },
];

export const COURSE_RESOURCE_KINDS: Array<{
  id: CourseResourceKind;
  label: string;
  short: string;
}> = [
  { id: "lecture_notes", label: "Lecture Notes & Slides", short: "Lecture Notes" },
  { id: "learning_objectives", label: "Learning Objectives (LOs)", short: "Learning Objectives" },
  { id: "resource", label: "Guidelines & Readings", short: "Resources" },
  { id: "case_notes", label: "Case Briefs & Tutorials", short: "Case Notes" },
];

export const COURSE_META: Record<
  CourseId,
  { title: string; shortTitle: string; subtitle: string; code: string }
> = {
  ihs: {
    title: "Integrated Health Systems",
    shortTitle: "IHS",
    subtitle: "SA District Health System · Epidemiology & Biostats · Social Determinants",
    code: "HUB / PPH · IHS",
  },
  badr_core: {
    title: "BaDR: Becoming a Doctor Core",
    shortTitle: "BaDR Core",
    subtitle: "Bioethics & Health Law · Professionalism · Reflective Portfolio & Mentorship",
    code: "BaDR · Core",
  },
  badr_clinical: {
    title: "Clinical Skills",
    shortTitle: "Clinical Skills",
    subtitle: "OSCE Stations · Focused Physical Exam · History & SBAR Handover",
    code: "BaDR · OSCE",
  },
  badr_family: {
    title: "Family Medicine",
    shortTitle: "Family Med",
    subtitle: "3-Stage Biopsychosocial Assessment · PHC Chronic Care · Motivational Interviewing",
    code: "BaDR · FMed",
  },
  badr_isixhosa: {
    title: "Clinical isiXhosa",
    shortTitle: "isiXhosa",
    subtitle: "Patient Greeting · Pain & TB Screening · Respectful Western Cape Consults",
    code: "Lang · XHO",
  },
  badr_afrikaans: {
    title: "Clinical Afrikaans",
    shortTitle: "Afrikaans",
    subtitle: "History Taking · Physical Exam Instructions · Consent & Empathy",
    code: "Lang · AFR",
  },
};

export function getAllCourses(profile?: UserProfile): Array<{ id: string; title: string; shortTitle: string; subtitle: string; code: string }> {
  const defaults = Object.entries(COURSE_META).map(([id, meta]) => ({
    id,
    ...meta,
  }));
  const customs = profile?.customCourses || [];
  return [...defaults, ...customs];
}

export function getAllTerms(profile?: UserProfile): Array<{ id: string; short: string; label: string }> {
  const defaults = TERM_PERIODS;
  const customs = profile?.customTerms || [];
  return [...defaults, ...customs];
}

export function getCourseMeta(courseId: string, profile?: UserProfile): { title: string; shortTitle: string; subtitle: string; code: string } {
  if (COURSE_META[courseId as CourseId]) {
    return COURSE_META[courseId as CourseId];
  }
  const custom = profile?.customCourses?.find((c) => c.id === courseId);
  if (custom) {
    return {
      title: custom.title,
      shortTitle: custom.shortTitle,
      subtitle: custom.subtitle,
      code: custom.code,
    };
  }
  return {
    title: courseId,
    shortTitle: courseId,
    subtitle: "Custom Degree Course",
    code: "CUSTOM",
  };
}

export function getTermMeta(termId: string, profile?: UserProfile): { short: string; label: string } {
  const found = TERM_PERIODS.find((t) => t.id === termId);
  if (found) {
    return { short: found.short, label: found.label };
  }
  const custom = profile?.customTerms?.find((t) => t.id === termId);
  if (custom) {
    return { short: custom.short, label: custom.label };
  }
  return { short: termId, label: termId };
}

export const INITIAL_COURSE_UPLOADS: CourseUpload[] = [
  {
    id: "cu-ihs-1",
    courseId: "ihs",
    kind: "lecture_notes",
    termPeriod: "term1",
    title: "IHS Term 1 — SA District Health System & Primary Health Care",
    addedAt: Date.now() - 86400000 * 3,
    content: `South African Health System Tiers:
- Primary Health Care (PHC): Community Clinics, CHCs (Day Hospitals), Ward-Based Outreach Teams (WBOTs), Nurse-led Ideal Clinic model.
- District Hospitals (Level 1): Generalist care, C-sections, emergency stabilization, Family Medicine oversight.
- Regional Hospitals (Level 2) & Tertiary/Central Hospitals (Level 3 — e.g. Groote Schuur, Red Cross War Memorial Children's Hospital).

Epidemiology & Biostats High-Yield:
- Sensitivity = TP / (TP + FN) [SnOut: High sensitivity rules OUT disease when negative].
- Specificity = TN / (TN + FP) [SpIn: High specificity rules IN disease when positive].
- PPV increases with higher disease PREVALENCE; Sensitivity and Specificity are intrinsic test properties independent of prevalence.
- NNT = 1 / Absolute Risk Reduction (ARR).`,
  },
  {
    id: "cu-ihs-2",
    courseId: "ihs",
    kind: "learning_objectives",
    termPeriod: "midyear_exam",
    title: "IHS Mid-Year LOs — Burden of Disease & NHI Equity",
    addedAt: Date.now() - 86400000 * 2,
    content: `Learning Objectives:
1. Contrast South Africa's quadruple burden of disease (HIV/TB, Maternal/Child, NCDs, Violence/Injury).
2. Calculate Sensitivity, Specificity, PPV, NPV, Odds Ratio & Relative Risk in clinic screening scenarios.
3. Explain Upstream vs Downstream social determinants of health using WHO Dahlgren-Whitehead rainbow model.`,
  },
  {
    id: "cu-badr-core-1",
    courseId: "badr_core",
    kind: "learning_objectives",
    termPeriod: "term1",
    title: "BaDR Bioethics — HPCSA Informed Consent & Confidentiality LOs",
    addedAt: Date.now() - 86400000 * 2,
    content: `UCT BaDR Core Ethics & Law:
- 4 Principles (Beauchamp & Childress): Autonomy, Beneficence, Non-Maleficence, Justice.
- Children's Act 38 of 2005 (South Africa): Children >= 12 years with sufficient maturity may consent independently to medical treatment, HIV testing, and contraception; surgical consent requires parental/guardian assent too (with child's assent).
- Breaking Confidentiality Exceptions: Imminent third-party harm (Tarasoff duty), mandatory notifiable medical conditions (e.g., XDR-TB, meningococcal meningitis), court subpoena.`,
  },
  {
    id: "cu-clin-1",
    courseId: "badr_clinical",
    kind: "resource",
    termPeriod: "term2",
    title: "Clinical Skills OSCE Guide — CVS & Respiratory Exam Sequence",
    addedAt: Date.now() - 86400000 * 2,
    content: `OSCE Station Gold-Standard Framework:
- WIPE: Wash hands, Introduce (name & role), Permission/Consent, Expose & Reposition (45 degrees for CVS/Resp).
- Peripheral Stigmata -> Pulse/JVP -> Inspection -> Palpation (apex beat 5th ICS MCL, thrills, trachea) -> Percussion -> Auscultation (bell & diaphragm, dynamic maneuvers) -> Offer systemic finish (lung bases, edema, BP, ECG, CXR).`,
  },
  {
    id: "cu-fmed-1",
    courseId: "badr_family",
    kind: "lecture_notes",
    termPeriod: "term3",
    title: "Family Medicine — The 3-Stage Holistic Assessment & OARS",
    addedAt: Date.now() - 86400000,
    content: `UCT Family Medicine 3-Stage Assessment:
1. Clinical Assessment: Biomedical working diagnosis + differential + red flags + investigations/STG management.
2. Individual Assessment: Patient's Ideas, Concerns, and Expectations (ICE), health literacy, fears, coping, and adherence barriers.
3. Contextual Assessment: Family support, household finances, housing/sanitation, employment, transport to clinic, and community/SHAWCO resources.

Motivational Interviewing (OARS): Open questions, Affirmations, Reflective listening, Summarizing.`,
  },
  {
    id: "cu-xho-1",
    courseId: "badr_isixhosa",
    kind: "resource",
    termPeriod: "term2",
    title: "isiXhosa Clinical Vocab — SOCRATES Pain & TB Screening",
    addedAt: Date.now() - 86400000,
    content: `High-Yield Clinic Vocab:
- Molo mama/tata = Hello ma'am/sir | Unjani? = How are you?
- Kubuhlungu phi? = Where does it hurt? | Iqale nini? = When did it start?
- Uyakhohlela? = Are you coughing? | Uyabila ebusuku? = Do you have night sweats?
- Uhlile emzimbeni? = Have you lost weight? | Ndicela imvume yokukuhlola = May I examine you?`,
  },
  {
    id: "cu-afr-1",
    courseId: "badr_afrikaans",
    kind: "resource",
    termPeriod: "term2",
    title: "Afrikaans Consultation Sheet — Vitals, Systems & Empathy",
    addedAt: Date.now() - 86400000,
    content: `Key OSCE Afrikaans Prompts:
- Waarmee kan ek u vandag help? = How can I help you today?
- Borspyn / Kortasem / Duiseligheid = Chest pain / Short of breath / Dizziness
- Het u enige chroniese siektes soos hoë bloeddruk of suikersiekte? = Hypertension or diabetes?
- Asem asseblief diep in en uit = Please breathe deeply in and out.`,
  },
];

export const INITIAL_LANGUAGE_PHRASES: LanguagePhrase[] = [
  {
    id: "xh-1",
    language: "isixhosa",
    category: "Greeting & Rapport",
    phrase: "Molo mama/tata, ndinguThashlyn, ndingumfundi wobugqirha. Unjani namhlanje?",
    phoneticGuide: "MOH-loh MAH-mah/TAH-tah, ndee-ngoo-THASH-lyn, ndee-ngoom-FOON-dee woh-boo-GQI-rha. Oo-NJAH-nee nah-MHLAN-jeh?",
    english: "Hello ma'am/sir, I am Thashlyn, I am a medical student. How are you today?",
    clinicalTip: "Always use respectful kinship titles (Mama/Tata/Bhuti/Sisi) before starting a UCT clinical interview.",
  },
  {
    id: "xh-2",
    language: "isixhosa",
    category: "Pain & Symptoms",
    phrase: "Kubuhlungu phi? Iqale nini le ntlungu?",
    phoneticGuide: "Koo-boo-HLOO-ngoo phee? Ee-QAH-leh NEE-nee leh n-TLOO-ngoo?",
    english: "Where does it hurt? When did this pain start?",
    clinicalTip: "Follow with 'Ingaba ihambela kwenye indawo?' (Does it radiate anywhere?) for SOCRATES pain history.",
  },
  {
    id: "xh-3",
    language: "isixhosa",
    category: "TB / Respiratory",
    phrase: "Ngaba uyakhohlela? Ukhohlela iiveki ezingaphi, kwaye uyabila ebusuku?",
    phoneticGuide: "Ngah-bah oo-yah-khoh-HLEH-lah? Oo-khoh-HLEH-lah ee-VEH-kee eh-zee-ngah-PHEE, kwah-yeh oo-yah-BEE-lah eh-boo-SOO-koo?",
    english: "Are you coughing? For how many weeks, and do you have night sweats?",
    clinicalTip: "Core Western Cape TB screen: Cough, night sweats, weight loss ('Uhlile emzimbeni?'), and fever.",
  },
  {
    id: "xh-4",
    language: "isixhosa",
    category: "Exam & Consent",
    phrase: "Ndicela imvume yakho yokuba ndikuhlole. Ndiza kukuchukumisa ngobunono.",
    phoneticGuide: "Ndee-TSEH-lah eem-VOO-meh YAH-khoh yoh-koo-bah ndee-koo-HLOH-leh.",
    english: "May I ask your permission to examine you? I will touch you gently.",
    clinicalTip: "Verbal consent in the patient's home language earns top communication marks in BaDR OSCEs.",
  },
  {
    id: "af-1",
    language: "afrikaans",
    category: "Greeting & Rapport",
    phrase: "Goeiedag Meneer/Mevrou, ek is Thashlyn, 'n mediese student. Waarmee kan ek u vandag help?",
    phoneticGuide: "KHOO-yeh-dakh meh-NEER/meh-FROW, ek is THASH-lyn, uh MEH-dee-seh stoo-DENT. VAAR-mee kan ek uu fan-DAKH help?",
    english: "Good day Sir/Madam, I am Thashlyn, a medical student. How can I help you today?",
    clinicalTip: "Use polite 'u' with elders in Mitchells Plain, Bellville, and rural Western Cape clinics.",
  },
  {
    id: "af-2",
    language: "afrikaans",
    category: "Pain & Symptoms",
    phrase: "Waar presies maak dit seer, en hoe lank voel u al so?",
    phoneticGuide: "Vaar preh-SEES maak dit seer, en hoo lank fool uu al soh?",
    english: "Where exactly does it hurt, and how long have you felt like this?",
    clinicalTip: "'Skerp' = sharp, 'dof' = dull, 'brandend' = burning, 'drukking' = pressure/tightness.",
  },
  {
    id: "af-3",
    language: "afrikaans",
    category: "TB / Respiratory",
    phrase: "Het u 'n hoes, sweet u snags, of het u onlangs gewig verloor?",
    phoneticGuide: "Het uu uh hoos, sweet uu snakhs, of het uu ON-lanks kheh-VIKH fer-LOOR?",
    english: "Do you have a cough, do you sweat at night, or have you recently lost weight?",
    clinicalTip: "'Kortasem' means short of breath; 'borspyn' means chest pain.",
  },
  {
    id: "af-4",
    language: "afrikaans",
    category: "Exam & Consent",
    phrase: "Is dit reg as ek nou na u hart en longe luister? Asem asseblief diep in en uit.",
    phoneticGuide: "Is dit rekh as ek now na uu hart en LONG-eh LOY-ster? AH-sem ah-seh-BLEEF deep in en oyt.",
    english: "Is it okay if I listen to your heart and lungs now? Please breathe deeply in and out.",
    clinicalTip: "'Sit asseblief regop' = Please sit upright; 'Ontspan u skouers' = Relax your shoulders.",
  },
];

export const INITIAL_OSCE_STATIONS: OsceChecklistStation[] = [
  {
    id: "osce-cvs",
    courseId: "badr_clinical",
    title: "Cardiovascular Examination (BaDR OSCE)",
    durationMinutes: 8,
    scenario:
      "A 48-year-old presents with exertional dyspnea. Perform a systematic cardiovascular examination and summarize findings.",
    steps: [
      "Wash/sanitize hands, introduce self, confirm identity, explain & obtain consent, expose chest to waist (offer chaperone), position at 45°",
      "General inspection from foot of bed (comfort at rest, respiratory distress, cyanosis, IV lines/GTN)",
      "Hands & Wrists: peripheral cyanosis, clubbing, splinter hemorrhages, Janeway/Osler nodes, capillary refill, radial pulse (rate, rhythm) & radio-radial/collapsing pulse check",
      "Face & Neck: malar flush, conjunctival pallor, corneal arcus, central cyanosis under tongue; inspect JVP (cm above sternal angle) & carotid pulse character",
      "Precordium Inspection & Palpation: scars (median sternotomy/lateral thoracotomy), apex beat (5th ICS midclavicular line), parasternal heave, palpable thrills",
      "Auscultation (bell & diaphragm across Aortic, Pulmonary, Tricuspid, Mitral areas) while timing against carotid pulse; add left lateral decubitus (MS) & sitting forward expiration (AR)",
      "Finish: auscultate lung bases for basal crepitations, check sacral & ankle pitting edema, offer BP, 12-lead ECG & urine dipstick",
    ],
    examinerPearls: [
      "Always palpate the carotid simultaneously when auscultating to separate S1/systolic from S2/diastolic murmurs.",
      "Never press both carotids simultaneously, and avoid carotid palpation if a carotid bruit is heard.",
    ],
  },
  {
    id: "osce-resp",
    courseId: "badr_clinical",
    title: "Respiratory Examination (BaDR OSCE)",
    durationMinutes: 8,
    scenario:
      "A 36-year-old presents with cough and pleuritic chest pain. Examine the respiratory system systematically.",
    steps: [
      "Sanitize hands, introduce, gain consent, expose chest, sit patient upright (45° or edge of bed)",
      "General observation: respiratory rate (count discreetly), sputum mug, inhalers, pursed-lip breathing, accessory muscles",
      "Hands & Arms: tar staining, finger clubbing, palmar erythema, fine tremor vs. asterixis (CO2 retention flap)",
      "Head & Neck: conjunctival pallor, central cyanosis, cervical/supraclavicular lymphadenopathy, TRACHEAL deviation (gently with index & ring fingers stabilizing sternoclavicular joints)",
      "Chest Anterior & Posterior: symmetry/scars, chest expansion (measuring thumb separation), percussion (supraclavicular, anterior, lateral, posterior zones comparing left vs right)",
      "Auscultation: vesicular vs bronchial breath sounds, wheeze/crepitations, vocal resonance; finish with sacral/pedal edema & offer peak flow / CXR / sputum GeneXpert",
    ],
    examinerPearls: [
      "Stony dull percussion + absent breath sounds + trachea pushed AWAY = large pleural effusion.",
      "Dull percussion + bronchial breathing + increased vocal resonance = consolidation.",
    ],
  },
  {
    id: "osce-fmed",
    courseId: "badr_family",
    title: "Chronic Disease & 3-Stage Holistic Consult (Family Med)",
    durationMinutes: 10,
    scenario:
      "A 54-year-old domestic worker at a Mitchells Plain CHC has poorly controlled Hypertension (BP 168/98) and stopped taking enalapril.",
    steps: [
      "Warm welcome in preferred language, establish agenda collaboratively",
      "Explore biomedical history: adherence pattern, side effects (ACEi dry cough!), red flags (chest pain, TIA, renal symptoms)",
      "Explore Individual level (ICE): what they think causes high BP, fear of stroke/lifelong tablets, expectations for today",
      "Explore Contextual level: shift hours, clinic queue waiting times, transport money, family stress, food security",
      "Negotiate a realistic shared plan: switch to ARB/CCB per SA STG if ACEi cough present, involve WBOT/chronic club pickup, safety-netting",
    ],
    examinerPearls: [
      "Never lecture a patient on non-adherence—explore structural barriers and ACE-inhibitor side effects empathetically first.",
    ],
  },
];

export const INITIAL_CASES: ClinicalCase[] = [
  {
    id: "case-uct-sem5-14",
    title: "Case 14: Anaemia (Microcytic, Macrocytic & Normocytic)",
    blockWeek: "Sem 5 · Case 14",
    systemTag: "cardiovascular",
    courseId: "biomedical",
    termPeriod: "sem5",
    priority: "high",
    patientVignette:
      "A 32-year-old female presents with progressive fatigue, exertional dyspnea, restless legs, and pica (craving ice). FBC shows Hb 8.2 g/dL, MCV 68 fL, MCH 22 pg, RDW elevated at 18.2%. Peripheral blood smear confirms microcytic hypochromic red cells with pencil/cigar cells.",
    learningObjectives: [
      { id: "c14-1", text: "Classify anaemias based on MCV (<80 fL microcytic, 80-100 normocytic, >100 macrocytic) and reticulocyte production index.", mastered: false },
      { id: "c14-2", text: "Differentiate iron deficiency anaemia (low ferritin, high TIBC) from anaemia of chronic disease (normal/high ferritin, low TIBC).", mastered: false },
      { id: "c14-3", text: "Outline SA STG oral ferrous sulphate / fumarate dosing and indications for IV iron sucrose or transfusion.", mastered: false },
    ],
    slideSummaries: [
      "Serum ferritin < 30 mcg/L is the single most sensitive and specific test for iron deficiency.",
      "In adults, iron deficiency without an obvious source is gastrointestinal bleeding until proven otherwise.",
    ],
    teachingPlan: "1. Work through microcytic algorithmic approach (TAILS: Thalassaemia, ACD, Iron deficiency, Lead, Sideroblastic).\n2. Review NHLS laboratory iron panel cutoffs.\n3. Link to 3D vascular system and splenic reticuloendothelial filtering.",
    examPrepStrategy: "UCT Sem 5 exams frequently contrast Iron Deficiency (high RDW, low ferritin) with Beta-Thalassaemia Trait (normal RDW, Mentzer index < 13).",
    ambossPearls: [
      "Mentzer index = MCV / RBC count; < 13 suggests thalassaemia trait, > 13 suggests iron deficiency anaemia.",
    ],
    uctContext: "High burden of nutritional iron deficiency and anaemia of chronic disease linked to HIV and TB in South African public clinics.",
    createdAt: Date.now() - 86400000 * 4,
  },
  {
    id: "case-uct-sem5-15",
    title: "Case 15: Leukaemias & Myeloproliferative Disorders",
    blockWeek: "Sem 5 · Case 15",
    systemTag: "cardiovascular",
    courseId: "biomedical",
    termPeriod: "sem5",
    priority: "high",
    patientVignette:
      "A 52-year-old male presents with persistent fever, bleeding gums, petechial rash over the lower limbs, and severe lethargy. FBC reveals Hb 7.1 g/dL, Platelets 22 x 10^9/L, and WCC 68 x 10^9/L. Bone marrow aspirate shows >20% myeloblasts containing Auer rods.",
    learningObjectives: [
      { id: "c15-1", text: "Distinguish AML (Auer rods, MPO+) from ALL (TdT+, common in children) and understand emergency management of tumour lysis syndrome.", mastered: false },
      { id: "c15-2", text: "Identify the Philadelphia chromosome t(9;22) BCR-ABL fusion protein in CML and targeted therapy with tyrosine kinase inhibitors (Imatinib).", mastered: false },
    ],
    slideSummaries: [
      "Auer rods are pathognomonic for Acute Myeloid Leukaemia (AML).",
      "Acute Promyelocytic Leukaemia (APL, M3 variant, t(15;17)) carries high risk of DIC; emergency treatment is all-trans retinoic acid (ATRA).",
    ],
    teachingPlan: "1. Review bone marrow cell lineages.\n2. Contrast acute leukaemias (blast arrest >20%) with chronic leukaemias (differentiated proliferation).\n3. Master tumour lysis syndrome prophylaxis (hydration, Rasburicase / Allopurinol).",
    examPrepStrategy: "Classic MCQ buzzwords: Smudge cells = CLL; Auer rods = AML; Philadelphia chromosome = CML; Reed-Sternberg cells = Hodgkin Lymphoma.",
    ambossPearls: [
      "Tumour lysis syndrome produces hyperuricaemia, hyperkalaemia, hyperphosphataemia, and hypocalcaemia.",
    ],
    uctContext: "Prompt referral from primary level to Tertiary Hematology Unit (GSH G-floor) for flow cytometry and induction chemotherapy.",
    createdAt: Date.now() - 86400000 * 3,
  },
  {
    id: "case-uct-sem5-16",
    title: "Case 16: Diabetes Mellitus Type 1 & DKA",
    blockWeek: "Sem 5 · Case 16",
    systemTag: "digestive",
    courseId: "biomedical",
    termPeriod: "sem5",
    priority: "high",
    patientVignette:
      "A 17-year-old male presents to the Emergency Unit with 2 days of nausea, abdominal pain, deep rapid breathing (Kussmaul respirations), and fruity breath odour. Blood glucose is 26.4 mmol/L, arterial pH is 7.18, serum bicarbonate is 9 mmol/L, and urine ketones are 4+.",
    learningObjectives: [
      { id: "c16-1", text: "Explain autoimmune destruction of pancreatic beta cells by anti-GAD65 and anti-islet cell antibodies.", mastered: false },
      { id: "c16-2", text: "Master the South African STG protocol for DKA fluid resuscitation, potassium replacement, and fixed-rate insulin infusion.", mastered: false },
    ],
    slideSummaries: [
      "DKA criteria: Glucose > 11 mmol/L, venous pH < 7.3 or HCO3 < 15 mmol/L, and ketonaemia > 3.0 mmol/L or ketonuria >= 2+.",
      "Never give insulin bolus in paediatric/adolescent DKA; start insulin only after 1 hour of fluid resuscitation to reduce cerebral oedema risk.",
    ],
    teachingPlan: "1. Trace ketoacidosis pathophysiology (lipolysis -> FFA -> hepatic ketogenesis of beta-hydroxybutyrate & acetoacetate).\n2. Calculate anion gap and Winter's formula.\n3. Drill potassium replacement rules before starting insulin.",
    examPrepStrategy: "High-yield trap: If K+ < 3.5 mmol/L, hold insulin and infuse potassium first to prevent fatal cardiac arrhythmias.",
    ambossPearls: [
      "Switch IV fluids from 0.9% NaCl to 5% or 10% Dextrose once blood glucose drops below 14 mmol/L while continuing insulin infusion.",
    ],
    uctContext: "Align with Groote Schuur Acute DKA Flowsheet and SA STG protocols.",
    createdAt: Date.now() - 86400000 * 2,
  },
  {
    id: "case-uct-sem5-17",
    title: "Case 17: Diabetes Mellitus Type 2 & Metabolic Syndrome",
    blockWeek: "Sem 5 · Case 17",
    systemTag: "digestive",
    courseId: "biomedical",
    termPeriod: "sem5",
    priority: "high",
    patientVignette:
      "A 56-year-old obese female presents for routine review. Fasting plasma glucose is 8.6 mmol/L and HbA1c is 8.9%. She has acanthosis nigricans on her neck. Blood pressure is 144/92 mmHg.",
    learningObjectives: [
      { id: "c17-1", text: "Contrast peripheral insulin resistance and progressive beta-cell exhaustion with Type 1 autoimmune destruction.", mastered: false },
      { id: "c17-2", text: "Prescribe first-line Metformin and understand renal cutoffs (stop if eGFR < 30 mL/min due to lactic acidosis risk).", mastered: false },
    ],
    slideSummaries: [
      "Metformin decreases hepatic gluconeogenesis and increases peripheral insulin sensitivity.",
      "Screen annually for microvascular complications: urine albumin-to-creatinine ratio (ACR), dilated fundoscopy, and monofilament foot testing.",
    ],
    teachingPlan: "1. Review diagnostic criteria (Fasting glucose >= 7.0, Random/OGTT >= 11.1, HbA1c >= 6.5%).\n2. Outline stepwise oral hypoglycaemics (Metformin -> Gliclazide -> SGLT2i/GLP-1 RA -> basal insulin).\n3. Differentiate DKA from Hyperosmolar Hyperglycaemic State (HHS).",
    examPrepStrategy: "UCT exams frequently test HHS management: profound dehydration (deficit 8-10 L), extreme osmolality (>320 mOsm/kg), absence of significant ketoacidosis.",
    ambossPearls: [
      "SGLT2 inhibitors (-gliflozins) confer nephroprotection and reduce heart failure hospitalizations, but carry a risk of euglycaemic DKA.",
    ],
    uctContext: "Primary health care chronic dispensing unit (CDU) management and dietary counseling in high-carbohydrate local staple diets.",
    createdAt: Date.now() - 86400000,
  },
  {
    id: "case-uct-sem5-18",
    title: "Cases 18–22: Intro to Clinical Neurology & Localisation",
    blockWeek: "Sem 5 · Cases 18–22",
    systemTag: "nervous",
    courseId: "biomedical",
    termPeriod: "sem5",
    priority: "high",
    patientVignette:
      "Clinical neurology case series covering neuroanatomy and bedside localisation: upper vs lower motor neuron lesions, cranial nerve palsies (CN III, VI, VII), visual pathway defects, and acute stroke vascular territories (MCA, ACA, PCA, brainstem).",
    learningObjectives: [
      { id: "c18-1", text: "Differentiate Upper Motor Neuron (hyperreflexia, spasticity, Babinski +) from Lower Motor Neuron lesions (wasting, fasciculations, flaccidity).", mastered: false },
      { id: "c18-2", text: "Localize cranial nerve III, IV, and VI palsies and distinguish Bell's palsy (forehead involved) from stroke (forehead spared).", mastered: false },
      { id: "c18-3", text: "Interpret visual field defects (bitemporal hemianopia at chiasm, homonymous hemianopia behind chiasm with macular sparing in PCA stroke).", mastered: false },
    ],
    slideSummaries: [
      "Forehead sparing in facial weakness = Upper Motor Neuron lesion (bilateral cortical innervation to upper face).",
      "Tongue deviates TOWARD the side of a hypoglossal nerve (CN XII) lesion.",
      "Uvula deviates AWAY from the side of a vagus nerve (CN X) lesion.",
    ],
    teachingPlan: "1. Trace corticospinal tract decussation in medullary pyramids.\n2. Practice cranial nerve exam sequence.\n3. Link each case directly to the 3D Brainstem and Cerebrum in the 3D Atlas.",
    examPrepStrategy: "Top UCT OSCE station: Cranial Nerve Examination and cerebellar testing (DANISH: Dysdiadochokinesia, Ataxia, Nystagmus, Intention tremor, Slurred speech, Hypotonia).",
    ambossPearls: [
      "In acute stroke, non-contrast CT head is performed first not to detect ischemia, but to rule out hemorrhage before thrombolysis.",
    ],
    uctContext: "High burden of infectious neuro-pathology in Western Cape hospitals: Tuberculous meningitis, Cryptococcal meningitis, and neurocysticercosis.",
    createdAt: Date.now(),
  },
  {
    id: "case-uct-cardio-1",
    title: "Rheumatic Mitral Stenosis & Valvular Hemodynamics",
    blockWeek: "Cardio Block · Case 02",
    systemTag: "cardiovascular",
    courseId: "badr_clinical",
    termPeriod: "term2",
    priority: "high",
    patientVignette:
      "A 26-year-old woman from Khayelitsha presents to Groote Schuur outpatient clinic with progressive exertional dyspnea, orthopnea, and new-onset palpitations. She recalls untreated sore throats in childhood. Exam reveals a malar flush, tapping apex beat, loud S1, opening snap, and low-pitched rumbling mid-diastolic murmur best heard in left lateral decubitus.",
    learningObjectives: [
      {
        id: "obj-c1-1",
        text: "Explain the Wiggers pressure-volume loop changes and LA-to-LV diastolic pressure gradient in mitral stenosis.",
        mastered: true,
      },
      {
        id: "obj-c1-2",
        text: "Relate posterior Left Atrial enlargement to dysphagia, Ortner syndrome (hoarseness), and atrial fibrillation.",
        mastered: false,
      },
      {
        id: "obj-c1-3",
        text: "Outline secondary prophylaxis (benzathine penicillin G IM every 28 days) per South African STG.",
        mastered: false,
      },
    ],
    slideSummaries: [
      "Group A Strep molecular mimicry (M-protein) -> cross-reactive antibodies -> Aschoff bodies & Anitschkow caterpillar cells.",
      "Closer S2–Opening Snap interval correlates with HIGHER left atrial pressure and MORE severe stenosis.",
      "Dynamic maneuvers: Expiration accentuates left-sided murmurs; tachycardia worsens pulmonary edema by shortening diastole.",
    ],
    teachingPlan:
      "1. Trace normal Wiggers phases & valve timing first (10 min).\n2. Compare stenotic vs. regurgitant volume/pressure loops side-by-side.\n3. Inspect the Heart in the 3D Atlas to visualize why the posterior Left Atrium compresses the esophagus and left recurrent laryngeal nerve.\n4. Lock in SA Rheumatic Fever prophylaxis criteria (Jones Criteria + Benzathine Penicillin).",
    examPrepStrategy:
      "UCT MCQs & OSCE stations frequently test differentiating Mitral Stenosis (opening snap + diastolic rumble) vs. Aortic Regurgitation (early decrescendo blowing murmur + wide pulse pressure) and distinguishing Acute Rheumatic Fever vs. Infective Endocarditis prophylaxis.",
    ambossPearls: [
      "Left atrium is the most posterior cardiac chamber—enlargement compresses esophagus (dysphagia) and trachea/bronchus.",
      "Loop diuretics + rate control (beta-blockers) prolong diastolic filling time; anticoagulate with warfarin (not DOACs) in moderate-severe rheumatic MS with AF.",
    ],
    uctContext:
      "High prevalence of Rheumatic Heart Disease in Western Cape youth; screen every pregnant patient presenting with dyspnea for occult mitral stenosis.",
    createdAt: Date.now() - 86400000 * 3,
  },
  {
    id: "case-uct-pulm-1",
    title: "Pulmonary Tuberculosis & Exudative Pleural Effusion",
    blockWeek: "Respiratory Block · Case 04",
    systemTag: "respiratory",
    courseId: "ihs",
    termPeriod: "midyear_exam",
    priority: "high",
    patientVignette:
      "A 34-year-old man living in Cape Town presents with a 5-week history of productive cough, drenching night sweats, 7 kg weight loss, and right-sided pleuritic chest pain. Exam shows dullness to percussion and absent breath sounds over the right lower zone with stony dullness.",
    learningObjectives: [
      {
        id: "obj-p1-1",
        text: "Apply Light's criteria to separate exudative vs. transudative effusions and interpret pleural ADA levels.",
        mastered: false,
      },
      {
        id: "obj-p1-2",
        text: "Describe Ghon complex vs. reactivation apical posterior segment pathology and caseating granuloma histology.",
        mastered: false,
      },
      {
        id: "obj-p1-3",
        text: "Prescribe standard SA RHZE (2 months) + RH (4 months) therapy with pyridoxine and hepatotoxicity monitoring.",
        mastered: false,
      },
    ],
    slideSummaries: [
      "Exudate if ANY of: Pleural/Serum protein > 0.5, Pleural/Serum LDH > 0.6, or Pleural LDH > 2/3 ULN.",
      "High lymphocyte count + elevated Adenosine Deaminase (ADA > 40 U/L) strongly supports tuberculous pleuritis in SA.",
      "Insert intercostal drain ABOVE the rib (safe triangle) to avoid the neurovascular bundle (VAN) in the inferior costal groove.",
    ],
    teachingPlan:
      "1. Master Light's criteria math first so you never misclassify an effusion.\n2. Contrast primary (middle/lower lobe Ghon focus) vs. secondary reactivation (apical/posterior upper lobes where O2 tension is highest).\n3. Drill RIPE/RHZE side effects: Rifampicin (CYP inducer, orange fluids), Isoniazid (neuropathy—give Vit B6), Pyrazinamide (hyperuricemia/hepatitis), Ethambutol (optic neuritis).",
    examPrepStrategy:
      "In UCT clinical & SA board exams, GeneXpert MTB/RIF Ultra is first-line diagnostic on sputum; never forget HIV co-testing and IRIS timing (start ART within 2 weeks if CD4 < 50, except TB meningitis where ART is delayed).",
    ambossPearls: [
      "TB meningitis is the crucial exception where early ART increases fatal CNS IRIS—delay ART 4–8 weeks and start dexamethasone.",
      "Check baseline LFTs before starting RHZE; stop hepatotoxic drugs if AST/ALT > 3× ULN with symptoms or > 5× ULN asymptomatic.",
    ],
    uctContext:
      "Core Western Cape clinical priority: always assess drug-resistant (MDR/RR-TB) risk on GeneXpert and perform safe thoracocentesis above the 6th–8th rib.",
    createdAt: Date.now() - 86400000 * 2,
  },
  {
    id: "case-uct-renal-1",
    title: "Nephron Transport, Renal Tubular Acidosis & Glomerulonephritis",
    blockWeek: "Renal Block · Case 01",
    systemTag: "renal",
    courseId: "biomedical",
    termPeriod: "term2",
    priority: "high",
    patientVignette:
      "A 29-year-old woman with dry eyes and dry mouth presents with generalized weakness, hypokalemia (K+ 2.8 mmol/L), non-anion-gap metabolic acidosis (HCO3- 14), urine pH 6.4, and recurrent calcium phosphate nephrolithiasis.",
    learningObjectives: [
      {
        id: "obj-r1-1",
        text: "Distinguish Type 1 (Distal), Type 2 (Proximal), and Type 4 (Hypoaldosteronism) RTA by urine pH, serum K+, and etiology.",
        mastered: true,
      },
      {
        id: "obj-r1-2",
        text: "Identify glomerular filtration barrier layers and compare Nephritic vs. Nephrotic syndromes.",
        mastered: false,
      },
      {
        id: "obj-r1-3",
        text: "Calculate serum Anion Gap, Winter's formula expected PaCO2, and Delta-Delta ratio accurately.",
        mastered: false,
      },
    ],
    slideSummaries: [
      "Type 1 Distal RTA: Alpha-intercalated cell H+-ATPase defect -> cannot acidify urine (pH > 5.5), hypokalemia, Ca3(PO4)2 stones.",
      "Type 2 Proximal RTA: Fanconi syndrome HCO3- wasting (PCT) -> urine pH < 5.5 once serum HCO3- drops below threshold.",
      "Type 4 RTA: Aldosterone deficiency/resistance -> HYPERkalemia impairs NH3 synthesis -> acidic urine (pH < 5.5).",
    ],
    teachingPlan:
      "1. Draw a single nephron map (PCT -> TAL -> DCT -> Collecting Duct) and label each transporter + diuretic site.\n2. Inspect the retroperitoneal kidneys, renal vessels, and ureters in the 3D Atlas.\n3. Run 5 quick Winter's formula + Anion Gap practice problems.",
    examPrepStrategy:
      "Test-writers love pairing Sjögren syndrome or amphotericin B with Type 1 RTA, and diabetic nephropathy/ACEi/spironolactone with Type 4 RTA (the ONLY hyperkalemic RTA).",
    ambossPearls: [
      "Calcium phosphate precipitates in alkaline urine (Type 1 RTA + hypercalciuria from bone buffering).",
      "Always check albumin when calculating Anion Gap: corrected AG = AG + 2.5 × (4.0 − albumin g/dL).",
    ],
    uctContext:
      "Remember SI units used in NHLS Groote Schuur lab reports (mmol/L for electrolytes/glucose, µmol/L for creatinine).",
    createdAt: Date.now() - 86400000,
  },
  {
    id: "case-uct-neuro-1",
    title: "Cerebral Vascular Territories & Posterior Fossa Syndromes",
    blockWeek: "Neuroscience Block · Case 03",
    systemTag: "nervous",
    courseId: "biomedical",
    termPeriod: "term3",
    priority: "medium",
    patientVignette:
      "A 62-year-old man with uncontrolled hypertension arrives 90 minutes after sudden onset right-sided facial and arm weakness with non-fluent expressive aphasia. Non-contrast CT head excludes hemorrhage.",
    learningObjectives: [
      {
        id: "obj-n1-1",
        text: "Localize ACA, MCA, PCA, and vertebrobasilar strokes using motor/sensory homunculus & visual deficits.",
        mastered: false,
      },
      {
        id: "obj-n1-2",
        text: "Differentiate Broca (inferior frontal) vs. Wernicke (superior temporal) aphasia and cerebellar ipsilateral ataxia.",
        mastered: false,
      },
    ],
    slideSummaries: [
      "Left MCA superior division -> Broca aphasia + contralateral face/arm UMN weakness; inferior division -> Wernicke aphasia + right homonymous hemianopia.",
      "Non-contrast CT head is ALWAYS the urgent first imaging test to rule out intracranial hemorrhage before thrombolysis.",
      "Cerebellar hemisphere lesions produce IPSILATERAL ataxia because cerebellar pathways double-decussate.",
    ],
    teachingPlan:
      "1. Map cortical homunculus (ACA = leg/foot; MCA = face/arm/speech; PCA = contralateral hemianopia with macular sparing).\n2. Inspect Cerebrum, Cerebellum & Spinal Cord in 3D Atlas.\n3. Memorize alteplase (< 4.5h) vs. mechanical thrombectomy (< 24h large vessel) inclusion criteria & BP thresholds.",
    examPrepStrategy:
      "Compare Wallenberg (Lateral Medullary, PICA) syndrome—ipsilateral Horner + facial pain/temp loss + dysphagia/hoarseness + contralateral body pain/temp loss—against medial medullary syndrome.",
    ambossPearls: [
      "Before tPA/alteplase, BP must be < 185/110 mmHg (use IV labetalol or nicardipine); if NOT thrombolysing, allow permissive hypertension up to 220/120 mmHg.",
      "Conus medullaris ends at L1–L2; always perform lumbar puncture at L3–L4 or L4–L5.",
    ],
    uctContext:
      "Check Groote Schuur acute stroke unit thrombolysis window checklist & exclude hypoglycemia (fingerprick glucose first!) before CT.",
    createdAt: Date.now() - 3600000 * 12,
  },
  {
    id: "case-uct-fmed-1",
    title: "Uncontrolled Hypertension & 3-Stage CHC Adherence Consult",
    blockWeek: "Family Medicine · Term 3 Case",
    systemTag: "cardiovascular",
    courseId: "badr_family",
    termPeriod: "term3",
    priority: "high",
    patientVignette:
      "A 54-year-old domestic worker at Mitchells Plain CHC presents with BP 168/98 mmHg. She stopped enalapril 2 months ago due to a persistent dry nocturnal cough and cannot afford extra minibus taxi fares outside her Chronic Dispensing Unit club dates.",
    learningObjectives: [
      {
        id: "obj-fm-1",
        text: "Apply the UCT 3-Stage Assessment (Clinical, Individual ICE, Contextual barriers) to chronic NCD care.",
        mastered: false,
      },
      {
        id: "obj-fm-2",
        text: "Substitute enalapril with an ARB or CCB/thiazide per South African PHC STG/EML and screen for end-organ damage.",
        mastered: false,
      },
    ],
    slideSummaries: [
      "Bradykinin accumulation causes ACEi dry cough (~10–15%); switch to losartan or amlodipine + hydrochlorothiazide.",
      "Contextual barriers (clinic queues, transport costs, shift work) account for >50% of chronic non-adherence.",
    ],
    teachingPlan:
      "1. Screen target-organ damage (ECG LVH, urine dipstick/eGFR, fundoscopy).\n2. Practice empathetic OARS motivational interviewing without lecturing.\n3. Arrange CCMDD / Chronic Club parcel alignment.",
    examPrepStrategy:
      "UCT Final OSCE Family Medicine stations award over 40% of marks to Individual ICE + Contextual structural exploration.",
    ambossPearls: [
      "ACE inhibitors and ARBs are teratogenic (contraindicated in pregnancy—use methyldopa, nifedipine, or labetalol).",
    ],
    uctContext:
      "Integrate Western Cape CCMDD/Chronic Dispensing Unit & bilingual isiXhosa/Afrikaans adherence check.",
    createdAt: Date.now() - 3600000 * 6,
  },
];

export const INITIAL_NOTEBOOK_SOURCES: NotebookSource[] = [
  {
    id: "src-cardio-1",
    title: "UCT Cardio Lecture 04 — Cardiac Cycle, Murmurs & RHD",
    kind: "lecture_notes",
    systemTag: "cardiovascular",
    selected: true,
    addedAt: Date.now() - 86400000,
    content: `Wiggers Diagram & Cardiac Cycle Phases:
- Isovolumetric contraction: Mitral & tricuspid valves close (S1) at start of ventricular systole; aortic/pulmonic valves not yet open.
- Rapid ejection: LV pressure exceeds aortic pressure (~80 mmHg); aortic valve opens.
- Isovolumetric relaxation: Aortic & pulmonic valves close (S2); physiological splitting widens on inspiration (delayed pulmonic closure due to increased venous return to RV).
- Rapid ventricular filling (S3): Volume overload (CHF, MR) or high-output states; normal in young athletes/pregnancy.
- Atrial kick (S4): Stiff, non-compliant ventricle (LVH from hypertension or aortic stenosis).

Murmur Maneuvers & UCT RHD Focus:
- Rheumatic Mitral Stenosis: Loud S1, opening snap after S2 (shorter S2–OS = more severe), mid-diastolic rumble at apex in left lateral decubitus.
- Inspiration increases right-sided murmurs (Carvallo sign: tricuspid regurgitation, pulmonic stenosis).
- Valsalva / Standing (decreased preload): softens most murmurs EXCEPT HOCM and MVP (click moves earlier, murmur lengthens).
- Handgrip (increased afterload): accentuates MR, AR, VSD; softens AS and HOCM.`,
  },
  {
    id: "src-renal-1",
    title: "UCT Renal Physiology — Nephron Segments, RTA & SI Labs",
    kind: "lecture_notes",
    systemTag: "renal",
    selected: true,
    addedAt: Date.now() - 43200000,
    content: `Nephron Segment Highlights:
- Proximal Convoluted Tubule (PCT): Reabsorbs ~65% of filtered Na+/H2O, 100% of glucose/amino acids, and ~85% of HCO3- via carbonic anhydrase. Site of Type 2 (Proximal) RTA (Fanconi syndrome).
- Thick Ascending Limb (TAL): NKCC2 cotransporter (inhibited by loop diuretics like furosemide); impermeable to water; creates corticopapillary osmotic gradient and drives paracellular Ca2+/Mg2+ reabsorption.
- Distal Convoluted Tubule (DCT): NCC cotransporter (thiazides); PTH-regulated Ca2+ reabsorption.
- Collecting Duct: Principal cells (ENaC Na+ reabsorption, K+ secretion, ADH-mediated AQP2 insertion) and Alpha-intercalated cells (H+ ATPase secretion; impaired in Type 1 Distal RTA with urine pH > 5.5 and calcium phosphate stones).`,
  },
];

export const STARTER_PROMPTS = [
  {
    id: "nb-synth",
    title: "Synthesize my slides into an AMBOSS briefing",
    subtitle: "Mechanisms, SA/UCT context & exam traps",
    mode: "synthesis" as TutorMode,
    prompt:
      "Using my selected notebook sources, give me an AMBOSS-grade clinical synthesis connecting core pathophysiology, South African/UCT clinical relevance, and a high-yield comparison table.",
  },
  {
    id: "nb-socratic",
    title: "Coach me like a ward registrar",
    subtitle: "Step-by-step Socratic bedside reasoning",
    mode: "socratic" as TutorMode,
    prompt:
      "Walk me through one realistic Groote Schuur clinical scenario based on my active notes, asking me one guiding question at a time so I reason through it myself.",
  },
  {
    id: "nb-vignette",
    title: "Drill a high-yield MCQ vignette",
    subtitle: "Single-best-answer practice",
    mode: "drill" as TutorMode,
    prompt:
      "Create one realistic board/UCT-style clinical vignette testing concepts from my active notebook sources and wait for my answer.",
  },
  {
    id: "nb-plan",
    title: "Guide my next study move across Meridian",
    subtitle: "Audits due cards, weak spots & exams, then routes me",
    mode: "planner" as TutorMode,
    prompt:
      "Review my current due flashcards, weak spots, open case objectives, upcoming exams, and active sources across Meridian Med. Tell me the single highest-yield sequence to tackle right now and give me direct launch buttons to jump straight to the right tools or 3D anatomy structures.",
  },
];

function addDaysIso(daysFromNow: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysFromNow);
  return d.toISOString().split("T")[0];
}

export const INITIAL_EXAMS: ExamMilestone[] = [
  {
    id: "exam-cardio-block",
    name: "UCT Cardiopulmonary & Renal Block Assessment",
    date: addDaysIso(14),
    track: "uct_preclin",
  },
  {
    id: "exam-badr-osce",
    name: "BaDR OSCE & Clinical Languages Station",
    date: addDaysIso(24),
    track: "uct_clinical",
  },
  {
    id: "exam-im-osce",
    name: "Internal Medicine Ward OSCE (GSH)",
    date: addDaysIso(38),
    track: "uct_clinical",
  },
];

export const INITIAL_STUDY_TASKS: StudyTask[] = [
  {
    id: "task-1",
    title: "Review Rheumatic Mitral Stenosis & Wiggers phases (Case 02)",
    category: "lecture_review",
    dayLabel: "Today",
    suggestedTime: "16:30",
    durationMinutes: 35,
    completed: true,
    gentleTip:
      "Draw the preload arrow for Valsalva vs. Handgrip and review SA benzathine penicillin prophylaxis.",
  },
  {
    id: "task-2",
    title: "Inspect Heart chambers & posterior LA relations in Gray's 3D Atlas",
    category: "anatomy_lab",
    dayLabel: "Today",
    suggestedTime: "17:15",
    durationMinutes: 20,
    completed: false,
    gentleTip:
      "Use Cross-Section Sagittal Cut or Dissection Depth to see posterior LA & esophagus.",
  },
  {
    id: "task-3",
    title: "Explore Renal & Portal vascular layers in 3D Anatomy Atlas",
    category: "anatomy_lab",
    dayLabel: "Today",
    suggestedTime: "17:45",
    durationMinutes: 25,
    completed: false,
    gentleTip:
      "Isolate the Renal and Cardiovascular layers or enable Cross-Section mode to trace the renal hilum (V-A-P).",
  },
  {
    id: "task-4",
    title: "BaDR isiXhosa & Afrikaans TB/Pain roleplay + 15 Recall cards",
    category: "recall",
    dayLabel: "Today",
    suggestedTime: "19:30",
    durationMinutes: 20,
    completed: false,
    gentleTip: "Keep it conversational and finish with a round of Ward Diagnosis Blitz to unwind.",
  },
];

export const INITIAL_DECKS: FlashcardDeck[] = [
  {
    id: "deck-acid-base",
    title: "Acid-Base & Renal Physiology (SI Units)",
    specialty: "Nephrology",
    createdAt: Date.now() - 86400000 * 2,
    cards: [
      {
        id: "card-ab-1",
        front:
          "A patient has pH 7.26, PaCO2 24 mmHg (3.2 kPa), HCO3- 10 mmol/L, Na+ 138, Cl- 102. What is the primary disorder and expected Winter's formula PaCO2?",
        back: "High-anion-gap metabolic acidosis (AG = 26) with appropriate respiratory compensation. Expected PaCO2 = (1.5 × 10) + 8 ± 2 = 21–25 mmHg.",
        clinicalPearl:
          "Check the delta-delta ratio whenever AG is elevated so you don't miss a second mixed acid-base disorder.",
        highYieldTag: "Calculations",
        intervalDays: 1,
        easeFactor: 2.5,
        reviews: 0,
        nextReviewAt: Date.now(),
      },
      {
        id: "card-ab-2",
        front:
          "Which Renal Tubular Acidosis presents with hypokalemia, urine pH > 5.5, and calcium phosphate kidney stones?",
        back: "Type 1 (Distal) RTA — impaired H+ secretion by alpha-intercalated cells in the collecting duct.",
        clinicalPearl:
          "Commonly linked to Sjögren syndrome, SLE, and amphotericin B.",
        highYieldTag: "Pathophysiology",
        intervalDays: 1,
        easeFactor: 2.5,
        reviews: 0,
        nextReviewAt: Date.now(),
      },
    ],
  },
  {
    id: "deck-cardio-murmurs",
    title: "Valvular Heart Disease & RHD (UCT Clinical)",
    specialty: "Cardiology",
    createdAt: Date.now() - 86400000,
    cards: [
      {
        id: "card-cm-1",
        front:
          "How do Valsalva and standing affect HOCM vs. Aortic Stenosis murmurs?",
        back: "Both lower preload. In HOCM, smaller LV volume worsens outflow obstruction so the murmur INCREASES; in AS, less flow crosses the valve so it DECREASES.",
        clinicalPearl:
          "Handgrip increases afterload, softening HOCM/AS while accentuating MR, AR, and VSD.",
        highYieldTag: "Physical Exam",
        intervalDays: 1,
        easeFactor: 2.5,
        reviews: 0,
        nextReviewAt: Date.now(),
      },
      {
        id: "card-cm-2",
        front:
          "What murmur and auscultatory finding characterizes Rheumatic Mitral Stenosis, and what determines severity on exam?",
        back: "Loud S1, opening snap after S2, and low-pitched rumbling mid-diastolic murmur at the apex (left lateral decubitus). A SHORTER S2–Opening Snap interval indicates higher LA pressure and MORE severe stenosis.",
        clinicalPearl:
          "SA STG secondary prophylaxis: IM benzathine penicillin G every 28 days.",
        highYieldTag: "SA / UCT High-Yield",
        intervalDays: 1,
        easeFactor: 2.5,
        reviews: 0,
        nextReviewAt: Date.now(),
      },
    ],
  },
];
