import type { BodySystemId } from "../types";

export type GraysRegionId =
  | "all"
  | "head_neck"
  | "thorax"
  | "abdomen"
  | "pelvis"
  | "upper_limb"
  | "lower_limb"
  | "back";

export type CameraPreset =
  | "anterior"
  | "lateral"
  | "posterior"
  | "head_neck"
  | "thorax"
  | "abdomen"
  | "pelvis"
  | "perineum"
  | "upper_limb"
  | "lower_limb";

export interface AnatomicalStructureInfo {
  id: string;
  name: string;
  pinLabel: string;
  system: Exclude<BodySystemId, "all">;
  systemLabel: string;
  graysRegion: Exclude<GraysRegionId, "all">;
  graysChapter: string;
  surfaceAnatomy: string;
  relations: string;
  bloodSupply: string;
  clinicalPearl: string;
  dangerZone?: string;
  anchor: [number, number, number];
}

export interface DissectionPrepResult {
  title: string;
  graysCorrelation?: string;
  specimenFocus?: string;
  surfaceLandmarks: string[];
  dissectionLayers: string[];
  neurovascularDangers: string[];
  matchedAtlasIds: string[];
  spotterQuestions: Array<{
    prompt: string;
    options: string[];
    correctIndex: number;
    explanation: string;
  }>;
}

export const GRAYS_REGIONS: Array<{
  id: GraysRegionId;
  label: string;
  chapter: string;
  camera: CameraPreset;
}> = [
  { id: "all", label: "Full Body", chapter: "All Regions", camera: "anterior" },
  { id: "head_neck", label: "Head & Neck", chapter: "Ch. 8", camera: "head_neck" },
  { id: "thorax", label: "Thorax", chapter: "Ch. 3", camera: "thorax" },
  { id: "abdomen", label: "Abdomen", chapter: "Ch. 4", camera: "abdomen" },
  { id: "pelvis", label: "Pelvis", chapter: "Ch. 5", camera: "pelvis" },
  { id: "upper_limb", label: "Upper Limb", chapter: "Ch. 7", camera: "upper_limb" },
  { id: "lower_limb", label: "Lower Limb", chapter: "Ch. 6", camera: "lower_limb" },
  { id: "back", label: "Back & Spine", chapter: "Ch. 2", camera: "posterior" },
];

export const GRAYS_PRACTICAL_PRESETS: Array<{
  id: string;
  label: string;
  region: GraysRegionId;
  prompt: string;
}> = [
  {
    id: "chest_drain_van",
    label: "Ch.3 Safe Triangle & Intercostal VAN",
    region: "thorax",
    prompt:
      "Gray's Anatomy for Students Ch. 3 Thorax: Intercostal space musculature, subcostal groove neurovascular bundle ordering (Vein-Artery-Nerve superior to inferior), Safe Triangle chest drain placement above rib 5/6.",
  },
  {
    id: "cardiac_valves_cond",
    label: "Ch.3 Cardiac Valves & Conduction",
    region: "thorax",
    prompt:
      "Gray's Anatomy for Students Ch. 3 Thorax: Auscultation sites vs anatomical valve positions (Aortic 2nd RICS, Pulmonary 2nd LICS, Tricuspid 4th-5th LICS, Mitral 5th ICS MCL), fibrous skeleton, SA/AV nodes & Bundle of His.",
  },
  {
    id: "circle_of_willis",
    label: "Ch.8 Circle of Willis & Dural Sinuses",
    region: "head_neck",
    prompt:
      "Gray's Anatomy for Students Ch. 8 Head & Neck: Cerebral arterial circle (ICA, ACA, ACom, MCA, PCom, PCA, Basilar), dural reflections (falx cerebri, tentorium cerebelli) & superior sagittal/transverse venous sinuses.",
  },
  {
    id: "brachial_plexus_arm",
    label: "Ch.7 Brachial Plexus & Upper Limb",
    region: "upper_limb",
    prompt:
      "Gray's Anatomy for Students Ch. 7 Upper Limb: Roots C5-T1 between scalenes, trunks posterior to clavicle, cords around axillary artery, Axillary nerve (surgical neck), Radial nerve (radial groove), Median & Ulnar palsies.",
  },
  {
    id: "femoral_sciatic_leg",
    label: "Ch.6 Femoral Triangle & Sciatic Nerve",
    region: "lower_limb",
    prompt:
      "Gray's Anatomy for Students Ch. 6 Lower Limb: Femoral triangle borders (inguinal ligament, sartorius, adductor longus), NAVEL lateral-to-medial neurovascular arrangement, femoral sheath, sciatic nerve course & common fibular palsy at fibular neck.",
  },
  {
    id: "portal_triad_celiac",
    label: "Ch.4 Portal Triad & Celiac Trunk",
    region: "abdomen",
    prompt:
      "Gray's Anatomy for Students Ch. 4 Abdomen: Hepatoduodenal ligament (Portal Vein posterior, Hepatic Artery Proper anterior-left, Common Bile Duct anterior-right), Epiploic foramen of Winslow, Pringle maneuver, Celiac trifurcation.",
  },
  {
    id: "ureter_pelvis",
    label: "Ch.5 Pelvic Floor & Ureter Crossings",
    region: "pelvis",
    prompt:
      "Gray's Anatomy for Students Ch. 5 Pelvis & Perineum: Levator ani pelvic diaphragm, ureteric constrictions, uterine artery/vas deferens crossing ureter ('water under bridge'), obturator neurovascular canal.",
  },
  {
    id: "female_pelvis_perineum",
    label: "Ch.5 Female Genitalia & Perineum",
    region: "pelvis",
    prompt:
      "Gray's Anatomy for Students Ch. 5 Pelvis & Perineum: Anteverted uterus, Fallopian tubes, ovaries & suspensory ligaments, broad/round/uterosacral ligaments, vaginal fornices & Pouch of Douglas, plus vulva (mons pubis, labia majora/minora, clitoral body/glans/crura, vestibular bulbs, Bartholin glands, perineal body) and pudendal neurovascular supply.",
  },
];

