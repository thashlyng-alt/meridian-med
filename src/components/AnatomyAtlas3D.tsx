
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import {
  Activity,
  AlertTriangle,
  BookmarkPlus,
  BookOpen,
  Box,
  Brain,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  Crosshair,
  Download,
  Eye,
  EyeOff,
  FileText,
  Ghost,
  GripHorizontal,
  Heart,
  Layers,
  Loader2,
  MapPin,
  Maximize2,
  MessageSquarePlus,
  Microscope,
  Minimize2,
  Moon,
  MousePointerClick,
  Package,
  PictureInPicture2,
  RotateCcw,
  Scissors,
  Search,
  Send,
  ShieldAlert,
  Sliders,
  Sparkles,
  Sun,
  Target,
  Trash2,
  Trophy,
  Undo2,
  Upload,
  User,
  Volume2,
  X,
} from "lucide-react";
import type {
  BodySystemId,
  ClinicalCase,
  CourseUpload,
  FlashcardDraftInput,
  NotebookSource,
  TailoredLabContext,
  UserProfile,
  WeakSpotTopic,
} from "../types";
import { BODY_SYSTEMS } from "../data/seedData";
import {
  type AnatomicalStructureInfo,
  type CameraPreset,
  type DissectionPrepResult,
  GRAYS_PRACTICAL_PRESETS,
  GRAYS_REGIONS,
  type GraysRegionId,
  STRUCTURE_CATALOG,
} from "../data/anatomyCatalog";
import { resolveMuscleDetails } from "../data/muscleOiaiDb";
import {
  buildFemaleReproductiveSupplement,
  buildFullHumanAnatomy,
  buildLymphaticSupplement,
  buildSyntheticIntegumentaryGroup,
  SKIN_TONE_PRESETS,
} from "../utils/anatomyBuilder";
import {
  type BiologicalSex,
  clearGlbModelCache,
  type ConcreteSystemId as LoaderConcreteSystemId,
  fetchAnatomyManifest,
  getSystemCacheStatusMap,
  loadGlbArrayBufferAsAnatomy,
  loadManifestGlbPacks,
  precacheAllGlbSystems,
  type LoadedGlbAnatomy,
  type RigNormalizationTransform,
} from "../utils/anatomyModelLoader";
import {
  deleteCustomPackFromIdb,
  deletePackFromCodebase,
  downloadGlbBuffer,
  listCustomPacksFromIdb,
  optimizeAndCompressModelFiles,
  saveCompressedPackToCodebase,
  saveCustomPackToIdb,
  type CompressionPreset,
  type PackCategory,
} from "../utils/modelPackOptimizer";
import { openPdfSession, type LoadedPdfSession } from "../utils/pdfExtract";
import { extractAnyFile } from "../utils/fileVault";
import { FileDropzone } from "./FileDropzone";
import { useGraysIndex } from "../hooks/useGraysIndex";
import { GraysPageViewer, GraysPagesPanel, GraysUploadCard } from "./GraysTextbook";
import { AnatomyTreeSidebar } from "./AnatomyTreeSidebar";
import {
  type ExplodeLayoutMode,
  type KnollGroupHeader,
  ensureMeshKnollMetrics,
  computeKnollingLayout,
} from "../utils/knollingLayouts";
import {
  type CellTypeId,
  type CellOrganelleInfo,
  build3DCellScene,
  CELL_ORGANELLES,
} from "../utils/cellBuilder3D";
import {
  OrganStudioPanel,
  type OrganStudioId,
  type OrganStudioTab,
} from "./OrganStudioPanel";

interface AnatomyTutorSpotter {
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  targetStructureId: string;
}

interface AnatomyTutorMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  structureName?: string;
  highlightStructureIds?: string[];
  recommendedCamera?: CameraPreset;
  keyLandmarks?: string[];
  clinicalLesionPearl?: string;
  spotterQuestion?: AnatomyTutorSpotter;
}

interface AnatomyAtlas3DProps {
  initialSystem?: BodySystemId;
  darkMode: boolean;
  onToggleDarkMode?: () => void;
  sources?: NotebookSource[];
  cases?: ClinicalCase[];
  courseUploads?: CourseUpload[];
  tailorContext?: TailoredLabContext | null;
  initialStructureJump?: { structureId: string; timestamp: number } | null;
  profile?: UserProfile;
  onAskStudyBuddy: (
    structureName: string,
    systemName: string,
    relations: string
  ) => void;
  onLogWeakSpot?: (
    topic: string,
    source: WeakSpotTopic["source"],
    detail: string
  ) => void;
  onSaveCardsToRecall?: (
    deckTitle: string,
    specialty: string,
    cards: FlashcardDraftInput[]
  ) => void;
}

export type ConcreteSystemId = Exclude<BodySystemId, "all">;
type ClipPlaneMode = "off" | "sagittal" | "coronal" | "axial";
type FilterTaxonomyMode = "systems" | "regions";
type PlateDetailTab = "overview" | "oiai" | "surface" | "clinic";
type OsceExamMode = "spotter" | "peel" | "locate" | "danger_zones" | "relations";

interface HoveredStructureState {
  label: string;
  systemLabel: string;
  x: number;
  y: number;
}

interface GlbSearchEntry {
  displayName: string;
  structureId: string;
  system: ConcreteSystemId;
  systemLabel: string;
}

interface OsceStation {
  id: string;
  structureId: string;
  topic: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  hint?: string;
}

const ATLAS_SYSTEM_IDS: ConcreteSystemId[] = [
  "integumentary",
  "skeletal",
  "muscular",
  "cardiovascular",
  "respiratory",
  "nervous",
  "digestive",
  "renal",
  "lymphatic",
];

const ALL_SYSTEM_IDS: ConcreteSystemId[] = ATLAS_SYSTEM_IDS;

const DEFAULT_EXPLODE_OFFSETS: Record<ConcreteSystemId, THREE.Vector3> = {
  skeletal: new THREE.Vector3(0, 0, -0.62),
  muscular: new THREE.Vector3(0, 0.08, 0.72),
  nervous: new THREE.Vector3(0, 0.45, -0.32),
  cardiovascular: new THREE.Vector3(0.48, 0.05, 0.52),
  respiratory: new THREE.Vector3(-0.52, 0.16, 0.28),
  digestive: new THREE.Vector3(0.0, -0.14, 0.48),
  renal: new THREE.Vector3(-0.46, -0.2, -0.32),
  lymphatic: new THREE.Vector3(0.46, 0.18, -0.18),
  integumentary: new THREE.Vector3(0, 0.05, 1.05),
};

const DANGER_ZONE_BANK: OsceStation[] = [
  {
    id: "dz_chest_drain",
    structureId: "intercostal_van",
    topic: "Intercostal VAN & Safe Triangle",
    prompt:
      "When inserting an intercostal chest drain in the Safe Triangle (5th ICS), how must you advance the needle/clamp relative to the rib to avoid the neurovascular bundle?",
    options: [
      "Directly ABOVE the superior border of the lower rib",
      "Directly BELOW the inferior border of the upper rib",
      "Through the mid-belly of the pectoralis major",
      "Just lateral to the sternum along the 2nd ICS",
    ],
    correctIndex: 0,
    explanation:
      "The intercostal Vein, Artery, and Nerve run in the subcostal groove beneath each rib's inferior margin, so staying immediately ABOVE the lower rib spares the bundle.",
  },
  {
    id: "dz_pterion",
    structureId: "cerebrum",
    topic: "Pterion & Middle Meningeal Artery",
    prompt:
      "A rugby player sustains a blow to the temple (pterion) followed by a lucid interval and rapid neurological deterioration. Which vessel was most likely torn?",
    options: [
      "Middle meningeal artery (epidural hematoma)",
      "Superior sagittal bridging veins (subdural hematoma)",
      "Anterior communicating artery (SAH)",
      "Internal carotid artery cavernous segment",
    ],
    correctIndex: 0,
    explanation:
      "The pterion overlies the anterior division of the middle meningeal artery; fracture produces arterial epidural hemorrhage with a classic lucid interval.",
  },
  {
    id: "dz_surgical_neck",
    structureId: "brachial_plexus",
    topic: "Humeral Surgical Neck & Axillary Nerve",
    prompt:
      "A patient with a fractured surgical neck of the humerus loses lateral shoulder sensation ('regimental badge' area) and cannot abduct the arm past 15°. Which nerve is injured?",
    options: [
      "Axillary nerve (C5–C6)",
      "Radial nerve in the spiral groove",
      "Musculocutaneous nerve",
      "Suprascapular nerve",
    ],
    correctIndex: 0,
    explanation:
      "The axillary nerve and posterior circumflex humeral artery wrap around the surgical neck of the humerus, supplying deltoid and teres minor.",
  },
  {
    id: "dz_fibular_neck",
    structureId: "sciatic_nerve",
    topic: "Fibular Neck & Common Fibular Nerve",
    prompt:
      "Following tight plaster casting below the knee and a proximal fibular fracture, the patient develops foot drop and numbness over the dorsum of the foot. Which nerve is compressed?",
    options: [
      "Common fibular (peroneal) nerve",
      "Tibial nerve",
      "Obturator nerve",
      "Saphenous nerve",
    ],
    correctIndex: 0,
    explanation:
      "The common fibular nerve winds superficially around the neck of the fibula; injury paralyzes anterior/lateral leg compartments causing foot drop.",
  },
  {
    id: "dz_femoral_vein",
    structureId: "femoral_triangle",
    topic: "Femoral Triangle Venipuncture",
    prompt:
      "To cannulate the femoral vein safely in an emergency, where should you insert the needle relative to the palpable femoral arterial pulse at the mid-inguinal point?",
    options: [
      "1–2 cm MEDIAL to the femoral arterial pulse",
      "1–2 cm LATERAL to the femoral arterial pulse",
      "Directly POSTERIOR through the femoral nerve",
      "Superior to the inguinal ligament",
    ],
    correctIndex: 0,
    explanation:
      "Remember NAVEL (lateral to medial): Nerve, Artery, Vein, Empty space, Lymphatics. The femoral vein lies immediately medial to the artery.",
  },
  {
    id: "dz_pringle",
    structureId: "portal_triad",
    topic: "Pringle Maneuver & Portal Triad",
    prompt:
      "During severe hepatic trauma, a surgeon places a finger inside the epiploic foramen of Winslow and compresses the hepatoduodenal ligament. Which 3 structures are occluded?",
    options: [
      "Portal vein, Hepatic artery proper, and Common bile duct",
      "IVC, Abdominal aorta, and Thoracic duct",
      "Splenic artery, Left gastric artery, and Common hepatic artery",
      "Right hepatic vein, Cystic duct, and Portal vein",
    ],
    correctIndex: 0,
    explanation:
      "The Pringle maneuver compresses the portal triad inside the free edge of the hepatoduodenal ligament to arrest hepatic parenchymal hemorrhage.",
  },
  {
    id: "dz_ureter_pelvis",
    structureId: "ureters_bladder",
    topic: "Ureteric Injury in Hysterectomy",
    prompt:
      "During ligation of the uterine vessels in a total abdominal hysterectomy, which retroperitoneal structure is at highest risk of clamping directly beneath the uterine artery?",
    options: [
      "Ureter ('water under the bridge')",
      "Obturator nerve",
      "Internal pudendal artery",
      "Inferior epigastric artery",
    ],
    correctIndex: 0,
    explanation:
      "The ureter passes inferiorly beneath the uterine artery ('water under the bridge') ~1.5–2 cm lateral to the uterine cervix.",
  },
  {
    id: "dz_prostate_batson",
    structureId: "male_reproductive",
    topic: "Prostatic Venous Plexus & Batson's Plexus",
    prompt:
      "A 69-year-old male with urinary hesitancy and elevated PSA develops lower back pain. Plain films show sclerotic/osteoblastic metastases in the lumbar vertebrae. Through which valveless venous network did malignant cells disseminate retrogradely?",
    options: [
      "Batson's vertebral venous plexus",
      "Inferior vena cava directly",
      "Hepatic portal venous system",
      "Internal thoracic veins",
    ],
    correctIndex: 0,
    explanation:
      "The prostatic venous plexus (Santorini) connects freely with Batson's valveless vertebral venous plexus, allowing retrograde spread to the lumbar spine without passing through the caval filter.",
  },
  {
    id: "dz_ectopic_ampulla",
    structureId: "female_reproductive",
    topic: "Ectopic Pregnancy & Fallopian Tube",
    prompt:
      "A 26-year-old female presents with acute right iliac fossa pain and 7 weeks of amenorrhea. Transvaginal ultrasound demonstrates an adnexal mass. In which anatomical segment of the Fallopian tube does ectopic pregnancy most commonly implant?",
    options: [
      "Ampulla (widest/longest segment)",
      "Isthmus",
      "Infundibulum / Fimbriae",
      "Interstitial / intramural segment",
    ],
    correctIndex: 0,
    explanation:
      "The ampulla is the widest and longest section of the Fallopian tube where fertilization occurs, accounting for >70% of all tubal ectopic pregnancies.",
  },
  {
    id: "dz_breast_cooper",
    structureId: "mammary_glands",
    topic: "Mammary Suspensory Ligaments of Cooper",
    prompt:
      "On examination of a firm, painless mass in the upper outer quadrant of the left breast, localized skin dimpling and tethering are observed. Infiltration of which anatomical structure causes this skin retraction?",
    options: [
      "Suspensory ligaments of Cooper",
      "Retromammary space only",
      "Lactiferous sinus ampullae",
      "Lateral cutaneous branches of intercostal nerves",
    ],
    correctIndex: 0,
    explanation:
      "Carcinoma infiltration and desmoplastic contraction of the fibrous suspensory ligaments of Cooper (which run from deep pectoral fascia to dermis) pulls the skin inward causing skin dimpling.",
  },
  {
    id: "dz_pudendal_block",
    structureId: "female_external_genitalia",
    topic: "Pudendal Nerve Block & Ischial Spine",
    prompt:
      "During obstetric delivery requiring perineal anesthesia for an episiotomy repair, the clinician palpates a sharp bony landmark vaginally to infiltrate local anesthetic around the pudendal nerve (S2–S4). Which landmark guides the injection?",
    options: [
      "Ischial spine (where pudendal nerve hooks around sacrospinous ligament)",
      "Pubic tubercle",
      "Iliopectineal eminence",
      "Sacral promontory",
    ],
    correctIndex: 0,
    explanation:
      "The pudendal nerve exits the greater sciatic foramen, hooks around the ischial spine / sacrospinous ligament, and enters Alcock's pudendal canal to innervate the perineum and external genitalia.",
  },
  {
    id: "dz_bartholin_cyst",
    structureId: "female_external_genitalia",
    topic: "Bartholin (Greater Vestibular) Gland Cyst",
    prompt:
      "A 29-year-old female presents with a tender, fluctuant swelling at the 5 o'clock position posterolateral to the lower vaginal introitus. Obstruction of which anatomical structure produces this presentation?",
    options: [
      "Greater vestibular (Bartholin's) gland duct",
      "Skene's paraurethral gland",
      "Vestibular bulb hematoma",
      "Canal of Nuck (round ligament cyst)",
    ],
    correctIndex: 0,
    explanation:
      "Bartholin's (greater vestibular) glands lie posterolateral to the vaginal orifice at the 4–5 and 7–8 o'clock positions, deep to the posterior vestibular bulbs.",
  },
  {
    id: "dz_ovarian_torsion",
    structureId: "female_reproductive",
    topic: "Suspensory (Infundibulopelvic) Ligament & Ovarian Vessels",
    prompt:
      "During laparoscopic salpingo-oophorectomy for ovarian torsion, clamping which peritoneal fold secures the ovarian artery and vein as they cross the pelvic brim?",
    options: [
      "Suspensory (infundibulopelvic) ligament of the ovary",
      "Utero-ovarian (proper ovarian) ligament",
      "Round ligament of the uterus",
      "Uterosacral ligament",
    ],
    correctIndex: 0,
    explanation:
      "The suspensory (infundibulopelvic) ligament conveys the ovarian artery, ovarian vein, and autonomic plexus over the external iliac vessels into the ovary; the round ligament carries only Sampson's artery.",
  },
];

const RELATIONS_DRILL_BANK: OsceStation[] = [
  {
    id: "rel_portal_triad",
    structureId: "portal_triad",
    topic: "Portal Triad Spatial Relations",
    prompt:
      "Inside the hepatoduodenal ligament (anterior border of Foramen of Winslow), what is the exact anatomical arrangement of the Portal Triad?",
    options: [
      "Portal Vein POSTERIOR; Hepatic Artery Proper ANTERIOR-LEFT; Common Bile Duct ANTERIOR-RIGHT",
      "Portal Vein ANTERIOR-RIGHT; Common Bile Duct POSTERIOR; Hepatic Artery ANTERIOR-LEFT",
      "Common Bile Duct ANTERIOR-LEFT; Hepatic Artery POSTERIOR; Portal Vein ANTERIOR-RIGHT",
      "Hepatic Artery POSTERIOR; Portal Vein ANTERIOR-LEFT; Cystic Duct ANTERIOR-RIGHT",
    ],
    correctIndex: 0,
    explanation:
      "Looking anteriorly into the lesser omentum's free edge: Duct is Right, Artery is Left, and Portal Vein sits posteriorly behind both.",
  },
  {
    id: "rel_renal_hilum",
    structureId: "kidneys",
    topic: "Renal Hilum Ordering (V-A-P)",
    prompt:
      "At the renal hilum (L1 transpyloric plane), what is the correct ANTERIOR-to-POSTERIOR order of structures?",
    options: [
      "Renal Vein -> Renal Artery -> Renal Pelvis (V-A-P)",
      "Renal Artery -> Renal Vein -> Renal Pelvis",
      "Renal Pelvis -> Renal Artery -> Renal Vein",
      "Renal Vein -> Renal Pelvis -> Renal Artery",
    ],
    correctIndex: 0,
    explanation:
      "Anterior to posterior at the renal hilum is V-A-P: Renal Vein most anterior, Renal Artery middle, Renal Pelvis/Ureter most posterior.",
  },
  {
    id: "rel_cubital_fossa",
    structureId: "biceps_forearm",
    topic: "Cubital Fossa Contents (TAN)",
    prompt:
      "Inside the cubital fossa beneath the bicipital aponeurosis, what is the LATERAL-to-MEDIAL order of the major deep contents?",
    options: [
      "Biceps Tendon -> Brachial Artery -> Median Nerve (TAN)",
      "Median Nerve -> Brachial Artery -> Biceps Tendon",
      "Radial Nerve -> Brachial Artery -> Ulnar Nerve",
      "Brachial Artery -> Biceps Tendon -> Median Nerve",
    ],
    correctIndex: 0,
    explanation:
      "Use 'TAN' lateral to medial: Tendon of biceps brachii, brachial Artery, median Nerve (while the radial nerve lies laterally under brachioradialis).",
  },
  {
    id: "rel_female_vestibule",
    structureId: "female_external_genitalia",
    topic: "Female Vulvar Vestibule (Anterior-to-Posterior)",
    prompt:
      "Inspecting the female vulvar vestibule between the labia minora in lithotomy position, what is the correct ANTERIOR-to-POSTERIOR midline sequence from the pubic arch toward the coccyx?",
    options: [
      "Clitoral Glans -> External Urethral Orifice -> Vaginal Introitus -> Perineal Body -> Anal Canal",
      "External Urethral Orifice -> Clitoral Glans -> Vaginal Introitus -> Anal Canal",
      "Clitoral Glans -> Vaginal Introitus -> External Urethral Orifice -> Perineal Body",
      "Mons Pubis -> Vaginal Introitus -> Clitoral Glans -> Perineal Body",
    ],
    correctIndex: 0,
    explanation:
      "From anterior (subpubic arch) to posterior: Clitoral glans beneath the prepuce -> External urethral meatus -> Vaginal orifice (introitus) -> Perineal body -> External anal sphincter.",
  },
];

const PEEL_TARGETS: Array<{
  structureId: string;
  hint: string;
}> = [
  {
    structureId: "heart",
    hint: "Peel/hide Pectorals & Core or Skeletal ribs (or toggle off Muscular) to click the Heart.",
  },
  {
    structureId: "portal_triad",
    hint: "Turn off Muscular wall and hide Liver/Stomach if needed to expose the Portal Triad.",
  },
  {
    structureId: "kidneys",
    hint: "Remember kidneys are retroperitoneal—peel off abdominal muscles & intestines (or rotate posteriorly) to click a Kidney.",
  },
  {
    structureId: "circle_of_willis",
    hint: "Hide or peel the Cranium & Cerebral Hemispheres to expose the Circle of Willis at the skull base.",
  },
];

const OIAI_LOOKUP: Record<
  string,
  { origin: string; insertion: string; action: string; innervation: string }
> = {
  pectoralis_deltoid: {
    origin: "Pectoralis Major: medial half of clavicle, sternum & costal cartilages 1–6; Deltoid: lateral 1/3 clavicle, acromion & scapular spine",
    insertion: "Pectoralis: lateral lip of intertubercular sulcus; Deltoid: deltoid tuberosity of humerus",
    action: "Pec Major: arm adduction, medial rotation & flexion; Deltoid: arm abduction (>15°), anterior flexion & posterior extension",
    innervation: "Medial & Lateral Pectoral nerves (C5–T1); Axillary nerve (C5–C6)",
  },
  biceps_forearm: {
    origin: "Biceps: short head (coracoid process), long head (supraglenoid tubercle); Brachioradialis: lateral supracondylar ridge",
    insertion: "Radial tuberosity & bicipital aponeurosis; Brachioradialis: distal radius styloid process",
    action: "Elbow flexion and powerful supination of the forearm (maximally at 90° flexion)",
    innervation: "Musculocutaneous nerve (C5–C6); Brachioradialis: Radial nerve (C5–C6)",
  },
  quadriceps_hamstrings: {
    origin: "Rectus femoris (AIIS), Vasti (femoral shaft/linea aspera); Hamstrings: ischial tuberosity (short head biceps: linea aspera)",
    insertion: "Tibial tuberosity via patellar ligament; Hamstrings: medial/lateral tibial condyles & head of fibula",
    action: "Quadriceps: knee extension (Rectus femoris also flexes hip); Hamstrings: knee flexion & hip extension",
    innervation: "Femoral nerve (L2–L4); Hamstrings: Sciatic nerve (Tibial division; short head: Common fibular)",
  },
  trapezius: {
    origin: "External occipital protuberance, superior nuchal line, ligamentum nuchae, spinous processes C7–T12",
    insertion: "Lateral 1/3 of clavicle, acromion, and spine of scapula",
    action: "Superior fibers elevate, middle retract, inferior depress scapula; rotates glenoid cavity superiorly",
    innervation: "Spinal Accessory nerve (CN XI) motor; C3–C4 proprioception",
  },
  latissimus_dorsi: {
    origin: "Spinous processes T7–L5, thoracolumbar fascia, iliac crest, inferior 3–4 ribs",
    insertion: "Floor of intertubercular sulcus (bicipital groove) of humerus",
    action: "Adducts, extends, and medially rotates the humerus ('climbing/swimming muscle')",
    innervation: "Thoracodorsal nerve (C6–C8)",
  },
  sternocleidomastoid: {
    origin: "Sternal head: manubrium of sternum; Clavicular head: medial 1/3 of clavicle",
    insertion: "Mastoid process of temporal bone & lateral half of superior nuchal line",
    action: "Unilateral: ipsilateral lateral flexion & contralateral rotation; Bilateral: flexes neck / elevates sternum",
    innervation: "Spinal Accessory nerve (CN XI) motor; C2–C3 proprioception",
  },
  rotator_cuff: {
    origin: "Supraspinous fossa, Infraspinous fossa, Subscapular fossa, and lateral border of scapula (Teres minor)",
    insertion: "Greater tubercle of humerus (S-I-T) and Lesser tubercle of humerus (Subscapularis)",
    action: "Dynamic humeral head stabilization; Abduction (Supra), External rotation (Infra/Teres minor), Internal rotation (Subscap)",
    innervation: "Suprascapular n. (C5–C6), Axillary n. (Teres minor), Upper & Lower Subscapular n.",
  },
  gluteus: {
    origin: "Posterior gluteal line of ilium, dorsal sacrum/coccyx, sacrotuberous ligament (Max); External ilium (Med/Min)",
    insertion: "Iliotibial tract & gluteal tuberosity (Max); Greater trochanter of femur (Med/Min)",
    action: "Maximus: hip extension & lateral rotation; Medius/Minimus: hip abduction & pelvic stabilization (Trendelenburg test)",
    innervation: "Inferior gluteal n. (L5–S2) for Maximus; Superior gluteal n. (L4–S1) for Medius/Minimus",
  },
  gastrocnemius_soleus: {
    origin: "Gastrocnemius: medial & lateral femoral condyles; Soleus: soleal line of tibia & proximal fibula",
    insertion: "Posterior surface of calcaneus via calcaneal (Achilles) tendon",
    action: "Plantarflexion of ankle (Gastrocnemius also assists knee flexion; Soleus acts as postural/antigravity pump)",
    innervation: "Tibial nerve (S1–S2)",
  },
  rectus_abdominis: {
    origin: "Pubic symphysis and pubic crest",
    insertion: "Xiphoid process and costal cartilages 5–7",
    action: "Flexes lumbar spine, compresses abdominal viscera, stabilizes pelvis",
    innervation: "Thoracoabdominal nerves (T7–T11) & Subcostal nerve (T12)",
  },
};

function resolveDynamicOiai(
  structureId: string,
  meshName: string | null
): { origin: string; insertion: string; action: string; innervation: string } | null {
  const m = (meshName || "").toLowerCase();
  if (m) {
    if (/trapez/.test(m)) return OIAI_LOOKUP.trapezius;
    if (/latissimus/.test(m)) return OIAI_LOOKUP.latissimus_dorsi;
    if (/sternocleidomastoid/.test(m)) return OIAI_LOOKUP.sternocleidomastoid;
    if (/supraspinatus|infraspinatus|teres minor|subscapularis/.test(m)) return OIAI_LOOKUP.rotator_cuff;
    if (/glute/.test(m)) return OIAI_LOOKUP.gluteus;
    if (/gastrocnem|soleus|achilles|calcaneal tendon/.test(m)) return OIAI_LOOKUP.gastrocnemius_soleus;
    if (/rectus abdominis|oblique|transversus abdominis/.test(m)) return OIAI_LOOKUP.rectus_abdominis;
    if (/pectoralis|deltoid/.test(m)) return OIAI_LOOKUP.pectoralis_deltoid;
    if (/biceps|brachialis|brachioradialis|triceps|flexor|extensor|pronator|supinator/.test(m)) return OIAI_LOOKUP.biceps_forearm;
    if (/quadriceps|rectus femoris|vastus|hamstring|semitend|semimemb|sartorius|gracilis|adductor/.test(m)) return OIAI_LOOKUP.quadriceps_hamstrings;
  }
  return OIAI_LOOKUP[structureId] || null;
}

function makeInitialVisibleSystems(
  initial: BodySystemId,
  includeMuscularOnAll = false
): Record<ConcreteSystemId, boolean> {
  if (initial === "all") {
    return {
      integumentary: true,
      skeletal: true,
      muscular: includeMuscularOnAll,
      cardiovascular: true,
      respiratory: true,
      nervous: true,
      digestive: true,
      renal: true,
      lymphatic: true,
    };
  }
  return {
    integumentary: initial === "integumentary",
    skeletal: initial === "skeletal",
    muscular: initial === "muscular",
    cardiovascular: initial === "cardiovascular",
    respiratory: initial === "respiratory",
    nervous: initial === "nervous",
    digestive: initial === "digestive",
    renal: initial === "renal",
    lymphatic: initial === "lymphatic",
  };
}

function makeInitialOpacities(): Record<ConcreteSystemId, number> {
  return {
    integumentary: 22,
    skeletal: 100,
    muscular: 100,
    cardiovascular: 100,
    respiratory: 100,
    nervous: 100,
    digestive: 100,
    renal: 100,
    lymphatic: 100,
  };
}

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const _vec3 = new THREE.Vector3();
const _explodeDir = new THREE.Vector3();
const _popDir = new THREE.Vector3();
const _explodeTarget = new THREE.Vector3();
const _pinProj = new THREE.Vector3();
const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();
const _localCenterOffset = new THREE.Vector3();
const _knollTargetPos = new THREE.Vector3();

function getOrganStudioMeshLabel(mesh: THREE.Object3D): string {
  return `${(mesh.userData?.meshDisplayName as string | undefined) || ""} ${mesh.name || ""}`.toLowerCase();
}

function matchesOrganStudioMesh(mesh: THREE.Mesh, organId: OrganStudioId): boolean {
  const sId = (mesh.userData?.structureId as string | undefined) || "";
  const label = getOrganStudioMeshLabel(mesh);

  if (organId === "heart") {
    if (sId === "heart" || sId === "cardiac_valves") return true;
    if (
      /\b(femoral|popliteal|tibial|fibular|pedal|radial|ulnar|brachial|axillary|carotid|cerebral|basilar|renal|mesenteric|iliac|saphenous|jugular|portal|splenic|hepatic|gonadal|phrenic)\b/.test(
        label
      )
    ) {
      return false;
    }
    return /\b(heart|cardiac|ventricl|atrium|atrial|auricle|aort(?:a|ic)\s*(arch|root|valve|ascending)|pulmonary\s*(trunk|valve)|coronary|mitral|tricuspid|semilunar|pericardi|chordae tendineae|papillary muscle|vena cava|superior vena cava|inferior vena cava)\b/.test(
      label
    );
  }

  if (organId === "brain") {
    if (sId === "cerebrum" || sId === "circle_of_willis") return true;
    return /\b(brain|cerebr|cortex|cortical|frontal lobe|parietal lobe|temporal lobe|occipital lobe|insula|cerebell|brainstem|pons|medulla oblongata|midbrain|mesencephalon|thalam|hypothalam|corpus callosum|hippocamp|amygdala|basal ganglia|striatum|caudate|putamen|globus pallidus|circle of willis|basilar artery|anterior cerebral|middle cerebral|posterior cerebral|communicating artery|mening|dura mater|pia mater|arachnoid|falx|tentorium|ventricle|choroid plexus|pituitary|hypophysis|pineal)\b/.test(
      label
    );
  }

  if (organId === "lungs") {
    if (sId === "lungs") return true;
    return /\b(lung|pulmonar|lobar|bronch|trachea|carina|alveol|pleura|lingula|hilum of lung|larynx|cricoid|thyroid cartilage|epiglottis|arytenoid)\b/.test(
      label
    ) && !/\b(pulmonary\s*(trunk|valve))\b/.test(label);
  }

  if (organId === "kidneys") {
    if (sId === "kidneys") return true;
    return /\b(kidney|renal|ureter|adrenal|suprarenal|calyx|calyces|pelvis of kidney|nephron|hilum of kidney)\b/.test(
      label
    );
  }

  return false;
}

function isAirwayMeshForLungs(mesh: THREE.Mesh): boolean {
  const label = getOrganStudioMeshLabel(mesh);
  return /\b(trachea|bronch|cartilage|larynx|cricoid|carina|epiglottis|arytenoid|pulmonary\s*(arter|vein))\b/.test(
    label
  );
}

function resolveOrganStudioIdForStructure(
  structId?: string | null,
  meshName?: string | null
): OrganStudioId | null {
  const s = (structId || "").toLowerCase();
  const n = (meshName || "").toLowerCase();
  if (
    s === "heart" ||
    s === "cardiac_valves" ||
    /\b(heart|cardiac|ventricle|atrium|coronary|aorta|mitral|tricuspid|pericard)\b/.test(n)
  ) {
    return "heart";
  }
  if (
    s === "cerebrum" ||
    s === "circle_of_willis" ||
    /\b(brain|cerebr|cerebell|brainstem|pons|medulla|thalam|circle of willis|frontal|parietal|temporal|occipital)\b/.test(
      n
    )
  ) {
    return "brain";
  }
  if (
    s === "lungs" ||
    /\b(lung|bronch|trachea|pleura|pulmonary)\b/.test(n)
  ) {
    return "lungs";
  }
  if (
    s === "kidneys" ||
    /\b(kidney|renal|ureter|adrenal|suprarenal)\b/.test(n)
  ) {
    return "kidneys";
  }
  return null;
}

function getCameraCoords(p: CameraPreset): {
  pos: [number, number, number];
  look: [number, number, number];
} {
  switch (p) {
    case "anterior":
      return { pos: [0, 0.45, 5.45], look: [0, 0.36, 0] };
    case "lateral":
      return { pos: [5.2, 0.45, 0.3], look: [0, 0.36, 0] };
    case "posterior":
      return { pos: [0, 0.48, -5.2], look: [0, 0.38, 0] };
    case "head_neck":
      return { pos: [0.38, 2.08, 1.15], look: [0, 2.04, 0] };
    case "thorax":
      return { pos: [0.32, 1.32, 1.85], look: [0, 1.26, 0.03] };
    case "abdomen":
      return { pos: [-0.22, 0.94, 1.85], look: [0, 0.9, 0.0] };
    case "pelvis":
      return { pos: [0.28, 0.36, 1.42], look: [0, 0.3, -0.02] };
    case "perineum":
      return { pos: [0.06, -0.34, 0.88], look: [0, 0.25, 0.02] };
    case "upper_limb":
      return { pos: [-0.72, 1.05, 1.75], look: [-0.36, 1.0, 0.02] };
    case "lower_limb":
      return { pos: [0.48, -0.78, 2.35], look: [0, -0.82, 0.02] };
  }
}

function getMeshSelectionKey(mesh: THREE.Object3D): string {
  return (
    (mesh.userData.meshDisplayName as string | undefined) ||
    (mesh.userData.structureId as string | undefined) ||
    mesh.uuid
  );
}

