export type SaLexiconCategory =
  | "ward_systems"
  | "maternal_paeds"
  | "hiv_tb_public"
  | "acute_prescribing";

export interface SaLexiconEntry {
  term: string;
  expansion: string;
  category: SaLexiconCategory;
  context: string;
  wardTip: string;
}

export const SA_LEXICON_CATEGORIES: Array<{
  id: SaLexiconCategory;
  label: string;
}> = [
  { id: "ward_systems", label: "Ward, Referrals & Admin" },
  { id: "maternal_paeds", label: "Obs/Gynae & Paeds (IMCI)" },
  { id: "hiv_tb_public", label: "HIV, TB & Public Health" },
  { id: "acute_prescribing", label: "Prescribing, Labs & Emergency" },
];

export const SA_CLINICAL_LEXICON: SaLexiconEntry[] = [
  {
    term: "TTO",
    expansion: "To Take Out (Discharge Medication)",
    category: "ward_systems",
    context: "Standard South African hospital script given upon ward discharge.",
    wardTip: "Verify allergies, renal dose, and exact days' supply before getting the MO to countersign the pink TTO chart.",
  },
  {
    term: "RHT",
    expansion: "Refusal of Hospital Treatment",
    category: "ward_systems",
    context: "Signed medico-legal indemnity form when a capacitated adult leaves against medical advice.",
    wardTip: "Document capacity (understands risks/alternatives), inform patient clearly, witness signature, and give safety-net return advice.",
  },
  {
    term: "RtHB / RTHC",
    expansion: "Road to Health Booklet (Child Health Card)",
    category: "maternal_paeds",
    context: "Parent-held SA NDoH record tracking birth details, EPI vaccines, growth centiles, deworming, and HIV/TB exposure.",
    wardTip: "Ask for the green/pink booklet at every single paediatric encounter—check weight-for-age Z-score and Vitamin A/EPI dates.",
  },
  {
    term: "WBOT",
    expansion: "Ward-Based Outreach Team",
    category: "hiv_tb_public",
    context: "PHC re-engineering team of Community Health Workers led by a professional nurse serving municipal wards.",
    wardTip: "Use WBOTs for TB tracing, post-natal home visits, adherence checks, and linkage back to CHC care.",
  },
  {
    term: "CHC / MOU",
    expansion: "Community Health Centre / Midwife Obstetric Unit",
    category: "ward_systems",
    context: "24-hour District level PHC hub providing emergency stabilisation and low-risk deliveries.",
    wardTip: "Know your referral ladder: Clinic/PHC -> CHC/MOU -> District Hospital -> Regional -> Tertiary (e.g. Groote Schuur / Tygerberg).",
  },
  {
    term: "Ideal Clinic",
    expansion: "NDoH Ideal Clinic Realisation & Maintenance Framework",
    category: "hiv_tb_public",
    context: "National quality benchmark covering waiting times, STG adherence, stock availability, and IPC.",
    wardTip: "IHS MCQ favorite: integrates vertical HIV/TB/chronic care into a single 'single-queue' streamlined PHC service.",
  },
  {
    term: "CCMDD",
    expansion: "Central Chronic Medicines Dispensing and Distribution",
    category: "hiv_tb_public",
    context: "NDoH pick-up point programme allowing stable chronic & ART patients to collect pre-packed meds outside busy clinics.",
    wardTip: "Patients on TLD with suppressed VL (<50 copies/mL) or stable HTN/DM qualify for 2–6 monthly CCMDD pickups.",
  },
  {
    term: "BIBA",
    expansion: "Brought In By Ambulance",
    category: "acute_prescribing",
    context: "EMS/Metro EMS handover shorthand in EC resuscitation bays.",
    wardTip: "Always grab the EMS PRF (Patient Report Form) before paramedics leave—vital for time-of-injury and pre-hospital vitals.",
  },
  {
    term: "BIBP / BIBF",
    expansion: "Brought In By Police / Brought In By Family",
    category: "ward_systems",
    context: "Emergency Centre triage arrival documentation for involuntary MHCA or unaccompanied trauma cases.",
    wardTip: "For MHCA admissions under SAPS escort, complete Form MHCA 01/04/05 promptly within statutory timeframes.",
  },
  {
    term: "NVD",
    expansion: "Normal Vaginal Delivery",
    category: "maternal_paeds",
    context: "Standard obstetrics abbreviation on maternity case records and antenatal cards.",
    wardTip: "Contrast with AVD (Assisted Vaginal Delivery — vacuum/forceps) and EMCS / ELCS (Emergency / Elective Caesarean Section).",
  },
  {
    term: "VBAC / TOLAC",
    expansion: "Vaginal Birth After Caesarean / Trial of Labour After Caesarean",
    category: "maternal_paeds",
    context: "Delivery planning in mothers with 1 previous uncomplicated lower-segment C-section.",
    wardTip: "Requires continuous CTG monitoring and immediate theatre access in case of uterine scar dehiscence/rupture.",
  },
  {
    term: "MCR",
    expansion: "Maternity Case Record",
    category: "maternal_paeds",
    context: "National green antenatal-to-postnatal patient-held record used across SA clinics and hospitals.",
    wardTip: "Always check booking bloods: Rh, Hb, RPR (syphilis), HIV ELISA/rapid, and SFH growth plotted on the MCR graph.",
  },
  {
    term: "BANC Plus",
    expansion: "Basic Antenatal Care Plus",
    category: "maternal_paeds",
    context: "SA NDoH 8-contact antenatal care schedule aimed at detecting pre-eclampsia and stillbirth risks late in 3rd trimester.",
    wardTip: "Contacts cluster at 20, 26, 30, 34, 36, 38, and 40 weeks—high-yield SA obstetrics & IHS question.",
  },
  {
    term: "KMC",
    expansion: "Kangaroo Mother Care",
    category: "maternal_paeds",
    context: "Continuous skin-to-skin thermal care and exclusive breastfeeding for stable LBW/preterm neonates.",
    wardTip: "Drastically reduces neonatal hypothermia, hypoglycaemia, apnoea, and nosocomial sepsis in SA nurseries.",
  },
  {
    term: "IMCI",
    expansion: "Integrated Management of Childhood Illness",
    category: "maternal_paeds",
    context: "WHO/SA NDoH syndromic algorithmic chart book for under-5 children in primary clinics.",
    wardTip: "Red = urgent hospital referral after first pre-referral dose; Yellow = treat at PHC + follow-up; Green = home care.",
  },
  {
    term: "SAM / MAM",
    expansion: "Severe Acute Malnutrition / Moderate Acute Malnutrition",
    category: "maternal_paeds",
    context: "Defined by WHZ <-3 SD, MUAC <11.5 cm, or bilateral nutritional pitting oedema.",
    wardTip: "Stabilise with F-75 first (never high-protein/high-iron early), cautious IV fluids ONLY if shocked, and check BM frequently.",
  },
  {
    term: "TLD",
    expansion: "Tenofovir (TDF) + Lamivudine (3TC) + Dolutegravir (DTG)",
    category: "hiv_tb_public",
    context: "First-line fixed-dose once-daily adult/adolescent ART regimen in the SA NDoH ART Guidelines.",
    wardTip: "Remember to double DTG dose (extra 50 mg BD) when co-administered with Rifampicin for active TB.",
  },
  {
    term: "VTP (PMTCT)",
    expansion: "Vertical Transmission Prevention (formerly Prevention of Mother-to-Child Transmission)",
    category: "hiv_tb_public",
    context: "SA NDoH protocol covering maternal ART, viral load monitoring at delivery, and infant NVP/AZT + birth HIV PCR.",
    wardTip: "High-risk infant (maternal VL >1000 copies/mL or <12 weeks ART) gets dual prophylaxis (NVP + AZT) pending PCR results.",
  },
  {
    term: "LTFU",
    expansion: "Lost to Follow-Up",
    category: "hiv_tb_public",
    context: "Patients who miss scheduled HIV/TB clinic visits for >90 days (HIV) or >2 months (TB).",
    wardTip: "Restarting ART after LTFU requires repeating baseline Cr/CrCl, Hep B sAg, and re-screening for TB/cryptococcal meningitis.",
  },
  {
    term: "GXP / Xpert Ultra",
    expansion: "GeneXpert MTB/RIF Ultra Assay",
    category: "hiv_tb_public",
    context: "Rapid NHLS nucleic acid amplification sputum/CSF test detecting Mycobacterium tuberculosis and Rifampicin resistance.",
    wardTip: "'Trace call' on Ultra in an HIV+ patient or child counts as a positive microbiological result under SA TB guidelines.",
  },
  {
    term: "RHZE / RH",
    expansion: "Rifampicin, Isoniazid, Pyrazinamide, Ethambutol / Rifampicin + Isoniazid",
    category: "hiv_tb_public",
    context: "Fixed-dose combination drugs for drug-sensitive TB (2 months intensive RHZE, 4 months continuation RH).",
    wardTip: "Always co-prescribe Pyridoxine 25 mg OD to prevent INH peripheral neuropathy; watch for DILI (ALT >3–5x ULN).",
  },
  {
    term: "MDR / XDR-TB",
    expansion: "Multidrug-Resistant TB (Rif + INH) / Extensively Drug-Resistant TB",
    category: "hiv_tb_public",
    context: "Managed under SA short all-oral BPaL-L / Bedaquiline regimens via specialised TB units.",
    wardTip: "Monitor baseline & monthly QTc (Bedaquiline, Clofazimine, Levofloxacin) and FBC (Linezolid myelosuppression).",
  },
  {
    term: "NMC",
    expansion: "Notifiable Medical Condition",
    category: "hiv_tb_public",
    context: "Legally reportable diagnoses under the National Health Act (Category 1 immediate/24h e.g. cholera, rabies, viral haemorrhagic fever, measles; Category 2 7d e.g. TB).",
    wardTip: "Category 1 NMCs require telephonic notification + NMC Surveillance App/form submission even on suspicion.",
  },
  {
    term: "STG / EML",
    expansion: "Standard Treatment Guidelines & Essential Medicines List",
    category: "acute_prescribing",
    context: "Official South African NDoH clinical prescribing authority (PHC, Hospital Adult, Hospital Paeds editions).",
    wardTip: "In SA ward rounds & exams, STG/EML recommendations supersede overseas guidelines when resources or local resistance differ.",
  },
  {
    term: "NHLS TrakCare",
    expansion: "National Health Laboratory Service Lab Results Portal",
    category: "acute_prescribing",
    context: "Public sector laboratory portal displaying SI units across clinics and teaching hospitals.",
    wardTip: "Always check sample collection time—haemolysed K+ in blood gases or delayed tubes can mimic false hyperkalaemia.",
  },
  {
    term: "MOPD / SOPD",
    expansion: "Medical / Surgical Outpatient Department",
    category: "ward_systems",
    context: "Specialist clinic follow-up booking on hospital discharge summaries.",
    wardTip: "Specify date, pending NHLS results to review, and red-flag return criteria on the MOPD/SOPD referral letter.",
  },
  {
    term: "NOF / ITS / IMN",
    expansion: "Neck of Femur Fracture / Intertrochanteric Screw / Intramedullary Nail",
    category: "ward_systems",
    context: "Common Orthopaedic trauma ward-round shorthand in SA EC & Ortho clinics.",
    wardTip: "Check distal neurovascular status before and after splinting + start LMWH (Enoxaparin) DVT prophylaxis unless pre-op hold.",
  },
  {
    term: "STAT / PRN / BD / TDS / QID",
    expansion: "Immediately / As Needed / Twice Daily / 3x Daily / 4x Daily",
    category: "acute_prescribing",
    context: "Standard inpatient medication chart (JAC / paper script) dosing abbreviations.",
    wardTip: "Avoid ambiguous 'U' (write 'units' for insulin) and 'QD/OD' in handwritten scripts to prevent 10x dosing errors.",
  },
  {
    term: "SATS",
    expansion: "South African Triage Scale",
    category: "acute_prescribing",
    context: "Red (immediate), Orange (very urgent <10m), Yellow (urgent <60m), Green (non-urgent) based on TEWS + discriminators.",
    wardTip: "TEWS uses Mobility, RR, HR, SBP, Temp, AVPU, and Trauma—a single red discriminator overrides a low TEWS score.",
  },
  {
    term: "MHCA 01 / 04 / 05",
    expansion: "Mental Health Care Act Forms (72-Hour Assessment / Involuntary Care)",
    category: "ward_systems",
    context: "Statutory forms under SA Mental Health Care Act 17 of 2002 for assisted/involuntary psychiatric admission.",
    wardTip: "Medical exclusion (delirium, sepsis, hypoglycaemia, substance intoxication) MUST be documented before psychiatric transfer.",
  },
  {
    term: "HGT / BM",
    expansion: "Haemoglucotest / Bedside Blood Glucose Fingerprick",
    category: "acute_prescribing",
    context: "Bedside capillary glucose measurement in mmol/L (SA SI units).",
    wardTip: "Check HGT immediately in every seizing, confused, drowsy, intoxicated, or neonatal patient ('Don't ever forget glucose').",
  },
  {
    term: "NBM / NPO",
    expansion: "Nil By Mouth / Nil Per Os",
    category: "acute_prescribing",
    context: "Pre-operative fasting or bowel rest instruction.",
    wardTip: "Always chart maintenance IV fluids and withhold oral hypoglycaemics when putting a patient NBM.",
  },
];