export const STRUCTURE_CATALOG: Record<string, AnatomicalStructureInfo> = {
  // NERVOUS SYSTEM
  cerebrum: {
    id: "cerebrum",
    name: "Cerebral Hemispheres (Gyri, Sulci & Lobes)",
    pinLabel: "Cerebrum",
    system: "nervous",
    systemLabel: "Nervous System",
    graysRegion: "head_neck",
    graysChapter: "Gray's Ch. 8 · Head & Neck",
    surfaceAnatomy:
      "Frontal, parietal, temporal & occipital lobes fill the cranial vault above the tentorium cerebelli; central sulcus divides motor & sensory strips.",
    relations:
      "Occupies anterior & middle cranial fossae; separated in midline by longitudinal fissure & falx cerebri.",
    bloodSupply:
      "Circle of Willis: ACA (medial leg/foot), MCA (lateral face/arm/speech), PCA (occipital visual cortex).",
    clinicalPearl:
      "In the Clinic: Non-contrast CT head is mandatory first in acute stroke to exclude hemorrhage before thrombolysis; pterion trauma tears middle meningeal artery (epidural hematoma).",
    anchor: [0.1, 2.22, 0.04],
  },
  circle_of_willis: {
    id: "circle_of_willis",
    name: "Circle of Willis & Dural Venous Sinuses",
    pinLabel: "Circle of Willis",
    system: "nervous",
    systemLabel: "Nervous System",
    graysRegion: "head_neck",
    graysChapter: "Gray's Ch. 8 · Head & Neck",
    surfaceAnatomy:
      "Encircles optic chiasm & pituitary stalk in interpeduncular cistern; superior sagittal sinus tracks the midline sagittal suture.",
    relations:
      "Anastomosis between bilateral Internal Carotid & Vertebrobasilar systems at skull base; dural sinuses drain to Internal Jugular Vein.",
    bloodSupply:
      "Anterior (ICA -> ACA, MCA, ACom) linked via PCom to Posterior (Basilar -> PCA).",
    clinicalPearl:
      "In the Clinic: ACom/PCom berry aneurysm rupture causes subarachnoid hemorrhage ('thunderclap headache'); PCom aneurysm compresses CN III (blown pupil, down-and-out eye).",
    anchor: [0.0, 2.08, 0.05],
  },
  cerebellum: {
    id: "cerebellum",
    name: "Cerebellum, Vermis & Folia",
    pinLabel: "Cerebellum",
    system: "nervous",
    systemLabel: "Nervous System",
    graysRegion: "head_neck",
    graysChapter: "Gray's Ch. 8 · Head & Neck",
    surfaceAnatomy:
      "Posterior cranial fossa inferior to external occipital protuberance (inion) and superior nuchal line.",
    relations:
      "Posterior to pons and 4th ventricle, tucked beneath tentorium cerebelli.",
    bloodSupply: "SCA, AICA, and PICA (vertebrobasilar system).",
    clinicalPearl:
      "In the Clinic: Double-decussating tracts mean cerebellar hemisphere lesions produce IPSILATERAL ataxia & dysmetria.",
    anchor: [0.07, 1.98, -0.14],
  },
  brainstem_cord: {
    id: "brainstem_cord",
    name: "Brainstem, Spinal Cord, Phrenic & Vagus Nerves",
    pinLabel: "Spinal Cord",
    system: "nervous",
    systemLabel: "Nervous System",
    graysRegion: "back",
    graysChapter: "Gray's Ch. 2 · Back & Ch. 3",
    surfaceAnatomy:
      "Conus medullaris terminates at L1–L2 (adults); dural sac ends at S2; Tuffier line (iliac crests) marks L4–L5 interspace.",
    relations:
      "Phrenic nerves (C3–C5) descend anterior to scalenus anterior & lung hilum; Vagus (CN X) descends inside carotid sheath & posterior to lung root.",
    bloodSupply:
      "1 Anterior spinal artery (anterior 2/3) + 2 posterior spinal arteries (dorsal columns); Artery of Adamkiewicz (T9–L2 left).",
    clinicalPearl:
      "In the Clinic: Safe lumbar puncture is performed at L3–L4 or L4–L5 below the conus medullaris.",
    anchor: [0.0, 1.38, -0.15],
  },
  brachial_plexus: {
    id: "brachial_plexus",
    name: "Brachial Plexus (C5–T1) & Arm Nerves",
    pinLabel: "Brachial Plexus",
    system: "nervous",
    systemLabel: "Nervous System",
    graysRegion: "upper_limb",
    graysChapter: "Gray's Ch. 7 · Upper Limb",
    surfaceAnatomy:
      "Roots emerge between anterior & middle scalenes in posterior neck triangle; trunks pass posterior to clavicle midpoint into axilla.",
    relations:
      "C5–T1 -> Trunks -> Divisions -> Cords (Lateral, Posterior, Medial around Axillary Artery) -> Axillary, Radial, Median, Ulnar & Musculocutaneous nerves.",
    bloodSupply: "Runs alongside Subclavian, Axillary, and Brachial arteries.",
    clinicalPearl:
      "In the Clinic: Surgical neck humeral fracture -> Axillary nerve; midshaft spiral groove fracture -> Radial nerve (wrist drop); supracondylar fracture -> Median/Brachial injury.",
    anchor: [-0.36, 1.54, 0.01],
  },
  sciatic_nerve: {
    id: "sciatic_nerve",
    name: "Sciatic, Tibial & Common Fibular Nerves",
    pinLabel: "Sciatic Nerve",
    system: "nervous",
    systemLabel: "Nervous System",
    graysRegion: "lower_limb",
    graysChapter: "Gray's Ch. 6 · Lower Limb",
    surfaceAnatomy:
      "Exits pelvis inferior to piriformis in lower-medial gluteal quadrant, descends posterior thigh, bifurcates at superior popliteal fossa.",
    relations:
      "Largest nerve in the body (L4–S3). Common fibular division winds laterally around neck of fibula; tibial nerve continues straight through popliteal fossa.",
    bloodSupply: "Inferior gluteal artery & companion vasa nervorum.",
    clinicalPearl:
      "In the Clinic: Gluteal IM injections must stay in the upper-outer quadrant to spare the sciatic nerve; fibular neck fracture injures the Common Fibular nerve causing foot drop.",
    anchor: [0.22, -0.52, -0.1],
  },

  // CARDIOVASCULAR SYSTEM
  heart: {
    id: "heart",
    name: "Heart (4 Chambers & Coronary Circulation)",
    pinLabel: "Heart & Coronaries",
    system: "cardiovascular",
    systemLabel: "Cardiovascular",
    graysRegion: "thorax",
    graysChapter: "Gray's Ch. 3 · Thorax",
    surfaceAnatomy:
      "Apex beat at left 5th intercostal space, midclavicular line; right border tracks 3rd–6th right costal cartilages.",
    relations:
      "Middle mediastinum 2/3 left of midline; RV is most anterior behind sternum, LA is most posterior directly anterior to esophagus.",
    bloodSupply:
      "LCA (LAD -> anterior IVS/apex; LCx -> lateral LV) and RCA (RV, SA/AV nodes, PDA in 85%). Coronary Sinus drains to RA.",
    clinicalPearl:
      "In the Clinic: Posterior Left Atrial enlargement in Mitral Stenosis compresses the esophagus (dysphagia) or left recurrent laryngeal nerve (Ortner syndrome).",
    anchor: [0.06, 1.24, 0.12],
  },
  cardiac_valves: {
    id: "cardiac_valves",
    name: "Cardiac Valves & Conduction System (SA/AV/His)",
    pinLabel: "Valves & Conduction",
    system: "cardiovascular",
    systemLabel: "Cardiovascular",
    graysRegion: "thorax",
    graysChapter: "Gray's Ch. 3 · Thorax",
    surfaceAnatomy:
      "Auscultation sites: Aortic 2nd RICS, Pulmonary 2nd LICS, Tricuspid 4th–5th LICS, Mitral 5th ICS MCL.",
    relations:
      "SA node at SVC–RA junction; AV node in Triangle of Koch; Bundle of His penetrates central fibrous body into ventricular septum.",
    bloodSupply:
      "RCA supplies SA node (~60%) and AV node (~85%); LAD supplies bundle branches.",
    clinicalPearl:
      "In the Clinic: Inferior STEMI (RCA) frequently triggers AV nodal block/bradycardia; anterior STEMI (LAD) causes acute bundle branch block.",
    anchor: [0.01, 1.28, 0.08],
  },
  aorta: {
    id: "aorta",
    name: "Aortic Arch, Thoracic & Abdominal Aorta",
    pinLabel: "Aorta",
    system: "cardiovascular",
    systemLabel: "Cardiovascular",
    graysRegion: "thorax",
    graysChapter: "Gray's Ch. 3–4 · Thorax & Abdomen",
    surfaceAnatomy:
      "Arch begins and ends at Sternal Angle of Louis (T4–T5); aortic hiatus at T12; bifurcates into common iliacs at L4 (umbilicus).",
    relations:
      "Arch passes posteriorly & left over pulmonary bifurcation and left main bronchus; abdominal branches: Celiac (T12), SMA (L1), Renals (L1–L2), IMA (L3).",
    bloodSupply: "Primary systemic arterial trunk.",
    clinicalPearl:
      "In the Clinic: Traumatic aortic rupture typically occurs at the aortic isthmus just distal to the left subclavian artery; AAA commonly develops infrarenally.",
    anchor: [0.04, 1.45, -0.01],
  },
  vena_cava: {
    id: "vena_cava",
    name: "SVC, IVC, Pulmonary & Iliac Vessels",
    pinLabel: "SVC / IVC",
    system: "cardiovascular",
    systemLabel: "Cardiovascular",
    graysRegion: "thorax",
    graysChapter: "Gray's Ch. 3–4 · Thorax & Abdomen",
    surfaceAnatomy:
      "SVC enters RA at 3rd right costal cartilage; IVC pierces central tendon of diaphragm at T8 just right of midline.",
    relations:
      "Left Renal Vein passes anteriorly between SMA and abdominal aorta to enter IVC; 4 pulmonary veins enter posterior LA.",
    bloodSupply: "Systemic & pulmonary venous/arterial return.",
    clinicalPearl:
      "In the Clinic: Compression of the Left Renal Vein between SMA and aorta produces Nutcracker syndrome (hematuria + left flank pain/varicocele).",
    anchor: [-0.07, 1.38, 0.04],
  },
  intercostal_van: {
    id: "intercostal_van",
    name: "Intercostal Neurovascular Bundles (VAN)",
    pinLabel: "Intercostal VAN",
    system: "cardiovascular",
    systemLabel: "Cardiovascular",
    graysRegion: "thorax",
    graysChapter: "Gray's Ch. 3 · Thorax",
    surfaceAnatomy:
      "Safe Triangle for chest drain: lateral pectoralis major, anterior latissimus dorsi, 5th intercostal space (nipple line).",
    relations:
      "Runs between innermost and internal intercostal muscles inside subcostal groove beneath each rib ordered superior -> inferior: Vein, Artery, Nerve.",
    bloodSupply: "Posterior intercostal arteries anastomose with internal thoracic branches.",
    clinicalPearl:
      "In the Clinic: Always advance thoracocentesis needles and intercostal drains directly ABOVE the superior border of the lower rib to avoid the VAN bundle.",
    anchor: [-0.26, 1.24, 0.12],
  },
  femoral_triangle: {
    id: "femoral_triangle",
    name: "Femoral Triangle, Femoral Vessels & Great Saphenous",
    pinLabel: "Femoral Vessels",
    system: "cardiovascular",
    systemLabel: "Cardiovascular",
    graysRegion: "lower_limb",
    graysChapter: "Gray's Ch. 6 · Lower Limb",
    surfaceAnatomy:
      "Mid-inguinal point (halfway between ASIS & pubic symphysis) marks femoral artery pulse; great saphenous vein runs anterior to medial malleolus.",
    relations:
      "Borders: Superior = Inguinal ligament, Lateral = Sartorius, Medial = Adductor longus. Contents Lateral -> Medial: Nerve, Artery, Vein, Empty space, Lymphatics (NAVEL).",
    bloodSupply:
      "External iliac -> Femoral artery -> Profunda femoris -> Popliteal -> Anterior/Posterior Tibial arteries.",
    clinicalPearl:
      "In the Clinic: Femoral venipuncture is performed 1–2 cm MEDIAL to the palpable femoral arterial pulse; femoral hernias protrude through the femoral canal medial to the vein.",
    anchor: [-0.15, -0.08, 0.11],
  },

  // RESPIRATORY SYSTEM
  trachea: {
    id: "trachea",
    name: "Larynx, C-Ring Trachea & Carina",
    pinLabel: "Trachea & Carina",
    system: "respiratory",
    systemLabel: "Respiratory",
    graysRegion: "thorax",
    graysChapter: "Gray's Ch. 3 · Thorax & Neck",
    surfaceAnatomy:
      "Cricoid cartilage at C6; tracheal bifurcation (carina) aligns anteriorly with Sternal Angle of Louis (T4–T5).",
    relations:
      "Anterior to esophagus; Right main bronchus is wider, shorter, and more vertical than the Left main bronchus.",
    bloodSupply: "Inferior thyroid & bronchial arteries.",
    clinicalPearl:
      "In the Clinic: Aspirated foreign bodies and over-advanced endotracheal tubes preferentially enter the RIGHT main bronchus.",
    anchor: [0.0, 1.62, 0.04],
  },
  lungs: {
    id: "lungs",
    name: "Right (3 Lobes) & Left (2 Lobes + Cardiac Notch) Lungs",
    pinLabel: "Lungs & Pleura",
    system: "respiratory",
    systemLabel: "Respiratory",
    graysRegion: "thorax",
    graysChapter: "Gray's Ch. 3 · Thorax",
    surfaceAnatomy:
      "Apex rises 2–3 cm above medial 1/3 clavicle; Oblique fissure follows T3 spinous process to 6th costal cartilage; Pleural reflection hits ribs 8 (MCL), 10 (MAL), 12 (spine).",
    relations:
      "Right lung (3 lobes: superior/middle/inferior); Left lung (2 lobes + cardiac notch & lingula). Hilum lies T5–T7.",
    bloodSupply: "Pulmonary arteries (gas exchange) + Bronchial arteries (airways/pleura).",
    clinicalPearl:
      "In the Clinic: Subclavian central line insertion can pierce cervical pleura rising above the 1st rib, causing apical pneumothorax.",
    anchor: [0.19, 1.32, 0.06],
  },
  diaphragm: {
    id: "diaphragm",
    name: "Thoracic Diaphragm & Caval/Esophageal/Aortic Hiatuses",
    pinLabel: "Diaphragm",
    system: "respiratory",
    systemLabel: "Respiratory",
    graysRegion: "thorax",
    graysChapter: "Gray's Ch. 3 · Thorax",
    surfaceAnatomy:
      "Right dome rises to 5th rib MCL (higher than left due to liver). Hiatuses: IVC (T8), Esophagus (T10), Aorta (T12).",
    relations:
      "Central tendon fuses with fibrous pericardium superiorly and covers liver, stomach fundus, and spleen inferiorly.",
    bloodSupply: "Phrenic nerve (C3–C5); pericardiacophrenic & inferior phrenic arteries.",
    clinicalPearl:
      "In the Clinic: Subphrenic irritation (cholecystitis, ruptured spleen, pneumoperitoneum) refers pain via C3–C5 to the ipsilateral shoulder tip (Kehr sign).",
    anchor: [-0.14, 0.96, 0.07],
  },

  // DIGESTIVE SYSTEM
  liver_gallbladder: {
    id: "liver_gallbladder",
    name: "Liver (Lobes & Falciform) & Gallbladder",
    pinLabel: "Liver & Gallbladder",
    system: "digestive",
    systemLabel: "Digestive & Hepatobiliary",
    graysRegion: "abdomen",
    graysChapter: "Gray's Ch. 4 · Abdomen",
    surfaceAnatomy:
      "Gallbladder fundus sits at tip of 9th right costal cartilage where lateral rectus margin meets costal arch (Murphy point).",
    relations:
      "Right upper quadrant beneath right hemidiaphragm; Cantlie functional plane runs from GB fossa to IVC.",
    bloodSupply:
      "Dual supply: Portal Vein (75%) + Hepatic Artery Proper (25%); drains via hepatic veins into IVC.",
    clinicalPearl:
      "In the Clinic: Cystic artery typically branches from Right Hepatic Artery within Calot's hepatocystic triangle (common hepatic duct, cystic duct, inferior liver border).",
    anchor: [-0.14, 0.78, 0.12],
  },
  portal_triad: {
    id: "portal_triad",
    name: "Hepatoduodenal Portal Triad & Celiac Trunk",
    pinLabel: "Portal Triad",
    system: "digestive",
    systemLabel: "Digestive & Hepatobiliary",
    graysRegion: "abdomen",
    graysChapter: "Gray's Ch. 4 · Abdomen",
    surfaceAnatomy:
      "Lies along the Transpyloric Plane (L1, halfway between jugular notch & pubic symphysis).",
    relations:
      "Inside hepatoduodenal ligament: Portal Vein POSTERIOR, Hepatic Artery Proper ANTERIOR-LEFT, Common Bile Duct ANTERIOR-RIGHT, anterior to Foramen of Winslow.",
    bloodSupply: "Celiac trunk -> Left Gastric, Splenic, and Common Hepatic arteries.",
    clinicalPearl:
      "In the Clinic: Pringle maneuver compresses the portal triad at Foramen of Winslow to arrest hepatic parenchymal bleeding.",
    anchor: [-0.03, 0.67, 0.07],
  },
  stomach: {
    id: "stomach",
    name: "Esophagus, Stomach, Pancreas & Spleen",
    pinLabel: "Stomach & Pancreas",
    system: "digestive",
    systemLabel: "Digestive & Hepatobiliary",
    graysRegion: "abdomen",
    graysChapter: "Gray's Ch. 4 · Abdomen",
    surfaceAnatomy:
      "Cardia at T11; Pylorus & pancreatic neck on L1 transpyloric plane; Spleen deep to left ribs 9–11.",
    relations:
      "Stomach forms anterior wall of lesser sac; retroperitoneal pancreas & splenic vessels run along stomach bed.",
    bloodSupply: "Celiac trunk branches (gastric, short gastric, gastro-omental).",
    clinicalPearl:
      "In the Clinic: Posterior duodenal ulcers erode the Gastroduodenal artery; posterior gastric ulcers erode the Splenic artery.",
    anchor: [0.14, 0.74, 0.09],
  },
  intestines: {
    id: "intestines",
    name: "Small Intestine & Haustrated Colon",
    pinLabel: "Intestines",
    system: "digestive",
    systemLabel: "Digestive & Hepatobiliary",
    graysRegion: "abdomen",
    graysChapter: "Gray's Ch. 4 · Abdomen",
    surfaceAnatomy:
      "Mesenteric root runs obliquely from L2 left to right sacroiliac joint; McBurney point is 1/3 from right ASIS to umbilicus.",
    relations:
      "Ascending & descending colon are retroperitoneal; transverse & sigmoid colon hang on mesocolon.",
    bloodSupply: "SMA (midgut) and IMA (hindgut); marginal artery of Drummond.",
    clinicalPearl:
      "In the Clinic: Splenic flexure (Griffith point, SMA/IMA watershed) and rectosigmoid (Sudeck point) are prime sites of ischemic colitis.",
    anchor: [0.0, 0.36, 0.12],
  },

  // RENAL & URINARY SYSTEM
  kidneys: {
    id: "kidneys",
    name: "Retroperitoneal Kidneys & Adrenals",
    pinLabel: "Kidneys & Hilum",
    system: "renal",
    systemLabel: "Renal & Urinary",
    graysRegion: "abdomen",
    graysChapter: "Gray's Ch. 4 · Posterior Abdomen",
    surfaceAnatomy:
      "Hila align with L1 transpyloric plane; Left T11–L2, Right T12–L3 (lower due to liver). Hilum anterior -> posterior: Vein, Artery, Pelvis (V-A-P).",
    relations:
      "Lie retroperitoneally against psoas major & quadratus lumborum beneath the 12th rib.",
    bloodSupply: "Renal arteries (~20–25% of cardiac output) directly off abdominal aorta.",
    clinicalPearl:
      "In the Clinic: Left renal cell carcinoma invading the left renal vein blocks left testicular vein drainage, causing acute left-sided varicocele.",
    anchor: [0.15, 0.6, -0.09],
  },
  ureters_bladder: {
    id: "ureters_bladder",
    name: "Ureters & Urinary Bladder",
    pinLabel: "Ureters & Bladder",
    system: "renal",
    systemLabel: "Renal & Urinary",
    graysRegion: "pelvis",
    graysChapter: "Gray's Ch. 5 · Pelvis & Perineum",
    surfaceAnatomy:
      "Ureters descend along tips of L2–L5 transverse processes and cross pelvic brim over common iliac bifurcation.",
    relations:
      "Retroperitoneal anterior to psoas; pass UNDER uterine artery / vas deferens ('water under the bridge') to enter bladder trigone.",
    bloodSupply: "Segmental arterial supply + vesical arteries; S2–S4 detrusor parasympathetics.",
    clinicalPearl:
      "In the Clinic: Stones lodge at 3 anatomical constrictions: UPJ, pelvic brim (iliac crossing), and UVJ (vesicoureteric junction).",
    anchor: [0.04, 0.02, 0.08],
  },
  pelvic_floor: {
    id: "pelvic_floor",
    name: "Levator Ani Pelvic Floor & Obturator Canal",
    pinLabel: "Pelvic Floor",
    system: "renal",
    systemLabel: "Pelvis & Perineum",
    graysRegion: "pelvis",
    graysChapter: "Gray's Ch. 5 · Pelvis & Perineum",
    surfaceAnatomy:
      "Muscular sling spanning posterior pubis to ischial spine & coccyx (arcus tendineus).",
    relations:
      "Supports pelvic viscera & maintains fecal/urinary continence; obturator nerve exits lateral pelvic wall via obturator canal.",
    bloodSupply: "Internal iliac branches; Nerve to Levator Ani (S4) & Pudendal (S2–S4).",
    clinicalPearl:
      "In the Clinic: Pelvic floor stretch/tear during childbirth predisposes to stress urinary incontinence and pelvic organ prolapse.",
    anchor: [-0.09, 0.25, 0.01],
  },
  female_reproductive: {
    id: "female_reproductive",
    name: "Uterus, Fallopian Tubes, Ovaries & Vaginal Canal",
    pinLabel: "Uterus & Ovaries",
    system: "renal",
    systemLabel: "Genitourinary & Pelvis",
    graysRegion: "pelvis",
    graysChapter: "Gray's Ch. 5 · Pelvis & Perineum — Female Internal Genitalia",
    surfaceAnatomy:
      "Anteverted & anteflexed uterus sits posterosuperior to bladder; uterine fundus palpated suprapubic in pregnancy >12 weeks; adnexa assessed on bimanual exam in lateral fornices.",
    relations:
      "Uterus flanked by broad ligaments; Fallopian tubes (isthmus, ampulla, fimbriae) open into peritoneal cavity near ovaries in ovarian fossa; rectouterine pouch of Douglas is the most dependent peritoneal space.",
    bloodSupply:
      "Uterine artery (anterior division internal iliac) crosses OVER ureter ('water under the bridge') near internal os; ovarian artery branches directly off abdominal aorta (L2); left ovarian vein drains to left renal vein, right to IVC.",
    clinicalPearl:
      "In the Clinic: Uterine artery ligation during hysterectomy risks accidental ureteral injury at the crossover point; Culdocentesis / transvaginal ultrasound drains blood/fluid from the Pouch of Douglas via posterior vaginal fornix; ectopic pregnancy most commonly lodges in the ampulla of the Fallopian tube.",
    anchor: [0.0, 0.39, -0.06],
  },
  female_external_genitalia: {
    id: "female_external_genitalia",
    name: "Vulva, Clitoris, Labia, Vestibular Bulbs & Perineal Body",
    pinLabel: "Female Genitalia",
    system: "renal",
    systemLabel: "Genitourinary & Pelvis",
    graysRegion: "pelvis",
    graysChapter: "Gray's Ch. 5 · Pelvis & Perineum — Female External Genitalia",
    surfaceAnatomy:
      "Mons pubis overlies the pubic symphysis; paired labia majora enclose the pudendal cleft; labia minora bifurcate anteriorly to form the clitoral prepuce (hood) & frenulum around the glans clitoridis and join posteriorly at the fourchette. Within the vestibule sit the external urethral orifice (~2.5 cm below clitoris) and vaginal introitus.",
    relations:
      "Crura of clitoris attach to ischiopubic rami below the inferior pubic arch; paired vestibular bulbs flank the vaginal orifice deep to bulbospongiosus with Bartholin (greater vestibular) glands posterolaterally; perineal body separates vaginal introitus from the anal canal.",
    bloodSupply:
      "Internal pudendal artery & superficial/deep external pudendal branches; sensory innervation via ilioinguinal & genitofemoral nerves (anterior 1/3) and pudendal nerve S2–S4 (posterior 2/3 & dorsal nerve of clitoris).",
    clinicalPearl:
      "In the Clinic: Bartholin gland duct obstruction produces a painful cystic swelling posterolateral to the lower vaginal vestibule; pudendal nerve block at the ischial spine anesthetizes the perineum; perineal body rupture during childbirth predisposes to pelvic organ prolapse.",
    anchor: [0.0, 0.25, 0.06],
  },
  male_reproductive: {
    id: "male_reproductive",
    name: "Prostate Gland, Seminal Vesicles, Testes & Penile Corpora",
    pinLabel: "Prostate & Testes",
    system: "renal",
    systemLabel: "Genitourinary & Pelvis",
    graysRegion: "pelvis",
    graysChapter: "Gray's Ch. 5 · Pelvis & Perineum — Male Reproductive Organs",
    surfaceAnatomy:
      "Prostate base abuts bladder neck; posterior/peripheral lobe palpated via Digital Rectal Examination (DRE); testes reside in scrotum suspended by spermatic cord; penile urethra exits external meatus.",
    relations:
      "Prostate encircles prostatic urethra (peripheral zone ~70% of cancers; transition zone BPH); Ductus deferens ascends in spermatic cord through inguinal canal, crosses over ureter, and joins seminal vesicle to form ejaculatory duct.",
    bloodSupply:
      "Inferior vesical and middle rectal arteries; Prostatic venous plexus (Santorini) communicates freely with Batson's vertebral venous plexus; Testicular arteries arise from aorta (L2); Pampiniform plexus drains into testicular veins (left to left renal vein, right to IVC).",
    clinicalPearl:
      "In the Clinic: Batson's valveless vertebral venous plexus enables retrograde metastasis of prostate cancer to lumbar vertebrae (osteoblastic lesions); Left testicular vein joins left renal vein at 90° angle — high resistance causes preferential left varicocele ('bag of worms'); Benign Prostatic Hyperplasia (BPH) arises in the transition zone, compressing the urethra.",
    anchor: [0.0, 0.25, 0.03],
  },

  // SKELETAL SYSTEM
  skeleton: {
    id: "skeleton",
    name: "Cranium, Axial Spine, Ribcage & Pelvis",
    pinLabel: "Axial Skeleton",
    system: "skeletal",
    systemLabel: "Skeletal System",
    graysRegion: "back",
    graysChapter: "Gray's Ch. 2 & 3 · Axial Skeleton",
    surfaceAnatomy:
      "C7 vertebra prominens, T3 scapular spine, T4–T5 Sternal Angle of Louis (2nd costal cartilage), T7 inferior scapular angle, L4 supracristal plane.",
    relations:
      "Full articulated neurocranium/facial bones, curved vertebral column + discs, 12 pairs of curving ribs, clavicles, scapulae, and pelvic girdle.",
    bloodSupply: "Periosteal, nutrient, and segmental intercostal/vertebral arteries.",
    clinicalPearl:
      "In the Clinic: Counting down from the Sternal Angle of Louis (2nd rib) gives exact intercostal space numbering for cardiac auscultation and chest drains.",
    anchor: [0.0, 1.48, 0.16],
  },
  upper_limb_bones: {
    id: "upper_limb_bones",
    name: "Humerus, Radius, Ulna & Hand Skeleton",
    pinLabel: "Arm & Forearm Bones",
    system: "skeletal",
    systemLabel: "Skeletal System",
    graysRegion: "upper_limb",
    graysChapter: "Gray's Ch. 7 · Upper Limb",
    surfaceAnatomy:
      "Acromion, deltoid tuberosity, medial/lateral epicondyles, olecranon, radial styloid (distal to ulnar styloid) & anatomical snuffbox.",
    relations:
      "Humeral head articulates at glenoid; elbow hinges trochlea-ulna & capitulum-radius; radius pronates/supinates over ulna.",
    bloodSupply: "Circumflex humeral, profunda brachii, radial & ulnar nutrient arteries.",
    clinicalPearl:
      "In the Clinic: Anatomical snuffbox tenderness after FOOSH indicates scaphoid fracture (risk of retrograde AVN of proximal pole).",
    anchor: [-0.46, 1.05, 0.03],
  },
  lower_limb_bones: {
    id: "lower_limb_bones",
    name: "Femur, Patella, Tibia, Fibula & Foot",
    pinLabel: "Femur, Tibia & Foot",
    system: "skeletal",
    systemLabel: "Skeletal System",
    graysRegion: "lower_limb",
    graysChapter: "Gray's Ch. 6 · Lower Limb",
    surfaceAnatomy:
      "Greater trochanter, femoral condyles, patella, tibial tuberosity, anterior shin crest, medial & lateral (lower) malleoli.",
    relations:
      "Femoral head sits inside acetabulum; medial femoral shaft angles medially to maintain knee alignment; fibula bears minimal weight but stabilizes ankle mortise.",
    bloodSupply: "Medial femoral circumflex artery (CRITICAL for femoral head!), nutrient arteries.",
    clinicalPearl:
      "In the Clinic: Intracapsular femoral neck fracture disrupts the Medial Femoral Circumflex Artery retinacular branches -> high risk of avascular necrosis of femoral head.",
    anchor: [-0.19, -0.58, 0.03],
  },

  // MUSCULAR SYSTEM
  pectoralis_deltoid: {
    id: "pectoralis_deltoid",
    name: "Pectoralis Major, Deltoid, Rectus Abdominis & Obliques",
    pinLabel: "Pectorals & Core",
    system: "muscular",
    systemLabel: "Muscular System",
    graysRegion: "thorax",
    graysChapter: "Gray's Ch. 3 & 4 · Thoracic/Abdominal Wall",
    surfaceAnatomy:
      "Deltopectoral groove transmits cephalic vein; linea semilunaris marks lateral border of rectus abdominis (Murphy point intersects costal margin).",
    relations:
      "Pectoralis major adducts & medially rotates humerus; Deltoid abducts arm (>15° after supraspinatus initiates); Rectus sheath encloses rectus abdominis.",
    bloodSupply:
      "Thoracoacromial & posterior circumflex humeral arteries; superior & inferior epigastric arteries inside rectus sheath.",
    clinicalPearl:
      "In the Clinic: Inferior epigastric artery runs inside the posterior rectus sheath — keep laparoscopic trocars away from the mid-rectus line to avoid rectus sheath hematoma.",
    anchor: [-0.21, 1.44, 0.18],
  },
  biceps_forearm: {
    id: "biceps_forearm",
    name: "Biceps, Triceps & Forearm Compartments",
    pinLabel: "Arm & Forearm Muscles",
    system: "muscular",
    systemLabel: "Muscular System",
    graysRegion: "upper_limb",
    graysChapter: "Gray's Ch. 7 · Upper Limb",
    surfaceAnatomy:
      "Biceps belly & bicipital aponeurosis roof cubital fossa (protects brachial artery & median nerve); brachioradialis frames lateral cubital fossa.",
    relations:
      "Anterior arm flexors (Musculocutaneous nerve) vs Posterior triceps extensor (Radial nerve); anterior forearm flexors (Median/Ulnar) vs posterior extensors (Radial/PIN).",
    bloodSupply: "Brachial, profunda brachii, radial & ulnar arteries.",
    clinicalPearl:
      "In the Clinic: In the cubital fossa lateral-to-medial order is Tendon (biceps), Artery (brachial), Nerve (median) — 'TAN'!",
    anchor: [0.43, 1.2, 0.07],
  },
  quadriceps_hamstrings: {
    id: "quadriceps_hamstrings",
    name: "Quadriceps, Sartorius, Gluteals, Hamstrings & Calves",
    pinLabel: "Thigh & Calf Muscles",
    system: "muscular",
    systemLabel: "Muscular System",
    graysRegion: "lower_limb",
    graysChapter: "Gray's Ch. 6 · Lower Limb",
    surfaceAnatomy:
      "Quadriceps tendon inserts via patella & patellar ligament into tibial tuberosity (L3–L4 patellar reflex); Gastrocnemius-soleus forms Achilles tendon (S1–S2).",
    relations:
      "Anterior thigh extensors (Femoral nerve), Medial thigh adductors (Obturator nerve), Posterior hamstrings (Sciatic tibial), Posterior calf plantarflexors (Tibial nerve).",
    bloodSupply: "Femoral, profunda femoris, obturator & posterior tibial arteries.",
    clinicalPearl:
      "In the Clinic: Deep calf vein thrombosis (DVT) originates in soleal venous sinuses; Homan sign is unreliable — use Wells score + D-dimer / compression ultrasound.",
    anchor: [0.2, -0.5, 0.09],
  },
  thoracic_duct_lymphatics: {
    id: "thoracic_duct_lymphatics",
    name: "Thoracic Duct, Thymus & Lymph Node Chains",
    pinLabel: "Thoracic Duct & Nodes",
    system: "lymphatic",
    systemLabel: "Lymphatic System",
    graysRegion: "thorax",
    graysChapter: "Ch. 3 · Thorax — Mediastinal & Systemic Lymphatics",
    surfaceAnatomy:
      "Cisterna chyli sits anterior to L1–L2; thoracic duct traverses the aortic hiatus at T12, crosses left at T5 behind the esophagus, and empties into the left venous angle behind the medial clavicle.",
    relations:
      "Posterior mediastinal course between the thoracic aorta (left) and azygos vein (right). Drains the entire lower body, left thorax, left head/neck, and left upper limb; the right lymphatic duct drains the remaining right upper quadrant.",
    bloodSupply:
      "Periductal vasa vasorum from intercostal and esophageal arteries; thymus supplied by internal thoracic and inferior thyroid arteries.",
    clinicalPearl:
      "In the Clinic: Left supraclavicular lymphadenopathy (Virchow's node / Troisier sign) heralds metastatic spread from gastric or abdominal malignancy via the thoracic duct. Injury during esophagectomy causes milky chylothorax.",
    anchor: [-0.04, 1.18, 0.02],
  },
  spleen_lymphoid: {
    id: "spleen_lymphoid",
    name: "Spleen & Splenic Lymphoid Hilum",
    pinLabel: "Spleen & Hilum",
    system: "lymphatic",
    systemLabel: "Lymphatic System",
    graysRegion: "abdomen",
    graysChapter: "Ch. 4 · Abdomen — Spleen & Reticuloendothelial System",
    surfaceAnatomy:
      "Lies beneath the left 9th–11th ribs in the midaxillary line; normally non-palpable until enlarged ~2–3× when its notched anterior border projects inferomedially.",
    relations:
      "Intraperitoneal organ suspended by gastrosplenic ligament (short gastric vessels) and splenorenal ligament (splenic artery/vein and tail of pancreas). Separated from ribs by costodiaphragmatic recess.",
    bloodSupply:
      "Tortuous splenic artery (from celiac trunk) and splenic vein (joins IMV then SMV behind pancreatic neck to form portal vein).",
    clinicalPearl:
      "In the Clinic: Left 9th–11th rib fracture risks splenic laceration and hemoperitoneum with referred left shoulder pain (Kehr sign via phrenic C3–C5 irritation). Asplenic patients require vaccination against encapsulated organisms (S. pneumoniae, N. meningitidis, H. influenzae).",
    anchor: [0.3, 0.7, -0.06],
  },
  integument_layers: {
    id: "integument_layers",
    name: "Integumentary Envelope, Dermis & Superficial Fascia",
    pinLabel: "Skin & Subcutis",
    system: "integumentary",
    systemLabel: "Integumentary System",
    graysRegion: "upper_limb",
    graysChapter: "Ch. 1 · Overview — Skin, Langer Lines & Cutaneous Fascia",
    surfaceAnatomy:
      "Key dermatome landmarks: C4 (clavicle/acromion), T4 (nipple line), T10 (umbilicus), L1 (inguinal ligament), S4–S5 (perianal). Tension lines of Langer guide low-scar surgical incisions.",
    relations:
      "Three layered compartments: avascular keratinized epidermis, vascular/innervated dermis (papillary + reticular), and adipose-rich hypodermis/superficial fascia housing superficial veins, cutaneous nerves, lymphatics, and mammary glands.",
    bloodSupply:
      "Subdermal and deep dermal arterial plexuses anastomosing via musculocutaneous and septocutaneous perforators; venous drainage via superficial venous arches.",
    clinicalPearl:
      "In the Clinic: Malignant infiltration of mammary suspensory ligaments of Cooper causes skin dimpling, whereas dermal lymphatic obstruction produces peau d'orange; incisions parallel to Langer cleavage lines minimize keloid/hypertrophic scarring.",
    anchor: [0.27, 1.18, 0.14],
  },
  mammary_glands: {
    id: "mammary_glands",
    name: "Mammary Glands, Cooper's Ligaments & Lactiferous Ducts",
    pinLabel: "Mammary Gland",
    system: "integumentary",
    systemLabel: "Integumentary System",
    graysRegion: "thorax",
    graysChapter: "Gray's Ch. 3 · Thorax — Pectoral Girdle & Breast",
    surfaceAnatomy:
      "Extends vertically from 2nd to 6th ribs, and horizontally from lateral sternal border to midaxillary line with axillary tail of Spence piercing deep fascia.",
    relations:
      "Rests on pectoralis major and serratus anterior separated by the retromammary space; Cooper suspensory ligaments tether the dermis to pectoral fascia.",
    bloodSupply:
      "Internal thoracic (mammary) perforators (60%), lateral thoracic artery, and intercostal perforators. >75% of lymph drains to axillary nodes (pectoral -> central -> apical).",
    clinicalPearl:
      "In the Clinic: Carcinoma infiltration of Cooper ligaments produces skin dimpling/retraction; dermal lymphatic obstruction produces 'peau d'orange'; sentinel lymph node biopsy samples the primary draining axillary nodal station.",
    anchor: [0.145, 1.34, 0.22],
  },
};