function makeFallbackMedicalMaterial(
  system: ConcreteSystemId | "skin",
  rawName: string
): THREE.MeshStandardMaterial {
  const lower = rawName.toLowerCase();
  if (system === "skin") {
    return new THREE.MeshStandardMaterial({
      color: 0xdce7f5,
      roughness: 0.3,
      transparent: true,
      opacity: 0.12,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
  }
  if (system === "skeletal") {
    const isCartilage = /\b(cartilage|disc|menisc|ligament)\b/.test(lower);
    return new THREE.MeshStandardMaterial({
      color: isCartilage ? 0xa8c4e0 : 0xf7f3ea, // Crisp bone ivory
      roughness: 0.45,
      metalness: 0.08,
    });
  }
  if (system === "muscular") {
    return new THREE.MeshStandardMaterial({
      color: 0xd93842, // Rich saturated muscle red
      roughness: 0.5,
      metalness: 0.04,
    });
  }
  if (system === "cardiovascular") {
    const normName = lower.replace(/[_-]+/g, " ");
    const isVein =
      /\b(veins?|vena|venae|v\.|vv\.|venous|venules?|vena cava|saphenous|jugular|azygos|sinus|portal|pampiniform|basilic|cephalic|coronary sinus|cardiac vein)[lr]?\b/.test(
        normName
      ) && !/\b(arter(?:y|ies|ia|iae)?|aort(?:a|ic)?)[lr]?\b/.test(normName);
    return new THREE.MeshStandardMaterial({
      color: isVein ? 0x104cc9 : 0xc91220, // Royal Blue for Veins, Deep Red for Arteries
      roughness: 0.34,
      metalness: 0.03,
    });
  }
  if (system === "nervous") {
    return new THREE.MeshStandardMaterial({
      color: 0xf5bc14, // Bright neural yellow/gold
      roughness: 0.28,
      metalness: 0.1,
    });
  }
  if (system === "respiratory") {
    return new THREE.MeshStandardMaterial({
      color: 0xf27d91, // Rich pulmonary pink/rose
      roughness: 0.35,
      transparent: true,
      opacity: 0.9,
    });
  }
  if (system === "digestive") {
    const color = /\b(liver|hepat)\b/.test(lower)
      ? 0x9e3630 // Deep hepatic brown-red
      : /\b(gallbladder)\b/.test(lower)
      ? 0x1f9e6b // Biliary green
      : 0xe07a5f; // GI tract terracotta
    return new THREE.MeshStandardMaterial({
      color,
      roughness: 0.3,
    });
  }
  return new THREE.MeshStandardMaterial({
    color: 0xa83238,
    roughness: 0.3,
  });
}
/**
 * Non-Clumping Directional Explode System
 * Assigns custom directional vectors per anatomical system so that muscles, 
 * skeletal elements, neurovascular bundles, and viscera expand along natural
 * anatomical cleavage planes without awkward clumping or intersection.
 */
function applyCleanSystemExplode(
  mesh: THREE.Mesh,
  systemName: string,
  explodeValue: number
) {
  if (!mesh.userData.originalPosition) {
    mesh.userData.originalPosition = mesh.position.clone();
  }
  const orig = mesh.userData.originalPosition as THREE.Vector3;
  if (explodeValue <= 0.001) {
    mesh.position.copy(orig);
    return;
  }

  // GLB meshes bake world coordinates into geometry vertices, so use cached bbox centroid
  const refCenter =
    (mesh.userData.meshCenter as THREE.Vector3 | undefined) || orig;
  const lowerSys = systemName.toLowerCase();

  if (lowerSys.includes("muscular") || lowerSys.includes("integumentary") || lowerSys.includes("skin")) {
    _explodeDir.set(refCenter.x * 0.95, refCenter.y * 0.14, refCenter.z * 0.95 + (lowerSys.includes("integumentary") ? 0.62 : 0.35));
  } else if (lowerSys.includes("skeletal") || lowerSys.includes("bone")) {
    _explodeDir.set(refCenter.x * 0.18, refCenter.y * 0.05, refCenter.z * 0.18 - 0.12);
  } else if (lowerSys.includes("lymph")) {
    _explodeDir.set(refCenter.x * 1.15 - 0.12, refCenter.y * 0.22, refCenter.z * 0.85 - 0.08);
  } else if (lowerSys.includes("cardio") || lowerSys.includes("vessels")) {
    _explodeDir.set(refCenter.x * 1.15 + 0.12, refCenter.y * 0.25, refCenter.z * 0.9 + 0.22);
  } else if (lowerSys.includes("neuro") || lowerSys.includes("nervous")) {
    _explodeDir.set(refCenter.x * 1.05, refCenter.y * 0.22 + 0.1, refCenter.z * 0.8 - 0.28);
  } else {
    _explodeDir.set(refCenter.x * 0.85, refCenter.y * 0.2, refCenter.z * 0.95 + 0.48);
  }

  _explodeTarget.copy(orig).add(_explodeDir);
  mesh.position.lerpVectors(orig, _explodeTarget, explodeValue);
}

function findCrossLinkedStructures(
  current: AnatomicalStructureInfo,
  sex: BiologicalSex
): AnatomicalStructureInfo[] {
  const corpus = `${current.relations} ${current.bloodSupply} ${current.surfaceAnatomy}`.toLowerCase();
  const candidates = Object.values(STRUCTURE_CATALOG).filter((other) => {
    if (other.id === current.id) return false;
    if (sex === "female" && other.id === "male_reproductive") return false;
    if (
      sex === "male" &&
      (other.id === "female_reproductive" ||
        other.id === "female_external_genitalia" ||
        other.id === "mammary_glands")
    ) {
      return false;
    }
    const tokens = [
      other.pinLabel.toLowerCase(),
      ...other.name
        .toLowerCase()
        .split(/[,&()/]+/)
        .map((s) => s.trim())
        .filter((s) => s.length >= 5),
    ];
    return tokens.some((tok) => corpus.includes(tok));
  });
  return candidates.slice(0, 5);
}

export const AnatomyAtlas3D: React.FC<AnatomyAtlas3DProps> = ({
  initialSystem = "all",
  darkMode,
  onToggleDarkMode,
  sources = [],
  cases = [],
  courseUploads = [],
  tailorContext = null,
  initialStructureJump = null,
  profile,
  onAskStudyBuddy,
  onLogWeakSpot,
  onSaveCardsToRecall,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const glbInputRef = useRef<HTMLInputElement>(null);
  const grays = useGraysIndex();
  const [viewerPage, setViewerPage] = useState<number | null>(null);
  const [anatomyCardSaved, setAnatomyCardSaved] = useState(false);

  const [visibleSystems, setVisibleSystems] = useState<
    Record<ConcreteSystemId, boolean>
  >(() => makeInitialVisibleSystems(initialSystem, false));
  const [systemOpacities, setSystemOpacities] = useState<
    Record<ConcreteSystemId, number>
  >(makeInitialOpacities);
  const [activeOpacitySys, setActiveOpacitySys] = useState<ConcreteSystemId | null>(null);

  const [biologicalSex, setBiologicalSex] = useState<BiologicalSex>("male");
  const [skinToneId, setSkinToneId] = useState<string>("light");
  const [speakingStructure, setSpeakingStructure] = useState<boolean>(false);
  const [filterMode, setFilterMode] = useState<FilterTaxonomyMode>("systems");
  const [activeRegion, setActiveRegion] = useState<GraysRegionId>("all");
  const [explodeAmount, setExplodeAmount] = useState<number>(0);
  const [xrayFrame, setXrayFrame] = useState<boolean>(true);

  const [atlasDomain, setAtlasDomain] = useState<"body" | "cell">("body");
  const [cellType, setCellType] = useState<CellTypeId>("plant");
  const [selectedOrganelleId, setSelectedOrganelleId] = useState<string | null>("nucleus");

  const [explodeMode, setExplodeMode] = useState<ExplodeLayoutMode>("radial");
  const [snappedBackKeys, setSnappedBackKeys] = useState<string[]>([]);
  const [tapSnapsBack, setTapSnapsBack] = useState<boolean>(false);
  const [knollHeaders, setKnollHeaders] = useState<KnollGroupHeader[]>([]);

  const [activeOrganStudio, setActiveOrganStudio] = useState<OrganStudioId | null>(null);
  const [organStudioTab, setOrganStudioTab] = useState<OrganStudioTab>("explore");
  const [organAutoRotate, setOrganAutoRotate] = useState<boolean>(false);
  const [heartRateBpm, setHeartRateBpm] = useState<number>(72);
  const [breathingBpm, setBreathingBpm] = useState<number>(12);
  const [gfrRate, setGfrRate] = useState<number>(90);
  const [cerebralMap, setCerebralMap] = useState<number>(85);
  const [brainDeepVessels, setBrainDeepVessels] = useState<boolean>(false);

  const [systemCacheMap, setSystemCacheMap] = useState<Record<string, boolean>>({});
  const [isPrecachingAll, setIsPrecachingAll] = useState<boolean>(false);
  const [precacheStatus, setPrecacheStatus] = useState<string | null>(null);

  useEffect(() => {
    void getSystemCacheStatusMap().then(setSystemCacheMap);
  }, []);

  const handlePrecacheAllSystems = async () => {
    if (isPrecachingAll) return;
    setIsPrecachingAll(true);
    setPrecacheStatus("Starting download...");
    try {
      const res = await precacheAllGlbSystems("/models/manifest.json", (done, total, label) => {
        setPrecacheStatus(`Caching ${label} (${done}/${total})...`);
      });
      const updatedMap = await getSystemCacheStatusMap();
      setSystemCacheMap(updatedMap);
      setPrecacheStatus(
        res.success
          ? "⚡ All 10 systems cached offline! Ready for 0% Wi-Fi hospital basements."
          : `⚡ Cached ${res.cachedCount} systems.`
      );
    } catch {
      setPrecacheStatus("Pre-caching interrupted. Please retry.");
    } finally {
      setIsPrecachingAll(false);
      setTimeout(() => setPrecacheStatus(null), 7000);
    }
  };

  const [floatingWindow, setFloatingWindow] = useState<boolean>(false);
  const [floatPos, setFloatPos] = useState({ x: 40, y: 80 });
  const [floatSize, setFloatSize] = useState({ width: 920, height: 620 });
  const [showAttachments, setShowAttachments] = useState<boolean>(false);
  const [clipMode, setClipMode] = useState<ClipPlaneMode>("off");
  const [clipSlicePercent, setClipSlicePercent] = useState<number>(0);
  const [cardiacPulse, setCardiacPulse] = useState<boolean>(true);
  const [showPins, setShowPins] = useState<boolean>(false);
  const [plateTab, setPlateTab] = useState<PlateDetailTab>("overview");
  const [plateCollapsed, setPlateCollapsed] = useState<boolean>(
    () => typeof window !== "undefined" && window.innerWidth < 768
  );
  const [plateHidden, setPlateHidden] = useState<boolean>(
    () => typeof window !== "undefined" && window.innerWidth < 768
  );
  const [dockHidden, setDockHidden] = useState<boolean>(
    () => typeof window !== "undefined" && window.innerWidth < 768
  );
  const [hudExpanded, setHudExpanded] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [searchOpen, setSearchOpen] = useState<boolean>(false);
  const [treeOpen, setTreeOpen] = useState<boolean>(false);

  const [selectedStructure, setSelectedStructure] =
    useState<AnatomicalStructureInfo | null>(() => {
      if (initialSystem !== "all") {
        return (
          Object.values(STRUCTURE_CATALOG).find(
            (s) => s.system === initialSystem
          ) || STRUCTURE_CATALOG.heart
        );
      }
      return STRUCTURE_CATALOG.heart;
    });
  const [selectedMeshName, setSelectedMeshName] = useState<string | null>(null);

  const [hiddenKeys, setHiddenKeys] = useState<string[]>([]);
  const [isolatedKey, setIsolatedKey] = useState<string | null>(null);
  const [ghostOthers, setGhostOthers] = useState<boolean>(false);
  const [popOutSelected, setPopOutSelected] = useState<boolean>(false);
  const [autoSpotlight, setAutoSpotlight] = useState<boolean>(false);
  const [peelMode, setPeelMode] = useState<boolean>(false);
  const [peelLayer, setPeelLayer] = useState<0 | 1 | 2 | 3>(0);
  const [hoveredInfo, setHoveredInfo] = useState<HoveredStructureState | null>(
    null
  );

  const [modelMode, setModelMode] = useState<"procedural" | "glb">("procedural");
  const [glbStatus, setGlbStatus] = useState<string | null>(null);
  const [glbAttribution, setGlbAttribution] = useState<string | null>(null);
  const [glbMeshEntries, setGlbMeshEntries] = useState<GlbSearchEntry[]>([]);
  const [uploadCategory, setUploadCategory] = useState<PackCategory>("anatomy");
  const [compressionPreset, setCompressionPreset] =
    useState<CompressionPreset>("compact");
  const [showPathology, setShowPathology] = useState<boolean>(true);
  const [pathologyMeshCount, setPathologyMeshCount] = useState<number>(0);
  const [packProgressPct, setPackProgressPct] = useState<number | null>(null);
  const [savedPacksList, setSavedPacksList] = useState<
    Array<{
      id: string;
      label: string;
      category: PackCategory;
      sizeBytes: number;
      originalBytes?: number;
      systemHint?: LoaderConcreteSystemId;
      source: "repo" | "cache";
      url?: string;
      glbBuffer?: ArrayBuffer;
    }>
  >([]);

  const [osceMenuOpen, setOsceMenuOpen] = useState<boolean>(false);
  const [osceMode, setOsceMode] = useState<OsceExamMode | null>(null);
  const [osceStations, setOsceStations] = useState<OsceStation[]>([]);
  const [osceIndex, setOsceIndex] = useState<number>(0);
  const [oscePicked, setOscePicked] = useState<number | null>(null);
  const [osceTimedOut, setOsceTimedOut] = useState<boolean>(false);
  const [osceTimeLeft, setOsceTimeLeft] = useState<number>(30);
  const [osceScore, setOsceScore] = useState<number>(0);
  const [osceLoggedWeakCount, setOsceLoggedWeakCount] = useState<number>(0);
  const [osceFinished, setOsceFinished] = useState<boolean>(false);
  const [oscePeelFeedback, setOscePeelFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [osceShowHint, setOsceShowHint] = useState<boolean>(false);
  const [osceShowCorrelates, setOsceShowCorrelates] = useState<boolean>(false);

  const [contextLost, setContextLost] = useState<boolean>(false);
  const [preset, setPreset] = useState<CameraPreset>("anterior");

  const [labOpen, setLabOpen] = useState<boolean>(false);
  const [selectedSourceId, setSelectedSourceId] = useState<string>("");
  const [customLoText, setCustomLoText] = useState<string>("");
  const [labLoading, setLabLoading] = useState<boolean>(false);
  const [labError, setLabError] = useState<string | null>(null);
  const [dissectionGuide, setDissectionGuide] =
    useState<DissectionPrepResult | null>(null);
  const [spotterAnswers, setSpotterAnswers] = useState<Record<number, number>>(
    {}
  );
  const [loHighlightedIds, setLoHighlightedIds] = useState<string[]>([]);
  const [aiTutorOpen, setAiTutorOpen] = useState<boolean>(false);
  const [aiTutorInput, setAiTutorInput] = useState<string>("");
  const [aiTutorLoading, setAiTutorLoading] = useState<boolean>(false);
  const [aiTutorError, setAiTutorError] = useState<string | null>(null);
  const [aiTutorMessages, setAiTutorMessages] = useState<AnatomyTutorMessage[]>([]);
  const [aiTutorSpotterPicked, setAiTutorSpotterPicked] = useState<Record<string, number>>({});

  const [pdfSession, setPdfSession] = useState<LoadedPdfSession | null>(null);
  const [pdfFromPage, setPdfFromPage] = useState<number>(1);
  const [pdfToPage, setPdfToPage] = useState<number>(10);
  const [pdfKeyword, setPdfKeyword] = useState<string>("");
  const [pdfLoading, setPdfLoading] = useState<boolean>(false);
  const [scannedPdfBase64, setScannedPdfBase64] = useState<string | undefined>(
    undefined
  );

  // Refs synced to Three.js loop
  const visibleSystemsRef = useRef(visibleSystems);
  const systemOpacitiesRef = useRef(systemOpacities);
  const biologicalSexRef = useRef<BiologicalSex>(biologicalSex);
  const skinToneIdRef = useRef<string>(skinToneId);
  const onLocateClickRef = useRef<((hitMesh: THREE.Object3D) => void) | null>(null);
  const filterModeRef = useRef<FilterTaxonomyMode>(filterMode);
  const activeRegionRef = useRef<GraysRegionId>(activeRegion);
  const explodeRef = useRef<number>(explodeAmount);
  const xrayRef = useRef<boolean>(xrayFrame);
  const showAttachmentsRef = useRef<boolean>(showAttachments);
  const darkModeRef = useRef<boolean>(darkMode);
  const selectedIdRef = useRef<string | null>(selectedStructure?.id || "heart");
  const selectedMeshNameRef = useRef<string | null>(selectedMeshName);
  const hoveredKeyRef = useRef<string | null>(null);
  const hiddenKeysRef = useRef<string[]>(hiddenKeys);
  const isolatedKeyRef = useRef<string | null>(isolatedKey);
  const ghostOthersRef = useRef<boolean>(ghostOthers);
  const popOutSelectedRef = useRef<boolean>(popOutSelected);
  const autoSpotlightRef = useRef<boolean>(autoSpotlight);
  const peelModeRef = useRef<boolean>(peelMode);
  const clipModeRef = useRef<ClipPlaneMode>(clipMode);
  const clipSlicePercentRef = useRef<number>(clipSlicePercent);
  const cardiacPulseRef = useRef<boolean>(cardiacPulse);
  const showPinsRef = useRef<boolean>(showPins);
  const loHighlightedIdsRef = useRef<string[]>(loHighlightedIds);
  const osceModeRef = useRef<OsceExamMode | null>(osceMode);
  const showPathologyRef = useRef<boolean>(showPathology);
  const atlasDomainRef = useRef<"body" | "cell">(atlasDomain);
  const cellTypeRef = useRef<CellTypeId>(cellType);
  const selectedOrganelleIdRef = useRef<string | null>(selectedOrganelleId);
  const explodeModeRef = useRef<ExplodeLayoutMode>(explodeMode);
  const snappedBackKeysRef = useRef<string[]>(snappedBackKeys);
  const tapSnapsBackRef = useRef<boolean>(tapSnapsBack);
  const knollHeadersRef = useRef<KnollGroupHeader[]>(knollHeaders);
  const activeOrganStudioRef = useRef<OrganStudioId | null>(activeOrganStudio);
  const organStudioTabRef = useRef<OrganStudioTab>(organStudioTab);
  const organAutoRotateRef = useRef<boolean>(organAutoRotate);
  const heartRateBpmRef = useRef<number>(heartRateBpm);
  const breathingBpmRef = useRef<number>(breathingBpm);
  const gfrRateRef = useRef<number>(gfrRate);
  const cerebralMapRef = useRef<number>(cerebralMap);
  const brainDeepVesselsRef = useRef<boolean>(brainDeepVessels);
  const explodeDisplayRef = useRef<number>(0);
  const visualDirtyRef = useRef<boolean>(true);
  const pinElementsRef = useRef<Record<string, HTMLButtonElement | null>>({});
  const knollHeaderElementsRef = useRef<Record<string, HTMLDivElement | null>>({});
  const cellPinElementsRef = useRef<Record<string, HTMLButtonElement | null>>({});

  const defaultCam = getCameraCoords("anterior");
  const cameraTweenRef = useRef<{
    active: boolean;
    pos: THREE.Vector3;
    look: THREE.Vector3;
  }>({
    active: false,
    pos: new THREE.Vector3(...defaultCam.pos),
    look: new THREE.Vector3(...defaultCam.look),
  });
  const requestRenderFnRef = useRef<((markDirty?: boolean) => void) | null>(
    null
  );
  const focusKeyFnRef = useRef<((targetKey: string) => boolean) | null>(null);
  const recomputeKnollLayoutFnRef = useRef<((frameCamera?: boolean) => void) | null>(
    null
  );
  const rebuildCellSceneFnRef = useRef<((nextType: CellTypeId) => void) | null>(
    null
  );
  const enterOrganStudioFnRef = useRef<((organId: OrganStudioId) => void) | null>(
    null
  );
  const focusOrganSubPartFnRef = useRef<
    ((organId: OrganStudioId, query: string) => void) | null
  >(null);
  const capturePngFnRef = useRef<(() => string | null) | null>(null);
  const swapGlbSceneFnRef = useRef<((loaded: LoadedGlbAnatomy) => void) | null>(
    null
  );
  const mergeGlbSceneFnRef = useRef<((loaded: LoadedGlbAnatomy) => void) | null>(
    null
  );
  const removePackByIdFnRef = useRef<((packId: string) => void) | null>(null);
  const rigTransformRef = useRef<RigNormalizationTransform | undefined>(
    undefined
  );
  const uploadReplaceModeRef = useRef<boolean>(false);
  const restoreProceduralFnRef = useRef<(() => void) | null>(null);
  const isSoftwareGlRef = useRef<boolean>(false);

  const selectedSourcesList = useMemo(
    () => sources.filter((s) => s.selected),
    [sources]
  );

  const activeSystemCount = useMemo(
    () => ATLAS_SYSTEM_IDS.filter((id) => visibleSystems[id]).length,
    [visibleSystems]
  );

  const activeSelectionKey = useMemo(
    () => selectedMeshName || selectedStructure?.id || null,
    [selectedMeshName, selectedStructure?.id]
  );

  const activeDisplayTitle = useMemo(
    () => selectedMeshName || selectedStructure?.name || "Full Human Atlas",
    [selectedMeshName, selectedStructure?.name]
  );

  const currentOsceStation = useMemo(
    () => (osceMode && !osceFinished ? osceStations[osceIndex] || null : null),
    [osceMode, osceFinished, osceStations, osceIndex]
  );

  const activeMuscleDetail = useMemo(() => {
    if (!selectedStructure) return null;
    const isMuscleOrFascia =
      selectedStructure.system === "muscular" ||
      (selectedMeshName !== null &&
        /\b(muscle|tendon|retinaculum|fascia|aponeurosis|ligament|bursa|bursal|bursar|bursae|sheath|tarsus|sphincter|diaphragm|platysma)\b/i.test(
          selectedMeshName
        ));
    if (!isMuscleOrFascia) return null;
    return resolveMuscleDetails(selectedMeshName, selectedStructure.id);
  }, [selectedStructure, selectedMeshName]);

  const activeOiai = useMemo(() => {
    if (!selectedStructure) return null;
    if (activeMuscleDetail) {
      return {
        origin: activeMuscleDetail.origin,
        insertion: activeMuscleDetail.insertion,
        action: activeMuscleDetail.action,
        innervation: activeMuscleDetail.innervation,
      };
    }
    return resolveDynamicOiai(selectedStructure.id, selectedMeshName);
  }, [selectedStructure, selectedMeshName, activeMuscleDetail]);

  const crossLinkedStructures = useMemo(() => {
    if (!selectedStructure) return [];
    return findCrossLinkedStructures(selectedStructure, biologicalSex);
  }, [selectedStructure, biologicalSex]);

  const sexFilteredGlbEntries = useMemo(() => {
    return glbMeshEntries.filter((entry) => {
      const n = entry.displayName.toLowerCase();
      if (biologicalSex === "female") {
        if (
          entry.structureId === "male_reproductive" ||
          /\b(testis|testes|testicular|pampiniform|prostate|penis|glans penis|corpus cavernosum|corpus spongiosum|scrotum|epididym|ductus deferens|seminal|male urethra|bulbospongios)\b/.test(
            n
          )
        ) {
          return false;
        }
      } else {
        if (
          entry.structureId === "female_reproductive" ||
          entry.structureId === "female_external_genitalia" ||
          entry.structureId === "mammary_glands" ||
          /\b(uterus|uterine|ovary|ovaries|ovarian|fallopian|infundibulum|fimbriae|cervix|vagina|vaginal|clitor|prepuce|vestibular|bartholin|introitus|labia|labium|mons pubis|perineal body|broad ligament|round ligament of uterus|uterosacral|suspensory ligament|female urethra|mammary|breast|areola|nipple)\b/.test(
            n
          )
        ) {
          return false;
        }
      }
      return true;
    });
  }, [glbMeshEntries, biologicalSex]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const catalogList = Object.values(STRUCTURE_CATALOG).filter((s) => {
      if (biologicalSex === "female" && s.id === "male_reproductive") return false;
      if (
        biologicalSex === "male" &&
        (s.id === "female_reproductive" ||
          s.id === "female_external_genitalia" ||
          s.id === "mammary_glands")
      ) {
        return false;
      }
      return true;
    });
    if (!q) return catalogList;
    return catalogList.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.pinLabel.toLowerCase().includes(q) ||
        s.systemLabel.toLowerCase().includes(q) ||
        s.graysChapter.toLowerCase().includes(q) ||
        s.relations.toLowerCase().includes(q) ||
        s.clinicalPearl.toLowerCase().includes(q)
    );
  }, [searchQuery, biologicalSex]);

  const glbSearchResults = useMemo(() => {
    if (modelMode !== "glb" || sexFilteredGlbEntries.length === 0) return [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return sexFilteredGlbEntries.slice(0, 20);
    return sexFilteredGlbEntries
      .filter(
        (m) =>
          m.displayName.toLowerCase().includes(q) ||
          m.systemLabel.toLowerCase().includes(q)
      )
      .slice(0, 30);
  }, [modelMode, sexFilteredGlbEntries, searchQuery]);

  const visiblePinStructures = useMemo(() => {
    if (osceMode || !showPins) return [];
    const allItems = Object.values(STRUCTURE_CATALOG).filter((s) => {
      if (biologicalSex === "female" && s.id === "male_reproductive") return false;
      if (
        biologicalSex === "male" &&
        (s.id === "female_reproductive" ||
          s.id === "female_external_genitalia" ||
          s.id === "mammary_glands")
      ) {
        return false;
      }
      return true;
    });
    if (loHighlightedIds.length > 0) {
      return allItems.filter(
        (s) => loHighlightedIds.includes(s.id) || s.id === selectedStructure?.id
      );
    }
    if (filterMode === "regions" && activeRegion !== "all") {
      return allItems.filter(
        (s) =>
          (s.graysRegion === activeRegion && visibleSystems[s.system]) ||
          s.id === selectedStructure?.id
      );
    }
    if (activeSystemCount === 1) {
      return allItems.filter(
        (s) => visibleSystems[s.system] || s.id === selectedStructure?.id
      );
    }
    const coreDefaults = new Set([
      "cerebrum",
      "circle_of_willis",
      "brachial_plexus",
      "heart",
      "lungs",
      "liver_gallbladder",
      "kidneys",
      "femoral_triangle",
      "sciatic_nerve",
      "lower_limb_bones",
      "pectoralis_deltoid",
      "quadriceps_hamstrings",
    ]);
    return allItems.filter(
      (s) =>
        (coreDefaults.has(s.id) && visibleSystems[s.system]) ||
        s.id === selectedStructure?.id
    );
  }, [
    osceMode,
    showPins,
    biologicalSex,
    loHighlightedIds,
    filterMode,
    activeRegion,
    visibleSystems,
    activeSystemCount,
    selectedStructure?.id,
  ]);

  useEffect(() => {
    setVisibleSystems(makeInitialVisibleSystems(initialSystem, false));
    if (initialSystem !== "all") {
      setFilterMode("systems");
      const first = Object.values(STRUCTURE_CATALOG).find(
        (s) => s.system === initialSystem
      );
      if (first) {
        setSelectedStructure(first);
        setSelectedMeshName(null);
      }
    }
  }, [initialSystem]);

  useEffect(() => {
    visibleSystemsRef.current = visibleSystems;
    requestRenderFnRef.current?.(true);
  }, [visibleSystems]);

  useEffect(() => {
    systemOpacitiesRef.current = systemOpacities;
    requestRenderFnRef.current?.(true);
  }, [systemOpacities]);

  useEffect(() => {
    biologicalSexRef.current = biologicalSex;
    requestRenderFnRef.current?.(true);
  }, [biologicalSex]);

  useEffect(() => {
    skinToneIdRef.current = skinToneId;
    requestRenderFnRef.current?.(true);
  }, [skinToneId]);

  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  useEffect(() => {
    filterModeRef.current = filterMode;
    requestRenderFnRef.current?.(true);
  }, [filterMode]);

  useEffect(() => {
    activeRegionRef.current = activeRegion;
    requestRenderFnRef.current?.(true);
  }, [activeRegion]);

  useEffect(() => {
    explodeRef.current = explodeAmount;
    requestRenderFnRef.current?.(true);
  }, [explodeAmount]);

  useEffect(() => {
    xrayRef.current = xrayFrame;
    requestRenderFnRef.current?.(true);
  }, [xrayFrame]);

  useEffect(() => {
    showAttachmentsRef.current = showAttachments;
    if (showAttachments) {
      setVisibleSystems((prev) => ({ ...prev, skeletal: true }));
    }
    requestRenderFnRef.current?.(true);
  }, [showAttachments]);

  useEffect(() => {
    darkModeRef.current = darkMode;
    requestRenderFnRef.current?.(true);
  }, [darkMode]);

  useEffect(() => {
    selectedIdRef.current = selectedStructure?.id || null;
    requestRenderFnRef.current?.(true);
  }, [selectedStructure]);

  useEffect(() => {
    selectedMeshNameRef.current = selectedMeshName;
    requestRenderFnRef.current?.(true);
  }, [selectedMeshName]);

  useEffect(() => {
    hiddenKeysRef.current = hiddenKeys;
    requestRenderFnRef.current?.(true);
  }, [hiddenKeys]);

  useEffect(() => {
    isolatedKeyRef.current = isolatedKey;
    requestRenderFnRef.current?.(true);
  }, [isolatedKey]);

  useEffect(() => {
    ghostOthersRef.current = ghostOthers;
    requestRenderFnRef.current?.(true);
  }, [ghostOthers]);

  useEffect(() => {
    popOutSelectedRef.current = popOutSelected;
    requestRenderFnRef.current?.(true);
    if (popOutSelected && activeSelectionKey) {
      requestAnimationFrame(() => {
        focusKeyFnRef.current?.(activeSelectionKey);
      });
    }
  }, [popOutSelected, activeSelectionKey]);

  useEffect(() => {
    autoSpotlightRef.current = autoSpotlight;
    if (autoSpotlight) setGhostOthers(true);
    requestRenderFnRef.current?.(true);
  }, [autoSpotlight]);

  useEffect(() => {
    peelModeRef.current = peelMode;
    requestRenderFnRef.current?.(true);
  }, [peelMode]);

  useEffect(() => {
    clipModeRef.current = clipMode;
    requestRenderFnRef.current?.(true);
  }, [clipMode]);

  useEffect(() => {
    clipSlicePercentRef.current = clipSlicePercent;
    requestRenderFnRef.current?.(true);
  }, [clipSlicePercent]);

  useEffect(() => {
    cardiacPulseRef.current = cardiacPulse;
    requestRenderFnRef.current?.(true);
  }, [cardiacPulse]);

  useEffect(() => {
    showPinsRef.current = showPins;
    requestRenderFnRef.current?.(true);
  }, [showPins]);

  useEffect(() => {
    showPathologyRef.current = showPathology;
    requestRenderFnRef.current?.(true);
  }, [showPathology]);

  useEffect(() => {
    loHighlightedIdsRef.current = loHighlightedIds;
    requestRenderFnRef.current?.(true);
  }, [loHighlightedIds]);

  useEffect(() => {
    osceModeRef.current = osceMode;
    requestRenderFnRef.current?.(true);
  }, [osceMode]);

  useEffect(() => {
    atlasDomainRef.current = atlasDomain;
    setHoveredInfo(null);
    requestRenderFnRef.current?.(true);
  }, [atlasDomain]);

  useEffect(() => {
    cellTypeRef.current = cellType;
    rebuildCellSceneFnRef.current?.(cellType);
    requestRenderFnRef.current?.(true);
  }, [cellType]);

  useEffect(() => {
    selectedOrganelleIdRef.current = selectedOrganelleId;
    requestRenderFnRef.current?.(true);
  }, [selectedOrganelleId]);

  useEffect(() => {
    explodeModeRef.current = explodeMode;
    recomputeKnollLayoutFnRef.current?.(true);
    requestRenderFnRef.current?.(true);
  }, [explodeMode]);

  useEffect(() => {
    recomputeKnollLayoutFnRef.current?.(false);
  }, [visibleSystems, biologicalSex]);

  useEffect(() => {
    snappedBackKeysRef.current = snappedBackKeys;
    requestRenderFnRef.current?.(true);
  }, [snappedBackKeys]);

  useEffect(() => {
    tapSnapsBackRef.current = tapSnapsBack;
    requestRenderFnRef.current?.(true);
  }, [tapSnapsBack]);

  useEffect(() => {
    knollHeadersRef.current = knollHeaders;
    requestRenderFnRef.current?.(true);
  }, [knollHeaders]);

  useEffect(() => {
    activeOrganStudioRef.current = activeOrganStudio;
    if (activeOrganStudio) {
      enterOrganStudioFnRef.current?.(activeOrganStudio);
    }
    requestRenderFnRef.current?.(true);
  }, [activeOrganStudio]);

  useEffect(() => {
    organStudioTabRef.current = organStudioTab;
    requestRenderFnRef.current?.(true);
  }, [organStudioTab]);

  useEffect(() => {
    organAutoRotateRef.current = organAutoRotate;
    requestRenderFnRef.current?.(true);
  }, [organAutoRotate]);

  useEffect(() => {
    heartRateBpmRef.current = heartRateBpm;
    requestRenderFnRef.current?.(true);
  }, [heartRateBpm]);

  useEffect(() => {
    breathingBpmRef.current = breathingBpm;
    requestRenderFnRef.current?.(true);
  }, [breathingBpm]);

  useEffect(() => {
    gfrRateRef.current = gfrRate;
    requestRenderFnRef.current?.(true);
  }, [gfrRate]);

  useEffect(() => {
    cerebralMapRef.current = cerebralMap;
    requestRenderFnRef.current?.(true);
  }, [cerebralMap]);

  useEffect(() => {
    brainDeepVesselsRef.current = brainDeepVessels;
    requestRenderFnRef.current?.(true);
  }, [brainDeepVessels]);

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      requestRenderFnRef.current?.(true);
    });
    return () => cancelAnimationFrame(id);
  }, [visiblePinStructures, showPins]);

  useEffect(() => {
    return () => {
      if (pdfSession) {
        void pdfSession.destroy();
      }
    };
  }, [pdfSession]);

  const applyCameraPreset = useCallback((p: CameraPreset) => {
    setPreset(p);
    const { pos, look } = getCameraCoords(p);
    _targetPos.set(...pos);
    _targetLook.set(...look);
    cameraTweenRef.current = {
      active: true,
      pos: _targetPos.clone(),
      look: _targetLook.clone(),
    };
    requestRenderFnRef.current?.();
  }, []);

  const focusCurrentStructure = useCallback(
    (fallbackRegion?: GraysRegionId, overrideKey?: string) => {
      const key = overrideKey || activeSelectionKey;
      if (key && focusKeyFnRef.current?.(key)) {
        return;
      }
      if (fallbackRegion) {
        const rMeta = GRAYS_REGIONS.find((r) => r.id === fallbackRegion);
        if (rMeta) applyCameraPreset(rMeta.camera);
      }
    },
    [activeSelectionKey, applyCameraPreset]
  );

  // OSCE Countdown Timer
  useEffect(() => {
    if (
      !osceMode ||
      osceMode === "peel" ||
      osceFinished ||
      !currentOsceStation ||
      oscePicked !== null ||
      osceTimedOut
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      setOsceTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          setOsceTimedOut(true);
          onLogWeakSpot?.(
            currentOsceStation.topic,
            "anatomy",
            `Timed out (${osceMode}): ${currentOsceStation.prompt}`
          );
          setOsceLoggedWeakCount((c) => c + 1);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [
    osceMode,
    osceFinished,
    currentOsceStation,
    oscePicked,
    osceTimedOut,
    onLogWeakSpot,
  ]);

  const prepareCameraForOsceStation = useCallback(
    (modeName: OsceExamMode, station: OsceStation) => {
      const struct = STRUCTURE_CATALOG[station.structureId];
      if (!struct) return;

      if (modeName === "peel") {
        setVisibleSystems(makeInitialVisibleSystems("all", true));
        setXrayFrame(false);
        setHiddenKeys([]);
        setIsolatedKey(null);
        setGhostOthers(false);
        setSelectedStructure(STRUCTURE_CATALOG.pectoralis_deltoid);
        setSelectedMeshName(null);
        setOscePeelFeedback(null);
        setOsceShowHint(false);
        const rMeta = GRAYS_REGIONS.find((r) => r.id === struct.graysRegion);
        if (rMeta) applyCameraPreset(rMeta.camera);
      } else if (modeName === "locate") {
        setIsolatedKey(null);
        setGhostOthers(false);
        setHiddenKeys([]);
        setSelectedStructure(null);
        setSelectedMeshName(null);
        setOscePeelFeedback(null);
        setOsceShowHint(false);
        setVisibleSystems((prev) => ({
          ...prev,
          skeletal: true,
          [struct.system]: true,
          integumentary: false,
          muscular: struct.system === "muscular",
        }));
        const rMeta = GRAYS_REGIONS.find((r) => r.id === struct.graysRegion);
        if (rMeta) applyCameraPreset(rMeta.camera);
      } else {
        setIsolatedKey(null);
        setGhostOthers(false);
        setHiddenKeys([]);
        setSelectedStructure(struct);
        setSelectedMeshName(null);
        setVisibleSystems((prev) => ({
          ...prev,
          [struct.system]: true,
          ...(struct.system !== "muscular" && struct.system !== "skeletal"
            ? { muscular: false }
            : {}),
        }));
        requestAnimationFrame(() => {
          focusCurrentStructure(struct.graysRegion, struct.id);
        });
      }
    },
    [applyCameraPreset, focusCurrentStructure]
  );

  const startOsceMode = (chosenMode: OsceExamMode, priorityStructureId?: string) => {
    setOsceMenuOpen(false);
    setSearchOpen(false);
    setLabOpen(false);
    setFilterMode("systems");

    const sexFilteredAll = Object.values(STRUCTURE_CATALOG).filter((s) => {
      if (biologicalSex === "female" && s.id === "male_reproductive") return false;
      if (
        biologicalSex === "male" &&
        (s.id === "female_reproductive" || s.id === "mammary_glands")
      ) {
        return false;
      }
      return true;
    });

    let stations: OsceStation[] = [];

    if (chosenMode === "spotter") {
      const pool =
        activeRegion !== "all"
          ? sexFilteredAll.filter((s) => s.graysRegion === activeRegion)
          : sexFilteredAll;
      const pickedStructs = shuffleArray(
        pool.length >= 4 ? pool : sexFilteredAll
      ).slice(0, 6);
      stations = pickedStructs.map((target, idx) => {
        const distractors = shuffleArray(
          sexFilteredAll.filter((s) => s.id !== target.id)
        ).slice(0, 3);
        const rawOpts = shuffleArray([target, ...distractors]);
        return {
          id: `spot_${target.id}_${idx}`,
          structureId: target.id,
          topic: target.pinLabel,
          prompt: `Identify the highlighted structure (${target.graysChapter.split("·")[0].trim()}).`,
          options: rawOpts.map((o) => o.name),
          correctIndex: rawOpts.findIndex((o) => o.id === target.id),
          explanation: `${target.relations} ${target.clinicalPearl}`,
        };
      });
    } else if (chosenMode === "locate") {
      const pool =
        activeRegion !== "all"
          ? sexFilteredAll.filter((s) => s.graysRegion === activeRegion)
          : sexFilteredAll;
      const priority = priorityStructureId
        ? STRUCTURE_CATALOG[priorityStructureId]
        : undefined;
      const basePool = pool.length >= 4 ? pool : sexFilteredAll;
      const shuffledRest = shuffleArray(
        priority ? basePool.filter((s) => s.id !== priority.id) : basePool
      );
      const pickedStructs = priority
        ? [priority, ...shuffledRest].slice(0, 6)
        : shuffledRest.slice(0, 6);
      stations = pickedStructs.map((target, idx) => ({
        id: `loc_${target.id}_${idx}`,
        structureId: target.id,
        topic: target.pinLabel,
        prompt: `Click directly on the 3D model to locate: ${target.name}`,
        options: [],
        correctIndex: 0,
        explanation: `${target.surfaceAnatomy} ${target.clinicalPearl}`,
        hint: target.surfaceAnatomy,
      }));
    } else if (chosenMode === "peel") {
      const chosenPeels = shuffleArray(PEEL_TARGETS).slice(0, 4);
      stations = chosenPeels.map((p, idx) => {
        const target = STRUCTURE_CATALOG[p.structureId] || STRUCTURE_CATALOG.heart;
        return {
          id: `peel_${target.id}_${idx}`,
          structureId: target.id,
          topic: target.pinLabel,
          prompt: `Dissect superficial layers down to expose and click: ${target.name}`,
          options: [],
          correctIndex: 0,
          explanation: `${target.surfaceAnatomy} ${target.relations}`,
          hint: p.hint,
        };
      });
    } else if (chosenMode === "danger_zones") {
      stations = shuffleArray(DANGER_ZONE_BANK).slice(0, 6);
    } else {
      stations = shuffleArray(RELATIONS_DRILL_BANK).slice(0, 6);
    }

    setOsceMode(chosenMode);
    setOsceStations(stations);
    setOsceIndex(0);
    setOscePicked(null);
    setOsceTimedOut(false);
    setOsceScore(0);
    setOsceLoggedWeakCount(0);
    setOsceFinished(false);
    setOscePeelFeedback(null);
    setOsceShowHint(false);
    setOsceShowCorrelates(false);
    setOsceTimeLeft(chosenMode === "spotter" ? 30 : 40);

    if (stations[0]) {
      prepareCameraForOsceStation(chosenMode, stations[0]);
    }
  };

  const exitOsceMode = () => {
    setOsceMode(null);
    setOsceStations([]);
    setOsceFinished(false);
    setOscePicked(null);
    setOsceTimedOut(false);
    setOscePeelFeedback(null);
    setHiddenKeys([]);
    setIsolatedKey(null);
    setGhostOthers(false);
    setXrayFrame(true);
    setSystemOpacities(makeInitialOpacities());
    setVisibleSystems(makeInitialVisibleSystems(initialSystem, false));
  };

  const handleAnswerOsceMcq = (optionIdx: number) => {
    if (!currentOsceStation || oscePicked !== null || osceTimedOut) return;
    setOscePicked(optionIdx);
    if (optionIdx === currentOsceStation.correctIndex) {
      setOsceScore((s) => s + 1);
    } else {
      onLogWeakSpot?.(
        currentOsceStation.topic,
        "anatomy",
        `${currentOsceStation.prompt} — Correct: ${currentOsceStation.options[currentOsceStation.correctIndex]}`
      );
      setOsceLoggedWeakCount((c) => c + 1);
    }
  };

  const handleConfirmPeelTarget = () => {
    if (!currentOsceStation || osceMode !== "peel" || oscePeelFeedback?.ok) return;
    const target = STRUCTURE_CATALOG[currentOsceStation.structureId];
    if (!target) return;

    if (selectedStructure?.id === target.id) {
      setOscePeelFeedback({
        ok: true,
        message: `Exposed & confirmed ${target.pinLabel}! ${currentOsceStation.explanation}`,
      });
      setOsceScore((s) => s + 1);
    } else {
      const clickedName = selectedStructure?.pinLabel || "nothing";
      setOscePeelFeedback({
        ok: false,
        message: `You currently have "${clickedName}" selected. Hide or toggle superficial layers until you can click ${target.pinLabel} directly.`,
      });
      onLogWeakSpot?.(
        target.pinLabel,
        "anatomy",
        `Layer dissection miss: selected ${clickedName} instead of exposing ${target.name}.`
      );
      setOsceLoggedWeakCount((c) => c + 1);
    }
  };

  const handleNextOsceStation = () => {
    if (!osceMode) return;
    const nextIdx = osceIndex + 1;
    if (nextIdx >= osceStations.length) {
      setOsceFinished(true);
      return;
    }
    setOsceIndex(nextIdx);
    setOscePicked(null);
    setOsceTimedOut(false);
    setOscePeelFeedback(null);
    setOsceShowHint(false);
    setOsceShowCorrelates(false);
    setOsceTimeLeft(osceMode === "spotter" ? 30 : 40);
    prepareCameraForOsceStation(osceMode, osceStations[nextIdx]);
  };

  useEffect(() => {
    onLocateClickRef.current = (hitMesh: THREE.Object3D) => {
      if (
        osceMode !== "locate" ||
        osceFinished ||
        !currentOsceStation ||
        oscePicked !== null ||
        osceTimedOut
      ) {
        return;
      }
      const hitId = hitMesh.userData.structureId as string;
      const hitName =
        (hitMesh.userData.meshDisplayName as string | undefined) ||
        STRUCTURE_CATALOG[hitId]?.pinLabel ||
        hitId ||
        "Selected Structure";
      const target = STRUCTURE_CATALOG[currentOsceStation.structureId];
      if (!target) return;

      const isCorrect = hitId === target.id;
      setSelectedStructure(target);
      setSelectedMeshName(null);

      if (isCorrect) {
        setOscePicked(1);
        setOsceScore((s) => s + 1);
        setOscePeelFeedback({
          ok: true,
          message: `Spot on! You located ${hitName}. ${currentOsceStation.explanation}`,
        });
      } else {
        setOscePicked(0);
        setOscePeelFeedback({
          ok: false,
          message: `You clicked "${hitName}". The camera is now focusing on ${target.pinLabel}. ${currentOsceStation.explanation}`,
        });
        onLogWeakSpot?.(
          target.pinLabel,
          "anatomy",
          `Locate miss: clicked "${hitName}" instead of ${target.name}.`
        );
        setOsceLoggedWeakCount((c) => c + 1);
        requestAnimationFrame(() => {
          focusCurrentStructure(target.graysRegion, target.id);
        });
      }
    };
  }, [
    osceMode,
    osceFinished,
    currentOsceStation,
    oscePicked,
    osceTimedOut,
    onLogWeakSpot,
    focusCurrentStructure,
  ]);

  const handlePronounceStructure = (struct: AnatomicalStructureInfo, customName: string | null) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const title = customName || struct.name;
    const pearl = activeMuscleDetail?.clinicalPearl || struct.clinicalPearl;
    const utter = new SpeechSynthesisUtterance(`${title}. ${pearl}`);
    utter.rate = 0.96;
    utter.onend = () => setSpeakingStructure(false);
    utter.onerror = () => setSpeakingStructure(false);
    setSpeakingStructure(true);
    window.speechSynthesis.speak(utter);
  };

  const toggleSystemLayer = (id: ConcreteSystemId) => {
    setFilterMode("systems");
    setVisibleSystems((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const isolateSystem = (id: ConcreteSystemId) => {
    setFilterMode("systems");
    setActiveRegion("all");
    setIsolatedKey(null);
    setHiddenKeys([]);
    setGhostOthers(false);
    setPopOutSelected(false);
    // Turn off X-ray Skeleton overlay & bone attachment pins so soloed system is 100% isolated
    setXrayFrame(false);
    if (id !== "skeletal") {
      setShowAttachments(false);
    }
    setVisibleSystems(makeInitialVisibleSystems(id));
    if (id === "integumentary") {
      setSystemOpacities((prev) => ({ ...prev, integumentary: 100 }));
    }
    const preferredId =
      id === "renal"
        ? biologicalSex === "female"
          ? "female_reproductive"
          : "kidneys"
        : id === "integumentary"
        ? "integument_layers"
        : null;
    const first =
      (preferredId && STRUCTURE_CATALOG[preferredId]) ||
      Object.values(STRUCTURE_CATALOG).find((s) => s.system === id);
    if (first) {
      setSelectedStructure(first);
      setSelectedMeshName(null);
    }
  };

  const handleChangeBiologicalSex = (nextSex: BiologicalSex) => {
    setBiologicalSex(nextSex);
    if (nextSex === "female" && selectedStructure?.id === "male_reproductive") {
      setSelectedStructure(STRUCTURE_CATALOG.female_reproductive);
      setSelectedMeshName(null);
    } else if (
      nextSex === "male" &&
      (selectedStructure?.id === "female_reproductive" ||
        selectedStructure?.id === "female_external_genitalia" ||
        selectedStructure?.id === "mammary_glands")
    ) {
      setSelectedStructure(
        selectedStructure.id === "mammary_glands"
          ? STRUCTURE_CATALOG.integument_layers
          : STRUCTURE_CATALOG.male_reproductive
      );
      setSelectedMeshName(null);
    } else if (selectedMeshName) {
      const m = selectedMeshName.toLowerCase();
      const mismatchFemale =
        nextSex === "female" &&
        /\b(testis|testicular|pampiniform|prostate|penis|epididym|seminal|ductus deferens|male urethra|bulbospongios)\b/.test(m);
      const mismatchMale =
        nextSex === "male" &&
        /\b(uterus|uterine|ovary|ovarian|fallopian|cervix|vagina|vaginal|clitor|prepuce|vestibular|bartholin|introitus|labia|labium|mons pubis|perineal body|suspensory ligament|female urethra|mammary|areola)\b/.test(m);
      if (mismatchFemale || mismatchMale) {
        setSelectedMeshName(null);
      }
    }
  };

  const handleSoloReproductive = () => {
    const targetStruct =
      biologicalSex === "female"
        ? STRUCTURE_CATALOG.female_reproductive
        : STRUCTURE_CATALOG.male_reproductive;
    setFilterMode("systems");
    setActiveRegion("all");
    setHiddenKeys([]);
    setGhostOthers(false);
    setXrayFrame(false);
    setShowAttachments(false);
    setIsolatedKey(null);
    setVisibleSystems(makeInitialVisibleSystems("renal"));
    setSelectedStructure(targetStruct);
    setSelectedMeshName(null);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        focusCurrentStructure("pelvis", targetStruct.id);
      });
    });
  };

  const setSystemOpacity = (id: ConcreteSystemId, value: number) => {
    setSystemOpacities((prev) => ({ ...prev, [id]: value }));
  };

  const applyLayerBundle = (
    bundle:
      | "all_plus_skin"
      | "all_8"
      | "viscera"
      | "neurovascular"
      | "lymph"
      | "skeleton"
      | "muscular"
  ) => {
    setFilterMode("systems");
    setActiveRegion("all");
    setIsolatedKey(null);
    if (bundle === "all_plus_skin") {
      setVisibleSystems(makeInitialVisibleSystems("all", true));
      setSystemOpacities((prev) => ({ ...prev, integumentary: 35 }));
    } else if (bundle === "all_8") {
      setVisibleSystems({
        ...makeInitialVisibleSystems("all", true),
        integumentary: false,
      });
    } else if (bundle === "viscera") {
      setVisibleSystems({
        ...makeInitialVisibleSystems("all", false),
        integumentary: false,
      });
    } else if (bundle === "neurovascular") {
      setVisibleSystems({
        skeletal: true,
        muscular: false,
        cardiovascular: true,
        respiratory: false,
        nervous: true,
        digestive: false,
        renal: true,
        lymphatic: true,
        integumentary: false,
      });
    } else if (bundle === "lymph") {
      setVisibleSystems({
        skeletal: true,
        muscular: false,
        cardiovascular: true,
        respiratory: false,
        nervous: false,
        digestive: false,
        renal: false,
        lymphatic: true,
        integumentary: false,
      });
    } else if (bundle === "skeleton") {
      isolateSystem("skeletal");
    } else if (bundle === "muscular") {
      setVisibleSystems({
        skeletal: true,
        muscular: true,
        cardiovascular: false,
        respiratory: false,
        nervous: false,
        digestive: false,
        renal: false,
        lymphatic: false,
        integumentary: false,
      });
      setSelectedStructure(STRUCTURE_CATALOG.pectoralis_deltoid);
      setSelectedMeshName(null);
    }
  };

  const handleSelectRegion = (region: GraysRegionId) => {
    setFilterMode("regions");
    setActiveRegion(region);
    const regionMeta = GRAYS_REGIONS.find((r) => r.id === region);
    if (regionMeta) {
      applyCameraPreset(regionMeta.camera);
    }
    if (region !== "all") {
      const firstInRegion = Object.values(STRUCTURE_CATALOG).find(
        (s) => s.graysRegion === region
      );
      if (firstInRegion) {
        setSelectedStructure(firstInRegion);
        setSelectedMeshName(null);
        setVisibleSystems((prev) => ({
          ...prev,
          [firstInRegion.system]: true,
        }));
      }
    }
  };

  const handleSelectStructure = (
    struct: AnatomicalStructureInfo,
    customMeshName?: string | null
  ) => {
    setSelectedStructure(struct);
    setSelectedMeshName(customMeshName ?? null);
    setSearchOpen(false);
    setSearchQuery("");
    setIsolatedKey(null);
    setHiddenKeys((prev) =>
      prev.filter((k) => k !== (customMeshName || struct.id))
    );
    setVisibleSystems((prev) => ({
      ...prev,
      [struct.system]: true,
      ...(struct.system !== "muscular" &&
      struct.system !== "skeletal" &&
      prev.muscular
        ? { muscular: false }
        : {}),
    }));
    const targetKey = customMeshName || struct.id;
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        focusCurrentStructure(struct.graysRegion, targetKey);
      });
    });
  };

  const handleCaptureSnapshot = () => {
    const dataUrl = capturePngFnRef.current?.();
    if (!dataUrl) return;
    const link = document.createElement("a");
    link.href = dataUrl;
    const slug = (activeDisplayTitle || "anatomy")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .slice(0, 40);
    link.download = `meridian_${slug || "atlas"}.png`;
    link.click();
  };

  const handleHideSelected = () => {
    if (!activeSelectionKey) return;
    setIsolatedKey(null);
    setHiddenKeys((prev) =>
      prev.includes(activeSelectionKey) ? prev : [...prev, activeSelectionKey]
    );
  };

  const handleUndoHide = () => {
    setHiddenKeys((prev) => prev.slice(0, -1));
  };

  const applyPeelLayer = (layer: 0 | 1 | 2 | 3) => {
    setPeelLayer(layer);
    setIsolatedKey(null);
    setFilterMode("systems");
    if (layer === 0) {
      // Full superficial skin + musculature + deep structures intact
      setVisibleSystems(makeInitialVisibleSystems("all", true));
      setSystemOpacities({ ...makeInitialOpacities(), integumentary: 96 });
      setXrayFrame(true);
      return;
    }
    if (layer === 1) {
      // Skin peeled off — muscular envelope translucent (24%) exposing neurovasculature & viscera
      setVisibleSystems({
        skeletal: true,
        muscular: true,
        cardiovascular: true,
        respiratory: true,
        nervous: true,
        digestive: true,
        renal: true,
        lymphatic: true,
        integumentary: false,
      });
      setSystemOpacities((prev) => ({
        ...prev,
        integumentary: 22,
        muscular: 24,
        skeletal: 90,
      }));
      setXrayFrame(true);
      return;
    }
    if (layer === 2) {
      // Muscles peeled, skeleton ghosted (24%) exposing deep thoracic/abdominal viscera
      setVisibleSystems({
        skeletal: true,
        muscular: false,
        cardiovascular: true,
        respiratory: true,
        nervous: true,
        digestive: true,
        renal: true,
        lymphatic: true,
        integumentary: false,
      });
      setSystemOpacities((prev) => ({
        ...prev,
        integumentary: 22,
        muscular: 100,
        skeletal: 24,
      }));
      setXrayFrame(true);
      return;
    }
    // Layer 3: Deep neurovascular + bone core
    setVisibleSystems({
      skeletal: true,
      muscular: false,
      cardiovascular: true,
      respiratory: false,
      nervous: true,
      digestive: false,
      renal: false,
      lymphatic: true,
      integumentary: false,
    });
    setSystemOpacities((prev) => ({
      ...prev,
      integumentary: 22,
      muscular: 100,
      skeletal: 35,
    }));
    setXrayFrame(true);
  };

  const handleRestoreAllHidden = () => {
    setHiddenKeys([]);
    setIsolatedKey(null);
    setGhostOthers(false);
    setPopOutSelected(false);
    setAutoSpotlight(false);
    setPeelMode(false);
    setPeelLayer(0);
    setExplodeMode("radial");
    setSnappedBackKeys([]);
    setTapSnapsBack(false);
    setSystemOpacities(makeInitialOpacities());
  };

  const handleToggleIsolateSelected = () => {
    if (!activeSelectionKey) return;
    setIsolatedKey((prev) =>
      prev === activeSelectionKey ? null : activeSelectionKey
    );
  };

  const handleTogglePopOut = () => {
    if (!activeSelectionKey) return;
    setPopOutSelected((prev) => !prev);
  };

  const handleToggleSpotlight = () => {
    setAutoSpotlight((prev) => {
      const next = !prev;
      setGhostOthers(next);
      if (next && activeSelectionKey) {
        requestAnimationFrame(() => {
          focusCurrentStructure(selectedStructure?.graysRegion, activeSelectionKey);
        });
      }
      return next;
    });
  };

  const handleSearchAndIsolate = (
    struct: AnatomicalStructureInfo,
    customMeshName?: string | null,
    mode: "isolate" | "popout" = "isolate"
  ) => {
    const targetKey = customMeshName || struct.id;
    setSelectedStructure(struct);
    setSelectedMeshName(customMeshName ?? null);
    setSearchOpen(false);
    setSearchQuery("");
    setHiddenKeys((prev) => prev.filter((k) => k !== targetKey));
    setVisibleSystems((prev) => ({ ...prev, [struct.system]: true }));
    if (
      struct.system === "muscular" ||
      (customMeshName &&
        /\b(muscle|tendon|retinaculum|fascia|bursa|bursal|bursar|bursae)\b/i.test(customMeshName))
    ) {
      setPlateTab("oiai");
    }

    if (mode === "isolate") {
      setPopOutSelected(false);
      setIsolatedKey(targetKey);
    } else {
      setIsolatedKey(null);
      setGhostOthers(true);
      setPopOutSelected(true);
    }

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        focusCurrentStructure(struct.graysRegion, targetKey);
      });
    });
  };

  const CORE_PACK_IDS = useMemo(
    () =>
      new Set([
        "skeletal",
        "muscular",
        "cardiovascular",
        "nervous",
        "respiratory",
        "digestive",
        "renal",
        "female_pelvis",
      ]),
    []
  );

  const refreshSavedPacksList = useCallback(async () => {
    try {
      const [manifest, idbPacks] = await Promise.all([
        fetchAnatomyManifest("/models/manifest.json"),
        listCustomPacksFromIdb(),
      ]);
      const idbMap = new Map(idbPacks.map((p) => [p.id, p]));
      const merged = new Map<
        string,
        {
          id: string;
          label: string;
          category: PackCategory;
          sizeBytes: number;
          originalBytes?: number;
          systemHint?: LoaderConcreteSystemId;
          source: "repo" | "cache";
          url?: string;
          glbBuffer?: ArrayBuffer;
        }
      >();

      if (manifest) {
        for (const p of manifest.packs) {
          if (CORE_PACK_IDS.has(p.id)) continue;
          const idb = idbMap.get(p.id);
          merged.set(p.id, {
            id: p.id,
            label: p.label || p.id,
            category: p.category === "pathology" ? "pathology" : "anatomy",
            sizeBytes: p.sizeBytes ?? idb?.sizeBytes ?? 0,
            originalBytes: idb?.originalBytes,
            systemHint: p.systemHint || idb?.systemHint,
            source: "repo",
            url: p.url,
            glbBuffer: idb?.glbBuffer,
          });
        }
      }

      for (const p of idbPacks) {
        if (!merged.has(p.id)) {
          merged.set(p.id, {
            id: p.id,
            label: p.label,
            category: p.category,
            sizeBytes: p.sizeBytes,
            originalBytes: p.originalBytes,
            systemHint: p.systemHint,
            source: "cache",
            url: p.url,
            glbBuffer: p.glbBuffer,
          });
        }
      }

      setSavedPacksList(Array.from(merged.values()));
    } catch {
      // Ignore refresh failure
    }
  }, [CORE_PACK_IDS]);

  useEffect(() => {
    void refreshSavedPacksList();
  }, [refreshSavedPacksList]);

  const handleDownloadSavedPack = async (pack: {
    id: string;
    url?: string;
    glbBuffer?: ArrayBuffer;
  }) => {
    if (pack.glbBuffer) {
      downloadGlbBuffer(`${pack.id}.glb`, pack.glbBuffer);
      return;
    }
    if (pack.url) {
      const resp = await fetch(pack.url);
      if (resp.ok) {
        const buf = await resp.arrayBuffer();
        downloadGlbBuffer(`${pack.id}.glb`, buf);
      }
    }
  };

  const handleRemoveSavedPack = async (packId: string) => {
    setGlbStatus(`Removing pack "${packId}"...`);
    await Promise.all([
      deletePackFromCodebase(packId),
      deleteCustomPackFromIdb(packId),
    ]);
    removePackByIdFnRef.current?.(packId);
    await refreshSavedPacksList();
    setGlbStatus(`Removed "${packId}"`);
    window.setTimeout(() => setGlbStatus(null), 2500);
  };

  const handleLoadLocalGlb = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const allFiles = Array.from(files);
    const modelFiles = allFiles.filter((f) =>
      /\.(glb|gltf|fbx)$/i.test(f.name)
    );
    if (modelFiles.length === 0) {
      setGlbStatus(
        "Unsupported file format — choose .fbx, .glb, or .gltf files."
      );
      window.setTimeout(() => setGlbStatus(null), 4000);
      if (glbInputRef.current) glbInputRef.current.value = "";
      return;
    }

    const shouldReplace = uploadReplaceModeRef.current;
    uploadReplaceModeRef.current = false;
    setPackProgressPct(5);
    setGlbStatus(`Compressing ${modelFiles.length} 3D file(s) into light GLB...`);

    try {
      const existingTransform = shouldReplace
        ? undefined
        : rigTransformRef.current || {
            scale: 4.0 / 1.78,
            offset: new THREE.Vector3(0, -1.65, 0),
          };

      const optimized = await optimizeAndCompressModelFiles(modelFiles, {
        category: uploadCategory,
        compressionPreset,
        onProgress: (stage, pct) => {
          setGlbStatus(stage);
          setPackProgressPct(pct);
        },
      });

      setGlbStatus("Mounting compressed GLB layer...");
      const loaded = await loadGlbArrayBufferAsAnatomy(
        optimized.glbBuffer,
        {
          packId: optimized.suggestedPackId,
          label: optimized.suggestedLabel,
          systemHint: optimized.systemHint,
          category: optimized.category,
        },
        isSoftwareGlRef.current,
        existingTransform
      );

      if (shouldReplace) {
        swapGlbSceneFnRef.current?.(loaded);
      } else {
        mergeGlbSceneFnRef.current?.(loaded);
      }

      if (loaded.detectedSystems.length > 0 && uploadCategory === "anatomy") {
        setVisibleSystems((prev) => {
          const next = { ...prev };
          loaded.detectedSystems.forEach((sys) => {
            next[sys] = true;
          });
          return next;
        });
      }
      if (uploadCategory === "pathology" || loaded.pathologyCount > 0) {
        setShowPathology(true);
      }

      // Persist compressed .glb to public/models/ (dev) AND browser IndexedDB cache
      const repoSave = await saveCompressedPackToCodebase(
        {
          id: optimized.suggestedPackId,
          label: optimized.suggestedLabel,
          systemHint: optimized.systemHint,
          category: optimized.category,
        },
        optimized.glbBuffer
      );

      await saveCustomPackToIdb(
        {
          id: optimized.suggestedPackId,
          label: optimized.suggestedLabel,
          systemHint: optimized.systemHint,
          category: optimized.category,
          sizeBytes: optimized.compressedBytes,
          originalBytes: optimized.originalBytes,
          meshCount: optimized.meshCount,
          savedAt: Date.now(),
          url: repoSave.url,
        },
        optimized.glbBuffer
      );

      await refreshSavedPacksList();

      const origMb = (optimized.originalBytes / (1024 * 1024)).toFixed(1);
      const compMb = (optimized.compressedBytes / (1024 * 1024)).toFixed(2);
      const pctSaved =
        optimized.originalBytes > 0
          ? Math.max(
              0,
              Math.round(
                (1 - optimized.compressedBytes / optimized.originalBytes) * 100
              )
            )
          : 0;
      const whereSaved = repoSave.savedToRepo
        ? "Saved to codebase + cache"
        : "Saved to browser cache";

      setGlbStatus(
        `${optimized.suggestedLabel}: ${origMb} MB → ${compMb} MB GLB (-${pctSaved}%) · ${whereSaved}`
      );
      window.setTimeout(() => setGlbStatus(null), 5000);
    } catch (err) {
      setGlbStatus(
        err instanceof Error
          ? `3D compress/load error: ${err.message}`
          : "Failed to optimize & load 3D model file"
      );
      window.setTimeout(() => setGlbStatus(null), 4500);
    } finally {
      setPackProgressPct(null);
      if (glbInputRef.current) glbInputRef.current.value = "";
    }
  };

  const handleExtractPdfPages = async (
    sessionOverride?: LoadedPdfSession,
    fromOverride?: number,
    toOverride?: number,
    keywordOverride?: string,
    autoMap = false
  ) => {
    const activePdf = sessionOverride || pdfSession;
    if (!activePdf) return;
    const f = fromOverride ?? pdfFromPage;
    const t = toOverride ?? pdfToPage;
    const kw = keywordOverride ?? pdfKeyword;

    setPdfLoading(true);
    setLabError(null);
    try {
      const res = await activePdf.extractRange(f, t, kw);
      if (!res.text && !res.scannedPageBase64) {
        setLabError(
          kw
            ? `No matches for "${kw}" in pages ${f}–${t}.`
            : `No selectable text found on pages ${f}–${t}.`
        );
        return;
      }
      setScannedPdfBase64(res.scannedPageBase64);
      const header = `Source: ${activePdf.fileName} (Pages ${f}–${Math.min(
        activePdf.numPages,
        Math.max(f, Math.min(t, f + 24))
      )}${kw ? ` · Topic: ${kw}` : ""})\n\n`;
      const combined = `${header}${res.text}`.slice(0, 15000);
      setCustomLoText(combined);
      if (autoMap) {
        await handleRunDissectionPrep(
          combined,
          `${activePdf.fileName} (pp. ${f}–${t})`,
          res.scannedPageBase64
        );
      }
    } catch (err) {
      setLabError(
        err instanceof Error ? err.message : "Unable to read pages from PDF."
      );
    } finally {
      setPdfLoading(false);
    }
  };

  const handleUploadLoFiles = async (files: File[]) => {
    if (files.length === 0) return;
    setLabError(null);
    setScannedPdfBase64(undefined);

    const firstFile = files[0];
    if (
      files.length === 1 &&
      (firstFile.type === "application/pdf" ||
        firstFile.name.toLowerCase().endsWith(".pdf"))
    ) {
      setPdfLoading(true);
      try {
        const session = await openPdfSession(firstFile);
        setPdfSession(session);
        const initialFrom = 1;
        const initialTo = Math.min(10, session.numPages);
        setPdfFromPage(initialFrom);
        setPdfToPage(initialTo);
        await handleExtractPdfPages(session, initialFrom, initialTo, "", false);
      } catch (err) {
        setLabError(
          err instanceof Error
            ? `Could not open PDF: ${err.message}`
            : "Could not open PDF file."
        );
      } finally {
        setPdfLoading(false);
      }
      return;
    }

    setPdfLoading(true);
    try {
      const parsed = await Promise.all(
        files.map((file) => extractAnyFile(file, { maxPdfPages: 40 }))
      );
      const combined = parsed
        .map((p) =>
          parsed.length > 1
            ? `=== ${p.fileName} ===\n${p.fullText || p.previewText}`
            : p.fullText || p.previewText
        )
        .join("\n\n");
      setCustomLoText(combined.slice(0, 15000));
    } catch {
      setLabError("Could not extract content from those files.");
    } finally {
      setPdfLoading(false);
    }
  };

  const handleRunDissectionPrep = async (
    overrideText?: string,
    overrideTitle?: string,
    overrideScannedBase64?: string
  ) => {
    const chosenSrc = sources.find((s) => s.id === selectedSourceId);
    const chosenCase = cases.find((c) => c.id === selectedSourceId);
    const chosenUpload = courseUploads.find((u) => u.id === selectedSourceId);
    let combinedSlides = overrideText || customLoText.trim();

    if (!combinedSlides && chosenSrc) {
      combinedSlides = `${chosenSrc.title}\n${chosenSrc.content}`;
    } else if (!combinedSlides && chosenCase) {
      combinedSlides = `${chosenCase.title}\n${chosenCase.patientVignette}\nLearning Objectives:\n${chosenCase.learningObjectives
        .map((o) => o.text)
        .join("\n")}\nSlides:\n${chosenCase.slideSummaries.join("\n")}`;
    } else if (!combinedSlides && chosenUpload) {
      combinedSlides = `${chosenUpload.title}\n${chosenUpload.content}`;
    } else if (!combinedSlides && selectedSourcesList.length > 0) {
      combinedSlides = selectedSourcesList
        .slice(0, 3)
        .map((s) => `${s.title}:\n${s.content}`)
        .join("\n\n");
    }

    setLabLoading(true);
    setLabError(null);
    setSpotterAnswers({});
    try {
      const resp = await fetch("/api/ai/dissection-prep", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          structureName: activeDisplayTitle || "Thorax & Abdomen",
          graysRegion:
            activeRegion !== "all"
              ? GRAYS_REGIONS.find((r) => r.id === activeRegion)?.label
              : selectedStructure?.graysChapter,
          slidesOrLos: combinedSlides,
          scannedPageBase64: overrideScannedBase64 ?? scannedPdfBase64,
          caseContext:
            overrideTitle ||
            chosenCase?.title ||
            chosenUpload?.title ||
            chosenSrc?.title ||
            pdfSession?.fileName ||
            "",
          profile,
        }),
      });
      const data = (await resp.json()) as DissectionPrepResult & {
        error?: string;
      };
      if (!resp.ok) throw new Error(data.error || "Unable to map lecture LOs.");
      setDissectionGuide(data);
      const ids = Array.isArray(data.matchedAtlasIds)
        ? data.matchedAtlasIds.filter((id) => Boolean(STRUCTURE_CATALOG[id]))
        : [];
      setLoHighlightedIds(ids);
      if (ids.length > 0 && STRUCTURE_CATALOG[ids[0]]) {
        const primary = STRUCTURE_CATALOG[ids[0]];
        setSelectedStructure(primary);
        setSelectedMeshName(null);
        setVisibleSystems((prev) => ({
          ...prev,
          [primary.system]: true,
        }));
        const rMeta = GRAYS_REGIONS.find((r) => r.id === primary.graysRegion);
        if (rMeta) applyCameraPreset(rMeta.camera);
      }
    } catch (err) {
      setLabError(
        err instanceof Error ? err.message : "Failed to prepare dissection guide."
      );
    } finally {
      setLabLoading(false);
    }
  };

  const handleFocusTutorIds = (ids: string[], cameraHint?: CameraPreset) => {
    const validIds = ids.filter((id) => Boolean(STRUCTURE_CATALOG[id]));
    if (validIds.length === 0) return;
    setLoHighlightedIds(validIds);
    setVisibleSystems((prev) => {
      const next = { ...prev };
      for (const id of validIds) {
        const s = STRUCTURE_CATALOG[id];
        if (s) next[s.system] = true;
      }
      return next;
    });
    const primary = STRUCTURE_CATALOG[validIds[0]];
    if (primary) {
      handleSelectStructure(primary);
    }
    if (
      cameraHint &&
      [
        "anterior",
        "lateral",
        "posterior",
        "head_neck",
        "thorax",
        "abdomen",
        "pelvis",
        "perineum",
        "upper_limb",
        "lower_limb",
      ].includes(cameraHint)
    ) {
      requestAnimationFrame(() => applyCameraPreset(cameraHint));
    }
  };

  const handleAskAnatomyTutor = async (questionOverride?: string) => {
    const query = (questionOverride ?? aiTutorInput).trim();
    if (!query || aiTutorLoading) return;
    if (!questionOverride) setAiTutorInput("");
    setAiTutorOpen(true);
    setOsceMenuOpen(false);
    setLabOpen(false);
    setAiTutorError(null);

    const userMsg: AnatomyTutorMessage = {
      id: `u_${Date.now()}`,
      role: "user",
      text: query,
      structureName: activeDisplayTitle,
    };
    const nextHistory = [...aiTutorMessages, userMsg];
    setAiTutorMessages(nextHistory);
    setAiTutorLoading(true);

    try {
      const slidesSnippet =
        customLoText.trim() ||
        selectedSourcesList
          .slice(0, 2)
          .map((s) => `${s.title}: ${s.content}`)
          .join("\n\n");

      const resp = await fetch("/api/ai/anatomy-tutor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: query,
          selectedStructureId: selectedStructure?.id || "heart",
          selectedStructureName: activeDisplayTitle || "Heart",
          region: activeRegion,
          slidesContext: slidesSnippet,
          history: nextHistory.slice(-4).map((m) => ({ role: m.role, text: m.text })),
          profile,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data?.error || "Unable to reach the 3D AI Tutor.");
      }

      const validIds: string[] = Array.isArray(data?.highlightStructureIds)
        ? data.highlightStructureIds.filter((id: string) => Boolean(STRUCTURE_CATALOG[id]))
        : [];
      const recCam = data?.recommendedCamera as CameraPreset | undefined;

      if (validIds.length > 0) {
        handleFocusTutorIds(validIds, recCam);
      } else if (recCam) {
        applyCameraPreset(recCam);
      }

      const assistantMsg: AnatomyTutorMessage = {
        id: `a_${Date.now()}`,
        role: "assistant",
        text: String(data?.answer || ""),
        structureName: validIds[0] ? STRUCTURE_CATALOG[validIds[0]]?.name : activeDisplayTitle,
        highlightStructureIds: validIds,
        recommendedCamera: recCam,
        keyLandmarks: Array.isArray(data?.keyLandmarks) ? data.keyLandmarks : [],
        clinicalLesionPearl: data?.clinicalLesionPearl || "",
        spotterQuestion: data?.spotterQuestion || undefined,
      };
      setAiTutorMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      setAiTutorError(err instanceof Error ? err.message : "Failed to ask AI Tutor.");
    } finally {
      setAiTutorLoading(false);
    }
  };

  useEffect(() => {
    if (!tailorContext) return;
    setLabOpen(true);
    setCustomLoText(tailorContext.text);
    setSelectedSourceId(tailorContext.id);
    if (tailorContext.systemTag && tailorContext.systemTag !== "all") {
      setFilterMode("systems");
      setVisibleSystems(makeInitialVisibleSystems(tailorContext.systemTag));
    }
    void handleRunDissectionPrep(tailorContext.text, tailorContext.title);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tailorContext?.timestamp]);

  useEffect(() => {
    if (!initialStructureJump?.structureId) return;
    const struct = STRUCTURE_CATALOG[initialStructureJump.structureId];
    if (!struct) return;
    setFilterMode("systems");
    handleSelectStructure(struct);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialStructureJump?.timestamp]);

  // Main Three.js Scene Setup
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let disposed = false;

    const isSoftwareGl = (() => {
      const probe = document.createElement("canvas").getContext("webgl2");
      if (!probe) return true;
      const ext = probe.getExtension("WEBGL_debug_renderer_info");
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension("WEBGL_lose_context")?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();
    isSoftwareGlRef.current = isSoftwareGl;

    const initialBg = darkModeRef.current ? 0x0f1218 : 0xe9eef6;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(initialBg);
    scene.fog = new THREE.FogExp2(initialBg, 0.014);

    const width = container.clientWidth || 960;
    const height = container.clientHeight || 600;

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.05, 100);
    const camInit = getCameraCoords("anterior");
    camera.position.set(...camInit.pos);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: "high-performance",
    });
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.96;
    renderer.localClippingEnabled = true;
    const isMobileDevice = window.innerWidth < 768 || /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
    renderer.setPixelRatio(
      isSoftwareGl || isMobileDevice ? 1 : Math.min(window.devicePixelRatio, 1.75)
    );
    renderer.shadowMap.enabled = !isSoftwareGl && !isMobileDevice;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    container.appendChild(renderer.domElement);

    let contextIsLost = false;
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let envTex: THREE.Texture | null = null;

    const buildEnvironmentTexture = () => {
      try {
        const pmrem = new THREE.PMREMGenerator(renderer);
        const nextEnv = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
        pmrem.dispose();
        if (envTex) envTex.dispose();
        envTex = nextEnv;
        scene.environment = envTex;
      } catch {
        // Ignore if context is lost during setup/restore
      }
    };

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      contextIsLost = true;
      renderBusy = false;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      setContextLost(true);
    };
    const handleContextRestored = () => {
      contextIsLost = false;
      buildEnvironmentTexture();
      setContextLost(false);
      requestRenderFnRef.current?.();
    };
    renderer.domElement.addEventListener("webglcontextlost", handleContextLost);
    renderer.domElement.addEventListener(
      "webglcontextrestored",
      handleContextRestored
    );

    buildEnvironmentTexture();
    scene.environmentIntensity = darkModeRef.current ? 0.28 : 0.2;

    // Apply balanced Z-Anatomy Studio Lighting (no highlight clipping)
    const studioLighting = setupAnatomySceneLighting(scene, darkModeRef.current);

    const pedestalGeo = new THREE.CylinderGeometry(1.45, 1.58, 0.08, 64);
    const pedestalMat = new THREE.MeshStandardMaterial({
      color: darkModeRef.current ? 0x181c26 : 0xdde5f0,
      roughness: 0.85,
      metalness: 0.04,
    });
    const shadowPlane = new THREE.Mesh(pedestalGeo, pedestalMat);
    shadowPlane.position.y = -1.69;
    shadowPlane.receiveShadow = true;
    scene.add(shadowPlane);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...camInit.look);
    controls.enableDamping = true;
    controls.dampingFactor = isSoftwareGl ? 0.12 : 0.075;
    controls.rotateSpeed = 0.65;
    controls.zoomSpeed = 0.75;
    controls.panSpeed = 0.65;
    controls.minDistance = 0.35;
    controls.maxDistance = 24.0;
    controls.maxPolarAngle = Math.PI * 0.9;
    controls.addEventListener("start", () => {
      cameraTweenRef.current.active = false;
    });

    const sagittalPlane = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0.0);
    const coronalPlane = new THREE.Plane(new THREE.Vector3(0, 0, -1), 0.0);
    const axialPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0.5);
    const SAGITTAL_CLIP = [sagittalPlane];
    const CORONAL_CLIP = [coronalPlane];
    const AXIAL_CLIP = [axialPlane];
    const NO_CLIP_PLANES: THREE.Plane[] | null = null;

    const anatomyRoot = new THREE.Group();
    scene.add(anatomyRoot);

    const cellRoot = new THREE.Group();
    cellRoot.visible = false;
    scene.add(cellRoot);
    let cellClickables: THREE.Mesh[] = [];
    let cellDisposables: Array<{ dispose: () => void }> = [];

    const createRimShaderMaterial = (
      hex: number,
      intensity: number,
      power: number
    ) =>
      new THREE.ShaderMaterial({
        uniforms: {
          uColor: { value: new THREE.Color(hex) },
          uIntensity: { value: intensity },
          uPower: { value: power },
          uClipPlane: { value: new THREE.Vector4(0, 0, 0, 0) },
          uClipEnabled: { value: 0 },
        },
        vertexShader: `
          varying vec3 vNormalView;
          varying vec3 vViewPos;
          varying vec3 vWorldPos;
          void main() {
            vNormalView = normalize(normalMatrix * normal);
            vec4 worldPos = modelMatrix * vec4(position, 1.0);
            vWorldPos = worldPos.xyz;
            vec4 mvPosition = viewMatrix * worldPos;
            vViewPos = -mvPosition.xyz;
            gl_Position = projectionMatrix * mvPosition;
          }
        `,
        fragmentShader: `
          uniform vec3 uColor;
          uniform float uIntensity;
          uniform float uPower;
          uniform vec4 uClipPlane;
          uniform float uClipEnabled;
          varying vec3 vNormalView;
          varying vec3 vViewPos;
          varying vec3 vWorldPos;
          void main() {
            if (uClipEnabled > 0.5 && (dot(vWorldPos, uClipPlane.xyz) + uClipPlane.w) < 0.0) {
              discard;
            }
            vec3 N = normalize(vNormalView);
            vec3 V = normalize(vViewPos);
            float ndotv = abs(dot(N, V));
            float fresnel = pow(clamp(1.0 - ndotv, 0.0, 1.0), uPower);
            float alpha = clamp(fresnel * uIntensity, 0.0, 0.9);
            if (alpha < 0.015) discard;
            gl_FragColor = vec4(uColor * (0.9 + 0.35 * fresnel), alpha);
          }
        `,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.NormalBlending,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });

    const MAX_SELECTION_RIM_POOL = 40;
    const MAX_HOVER_RIM_POOL = 8;
    const selectionRimGroup = new THREE.Group();
    selectionRimGroup.renderOrder = 6;
    scene.add(selectionRimGroup);

    const selectionRimMaterial = createRimShaderMaterial(0x38bdf8, 0.92, 2.35);
    const hoverRimMaterial = createRimShaderMaterial(0x7dd3fc, 0.65, 2.8);
    const sharedPlaceholderGeo = new THREE.BufferGeometry();

    const selectionRimPool: THREE.Mesh[] = Array.from(
      { length: MAX_SELECTION_RIM_POOL },
      () => {
        const rm = new THREE.Mesh(sharedPlaceholderGeo, selectionRimMaterial);
        rm.visible = false;
        rm.matrixAutoUpdate = false;
        rm.frustumCulled = false;
        rm.renderOrder = 6;
        selectionRimGroup.add(rm);
        return rm;
      }
    );
    const hoverRimPool: THREE.Mesh[] = Array.from(
      { length: MAX_HOVER_RIM_POOL },
      () => {
        const hm = new THREE.Mesh(sharedPlaceholderGeo, hoverRimMaterial);
        hm.visible = false;
        hm.matrixAutoUpdate = false;
        hm.frustumCulled = false;
        hm.renderOrder = 5;
        selectionRimGroup.add(hm);
        return hm;
      }
    );
    let highlightedSelectedTargets: THREE.Mesh[] = [];
    let highlightedHoverTargets: THREE.Mesh[] = [];

    const clearCellScene = () => {
      cellRoot.clear();
      cellDisposables.forEach((d) => {
        try {
          d.dispose();
        } catch {
          // ignore already disposed
        }
      });
      cellDisposables = [];
      cellClickables = [];
    };

    const rebuildCellScene = (nextCellType: CellTypeId) => {
      clearCellScene();
      const built = build3DCellScene(nextCellType, isSoftwareGl);
      cellRoot.add(built.group);
      cellClickables = built.clickables;
      cellDisposables = built.disposables;
      visualDirtyRef.current = true;
    };
    rebuildCellSceneFnRef.current = rebuildCellScene;
    rebuildCellScene(cellTypeRef.current);

    let currentSystemGroups: Record<ConcreteSystemId, THREE.Group> = {
      skeletal: new THREE.Group(),
      muscular: new THREE.Group(),
      nervous: new THREE.Group(),
      cardiovascular: new THREE.Group(),
      respiratory: new THREE.Group(),
      digestive: new THREE.Group(),
      renal: new THREE.Group(),
      lymphatic: new THREE.Group(),
      integumentary: new THREE.Group(),
    };
    let currentSystemMeshes: Record<ConcreteSystemId, THREE.Mesh[]> = {
      skeletal: [],
      muscular: [],
      nervous: [],
      cardiovascular: [],
      respiratory: [],
      digestive: [],
      renal: [],
      lymphatic: [],
      integumentary: [],
    };
    let currentPathologyGroup = new THREE.Group();
    let currentPathologyMeshes: THREE.Mesh[] = [];
    let currentFemalePelvisGroup: THREE.Group | undefined;
    let currentFemalePelvisMeshes: THREE.Mesh[] = [];
    let currentSkinGroup: THREE.Group = new THREE.Group();
    let currentExplodeOffsets: Record<ConcreteSystemId, THREE.Vector3> =
      DEFAULT_EXPLODE_OFFSETS;
    let currentClickables: THREE.Mesh[] = [];
    let currentHeartPulseMeshes: THREE.Mesh[] = [];
    let currentDisposables: Array<{ dispose: () => void }> = [];

    const indexGroupMeshes = (grp: THREE.Group | undefined): THREE.Mesh[] => {
      if (!grp) return [];
      const list: THREE.Mesh[] = [];
      grp.traverse((child) => {
        if (child instanceof THREE.Mesh) list.push(child);
      });
      return list;
    };

    const recomputeKnollLayout = (frameCamera = true) => {
      const { headers, boundsCenter, boundsSize } = computeKnollingLayout({
        mode: explodeModeRef.current,
        systemMeshes: currentSystemMeshes,
        femalePelvisMeshes: currentFemalePelvisMeshes,
        visibleSystems: visibleSystemsRef.current,
        biologicalSex: biologicalSexRef.current,
      });
      knollHeadersRef.current = headers;
      setKnollHeaders(headers);

      if (
        frameCamera &&
        explodeModeRef.current !== "radial" &&
        atlasDomainRef.current === "body" &&
        !activeOrganStudioRef.current
      ) {
        const fovRad = THREE.MathUtils.degToRad(camera.fov);
        const aspect = Math.max(0.5, camera.aspect || 1.4);
        const halfH = Math.max(
          boundsSize.y * 0.54,
          (boundsSize.x * 0.54) / aspect
        );
        const dist = Math.min(
          21.5,
          Math.max(3.6, (halfH / Math.tan(fovRad * 0.5)) * 1.18)
        );
        cameraTweenRef.current = {
          active: true,
          pos: new THREE.Vector3(
            boundsCenter.x,
            boundsCenter.y + 0.12,
            boundsCenter.z + dist
          ),
          look: boundsCenter.clone(),
        };
      }
      visualDirtyRef.current = true;
      requestRender(true);
    };
    recomputeKnollLayoutFnRef.current = recomputeKnollLayout;

    const reindexAllMeshCaches = () => {
      ALL_SYSTEM_IDS.forEach((sysId) => {
        currentSystemMeshes[sysId] = indexGroupMeshes(currentSystemGroups[sysId]);
        currentSystemMeshes[sysId].forEach((m) => ensureMeshKnollMetrics(m));
      });
      currentFemalePelvisMeshes = indexGroupMeshes(currentFemalePelvisGroup);
      currentFemalePelvisMeshes.forEach((m) => ensureMeshKnollMetrics(m));
      currentPathologyMeshes = indexGroupMeshes(currentPathologyGroup);
      setPathologyMeshCount(currentPathologyMeshes.length);
      recomputeKnollLayout(false);
      visualDirtyRef.current = true;
    };

    const clearCurrentAnatomy = () => {
      anatomyRoot.clear();
      currentDisposables.forEach((d) => {
        try {
          d.dispose();
        } catch {
          // ignore already disposed
        }
      });
      currentDisposables = [];
      currentClickables = [];
      currentHeartPulseMeshes = [];
      currentFemalePelvisGroup = undefined;
      currentFemalePelvisMeshes = [];
      currentPathologyGroup = new THREE.Group();
      currentPathologyMeshes = [];
      ALL_SYSTEM_IDS.forEach((sysId) => {
        currentSystemMeshes[sysId] = [];
      });
      highlightedSelectedTargets = [];
      highlightedHoverTargets = [];
      selectionRimGroup.visible = false;
      selectionRimPool.forEach((rm) => {
        rm.visible = false;
        rm.geometry = sharedPlaceholderGeo;
      });
      hoverRimPool.forEach((hm) => {
        hm.visible = false;
        hm.geometry = sharedPlaceholderGeo;
      });
      setPathologyMeshCount(0);
    };

    const rebuildSearchEntries = (meshes: THREE.Mesh[]): GlbSearchEntry[] => {
      const seen = new Set<string>();
      const entries: GlbSearchEntry[] = [];
      for (const m of meshes) {
        const displayName =
          (m.userData.meshDisplayName as string | undefined) || m.name;
        const structureId =
          (m.userData.structureId as string | undefined) || "skeleton";
        const system = (m.userData.system as ConcreteSystemId) || "skeletal";
        if (!displayName || seen.has(displayName)) continue;
        seen.add(displayName);
        entries.push({
          displayName,
          structureId,
          system,
          systemLabel: m.userData.isPathology
            ? "PATHOLOGY"
            : STRUCTURE_CATALOG[structureId]?.systemLabel || system.toUpperCase(),
        });
      }
      entries.sort((a, b) => a.displayName.localeCompare(b.displayName));
      return entries;
    };

    const mountProcedural = () => {
      clearCurrentAnatomy();
      const built = buildFullHumanAnatomy(isSoftwareGl);
      currentSystemGroups = built.systemGroups;
      currentSkinGroup = built.skinGroup;
      currentExplodeOffsets = built.explodeOffsets;
      currentClickables = built.clickables;
      currentHeartPulseMeshes = built.heartPulseMeshes;
      currentDisposables = built.disposables;
      rigTransformRef.current = undefined;

      anatomyRoot.add(currentSkinGroup);
      ALL_SYSTEM_IDS.forEach((sysId) => {
        anatomyRoot.add(currentSystemGroups[sysId]);
      });
      anatomyRoot.add(currentPathologyGroup);
      reindexAllMeshCaches();

      setModelMode("procedural");
      setGlbAttribution(null);
      setGlbMeshEntries(rebuildSearchEntries(currentClickables));
      setSelectedMeshName(null);
      setHiddenKeys([]);
      setIsolatedKey(null);
    };

    const mountGlbAnatomy = (loaded: LoadedGlbAnatomy) => {
      if (disposed) {
        loaded.disposables.forEach((d) => d.dispose());
        return;
      }
      clearCurrentAnatomy();
      currentSystemGroups = loaded.systemGroups;
      currentPathologyGroup = loaded.pathologyGroup;
      currentFemalePelvisGroup = loaded.femalePelvisGroup;
      currentSkinGroup = loaded.skinGroup;
      currentExplodeOffsets = DEFAULT_EXPLODE_OFFSETS;
      currentClickables = loaded.clickables;
      currentHeartPulseMeshes = loaded.heartPulseMeshes;
      currentDisposables = loaded.disposables;
      rigTransformRef.current = loaded.rigTransform;
      const activeToneHex =
        SKIN_TONE_PRESETS.find((t) => t.id === skinToneIdRef.current)?.hex ||
        SKIN_TONE_PRESETS[1].hex;

      if (currentSystemGroups.integumentary.children.length === 0) {
        const skinBuilt = buildSyntheticIntegumentaryGroup(
          loaded.landmarks?.bodyBox,
          loaded.landmarks,
          { toneHex: activeToneHex, includeMammaryGlands: true }
        );
        skinBuilt.meshes.forEach((m) =>
          currentSystemGroups.integumentary.add(m)
        );
        currentClickables.push(...skinBuilt.meshes);
        currentDisposables.push(...skinBuilt.disposables);
      }

      if (
        !currentSystemGroups.lymphatic.children.some((c) =>
          /thoracic duct/i.test(c.name || "")
        )
      ) {
        const lymphSupp = buildLymphaticSupplement(
          loaded.landmarks,
          isSoftwareGl
        );
        lymphSupp.meshes.forEach((m) =>
          currentSystemGroups.lymphatic.add(m)
        );
        currentClickables.push(...lymphSupp.meshes);
        currentDisposables.push(...lymphSupp.disposables);
      }

      if (
        !currentFemalePelvisGroup ||
        currentFemalePelvisGroup.children.length === 0
      ) {
        const femaleSupp = buildFemaleReproductiveSupplement(
          loaded.landmarks,
          isSoftwareGl,
          activeToneHex
        );
        if (!currentFemalePelvisGroup) {
          currentFemalePelvisGroup = new THREE.Group();
        }
        femaleSupp.pelvicMeshes.forEach((m) =>
          currentFemalePelvisGroup!.add(m)
        );
        currentClickables.push(...femaleSupp.pelvicMeshes);
        currentDisposables.push(...femaleSupp.disposables);
      }

      anatomyRoot.add(currentSkinGroup);
      ALL_SYSTEM_IDS.forEach((sysId) => {
        anatomyRoot.add(currentSystemGroups[sysId]);
      });
      anatomyRoot.add(currentPathologyGroup);
      if (currentFemalePelvisGroup) {
        anatomyRoot.add(currentFemalePelvisGroup);
      }
      reindexAllMeshCaches();

      setModelMode("glb");
      setGlbAttribution(loaded.attribution || null);
      setGlbMeshEntries(rebuildSearchEntries(currentClickables));
      setHiddenKeys([]);
      setIsolatedKey(null);
      setSelectedMeshName(null);
      requestRender(true);
    };

    const mergeGlbAnatomy = (loaded: LoadedGlbAnatomy) => {
      if (disposed) {
        loaded.disposables.forEach((d) => d.dispose());
        return;
      }
      // Only replace synthetic skin if incoming GLB actually contains a complete full-body skin envelope (>= 20 meshes)
      if (loaded.systemGroups.integumentary.children.length >= 20) {
        const toRemove = currentSystemGroups.integumentary.children.filter(
          (c) => Boolean(c.userData?.isSyntheticFallback)
        );
        toRemove.forEach((c) => {
          currentSystemGroups.integumentary.remove(c);
          const idx = currentClickables.indexOf(c as THREE.Mesh);
          if (idx >= 0) currentClickables.splice(idx, 1);
        });
      }
      ALL_SYSTEM_IDS.forEach((sysId) => {
        const srcGrp = loaded.systemGroups[sysId];
        const dstGrp = currentSystemGroups[sysId];
        if (!srcGrp || !dstGrp) return;
        const children = [...srcGrp.children];
        children.forEach((child) => dstGrp.add(child));
      });
      if (loaded.pathologyGroup && loaded.pathologyGroup.children.length > 0) {
        [...loaded.pathologyGroup.children].forEach((child) =>
          currentPathologyGroup.add(child)
        );
      }
      if (loaded.femalePelvisGroup && loaded.femalePelvisGroup.children.length > 0) {
        if (!currentFemalePelvisGroup) {
          currentFemalePelvisGroup = new THREE.Group();
          anatomyRoot.add(currentFemalePelvisGroup);
        }
        [...loaded.femalePelvisGroup.children].forEach((child) =>
          currentFemalePelvisGroup!.add(child)
        );
      }

      currentClickables.push(...loaded.clickables);
      currentHeartPulseMeshes.push(...loaded.heartPulseMeshes);
      currentDisposables.push(...loaded.disposables);
      if (!rigTransformRef.current && loaded.rigTransform) {
        rigTransformRef.current = loaded.rigTransform;
      }
      reindexAllMeshCaches();

      setModelMode("glb");
      if (loaded.attribution) {
        setGlbAttribution((prev) =>
          prev ? `${prev} + ${loaded.attribution}` : loaded.attribution || null
        );
      }
      setGlbMeshEntries(rebuildSearchEntries(currentClickables));
      requestRender(true);
    };

    const removePackFromScene = (packId: string) => {
      const stripFromGroup = (grp?: THREE.Group) => {
        if (!grp) return;
        const matches = grp.children.filter(
          (c) => c.userData?.packId === packId
        );
        matches.forEach((obj) => {
          grp.remove(obj);
          if (obj instanceof THREE.Mesh) {
            const idx = currentClickables.indexOf(obj);
            if (idx >= 0) currentClickables.splice(idx, 1);
            const hIdx = currentHeartPulseMeshes.indexOf(obj);
            if (hIdx >= 0) currentHeartPulseMeshes.splice(hIdx, 1);
            obj.geometry?.dispose();
            if (Array.isArray(obj.material)) {
              obj.material.forEach((m) => m.dispose());
            } else {
              obj.material?.dispose();
            }
          }
        });
      };

      ALL_SYSTEM_IDS.forEach((sysId) => stripFromGroup(currentSystemGroups[sysId]));
      stripFromGroup(currentPathologyGroup);
      stripFromGroup(currentFemalePelvisGroup);
      reindexAllMeshCaches();
      setGlbMeshEntries(rebuildSearchEntries(currentClickables));
      requestRender(true);
    };

    swapGlbSceneFnRef.current = mountGlbAnatomy;
    mergeGlbSceneFnRef.current = mergeGlbAnatomy;
    removePackByIdFnRef.current = removePackFromScene;
    restoreProceduralFnRef.current = () => {
      mountProcedural();
      requestRender(true);
    };

    setGlbStatus("Loading High-Quality Z-Anatomy 3D Models...");

    void (async () => {
      const manifest = await fetchAnatomyManifest("/models/manifest.json");
      if (!manifest || disposed) return;
      try {
        const loaded = await loadManifestGlbPacks(
          manifest,
          isSoftwareGl,
          (i, total, label) => {
            if (!disposed) {
              setGlbStatus(`Loading Z-Anatomy (${i}/${total}): ${label}`);
            }
          }
        );
        if (!disposed && loaded.meshCount > 0) {
          mountGlbAnatomy(loaded);
        } else {
          mountProcedural();
        }
      } catch (err) {
        console.warn("GLB load failed, falling back to procedural:", err);
        if (!disposed) mountProcedural();
      } finally {
        if (!disposed) setGlbStatus(null);
      }
    })();

    capturePngFnRef.current = () => {
      if (disposed || contextIsLost || renderer.getContext().isContextLost()) {
        return null;
      }
      try {
        renderer.render(scene, camera);
        return renderer.domElement.toDataURL("image/png");
      } catch {
        return null;
      }
    };

    focusKeyFnRef.current = (targetKey: string) => {
      const box = new THREE.Box3();
      let matched = 0;
      currentClickables.forEach((m) => {
        if (!m.visible || !m.parent?.visible) return;
        const key = getMeshSelectionKey(m);
        if (key === targetKey || m.userData.structureId === targetKey) {
          m.updateWorldMatrix(true, false);
          box.expandByObject(m);
          matched += 1;
        }
      });
      if (matched === 0) {
        currentClickables.forEach((m) => {
          const key = getMeshSelectionKey(m);
          if (key === targetKey || m.userData.structureId === targetKey) {
            m.updateWorldMatrix(true, false);
            box.expandByObject(m);
            matched += 1;
          }
        });
      }
      if (matched === 0 || box.isEmpty()) return false;

      const center = new THREE.Vector3();
      const size = new THREE.Vector3();
      box.getCenter(center);
      box.getSize(size);
      const radius = Math.max(size.length() * 0.5, 0.14);
      const fovRad = THREE.MathUtils.degToRad(camera.fov);
      const dist = Math.min(
        5.5,
        Math.max(0.55, (radius / Math.sin(fovRad / 2)) * 1.25)
      );

      const dir = new THREE.Vector3()
        .subVectors(camera.position, controls.target)
        .normalize();
      if (dir.lengthSq() < 0.001) dir.set(0.15, 0.12, 1);

      const nextPos = center.clone().addScaledVector(dir, dist);
      cameraTweenRef.current = {
        active: true,
        pos: nextPos,
        look: center,
      };
      requestRender();
      return true;
    };

    const focusOrganMeshes = (organId: OrganStudioId, subPartQuery?: string) => {
      const box = new THREE.Box3();
      const q = subPartQuery?.toLowerCase().trim() || "";
      const expandFromMesh = (m: THREE.Mesh) => {
        ensureMeshKnollMetrics(m);
        const c = m.userData.knollCenter as THREE.Vector3 | undefined;
        const s = m.userData.knollSize as THREE.Vector3 | undefined;
        if (c && s && s.lengthSq() > 0) {
          box.expandByPoint(
            new THREE.Vector3(c.x - s.x * 0.5, c.y - s.y * 0.5, c.z - s.z * 0.5)
          );
          box.expandByPoint(
            new THREE.Vector3(c.x + s.x * 0.5, c.y + s.y * 0.5, c.z + s.z * 0.5)
          );
        } else {
          m.updateWorldMatrix(true, false);
          box.expandByObject(m);
        }
      };

      ALL_SYSTEM_IDS.forEach((sysId) => {
        currentSystemMeshes[sysId].forEach((m) => {
          if (!matchesOrganStudioMesh(m, organId)) return;
          if (q) {
            const label = getOrganStudioMeshLabel(m);
            const sId = ((m.userData?.structureId as string) || "").toLowerCase();
            if (!label.includes(q) && sId !== q) return;
          }
          expandFromMesh(m);
        });
      });

      if (box.isEmpty() && q) {
        ALL_SYSTEM_IDS.forEach((sysId) => {
          currentSystemMeshes[sysId].forEach((m) => {
            if (matchesOrganStudioMesh(m, organId)) expandFromMesh(m);
          });
        });
      }

      if (box.isEmpty()) {
        const fallbackId =
          organId === "heart"
            ? "heart"
            : organId === "brain"
            ? "cerebrum"
            : organId === "lungs"
            ? "lungs"
            : "kidneys";
        const cat = STRUCTURE_CATALOG[fallbackId];
        if (cat) {
          const rMeta = GRAYS_REGIONS.find((r) => r.id === cat.graysRegion);
          if (rMeta) {
            const coords = getCameraCoords(rMeta.camera);
            cameraTweenRef.current = {
              active: true,
              pos: new THREE.Vector3(...coords.pos),
              look: new THREE.Vector3(...coords.look),
            };
          }
        }
        requestRender(true);
        return;
      }

      const center = new THREE.Vector3();
      const size = new THREE.Vector3();
      box.getCenter(center);
      box.getSize(size);
      const radius = Math.max(size.length() * 0.5, 0.14);
      const fovRad = THREE.MathUtils.degToRad(camera.fov);
      const dist = Math.min(
        3.6,
        Math.max(0.5, (radius / Math.sin(fovRad / 2)) * 1.45)
      );
      const dir = new THREE.Vector3(0.24, 0.14, 0.96).normalize();
      cameraTweenRef.current = {
        active: true,
        pos: center.clone().addScaledVector(dir, dist),
        look: center,
      };
      requestRender(true);
    };

    enterOrganStudioFnRef.current = (organId: OrganStudioId) => {
      focusOrganMeshes(organId);
    };
    focusOrganSubPartFnRef.current = (organId: OrganStudioId, query: string) => {
      focusOrganMeshes(organId, query);
    };

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };
    let isPointerDown = false;
    let lastHoverTime = 0;

    const pickHit = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);

      if (atlasDomainRef.current === "cell") {
        const visibleCellClickables = cellClickables.filter((m) => m.visible);
        const rawHits = raycaster.intersectObjects(visibleCellClickables, false);
        if (rawHits.length > 1 && rawHits[0].object.userData?.organelleId === "cytoplasm") {
          const innerHit = rawHits.find(
            (h) =>
              h.object.userData?.organelleId !== "cytoplasm" &&
              h.object.userData?.organelleId !== "cell_wall"
          );
          if (innerHit) {
            return { hits: [innerHit, ...rawHits], rect };
          }
        }
        return { hits: rawHits, rect };
      }

      const visibleClickables = currentClickables.filter(
        (m) => m.visible && m.parent?.visible
      );
      const hits = raycaster.intersectObjects(visibleClickables, false);
      if (
        hits.length > 1 &&
        hits[0].object.userData?.system === "integumentary" &&
        (systemOpacitiesRef.current.integumentary ?? 100) < 75 &&
        !peelModeRef.current
      ) {
        const innerHit = hits.find(
          (h) => h.object.userData?.system !== "integumentary"
        );
        if (innerHit) {
          return { hits: [innerHit, ...hits], rect };
        }
      }
      return { hits, rect };
    };

    const onPointerDown = (e: PointerEvent) => {
      isPointerDown = true;
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerMove = (e: PointerEvent) => {
      if (
        isPointerDown ||
        (atlasDomainRef.current === "body" &&
          (osceModeRef.current === "spotter" || osceModeRef.current === "locate"))
      ) {
        if (hoveredKeyRef.current !== null) {
          hoveredKeyRef.current = null;
          setHoveredInfo(null);
          requestRender(true);
        }
        if (osceModeRef.current === "locate" && !isPointerDown) {
          renderer.domElement.style.cursor = "crosshair";
        }
        return;
      }
      const now = performance.now();
      if (now - lastHoverTime < 45) return;
      lastHoverTime = now;

      const { hits, rect } = pickHit(e.clientX, e.clientY);
      if (hits.length > 0) {
        const hitMesh = hits[0].object;

        if (atlasDomainRef.current === "cell") {
          const orgId = (hitMesh.userData?.organelleId as string) || "cytoplasm";
          const orgInfo = CELL_ORGANELLES.find((o) => o.id === orgId);
          renderer.domElement.style.cursor = "pointer";
          const prevKey = hoveredKeyRef.current;
          hoveredKeyRef.current = orgId;
          setHoveredInfo({
            label: orgInfo?.name || orgId,
            systemLabel:
              cellTypeRef.current === "plant" ? "PLANT CELL" : "ANIMAL CELL",
            x: e.clientX - rect.left,
            y: e.clientY - rect.top,
          });
          if (prevKey !== orgId) requestRender(true);
          return;
        }

        const key = getMeshSelectionKey(hitMesh);
        const structId = hitMesh.userData.structureId as string;
        const catalogMeta = structId ? STRUCTURE_CATALOG[structId] : undefined;
        const label =
          (hitMesh.userData.meshDisplayName as string | undefined) ||
          catalogMeta?.pinLabel ||
          structId ||
          "Structure";
        const systemLabel = hitMesh.userData.isPathology
          ? "PATHOLOGY"
          : catalogMeta?.systemLabel ||
            String(hitMesh.userData.system || "Anatomy").toUpperCase();

        renderer.domElement.style.cursor = peelModeRef.current ? "crosshair" : "pointer";
        const prevKey = hoveredKeyRef.current;
        hoveredKeyRef.current = key;
        setHoveredInfo({
          label,
          systemLabel,
          x: e.clientX - rect.left,
          y: e.clientY - rect.top,
        });
        if (prevKey !== key) requestRender(true);
      } else {
        renderer.domElement.style.cursor = peelModeRef.current ? "crosshair" : "";
        if (hoveredKeyRef.current !== null) {
          hoveredKeyRef.current = null;
          setHoveredInfo(null);
          requestRender(true);
        }
      }
    };

    const onPointerLeave = () => {
      isPointerDown = false;
      renderer.domElement.style.cursor = "";
      if (hoveredKeyRef.current !== null) {
        hoveredKeyRef.current = null;
        setHoveredInfo(null);
        requestRender(true);
      }
    };

    const selectHitMesh = (hitMesh: THREE.Object3D, shouldFocus: boolean) => {
      if (osceModeRef.current === "spotter" || osceModeRef.current === "locate") return;
      let hitId = (hitMesh.userData.structureId as string) || "";
      let customName =
        (hitMesh.userData.meshDisplayName as string | undefined) || hitMesh.name || null;

      if (customName) {
        customName = customName
          .replace(/muscle[l1]$/i, "Muscle")
          .replace(/wrist[l1]$/i, "Wrist")
          .trim();
      }

      const lower = `${customName || ""} ${hitId}`.toLowerCase();
      const meshSys = hitMesh.userData.system as string | undefined;

      if (!hitId || !STRUCTURE_CATALOG[hitId]) {
        if (meshSys === "muscular") {
          hitId = /\b(tibialis|fibular|peroneal|gastrocnem|soleus|achilles|quadriceps|rectus femoris|vastus|hamstring|sartorius|gracilis|adductor|glute|piriformis|psoas|iliacus|popliteus|extensor hallucis|flexor hallucis|extensor digitorum longus|flexor digitorum longus|plantar|foot|toe|calcane)\b/i.test(
            lower
          )
            ? /\b(gastrocnem|soleus|achilles)\b/i.test(lower)
              ? "gastrocnemius_soleus"
              : "quadriceps_hamstrings"
            : /\b(biceps|triceps|brachialis|brachioradialis|pronator|supinator|flexor carpi|extensor carpi|retinaculum|palmar|thenar|hypothenar|lumbrical|pollicis)\b/i.test(
                lower
              )
            ? "biceps_forearm"
            : /\b(trapez)\b/i.test(lower)
            ? "trapezius"
            : /\b(latissimus)\b/i.test(lower)
            ? "latissimus_dorsi"
            : /\b(sternocleidomastoid)\b/i.test(lower)
            ? "sternocleidomastoid"
            : /\b(rectus abdominis|oblique|transversus abdominis)\b/i.test(lower)
            ? "rectus_abdominis"
            : "pectoralis_deltoid";
        } else {
          hitId = "skeleton";
        }
      }

      const struct = STRUCTURE_CATALOG[hitId] || STRUCTURE_CATALOG.skeleton;
      setSelectedStructure(struct);
      setSelectedMeshName(customName);
      setPlateHidden(false);
      setPlateCollapsed(false);

      if (
        struct.system === "muscular" ||
        meshSys === "muscular" ||
        /\b(muscle|tendon|retinaculum|fascia|aponeurosis|bursa|bursal|bursar|bursae)\b/i.test(lower)
      ) {
        setPlateTab("oiai");
      }

      if (shouldFocus || autoSpotlightRef.current) {
        if (autoSpotlightRef.current) {
          setGhostOthers(true);
        }
        requestAnimationFrame(() => {
          focusKeyFnRef.current?.(customName || hitId);
        });
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      isPointerDown = false;
      const dist = Math.hypot(
        e.clientX - pointerDownPos.x,
        e.clientY - pointerDownPos.y
      );
      if (dist > 10) return;

      const { hits } = pickHit(e.clientX, e.clientY);
      if (hits.length > 0) {
        if (atlasDomainRef.current === "cell") {
          const orgId = hits[0].object.userData?.organelleId as string | undefined;
          if (orgId) setSelectedOrganelleId(orgId);
          return;
        }
        if (osceModeRef.current === "locate") {
          onLocateClickRef.current?.(hits[0].object);
        } else if (
          explodeModeRef.current !== "radial" &&
          explodeRef.current > 5 &&
          tapSnapsBackRef.current &&
          !activeOrganStudioRef.current
        ) {
          const snapKey = getMeshSelectionKey(hits[0].object);
          if (snapKey) {
            setSnappedBackKeys((prev) =>
              prev.includes(snapKey)
                ? prev.filter((k) => k !== snapKey)
                : [...prev, snapKey]
            );
          }
          selectHitMesh(hits[0].object, false);
        } else if (peelModeRef.current) {
          const hitMesh = hits[0].object;
          const peelKey = getMeshSelectionKey(hitMesh);
          if (peelKey) {
            setIsolatedKey(null);
            setHiddenKeys((prev) => (prev.includes(peelKey) ? prev : [...prev, peelKey]));
          }
        } else {
          selectHitMesh(hits[0].object, false);
        }
      }
    };

    const onDoubleClick = (e: MouseEvent) => {
      if (atlasDomainRef.current === "cell") return;
      if (osceModeRef.current === "locate") return;
      const { hits } = pickHit(e.clientX, e.clientY);
      if (hits.length > 0) {
        selectHitMesh(hits[0].object, true);
      }
    };

    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    renderer.domElement.addEventListener("pointermove", onPointerMove);
    renderer.domElement.addEventListener("pointerleave", onPointerLeave);
    renderer.domElement.addEventListener("pointerup", onPointerUp);
    renderer.domElement.addEventListener("dblclick", onDoubleClick);

    let lastTime = performance.now();
    let pulseClock = 0;
    let breathClock = 0;
    let perfClock = 0;

    function afterDraw(cb: () => void) {
      if (disposed || contextIsLost) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || gl.isContextLost()) return;
      const sync =
        typeof gl.fenceSync === "function"
          ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
          : null;
      if (!sync) {
        frameId = window.setTimeout(() => {
          if (!disposed && !contextIsLost) cb();
        }, 80);
        return;
      }
      gl.flush();
      const poll = () => {
        if (disposed || contextIsLost || gl.isContextLost()) {
          try {
            gl.deleteSync(sync);
          } catch {
            // ignore
          }
          return;
        }
        const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(() => {
            if (!disposed && !contextIsLost) cb();
          }, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const applyCentroidScale = (m: THREE.Mesh, s: number) => {
      const baseScale = m.userData.baseScale as THREE.Vector3 | undefined;
      const orig = m.userData.originalPosition as THREE.Vector3 | undefined;
      const basePos =
        (m.userData.prePulsePos as THREE.Vector3 | undefined) || orig;
      if (baseScale) {
        m.scale.set(baseScale.x * s, baseScale.y * s, baseScale.z * s);
      } else {
        m.scale.set(s, s, s);
      }
      if (orig && basePos) {
        const localCenter = m.userData.knollLocalCenter as THREE.Vector3 | undefined;
        if (localCenter) {
          _localCenterOffset.copy(localCenter).sub(orig);
          m.position.copy(basePos).addScaledVector(_localCenterOffset, 1 - s);
        } else {
          m.position.copy(basePos);
        }
      }
    };

    const resetCentroidScale = (m: THREE.Mesh) => {
      const baseScale = m.userData.baseScale as THREE.Vector3 | undefined;
      if (baseScale) m.scale.copy(baseScale);
      else m.scale.set(1, 1, 1);
      const basePos =
        (m.userData.prePulsePos as THREE.Vector3 | undefined) ||
        (m.userData.originalPosition as THREE.Vector3 | undefined);
      if (basePos) m.position.copy(basePos);
    };

    function applyVisualState(delta: number): boolean {
      let needsAnotherFrame = false;
      const isDark = darkModeRef.current;

      if (atlasDomainRef.current === "cell") {
        anatomyRoot.visible = false;
        cellRoot.visible = true;
        shadowPlane.visible = false;
        controls.autoRotate = false;

        if (visualDirtyRef.current) {
          visualDirtyRef.current = false;
          const targetBg = isDark ? 0x0f1218 : 0xe9eef6;
          if (scene.background instanceof THREE.Color) {
            scene.background.setHex(targetBg);
          }
          if (scene.fog instanceof THREE.FogExp2) {
            scene.fog.color.setHex(targetBg);
          }
          scene.environmentIntensity = isDark ? 0.28 : 0.2;
          studioLighting.update(isDark);

          const selOrg = selectedOrganelleIdRef.current;
          const hovOrg = hoveredKeyRef.current;
          highlightedSelectedTargets = [];
          highlightedHoverTargets = [];
          for (let i = 0; i < cellClickables.length; i++) {
            const m = cellClickables[i];
            const mat = m.material as THREE.MeshStandardMaterial;
            if (!mat || !mat.emissive) continue;
            const orgId = m.userData?.organelleId as string | undefined;
            const baseEmissive = m.userData?.baseEmissive as THREE.Color | undefined;
            const baseIntensity =
              (m.userData?.baseEmissiveIntensity as number | undefined) ?? 0.25;

            if (selOrg && orgId === selOrg) {
              if (baseEmissive) mat.emissive.copy(baseEmissive);
              else mat.emissive.setHex(0xfffcf7);
              mat.emissiveIntensity = Math.max(baseIntensity, 0.16);
              if (m.visible && highlightedSelectedTargets.length < MAX_SELECTION_RIM_POOL) {
                highlightedSelectedTargets.push(m);
              }
            } else if (hovOrg && orgId === hovOrg) {
              if (baseEmissive) mat.emissive.copy(baseEmissive);
              else mat.emissive.setHex(0xe0f2fe);
              mat.emissiveIntensity = Math.max(baseIntensity, 0.1);
              if (m.visible && highlightedHoverTargets.length < MAX_HOVER_RIM_POOL) {
                highlightedHoverTargets.push(m);
              }
            } else {
              if (baseEmissive) mat.emissive.copy(baseEmissive);
              else mat.emissive.setHex(0x000000);
              mat.emissiveIntensity = baseIntensity;
            }
          }
        }
        cellRoot.updateMatrixWorld(true);
        selectionRimMaterial.uniforms.uColor.value.setHex(isDark ? 0x38bdf8 : 0x0284c7);
        selectionRimMaterial.uniforms.uIntensity.value = isDark ? 0.92 : 0.85;
        selectionRimMaterial.uniforms.uPower.value = 2.35;
        selectionRimMaterial.uniforms.uClipEnabled.value = 0;
        hoverRimMaterial.uniforms.uColor.value.setHex(isDark ? 0x7dd3fc : 0x0ea5e9);
        hoverRimMaterial.uniforms.uClipEnabled.value = 0;
        for (let i = 0; i < MAX_SELECTION_RIM_POOL; i++) {
          const rm = selectionRimPool[i];
          const src = highlightedSelectedTargets[i];
          if (src && src.visible) {
            rm.geometry = src.geometry;
            rm.matrix.copy(src.matrixWorld);
            rm.matrixWorld.copy(src.matrixWorld);
            rm.visible = true;
          } else {
            rm.visible = false;
          }
        }
        for (let i = 0; i < MAX_HOVER_RIM_POOL; i++) {
          const hm = hoverRimPool[i];
          const src = highlightedHoverTargets[i];
          if (src && src.visible) {
            hm.geometry = src.geometry;
            hm.matrix.copy(src.matrixWorld);
            hm.matrixWorld.copy(src.matrixWorld);
            hm.visible = true;
          } else {
            hm.visible = false;
          }
        }
        selectionRimGroup.visible =
          highlightedSelectedTargets.length > 0 || highlightedHoverTargets.length > 0;
      } else {
        anatomyRoot.visible = true;
        cellRoot.visible = false;

        const vis = visibleSystemsRef.current;
        const isoKey = isolatedKeyRef.current;
        const pulseOn = cardiacPulseRef.current;
        const activeOrgan = activeOrganStudioRef.current;
        const studioTab = organStudioTabRef.current;

        const targetExp = activeOrgan ? 0 : explodeRef.current / 100;
        explodeDisplayRef.current = THREE.MathUtils.damp(
          explodeDisplayRef.current,
          targetExp,
          9,
          delta
        );
        if (Math.abs(explodeDisplayRef.current - targetExp) > 0.002) {
          visualDirtyRef.current = true;
          needsAnotherFrame = true;
        }
        const smoothExp = explodeDisplayRef.current;

        shadowPlane.visible =
          !(explodeModeRef.current !== "radial" && smoothExp >= 0.05) &&
          !activeOrgan;

        controls.autoRotate = Boolean(activeOrgan && organAutoRotateRef.current);
        controls.autoRotateSpeed = 1.4;
        if (controls.autoRotate) {
          needsAnotherFrame = true;
        }

        if (visualDirtyRef.current) {
          visualDirtyRef.current = false;
          const opacities = systemOpacitiesRef.current;
          const sex = biologicalSexRef.current;
          const mode = filterModeRef.current;
          const region = activeRegionRef.current;
          const xr = xrayRef.current;
          const attachmentsOn = showAttachmentsRef.current;
          const pathologyOn = showPathologyRef.current;
          const selId = selectedIdRef.current;
          const selMeshName = selectedMeshNameRef.current;
          const hovKey = hoveredKeyRef.current;
          const hiddenList = hiddenKeysRef.current;
          const ghostMode = ghostOthersRef.current;
          const popOutOn = popOutSelectedRef.current;
          const clip = clipModeRef.current;
          const clipPct = clipSlicePercentRef.current / 100;
          const loMatches = loHighlightedIdsRef.current;
          const snappedList = snappedBackKeysRef.current;
          const expMode = explodeModeRef.current;
          const deepBrainVessels = brainDeepVesselsRef.current;
          const activeSkinPreset =
            SKIN_TONE_PRESETS.find((p) => p.id === skinToneIdRef.current) ||
            SKIN_TONE_PRESETS[1];

          const targetBg = isDark ? 0x0f1218 : 0xe9eef6;
          if (scene.background instanceof THREE.Color) {
            scene.background.setHex(targetBg);
          }
          if (scene.fog instanceof THREE.FogExp2) {
            scene.fog.color.setHex(targetBg);
          }
          pedestalMat.color.setHex(isDark ? 0x181c26 : 0xdde5f0);
          scene.environmentIntensity = isDark ? 0.28 : 0.2;
          studioLighting.update(isDark);

          currentSkinGroup.visible = false;

          sagittalPlane.constant = clipPct * 0.58;
          coronalPlane.constant = clipPct * 0.38;
          axialPlane.constant = 0.35 + clipPct * 2.0;

          const activeClipPlanes =
            clip === "sagittal"
              ? SAGITTAL_CLIP
              : clip === "coronal"
              ? CORONAL_CLIP
              : clip === "axial"
              ? AXIAL_CLIP
              : NO_CLIP_PLANES;

          highlightedSelectedTargets = [];
          highlightedHoverTargets = [];

          const styleMeshList = (
            meshes: THREE.Mesh[],
            groupVisible: boolean,
            key: ConcreteSystemId,
            systemToggledOn: boolean,
            targetSystemOpacity: number,
            isPathologyList = false
          ) => {
            for (let idx = 0; idx < meshes.length; idx++) {
              const child = meshes[idx];

              if (!child.userData.originalPosition) {
                child.userData.originalPosition = child.position.clone();
              }
              const origPos = child.userData.originalPosition as THREE.Vector3;

              const sIdEarly = child.userData.structureId as string;
              const meshKeyEarly = getMeshSelectionKey(child);
              const isSelectedEarly = selMeshName
                ? meshKeyEarly === selMeshName
                : sIdEarly === selId;

              if (activeOrgan) {
                child.position.copy(origPos);
              } else if (expMode !== "radial") {
                const isSnapped =
                  snappedList.includes(meshKeyEarly) ||
                  (Boolean(sIdEarly) && snappedList.includes(sIdEarly));
                const knollDelta = child.userData.knollLocalDelta as
                  | THREE.Vector3
                  | undefined;
                if (isSnapped || !knollDelta) {
                  child.position.copy(origPos);
                } else {
                  _knollTargetPos.copy(origPos).add(knollDelta);
                  child.position.lerpVectors(origPos, _knollTargetPos, smoothExp);
                }
              } else {
                applyCleanSystemExplode(child, key, smoothExp);
              }

              if (popOutOn && isSelectedEarly && !isoKey) {
                const refCenter =
                  (child.userData.meshCenter as THREE.Vector3 | undefined) || origPos;
                const horizLen = Math.hypot(refCenter.x, refCenter.z);
                if (horizLen > 0.06) {
                  const dirX = refCenter.x / horizLen;
                  const dirZ = refCenter.z / horizLen;
                  const anteriorLift = refCenter.z < -0.14 ? 0 : 0.14;
                  _popDir.set(dirX * 0.68, 0.06, dirZ * 0.68 + anteriorLift);
                } else {
                  _popDir.set(0.18, 0.06, 0.72);
                }
                child.position.add(_popDir);
              }

              if (!child.userData.prePulsePos) {
                child.userData.prePulsePos = new THREE.Vector3();
              }
              (child.userData.prePulsePos as THREE.Vector3).copy(child.position);

              const baseScale = child.userData.baseScale as THREE.Vector3 | undefined;
              if (baseScale) child.scale.copy(baseScale);
              else child.scale.set(1, 1, 1);

              const mat = child.material as THREE.MeshStandardMaterial;
              if (!mat) continue;

              if (child.userData.baseOpacity === undefined) {
                child.userData.baseOpacity = mat.opacity;
                child.userData.baseTransparent = mat.transparent;
              }
              const baseOpacity = child.userData.baseOpacity as number;

              const sId = child.userData.structureId as string;
              const meshKey = getMeshSelectionKey(child);
              const meta = STRUCTURE_CATALOG[sId];
              const meshSex = child.userData.sex as BiologicalSex | undefined;
              const attachmentType = child.userData.attachmentType as
                | "origin"
                | "insertion"
                | undefined;

              if (attachmentType) {
                child.visible = !activeOrgan && attachmentsOn;
                if (child.visible) {
                  mat.transparent = false;
                  mat.opacity = 1.0;
                  mat.depthWrite = true;
                  if (attachmentType === "origin") {
                    mat.color.setHex(0xd62839);
                    mat.emissive.setHex(0xd62839);
                    mat.emissiveIntensity = 0.5;
                  } else {
                    mat.color.setHex(0x1d63dc);
                    mat.emissive.setHex(0x1d63dc);
                    mat.emissiveIntensity = 0.5;
                  }
                }
                continue;
              }

              if (meshSex === "female" && sex === "male") {
                child.visible = false;
                continue;
              }
              if (meshSex === "male" && sex === "female") {
                child.visible = false;
                continue;
              }

              const nl = child.name.toLowerCase();
              if (
                sex === "female" &&
                (nl.includes("testis") ||
                  nl.includes("testicular") ||
                  nl.includes("pampiniform") ||
                  nl.includes("prostate") ||
                  nl.includes("penis") ||
                  nl.includes("glans") ||
                  nl.includes("cavernosum") ||
                  nl.includes("spongiosum") ||
                  nl.includes("bulbospongios") ||
                  nl.includes("scrotum") ||
                  nl.includes("scrotal") ||
                  nl.includes("vas deferens") ||
                  nl.includes("ductus deferens") ||
                  nl.includes("seminal") ||
                  nl.includes("male urethra") ||
                  nl.includes("epididym"))
              ) {
                child.visible = false;
                continue;
              }
              if (
                sex === "male" &&
                (nl.includes("uterus") ||
                  nl.includes("uterine") ||
                  nl.includes("ovary") ||
                  nl.includes("ovarian") ||
                  nl.includes("fallopian") ||
                  nl.includes("fimbriae") ||
                  nl.includes("infundibulum") ||
                  nl.includes("cervix") ||
                  nl.includes("vagina") ||
                  nl.includes("clitor") ||
                  nl.includes("prepuce") ||
                  nl.includes("vulva") ||
                  nl.includes("vestibular") ||
                  nl.includes("bartholin") ||
                  nl.includes("introitus") ||
                  nl.includes("labia") ||
                  nl.includes("labium") ||
                  nl.includes("mons pubis") ||
                  nl.includes("perineal body") ||
                  nl.includes("broad ligament") ||
                  nl.includes("round ligament of uterus") ||
                  nl.includes("suspensory ligament of ovary") ||
                  nl.includes("uterosacral") ||
                  nl.includes("female urethra") ||
                  nl.includes("mammary") ||
                  nl.includes("breast") ||
                  nl.includes("areola") ||
                  nl.includes("nipple"))
              ) {
                child.visible = false;
                continue;
              }

              const isSelected = selMeshName
                ? meshKey === selMeshName
                : sId === selId;
              const isHovered = hovKey !== null && meshKey === hovKey;
              const isLoMatched = loMatches.includes(sId);
              const isHidden =
                hiddenList.includes(meshKey) || hiddenList.includes(sId);

              if (activeOrgan) {
                child.visible =
                  !isPathologyList &&
                  !isHidden &&
                  matchesOrganStudioMesh(child, activeOrgan);
              } else if (isoKey) {
                const isSkinGroupMatch =
                  (isoKey === "integument_layers" || isoKey === "integumentary") &&
                  key === "integumentary";
                const isSkeletonGroupMatch =
                  isoKey === "skeleton" && key === "skeletal";
                child.visible =
                  isSkinGroupMatch ||
                  isSkeletonGroupMatch ||
                  meshKey === isoKey ||
                  sId === isoKey;
              } else if (isHidden) {
                child.visible = false;
              } else if (isPathologyList) {
                child.visible = groupVisible;
              } else {
                const regionMatch =
                  mode !== "regions" ||
                  region === "all" ||
                  meta?.graysRegion === region ||
                  (region === "back" && sId === "skeleton");

                if (
                  mode === "regions" &&
                  region !== "all" &&
                  !xr &&
                  key !== "skeletal"
                ) {
                  child.visible = regionMatch && systemToggledOn;
                } else {
                  child.visible = groupVisible;
                }
              }

              if (mat.clippingPlanes !== activeClipPlanes) {
                mat.clippingPlanes = activeClipPlanes;
              }

              if (isPathologyList) {
                mat.transparent = false;
                mat.opacity = 1;
                if (mat.emissive) {
                  if (isSelected) {
                    mat.emissive.setHex(0xfbbf24);
                    mat.emissiveIntensity = 0.72;
                  } else if (isHovered) {
                    mat.emissive.setHex(0xf97316);
                    mat.emissiveIntensity = 0.55;
                  } else {
                    mat.emissive.setHex(0x881337);
                    mat.emissiveIntensity = 0.24;
                  }
                }
                continue;
              }

              const glassForDeepBrain =
                (selId === "circle_of_willis" && sId === "cerebrum") ||
                (activeOrgan === "brain" &&
                  deepBrainVessels &&
                  sId !== "circle_of_willis" &&
                  (sId === "cerebrum" ||
                    /\b(cortex|frontal|parietal|temporal|occipital|cerebral hemisphere|gyrus)\b/i.test(
                      nl
                    )));
              const glassForDeepHeart =
                selId === "cardiac_valves" && sId === "heart";

              if (activeOrgan) {
                if (glassForDeepBrain) {
                  mat.transparent = true;
                  mat.opacity = isDark ? 0.16 : 0.18;
                } else {
                  mat.transparent = baseOpacity < 0.99;
                  mat.opacity = baseOpacity;
                }
              } else if (ghostMode && !isoKey) {
                if (isSelected) {
                  mat.transparent = targetSystemOpacity < 0.99;
                  mat.opacity = baseOpacity * targetSystemOpacity;
                } else {
                  mat.transparent = true;
                  mat.opacity = isDark ? 0.11 : 0.12;
                }
              } else if (key === "skeletal") {
                const regionMatch =
                  mode !== "regions" ||
                  region === "all" ||
                  meta?.graysRegion === region ||
                  (region === "back" && sId === "skeleton");

                if (systemToggledOn) {
                  mat.transparent =
                    (!regionMatch && xr) || targetSystemOpacity < 0.99;
                  mat.opacity =
                    !regionMatch && xr
                      ? 0.24 * targetSystemOpacity
                      : baseOpacity * targetSystemOpacity;
                } else {
                  mat.transparent = true;
                  mat.opacity = xr ? (isDark ? 0.18 : 0.22) : 0.0;
                }
              } else if (glassForDeepBrain || glassForDeepHeart) {
                mat.transparent = true;
                mat.opacity = (isDark ? 0.22 : 0.25) * targetSystemOpacity;
              } else {
                const regionMatch =
                  mode !== "regions" ||
                  region === "all" ||
                  meta?.graysRegion === region;
                if (!regionMatch && xr) {
                  mat.transparent = true;
                  mat.opacity = (isDark ? 0.14 : 0.12) * targetSystemOpacity;
                } else {
                  mat.transparent = targetSystemOpacity < 0.99;
                  mat.opacity = baseOpacity * targetSystemOpacity;
                }
              }

              if (key === "integumentary") {
                if (!activeOrgan && !isoKey && !isHidden) {
                  child.visible = groupVisible;
                }
                const isTranslucentSkin =
                  targetSystemOpacity < 0.96 || (ghostMode && !isSelected);
                const effectiveSkinOpacity =
                  ghostMode && !isSelected
                    ? Math.min(targetSystemOpacity, isDark ? 0.12 : 0.14)
                    : targetSystemOpacity;
                child.renderOrder = isTranslucentSkin ? 2 : 0;
                mat.side =
                  child.userData.structureId === "mammary_glands"
                    ? THREE.DoubleSide
                    : THREE.FrontSide;
                mat.depthWrite = !isTranslucentSkin || targetSystemOpacity > 0.85;
                mat.opacity = effectiveSkinOpacity;
                if (mat.transparent !== isTranslucentSkin) {
                  mat.transparent = isTranslucentSkin;
                  mat.needsUpdate = true;
                }
                if (child.userData.skinRole === "areola" && mat.color) {
                  mat.color.set(activeSkinPreset.areolaHex);
                } else if (mat.color) {
                  mat.color.set(activeSkinPreset.hex);
                }
                const physMat = mat as THREE.MeshPhysicalMaterial;
                if (physMat.sheenColor) {
                  physMat.sheenColor.set(activeSkinPreset.sheenHex);
                  physMat.sheen = isTranslucentSkin ? 0.1 : 0.24;
                }
              } else if (child.userData.skinToneSync) {
                if (mat.color) {
                  mat.color.set(activeSkinPreset.hex);
                }
                const physMat = mat as THREE.MeshPhysicalMaterial;
                if (physMat.sheenColor) {
                  physMat.sheenColor.set(activeSkinPreset.sheenHex);
                }
              }

              if (
                isSelected &&
                child.visible &&
                !(sId === "skeleton" && !selMeshName)
              ) {
                if (highlightedSelectedTargets.length < MAX_SELECTION_RIM_POOL) {
                  highlightedSelectedTargets.push(child);
                }
              } else if (isHovered && child.visible) {
                if (highlightedHoverTargets.length < MAX_HOVER_RIM_POOL) {
                  highlightedHoverTargets.push(child);
                }
              }

              if (mat.emissive) {
                if (isSelected) {
                  if (osceModeRef.current === "spotter") {
                    mat.emissive.setHex(0xf59e0b);
                    mat.emissiveIntensity = 0.18;
                  } else if (key === "integumentary") {
                    // Keep translucent skin natural without flooding the envelope purple
                    mat.emissive.setHex(0x000000);
                    mat.emissiveIntensity = 0;
                  } else {
                    // Neutral studio luminance lift so tissue keeps 100% of its true anatomical color & shading
                    mat.emissive.setHex(0xfffcf7);
                    mat.emissiveIntensity = isDark ? 0.055 : 0.035;
                  }
                } else if (isHovered) {
                  if (key === "integumentary") {
                    mat.emissive.setHex(0x000000);
                    mat.emissiveIntensity = 0;
                  } else {
                    mat.emissive.setHex(0xe0f2fe);
                    mat.emissiveIntensity = isDark ? 0.05 : 0.03;
                  }
                } else if (isLoMatched) {
                  mat.emissive.setHex(0x0ea5e9);
                  mat.emissiveIntensity = 0.14;
                } else {
                  mat.emissive.setHex(0x000000);
                  mat.emissiveIntensity = 0;
                }
              }
            }
          };

          if (currentFemalePelvisGroup) {
            const femaleOn = Boolean(vis.renal) && sex === "female";
            const femaleGroupVis =
              !activeOrgan &&
              (Boolean(isoKey) || femaleOn) &&
              !hiddenList.includes("pelvic_floor");
            currentFemalePelvisGroup.visible = femaleGroupVis;
            styleMeshList(
              currentFemalePelvisMeshes,
              femaleGroupVis,
              "renal",
              femaleOn,
              (opacities.renal ?? 100) / 100
            );
          }

          if (!activeOrgan && currentPathologyMeshes.length > 0) {
            const pathVis = Boolean(isoKey) || pathologyOn;
            currentPathologyGroup.visible = pathVis;
            styleMeshList(currentPathologyMeshes, pathVis, "cardiovascular", pathVis, 1, true);
          } else {
            currentPathologyGroup.visible = false;
          }

          ALL_SYSTEM_IDS.forEach((key) => {
            const grp = currentSystemGroups[key];
            const systemToggledOn = Boolean(vis[key]);
            const grpVis = activeOrgan
              ? currentSystemMeshes[key].some((m) =>
                  matchesOrganStudioMesh(m, activeOrgan)
                )
              : Boolean(isoKey) || systemToggledOn || (key === "skeletal" && xr);
            grp.visible = grpVis;
            styleMeshList(
              currentSystemMeshes[key],
              grpVis,
              key,
              systemToggledOn,
              (opacities[key] ?? 100) / 100
            );
          });
        }

        // Per-frame live physiology scaling (zero allocations, centroid-anchored)
        const heartStudioPhys = activeOrgan === "heart" && studioTab === "physiology";
        const lungsStudioPhys = activeOrgan === "lungs" && studioTab === "physiology";
        const kidneysStudioPhys = activeOrgan === "kidneys" && studioTab === "physiology";
        const brainStudioPhys = activeOrgan === "brain" && studioTab === "physiology";
        const ambientHeartPulse = !activeOrgan && pulseOn && vis.cardiovascular && !isoKey;

        if (heartStudioPhys || ambientHeartPulse) {
          const bpm = heartStudioPhys ? heartRateBpmRef.current : 72;
          pulseClock += delta * (bpm / 60) * Math.PI * 2;
          const phase = ((pulseClock / (Math.PI * 2)) % 1 + 1) % 1;
          const systolic =
            phase < 0.35
              ? Math.sin((phase / 0.35) * Math.PI)
              : phase < 0.6
              ? Math.sin(((phase - 0.35) / 0.25) * Math.PI) * 0.35
              : 0;
          const beatScale = 1 + systolic * 0.055;

          if (heartStudioPhys) {
            const cardioList = currentSystemMeshes.cardiovascular;
            for (let i = 0; i < cardioList.length; i++) {
              const m = cardioList[i];
              if (m.visible && matchesOrganStudioMesh(m, "heart")) {
                applyCentroidScale(m, beatScale);
              }
            }
          } else {
            for (let i = 0; i < currentHeartPulseMeshes.length; i++) {
              applyCentroidScale(currentHeartPulseMeshes[i], beatScale);
            }
          }
          needsAnotherFrame = true;
        } else {
          for (let i = 0; i < currentHeartPulseMeshes.length; i++) {
            resetCentroidScale(currentHeartPulseMeshes[i]);
          }
        }

        if (lungsStudioPhys) {
          breathClock += delta * (breathingBpmRef.current / 60) * Math.PI * 2;
          const phase = ((breathClock / (Math.PI * 2)) % 1 + 1) % 1;
          const breathCurve =
            phase < 0.42
              ? 0.5 - 0.5 * Math.cos((phase / 0.42) * Math.PI)
              : 0.5 + 0.5 * Math.cos(((phase - 0.42) / 0.58) * Math.PI);
          const lungScale = 1 + breathCurve * 0.065;
          const respList = currentSystemMeshes.respiratory;
          for (let i = 0; i < respList.length; i++) {
            const m = respList[i];
            if (
              m.visible &&
              matchesOrganStudioMesh(m, "lungs") &&
              !isAirwayMeshForLungs(m)
            ) {
              applyCentroidScale(m, lungScale);
            }
          }
          needsAnotherFrame = true;
        }

        if (kidneysStudioPhys || brainStudioPhys) {
          perfClock += delta * 3.8;
          const amp = kidneysStudioPhys
            ? 0.015 + ((gfrRateRef.current - 30) / 90) * 0.03
            : 0.012 + ((cerebralMapRef.current - 70) / 30) * 0.024;
          const perfScale = 1 + (0.5 + 0.5 * Math.sin(perfClock)) * amp;
          const cardioList = currentSystemMeshes.cardiovascular;
          const targetOrgan = kidneysStudioPhys ? "kidneys" : "brain";
          for (let i = 0; i < cardioList.length; i++) {
            const m = cardioList[i];
            if (m.visible && matchesOrganStudioMesh(m, targetOrgan)) {
              applyCentroidScale(m, perfScale);
            }
          }
          if (kidneysStudioPhys) {
            const renalList = currentSystemMeshes.renal;
            for (let i = 0; i < renalList.length; i++) {
              const m = renalList[i];
              if (m.visible && matchesOrganStudioMesh(m, "kidneys")) {
                applyCentroidScale(m, perfScale);
              }
            }
          }
          needsAnotherFrame = true;
        }

        // Sync Fresnel rim silhouette overlays to the latest world transforms (follows explode, knolling, pop-out & pulse)
        const activeClipMode = clipModeRef.current;
        const activeClipPlane =
          activeClipMode === "sagittal"
            ? sagittalPlane
            : activeClipMode === "coronal"
            ? coronalPlane
            : activeClipMode === "axial"
            ? axialPlane
            : null;
        const syncClipUniform = (mat: THREE.ShaderMaterial) => {
          if (activeClipPlane) {
            mat.uniforms.uClipEnabled.value = 1;
            mat.uniforms.uClipPlane.value.set(
              activeClipPlane.normal.x,
              activeClipPlane.normal.y,
              activeClipPlane.normal.z,
              activeClipPlane.constant
            );
          } else {
            mat.uniforms.uClipEnabled.value = 0;
          }
        };

        const hasRimTargets =
          highlightedSelectedTargets.length > 0 || highlightedHoverTargets.length > 0;
        if (hasRimTargets) {
          anatomyRoot.updateMatrixWorld(true);
          const isSpotter = osceModeRef.current === "spotter";
          selectionRimMaterial.uniforms.uColor.value.setHex(
            isSpotter ? 0xf59e0b : isDark ? 0x38bdf8 : 0x0284c7
          );
          selectionRimMaterial.uniforms.uIntensity.value = isSpotter
            ? 1.15
            : isDark
            ? 0.92
            : 0.88;
          selectionRimMaterial.uniforms.uPower.value = isSpotter ? 2.0 : 2.35;
          hoverRimMaterial.uniforms.uColor.value.setHex(isDark ? 0x7dd3fc : 0x0ea5e9);
          syncClipUniform(selectionRimMaterial);
          syncClipUniform(hoverRimMaterial);

          let visibleSelCount = 0;
          for (let i = 0; i < MAX_SELECTION_RIM_POOL; i++) {
            const rm = selectionRimPool[i];
            const src = highlightedSelectedTargets[i];
            if (src && src.visible && src.parent?.visible) {
              rm.geometry = src.geometry;
              rm.matrix.copy(src.matrixWorld);
              rm.matrixWorld.copy(src.matrixWorld);
              rm.visible = true;
              visibleSelCount++;
            } else {
              rm.visible = false;
            }
          }
          let visibleHovCount = 0;
          for (let i = 0; i < MAX_HOVER_RIM_POOL; i++) {
            const hm = hoverRimPool[i];
            const src = highlightedHoverTargets[i];
            if (src && src.visible && src.parent?.visible) {
              hm.geometry = src.geometry;
              hm.matrix.copy(src.matrixWorld);
              hm.matrixWorld.copy(src.matrixWorld);
              hm.visible = true;
              visibleHovCount++;
            } else {
              hm.visible = false;
            }
          }
          selectionRimGroup.visible = visibleSelCount > 0 || visibleHovCount > 0;
        } else {
          selectionRimGroup.visible = false;
        }
      }

      if (cameraTweenRef.current.active) {
        camera.position.x = THREE.MathUtils.damp(
          camera.position.x,
          cameraTweenRef.current.pos.x,
          10,
          delta
        );
        camera.position.y = THREE.MathUtils.damp(
          camera.position.y,
          cameraTweenRef.current.pos.y,
          7,
          delta
        );
        camera.position.z = THREE.MathUtils.damp(
          camera.position.z,
          cameraTweenRef.current.pos.z,
          7,
          delta
        );
        controls.target.x = THREE.MathUtils.damp(
          controls.target.x,
          cameraTweenRef.current.look.x,
          7,
          delta
        );
        controls.target.y = THREE.MathUtils.damp(
          controls.target.y,
          cameraTweenRef.current.look.y,
          7,
          delta
        );
        controls.target.z = THREE.MathUtils.damp(
          controls.target.z,
          cameraTweenRef.current.look.z,
          7,
          delta
        );

        if (camera.position.distanceTo(cameraTweenRef.current.pos) > 0.01) {
          needsAnotherFrame = true;
        } else {
          cameraTweenRef.current.active = false;
        }
      }

      return needsAnotherFrame;
    }

    function requestRender(markDirty = false) {
      if (markDirty) {
        visualDirtyRef.current = true;
      }
      if (disposed || contextIsLost || renderer.getContext().isContextLost()) {
        return;
      }
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        renderDirty = false;
        if (disposed || contextIsLost || renderer.getContext().isContextLost()) {
          renderBusy = false;
          return;
        }
        let tweening = false;
        let dampingActive = false;

        try {
          const now = performance.now();
          const delta = Math.min((now - lastTime) / 1000, 0.1);
          lastTime = now;

          tweening = applyVisualState(delta);
          dampingActive = controls.update();
          renderer.render(scene, camera);

          const w = container?.clientWidth || 960;
          const h = container?.clientHeight || 600;
          const isCellMode = atlasDomainRef.current === "cell";

          // Body 3D structure pins
          const pinsOn =
            !isCellMode &&
            showPinsRef.current &&
            !isolatedKeyRef.current &&
            !osceModeRef.current &&
            !activeOrganStudioRef.current;
          const visNow = visibleSystemsRef.current;
          const modeNow = filterModeRef.current;
          const regNow = activeRegionRef.current;
          const xrNow = xrayRef.current;
          const hiddenList = hiddenKeysRef.current;

          (
            Object.entries(pinElementsRef.current) as Array<
              [string, HTMLButtonElement | null]
            >
          ).forEach(([id, el]) => {
            if (!el) return;
            const meta = STRUCTURE_CATALOG[id];
            if (
              !meta ||
              !pinsOn ||
              !visNow[meta.system] ||
              hiddenList.includes(id)
            ) {
              el.style.display = "none";
              return;
            }
            const grp = currentSystemGroups[meta.system];
            _pinProj.set(
              meta.anchor[0] + grp.position.x,
              meta.anchor[1] + grp.position.y,
              meta.anchor[2] + grp.position.z
            );
            _pinProj.project(camera);
            if (_pinProj.z > 1 || _pinProj.z < -1) {
              el.style.display = "none";
              return;
            }
            const px = (_pinProj.x * 0.5 + 0.5) * w;
            const py = (-_pinProj.y * 0.5 + 0.5) * h;
            if (px < 16 || px > w - 16 || py < 16 || py > h - 16) {
              el.style.display = "none";
              return;
            }
            const regionFocused =
              modeNow !== "regions" ||
              regNow === "all" ||
              meta.graysRegion === regNow;
            el.style.display = "inline-flex";
            el.style.opacity = !regionFocused && xrNow ? "0.45" : "1";
            el.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(
              1
            )}px, 0) translate(-50%, -100%)`;
          });

          // Knolling floating group header pills
          const showKnollHeaders =
            !isCellMode &&
            explodeModeRef.current !== "radial" &&
            explodeDisplayRef.current > 0.35 &&
            !isolatedKeyRef.current &&
            !activeOrganStudioRef.current;
          const knollMap = new Map<string, KnollGroupHeader>();
          if (showKnollHeaders) {
            knollHeadersRef.current.forEach((hdr) => knollMap.set(hdr.id, hdr));
          }
          (
            Object.entries(knollHeaderElementsRef.current) as Array<
              [string, HTMLDivElement | null]
            >
          ).forEach(([id, el]) => {
            if (!el) return;
            const hdr = knollMap.get(id);
            if (!hdr || !showKnollHeaders) {
              el.style.display = "none";
              return;
            }
            _pinProj.copy(hdr.worldPos).project(camera);
            if (_pinProj.z > 1 || _pinProj.z < -1) {
              el.style.display = "none";
              return;
            }
            const px = (_pinProj.x * 0.5 + 0.5) * w;
            const py = (-_pinProj.y * 0.5 + 0.5) * h;
            if (px < 20 || px > w - 20 || py < 12 || py > h - 20) {
              el.style.display = "none";
              return;
            }
            el.style.display = "inline-flex";
            el.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(
              1
            )}px, 0) translate(-50%, -100%)`;
          });

          // 3D Cell organelle pins
          const activeCellTypeNow = cellTypeRef.current;
          (
            Object.entries(cellPinElementsRef.current) as Array<
              [string, HTMLButtonElement | null]
            >
          ).forEach(([orgId, el]) => {
            if (!el) return;
            if (!isCellMode) {
              el.style.display = "none";
              return;
            }
            const orgInfo = CELL_ORGANELLES.find((o) => o.id === orgId);
            if (!orgInfo || !orgInfo.cellTypes.includes(activeCellTypeNow)) {
              el.style.display = "none";
              return;
            }
            _pinProj.set(orgInfo.anchor[0], orgInfo.anchor[1], orgInfo.anchor[2]);
            _pinProj.project(camera);
            if (_pinProj.z > 1 || _pinProj.z < -1) {
              el.style.display = "none";
              return;
            }
            const px = (_pinProj.x * 0.5 + 0.5) * w;
            const py = (-_pinProj.y * 0.5 + 0.5) * h;
            if (px < 16 || px > w - 16 || py < 16 || py > h - 16) {
              el.style.display = "none";
              return;
            }
            el.style.display = "inline-flex";
            el.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(
              1
            )}px, 0) translate(-50%, -100%)`;
          });
        } catch (err) {
          console.error("AnatomyAtlas3D render error:", err);
        } finally {
          const finish = () => {
            renderBusy = false;
            if (
              !disposed &&
              !contextIsLost &&
              (renderDirty || tweening || dampingActive)
            ) {
              requestRender();
            }
          };
          if (isSoftwareGl && !disposed && !contextIsLost) afterDraw(finish);
          else finish();
        }
      });
    }

    requestRenderFnRef.current = requestRender;
    const handleOrbitChange = () => requestRender(false);
    controls.addEventListener("change", handleOrbitChange);

    const handleResize = () => {
      if (!container || disposed || contextIsLost) return;
      const w = container.clientWidth || 960;
      const h = container.clientHeight || 600;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };
    window.addEventListener("resize", handleResize);
    const resizeObserver =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => handleResize())
        : null;
    resizeObserver?.observe(container);

    requestRender();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener("resize", handleResize);
      resizeObserver?.disconnect();
      controls.removeEventListener("change", handleOrbitChange);
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      renderer.domElement.removeEventListener("pointermove", onPointerMove);
      renderer.domElement.removeEventListener("pointerleave", onPointerLeave);
      renderer.domElement.removeEventListener("pointerup", onPointerUp);
      renderer.domElement.removeEventListener("dblclick", onDoubleClick);
      renderer.domElement.removeEventListener(
        "webglcontextlost",
        handleContextLost
      );
      renderer.domElement.removeEventListener(
        "webglcontextrestored",
        handleContextRestored
      );
      controls.dispose();
      pedestalGeo.dispose();
      pedestalMat.dispose();
      selectionRimMaterial.dispose();
      hoverRimMaterial.dispose();
      sharedPlaceholderGeo.dispose();
      selectionRimGroup.clear();
      if (envTex) envTex.dispose();
      clearCurrentAnatomy();
      clearCellScene();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const spotterCorrectCount = useMemo(() => {
    if (!dissectionGuide?.spotterQuestions) return 0;
    return dissectionGuide.spotterQuestions.reduce((acc, q, idx) => {
      return acc + (spotterAnswers[idx] === q.correctIndex ? 1 : 0);
    }, 0);
  }, [dissectionGuide, spotterAnswers]);

  const activeOrganelleInfo = useMemo(
    () =>
      CELL_ORGANELLES.find(
        (o) => o.id === selectedOrganelleId && o.cellTypes.includes(cellType)
      ) ||
      CELL_ORGANELLES.find((o) => o.cellTypes.includes(cellType)) ||
      CELL_ORGANELLES[0],
    [selectedOrganelleId, cellType]
  );

  const activeCellOrganelles = useMemo(
    () => CELL_ORGANELLES.filter((o) => o.cellTypes.includes(cellType)),
    [cellType]
  );

  const matchedOrganForSelection = useMemo(
    () => resolveOrganStudioIdForStructure(selectedStructure?.id, selectedMeshName),
    [selectedStructure?.id, selectedMeshName]
  );

  const handleSwitchDomain = useCallback(
    (nextDomain: "body" | "cell") => {
      if (nextDomain === atlasDomain) return;
      if (nextDomain === "cell") {
        if (osceMode) exitOsceMode();
        setActiveOrganStudio(null);
        setTreeOpen(false);
        setLabOpen(false);
        setOsceMenuOpen(false);
        setSearchOpen(false);
        setAtlasDomain("cell");
        if (!selectedOrganelleId || !CELL_ORGANELLES.some((o) => o.id === selectedOrganelleId && o.cellTypes.includes(cellType))) {
          setSelectedOrganelleId("nucleus");
        }
        cameraTweenRef.current = {
          active: true,
          pos: new THREE.Vector3(0, 1.45, 3.35),
          look: new THREE.Vector3(0, 0, 0),
        };
        requestRenderFnRef.current?.(true);
      } else {
        setAtlasDomain("body");
        applyCameraPreset("anterior");
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [atlasDomain, osceMode, cellType, selectedOrganelleId, applyCameraPreset]
  );

  const handleToggleFloatingWindow = useCallback(() => {
    setFloatingWindow((prev) => {
      const next = !prev;
      if (next && typeof window !== "undefined") {
        const maxW = Math.max(320, window.innerWidth - 32);
        const maxH = Math.max(340, window.innerHeight - 32);
        const w = Math.min(floatSize.width, maxW);
        const h = Math.min(floatSize.height, maxH);
        setFloatSize({ width: w, height: h });
        setFloatPos({
          x: Math.max(16, Math.min(floatPos.x, window.innerWidth - w - 16)),
          y: Math.max(16, Math.min(floatPos.y, window.innerHeight - h - 16)),
        });
      }
      return next;
    });
  }, [floatPos.x, floatPos.y, floatSize.height, floatSize.width]);

  const handleStartFloatDrag = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if ((e.target as HTMLElement).closest("button")) return;
      e.preventDefault();
      const startX = e.clientX;
      const startY = e.clientY;
      const origX = floatPos.x;
      const origY = floatPos.y;
      const onMove = (ev: PointerEvent) => {
        const maxX = Math.max(0, window.innerWidth - floatSize.width);
        const maxY = Math.max(0, window.innerHeight - floatSize.height);
        setFloatPos({
          x: Math.max(0, Math.min(maxX, origX + (ev.clientX - startX))),
          y: Math.max(0, Math.min(maxY, origY + (ev.clientY - startY))),
        });
      };
      const onUp = () => {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
      };
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
    },
    [floatPos.x, floatPos.y, floatSize.height, floatSize.width]
  );

  const handleStartFloatResize = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      const startX = e.clientX;
      const startY = e.clientY;
      const origW = floatSize.width;
      const origH = floatSize.height;
      const onMove = (ev: PointerEvent) => {
        const maxW = Math.max(320, window.innerWidth - floatPos.x - 8);
        const maxH = Math.max(340, window.innerHeight - floatPos.y - 8);
        setFloatSize({
          width: Math.max(320, Math.min(maxW, origW + (ev.clientX - startX))),
          height: Math.max(340, Math.min(maxH, origH + (ev.clientY - startY))),
        });
      };
      const onUp = () => {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
      };
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
    },
    [floatPos.x, floatPos.y, floatSize.height, floatSize.width]
  );

  const handleOpenOrganStudio = useCallback(
    (organId: OrganStudioId) => {
      if (atlasDomain !== "body") setAtlasDomain("body");
      if (osceMode) exitOsceMode();
      setTreeOpen(false);
      setLabOpen(false);
      setOsceMenuOpen(false);
      setSearchOpen(false);
      setBrainDeepVessels(false);
      setActiveOrganStudio(organId);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [atlasDomain, osceMode]
  );

  const handleCloseOrganStudio = useCallback(() => {
    setActiveOrganStudio(null);
    setOrganAutoRotate(false);
    setBrainDeepVessels(false);
    applyCameraPreset("anterior");
  }, [applyCameraPreset]);

  const hideNormalPlate =
    (osceMode !== null && osceMode !== "peel") ||
    atlasDomain === "cell" ||
    activeOrganStudio !== null;

  return (
    <div
      style={
        floatingWindow
          ? {
              left: floatPos.x,
              top: floatPos.y,
              width: floatSize.width,
              height: floatSize.height,
            }
          : undefined
      }
      className={
        floatingWindow
          ? "fixed z-40 rounded-2xl shadow-2xl border border-[var(--border-bright)] bg-[var(--bg-canvas)] flex flex-col overflow-hidden"
          : "relative flex-1 w-full h-full min-h-[540px] overflow-hidden bg-[var(--bg-canvas)] flex flex-col"
      }
    >
      {floatingWindow && (
        <div
          onPointerDown={handleStartFloatDrag}
          className="h-9 shrink-0 px-3 flex items-center justify-between gap-2 bg-[var(--bg-surface)] border-b border-[var(--border-dim)] cursor-move select-none"
        >
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
            <GripHorizontal className="w-4 h-4 text-[var(--text-muted)]" />
            <span>
              {atlasDomain === "cell"
                ? `3D Cell Explorer (${cellType === "plant" ? "Plant" : "Animal"})`
                : activeOrganStudio
                ? `Organ Studio: ${activeOrganStudio.toUpperCase()}`
                : "3D Anatomy Atlas"}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setFloatingWindow(false)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-dim)] text-[11px] font-semibold text-[var(--text-primary)] hover:border-[var(--color-accent)] cursor-pointer"
          >
            <Minimize2 className="w-3 h-3" />
            Dock Back
          </button>
        </div>
      )}

      <div className="relative flex-1 w-full h-full overflow-hidden">
      <div
        ref={mountRef}
        className="w-full h-full cursor-grab active:cursor-grabbing"
      />

      {/* Z-Anatomy Directory Tree Sidebar */}
      <AnatomyTreeSidebar
        isOpen={treeOpen}
        onClose={() => setTreeOpen(false)}
        selectedStructureId={selectedStructure?.id}
        selectedMeshName={selectedMeshName}
        glbMeshEntries={sexFilteredGlbEntries}
        hiddenKeys={hiddenKeys}
        isolatedKey={isolatedKey}
        onSelectStructure={(struct, meshName) =>
          handleSelectStructure(struct, meshName)
        }
        onIsolateStructure={(key) => {
          setIsolatedKey((prev) => (prev === key ? null : key));
        }}
        onHideStructure={(key) => {
          setIsolatedKey(null);
          setHiddenKeys((prev) => (prev.includes(key) ? prev : [...prev, key]));
        }}
        onUnhideStructure={(key) => {
          setHiddenKeys((prev) => prev.filter((k) => k !== key));
        }}
        onRestoreAllHidden={handleRestoreAllHidden}
        onFocusStructure={(key) => {
          requestAnimationFrame(() => {
            focusKeyFnRef.current?.(key);
          });
        }}
      />

      {/* Hidden local GLB / FBX model input */}
      <input
        ref={glbInputRef}
        type="file"
        accept=".glb,.gltf,.fbx"
        multiple
        className="hidden"
        onChange={(e) => void handleLoadLocalGlb(e.target.files)}
      />

      {/* Hover Structure Tooltip */}
      {hoveredInfo && osceMode !== "spotter" && osceMode !== "locate" && (
        <div
          style={{
            transform: `translate3d(${hoveredInfo.x + 14}px, ${Math.max(
              10,
              hoveredInfo.y - 12
            )}px, 0)`,
          }}
          className="pointer-events-none absolute top-0 left-0 z-30 px-2.5 py-1.5 rounded-xl bg-[#111827]/95 dark:bg-[#0B0F17]/95 text-white shadow-lg border border-white/15"
        >
          <div className="text-[11px] font-semibold leading-tight">
            {hoveredInfo.label}
          </div>
          <div className="text-[9px] text-sky-300 font-medium">
            {hoveredInfo.systemLabel} · {peelMode ? "Click to peel layer away" : "Double-click to focus"}
          </div>
        </div>
      )}

      {/* GLB Status Toast */}
      {glbStatus && (
        <div className="pointer-events-none absolute top-14 left-1/2 -translate-x-1/2 z-30 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#1D222B]/95 text-white text-xs font-medium shadow-lg border border-white/10">
          <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-400" />
          <span>{glbStatus}</span>
        </div>
      )}

      {/* 3D Floating Structure Pins */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden z-[5]">
        {visiblePinStructures.map((struct) => {
          const isSel = selectedStructure?.id === struct.id && !selectedMeshName;
          const isLo = loHighlightedIds.includes(struct.id);
          return (
            <button
              key={struct.id}
              ref={(el) => {
                pinElementsRef.current[struct.id] = el;
              }}
              type="button"
              onClick={() => handleSelectStructure(struct)}
              style={{ display: "none", left: 0, top: 0 }}
              className={`pointer-events-auto absolute inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-semibold border shadow-sm transition-colors whitespace-nowrap ${
                isSel
                  ? "bg-[var(--color-accent)] text-white border-[var(--color-accent)] z-20"
                  : isLo
                  ? "bg-sky-600 text-white border-sky-500 z-10"
                  : "bg-[var(--bg-surface)]/95 text-[var(--text-primary)] border-[var(--border-dim)] hover:border-[var(--color-accent)]"
              }`}
            >
              <MapPin className="w-3 h-3 shrink-0" />
              <span>{struct.pinLabel}</span>
            </button>
          );
        })}

        {/* Knolling Group Floating Headers */}
        {knollHeaders.map((hdr) => (
          <div
            key={hdr.id}
            ref={(el) => {
              knollHeaderElementsRef.current[hdr.id] = el;
            }}
            style={{ display: "none", left: 0, top: 0 }}
            className="pointer-events-none absolute inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#111827]/95 dark:bg-[#0B0F17]/95 text-white text-[11px] font-semibold border border-white/15 shadow-lg whitespace-nowrap"
          >
            {hdr.label}
          </div>
        ))}

        {/* 3D Cell Organelle Pins */}
        {activeCellOrganelles.map((org) => {
          const isSel = selectedOrganelleId === org.id;
          return (
            <button
              key={org.id}
              ref={(el) => {
                cellPinElementsRef.current[org.id] = el;
              }}
              type="button"
              onClick={() => setSelectedOrganelleId(org.id)}
              style={{ display: "none", left: 0, top: 0 }}
              className={`pointer-events-auto absolute inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px] font-semibold border shadow-sm transition-colors whitespace-nowrap cursor-pointer ${
                isSel
                  ? "bg-[var(--color-accent)] text-white border-[var(--color-accent)] z-20"
                  : "bg-[var(--bg-surface)]/95 text-[var(--text-primary)] border-[var(--border-dim)] hover:border-[var(--color-accent)]"
              }`}
            >
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: org.colorHex }}
              />
              <span>{org.name.split(" (")[0]}</span>
            </button>
          );
        })}
      </div>

      {contextLost && (
        <div className="absolute inset-0 flex items-center justify-center bg-[var(--bg-canvas)]/90 text-sm text-[var(--text-muted)]">
          Restoring 3D anatomical model...
        </div>
      )}

      {/* Active Muscle Origin/Insertion Color Key */}
      {showAttachments && (
        <div className="pointer-events-none absolute bottom-20 right-3.5 z-10 px-3 py-1.5 rounded-xl bg-[var(--bg-surface)]/95 border border-[var(--border-dim)] shadow-md flex items-center gap-3 text-[11px] font-medium text-[var(--text-primary)]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#d62839]" />
            Origin
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#1d63dc]" />
            Insertion
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#1fa855]" />
            Lymphatics
          </span>
        </div>
      )}

      {/* Unified Non-Overlapping Top HUD Row */}
      <div className="absolute top-3 left-3 right-3 z-20 pointer-events-none flex flex-col-reverse md:flex-row items-stretch md:items-start justify-between gap-2">
        {/* Top-Left Slot: Domain Switcher + OSCE / Cell Inspector / Organ Studio / Structure Plate */}
        <div className="pointer-events-auto min-w-0 max-w-full md:shrink-0 space-y-2">
          {!osceMode && (
            <div className="inline-flex items-center gap-0.5 p-0.5 rounded-2xl bg-[var(--bg-surface)]/95 border border-[var(--border-bright)] shadow-md">
              <button
                type="button"
                onClick={() => {
                  if (activeOrganStudio) handleCloseOrganStudio();
                  handleSwitchDomain("body");
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                  atlasDomain === "body" && !activeOrganStudio
                    ? "bg-[var(--color-accent)] text-white shadow-2xs"
                    : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                }`}
              >
                <User className="w-3.5 h-3.5" />
                Body
              </button>
              <button
                type="button"
                onClick={() => {
                  if (activeOrganStudio) {
                    handleCloseOrganStudio();
                  } else {
                    handleOpenOrganStudio(matchedOrganForSelection || "heart");
                  }
                }}
                title="Dedicated Organ Studio (Heart, Brain, Lungs, Kidneys + Live Physiology)"
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                  atlasDomain === "body" && activeOrganStudio
                    ? "bg-[var(--color-accent)] text-white shadow-2xs"
                    : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                }`}
              >
                <Heart className="w-3.5 h-3.5" />
                Organ Studio
              </button>
              <button
                type="button"
                onClick={() => handleSwitchDomain("cell")}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                  atlasDomain === "cell"
                    ? "bg-[var(--color-accent)] text-white shadow-2xs"
                    : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                }`}
              >
                <Microscope className="w-3.5 h-3.5" />
                Cell
              </button>
            </div>
          )}

          {atlasDomain === "cell" && !osceMode && (
            <div className="w-full sm:w-[355px] max-w-full rounded-2xl bg-[var(--bg-surface)]/95 border border-[var(--border-bright)] shadow-xl p-3.5 space-y-3 max-h-[70vh] overflow-y-auto">
              <div className="flex items-center justify-between gap-2 border-b border-[var(--border-dim)] pb-2.5">
                <div className="flex items-center gap-1.5">
                  <Microscope className="w-4 h-4 text-[var(--color-accent)]" />
                  <span className="font-display text-xs font-bold text-[var(--text-primary)]">
                    3D Cell Inspector
                  </span>
                </div>
                <div className="inline-flex items-center p-0.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)]">
                  <button
                    type="button"
                    onClick={() => setCellType("plant")}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                      cellType === "plant"
                        ? "bg-[var(--color-accent)] text-white"
                        : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    Plant Cell
                  </button>
                  <button
                    type="button"
                    onClick={() => setCellType("animal")}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                      cellType === "animal"
                        ? "bg-[var(--color-accent)] text-white"
                        : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    Animal Cell
                  </button>
                </div>
              </div>

              {activeOrganelleInfo && (
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{ backgroundColor: activeOrganelleInfo.colorHex }}
                    />
                    <h3 className="font-display text-sm font-bold text-[var(--text-primary)]">
                      {activeOrganelleInfo.name}
                    </h3>
                  </div>
                  <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                    {activeOrganelleInfo.summary}
                  </p>
                  <div className="p-2.5 rounded-xl bg-[var(--color-accent-soft)] border border-[var(--color-accent)]/25 text-[11px] text-[var(--text-primary)] leading-relaxed">
                    {activeOrganelleInfo.medBioPearl}
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <span className="block text-[10.5px] font-semibold text-[var(--text-muted)] uppercase tracking-wider">
                  Organelles ({activeCellOrganelles.length})
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {activeCellOrganelles.map((org) => {
                    const active = selectedOrganelleId === org.id;
                    return (
                      <button
                        key={org.id}
                        type="button"
                        onClick={() => setSelectedOrganelleId(org.id)}
                        className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border text-[11px] font-medium transition-colors cursor-pointer ${
                          active
                            ? "bg-[var(--color-accent)] text-white border-[var(--color-accent)]"
                            : "bg-[var(--bg-elevated)] border-[var(--border-dim)] text-[var(--text-primary)] hover:border-[var(--color-accent)]"
                        }`}
                      >
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: org.colorHex }}
                        />
                        {org.name.split(" (")[0]}
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  onAskStudyBuddy(
                    activeOrganelleInfo.name,
                    `${cellType === "plant" ? "Plant Cell" : "Animal Cell"} Organelle`,
                    `${activeOrganelleInfo.summary} ${activeOrganelleInfo.medBioPearl}`
                  )
                }
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--color-accent)] text-white text-xs font-semibold hover:brightness-110 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Ask Study Buddy
              </button>
            </div>
          )}

          {atlasDomain === "body" && activeOrganStudio && !osceMode && (
            <OrganStudioPanel
              activeOrgan={activeOrganStudio}
              onSelectOrgan={(org) => {
                setBrainDeepVessels(false);
                setActiveOrganStudio(org);
              }}
              tab={organStudioTab}
              onSelectTab={setOrganStudioTab}
              autoRotate={organAutoRotate}
              onToggleAutoRotate={() => setOrganAutoRotate((v) => !v)}
              heartRateBpm={heartRateBpm}
              onSetHeartRateBpm={setHeartRateBpm}
              breathingBpm={breathingBpm}
              onSetBreathingBpm={setBreathingBpm}
              gfrRate={gfrRate}
              onSetGfrRate={setGfrRate}
              cerebralMap={cerebralMap}
              onSetCerebralMap={setCerebralMap}
              brainDeepVessels={brainDeepVessels}
              onToggleBrainDeepVessels={() => {
                setBrainDeepVessels((v) => !v);
                focusOrganSubPartFnRef.current?.("brain", "circle_of_willis");
              }}
              onFocusSubPart={(query) => {
                if (activeOrganStudio === "brain" && query === "circle_of_willis") {
                  setBrainDeepVessels(true);
                }
                focusOrganSubPartFnRef.current?.(activeOrganStudio, query);
              }}
              onClose={handleCloseOrganStudio}
              onAskStudyBuddy={(topic, sub, notes) => onAskStudyBuddy(topic, sub, notes)}
            />
          )}

          {osceMode && (
            <div className="w-[90vw] max-w-[395px] rounded-2xl bg-[var(--bg-surface)]/95 border border-[var(--border-bright)] shadow-xl overflow-hidden">
          <div className="px-3.5 py-2.5 border-b border-[var(--border-dim)] flex items-center justify-between gap-2 bg-[var(--bg-elevated)]">
            <div className="flex items-center gap-2 min-w-0">
              <Target className="w-4 h-4 text-[var(--color-accent)] shrink-0" />
              <span className="text-xs font-semibold text-[var(--text-primary)] truncate">
                {osceMode === "spotter"
                  ? "OSCE Timed Pin Spotter"
                  : osceMode === "locate"
                  ? "Pin-Drop Locate Challenge"
                  : osceMode === "peel"
                  ? "OSCE Layer Peeling Drill"
                  : osceMode === "danger_zones"
                  ? "Surgical Danger Zones"
                  : "Anatomical Relations Drill"}
              </span>
            </div>
            <div className="flex items-center gap-2.5 shrink-0">
              {!osceFinished && (
                <span className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
                  {osceIndex + 1}/{osceStations.length} · {osceScore} pt
                </span>
              )}
              {osceMode !== "peel" && !osceFinished && (
                <span
                  className={`inline-flex items-center gap-1 text-[11px] font-mono font-semibold tabular-nums ${
                    osceTimeLeft <= 10
                      ? "text-rose-600 dark:text-rose-400"
                      : "text-[var(--color-accent)]"
                  }`}
                >
                  <Clock className="w-3 h-3" />
                  {osceTimeLeft}s
                </span>
              )}
              <button
                type="button"
                onClick={exitOsceMode}
                title="Exit OSCE Mode"
                className="p-1 rounded-lg hover:bg-[var(--bg-surface)] text-[var(--text-muted)]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {osceStations.length > 0 && (
            <div className="h-1 w-full bg-[var(--bg-elevated)]">
              <div
                className="h-full bg-[var(--color-accent)] transition-all duration-300"
                style={{
                  width: `${Math.round(
                    ((osceFinished ? osceStations.length : osceIndex + 1) /
                      osceStations.length) *
                      100
                  )}%`,
                }}
              />
            </div>
          )}

          {osceFinished ? (
            <div className="p-4 space-y-3 text-center">
              <Trophy className="w-8 h-8 mx-auto text-amber-500" />
              <div>
                <h3 className="font-display text-base font-semibold text-[var(--text-primary)] tabular-nums">
                  OSCE Complete: {osceScore}/{osceStations.length}
                </h3>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  {osceLoggedWeakCount > 0
                    ? `${osceLoggedWeakCount} missed topic${
                        osceLoggedWeakCount === 1 ? "" : "s"
                      } logged to your Weak-Spots tracker for Active Recall.`
                    : "Clean sweep! Zero weak spots logged."}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => startOsceMode(osceMode)}
                  className="px-3.5 py-1.5 rounded-xl bg-[var(--color-accent)] text-white text-xs font-semibold whitespace-nowrap"
                >
                  Run Again
                </button>
                {osceMode === "spotter" && (
                  <button
                    type="button"
                    onClick={() => startOsceMode("locate")}
                    className="px-3.5 py-1.5 rounded-xl bg-[var(--color-accent-soft)] text-[var(--color-accent)] text-xs font-semibold whitespace-nowrap"
                  >
                    Switch to Pin-Drop Locate
                  </button>
                )}
                <button
                  type="button"
                  onClick={exitOsceMode}
                  className="px-3.5 py-1.5 rounded-xl border border-[var(--border-dim)] text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] whitespace-nowrap"
                >
                  Return to Atlas
                </button>
              </div>
            </div>
          ) : currentOsceStation ? (
            <div className="p-3.5 space-y-2.5 max-h-[65vh] overflow-y-auto">
              <p className="text-xs font-semibold text-[var(--text-primary)] leading-relaxed">
                {currentOsceStation.prompt}
              </p>

              {osceMode === "locate" ? (
                <div className="space-y-2.5">
                  <div className="rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] p-2.5 text-[11px] text-[var(--text-muted)] space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-medium text-[var(--color-accent)]">
                        <MousePointerClick className="w-3.5 h-3.5 shrink-0" />
                        Rotate/zoom model and click the target organ
                      </span>
                      <button
                        type="button"
                        onClick={() => setOsceShowHint((v) => !v)}
                        className="px-2 py-0.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-dim)] text-[10px] font-medium text-[var(--color-accent)] whitespace-nowrap shrink-0"
                      >
                        {osceShowHint ? "Hide Hint" : "Surface Hint"}
                      </button>
                    </div>
                    {osceShowHint && currentOsceStation.hint && (
                      <p className="text-[11px] text-[var(--text-primary)] pt-0.5 leading-relaxed">
                        {currentOsceStation.hint}
                      </p>
                    )}
                  </div>

                  {(oscePeelFeedback || osceTimedOut) && (
                    <div className="space-y-2">
                      {osceTimedOut && !oscePeelFeedback && (
                        <div className="rounded-xl p-2.5 text-xs border bg-rose-50 dark:bg-rose-950/35 border-rose-300 dark:border-rose-800/50 text-rose-800 dark:text-rose-200">
                          Time’s up — logged to Weak-Spots. {currentOsceStation.explanation}
                        </div>
                      )}
                      {oscePeelFeedback && (
                        <div
                          className={`rounded-xl p-2.5 text-xs border leading-relaxed ${
                            oscePeelFeedback.ok
                              ? "bg-emerald-50 dark:bg-emerald-950/35 border-emerald-300 dark:border-emerald-800/50 text-emerald-800 dark:text-emerald-200"
                              : "bg-rose-50 dark:bg-rose-950/35 border-rose-300 dark:border-rose-800/50 text-rose-800 dark:text-rose-200"
                          }`}
                        >
                          {oscePeelFeedback.message}
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={handleNextOsceStation}
                        className="w-full py-2 px-3 rounded-xl bg-[var(--color-accent)] text-white text-xs font-semibold"
                      >
                        {osceIndex + 1 >= osceStations.length
                          ? "Finish Challenge"
                          : "Next Structure →"}
                      </button>
                    </div>
                  )}
                </div>
              ) : osceMode === "peel" ? (
                <div className="space-y-2.5">
                  <div className="rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] p-2.5 text-[11px] text-[var(--text-muted)] space-y-1">
                    <div>
                      Selected on 3D model:{" "}
                      <strong className="text-[var(--text-primary)]">
                        {selectedStructure?.pinLabel || "None"}
                      </strong>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={handleHideSelected}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-dim)] text-[10px] font-medium hover:text-rose-600"
                      >
                        <EyeOff className="w-3 h-3" />
                        Hide Selected
                      </button>
                      {hiddenKeys.length > 0 && (
                        <button
                          type="button"
                          onClick={handleUndoHide}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/30 text-[10px] font-medium text-amber-700 dark:text-amber-300"
                        >
                          <Undo2 className="w-3 h-3" />
                          Undo Peel
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setOsceShowHint((v) => !v)}
                        className="px-2 py-1 rounded-lg text-[10px] font-medium text-[var(--color-accent)]"
                      >
                        {osceShowHint ? "Hide Hint" : "Dissection Hint"}
                      </button>
                    </div>
                    {osceShowHint && currentOsceStation.hint && (
                      <p className="text-[11px] text-[var(--color-accent)] pt-1">
                        {currentOsceStation.hint}
                      </p>
                    )}
                  </div>

                  {oscePeelFeedback && (
                    <div
                      className={`rounded-xl p-2.5 text-xs border ${
                        oscePeelFeedback.ok
                          ? "bg-emerald-50 dark:bg-emerald-950/35 border-emerald-300 dark:border-emerald-800/50 text-emerald-800 dark:text-emerald-200"
                          : "bg-rose-50 dark:bg-rose-950/35 border-rose-300 dark:border-rose-800/50 text-rose-800 dark:text-rose-200"
                      }`}
                    >
                      {oscePeelFeedback.message}
                    </div>
                  )}

                  <div className="flex items-center gap-2">
                    {!oscePeelFeedback?.ok ? (
                      <button
                        type="button"
                        onClick={handleConfirmPeelTarget}
                        className="flex-1 py-2 px-3 rounded-xl bg-[var(--color-accent)] text-white text-xs font-semibold"
                      >
                        Confirm Exposed Structure
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleNextOsceStation}
                        className="flex-1 py-2 px-3 rounded-xl bg-emerald-600 text-white text-xs font-semibold"
                      >
                        {osceIndex + 1 >= osceStations.length
                          ? "Finish OSCE"
                          : "Next Target →"}
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="space-y-1.5">
                  {currentOsceStation.options.map((opt, oIdx) => {
                    const answered = oscePicked !== null || osceTimedOut;
                    const isPicked = oscePicked === oIdx;
                    const isRight = currentOsceStation.correctIndex === oIdx;
                    return (
                      <button
                        key={oIdx}
                        type="button"
                        disabled={answered}
                        onClick={() => handleAnswerOsceMcq(oIdx)}
                        className={`w-full text-left px-3 py-2 rounded-xl text-xs border transition-colors ${
                          answered
                            ? isRight
                              ? "bg-emerald-50 dark:bg-emerald-950/35 border-emerald-400 text-emerald-800 dark:text-emerald-200 font-medium"
                              : isPicked
                              ? "bg-rose-50 dark:bg-rose-950/35 border-rose-400 text-rose-800 dark:text-rose-200"
                              : "border-transparent text-[var(--text-muted)]"
                            : "border-[var(--border-dim)] hover:border-[var(--color-accent)] text-[var(--text-primary)]"
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  })}

                  {(oscePicked !== null || osceTimedOut) && (
                    <div className="pt-1.5 space-y-2">
                      {osceTimedOut && (
                        <p className="text-[11px] font-semibold text-rose-600 dark:text-rose-300 flex items-center gap-1">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          Time’s up — logged to Weak-Spots.
                        </p>
                      )}
                      <p className="text-[11px] text-[var(--text-muted)] leading-relaxed bg-[var(--bg-elevated)] p-2.5 rounded-xl border border-[var(--border-dim)]">
                        {currentOsceStation.explanation}
                      </p>
                      {STRUCTURE_CATALOG[currentOsceStation.structureId] && (
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => setOsceShowCorrelates((v) => !v)}
                              className="text-[11px] font-semibold text-[var(--color-accent)] hover:underline"
                            >
                              {osceShowCorrelates
                                ? "Hide Surface & Danger Correlates"
                                : "Show Surface & Danger Correlates"}
                            </button>
                            {osceMode === "spotter" && (
                              <button
                                type="button"
                                onClick={() =>
                                  startOsceMode("locate", currentOsceStation.structureId)
                                }
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--color-accent)] hover:underline whitespace-nowrap"
                              >
                                <MapPin className="w-3 h-3" />
                                Pin-Drop Test on 3D Model
                              </button>
                            )}
                          </div>
                          {osceShowCorrelates && (
                            <div className="rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] p-2.5 space-y-1 text-[11px] text-[var(--text-muted)] leading-relaxed">
                              <div className="font-semibold text-[var(--text-primary)]">
                                {STRUCTURE_CATALOG[currentOsceStation.structureId].graysChapter} ·{" "}
                                {STRUCTURE_CATALOG[currentOsceStation.structureId].systemLabel}
                              </div>
                              <div>
                                <strong className="text-[var(--text-primary)]">Surface: </strong>
                                {STRUCTURE_CATALOG[currentOsceStation.structureId].surfaceAnatomy}
                              </div>
                              {STRUCTURE_CATALOG[currentOsceStation.structureId].dangerZone && (
                                <div className="text-amber-700 dark:text-amber-300">
                                  <strong>Danger Zone: </strong>
                                  {STRUCTURE_CATALOG[currentOsceStation.structureId].dangerZone}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={handleNextOsceStation}
                        className="w-full py-2 px-3 rounded-xl bg-[var(--color-accent)] text-white text-xs font-semibold"
                      >
                        {osceIndex + 1 >= osceStations.length
                          ? "Finish OSCE"
                          : "Next Station →"}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : null}
        </div>
          )}

          {/* Normal Structure Plate (inside Left HUD Slot) */}
          {!hideNormalPlate && (
            <div>
              {plateHidden ? (
                <div className="flex flex-col items-start gap-1.5 max-w-[330px]">
                  <button
                    type="button"
                    onClick={() => setPlateHidden(false)}
                    title="Expand structure plate"
                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[var(--bg-surface)]/95 border border-[var(--border-bright)] shadow-md text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--color-accent)] transition-all cursor-pointer max-w-full"
                  >
                    <Layers className="w-3.5 h-3.5 text-[var(--color-accent)] shrink-0" />
                    <span className="truncate max-w-[180px] font-medium">
                      {activeDisplayTitle}
                    </span>
                    <Maximize2 className="w-3 h-3 text-[var(--text-muted)] shrink-0" />
                  </button>
                  {atlasDomain === "body" &&
                    !activeOrganStudio &&
                    !peelMode &&
                    activeSelectionKey && (
                      <div className="hidden lg:inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[var(--bg-surface)]/95 border border-[var(--border-bright)] shadow-md max-w-full">
                        <button
                          type="button"
                          onClick={handleTogglePopOut}
                          title="Pull this selected part out of the body to inspect its 3D shape"
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-semibold transition-colors ${
                            popOutSelected
                              ? "bg-emerald-600 text-white"
                              : "bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-emerald-50 dark:hover:bg-emerald-950/35"
                          }`}
                        >
                          <Maximize2 className="w-2.5 h-2.5" />
                          {popOutSelected ? "Put Back" : "Pop Out"}
                        </button>
                        <button
                          type="button"
                          onClick={handleToggleIsolateSelected}
                          title="Isolate only this structure or restore all"
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-semibold transition-colors ${
                            isolatedKey === activeSelectionKey
                              ? "bg-[var(--color-accent)] text-white"
                              : "bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:bg-[var(--color-accent-soft)] hover:text-[var(--color-accent)]"
                          }`}
                        >
                          <Box className="w-2.5 h-2.5" />
                          {isolatedKey === activeSelectionKey ? "Show All" : "Isolate"}
                        </button>
                        <button
                          type="button"
                          onClick={handleToggleSpotlight}
                          title="Auto-focus and ghost surrounding tissues on click"
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-semibold transition-colors ${
                            autoSpotlight
                              ? "bg-[var(--color-accent)] text-white"
                              : "bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                          }`}
                        >
                          <Sparkles className="w-2.5 h-2.5" />
                          Spotlight
                        </button>
                        <button
                          type="button"
                          onClick={handleHideSelected}
                          title="Peel / hide this selected structure to expose deep layers"
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/35 text-[10px] font-semibold transition-colors"
                        >
                          <Scissors className="w-2.5 h-2.5" />
                          Peel
                        </button>
                        {hiddenKeys.length > 0 && (
                          <button
                            type="button"
                            onClick={handleUndoHide}
                            title="Undo last peel"
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-[10px] font-semibold text-amber-700 dark:text-amber-300"
                          >
                            <Undo2 className="w-2.5 h-2.5" />
                            Undo
                          </button>
                        )}
                        {(popOutSelected ||
                          isolatedKey ||
                          ghostOthers ||
                          autoSpotlight ||
                          peelLayer > 0 ||
                          hiddenKeys.length > 0) && (
                          <button
                            type="button"
                            onClick={handleRestoreAllHidden}
                            title="Reset Pop Out, Isolate, Ghost, Spotlight & Peeled parts"
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-[10px] font-semibold text-amber-700 dark:text-amber-300 hover:bg-amber-100"
                          >
                            <RotateCcw className="w-2.5 h-2.5" />
                            Reset
                          </button>
                        )}
                      </div>
                    )}
                </div>
              ) : (
                <div className="w-full sm:w-[355px] max-w-full rounded-2xl bg-[var(--bg-surface)]/95 border border-[var(--border-bright)] shadow-xl overflow-hidden">
                  {/* Plate Header */}
                  <div className="px-3.5 py-2.5 border-b border-[var(--border-dim)] bg-[var(--bg-elevated)]/65 flex items-center justify-between gap-2">
                    <div className="min-w-0 flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{
                          backgroundColor:
                            BODY_SYSTEMS.find((s) => s.id === selectedStructure?.system)?.swatchHex ||
                            "var(--color-accent)",
                        }}
                      />
                      <span className="block truncate text-[11px] font-semibold text-[var(--color-accent)]">
                        {activeMuscleDetail
                          ? `${activeMuscleDetail.graysChapter} · ${selectedStructure?.systemLabel || "Muscular System"}`
                          : selectedStructure
                          ? `${selectedStructure.graysChapter} · ${selectedStructure.systemLabel}`
                          : "Full 9-System Human Atlas"}
                      </span>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => setSearchOpen((v) => !v)}
                        title="Search anatomical structures"
                        className={`lg:hidden p-1.5 rounded-lg text-xs transition-colors ${
                          searchOpen
                            ? "bg-[var(--color-accent-soft)] text-[var(--color-accent)]"
                            : "bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                        }`}
                      >
                        <Search className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => setPlateCollapsed((v) => !v)}
                        title={plateCollapsed ? "Expand readout" : "Minimize readout"}
                        className="p-1.5 rounded-lg bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        {plateCollapsed ? (
                          <ChevronDown className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronUp className="w-3.5 h-3.5" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => setPlateHidden(true)}
                        title="Minimize plate to badge"
                        className="p-1.5 rounded-lg bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--color-accent)] cursor-pointer"
                      >
                        <Minimize2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
              {/* Search Catalog Panel (Mobile / Tablet) */}
              {searchOpen && (
                <div className="lg:hidden p-2.5 border-b border-[var(--border-dim)] bg-[var(--bg-elevated)] space-y-2">
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search any bone, muscle, vessel, nerve, organ..."
                    autoFocus
                    className="w-full px-3 py-1.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)] outline-none focus:border-[var(--color-accent)]"
                  />
                  <div className="max-h-48 overflow-y-auto space-y-1">
                    {glbSearchResults.length > 0 && (
                      <>
                        <div className="px-2 pt-0.5 text-[11px] font-semibold text-[var(--color-accent)]">
                          3D GLB Meshes ({glbMeshEntries.length})
                        </div>
                        {glbSearchResults.map((entry) => (
                          <button
                            key={entry.displayName}
                            type="button"
                            onClick={() => {
                              const meta =
                                STRUCTURE_CATALOG[entry.structureId] ||
                                STRUCTURE_CATALOG.skeleton;
                              handleSelectStructure(meta, entry.displayName);
                            }}
                            className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs flex items-center justify-between gap-2 transition-colors ${
                              selectedMeshName === entry.displayName
                                ? "bg-[var(--color-accent-soft)] text-[var(--color-accent)]"
                                : "hover:bg-[var(--bg-surface)] text-[var(--text-primary)]"
                            }`}
                          >
                            <span className="truncate font-medium">
                              {entry.displayName}
                            </span>
                            <span className="shrink-0 text-[10px] text-[var(--text-muted)]">
                              {entry.systemLabel.split(" ")[0]}
                            </span>
                          </button>
                        ))}
                      </>
                    )}
                    <div className="px-2 pt-1 text-[11px] font-semibold text-[var(--text-muted)]">
                      Atlas Regions &amp; Structures
                    </div>
                    {searchResults.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => handleSelectStructure(s)}
                        className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs flex items-center justify-between gap-2 transition-colors ${
                          selectedStructure?.id === s.id && !selectedMeshName
                            ? "bg-[var(--color-accent-soft)] text-[var(--color-accent)]"
                            : "hover:bg-[var(--bg-surface)] text-[var(--text-primary)]"
                        }`}
                      >
                        <span className="truncate font-medium">{s.name}</span>
                        <span className="shrink-0 text-[10px] text-[var(--text-muted)]">
                          {s.systemLabel.split(" ")[0]}
                        </span>
                      </button>
                    ))}
                    {searchResults.length === 0 && glbSearchResults.length === 0 && (
                      <p className="text-[11px] text-[var(--text-muted)] px-2 py-2">
                        No matching structure in catalog.
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* Structure Details */}
              {!plateCollapsed && selectedStructure && (
                <div className="px-3.5 py-3 space-y-2.5 max-h-[38vh] md:max-h-[70vh] overflow-y-auto overscroll-y-contain pb-5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="font-display text-[15px] font-semibold leading-snug text-[var(--text-primary)]">
                        {activeDisplayTitle}
                      </h2>
                      {(activeMuscleDetail || selectedMeshName) && (
                        <p className="text-[10px] text-[var(--text-muted)] truncate">
                          {activeMuscleDetail
                            ? activeMuscleDetail.compartment
                            : `Group: ${selectedStructure.name}`}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          handlePronounceStructure(selectedStructure, selectedMeshName)
                        }
                        title="Read structure name & clinical pearl aloud"
                        className={`p-1 rounded-lg transition-colors ${
                          speakingStructure
                            ? "bg-[var(--color-accent)] text-white"
                            : "bg-[var(--color-accent-soft)] text-[var(--color-accent)] hover:brightness-95"
                        }`}
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          focusCurrentStructure(selectedStructure.graysRegion)
                        }
                        title="Zoom camera directly to this structure"
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[var(--color-accent-soft)] text-[10px] font-medium text-[var(--color-accent)] hover:brightness-95"
                      >
                        <Crosshair className="w-3 h-3" />
                        Focus
                      </button>
                    </div>
                  </div>

                  {/* Dissection Action Bar */}
                  <div className="flex flex-wrap items-center gap-1">
                    <button
                      type="button"
                      onClick={handleTogglePopOut}
                      title="Pull this selected part outward to inspect its 3D shape"
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-medium transition-colors ${
                        popOutSelected
                          ? "bg-emerald-600 text-white"
                          : "bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-emerald-50 dark:hover:bg-emerald-950/35"
                      }`}
                    >
                      <Maximize2 className="w-3 h-3" />
                      {popOutSelected ? "Put Back" : "Pop Out"}
                    </button>
                    <button
                      type="button"
                      onClick={handleToggleSpotlight}
                      title="Focus and ghost surrounding tissues to spotlight this structure"
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-medium transition-colors ${
                        autoSpotlight
                          ? "bg-[var(--color-accent)] text-white"
                          : "bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      <Sparkles className="w-3 h-3" />
                      Spotlight
                    </button>
                    <button
                      type="button"
                      onClick={handleHideSelected}
                      title="Peel / Hide this structure to expose deep anatomy"
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[var(--bg-elevated)] hover:bg-rose-50 dark:hover:bg-rose-950/35 text-[10px] font-medium text-[var(--text-muted)] hover:text-rose-600"
                    >
                      <EyeOff className="w-3 h-3" />
                      Hide
                    </button>
                    <button
                      type="button"
                      onClick={() => setGhostOthers((v) => !v)}
                      title="Make surrounding structures translucent to see deep 3D relations"
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-medium transition-colors ${
                        ghostOthers
                          ? "bg-[var(--color-accent-soft)] text-[var(--color-accent)]"
                          : "bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      <Ghost className="w-3 h-3" />
                      Ghost
                    </button>
                    <button
                      type="button"
                      onClick={handleToggleIsolateSelected}
                      title="Isolate only this structure"
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-medium transition-colors ${
                        isolatedKey === activeSelectionKey
                          ? "bg-[var(--color-accent)] text-white"
                          : "bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      <Box className="w-3 h-3" />
                      {isolatedKey === activeSelectionKey ? "Un-isolate" : "Isolate"}
                    </button>
                    {hiddenKeys.length > 0 && (
                      <>
                        <button
                          type="button"
                          onClick={handleUndoHide}
                          title="Undo last peel"
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/30 text-[10px] font-medium text-amber-700 dark:text-amber-300"
                        >
                          <Undo2 className="w-3 h-3" />
                          Undo
                        </button>
                        <button
                          type="button"
                          onClick={handleRestoreAllHidden}
                          title="Restore all hidden structures"
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 text-[10px] font-medium text-emerald-700 dark:text-emerald-300"
                        >
                          Show ({hiddenKeys.length})
                        </button>
                      </>
                    )}
                  </div>

                  {/* Detail Tabs (now includes OIAI) */}
                  <div className="flex items-center gap-1 p-0.5 rounded-xl bg-[var(--bg-elevated)]">
                    {(
                      [
                        { id: "overview", label: "Relations" },
                        { id: "oiai", label: "OIAI (MSK)" },
                        { id: "surface", label: "Surface" },
                        { id: "clinic", label: "Clinic" },
                      ] as const
                    ).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setPlateTab(t.id)}
                        className={`flex-1 px-2 py-1 rounded-lg text-[11px] font-medium transition-colors whitespace-nowrap ${
                          plateTab === t.id
                            ? "bg-[var(--bg-surface)] text-[var(--color-accent)]"
                            : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>

                  {plateTab === "overview" && (
                    <div className="space-y-1.5">
                      <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                        <strong className="font-medium text-[var(--text-primary)]">
                          Relations:{" "}
                        </strong>
                        {activeMuscleDetail?.relations || selectedStructure.relations}
                      </p>
                      <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                        <strong className="font-medium text-[var(--text-primary)]">
                          Neurovascular:{" "}
                        </strong>
                        {activeMuscleDetail?.bloodSupply || selectedStructure.bloodSupply}
                        {activeMuscleDetail?.innervation && !activeMuscleDetail.bloodSupply.includes(activeMuscleDetail.innervation)
                          ? ` · Nerve: ${activeMuscleDetail.innervation}`
                          : ""}
                      </p>
                      {crossLinkedStructures.length > 0 && (
                        <div className="pt-1">
                          <span className="block text-[11px] font-semibold text-[var(--text-muted)] mb-1">
                            Jump to Related Structure
                          </span>
                          <div className="flex flex-wrap gap-1">
                            {crossLinkedStructures.map((rel) => (
                              <button
                                key={rel.id}
                                type="button"
                                onClick={() => {
                                  setVisibleSystems((prev) => ({
                                    ...prev,
                                    [rel.system]: true,
                                  }));
                                  handleSelectStructure(rel);
                                }}
                                className="px-2 py-0.5 rounded-md bg-[var(--color-accent-soft)] hover:brightness-95 text-[10px] font-medium text-[var(--color-accent)] border border-[var(--border-dim)] transition-colors"
                              >
                                {rel.pinLabel} →
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {plateTab === "oiai" && (
                    <div className="space-y-2 text-xs">
                      {activeOiai ? (
                        <>
                          <p className="text-[var(--text-muted)] leading-relaxed">
                            <strong className="text-[var(--text-primary)]">
                              Origin:{" "}
                            </strong>
                            {activeOiai.origin}
                          </p>
                          <p className="text-[var(--text-muted)] leading-relaxed">
                            <strong className="text-[var(--text-primary)]">
                              Insertion:{" "}
                            </strong>
                            {activeOiai.insertion}
                          </p>
                          <p className="text-[var(--text-muted)] leading-relaxed">
                            <strong className="text-[var(--text-primary)]">
                              Action:{" "}
                            </strong>
                            {activeOiai.action}
                          </p>
                          <p className="text-[var(--color-accent)] leading-relaxed">
                            <strong className="text-[var(--text-primary)]">
                              Innervation:{" "}
                            </strong>
                            {activeOiai.innervation}
                          </p>
                          {activeMuscleDetail?.bloodSupply && (
                            <p className="text-[var(--text-muted)] leading-relaxed">
                              <strong className="text-[var(--text-primary)]">
                                Artery:{" "}
                              </strong>
                              {activeMuscleDetail.bloodSupply}
                            </p>
                          )}
                        </>
                      ) : (
                        <p className="text-[11px] text-[var(--text-muted)]">
                          Select a muscle, tendon, or retinaculum to view Origin, Insertion, Action, and Innervation (OIAI).
                        </p>
                      )}
                    </div>
                  )}

                  {plateTab === "surface" && (
                    <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                      <strong className="font-medium text-[var(--text-primary)]">
                        Surface Markings:{" "}
                      </strong>
                      {activeMuscleDetail?.surfaceAnatomy || selectedStructure.surfaceAnatomy}
                    </p>
                  )}

                  {plateTab === "clinic" && (
                    <p className="text-xs text-[var(--color-accent)] leading-relaxed">
                      {activeMuscleDetail?.clinicalPearl || selectedStructure.clinicalPearl}
                    </p>
                  )}

                  <GraysPagesPanel
                    grays={grays}
                    structureName={selectedMeshName || selectedStructure.name}
                    pinLabel={selectedMeshName || selectedStructure.pinLabel}
                    onOpenPage={setViewerPage}
                  />

                  <div className="pt-0.5 flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        onAskStudyBuddy(
                          activeDisplayTitle,
                          selectedStructure.systemLabel,
                          `${activeMuscleDetail?.graysChapter || selectedStructure.graysChapter}. ${
                            activeMuscleDetail
                              ? `Origin: ${activeMuscleDetail.origin} Insertion: ${activeMuscleDetail.insertion} Action: ${activeMuscleDetail.action} Innervation: ${activeMuscleDetail.innervation} Blood: ${activeMuscleDetail.bloodSupply}`
                              : `Surface: ${selectedStructure.surfaceAnatomy} Relations: ${selectedStructure.relations} Blood/Nerve: ${selectedStructure.bloodSupply}`
                          }`
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[var(--color-accent-soft)] hover:brightness-95 text-xs font-medium text-[var(--color-accent)]"
                    >
                      <MessageSquarePlus className="w-3.5 h-3.5" />
                      Ask Study Buddy
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setLabOpen(true);
                        void handleRunDissectionPrep(
                          `Focus strictly on ${activeDisplayTitle} (${activeMuscleDetail?.graysChapter || selectedStructure.graysChapter}). Surface Anatomy: ${activeMuscleDetail?.surfaceAnatomy || selectedStructure.surfaceAnatomy} Relations: ${activeMuscleDetail?.relations || selectedStructure.relations}`
                        );
                      }}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[var(--color-accent)] hover:brightness-110 text-white text-xs font-medium whitespace-nowrap shrink-0"
                    >
                      <Scissors className="w-3.5 h-3.5" />
                      Dissection & Spotter
                    </button>
                    {onSaveCardsToRecall && (
                      <button
                        type="button"
                        onClick={() => {
                          const backLines = activeMuscleDetail
                            ? [
                                `Origin: ${activeMuscleDetail.origin}`,
                                `Insertion: ${activeMuscleDetail.insertion}`,
                                `Action: ${activeMuscleDetail.action}`,
                                `Innervation: ${activeMuscleDetail.innervation}`,
                                `Artery: ${activeMuscleDetail.bloodSupply}`,
                              ]
                            : [
                                `Surface: ${selectedStructure.surfaceAnatomy}`,
                                `Relations: ${selectedStructure.relations}`,
                                `Neurovascular: ${selectedStructure.bloodSupply}`,
                              ];
                          onSaveCardsToRecall(
                            "3D Anatomy Pearls",
                            selectedStructure.systemLabel,
                            [
                              {
                                front: `3D Atlas (${selectedStructure.systemLabel}): Identify origin/relations, innervation & key landmarks for ${activeDisplayTitle}.`,
                                back: backLines.join("\n"),
                                clinicalPearl:
                                  activeMuscleDetail?.clinicalPearl ||
                                  selectedStructure.clinicalPearl,
                                highYieldTag:
                                  activeMuscleDetail?.graysChapter ||
                                  selectedStructure.graysChapter ||
                                  "Anatomy Spotter",
                              },
                            ]
                          );
                          setAnatomyCardSaved(true);
                          window.setTimeout(() => setAnatomyCardSaved(false), 2400);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--color-accent)] hover:border-[var(--color-accent)] whitespace-nowrap shrink-0"
                      >
                        {anatomyCardSaved ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        ) : (
                          <BookmarkPlus className="w-3.5 h-3.5" />
                        )}
                        {anatomyCardSaved ? "Saved" : "+ Flashcard"}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => isolateSystem(selectedStructure.system)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-[var(--border-dim)] text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:border-[var(--color-accent)] whitespace-nowrap shrink-0"
                    >
                      Solo {selectedStructure.systemLabel.split(" ")[0]}
                    </button>
                    {selectedStructure.system === "renal" && (
                      <button
                        type="button"
                        onClick={() => setXrayFrame((v) => !v)}
                        title="Toggle translucent Z-Anatomy bony pelvis frame behind pelvic organs"
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-[11px] font-medium whitespace-nowrap shrink-0 ${
                          xrayFrame
                            ? "border-[var(--color-accent)] bg-[var(--color-accent-soft)] text-[var(--color-accent)]"
                            : "border-[var(--border-dim)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:border-[var(--color-accent)]"
                        }`}
                      >
                        + Bony Pelvis
                      </button>
                    )}
                    {matchedOrganForSelection && (
                      <button
                        type="button"
                        onClick={() => handleOpenOrganStudio(matchedOrganForSelection)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/20 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Heart className="w-3 h-3" />
                        Open in Organ Studio
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
              )}
            </div>
          )}
        </div>

        {/* Top-Center Always-Visible Z-Anatomy Search Bar & Selected-Part Pill (desktop) */}
        {!osceMode && atlasDomain === "body" && !activeOrganStudio && (
          <div className="pointer-events-auto hidden lg:flex flex-col items-center gap-1.5 flex-1 max-w-md mx-2 relative">
            <div className="w-full relative">
              <div className="relative flex items-center">
                <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onFocus={() => setSearchOpen(true)}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setSearchOpen(true);
                  }}
                  placeholder={`Search ${glbMeshEntries.length > 0 ? glbMeshEntries.length.toLocaleString() : "anatomical"} bones, muscles, vessels, nerves...`}
                  className="w-full pl-9 pr-8 py-2 rounded-2xl border border-[var(--border-bright)] bg-[var(--bg-surface)]/95 text-xs text-[var(--text-primary)] shadow-md outline-none focus:border-[var(--color-accent)]"
                />
                {searchQuery ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery("");
                      setSearchOpen(false);
                    }}
                    className="absolute right-2.5 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                ) : null}
              </div>

              {searchOpen && (
                <div className="mt-1.5 rounded-2xl bg-[var(--bg-surface)]/98 border border-[var(--border-dim)] shadow-2xl p-2 max-h-72 overflow-y-auto space-y-1">
                  <div className="flex items-center justify-between px-2 pb-1 border-b border-[var(--border-dim)]">
                    <span className="text-[11px] font-semibold text-[var(--text-muted)]">
                      Quick Jump, Isolate & Pop Out
                    </span>
                    <button
                      type="button"
                      onClick={() => setSearchOpen(false)}
                      className="text-[10px] text-[var(--text-muted)] hover:text-[var(--color-accent)]"
                    >
                      Close
                    </button>
                  </div>
                  {glbSearchResults.length > 0 && (
                    <>
                      <div className="px-2 pt-1 text-[11px] font-semibold text-[var(--color-accent)]">
                        3D Z-Anatomy Meshes ({glbMeshEntries.length})
                      </div>
                      {glbSearchResults.map((entry) => {
                        const meta =
                          STRUCTURE_CATALOG[entry.structureId] ||
                          STRUCTURE_CATALOG.skeleton;
                        return (
                          <div
                            key={entry.displayName}
                            className="flex items-center gap-1 rounded-lg px-1.5 py-1 hover:bg-[var(--color-accent-soft)]"
                          >
                            <button
                              type="button"
                              onClick={() =>
                                handleSelectStructure(meta, entry.displayName)
                              }
                              className="flex-1 min-w-0 text-left px-1 py-0.5 text-xs flex items-center justify-between gap-2 text-[var(--text-primary)]"
                            >
                              <span className="truncate font-medium">
                                {entry.displayName}
                              </span>
                              <span className="shrink-0 text-[10px] text-[var(--text-muted)]">
                                {entry.systemLabel.split(" ")[0]}
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleSearchAndIsolate(meta, entry.displayName, "isolate")
                              }
                              className="shrink-0 px-2 py-0.5 rounded-md bg-[var(--bg-elevated)] border border-[var(--border-dim)] text-[10px] font-semibold text-[var(--color-accent)] hover:bg-[var(--color-accent)] hover:text-white transition-colors"
                            >
                              Isolate
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleSearchAndIsolate(meta, entry.displayName, "popout")
                              }
                              className="shrink-0 px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-600 hover:text-white transition-colors"
                            >
                              Pop Out
                            </button>
                          </div>
                        );
                      })}
                    </>
                  )}
                  <div className="px-2 pt-1 text-[11px] font-semibold text-[var(--text-muted)]">
                    Gray&apos;s Regional Topics
                  </div>
                  {searchResults.slice(0, 10).map((s) => (
                    <div
                      key={s.id}
                      className="flex items-center gap-1 rounded-lg px-1.5 py-1 hover:bg-[var(--color-accent-soft)]"
                    >
                      <button
                        type="button"
                        onClick={() => handleSelectStructure(s)}
                        className="flex-1 min-w-0 text-left px-1 py-0.5 text-xs flex items-center justify-between gap-2 text-[var(--text-primary)]"
                      >
                        <span className="truncate font-medium">{s.name}</span>
                        <span className="shrink-0 text-[10px] text-[var(--text-muted)]">
                          {s.systemLabel.split(" ")[0]}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSearchAndIsolate(s, null, "isolate")}
                        className="shrink-0 px-2 py-0.5 rounded-md bg-[var(--bg-elevated)] border border-[var(--border-dim)] text-[10px] font-semibold text-[var(--color-accent)] hover:bg-[var(--color-accent)] hover:text-white transition-colors"
                      >
                        Isolate
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSearchAndIsolate(s, null, "popout")}
                        className="shrink-0 px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-600 hover:text-white transition-colors"
                      >
                        Pop Out
                      </button>
                    </div>
                  ))}
                  {searchResults.length === 0 && glbSearchResults.length === 0 && (
                    <p className="text-[11px] text-[var(--text-muted)] px-2 py-2">
                      No matching structure found.
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Peel Tool Active Banner */}
            {peelMode && (
              <div className="inline-flex flex-wrap items-center justify-center gap-1.5 px-3 py-1.5 rounded-2xl bg-[var(--color-accent)]/95 text-white border border-white/15 shadow-lg">
                <Scissors className="w-3.5 h-3.5 shrink-0" />
                <span className="text-[11px] font-semibold">
                  Peel Mode · Tap any structure ({hiddenKeys.length} peeled)
                </span>
                <div className="inline-flex items-center gap-1 ml-1">
                  {hiddenKeys.length > 0 && (
                    <button
                      type="button"
                      onClick={handleUndoHide}
                      className="px-2 py-0.5 rounded-lg bg-white/15 hover:bg-white/25 text-[10px] font-semibold"
                    >
                      Undo
                    </button>
                  )}
                  {(hiddenKeys.length > 0 || peelLayer > 0) && (
                    <button
                      type="button"
                      onClick={handleRestoreAllHidden}
                      className="px-2 py-0.5 rounded-lg bg-white/15 hover:bg-white/25 text-[10px] font-semibold"
                    >
                      Restore
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setPeelMode(false)}
                    className="px-2 py-0.5 rounded-lg bg-white text-[#1A2420] hover:bg-white/90 text-[10px] font-semibold cursor-pointer"
                  >
                    Done
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Mobile & Tablet Floating Quick Selected-Part & Peel Strip */}
        {!osceMode && (activeSelectionKey || peelMode || hiddenKeys.length > 0) && (
          <div className="pointer-events-auto lg:hidden w-full flex items-center gap-1.5 px-2 py-1 rounded-2xl bg-[var(--bg-surface)]/95 border border-[var(--border-bright)] shadow-md overflow-x-auto">
            <button
              type="button"
              onClick={() => setPeelMode((v) => !v)}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                peelMode
                  ? "bg-[var(--color-accent)] text-white"
                  : "bg-[var(--bg-elevated)] text-[var(--text-muted)]"
              }`}
            >
              <Scissors className="w-3 h-3" />
              {peelMode ? `Tap to Peel (${hiddenKeys.length})` : "Peel Tool"}
            </button>
            {activeSelectionKey && !peelMode && (
              <>
                <button
                  type="button"
                  onClick={handleHideSelected}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[var(--bg-elevated)] text-[var(--text-muted)] text-[11px] font-semibold whitespace-nowrap shrink-0"
                >
                  <EyeOff className="w-3 h-3" />
                  Peel Part
                </button>
                <button
                  type="button"
                  onClick={handleTogglePopOut}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                    popOutSelected
                      ? "bg-emerald-600 text-white"
                      : "bg-[var(--bg-elevated)] text-[var(--text-muted)]"
                  }`}
                >
                  <Maximize2 className="w-3 h-3" />
                  {popOutSelected ? "Back" : "Pop Out"}
                </button>
                <button
                  type="button"
                  onClick={handleToggleIsolateSelected}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                    isolatedKey === activeSelectionKey
                      ? "bg-[var(--color-accent)] text-white"
                      : "bg-[var(--bg-elevated)] text-[var(--text-muted)]"
                  }`}
                >
                  <Box className="w-3 h-3" />
                  {isolatedKey === activeSelectionKey ? "All" : "Isolate"}
                </button>
                <button
                  type="button"
                  onClick={handleToggleSpotlight}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                    autoSpotlight
                      ? "bg-[var(--color-accent)] text-white"
                      : "bg-[var(--bg-elevated)] text-[var(--text-muted)]"
                  }`}
                >
                  <Sparkles className="w-3 h-3" />
                  Spot
                </button>
              </>
            )}
            {hiddenKeys.length > 0 && (
              <button
                type="button"
                onClick={handleUndoHide}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-[11px] font-semibold text-amber-700 dark:text-amber-300 whitespace-nowrap shrink-0"
              >
                <Undo2 className="w-3 h-3" />
                Undo
              </button>
            )}
            {(popOutSelected || isolatedKey || ghostOthers || autoSpotlight || peelLayer > 0 || hiddenKeys.length > 0) && (
              <button
                type="button"
                onClick={handleRestoreAllHidden}
                title="Reset all peeled & isolated parts"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-[11px] font-semibold text-amber-700 dark:text-amber-300 whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3 h-3" />
                Reset
              </button>
            )}
          </div>
        )}

        {/* Top-Right Controls: Grouped Capsules (Dissection Tools · Assessment & Lab · Canvas Utilities) */}
        <div className="pointer-events-auto flex items-start gap-1.5 shrink-0 flex-wrap justify-end">
          {atlasDomain === "body" && (
            <div className="inline-flex items-center gap-0.5 p-0.5 rounded-2xl bg-[var(--bg-surface)]/95 border border-[var(--border-bright)] shadow-md">
              <button
                type="button"
                onClick={() => setPeelMode((v) => !v)}
                title="Click-to-Peel Tool: tap any structure directly on the 3D body to peel it away"
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                  peelMode
                    ? "bg-[var(--color-accent)] text-white"
                    : "text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                }`}
              >
                <Scissors className="w-3.5 h-3.5" />
                <span className="hidden xl:inline">{peelMode ? "Peel On" : "Peel"}</span>
              </button>

              <button
                type="button"
                onClick={() => setTreeOpen((v) => !v)}
                title="Z-Anatomy Structure Directory Tree"
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                  treeOpen
                    ? "bg-[var(--color-accent)] text-white"
                    : "text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span className="hidden xl:inline">Hierarchy</span>
              </button>

              <button
                type="button"
                onClick={() => setShowAttachments((v) => !v)}
                title="Toggle Z-Anatomy Muscle Origin (Red) & Insertion (Blue) maps on bones"
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                  showAttachments
                    ? "bg-[var(--color-accent)] text-white"
                    : "text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                }`}
              >
                <span className="inline-flex items-center gap-0.5">
                  <span className="w-2 h-2 rounded-full bg-[#d62839]" />
                  <span className="w-2 h-2 rounded-full bg-[#1d63dc]" />
                </span>
                <span className="hidden xl:inline">O / I Map</span>
              </button>
            </div>
          )}

          {atlasDomain === "body" && (
            <div className="relative flex items-start gap-1">
              <div className="inline-flex items-center gap-0.5 p-0.5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-bright)] shadow-md">
                <button
                  type="button"
                  onClick={() => {
                    setAiTutorOpen((v) => !v);
                    setOsceMenuOpen(false);
                    setLabOpen(false);
                  }}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    aiTutorOpen
                      ? "bg-[var(--color-accent)] text-white"
                      : "text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                  }`}
                >
                  <Brain
                    className={`w-3.5 h-3.5 ${
                      aiTutorOpen ? "text-white" : "text-[var(--color-accent)]"
                    }`}
                  />
                  <span>AI Tutor</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setOsceMenuOpen((v) => !v);
                    setLabOpen(false);
                    setAiTutorOpen(false);
                  }}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    osceMode || osceMenuOpen
                      ? "bg-[var(--color-accent)] text-white"
                      : "text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                  }`}
                >
                  <Target className="w-3.5 h-3.5" />
                  <span>OSCE Exam</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setLabOpen((v) => !v);
                    setOsceMenuOpen(false);
                    setAiTutorOpen(false);
                  }}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    labOpen
                      ? "bg-[var(--color-accent)] text-white"
                      : "text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                  }`}
                >
                  <BookOpen
                    className={`w-3.5 h-3.5 ${
                      labOpen ? "text-white" : "text-[var(--color-accent)]"
                    }`}
                  />
                  <span className="hidden sm:inline">PDF &amp; Lab</span>
                </button>
              </div>

              {aiTutorOpen && (
                <div className="absolute right-0 top-full mt-2 w-[360px] sm:w-[410px] max-w-[92vw] max-h-[76vh] rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-bright)] shadow-2xl flex flex-col overflow-hidden z-30">
                  <div className="px-3.5 py-2.5 border-b border-[var(--border-dim)] flex items-center justify-between gap-2 bg-[var(--bg-elevated)]">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                        <Brain className="w-3.5 h-3.5 text-[var(--color-accent)] shrink-0" />
                        <span>AI Spatial Anatomy Tutor</span>
                      </div>
                      <p className="text-[10.5px] text-[var(--text-muted)] truncate mt-0.5">
                        Focusing: {activeDisplayTitle}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setAiTutorOpen(false);
                          startOsceMode("locate");
                        }}
                        title="Click structures on the 3D body to test recall"
                        className="px-2 py-1 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-dim)] hover:border-[var(--color-accent)] text-[10.5px] font-medium text-[var(--color-accent)] whitespace-nowrap cursor-pointer"
                      >
                        Pinpoint Quiz
                      </button>
                      <button
                        type="button"
                        onClick={() => setAiTutorOpen(false)}
                        className="p-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Quick Prompts */}
                  <div className="px-3 py-2 border-b border-[var(--border-dim)] flex flex-wrap gap-1.5 bg-[var(--bg-surface)]">
                    {[
                      {
                        label: "Explain this",
                        q: `Explain ${activeDisplayTitle} clearly with its key 3D anatomical relations.`,
                      },
                      {
                        label: "Blood & nerves",
                        q: `Trace the arterial supply, venous drainage, and innervation of ${activeDisplayTitle}.`,
                      },
                      {
                        label: "Clinical lesion",
                        q: `What happens clinically when ${activeDisplayTitle} or its neurovascular supply is injured?`,
                      },
                      {
                        label: "Quiz me",
                        q: `Give me a high-yield clinical spotter question centered on ${activeDisplayTitle}.`,
                      },
                    ].map((chip) => (
                      <button
                        key={chip.label}
                        type="button"
                        disabled={aiTutorLoading}
                        onClick={() => void handleAskAnatomyTutor(chip.q)}
                        className="px-2.5 py-1 rounded-lg bg-[var(--bg-elevated)] hover:bg-[var(--color-accent-soft)] border border-[var(--border-dim)] hover:border-[var(--color-accent)] text-[11px] font-medium text-[var(--text-primary)] whitespace-nowrap cursor-pointer disabled:opacity-50"
                      >
                        {chip.label}
                      </button>
                    ))}
                  </div>

                  {/* Conversation Thread */}
                  <div className="flex-1 overflow-y-auto p-3 space-y-3 text-xs">
                    {aiTutorMessages.length === 0 && (
                      <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] space-y-1.5 text-[var(--text-muted)]">
                        <p className="font-semibold text-[var(--text-primary)]">
                          Ask anything about the 3D model
                        </p>
                        <p className="text-[11px] leading-relaxed">
                          Ask about any organ, nerve, artery, or lesion. I&apos;ll highlight the matching structures live on the 3D body, point the camera there, and test you with a spotter question.
                        </p>
                      </div>
                    )}

                    {aiTutorMessages.map((msg) => {
                      if (msg.role === "user") {
                        return (
                          <div key={msg.id} className="flex justify-end">
                            <div className="max-w-[85%] px-3 py-2 rounded-xl bg-[var(--color-accent)] text-white text-[11.5px] leading-relaxed">
                              {msg.text}
                            </div>
                          </div>
                        );
                      }

                      const spotter = msg.spotterQuestion;
                      const pickedIdx = aiTutorSpotterPicked[msg.id];
                      return (
                        <div
                          key={msg.id}
                          className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] space-y-2.5"
                        >
                          <p className="text-[11.5px] text-[var(--text-primary)] leading-relaxed whitespace-pre-line">
                            {msg.text}
                          </p>

                          {msg.highlightStructureIds && msg.highlightStructureIds.length > 0 && (
                            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                              {msg.highlightStructureIds.map((hid) => {
                                const meta = STRUCTURE_CATALOG[hid];
                                if (!meta) return null;
                                return (
                                  <button
                                    key={hid}
                                    type="button"
                                    onClick={() => handleFocusTutorIds([hid], msg.recommendedCamera)}
                                    className="px-2 py-0.5 rounded-lg bg-[var(--color-accent-soft)] text-[var(--color-accent)] text-[10.5px] font-semibold hover:brightness-95 cursor-pointer"
                                  >
                                    Focus: {meta.name}
                                  </button>
                                );
                              })}
                              <button
                                type="button"
                                onClick={() =>
                                  handleFocusTutorIds(msg.highlightStructureIds || [], msg.recommendedCamera)
                                }
                                className="px-2 py-0.5 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-surface)] text-[10.5px] font-medium text-[var(--text-primary)] hover:border-[var(--color-accent)] cursor-pointer"
                              >
                                Highlight All
                              </button>
                              <button
                                type="button"
                                onClick={() => setGhostOthers((g) => !g)}
                                className={`px-2 py-0.5 rounded-lg border text-[10.5px] font-medium cursor-pointer ${
                                  ghostOthers
                                    ? "border-[var(--color-accent)] bg-[var(--color-accent-soft)] text-[var(--color-accent)]"
                                    : "border-[var(--border-dim)] bg-[var(--bg-surface)] text-[var(--text-muted)]"
                                }`}
                              >
                                {ghostOthers ? "Solid View" : "Ghost Others"}
                              </button>
                              {onSaveCardsToRecall && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onSaveCardsToRecall(
                                      "3D Anatomy Tutor Pearls",
                                      selectedStructure?.systemLabel || "Anatomy",
                                      [
                                        {
                                          front: `${msg.structureName || activeDisplayTitle}: Key spatial relations & clinical significance?`,
                                          back: `${msg.text}\n${(msg.keyLandmarks || []).join(" · ")}`,
                                          clinicalPearl: msg.clinicalLesionPearl || "",
                                          highYieldTag: "3D AI Tutor",
                                        },
                                      ]
                                    );
                                  }}
                                  className="px-2 py-0.5 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-surface)] text-[10.5px] font-medium text-[var(--color-accent)] hover:border-[var(--color-accent)] cursor-pointer"
                                >
                                  + Flashcard
                                </button>
                              )}
                            </div>
                          )}

                          {msg.keyLandmarks && msg.keyLandmarks.length > 0 && (
                            <div className="space-y-1 pt-0.5">
                              <div className="text-[10.5px] font-semibold text-[var(--text-muted)] uppercase tracking-wider">
                                Key Landmarks
                              </div>
                              <ul className="space-y-0.5 text-[11px] text-[var(--text-primary)] list-disc list-inside">
                                {msg.keyLandmarks.map((lm, i) => (
                                  <li key={i}>{lm}</li>
                                ))}
                              </ul>
                            </div>
                          )}

                          {msg.clinicalLesionPearl && (
                            <div className="p-2 rounded-lg bg-amber-50 dark:bg-amber-950/25 border border-amber-200 dark:border-amber-800/60 text-[11px] text-amber-900 dark:text-amber-200">
                              <span className="font-semibold">Clinical Trap: </span>
                              {msg.clinicalLesionPearl}
                            </div>
                          )}

                          {spotter && Array.isArray(spotter.options) && spotter.options.length > 0 && (
                            <div className="p-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-dim)] space-y-1.5">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[10.5px] font-semibold text-[var(--color-accent)] uppercase tracking-wider">
                                  3D Spotter Check
                                </span>
                                {spotter.targetStructureId && STRUCTURE_CATALOG[spotter.targetStructureId] && (
                                  <button
                                    type="button"
                                    onClick={() => handleFocusTutorIds([spotter.targetStructureId])}
                                    className="text-[10.5px] font-medium text-[var(--color-accent)] hover:underline cursor-pointer"
                                  >
                                    Focus Answer in 3D
                                  </button>
                                )}
                              </div>
                              <p className="text-[11px] font-medium text-[var(--text-primary)]">
                                {spotter.prompt}
                              </p>
                              <div className="space-y-1">
                                {spotter.options.map((opt, oi) => {
                                  const isPicked = pickedIdx === oi;
                                  const isRight = spotter.correctIndex === oi;
                                  return (
                                    <button
                                      key={oi}
                                      type="button"
                                      disabled={pickedIdx !== undefined}
                                      onClick={() =>
                                        setAiTutorSpotterPicked((prev) => ({
                                          ...prev,
                                          [msg.id]: oi,
                                        }))
                                      }
                                      className={`w-full text-left px-2.5 py-1.5 rounded-lg border text-[11px] transition-colors cursor-pointer ${
                                        pickedIdx !== undefined
                                          ? isRight
                                            ? "bg-emerald-50 dark:bg-emerald-950/35 border-emerald-400 text-emerald-800 dark:text-emerald-200 font-medium"
                                            : isPicked
                                            ? "bg-rose-50 dark:bg-rose-950/35 border-rose-400 text-rose-800 dark:text-rose-200"
                                            : "border-transparent text-[var(--text-muted)]"
                                          : "border-[var(--border-dim)] hover:border-[var(--color-accent)] text-[var(--text-primary)]"
                                      }`}
                                    >
                                      {opt}
                                    </button>
                                  );
                                })}
                              </div>
                              {pickedIdx !== undefined && (
                                <p className="text-[10.5px] text-[var(--text-muted)] pt-0.5">
                                  {spotter.explanation}
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}

                    {aiTutorLoading && (
                      <div className="flex items-center gap-2 text-[11px] text-[var(--text-muted)] p-2">
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--color-accent)]" />
                        <span>Locating structures &amp; preparing explanation...</span>
                      </div>
                    )}

                    {aiTutorError && (
                      <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-[11px] text-rose-700 dark:text-rose-200">
                        {aiTutorError}
                      </div>
                    )}
                  </div>

                  {/* Composer */}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void handleAskAnatomyTutor();
                    }}
                    className="p-2.5 border-t border-[var(--border-dim)] bg-[var(--bg-elevated)] flex items-center gap-1.5"
                  >
                    <input
                      type="text"
                      value={aiTutorInput}
                      onChange={(e) => setAiTutorInput(e.target.value)}
                      placeholder={`Ask about ${activeDisplayTitle}...`}
                      className="flex-1 min-w-0 px-3 py-1.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-dim)] focus:border-[var(--color-accent)] outline-none text-xs text-[var(--text-primary)]"
                    />
                    <button
                      type="submit"
                      disabled={aiTutorLoading || !aiTutorInput.trim()}
                      className="p-2 rounded-xl bg-[var(--color-accent)] text-white disabled:opacity-45 hover:brightness-110 transition-colors cursor-pointer shrink-0"
                    >
                      <Send className="w-3.5 h-3.5" />
                    </button>
                  </form>
                </div>
              )}

              {osceMenuOpen && (
                <div className="absolute right-0 top-full mt-2 w-72 rounded-2xl bg-[var(--bg-surface)]/95 border border-[var(--border-bright)] shadow-xl p-2.5 space-y-1.5 z-30">
                  <div className="px-2 py-1">
                    <div className="text-xs font-semibold text-[var(--text-primary)]">
                      OSCE & Surgical Practical Modes
                    </div>
                    <div className="text-[10px] text-[var(--text-muted)]">
                      Misses automatically log to your Weak-Spots tracker
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => startOsceMode("locate")}
                    className="w-full text-left px-3 py-2 rounded-xl hover:bg-[var(--bg-elevated)] transition-colors flex items-start gap-2.5"
                  >
                    <MousePointerClick className="w-4 h-4 text-[var(--color-accent)] shrink-0 mt-0.5" />
                    <div>
                      <div className="text-xs font-semibold text-[var(--text-primary)]">
                        Pin-Drop Locate Challenge
                      </div>
                      <div className="text-[10px] text-[var(--text-muted)]">
                        Click the requested organ directly on the 3D body
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => startOsceMode("spotter")}
                    className="w-full text-left px-3 py-2 rounded-xl hover:bg-[var(--bg-elevated)] transition-colors flex items-start gap-2.5"
                  >
                    <Clock className="w-4 h-4 text-[var(--color-accent)] shrink-0 mt-0.5" />
                    <div>
                      <div className="text-xs font-semibold text-[var(--text-primary)]">
                        Timed Pin Spotter (30s)
                      </div>
                      <div className="text-[10px] text-[var(--text-muted)]">
                        Identifies pinned 3D structures with labels hidden
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => startOsceMode("peel")}
                    className="w-full text-left px-3 py-2 rounded-xl hover:bg-[var(--bg-elevated)] transition-colors flex items-start gap-2.5"
                  >
                    <Layers className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    <div>
                      <div className="text-xs font-semibold text-[var(--text-primary)]">
                        Layer Peeling Drill
                      </div>
                      <div className="text-[10px] text-[var(--text-muted)]">
                        Dissect skin/muscle/bone to expose deep targets
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => startOsceMode("danger_zones")}
                    className="w-full text-left px-3 py-2 rounded-xl hover:bg-[var(--bg-elevated)] transition-colors flex items-start gap-2.5"
                  >
                    <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                    <div>
                      <div className="text-xs font-semibold text-[var(--text-primary)]">
                        Surgical Danger Zones
                      </div>
                      <div className="text-[10px] text-[var(--text-muted)]">
                        High-yield nerve/vessel traps in procedures
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => startOsceMode("relations")}
                    className="w-full text-left px-3 py-2 rounded-xl hover:bg-[var(--bg-elevated)] transition-colors flex items-start gap-2.5"
                  >
                    <Compass className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" />
                    <div>
                      <div className="text-xs font-semibold text-[var(--text-primary)]">
                        Relations & Ordering Drill
                      </div>
                      <div className="text-[10px] text-[var(--text-muted)]">
                        VAN, NAVEL, V-A-P, TAN, Portal Triad, T8/T10/T12
                      </div>
                    </div>
                  </button>
                </div>
              )}

              {labOpen && (
                <div className="absolute right-0 top-full mt-2 w-[92vw] max-w-[420px] max-h-[75vh] flex flex-col rounded-2xl bg-[var(--bg-surface)]/95 border border-[var(--border-bright)] shadow-xl overflow-hidden z-30">
                  <div className="px-4 py-3 border-b border-[var(--border-dim)] flex items-center justify-between">
                    <div>
                      <h3 className="font-display text-sm font-semibold text-[var(--text-primary)]">
                        Dissection Lab &amp; PDF Examiner
                      </h3>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        Load your Anatomy PDF, map lecture LOs, or test real .glb meshes
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setLabOpen(false)}
                      className="p-1.5 rounded-lg hover:bg-[var(--bg-elevated)] text-[var(--text-muted)]"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-3.5">
                {/* File Dropbox (Primary) */}
                <div className="rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] p-3 space-y-2.5">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-primary)]">
                    <FileText className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                    <span className="truncate">
                      {pdfSession
                        ? `${pdfSession.fileName} (${pdfSession.numPages} pp.)`
                        : "Upload Lecture Slides or Anatomy PDF"}
                    </span>
                  </div>
                  <FileDropzone
                    compact
                    multiple
                    isBusy={pdfLoading}
                    busyLabel="Reading lecture file..."
                    title={
                      pdfSession
                        ? "Drop a new file to swap (PDF, DOCX, PPTX, TXT...)"
                        : "Drop PDF, slides, or notes to highlight matching 3D structures"
                    }
                    onFilesSelected={handleUploadLoFiles}
                  />

                  {pdfSession && (
                    <div className="grid grid-cols-3 gap-2 pt-1">
                      <div>
                        <label className="block text-[10px] text-[var(--text-muted)] mb-0.5">
                          From p.
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={pdfSession.numPages}
                          value={pdfFromPage}
                          onChange={(e) =>
                            setPdfFromPage(Math.max(1, Number(e.target.value) || 1))
                          }
                          className="w-full px-2 py-1 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-surface)] text-xs tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-[var(--text-muted)] mb-0.5">
                          To p.
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={pdfSession.numPages}
                          value={pdfToPage}
                          onChange={(e) =>
                            setPdfToPage(
                              Math.min(
                                pdfSession.numPages,
                                Math.max(1, Number(e.target.value) || 1)
                              )
                            )
                          }
                          className="w-full px-2 py-1 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-surface)] text-xs tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-[var(--text-muted)] mb-0.5">
                          Topic filter
                        </label>
                        <input
                          type="text"
                          value={pdfKeyword}
                          onChange={(e) => setPdfKeyword(e.target.value)}
                          placeholder="e.g. plexus"
                          className="w-full px-2 py-1 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-surface)] text-xs"
                        />
                      </div>
                      <button
                        type="button"
                        disabled={pdfLoading}
                        onClick={() =>
                          void handleExtractPdfPages(
                            undefined,
                            undefined,
                            undefined,
                            undefined,
                            true
                          )
                        }
                        className="col-span-3 py-1.5 rounded-lg bg-[var(--color-accent-soft)] text-[var(--color-accent)] text-[11px] font-medium cursor-pointer"
                      >
                        Extract Pages &amp; Map to 3D Model
                      </button>
                    </div>
                  )}
                </div>

                {/* Practical Presets */}
                <div className="space-y-1.5">
                  <span className="text-[11px] font-medium text-[var(--text-muted)]">
                    High-Yield Practical Presets
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {GRAYS_PRACTICAL_PRESETS.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setCustomLoText(p.prompt);
                          handleSelectRegion(p.region);
                          void handleRunDissectionPrep(p.prompt, p.label);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-[var(--bg-elevated)] hover:bg-[var(--color-accent-soft)] text-[11px] font-medium text-[var(--text-primary)] border border-[var(--border-dim)] cursor-pointer"
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>

                <GraysUploadCard grays={grays} />

                {/* Optional Advanced Custom 3D Mesh (.glb / .fbx) */}
                <details className="rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] px-3 py-2 text-xs">
                  <summary className="cursor-pointer select-none font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)]">
                    Advanced: Import custom 3D mesh (.glb / .fbx)
                  </summary>
                  <div className="pt-2.5 space-y-2.5">
                    <div className="min-w-0">
                      <span className="block text-xs font-semibold text-[var(--text-primary)]">
                        Active:{" "}
                        <span className="text-[var(--color-accent)]">
                          {modelMode === "glb"
                            ? `Z-Anatomy (${glbMeshEntries.length} parts)`
                            : "Built-in 9-System Model"}
                        </span>
                      </span>
                      <span className="block text-[10px] text-[var(--text-muted)] truncate">
                        {glbAttribution ||
                          "Auto-compresses to lightweight .glb & saves locally"}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5">
                      <div className="flex items-center p-0.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-dim)]">
                        <button
                          type="button"
                          onClick={() => setUploadCategory("anatomy")}
                          className={`flex-1 py-1 px-1.5 rounded-md text-[10px] font-semibold transition-colors ${
                            uploadCategory === "anatomy"
                              ? "bg-[var(--color-accent)] text-white"
                              : "text-[var(--text-muted)]"
                          }`}
                        >
                          Anatomy
                        </button>
                        <button
                          type="button"
                          onClick={() => setUploadCategory("pathology")}
                          className={`flex-1 py-1 px-1.5 rounded-md text-[10px] font-semibold transition-colors ${
                            uploadCategory === "pathology"
                              ? "bg-rose-600 text-white"
                              : "text-[var(--text-muted)]"
                          }`}
                        >
                          Pathology
                        </button>
                      </div>
                      <div className="flex items-center p-0.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-dim)]">
                        <button
                          type="button"
                          onClick={() => setCompressionPreset("compact")}
                          className={`flex-1 py-1 px-1.5 rounded-md text-[10px] font-semibold transition-colors ${
                            compressionPreset === "compact"
                              ? "bg-emerald-600 text-white"
                              : "text-[var(--text-muted)]"
                          }`}
                        >
                          Compact
                        </button>
                        <button
                          type="button"
                          onClick={() => setCompressionPreset("balanced")}
                          className={`flex-1 py-1 px-1.5 rounded-md text-[10px] font-semibold transition-colors ${
                            compressionPreset === "balanced"
                              ? "bg-[var(--color-accent)] text-white"
                              : "text-[var(--text-muted)]"
                          }`}
                        >
                          Balanced
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        disabled={packProgressPct !== null}
                        onClick={() => {
                          uploadReplaceModeRef.current = false;
                          glbInputRef.current?.click();
                        }}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[var(--color-accent)] text-white text-[11px] font-medium hover:brightness-110 disabled:opacity-60"
                      >
                        <Upload className="w-3 h-3" />
                        Merge .fbx/.glb
                      </button>
                      <button
                        type="button"
                        disabled={packProgressPct !== null}
                        onClick={() => {
                          uploadReplaceModeRef.current = true;
                          glbInputRef.current?.click();
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--color-accent-soft)] text-[var(--color-accent)] text-[11px] font-medium hover:brightness-95 disabled:opacity-60"
                      >
                        Replace
                      </button>
                    </div>

                    {packProgressPct !== null && (
                      <div className="space-y-1">
                        <div className="w-full h-1.5 rounded-full bg-[var(--bg-surface)] overflow-hidden">
                          <div
                            className="h-full bg-[var(--color-accent)] transition-all duration-150"
                            style={{ width: `${packProgressPct}%` }}
                          />
                        </div>
                        {glbStatus && (
                          <p className="text-[10px] text-[var(--color-accent)] truncate">
                            {glbStatus}
                          </p>
                        )}
                      </div>
                    )}

                    {savedPacksList.length > 0 && (
                      <div className="pt-1.5 border-t border-[var(--border-dim)] space-y-1.5">
                        <div className="flex items-center justify-between text-[10px] font-semibold text-[var(--text-muted)]">
                          <span className="inline-flex items-center gap-1">
                            <Package className="w-3 h-3" />
                            Saved Packs ({savedPacksList.length})
                          </span>
                        </div>
                        <div className="space-y-1 max-h-28 overflow-y-auto">
                          {savedPacksList.map((pack) => (
                            <div
                              key={pack.id}
                              className="flex items-center justify-between gap-1.5 px-2 py-1 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-dim)] text-[10px]"
                            >
                              <div className="min-w-0 flex items-center gap-1.5">
                                <span className="truncate font-medium text-[var(--text-primary)]">
                                  {pack.label}
                                </span>
                                <span className="shrink-0 font-mono text-[var(--text-muted)]">
                                  {(pack.sizeBytes / (1024 * 1024)).toFixed(2)} MB
                                </span>
                              </div>
                              <div className="shrink-0 flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => void handleDownloadSavedPack(pack)}
                                  title="Download compressed .glb"
                                  className="p-1 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--color-accent)]"
                                >
                                  <Download className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleRemoveSavedPack(pack.id)}
                                  title="Remove saved pack"
                                  className="p-1 rounded hover:bg-rose-50 dark:hover:bg-rose-950/40 text-[var(--text-muted)] hover:text-rose-600"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {modelMode === "glb" && (
                      <div className="flex items-center gap-2 pt-0.5">
                        <button
                          type="button"
                          onClick={() => restoreProceduralFnRef.current?.()}
                          className="px-2 py-1 rounded-lg border border-[var(--border-dim)] text-[10px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                        >
                          Switch to Built-in Model
                        </button>
                        <button
                          type="button"
                          onClick={() => void clearGlbModelCache()}
                          className="px-2 py-1 rounded-lg border border-[var(--border-dim)] text-[10px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                        >
                          Clear GLB Cache
                        </button>
                      </div>
                    )}
                  </div>
                </details>

                {/* Workspace Sources Selector */}
                {(sources.length > 0 ||
                  cases.length > 0 ||
                  courseUploads.length > 0) && (
                  <div>
                    <label className="block text-[11px] font-medium text-[var(--text-muted)] mb-1">
                      Or pull from your uploaded materials
                    </label>
                    <select
                      value={selectedSourceId}
                      onChange={(e) => setSelectedSourceId(e.target.value)}
                      className="w-full px-3 py-1.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-xs text-[var(--text-primary)]"
                    >
                      <option value="">Use text below / active study sources</option>
                      {cases.map((c) => (
                        <option key={c.id} value={c.id}>
                          Case: {c.title}
                        </option>
                      ))}
                      {courseUploads.map((u) => (
                        <option key={u.id} value={u.id}>
                          Upload: {u.title}
                        </option>
                      ))}
                      {sources.map((s) => (
                        <option key={s.id} value={s.id}>
                          Source: {s.title}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <textarea
                  rows={3}
                  value={customLoText}
                  onChange={(e) => setCustomLoText(e.target.value)}
                  placeholder="Paste anatomy learning objectives, dissection brief, or lecture notes..."
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-xs text-[var(--text-primary)] outline-none focus:border-[var(--color-accent)]"
                />

                <button
                  type="button"
                  onClick={() => void handleRunDissectionPrep()}
                  disabled={labLoading}
                  className="w-full py-2 px-3 rounded-xl bg-[var(--color-accent)] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-60 hover:brightness-110"
                >
                  {labLoading ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Mapping structures & generating spotter...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      Map to 3D Model
                    </>
                  )}
                </button>

                {labError && (
                  <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-800/40 text-xs text-rose-700 dark:text-rose-300">
                    {labError}
                  </div>
                )}

                {dissectionGuide && (
                  <div className="pt-2 border-t border-[var(--border-dim)] space-y-3">
                    <div>
                      <h4 className="font-display text-sm font-semibold text-[var(--text-primary)]">
                        {dissectionGuide.title}
                      </h4>
                      {dissectionGuide.graysCorrelation && (
                        <p className="text-[11px] text-[var(--color-accent)] mt-0.5">
                          {dissectionGuide.graysCorrelation}
                        </p>
                      )}
                    </div>

                    {dissectionGuide.surfaceLandmarks?.length > 0 && (
                      <div className="space-y-1">
                        <span className="text-[11px] font-semibold text-[var(--text-primary)]">
                          Surface Landmarks
                        </span>
                        <ul className="space-y-1">
                          {dissectionGuide.surfaceLandmarks.map((item, idx) => (
                            <li
                              key={idx}
                              className="text-xs text-[var(--text-muted)] flex gap-1.5"
                            >
                              <span className="text-[var(--color-accent)]">•</span>
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {dissectionGuide.dissectionLayers?.length > 0 && (
                      <div className="space-y-1">
                        <span className="text-[11px] font-semibold text-[var(--text-primary)]">
                          Superficial → Deep Dissection Layers
                        </span>
                        <ol className="space-y-1 list-decimal list-inside">
                          {dissectionGuide.dissectionLayers.map((item, idx) => (
                            <li
                              key={idx}
                              className="text-xs text-[var(--text-muted)]"
                            >
                              {item}
                            </li>
                          ))}
                        </ol>
                      </div>
                    )}

                    {dissectionGuide.neurovascularDangers?.length > 0 && (
                      <div className="rounded-xl bg-amber-50/80 dark:bg-amber-950/25 border border-amber-200/80 dark:border-amber-800/40 p-2.5 space-y-1">
                        <span className="text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                          Neurovascular Structures at Risk
                        </span>
                        {dissectionGuide.neurovascularDangers.map((item, idx) => (
                          <p
                            key={idx}
                            className="text-xs text-amber-900 dark:text-amber-200/90"
                          >
                            • {item}
                          </p>
                        ))}
                      </div>
                    )}

                    {dissectionGuide.spotterQuestions?.length > 0 && (
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-semibold text-[var(--text-primary)]">
                            Spotter & Steeplechase Check
                          </span>
                          <span className="text-[11px] font-mono tabular-nums text-[var(--color-accent)]">
                            {spotterCorrectCount}/
                            {dissectionGuide.spotterQuestions.length}
                          </span>
                        </div>
                        {dissectionGuide.spotterQuestions.map((q, qIdx) => {
                          const picked = spotterAnswers[qIdx];
                          return (
                            <div
                              key={qIdx}
                              className="rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] p-2.5 space-y-1.5"
                            >
                              <p className="text-xs font-medium text-[var(--text-primary)]">
                                {qIdx + 1}. {q.prompt}
                              </p>
                              <div className="space-y-1">
                                {q.options.map((opt, oIdx) => {
                                  const isPicked = picked === oIdx;
                                  const isRight = q.correctIndex === oIdx;
                                  const answered = picked !== undefined;
                                  return (
                                    <button
                                      key={oIdx}
                                      type="button"
                                      disabled={answered}
                                      onClick={() => {
                                        setSpotterAnswers((prev) => ({
                                          ...prev,
                                          [qIdx]: oIdx,
                                        }));
                                        if (!isRight) {
                                          onLogWeakSpot?.(
                                            activeDisplayTitle,
                                            "anatomy",
                                            q.prompt
                                          );
                                        }
                                      }}
                                      className={`w-full text-left px-2.5 py-1.5 rounded-lg text-[11px] border transition-colors ${
                                        answered
                                          ? isRight
                                            ? "bg-emerald-50 dark:bg-emerald-950/35 border-emerald-400 text-emerald-800 dark:text-emerald-200"
                                            : isPicked
                                            ? "bg-rose-50 dark:bg-rose-950/35 border-rose-400 text-rose-800 dark:text-rose-200"
                                            : "border-transparent text-[var(--text-muted)]"
                                          : "border-[var(--border-dim)] hover:border-[var(--color-accent)] text-[var(--text-primary)]"
                                      }`}
                                    >
                                      {opt}
                                    </button>
                                  );
                                })}
                              </div>
                              {picked !== undefined && (
                                <p className="text-[11px] text-[var(--text-muted)] flex items-start gap-1 pt-0.5">
                                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-[var(--color-accent)] mt-0.5" />
                                  <span>{q.explanation}</span>
                                </p>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
            </div>
          )}

          {/* Group 3: Canvas Utilities (Snapshot · Pop-Out Window · Zen · Theme) */}
          <div className="inline-flex items-center gap-0.5 p-0.5 rounded-2xl bg-[var(--bg-surface)]/95 border border-[var(--border-bright)] shadow-md">
            <button
              type="button"
              onClick={handleCaptureSnapshot}
              title="Save high-resolution PNG snapshot"
              className="p-1.5 rounded-xl text-[var(--text-muted)] hover:text-[var(--color-accent)] hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer"
            >
              <Camera className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={handleToggleFloatingWindow}
              title={floatingWindow ? "Dock Atlas back to full view" : "Pop-Out Floating Resizable Window"}
              className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                floatingWindow
                  ? "bg-[var(--color-accent)] text-white"
                  : "text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
              }`}
            >
              <PictureInPicture2 className="w-4 h-4" />
              <span className="hidden xl:inline">{floatingWindow ? "Docked" : "Pop-Out"}</span>
            </button>

            {atlasDomain === "body" && (
              <button
                type="button"
                onClick={() => {
                  const bothHidden = plateHidden && dockHidden;
                  setPlateHidden(!bothHidden);
                  setDockHidden(!bothHidden);
                }}
                title={
                  plateHidden && dockHidden
                    ? "Restore all panels"
                    : "Zen Mode (Hide all panels for 100% unobstructed view)"
                }
                className={`p-1.5 rounded-xl transition-colors cursor-pointer ${
                  plateHidden && dockHidden
                    ? "bg-[var(--color-accent)] text-white"
                    : "text-[var(--text-muted)] hover:text-[var(--color-accent)] hover:bg-[var(--bg-elevated)]"
                }`}
              >
                {plateHidden && dockHidden ? (
                  <Eye className="w-4 h-4" />
                ) : (
                  <EyeOff className="w-4 h-4" />
                )}
              </button>
            )}

            {onToggleDarkMode && (
              <button
                type="button"
                onClick={onToggleDarkMode}
                title={darkMode ? "Switch to Light Studio" : "Switch to Dark Studio"}
                className="p-1.5 rounded-xl text-[var(--text-muted)] hover:text-[var(--color-accent)] hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer"
              >
                {darkMode ? (
                  <Sun className="w-4 h-4" />
                ) : (
                  <Moon className="w-4 h-4" />
                )}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Collapsible Multi-System Dock (or Compact Cell / Organ Studio Dock) */}
      <div className="absolute bottom-3.5 left-1/2 -translate-x-1/2 z-10 w-[95vw] max-w-[1100px] pointer-events-auto flex flex-col items-center">
        {atlasDomain === "cell" ? (
          <div className="inline-flex flex-wrap items-center justify-center gap-1.5 px-3 py-2 rounded-2xl bg-[var(--bg-surface)]/95 border border-[var(--border-bright)] shadow-xl">
            <button
              type="button"
              onClick={() => setCellType("plant")}
              className={`px-3 py-1 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                cellType === "plant"
                  ? "bg-[var(--color-accent)] text-white"
                  : "bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              }`}
            >
              Plant Cell
            </button>
            <button
              type="button"
              onClick={() => setCellType("animal")}
              className={`px-3 py-1 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                cellType === "animal"
                  ? "bg-[var(--color-accent)] text-white"
                  : "bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              }`}
            >
              Animal Cell
            </button>
            <span className="h-4 w-px bg-[var(--border-dim)]" />
            <button
              type="button"
              onClick={() => {
                cameraTweenRef.current = {
                  active: true,
                  pos: new THREE.Vector3(0, 1.45, 3.35),
                  look: new THREE.Vector3(0, 0, 0),
                };
                requestRenderFnRef.current?.(true);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[var(--bg-elevated)] text-xs font-medium text-[var(--text-muted)] hover:text-[var(--color-accent)] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset View
            </button>
          </div>
        ) : activeOrganStudio ? (
          <div className="inline-flex flex-wrap items-center justify-center gap-1.5 px-3 py-2 rounded-2xl bg-[var(--bg-surface)]/95 border border-[var(--border-bright)] shadow-xl">
            <button
              type="button"
              onClick={() => enterOrganStudioFnRef.current?.(activeOrganStudio)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[var(--bg-elevated)] text-xs font-medium text-[var(--text-primary)] hover:text-[var(--color-accent)] cursor-pointer"
            >
              <Crosshair className="w-3.5 h-3.5" />
              Center Organ
            </button>
            <button
              type="button"
              onClick={() => setOrganAutoRotate((v) => !v)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-medium cursor-pointer ${
                organAutoRotate
                  ? "bg-[var(--color-accent)] text-white"
                  : "bg-[var(--bg-elevated)] text-[var(--text-muted)]"
              }`}
            >
              Auto-Rotate
            </button>
            <button
              type="button"
              onClick={handleCloseOrganStudio}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[var(--bg-elevated)] text-xs font-semibold text-[var(--color-accent)] hover:brightness-95 cursor-pointer"
            >
              Back to Body
            </button>
          </div>
        ) : dockHidden ? (
          <button
            type="button"
            onClick={() => setDockHidden(false)}
            title="Expand Systems & Controls Toolbar"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[var(--bg-surface)]/95 border border-[var(--border-bright)] shadow-lg text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--color-accent)] transition-all cursor-pointer"
          >
            <Layers className="w-3.5 h-3.5 text-[var(--color-accent)]" />
              <span>Systems &amp; Controls ({activeSystemCount}/{ATLAS_SYSTEM_IDS.length})</span>
            <ChevronUp className="w-3.5 h-3.5 text-[var(--text-muted)]" />
          </button>
        ) : (
          <div className="w-full rounded-2xl bg-[var(--bg-surface)]/95 border border-[var(--border-bright)] shadow-xl overflow-hidden">
            {/* Slim toolbar */}
            <div className="px-3 py-2 flex items-center justify-between gap-2 overflow-x-auto whitespace-nowrap">
              <div className="flex items-center gap-1.5 shrink-0">
                {/* Sex Toggle & Quick Repro Focus */}
                <div className="flex items-center p-0.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)]">
                  <button
                    type="button"
                    onClick={() => handleChangeBiologicalSex("male")}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                      biologicalSex === "male"
                        ? "bg-[var(--bg-surface)] text-[var(--color-accent)]"
                        : "text-[var(--text-muted)]"
                    }`}
                  >
                    <User className="w-3 h-3" />
                    <span>Male ♂</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleChangeBiologicalSex("female")}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                      biologicalSex === "female"
                        ? "bg-[var(--bg-surface)] text-[#d4708a]"
                        : "text-[var(--text-muted)]"
                    }`}
                  >
                    <span>Female ♀</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleSoloReproductive}
                    title={`Isolate & focus ${biologicalSex === "female" ? "Female" : "Male"} Reproductive & Pelvic Anatomy`}
                    className="ml-0.5 px-2 py-0.5 rounded-lg text-[10px] font-semibold bg-[var(--color-accent-soft)] text-[var(--color-accent)] hover:brightness-95 cursor-pointer"
                  >
                    Solo Repro
                  </button>
                </div>

                {/* Taxonomy Switcher */}
                <div className="flex items-center p-0.5 rounded-xl bg-[var(--bg-elevated)]">
                  <button
                    type="button"
                    onClick={() => setFilterMode("systems")}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                      filterMode === "systems"
                        ? "bg-[var(--bg-surface)] text-[var(--color-accent)]"
                        : "text-[var(--text-muted)]"
                    }`}
                  >
                    9 Systems
                  </button>
                  <button
                    type="button"
                    onClick={() => setFilterMode("regions")}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                      filterMode === "regions"
                        ? "bg-[var(--bg-surface)] text-[var(--color-accent)]"
                        : "text-[var(--text-muted)]"
                    }`}
                  >
                    Regions
                  </button>
                </div>

                {/* Layer Bundles */}
                <button
                  type="button"
                  onClick={() => applyLayerBundle("all_plus_skin")}
                  className="px-2 py-1 rounded-lg bg-[var(--bg-elevated)] hover:bg-[var(--color-accent-soft)] text-[11px] font-medium text-[var(--text-primary)] cursor-pointer"
                >
                  Full + Skin
                </button>
                <button
                  type="button"
                  onClick={() => applyLayerBundle("all_8")}
                  className="px-2 py-1 rounded-lg bg-[var(--bg-elevated)] hover:bg-[var(--color-accent-soft)] text-[11px] font-medium text-[var(--text-primary)] cursor-pointer"
                >
                  Internal 8
                </button>
                <button
                  type="button"
                  onClick={() => applyLayerBundle("neurovascular")}
                  className="px-2 py-1 rounded-lg bg-[var(--bg-elevated)] hover:bg-[var(--color-accent-soft)] text-[11px] font-medium text-[var(--text-primary)] cursor-pointer"
                >
                  Neurovasc
                </button>
                <button
                  type="button"
                  onClick={() => applyLayerBundle("lymph")}
                  className="px-2 py-1 rounded-lg bg-[var(--bg-elevated)] hover:bg-[var(--color-accent-soft)] text-[11px] font-medium text-[var(--text-primary)] cursor-pointer"
                >
                  Lymph
                </button>
              </div>

              {/* Camera Angle & Collapse Controls */}
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: "anterior", label: "Front" },
                    { id: "lateral", label: "Side" },
                    { id: "posterior", label: "Back" },
                    { id: "pelvis", label: "Pelvis" },
                    { id: "perineum", label: "Perineum" },
                  ] as const
                ).map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => applyCameraPreset(v.id)}
                    className={`px-2 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                      preset === v.id
                        ? "bg-[var(--color-accent)] text-white"
                        : "bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {v.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setExplodeAmount(0);
                    setExplodeMode("radial");
                    setSnappedBackKeys([]);
                    setTapSnapsBack(false);
                    setClipMode("off");
                    setClipSlicePercent(0);
                    setLoHighlightedIds([]);
                    setVisibleSystems(makeInitialVisibleSystems(initialSystem, false));
                    handleRestoreAllHidden();
                    setSystemOpacities(makeInitialOpacities());
                    applyCameraPreset("anterior");
                  }}
                  title="Reset Camera, Systems & Dissection"
                  className="p-1.5 rounded-lg bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--color-accent)] cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setHudExpanded((v) => !v)}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[var(--bg-elevated)] text-[11px] font-medium text-[var(--text-muted)] cursor-pointer"
                >
                  <Layers className="w-3.5 h-3.5" />
                  {hudExpanded ? (
                    <ChevronDown className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronUp className="w-3.5 h-3.5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setDockHidden(true)}
                  title="Collapse toolbar to floating pill"
                  className="p-1.5 rounded-lg bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--color-accent)] cursor-pointer"
                >
                  <Minimize2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {hudExpanded && (
              <div className="px-3 pb-3 pt-1.5 border-t border-[var(--border-dim)] space-y-2.5 max-h-[38vh] md:max-h-none overflow-y-auto">
                {/* Row 1: All 9 System Toggles with Inline 0-100% Opacity Sliders */}
                {filterMode === "systems" ? (
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {BODY_SYSTEMS.map((sys) => {
                        const sysKey = sys.id as ConcreteSystemId;
                        const isOn = Boolean(visibleSystems[sysKey]);
                        const opacity = systemOpacities[sysKey] ?? 100;
                        const isSliderActive = activeOpacitySys === sysKey;

                        return (
                          <div
                            key={sys.id}
                            className={`inline-flex items-center rounded-xl border transition-colors ${
                              isOn
                                ? "bg-[var(--color-accent-soft)] border-[var(--color-accent)]/40"
                                : "bg-[var(--bg-elevated)] border-[var(--border-dim)] opacity-75"
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => toggleSystemLayer(sysKey)}
                              title={`Toggle ${sys.name} layer`}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] cursor-pointer"
                            >
                              <span
                                className="w-2.5 h-2.5 rounded-full shrink-0"
                                style={{ backgroundColor: sys.swatchHex }}
                              />
                              <span>{sys.shortName}</span>
                              {systemCacheMap[sysKey] && (
                                <span
                                  title="System 3D geometry cached in storage for zero-Wi-Fi hospital ward rounds"
                                  className="text-[10px] text-emerald-500 font-bold shrink-0"
                                >
                                  ⚡
                                </span>
                              )}
                              {isOn ? (
                                <Eye className="w-3 h-3 text-[var(--color-accent)]" />
                              ) : (
                                <EyeOff className="w-3 h-3 text-[var(--text-muted)]" />
                              )}
                            </button>

                            {isOn && (
                              <button
                                type="button"
                                onClick={() =>
                                  setActiveOpacitySys(isSliderActive ? null : sysKey)
                                }
                                title={`Adjust ${sys.shortName} Opacity (${opacity}%)`}
                                className={`px-1.5 py-1 text-[10px] font-mono tabular-nums border-l border-[var(--border-dim)] cursor-pointer ${
                                  opacity < 100
                                    ? "text-[var(--color-accent)] font-semibold"
                                    : "text-[var(--text-muted)]"
                                }`}
                              >
                                {opacity}%
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => isolateSystem(sysKey)}
                              title={`Solo ${sys.name}`}
                              className="pr-2 pl-1 py-1 text-[10px] font-medium text-[var(--text-muted)] hover:text-[var(--color-accent)] border-l border-[var(--border-dim)] cursor-pointer"
                            >
                              Solo
                            </button>
                          </div>
                        );
                      })}
                    </div>

                    {/* Pre-cache row for hospital wards */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] border-t border-[var(--border-dim)]/50">
                      <div className="flex items-center gap-2 text-[var(--text-muted)]">
                        <span className="inline-flex items-center gap-1 text-[10.5px]">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                          <span className="text-emerald-600 dark:text-emerald-400 font-medium">⚡ = Saved Offline</span>
                        </span>
                        {precacheStatus && (
                          <span className="text-xs font-medium text-[var(--color-accent)] animate-in fade-in">
                            {precacheStatus}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={handlePrecacheAllSystems}
                        disabled={isPrecachingAll}
                        title="Download and cache all 10 systems locally so the 3D model opens with zero delay on hospital ward rounds with poor Wi-Fi"
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--bg-elevated)] hover:bg-[var(--bg-surface)] border border-[var(--border-dim)] hover:border-[var(--color-accent)] text-[11px] font-semibold text-[var(--text-primary)] cursor-pointer transition-colors shadow-xs"
                      >
                        {isPrecachingAll ? <Loader2 className="w-3 h-3 animate-spin text-[var(--color-accent)]" /> : <span>⚡</span>}
                        <span>{isPrecachingAll ? "Caching Models..." : "Pre-Cache All Systems for Wards"}</span>
                      </button>
                    </div>

                    {visibleSystems.integumentary && (
                      <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] text-[11px]">
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-[var(--text-muted)]">
                            Skin Tone:
                          </span>
                          {SKIN_TONE_PRESETS.map((tone) => (
                            <button
                              key={tone.id}
                              type="button"
                              title={tone.label}
                              onClick={() => setSkinToneId(tone.id)}
                              className={`w-4 h-4 rounded-full border transition-transform cursor-pointer ${
                                skinToneId === tone.id
                                  ? "border-[var(--color-accent)] ring-2 ring-[var(--color-accent)]/40 scale-110"
                                  : "border-black/20 dark:border-white/25 hover:scale-105"
                              }`}
                              style={{ backgroundColor: tone.hex }}
                            />
                          ))}
                        </div>

                        <div className="flex items-center gap-1">
                          <span className="font-semibold text-[var(--text-muted)] mr-0.5">
                            Skin Layer:
                          </span>
                          {(
                            [
                              { label: "Sheer 22%", value: 22 },
                              { label: "Ghost 55%", value: 55 },
                              { label: "Solid 100%", value: 100 },
                            ] as const
                          ).map((presetOpt) => (
                            <button
                              key={presetOpt.value}
                              type="button"
                              onClick={() =>
                                setSystemOpacity("integumentary", presetOpt.value)
                              }
                              className={`px-2 py-0.5 rounded-lg text-[10.5px] font-semibold transition-colors cursor-pointer ${
                                Math.abs((systemOpacities.integumentary ?? 22) - presetOpt.value) <= 3
                                  ? "bg-[var(--color-accent)] text-white"
                                  : "bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                              }`}
                            >
                              {presetOpt.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {GRAYS_REGIONS.map((reg) => (
                      <button
                        key={reg.id}
                        type="button"
                        onClick={() => handleSelectRegion(reg.id)}
                        className={`px-2.5 py-1 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                          activeRegion === reg.id
                            ? "bg-[var(--color-accent)] text-white"
                            : "bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:bg-[var(--color-accent-soft)]"
                        }`}
                      >
                        {reg.label}
                      </button>
                    ))}
                  </div>
                )}

                {/* Sub-row: Opacity Slider Tray */}
                {activeOpacitySys && (
                  <div className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] text-xs">
                    <Sliders className="w-3.5 h-3.5 text-[var(--color-accent)] shrink-0" />
                    <span className="font-semibold text-[var(--text-primary)] capitalize">
                      {activeOpacitySys === "integumentary" ? "Skin" : activeOpacitySys} Opacity:
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={systemOpacities[activeOpacitySys] ?? 100}
                      onChange={(e) =>
                        setSystemOpacity(activeOpacitySys, Number(e.target.value))
                      }
                      className="w-36 accent-[var(--color-accent)] cursor-pointer"
                    />
                    <span className="font-mono tabular-nums text-[11px] w-8">
                      {systemOpacities[activeOpacitySys] ?? 100}%
                    </span>
                    <button
                      type="button"
                      onClick={() => setSystemOpacity(activeOpacitySys, 100)}
                      className="px-2 py-0.5 rounded-lg text-[10px] bg-[var(--bg-surface)] border border-[var(--border-dim)] cursor-pointer"
                    >
                      Reset 100%
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveOpacitySys(null)}
                      className="p-1 rounded-lg hover:bg-[var(--bg-surface)] ml-auto cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {/* Row 2: X-Ray, Pulse, Pins, Peel Layer, Explode, Slice */}
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setXrayFrame((v) => !v)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border cursor-pointer ${
                        xrayFrame
                          ? "bg-[var(--color-accent-soft)] border-[var(--color-accent)]/40 text-[var(--color-accent)]"
                          : "bg-[var(--bg-elevated)] border-[var(--border-dim)] text-[var(--text-muted)]"
                      }`}
                    >
                      X-Ray Frame
                    </button>
                    <button
                      type="button"
                      onClick={() => setCardiacPulse((v) => !v)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium border cursor-pointer ${
                        cardiacPulse
                          ? "bg-rose-50 dark:bg-rose-950/35 border-rose-300 dark:border-rose-800/50 text-rose-700 dark:text-rose-300"
                          : "bg-[var(--bg-elevated)] border-[var(--border-dim)] text-[var(--text-muted)]"
                      }`}
                    >
                      <Activity className="w-3 h-3" />
                      Pulse
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowPins((v) => !v)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium border cursor-pointer ${
                        showPins
                          ? "bg-[var(--color-accent-soft)] border-[var(--color-accent)]/40 text-[var(--color-accent)]"
                          : "bg-[var(--bg-elevated)] border-[var(--border-dim)] text-[var(--text-muted)]"
                      }`}
                    >
                      <MapPin className="w-3 h-3" />
                      Pins
                    </button>
                    {pathologyMeshCount > 0 && (
                      <button
                        type="button"
                        onClick={() => setShowPathology((v) => !v)}
                        title="Toggle uploaded Pathology overlays"
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium border cursor-pointer ${
                          showPathology
                            ? "bg-rose-50 dark:bg-rose-950/40 border-rose-300 dark:border-rose-800/60 text-rose-700 dark:text-rose-300"
                            : "bg-[var(--bg-elevated)] border-[var(--border-dim)] text-[var(--text-muted)]"
                        }`}
                      >
                        <ShieldAlert className="w-3 h-3" />
                        Pathology ({pathologyMeshCount})
                      </button>
                    )}

                    <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-dim)] text-[10.5px] font-semibold">
                      <span className="px-1.5 text-[var(--text-muted)]">Peel Layer:</span>
                      <button
                        type="button"
                        onClick={() => applyPeelLayer(Math.max(0, peelLayer - 1) as 0 | 1 | 2 | 3)}
                        disabled={peelLayer === 0}
                        title="Restore 1 anatomical layer outward"
                        className="px-1.5 py-0.5 rounded-md bg-[var(--bg-surface)] text-[var(--text-primary)] disabled:opacity-40 cursor-pointer"
                      >
                        −
                      </button>
                      {(
                        [
                          { lvl: 0, label: "Skin" },
                          { lvl: 1, label: "Muscle" },
                          { lvl: 2, label: "Viscera" },
                          { lvl: 3, label: "Core" },
                        ] as const
                      ).map((step) => (
                        <button
                          key={step.lvl}
                          type="button"
                          onClick={() => applyPeelLayer(step.lvl)}
                          className={`px-1.5 py-0.5 rounded-md transition-colors cursor-pointer ${
                            peelLayer === step.lvl
                              ? "bg-[var(--color-accent)] text-white"
                              : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                          }`}
                        >
                          {step.label}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => applyPeelLayer(Math.min(3, peelLayer + 1) as 0 | 1 | 2 | 3)}
                        disabled={peelLayer === 3}
                        title="Peel 1 anatomical layer deeper"
                        className="px-1.5 py-0.5 rounded-md bg-[var(--bg-surface)] text-[var(--text-primary)] disabled:opacity-40 cursor-pointer"
                      >
                        +
                      </button>
                    </div>

                    <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-dim)]">
                      <span className="text-[11px] font-medium text-[var(--text-muted)]">
                        Explode
                      </span>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={explodeAmount}
                        onChange={(e) => setExplodeAmount(Number(e.target.value))}
                        className="w-20 accent-[var(--color-accent)] cursor-pointer"
                      />
                      <span className="text-[10px] font-mono tabular-nums text-[var(--text-muted)] w-7 text-right">
                        {explodeAmount}%
                      </span>
                    </div>

                    <div className="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-dim)]">
                      {(
                        [
                          { id: "radial", label: "Radial" },
                          { id: "tray", label: "Tray" },
                          { id: "side_by_side", label: "Side by Side" },
                          { id: "by_size", label: "By Size" },
                        ] as const
                      ).map((lm) => (
                        <button
                          key={lm.id}
                          type="button"
                          onClick={() => {
                            if (lm.id === "radial") {
                              const wasMaxed = explodeAmount >= 95 && explodeMode !== "radial";
                              setExplodeMode("radial");
                              setSnappedBackKeys([]);
                              setTapSnapsBack(false);
                              if (wasMaxed) {
                                setExplodeAmount(0);
                                applyCameraPreset("anterior");
                              }
                            } else {
                              setExplodeMode(lm.id);
                              if (explodeAmount < 10) {
                                setExplodeAmount(100);
                              }
                            }
                          }}
                          className={`px-2 py-0.5 rounded-md text-[10.5px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                            explodeMode === lm.id
                              ? "bg-[var(--color-accent)] text-white"
                              : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                          }`}
                        >
                          {lm.label}
                        </button>
                      ))}
                    </div>

                    {explodeMode !== "radial" && explodeAmount > 5 && (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setTapSnapsBack((v) => !v)}
                          title="Tap any structure in the knolling grid to snap it back onto the skeleton"
                          className={`px-2 py-1 rounded-lg border text-[10.5px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                            tapSnapsBack
                              ? "bg-emerald-600 text-white border-emerald-600"
                              : "bg-[var(--bg-elevated)] border-[var(--border-dim)] text-[var(--text-primary)] hover:border-[var(--color-accent)]"
                          }`}
                        >
                          Tap → Snap Back
                        </button>
                        {snappedBackKeys.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setSnappedBackKeys([])}
                            title="Re-explode snapped-back structures to grid"
                            className="px-2 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/35 border border-amber-300 dark:border-amber-800/50 text-[10px] font-semibold text-amber-700 dark:text-amber-300 whitespace-nowrap cursor-pointer"
                          >
                            Re-Grid ({snappedBackKeys.length})
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {clipMode !== "off" && (
                      <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-[var(--color-accent-soft)] border border-[var(--color-accent)]/40">
                        <span className="text-[10px] font-semibold text-[var(--color-accent)]">
                          Slice
                        </span>
                        <input
                          type="range"
                          min={-100}
                          max={100}
                          value={clipSlicePercent}
                          onChange={(e) =>
                            setClipSlicePercent(Number(e.target.value))
                          }
                          className="w-20 accent-[var(--color-accent)] cursor-pointer"
                        />
                      </div>
                    )}
                    <div className="flex items-center gap-1 p-0.5 rounded-xl bg-[var(--bg-elevated)]">
                      {(
                        [
                          { id: "off", label: "Whole" },
                          { id: "sagittal", label: "Sagittal" },
                          { id: "coronal", label: "Coronal" },
                          { id: "axial", label: "Axial" },
                        ] as const
                      ).map((pl) => (
                        <button
                          key={pl.id}
                          type="button"
                          onClick={() => setClipMode(pl.id)}
                          className={`px-2 py-1 rounded-lg text-[11px] font-medium transition-colors ${
                            clipMode === pl.id
                              ? "bg-[var(--bg-surface)] text-[var(--color-accent)] shadow-2xs"
                              : "text-[var(--text-muted)]"
                          }`}
                        >
                          {pl.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {viewerPage !== null && (
        <GraysPageViewer
          grays={grays}
          page={viewerPage}
          onClose={() => setViewerPage(null)}
          onSaveCardsToRecall={onSaveCardsToRecall}
        />
      )}

      {floatingWindow && (
        <div
          onPointerDown={handleStartFloatResize}
          title="Drag to resize window"
          className="absolute bottom-0 right-0 z-50 w-5 h-5 cursor-nwse-resize flex items-end justify-end p-1 text-[var(--text-muted)] hover:text-[var(--color-accent)]"
        >
          <span className="w-2.5 h-2.5 border-r-2 border-b-2 border-current rounded-br-xs" />
        </div>
      )}
      </div>
    </div>
  );
};

function setupAnatomySceneLighting(scene: THREE.Scene, isDark: boolean) {
  const hemi = new THREE.HemisphereLight(
    0xf5f8ff,
    isDark ? 0x1b2230 : 0x8b95a6,
    isDark ? 0.5 : 0.42
  );
  scene.add(hemi);

  const mainDir = new THREE.DirectionalLight(0xfffcf7, isDark ? 1.45 : 1.3);
  mainDir.position.set(4.5, 8.5, 6.5);
  mainDir.castShadow = true;
  mainDir.shadow.mapSize.width = 1024;
  mainDir.shadow.mapSize.height = 1024;
  mainDir.shadow.bias = -0.0005;
  scene.add(mainDir);

  const rimDir = new THREE.DirectionalLight(0x93c5fd, isDark ? 0.72 : 0.52);
  rimDir.position.set(-5.0, 4.0, -5.5);
  scene.add(rimDir);

  const fillDir = new THREE.DirectionalLight(0xfef2f2, isDark ? 0.36 : 0.32);
  fillDir.position.set(-4.5, -2.5, 4.0);
  scene.add(fillDir);

  return {
    update(nextDark: boolean) {
      hemi.intensity = nextDark ? 0.5 : 0.42;
      hemi.groundColor.setHex(nextDark ? 0x1b2230 : 0x8b95a6);
      mainDir.intensity = nextDark ? 1.45 : 1.3;
      rimDir.intensity = nextDark ? 0.72 : 0.52;
      fillDir.intensity = nextDark ? 0.36 : 0.32;
    },
  };
}
