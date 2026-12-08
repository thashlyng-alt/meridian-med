
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import {
  Activity,
  AlertTriangle,
  BookOpen,
  Box,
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
  Layers,
  Loader2,
  MapPin,
  Maximize2,
  MessageSquarePlus,
  Minimize2,
  Moon,
  MousePointerClick,
  Package,
  RotateCcw,
  Scissors,
  Search,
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
  buildSyntheticIntegumentaryGroup,
  SKIN_TONE_PRESETS,
} from "../utils/anatomyBuilder";
import {
  type BiologicalSex,
  clearGlbModelCache,
  type ConcreteSystemId as LoaderConcreteSystemId,
  fetchAnatomyManifest,
  loadGlbArrayBufferAsAnatomy,
  loadManifestGlbPacks,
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
}

type ConcreteSystemId = Exclude<BodySystemId, "all">;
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

const ALL_SYSTEM_IDS: ConcreteSystemId[] = [
  "skeletal",
  "muscular",
  "cardiovascular",
  "respiratory",
  "nervous",
  "digestive",
  "renal",
  "lymphatic",
  "integumentary",
];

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
    hint: "Peel/hide Skin Shell, Pectorals & Core, or Skeletal ribs (or toggle off Skin/Muscular) to click the Heart.",
  },
  {
    structureId: "portal_triad",
    hint: "Turn off Skin Shell & Muscular wall, then hide Liver/Stomach if needed to expose the Portal Triad.",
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
  includeMuscularOnAll = false,
  includeIntegumentOnAll = false
): Record<ConcreteSystemId, boolean> {
  if (initial === "all") {
    return {
      skeletal: true,
      muscular: includeMuscularOnAll,
      cardiovascular: true,
      respiratory: true,
      nervous: true,
      digestive: true,
      renal: true,
      lymphatic: true,
      integumentary: includeIntegumentOnAll,
    };
  }
  return {
    skeletal: initial === "skeletal",
    muscular: initial === "muscular",
    cardiovascular: initial === "cardiovascular",
    respiratory: initial === "respiratory",
    nervous: initial === "nervous",
    digestive: initial === "digestive",
    renal: initial === "renal",
    lymphatic: initial === "lymphatic",
    integumentary: initial === "integumentary",
  };
}

function makeInitialOpacities(): Record<ConcreteSystemId, number> {
  return {
    skeletal: 100,
    muscular: 100,
    cardiovascular: 100,
    respiratory: 100,
    nervous: 100,
    digestive: 100,
    renal: 100,
    lymphatic: 100,
    integumentary: 100,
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
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const glbInputRef = useRef<HTMLInputElement>(null);
  const grays = useGraysIndex();
  const [viewerPage, setViewerPage] = useState<number | null>(null);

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
  const showSkinShell = Boolean(visibleSystems.integumentary);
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
  const [hudExpanded, setHudExpanded] = useState<boolean>(true);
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
  const [peelLayer, setPeelLayer] = useState<0 | 1 | 2 | 3 | 4>(0);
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
  const visualDirtyRef = useRef<boolean>(true);
  const pinElementsRef = useRef<Record<string, HTMLButtonElement | null>>({});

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
    () => ALL_SYSTEM_IDS.filter((id) => visibleSystems[id]).length,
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
        setVisibleSystems(makeInitialVisibleSystems("all", true, true));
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
          integumentary: struct.system === "integumentary",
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
    setVisibleSystems((prev) => {
      const nextVal = !prev[id];
      if (id === "integumentary" && nextVal) {
        setSystemOpacities((op) => ({
          ...op,
          integumentary: (op.integumentary ?? 100) < 50 ? 100 : op.integumentary,
        }));
      }
      return { ...prev, [id]: nextVal };
    });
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
    if (id === "integumentary") {
      setSystemOpacities((prev) => ({
        ...prev,
        integumentary: (prev.integumentary ?? 100) < 90 ? 100 : prev.integumentary,
      }));
    }
    setVisibleSystems(makeInitialVisibleSystems(id));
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

  const handleSelectSkinTone = (toneId: string) => {
    setSkinToneId(toneId);
    if (!visibleSystems.integumentary) {
      setVisibleSystems((prev) => ({ ...prev, integumentary: true }));
      setSystemOpacities((prev) => ({ ...prev, integumentary: 100 }));
    } else if ((systemOpacities.integumentary ?? 100) < 15) {
      setSystemOpacities((prev) => ({ ...prev, integumentary: 100 }));
    }
  };

  const setSystemOpacity = (id: ConcreteSystemId, value: number) => {
    setSystemOpacities((prev) => ({ ...prev, [id]: value }));
  };

  const setSkinPresentation = (mode: "off" | "peel" | "full") => {
    if (mode === "off") {
      setVisibleSystems((prev) => ({ ...prev, integumentary: false }));
      return;
    }
    setVisibleSystems((prev) => ({ ...prev, integumentary: true }));
    setSystemOpacities((prev) => ({
      ...prev,
      integumentary: mode === "peel" ? 38 : 100,
    }));
  };

  const applyLayerBundle = (
    bundle:
      | "all_9"
      | "viscera"
      | "neurovascular"
      | "lymph_skin"
      | "skeleton"
      | "muscular"
  ) => {
    setFilterMode("systems");
    setActiveRegion("all");
    setIsolatedKey(null);
    if (bundle === "all_9") {
      setVisibleSystems(makeInitialVisibleSystems("all", true, true));
    } else if (bundle === "viscera") {
      setVisibleSystems(makeInitialVisibleSystems("all", false, false));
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
    } else if (bundle === "lymph_skin") {
      setVisibleSystems({
        skeletal: true,
        muscular: false,
        cardiovascular: true,
        respiratory: false,
        nervous: false,
        digestive: false,
        renal: false,
        lymphatic: true,
        integumentary: true,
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

  const applyPeelLayer = (layer: 0 | 1 | 2 | 3 | 4) => {
    setPeelLayer(layer);
    setIsolatedKey(null);
    setFilterMode("systems");
    if (layer === 0) {
      setVisibleSystems(makeInitialVisibleSystems("all", true, true));
      setSystemOpacities(makeInitialOpacities());
      setXrayFrame(true);
      return;
    }
    if (layer === 1) {
      // Skin peeled off — full superficial musculature + organs visible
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
      setSystemOpacities((prev) => ({ ...prev, muscular: 100, skeletal: 100 }));
      setXrayFrame(true);
      return;
    }
    if (layer === 2) {
      // Superficial muscular window — muscles translucent (22%) exposing neurovasculature & viscera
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
      setSystemOpacities((prev) => ({ ...prev, muscular: 22, skeletal: 90 }));
      setXrayFrame(true);
      return;
    }
    if (layer === 3) {
      // Wall & muscles peeled, thoracic/abdominal skeleton ghosted (24%) exposing deep viscera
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
      setSystemOpacities((prev) => ({ ...prev, muscular: 100, skeletal: 24 }));
      setXrayFrame(true);
      return;
    }
    // Layer 4: Deep neurovascular + bone core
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
    setSystemOpacities((prev) => ({ ...prev, muscular: 100, skeletal: 35 }));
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
    controls.maxDistance = 9.0;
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

    const reindexAllMeshCaches = () => {
      ALL_SYSTEM_IDS.forEach((sysId) => {
        currentSystemMeshes[sysId] = indexGroupMeshes(currentSystemGroups[sysId]);
      });
      currentFemalePelvisMeshes = indexGroupMeshes(currentFemalePelvisGroup);
      currentPathologyMeshes = indexGroupMeshes(currentPathologyGroup);
      setPathologyMeshCount(currentPathologyMeshes.length);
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

      const hasSkinEnvelope = currentSystemGroups.integumentary.children.some(
        (c) => Boolean(c.userData?.isSkinSurface)
      );
      if (!hasSkinEnvelope) {
        const refBox =
          loaded.landmarks?.bodyBox && !loaded.landmarks.bodyBox.isEmpty()
            ? loaded.landmarks.bodyBox.clone()
            : new THREE.Box3();
        if (refBox.isEmpty()) {
          refBox.expandByObject(currentSystemGroups.skeletal);
          refBox.expandByObject(currentSystemGroups.muscular);
        }
        const activeToneHex =
          SKIN_TONE_PRESETS.find((t) => t.id === skinToneIdRef.current)?.hex ||
          SKIN_TONE_PRESETS[1].hex;
        const synthSkin = buildSyntheticIntegumentaryGroup(
          refBox,
          loaded.landmarks,
          { toneHex: activeToneHex, includeMammaryGlands: true }
        );
        [...synthSkin.group.children].forEach((c) =>
          currentSystemGroups.integumentary.add(c)
        );
        currentClickables.push(...synthSkin.meshes);
        currentDisposables.push(...synthSkin.disposables);
      }

      const activeToneHex =
        SKIN_TONE_PRESETS.find((t) => t.id === skinToneIdRef.current)?.hex ||
        SKIN_TONE_PRESETS[1].hex;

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
      const visibleClickables = currentClickables.filter(
        (m) => m.visible && m.parent?.visible
      );
      const hits = raycaster.intersectObjects(visibleClickables, false);
      return { hits, rect };
    };

    const onPointerDown = (e: PointerEvent) => {
      isPointerDown = true;
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerMove = (e: PointerEvent) => {
      if (
        isPointerDown ||
        osceModeRef.current === "spotter" ||
        osceModeRef.current === "locate"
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
        if (osceModeRef.current === "locate") {
          onLocateClickRef.current?.(hits[0].object);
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

    function applyVisualState(delta: number): boolean {
      let needsAnotherFrame = false;
      const vis = visibleSystemsRef.current;
      const isoKey = isolatedKeyRef.current;
      const pulseOn = cardiacPulseRef.current;

      const heartActive = vis.cardiovascular && !isoKey;
      if (pulseOn && heartActive) {
        pulseClock += delta * 4.2;
        const beat = 1 + Math.max(0, Math.sin(pulseClock)) * 0.045;
        currentHeartPulseMeshes.forEach((m) => {
          const base = m.userData.baseScale as THREE.Vector3 | undefined;
          if (base) {
            m.scale.set(base.x * beat, base.y * beat, base.z * beat);
          }
        });
        needsAnotherFrame = true;
      } else if (visualDirtyRef.current) {
        currentHeartPulseMeshes.forEach((m) => {
          const base = m.userData.baseScale as THREE.Vector3 | undefined;
          if (base) m.scale.copy(base);
        });
      }

      if (visualDirtyRef.current) {
        visualDirtyRef.current = false;
        const opacities = systemOpacitiesRef.current;
        const sex = biologicalSexRef.current;
        const mode = filterModeRef.current;
        const region = activeRegionRef.current;
        const exp = explodeRef.current / 100;
        const xr = xrayRef.current;
        const attachmentsOn = showAttachmentsRef.current;
        const pathologyOn = showPathologyRef.current;
        const isDark = darkModeRef.current;
        const selId = selectedIdRef.current;
        const selMeshName = selectedMeshNameRef.current;
        const hovKey = hoveredKeyRef.current;
        const hiddenList = hiddenKeysRef.current;
        const ghostMode = ghostOthersRef.current;
        const popOutOn = popOutSelectedRef.current;
        const clip = clipModeRef.current;
        const clipPct = clipSlicePercentRef.current / 100;
        const loMatches = loHighlightedIdsRef.current;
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
            applyCleanSystemExplode(child, key, exp);

            const sIdEarly = child.userData.structureId as string;
            const meshKeyEarly = getMeshSelectionKey(child);
            const isSelectedEarly = selMeshName
              ? meshKeyEarly === selMeshName
              : sIdEarly === selId;

            if (popOutOn && isSelectedEarly && !isoKey) {
              const origPos = child.userData.originalPosition as THREE.Vector3;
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
              child.visible = attachmentsOn;
              if (attachmentsOn) {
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
            if (sex === "female" && (
              nl.includes("testis") ||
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
              nl.includes("epididym")
            )) {
              child.visible = false;
              continue;
            }
            if (sex === "male" && (
              nl.includes("uterus") ||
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
              nl.includes("nipple")
            )) {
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

            if (isoKey) {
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
              selId === "circle_of_willis" && sId === "cerebrum";
            const glassForDeepHeart =
              selId === "cardiac_valves" && sId === "heart";

            if (ghostMode && !isoKey) {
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
              if (!isoKey && !isHidden) {
                child.visible = groupVisible;
              }
              const isTranslucentSkin = targetSystemOpacity < 0.96 || (ghostMode && !isSelected);
              const effectiveSkinOpacity =
                ghostMode && !isSelected
                  ? Math.min(targetSystemOpacity, isDark ? 0.12 : 0.14)
                  : targetSystemOpacity;
              child.renderOrder = isTranslucentSkin ? 2 : 0;
              mat.side = THREE.DoubleSide;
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

            if (mat.emissive) {
              if (isSelected) {
                mat.emissive.setHex(
                  osceModeRef.current === "spotter"
                    ? 0xf59e0b
                    : isDark
                    ? 0x2563eb
                    : 0x1d4ed8
                );
                mat.emissiveIntensity =
                  osceModeRef.current === "spotter" ? 0.65 : isDark ? 0.45 : 0.32;
              } else if (isHovered) {
                mat.emissive.setHex(isDark ? 0x38bdf8 : 0x0284c7);
                mat.emissiveIntensity = 0.26;
              } else if (isLoMatched) {
                mat.emissive.setHex(0x0284c7);
                mat.emissiveIntensity = 0.28;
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

        if (currentPathologyMeshes.length > 0) {
          const pathVis = Boolean(isoKey) || pathologyOn;
          currentPathologyGroup.visible = pathVis;
          styleMeshList(currentPathologyMeshes, pathVis, "cardiovascular", pathVis, 1, true);
        } else {
          currentPathologyGroup.visible = false;
        }

        ALL_SYSTEM_IDS.forEach((key) => {
          const grp = currentSystemGroups[key];
          const systemToggledOn = Boolean(vis[key]);
          const grpVis =
            Boolean(isoKey) || systemToggledOn || (key === "skeletal" && xr);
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
          const pinsOn =
            showPinsRef.current &&
            !isolatedKeyRef.current &&
            !osceModeRef.current;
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

    requestRender();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener("resize", handleResize);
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
      if (envTex) envTex.dispose();
      clearCurrentAnatomy();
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

  const hideNormalPlate = osceMode !== null && osceMode !== "peel";

  return (
    <div className="relative flex-1 w-full h-full min-h-[540px] overflow-hidden bg-[#E9EEF6] dark:bg-[#0F1218]">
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
          className="pointer-events-none absolute top-0 left-0 z-30 px-2.5 py-1.5 rounded-xl bg-[#111827]/90 dark:bg-[#0B0F17]/95 text-white shadow-lg border border-white/10 backdrop-blur-xs"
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
        <div className="pointer-events-none absolute top-14 left-1/2 -translate-x-1/2 z-30 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#1D222B]/90 text-white text-xs font-medium shadow-lg">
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
                  ? "bg-[#2563EB] text-white border-[#2563EB] dark:bg-[#60A5FA] dark:text-[#0F131A] dark:border-[#60A5FA] z-20"
                  : isLo
                  ? "bg-sky-600 text-white border-sky-500 z-10"
                  : "bg-white/95 dark:bg-[#191B20]/95 text-[#1F242D] dark:text-[#E3E7EE] border-[#D5DCE6] dark:border-[#323642] hover:border-[#2563EB]"
              }`}
            >
              <MapPin className="w-3 h-3 shrink-0" />
              <span>{struct.pinLabel}</span>
            </button>
          );
        })}
      </div>

      {contextLost && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#F4F7FC] dark:bg-[#111419] text-sm text-[#4A505B] dark:text-[#B8BFCC]">
          Restoring 3D anatomical model...
        </div>
      )}

      {/* Active Muscle Origin/Insertion Color Key */}
      {showAttachments && (
        <div className="pointer-events-none absolute bottom-20 right-3.5 z-10 px-3 py-1.5 rounded-xl bg-white/95 dark:bg-[#191B20]/95 border border-[#DDE3EE] dark:border-[#2D313B] shadow-md flex items-center gap-3 text-[11px] font-medium text-[#1D222B] dark:text-[#E5E9F0]">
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
        {/* Top-Left Slot: Active OSCE Card OR Structure Plate */}
        <div className="pointer-events-auto min-w-0 max-w-full md:shrink-0">
          {osceMode && (
            <div className="w-[90vw] max-w-[395px] rounded-2xl bg-[var(--bg-surface)]/95 backdrop-blur-md border border-[var(--border-dim)] shadow-xl overflow-hidden">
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
                <button
                  type="button"
                  onClick={() => setPlateHidden(false)}
                  title="Expand structure plate"
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[var(--bg-surface)]/95 backdrop-blur-md border border-[var(--border-dim)] shadow-md text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--color-accent)] transition-all"
                >
                  <Layers className="w-3.5 h-3.5 text-[var(--color-accent)] shrink-0" />
                  <span className="truncate max-w-[160px] font-medium">
                    {activeDisplayTitle}
                  </span>
                  <Maximize2 className="w-3 h-3 text-[var(--text-muted)]" />
                </button>
              ) : (
                <div className="w-full sm:w-[355px] max-w-full rounded-2xl bg-[var(--bg-surface)]/95 backdrop-blur-md border border-[var(--border-dim)] shadow-md overflow-hidden">
                         
                       {/* Header + Search Bar */}
              <div className="px-3.5 py-2.5 border-b border-[#EDF1F7] dark:border-[#252831] flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="block truncate text-[11px] font-medium text-[#2563EB] dark:text-[#7BA8FA]">
                    {activeMuscleDetail
                      ? `${activeMuscleDetail.graysChapter} · ${selectedStructure?.systemLabel || "Muscular System"}`
                      : selectedStructure
                      ? `${selectedStructure.graysChapter} · ${selectedStructure.systemLabel}`
                      : "Full Human 9-System Atlas"}
                  </span>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => setSearchOpen((v) => !v)}
                    title="Search anatomical structures"
                    className={`lg:hidden p-1.5 rounded-lg text-xs transition-colors ${
                      searchOpen
                        ? "bg-[#E8F0FE] dark:bg-[#232D42] text-[#2563EB] dark:text-[#7BA8FA]"
                        : "bg-[#F3F6FA] dark:bg-[#22252C] text-[#4A505B] dark:text-[#B8BFCC]"
                    }`}
                  >
                    <Search className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setTreeOpen((v) => !v)}
                    title="Toggle Z-Anatomy Structure Tree Directory"
                    className={`p-1.5 rounded-lg text-xs transition-colors ${
                      treeOpen
                        ? "bg-[#E8F0FE] dark:bg-[#232D42] text-[#2563EB] dark:text-[#7BA8FA]"
                        : "bg-[#F3F6FA] dark:bg-[#22252C] text-[#4A505B] dark:text-[#B8BFCC]"
                    }`}
                  >
                    <Layers className="w-3.5 h-3.5" />
                  </button>

                  {onToggleDarkMode && (
                    <button
                      type="button"
                      onClick={onToggleDarkMode}
                      title={darkMode ? "Light Studio" : "Dark Studio"}
                      className="p-1.5 rounded-lg bg-[#F3F6FA] dark:bg-[#22252C] text-[#4A505B] dark:text-[#B8BFCC]"
                    >
                      {darkMode ? (
                        <Sun className="w-3.5 h-3.5" />
                      ) : (
                        <Moon className="w-3.5 h-3.5" />
                      )}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setPlateCollapsed((v) => !v)}
                    title={plateCollapsed ? "Expand readout" : "Minimize readout"}
                    className="p-1.5 rounded-lg bg-[#F3F6FA] dark:bg-[#22252C] text-[#4A505B] dark:text-[#B8BFCC]"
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
                    title="Collapse structure plate completely"
                    className="p-1.5 rounded-lg bg-[#F3F6FA] dark:bg-[#22252C] text-[#4A505B] dark:text-[#B8BFCC] hover:text-[#2563EB]"
                  >
                    <Minimize2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              {/* Search Catalog Panel (Mobile / Tablet) */}
              {searchOpen && (
                <div className="lg:hidden p-2.5 border-b border-[#EDF1F7] dark:border-[#252831] bg-[#FAFBFD] dark:bg-[#14161B] space-y-2">
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search any bone, muscle, vessel, nerve, organ..."
                    autoFocus
                    className="w-full px-3 py-1.5 rounded-xl border border-[#D8DFEB] dark:border-[#2F333E] bg-white dark:bg-[#1C1F26] text-xs text-[#1D222B] dark:text-[#E5E9F0] outline-none focus:border-[#2563EB]"
                  />
                  <div className="max-h-48 overflow-y-auto space-y-1">
                    {glbSearchResults.length > 0 && (
                      <>
                        <div className="px-2 pt-0.5 text-[10px] font-semibold uppercase tracking-wider text-sky-600 dark:text-sky-400">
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
                                ? "bg-[#E8F0FE] dark:bg-[#222B3C] text-[#2563EB] dark:text-[#7BA8FA]"
                                : "hover:bg-[#EEF2F7] dark:hover:bg-[#21252E] text-[#2B303A] dark:text-[#D5DAE3]"
                            }`}
                          >
                            <span className="truncate font-medium">
                              {entry.displayName}
                            </span>
                            <span className="shrink-0 text-[10px] text-[#6B7280] dark:text-[#8E96A4]">
                              {entry.systemLabel.split(" ")[0]}
                            </span>
                          </button>
                        ))}
                      </>
                    )}
                    <div className="px-2 pt-1 text-[10px] font-semibold uppercase tracking-wider text-[#6B7280] dark:text-[#8E96A4]">
                      Gray's Atlas Regions & Structures
                    </div>
                    {searchResults.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => handleSelectStructure(s)}
                        className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs flex items-center justify-between gap-2 transition-colors ${
                          selectedStructure?.id === s.id && !selectedMeshName
                            ? "bg-[#E8F0FE] dark:bg-[#222B3C] text-[#2563EB] dark:text-[#7BA8FA]"
                            : "hover:bg-[#EEF2F7] dark:hover:bg-[#21252E] text-[#2B303A] dark:text-[#D5DAE3]"
                        }`}
                      >
                        <span className="truncate font-medium">{s.name}</span>
                        <span className="shrink-0 text-[10px] text-[#6B7280] dark:text-[#8E96A4]">
                          {s.systemLabel.split(" ")[0]}
                        </span>
                      </button>
                    ))}
                    {searchResults.length === 0 && glbSearchResults.length === 0 && (
                      <p className="text-[11px] text-[#6B7280] px-2 py-2">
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
                      <h2 className="font-display text-[15px] font-semibold leading-snug text-[#1B1F27] dark:text-[#E6EAEF]">
                        {activeDisplayTitle}
                      </h2>
                      {(activeMuscleDetail || selectedMeshName) && (
                        <p className="text-[10px] text-[#6B7280] dark:text-[#969EAE] truncate">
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
                            ? "bg-[#2563EB] text-white"
                            : "bg-[#F1F5FA] dark:bg-[#232730] text-[#2563EB] dark:text-[#7BA8FA] hover:bg-[#E4ECF7]"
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
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#F1F5FA] dark:bg-[#232730] text-[10px] font-medium text-[#2563EB] dark:text-[#7BA8FA] hover:bg-[#E4ECF7]"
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
                          : "bg-[#F3F6FA] dark:bg-[#23262E] text-[#3C434F] dark:text-[#CFD5DF] hover:bg-emerald-50 dark:hover:bg-emerald-950/35"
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
                          ? "bg-[#2563EB] text-white"
                          : "bg-[#F3F6FA] dark:bg-[#23262E] text-[#3C434F] dark:text-[#CFD5DF]"
                      }`}
                    >
                      <Sparkles className="w-3 h-3" />
                      Spotlight
                    </button>
                    <button
                      type="button"
                      onClick={handleHideSelected}
                      title="Peel / Hide this structure to expose deep anatomy"
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#F3F6FA] dark:bg-[#23262E] hover:bg-rose-50 dark:hover:bg-rose-950/35 text-[10px] font-medium text-[#3C434F] dark:text-[#CFD5DF] hover:text-rose-600"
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
                          ? "bg-[#E8F0FE] dark:bg-[#232D42] text-[#2563EB] dark:text-[#7BA8FA]"
                          : "bg-[#F3F6FA] dark:bg-[#23262E] text-[#3C434F] dark:text-[#CFD5DF]"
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
                          ? "bg-[#2563EB] text-white"
                          : "bg-[#F3F6FA] dark:bg-[#23262E] text-[#3C434F] dark:text-[#CFD5DF]"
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
                  <div className="flex items-center gap-1 p-0.5 rounded-xl bg-[#F1F5FA] dark:bg-[#23262E]">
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
                            ? "bg-white dark:bg-[#15171C] text-[#2563EB] dark:text-[#7BA8FA] shadow-2xs"
                            : "text-[#5A6270] dark:text-[#969EAE]"
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>

                  {plateTab === "overview" && (
                    <div className="space-y-1.5">
                      <p className="text-xs text-[#434954] dark:text-[#BFC6D2] leading-relaxed">
                        <strong className="font-medium text-[#1D222B] dark:text-[#E8ECF2]">
                          Relations:{" "}
                        </strong>
                        {activeMuscleDetail?.relations || selectedStructure.relations}
                      </p>
                      <p className="text-xs text-[#434954] dark:text-[#BFC6D2] leading-relaxed">
                        <strong className="font-medium text-[#1D222B] dark:text-[#E8ECF2]">
                          Neurovascular:{" "}
                        </strong>
                        {activeMuscleDetail?.bloodSupply || selectedStructure.bloodSupply}
                        {activeMuscleDetail?.innervation && !activeMuscleDetail.bloodSupply.includes(activeMuscleDetail.innervation)
                          ? ` · Nerve: ${activeMuscleDetail.innervation}`
                          : ""}
                      </p>
                      {crossLinkedStructures.length > 0 && (
                        <div className="pt-1">
                          <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#6B7280] dark:text-[#8E96A4] mb-1">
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
                                className="px-2 py-0.5 rounded-md bg-[#EEF4FF] dark:bg-[#212A3B] hover:bg-[#DCE8FF] dark:hover:bg-[#29354B] text-[10px] font-medium text-[#2563EB] dark:text-[#8CB4FF] border border-[#D4E2FA] dark:border-[#324361] transition-colors"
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
                          <p className="text-[#434954] dark:text-[#BFC6D2] leading-relaxed">
                            <strong className="text-[#1D222B] dark:text-[#E8ECF2]">
                              Origin:{" "}
                            </strong>
                            {activeOiai.origin}
                          </p>
                          <p className="text-[#434954] dark:text-[#BFC6D2] leading-relaxed">
                            <strong className="text-[#1D222B] dark:text-[#E8ECF2]">
                              Insertion:{" "}
                            </strong>
                            {activeOiai.insertion}
                          </p>
                          <p className="text-[#434954] dark:text-[#BFC6D2] leading-relaxed">
                            <strong className="text-[#1D222B] dark:text-[#E8ECF2]">
                              Action:{" "}
                            </strong>
                            {activeOiai.action}
                          </p>
                          <p className="text-[#2563EB] dark:text-[#7BA8FA] leading-relaxed">
                            <strong className="text-[#1D222B] dark:text-[#E8ECF2]">
                              Innervation:{" "}
                            </strong>
                            {activeOiai.innervation}
                          </p>
                          {activeMuscleDetail?.bloodSupply && (
                            <p className="text-[#434954] dark:text-[#BFC6D2] leading-relaxed">
                              <strong className="text-[#1D222B] dark:text-[#E8ECF2]">
                                Artery:{" "}
                              </strong>
                              {activeMuscleDetail.bloodSupply}
                            </p>
                          )}
                        </>
                      ) : (
                        <p className="text-[11px] text-[#6B7280] dark:text-[#969EAE]">
                          Select a muscle, tendon, or retinaculum to view Origin, Insertion, Action, and Innervation (OIAI).
                        </p>
                      )}
                    </div>
                  )}

                  {plateTab === "surface" && (
                    <p className="text-xs text-[#434954] dark:text-[#BFC6D2] leading-relaxed">
                      <strong className="font-medium text-[#1D222B] dark:text-[#E8ECF2]">
                        Surface Markings:{" "}
                      </strong>
                      {activeMuscleDetail?.surfaceAnatomy || selectedStructure.surfaceAnatomy}
                    </p>
                  )}

                  {plateTab === "clinic" && (
                    <p className="text-xs text-[#2563EB] dark:text-[#7BA8FA] leading-relaxed">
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
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#F1F5FA] dark:bg-[#232730] hover:bg-[#E1ECFC] text-xs font-medium text-[#2563EB] dark:text-[#7BA8FA]"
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
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#2563EB] dark:bg-[#60A5FA] text-white dark:text-[#0F131A] text-xs font-medium"
                    >
                      <Scissors className="w-3.5 h-3.5" />
                      Dissection & Spotter
                    </button>
                    <button
                      type="button"
                      onClick={() => isolateSystem(selectedStructure.system)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-[#DDE3EE] dark:border-[#323642] text-[11px] font-medium text-[#4A505B] dark:text-[#B8BFCC] hover:border-[#2563EB] whitespace-nowrap shrink-0"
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
                            ? "border-[#93B8FA] bg-[#EFF5FF] text-[#2563EB] dark:bg-[#222D42] dark:border-[#395589] dark:text-[#7BA8FA]"
                            : "border-[#DDE3EE] dark:border-[#323642] text-[#4A505B] dark:text-[#B8BFCC] hover:border-[#2563EB]"
                        }`}
                      >
                        + Bony Pelvis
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
        {!osceMode && (
          <div className="pointer-events-auto hidden lg:flex flex-col items-center gap-1.5 flex-1 max-w-md mx-2 relative">
            <div className="w-full relative">
              <div className="relative flex items-center">
                <Search className="w-3.5 h-3.5 text-[#5F6368] dark:text-[#969EAE] absolute left-3 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onFocus={() => setSearchOpen(true)}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setSearchOpen(true);
                  }}
                  placeholder={`Search ${glbMeshEntries.length > 0 ? glbMeshEntries.length.toLocaleString() : "anatomical"} bones, muscles, vessels, nerves...`}
                  className="w-full pl-9 pr-8 py-2 rounded-2xl border border-[#DDE3EE] dark:border-[#2D313B] bg-white/95 dark:bg-[#191B20]/95 text-xs text-[#1D222B] dark:text-[#E5E9F0] shadow-sm outline-none focus:border-[#2563EB] backdrop-blur-md"
                />
                {searchQuery ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery("");
                      setSearchOpen(false);
                    }}
                    className="absolute right-2.5 text-[#6B7280] hover:text-[#1D222B]"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                ) : null}
              </div>

              {searchOpen && (
                <div className="mt-1.5 rounded-2xl bg-white/98 dark:bg-[#191B20]/98 border border-[#DDE3EE] dark:border-[#2D313B] shadow-2xl p-2 max-h-72 overflow-y-auto space-y-1">
                  <div className="flex items-center justify-between px-2 pb-1 border-b border-[#EDF1F7] dark:border-[#252831]">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-[#6B7280]">
                      Quick Jump, Isolate & Pop Out
                    </span>
                    <button
                      type="button"
                      onClick={() => setSearchOpen(false)}
                      className="text-[10px] text-[#6B7280] hover:text-[#2563EB]"
                    >
                      Close
                    </button>
                  </div>
                  {glbSearchResults.length > 0 && (
                    <>
                      <div className="px-2 pt-1 text-[10px] font-semibold uppercase tracking-wider text-[#2563EB] dark:text-[#7BA8FA]">
                        3D Z-Anatomy Meshes ({glbMeshEntries.length})
                      </div>
                      {glbSearchResults.map((entry) => {
                        const meta =
                          STRUCTURE_CATALOG[entry.structureId] ||
                          STRUCTURE_CATALOG.skeleton;
                        return (
                          <div
                            key={entry.displayName}
                            className="flex items-center gap-1 rounded-lg px-1.5 py-1 hover:bg-[#EFF5FF] dark:hover:bg-[#222B3C]"
                          >
                            <button
                              type="button"
                              onClick={() =>
                                handleSelectStructure(meta, entry.displayName)
                              }
                              className="flex-1 min-w-0 text-left px-1 py-0.5 text-xs flex items-center justify-between gap-2 text-[#1D222B] dark:text-[#E5E9F0]"
                            >
                              <span className="truncate font-medium">
                                {entry.displayName}
                              </span>
                              <span className="shrink-0 text-[10px] text-[#6B7280]">
                                {entry.systemLabel.split(" ")[0]}
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleSearchAndIsolate(meta, entry.displayName, "isolate")
                              }
                              className="shrink-0 px-2 py-0.5 rounded-md bg-white dark:bg-[#191B22] border border-[#DCE3EE] dark:border-[#2F3442] text-[10px] font-semibold text-[#2563EB] dark:text-[#7BA8FA] hover:bg-[#2563EB] hover:text-white transition-colors"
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
                  <div className="px-2 pt-1 text-[10px] font-semibold uppercase tracking-wider text-[#6B7280]">
                    Gray&apos;s Regional Topics
                  </div>
                  {searchResults.slice(0, 10).map((s) => (
                    <div
                      key={s.id}
                      className="flex items-center gap-1 rounded-lg px-1.5 py-1 hover:bg-[#EFF5FF] dark:hover:bg-[#222B3C]"
                    >
                      <button
                        type="button"
                        onClick={() => handleSelectStructure(s)}
                        className="flex-1 min-w-0 text-left px-1 py-0.5 text-xs flex items-center justify-between gap-2 text-[#1D222B] dark:text-[#E5E9F0]"
                      >
                        <span className="truncate font-medium">{s.name}</span>
                        <span className="shrink-0 text-[10px] text-[#6B7280]">
                          {s.systemLabel.split(" ")[0]}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSearchAndIsolate(s, null, "isolate")}
                        className="shrink-0 px-2 py-0.5 rounded-md bg-white dark:bg-[#191B22] border border-[#DCE3EE] dark:border-[#2F3442] text-[10px] font-semibold text-[#2563EB] dark:text-[#7BA8FA] hover:bg-[#2563EB] hover:text-white transition-colors"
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
                    <p className="text-[11px] text-[#6B7280] px-2 py-2">
                      No matching structure found.
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Peel Tool Active Banner or Floating Selected-Part Study Bar */}
            {peelMode ? (
              <div className="inline-flex flex-wrap items-center justify-center gap-1.5 px-3 py-1.5 rounded-2xl bg-[#111827]/95 dark:bg-[#0B57D0]/95 text-white border border-white/15 shadow-lg backdrop-blur-md">
                <Scissors className="w-3.5 h-3.5 text-sky-300 shrink-0" />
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
                    className="px-2 py-0.5 rounded-lg bg-white text-[#111827] text-[10px] font-semibold"
                  >
                    Done
                  </button>
                </div>
              </div>
            ) : activeSelectionKey && (
              <div className="inline-flex flex-wrap items-center justify-center gap-1.5 px-2.5 py-1 rounded-2xl bg-white/95 dark:bg-[#191B20]/95 border border-[#DDE3EE] dark:border-[#2D313B] shadow-md backdrop-blur-md max-w-full">
                <span className="text-[11px] font-semibold text-[#1D222B] dark:text-[#E5E9F0] truncate max-w-[140px] pl-1">
                  {activeDisplayTitle}
                </span>
                <span className="h-3.5 w-px bg-[#DDE3EE] dark:bg-[#2D313B]" />
                <button
                  type="button"
                  onClick={handleTogglePopOut}
                  title="Pull this selected part out of the body to inspect its 3D shape"
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-semibold transition-colors ${
                    popOutSelected
                      ? "bg-emerald-600 text-white"
                      : "bg-[#F3F6FA] dark:bg-[#23262E] text-[#3C434F] dark:text-[#CFD5DF] hover:bg-emerald-50 dark:hover:bg-emerald-950/35"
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
                      ? "bg-[#2563EB] text-white"
                      : "bg-[#F3F6FA] dark:bg-[#23262E] text-[#3C434F] dark:text-[#CFD5DF] hover:bg-[#E8F0FE] dark:hover:bg-[#232D42]"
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
                      ? "bg-[#2563EB] text-white"
                      : "bg-[#F3F6FA] dark:bg-[#23262E] text-[#3C434F] dark:text-[#CFD5DF]"
                  }`}
                >
                  <Sparkles className="w-2.5 h-2.5" />
                  Spotlight
                </button>
                <button
                  type="button"
                  onClick={handleHideSelected}
                  title="Peel / hide this selected structure to expose deep layers"
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#F3F6FA] dark:bg-[#23262E] text-[#3C434F] dark:text-[#CFD5DF] hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/35 text-[10px] font-semibold transition-colors"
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
        )}

        {/* Mobile & Tablet Floating Quick Selected-Part & Peel Strip */}
        {!osceMode && (activeSelectionKey || peelMode || hiddenKeys.length > 0) && (
          <div className="pointer-events-auto lg:hidden w-full flex items-center gap-1.5 px-2 py-1 rounded-2xl bg-white/95 dark:bg-[#191B20]/95 border border-[#DDE3EE] dark:border-[#2D313B] shadow-md backdrop-blur-md overflow-x-auto">
            <button
              type="button"
              onClick={() => setPeelMode((v) => !v)}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                peelMode
                  ? "bg-[#2563EB] text-white"
                  : "bg-[#F3F6FA] dark:bg-[#23262E] text-[#3C434F] dark:text-[#CFD5DF]"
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
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#F3F6FA] dark:bg-[#23262E] text-[#3C434F] dark:text-[#CFD5DF] text-[11px] font-semibold whitespace-nowrap shrink-0"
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
                      : "bg-[#F3F6FA] dark:bg-[#23262E] text-[#3C434F] dark:text-[#CFD5DF]"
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
                      ? "bg-[#2563EB] text-white"
                      : "bg-[#F3F6FA] dark:bg-[#23262E] text-[#3C434F] dark:text-[#CFD5DF]"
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
                      ? "bg-[#2563EB] text-white"
                      : "bg-[#F3F6FA] dark:bg-[#23262E] text-[#3C434F] dark:text-[#CFD5DF]"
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

        {/* Top-Right Controls: Tree, Peel Tool, Origins/Insertions, Snapshot, OSCE Exam, Zen, Lab */}
        <div className="pointer-events-auto flex items-start gap-1.5 shrink-0 flex-wrap justify-end">
          <button
            type="button"
            onClick={() => setPeelMode((v) => !v)}
            title="Click-to-Peel Tool: tap any structure directly on the 3D body to peel it away"
            className={`inline-flex items-center gap-1.5 px-2.5 py-2 rounded-2xl border text-xs font-semibold shadow-sm transition-colors ${
              peelMode
                ? "bg-[#2563EB] text-white border-[#2563EB]"
                : "bg-white/95 dark:bg-[#191B20]/95 border-[#DDE3EE] dark:border-[#2D313B] text-[#1D222B] dark:text-[#E5E9F0] hover:border-[#2563EB]"
            }`}
          >
            <Scissors className="w-4 h-4" />
            <span className="hidden xl:inline">{peelMode ? "Peel On" : "Peel"}</span>
          </button>

          <button
            type="button"
            onClick={() => setTreeOpen((v) => !v)}
            title="Z-Anatomy Structure Directory Tree"
            className={`inline-flex items-center gap-1.5 px-2.5 py-2 rounded-2xl border text-xs font-semibold shadow-sm transition-colors ${
              treeOpen
                ? "bg-[#2563EB] text-white border-[#2563EB]"
                : "bg-white/95 dark:bg-[#191B20]/95 border-[#DDE3EE] dark:border-[#2D313B] text-[#1D222B] dark:text-[#E5E9F0] hover:border-[#2563EB]"
            }`}
          >
            <Layers className="w-4 h-4" />
            <span className="hidden xl:inline">Hierarchy</span>
          </button>

          <button
            type="button"
            onClick={() => setShowAttachments((v) => !v)}
            title="Toggle Z-Anatomy Muscle Origin (Red) & Insertion (Blue) maps on bones"
            className={`inline-flex items-center gap-1.5 px-2.5 py-2 rounded-2xl border text-xs font-semibold shadow-sm transition-colors ${
              showAttachments
                ? "bg-[#1D222B] text-white border-[#1D222B] dark:bg-[#2563EB] dark:border-[#2563EB]"
                : "bg-white/95 dark:bg-[#191B20]/95 border-[#DDE3EE] dark:border-[#2D313B] text-[#1D222B] dark:text-[#E5E9F0] hover:border-[#2563EB]"
            }`}
          >
            <span className="inline-flex items-center gap-0.5">
              <span className="w-2 h-2 rounded-full bg-[#d62839]" />
              <span className="w-2 h-2 rounded-full bg-[#1d63dc]" />
            </span>
            <span className="hidden xl:inline">O / I Map</span>
          </button>

          <button
            type="button"
            onClick={handleCaptureSnapshot}
            title="Save high-resolution PNG snapshot"
            className="p-2 rounded-2xl border bg-[var(--bg-surface)]/95 backdrop-blur-md border-[var(--border-dim)] text-[var(--text-muted)] hover:text-[var(--color-accent)] shadow-sm transition-colors"
          >
            <Camera className="w-4 h-4" />
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setOsceMenuOpen((v) => !v);
                setLabOpen(false);
              }}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-2xl border text-xs font-semibold shadow-sm transition-colors whitespace-nowrap ${
              osceMode || osceMenuOpen
                ? "bg-[var(--color-accent)] text-white border-[var(--color-accent)]"
                : "bg-[var(--bg-surface)]/95 backdrop-blur-md border-[var(--border-dim)] text-[var(--text-primary)] hover:border-[var(--color-accent)]"
            }`}
          >
            <Target className="w-4 h-4" />
            <span>OSCE Exam</span>
          </button>

          {osceMenuOpen && (
            <div className="absolute right-0 mt-2 w-72 rounded-2xl bg-[var(--bg-surface)]/95 backdrop-blur-md border border-[var(--border-dim)] shadow-xl p-2.5 space-y-1.5">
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
        </div>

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
          className={`p-2 rounded-2xl border text-xs font-semibold shadow-sm transition-all ${
            plateHidden && dockHidden
              ? "bg-[#2563EB] text-white border-[#2563EB]"
              : "bg-white/95 dark:bg-[#191B20]/95 border-[#DDE3EE] dark:border-[#2D313B] text-[#4A505B] dark:text-[#B8BFCC] hover:text-[#2563EB]"
          }`}
        >
          {plateHidden && dockHidden ? (
            <Eye className="w-4 h-4" />
          ) : (
            <EyeOff className="w-4 h-4" />
          )}
        </button>

        <div className="flex flex-col items-end">
          <button
            type="button"
            onClick={() => {
              setLabOpen((v) => !v);
              setOsceMenuOpen(false);
            }}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-white/95 dark:bg-[#191B20]/95 border border-[#DDE3EE] dark:border-[#2D313B] text-xs font-semibold text-[#1D222B] dark:text-[#E5E9F0] shadow-sm hover:border-[#2563EB]"
          >
            <BookOpen className="w-4 h-4 text-[#2563EB] dark:text-[#7BA8FA]" />
            <span className="hidden sm:inline">Gray's PDF & Dissection Lab</span>
            <span className="sm:hidden">Lab</span>
          </button>

          {labOpen && (
            <div className="mt-2 w-[92vw] max-w-[420px] max-h-[75vh] flex flex-col rounded-2xl bg-white/95 dark:bg-[#191B20]/95 border border-[#DDE3EE] dark:border-[#2D313B] shadow-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-[#EDF1F7] dark:border-[#252831] flex items-center justify-between">
                <div>
                  <h3 className="font-display text-sm font-semibold text-[#1D222B] dark:text-[#E5E9F0]">
                    Dissection Lab & PDF Examiner
                  </h3>
                  <p className="text-[11px] text-[#6B7280] dark:text-[#969EAE]">
                    Load your Gray's PDF, map lecture LOs, or test real .glb meshes
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setLabOpen(false)}
                  className="p-1.5 rounded-lg hover:bg-[#F1F5FA] dark:hover:bg-[#232730] text-[#5A6270]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-3.5">
                <GraysUploadCard grays={grays} />

                {/* 3D Model Source & Compression Optimizer */}
                <div className="rounded-xl border border-[#E2E7F0] dark:border-[#2C303C] bg-[#F8FAFD] dark:bg-[#14161B] p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="block text-xs font-semibold text-[#1D222B] dark:text-[#E5E9F0]">
                        3D Mesh Source:{" "}
                        <span className="text-[#2563EB] dark:text-[#7BA8FA]">
                          {modelMode === "glb"
                            ? `Z-Anatomy (${glbMeshEntries.length} parts)`
                            : "Built-in 9-System Model"}
                        </span>
                      </span>
                      <span className="block text-[10px] text-[#6B7280] dark:text-[#8E96A4] truncate">
                        {glbAttribution ||
                          "Uploads auto-compress to lightweight .glb & save into codebase + cache"}
                      </span>
                    </div>
                  </div>

                  {/* Upload Category & Compression Preset Controls */}
                  <div className="grid grid-cols-2 gap-1.5">
                    <div className="flex items-center p-0.5 rounded-lg bg-white dark:bg-[#1B1E26] border border-[#DDE3EE] dark:border-[#2E323D]">
                      <button
                        type="button"
                        onClick={() => setUploadCategory("anatomy")}
                        className={`flex-1 py-1 px-1.5 rounded-md text-[10px] font-semibold transition-colors ${
                          uploadCategory === "anatomy"
                            ? "bg-[#2563EB] text-white"
                            : "text-[#5A6270] dark:text-[#969EAE]"
                        }`}
                      >
                        Anatomy Layer
                      </button>
                      <button
                        type="button"
                        onClick={() => setUploadCategory("pathology")}
                        className={`flex-1 py-1 px-1.5 rounded-md text-[10px] font-semibold transition-colors ${
                          uploadCategory === "pathology"
                            ? "bg-rose-600 text-white"
                            : "text-[#5A6270] dark:text-[#969EAE]"
                        }`}
                      >
                        Pathology
                      </button>
                    </div>
                    <div className="flex items-center p-0.5 rounded-lg bg-white dark:bg-[#1B1E26] border border-[#DDE3EE] dark:border-[#2E323D]">
                      <button
                        type="button"
                        onClick={() => setCompressionPreset("compact")}
                        className={`flex-1 py-1 px-1.5 rounded-md text-[10px] font-semibold transition-colors ${
                          compressionPreset === "compact"
                            ? "bg-emerald-600 text-white"
                            : "text-[#5A6270] dark:text-[#969EAE]"
                        }`}
                      >
                        Compact GLB
                      </button>
                      <button
                        type="button"
                        onClick={() => setCompressionPreset("balanced")}
                        className={`flex-1 py-1 px-1.5 rounded-md text-[10px] font-semibold transition-colors ${
                          compressionPreset === "balanced"
                            ? "bg-[#2563EB] text-white"
                            : "text-[#5A6270] dark:text-[#969EAE]"
                        }`}
                      >
                        Balanced
                      </button>
                    </div>
                  </div>

                  {/* Upload Actions */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      disabled={packProgressPct !== null}
                      onClick={() => {
                        uploadReplaceModeRef.current = false;
                        glbInputRef.current?.click();
                      }}
                      title="Compress & merge .fbx / .glb / .gltf layer into atlas & codebase"
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#2563EB] text-white text-[11px] font-medium hover:bg-[#1D4ED8] disabled:opacity-60"
                    >
                      <Upload className="w-3 h-3" />
                      {uploadCategory === "pathology"
                        ? "Compress & Merge Pathology"
                        : "Compress & Merge .fbx/.glb"}
                    </button>
                    <button
                      type="button"
                      disabled={packProgressPct !== null}
                      onClick={() => {
                        uploadReplaceModeRef.current = true;
                        glbInputRef.current?.click();
                      }}
                      title="Replace active scene with compressed .fbx / .glb upload"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#E8F0FE] dark:bg-[#232D42] text-[#2563EB] dark:text-[#7BA8FA] text-[11px] font-medium hover:bg-[#DCE7FD] disabled:opacity-60"
                    >
                      Replace
                    </button>
                  </div>

                  {/* Compression Progress Bar */}
                  {packProgressPct !== null && (
                    <div className="space-y-1">
                      <div className="w-full h-1.5 rounded-full bg-[#DCE4F0] dark:bg-[#252A36] overflow-hidden">
                        <div
                          className="h-full bg-[#2563EB] transition-all duration-150"
                          style={{ width: `${packProgressPct}%` }}
                        />
                      </div>
                      {glbStatus && (
                        <p className="text-[10px] text-[#2563EB] dark:text-[#7BA8FA] truncate">
                          {glbStatus}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Saved Compressed Packs List */}
                  {savedPacksList.length > 0 && (
                    <div className="pt-1.5 border-t border-[#E5EAF2] dark:border-[#262A36] space-y-1.5">
                      <div className="flex items-center justify-between text-[10px] font-semibold text-[#5A6270] dark:text-[#969EAE]">
                        <span className="inline-flex items-center gap-1">
                          <Package className="w-3 h-3" />
                          Saved Compressed Packs ({savedPacksList.length})
                        </span>
                      </div>
                      <div className="space-y-1 max-h-28 overflow-y-auto">
                        {savedPacksList.map((pack) => (
                          <div
                            key={pack.id}
                            className="flex items-center justify-between gap-1.5 px-2 py-1 rounded-lg bg-white dark:bg-[#1B1E26] border border-[#E5EAF2] dark:border-[#2B303D] text-[10px]"
                          >
                            <div className="min-w-0 flex items-center gap-1.5">
                              <span
                                className={`px-1.5 py-0.5 rounded font-semibold ${
                                  pack.category === "pathology"
                                    ? "bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300"
                                    : "bg-sky-100 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300"
                                }`}
                              >
                                {pack.category === "pathology" ? "Path" : "Anat"}
                              </span>
                              <span className="truncate font-medium text-[#1D222B] dark:text-[#E5E9F0]">
                                {pack.label}
                              </span>
                              <span className="shrink-0 font-mono text-[#6B7280] dark:text-[#8E96A4]">
                                {(pack.sizeBytes / (1024 * 1024)).toFixed(2)} MB
                              </span>
                            </div>
                            <div className="shrink-0 flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => void handleDownloadSavedPack(pack)}
                                title="Download compressed .glb"
                                className="p-1 rounded hover:bg-[#EFF5FF] dark:hover:bg-[#242C3D] text-[#4A505B] dark:text-[#B8BFCC] hover:text-[#2563EB]"
                              >
                                <Download className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleRemoveSavedPack(pack.id)}
                                title="Remove saved pack"
                                className="p-1 rounded hover:bg-rose-50 dark:hover:bg-rose-950/40 text-[#4A505B] dark:text-[#B8BFCC] hover:text-rose-600"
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
                        className="px-2 py-1 rounded-lg border border-[#DDE3EE] dark:border-[#323642] text-[10px] font-medium text-[#4A505B] dark:text-[#B8BFCC]"
                      >
                        Switch to Built-in Model
                      </button>
                      <button
                        type="button"
                        onClick={() => void clearGlbModelCache()}
                        className="px-2 py-1 rounded-lg border border-[#DDE3EE] dark:border-[#323642] text-[10px] font-medium text-[#4A505B] dark:text-[#B8BFCC]"
                      >
                        Clear GLB Cache
                      </button>
                    </div>
                  )}
                </div>

                {/* Practical Presets */}
                <div className="space-y-1.5">
                  <span className="text-[11px] font-medium text-[#5A6270] dark:text-[#969EAE]">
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
                        className="px-2.5 py-1 rounded-lg bg-[#F3F6FA] dark:bg-[#22252E] hover:bg-[#E5EEFC] dark:hover:bg-[#283145] text-[11px] font-medium text-[#2A313D] dark:text-[#D5DAE3] border border-[#E2E7F0] dark:border-[#303542]"
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* File Dropbox */}
                <div className="rounded-xl border border-[#E2E7F0] dark:border-[#2C303C] bg-[#F8FAFD] dark:bg-[#14161B] p-3 space-y-2.5">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-[#1D222B] dark:text-[#E5E9F0]">
                    <FileText className="w-3.5 h-3.5 text-[#2563EB] dark:text-[#7BA8FA]" />
                    <span className="truncate">
                      {pdfSession
                        ? `${pdfSession.fileName} (${pdfSession.numPages} pp.)`
                        : "Drop or Upload Any Lecture File"}
                    </span>
                  </div>
                  <FileDropzone
                    compact
                    multiple
                    isBusy={pdfLoading}
                    busyLabel="Extracting lecture file..."
                    title={
                      pdfSession
                        ? "Drop a new file to swap (PDF, DOCX, PPTX, TXT...)"
                        : "Drop or click to upload any file (PDF, DOCX, PPTX, TXT, Images...)"
                    }
                    onFilesSelected={handleUploadLoFiles}
                  />

                  {pdfSession && (
                    <div className="grid grid-cols-3 gap-2 pt-1">
                      <div>
                        <label className="block text-[10px] text-[#6B7280] mb-0.5">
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
                          className="w-full px-2 py-1 rounded-lg border border-[#D8DFEB] dark:border-[#323644] bg-white dark:bg-[#1C1F26] text-xs tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-[#6B7280] mb-0.5">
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
                          className="w-full px-2 py-1 rounded-lg border border-[#D8DFEB] dark:border-[#323644] bg-white dark:bg-[#1C1F26] text-xs tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-[#6B7280] mb-0.5">
                          Topic filter
                        </label>
                        <input
                          type="text"
                          value={pdfKeyword}
                          onChange={(e) => setPdfKeyword(e.target.value)}
                          placeholder="e.g. plexus"
                          className="w-full px-2 py-1 rounded-lg border border-[#D8DFEB] dark:border-[#323644] bg-white dark:bg-[#1C1F26] text-xs"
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
                        className="col-span-3 py-1.5 rounded-lg bg-[#E8F0FE] dark:bg-[#232D42] text-[#2563EB] dark:text-[#7BA8FA] text-[11px] font-medium"
                      >
                        Extract Pages & Map to 3D Model
                      </button>
                    </div>
                  )}
                </div>

                {/* Workspace Sources Selector */}
                {(sources.length > 0 ||
                  cases.length > 0 ||
                  courseUploads.length > 0) && (
                  <div>
                    <label className="block text-[11px] font-medium text-[#5A6270] dark:text-[#969EAE] mb-1">
                      Or pull from your uploaded materials
                    </label>
                    <select
                      value={selectedSourceId}
                      onChange={(e) => setSelectedSourceId(e.target.value)}
                      className="w-full px-3 py-1.5 rounded-xl border border-[#D8DFEB] dark:border-[#323644] bg-[#F8FAFD] dark:bg-[#14161B] text-xs text-[#1D222B] dark:text-[#E5E9F0]"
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
                  className="w-full px-3 py-2 rounded-xl border border-[#D8DFEB] dark:border-[#323644] bg-[#F8FAFD] dark:bg-[#14161B] text-xs text-[#1D222B] dark:text-[#E5E9F0] outline-none focus:border-[#2563EB]"
                />

                <button
                  type="button"
                  onClick={() => void handleRunDissectionPrep()}
                  disabled={labLoading}
                  className="w-full py-2 px-3 rounded-xl bg-[#2563EB] dark:bg-[#60A5FA] text-white dark:text-[#0F131A] text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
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
                  <div className="pt-2 border-t border-[#EDF1F7] dark:border-[#252831] space-y-3">
                    <div>
                      <h4 className="font-display text-sm font-semibold text-[#1D222B] dark:text-[#E5E9F0]">
                        {dissectionGuide.title}
                      </h4>
                      {dissectionGuide.graysCorrelation && (
                        <p className="text-[11px] text-[#2563EB] dark:text-[#7BA8FA] mt-0.5">
                          {dissectionGuide.graysCorrelation}
                        </p>
                      )}
                    </div>

                    {dissectionGuide.surfaceLandmarks?.length > 0 && (
                      <div className="space-y-1">
                        <span className="text-[11px] font-semibold text-[#3C434F] dark:text-[#CFD5DF]">
                          Surface Landmarks
                        </span>
                        <ul className="space-y-1">
                          {dissectionGuide.surfaceLandmarks.map((item, idx) => (
                            <li
                              key={idx}
                              className="text-xs text-[#4A505B] dark:text-[#B8BFCC] flex gap-1.5"
                            >
                              <span className="text-[#2563EB] dark:text-[#7BA8FA]">•</span>
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {dissectionGuide.dissectionLayers?.length > 0 && (
                      <div className="space-y-1">
                        <span className="text-[11px] font-semibold text-[#3C434F] dark:text-[#CFD5DF]">
                          Superficial → Deep Dissection Layers
                        </span>
                        <ol className="space-y-1 list-decimal list-inside">
                          {dissectionGuide.dissectionLayers.map((item, idx) => (
                            <li
                              key={idx}
                              className="text-xs text-[#4A505B] dark:text-[#B8BFCC]"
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
                          <span className="text-[11px] font-semibold text-[#3C434F] dark:text-[#CFD5DF]">
                            Spotter & Steeplechase Check
                          </span>
                          <span className="text-[11px] font-mono tabular-nums text-[#2563EB] dark:text-[#7BA8FA]">
                            {spotterCorrectCount}/
                            {dissectionGuide.spotterQuestions.length}
                          </span>
                        </div>
                        {dissectionGuide.spotterQuestions.map((q, qIdx) => {
                          const picked = spotterAnswers[qIdx];
                          return (
                            <div
                              key={qIdx}
                              className="rounded-xl border border-[#E2E7F0] dark:border-[#2C303C] bg-[#FAFBFD] dark:bg-[#14161B] p-2.5 space-y-1.5"
                            >
                              <p className="text-xs font-medium text-[#1D222B] dark:text-[#E5E9F0]">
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
                                            : "border-transparent text-[#6B7280] dark:text-[#8E96A4]"
                                          : "border-[#E2E7F0] dark:border-[#2E323F] hover:border-[#2563EB] text-[#2B303A] dark:text-[#D5DAE3]"
                                      }`}
                                    >
                                      {opt}
                                    </button>
                                  );
                                })}
                              </div>
                              {picked !== undefined && (
                                <p className="text-[11px] text-[#4A505B] dark:text-[#B8BFCC] flex items-start gap-1 pt-0.5">
                                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-[#2563EB] mt-0.5" />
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
        </div>
      </div>

      {/* Bottom Collapsible Multi-System Dock with Sex Toggle & Opacity Sliders */}
      <div className="absolute bottom-3.5 left-1/2 -translate-x-1/2 z-10 w-[95vw] max-w-[1080px] pointer-events-auto flex flex-col items-center">
        {dockHidden ? (
          <button
            type="button"
            onClick={() => setDockHidden(false)}
            title="Expand Systems & Controls Toolbar"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/95 dark:bg-[#191B20]/95 border border-[#DDE3EE] dark:border-[#2D313B] shadow-md text-xs font-semibold text-[#1D222B] dark:text-[#E5E9F0] hover:border-[#2563EB] transition-all"
          >
            <Layers className="w-3.5 h-3.5 text-[#2563EB] dark:text-[#7BA8FA]" />
            <span>Systems & Controls ({activeSystemCount}/{ALL_SYSTEM_IDS.length})</span>
            <ChevronUp className="w-3.5 h-3.5 text-[#5A6270] dark:text-[#969EAE]" />
          </button>
        ) : (
          <div className="w-full rounded-2xl bg-white/95 dark:bg-[#191B20]/95 border border-[#DDE3EE] dark:border-[#2D313B] shadow-md overflow-hidden">
            {/* Slim toolbar */}
            <div className="px-3 py-2 flex items-center justify-between gap-2 overflow-x-auto whitespace-nowrap">
              <div className="flex items-center gap-1.5 shrink-0">
                {/* Sex Toggle & Quick Repro Focus */}
                <div className="flex items-center p-0.5 rounded-xl bg-[#EFF3F9] dark:bg-[#121419] border border-[#DDE3EE] dark:border-[#2A2E38]">
                  <button
                    type="button"
                    onClick={() => handleChangeBiologicalSex("male")}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-semibold transition-colors ${
                      biologicalSex === "male"
                        ? "bg-white dark:bg-[#232732] text-[#2563EB] dark:text-[#7BA8FA] shadow-2xs"
                        : "text-[#5A6270] dark:text-[#969EAE]"
                    }`}
                  >
                    <User className="w-3 h-3" />
                    <span>Male ♂</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleChangeBiologicalSex("female")}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-semibold transition-colors ${
                      biologicalSex === "female"
                        ? "bg-white dark:bg-[#232732] text-[#d4708a] shadow-2xs"
                        : "text-[#5A6270] dark:text-[#969EAE]"
                    }`}
                  >
                    <span>Female ♀</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleSoloReproductive}
                    title={`Isolate & focus ${biologicalSex === "female" ? "Female" : "Male"} Reproductive & Pelvic Anatomy`}
                    className="ml-0.5 px-2 py-0.5 rounded-lg text-[10px] font-semibold bg-[#E8F0FE] dark:bg-[#222B3C] text-[#2563EB] dark:text-[#7BA8FA] hover:bg-[#D8E7FE]"
                  >
                    Solo Repro
                  </button>
                </div>

                {/* Taxonomy Switcher */}
                <div className="flex items-center p-0.5 rounded-xl bg-[#EFF3F9] dark:bg-[#121419]">
                  <button
                    type="button"
                    onClick={() => setFilterMode("systems")}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                      filterMode === "systems"
                        ? "bg-white dark:bg-[#232732] text-[#2563EB] dark:text-[#7BA8FA] shadow-2xs"
                        : "text-[#5A6270] dark:text-[#969EAE]"
                    }`}
                  >
                    9 Systems
                  </button>
                  <button
                    type="button"
                    onClick={() => setFilterMode("regions")}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                      filterMode === "regions"
                        ? "bg-white dark:bg-[#232732] text-[#2563EB] dark:text-[#7BA8FA] shadow-2xs"
                        : "text-[#5A6270] dark:text-[#969EAE]"
                    }`}
                  >
                    Regions
                  </button>
                </div>

                {/* Layer Bundles */}
                <button
                  type="button"
                  onClick={() => applyLayerBundle("all_9")}
                  className="px-2 py-1 rounded-lg bg-[#F1F5FA] dark:bg-[#232730] hover:bg-[#E2ECFC] text-[11px] font-medium text-[#2A313D] dark:text-[#D5DAE3]"
                >
                  All 9
                </button>
                <button
                  type="button"
                  onClick={() => applyLayerBundle("viscera")}
                  className="px-2 py-1 rounded-lg bg-[#F1F5FA] dark:bg-[#232730] hover:bg-[#E2ECFC] text-[11px] font-medium text-[#2A313D] dark:text-[#D5DAE3]"
                >
                  Viscera
                </button>
                <button
                  type="button"
                  onClick={() => applyLayerBundle("neurovascular")}
                  className="px-2 py-1 rounded-lg bg-[#F1F5FA] dark:bg-[#232730] hover:bg-[#E2ECFC] text-[11px] font-medium text-[#2A313D] dark:text-[#D5DAE3]"
                >
                  Neurovasc
                </button>
                <button
                  type="button"
                  onClick={() => applyLayerBundle("lymph_skin")}
                  className="px-2 py-1 rounded-lg bg-[#F1F5FA] dark:bg-[#232730] hover:bg-[#E2ECFC] text-[11px] font-medium text-[#2A313D] dark:text-[#D5DAE3]"
                >
                  Lymph + Skin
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
                    className={`px-2 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap shrink-0 ${
                      preset === v.id
                        ? "bg-[#2563EB] text-white"
                        : "bg-[#F1F5FA] dark:bg-[#232730] text-[#4A505B] dark:text-[#B8BFCC]"
                    }`}
                  >
                    {v.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setExplodeAmount(0);
                    setClipMode("off");
                    setClipSlicePercent(0);
                    setLoHighlightedIds([]);
                    handleRestoreAllHidden();
                    setSystemOpacities(makeInitialOpacities());
                    applyCameraPreset("anterior");
                  }}
                  title="Reset Camera & Dissection"
                  className="p-1.5 rounded-lg bg-[#F1F5FA] dark:bg-[#232730] text-[#4A505B] dark:text-[#B8BFCC] hover:text-[#2563EB]"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setHudExpanded((v) => !v)}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#F1F5FA] dark:bg-[#232730] text-[11px] font-medium text-[#4A505B] dark:text-[#B8BFCC]"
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
                  className="p-1.5 rounded-lg bg-[#F1F5FA] dark:bg-[#232730] text-[#4A505B] dark:text-[#B8BFCC] hover:text-[#2563EB]"
                >
                  <Minimize2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {hudExpanded && (
              <div className="px-3 pb-3 pt-1.5 border-t border-[#EDF1F7] dark:border-[#252831] space-y-2.5 max-h-[38vh] md:max-h-none overflow-y-auto">
                {/* Row 1: System Toggles with Inline 0-100% Opacity Sliders */}
                {filterMode === "systems" ? (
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
                              ? "bg-[#EFF5FF] dark:bg-[#1E293D] border-[#93B8FA] dark:border-[#395589]"
                              : "bg-[#F5F7FA] dark:bg-[#20232B] border-[#E2E7F0] dark:border-[#2E323D] opacity-75"
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => toggleSystemLayer(sysKey)}
                            title={`Toggle ${sys.name} layer`}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-[#1D222B] dark:text-[#E5E9F0]"
                          >
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: sys.swatchHex }}
                            />
                            <span>{sys.shortName}</span>
                            {isOn ? (
                              <Eye className="w-3 h-3 text-[#2563EB] dark:text-[#7BA8FA]" />
                            ) : (
                              <EyeOff className="w-3 h-3 text-[#8E96A4]" />
                            )}
                          </button>

                          {isOn && (
                            <button
                              type="button"
                              onClick={() =>
                                setActiveOpacitySys(isSliderActive ? null : sysKey)
                              }
                              title={`Adjust ${sys.shortName} Opacity (${opacity}%)`}
                              className={`px-1.5 py-1 text-[10px] font-mono tabular-nums border-l border-[#DDE3EE] dark:border-[#323642] ${
                                opacity < 100
                                  ? "text-[#2563EB] dark:text-[#7BA8FA] font-semibold"
                                  : "text-[#5A6270] dark:text-[#969EAE]"
                              }`}
                            >
                              {opacity}%
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => isolateSystem(sysKey)}
                            title={`Solo ${sys.name}`}
                            className="pr-2 pl-1 py-1 text-[10px] font-medium text-[#5A6270] dark:text-[#969EAE] hover:text-[#2563EB] border-l border-[#DDE3EE] dark:border-[#323642]"
                          >
                            Solo
                          </button>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {GRAYS_REGIONS.map((reg) => (
                      <button
                        key={reg.id}
                        type="button"
                        onClick={() => handleSelectRegion(reg.id)}
                        className={`px-2.5 py-1 rounded-xl text-xs font-medium transition-colors ${
                          activeRegion === reg.id
                            ? "bg-[#2563EB] text-white"
                            : "bg-[#F1F5FA] dark:bg-[#232730] text-[#2A313D] dark:text-[#D5DAE3] hover:bg-[#E4ECF7]"
                        }`}
                      >
                        {reg.label}
                      </button>
                    ))}
                  </div>
                )}

                {/* Sub-row: Opacity Slider Tray */}
                {activeOpacitySys && (
                  <div className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-[#F4F7FC] dark:bg-[#181C24] border border-[#DCE5F2] dark:border-[#2C3442] text-xs">
                    <Sliders className="w-3.5 h-3.5 text-[#2563EB] dark:text-[#7BA8FA] shrink-0" />
                    <span className="font-semibold text-[#1D222B] dark:text-[#E5E9F0] capitalize">
                      {activeOpacitySys} Opacity:
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={systemOpacities[activeOpacitySys] ?? 100}
                      onChange={(e) =>
                        setSystemOpacity(activeOpacitySys, Number(e.target.value))
                      }
                      className="w-36 accent-[#2563EB] cursor-pointer"
                    />
                    <span className="font-mono tabular-nums text-[11px] w-8">
                      {systemOpacities[activeOpacitySys] ?? 100}%
                    </span>
                    <button
                      type="button"
                      onClick={() => setSystemOpacity(activeOpacitySys, 100)}
                      className="px-2 py-0.5 rounded-lg text-[10px] bg-white dark:bg-[#232730] border border-[#DDE3EE] dark:border-[#323642]"
                    >
                      Reset 100%
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveOpacitySys(null)}
                      className="p-1 rounded-lg hover:bg-[#E2E8F0] dark:hover:bg-[#2C3442] ml-auto"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {/* Row 2: Skin Ghost, X-Ray, Pulse, Pins, Explode, Slice */}
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <div className="inline-flex items-center p-0.5 rounded-lg bg-[#F5F7FA] dark:bg-[#20232B] border border-[#E2E7F0] dark:border-[#2E323D] text-[10.5px] font-semibold">
                      <span className="px-1.5 text-[#5A6270] dark:text-[#969EAE]">Skin:</span>
                      <button
                        type="button"
                        onClick={() => setSkinPresentation("off")}
                        className={`px-2 py-0.5 rounded-md transition-colors ${
                          !showSkinShell
                            ? "bg-white dark:bg-[#171920] text-[#1D222B] dark:text-[#E5E9F0] shadow-2xs"
                            : "text-[#5A6270] dark:text-[#969EAE]"
                        }`}
                      >
                        Off
                      </button>
                      <button
                        type="button"
                        onClick={() => setSkinPresentation("peel")}
                        title="Translucent skin peel (38%) showing deep muscles & neurovasculature"
                        className={`px-2 py-0.5 rounded-md transition-colors ${
                          showSkinShell && (systemOpacities.integumentary ?? 100) < 90
                            ? "bg-[#2563EB] text-white"
                            : "text-[#5A6270] dark:text-[#969EAE]"
                        }`}
                      >
                        Peel
                      </button>
                      <button
                        type="button"
                        onClick={() => setSkinPresentation("full")}
                        title="Realistic opaque surface skin (100%)"
                        className={`px-2 py-0.5 rounded-md transition-colors ${
                          showSkinShell && (systemOpacities.integumentary ?? 100) >= 90
                            ? "bg-[#2563EB] text-white"
                            : "text-[#5A6270] dark:text-[#969EAE]"
                        }`}
                      >
                        Full
                      </button>
                    </div>
                    <div className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#F5F7FA] dark:bg-[#20232B] border border-[#E2E7F0] dark:border-[#2E323D]">
                      {SKIN_TONE_PRESETS.map((tone) => (
                        <button
                          key={tone.id}
                          type="button"
                          onClick={() => handleSelectSkinTone(tone.id)}
                          title={`Skin tone: ${tone.label}`}
                          className={`w-3.5 h-3.5 rounded-full border transition-transform ${
                            skinToneId === tone.id
                              ? "scale-125 border-[#2563EB] ring-1 ring-[#2563EB]"
                              : "border-black/20 dark:border-white/20 hover:scale-110"
                          }`}
                          style={{ backgroundColor: tone.hex }}
                        />
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => setXrayFrame((v) => !v)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border ${
                        xrayFrame
                          ? "bg-[#E8F0FE] dark:bg-[#222D42] border-[#93B8FA] dark:border-[#395589] text-[#2563EB] dark:text-[#7BA8FA]"
                          : "bg-[#F5F7FA] dark:bg-[#20232B] border-[#E2E7F0] dark:border-[#2E323D] text-[#5A6270] dark:text-[#969EAE]"
                      }`}
                    >
                      X-Ray Frame
                    </button>
                    <button
                      type="button"
                      onClick={() => setCardiacPulse((v) => !v)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium border ${
                        cardiacPulse
                          ? "bg-rose-50 dark:bg-rose-950/35 border-rose-300 dark:border-rose-800/50 text-rose-700 dark:text-rose-300"
                          : "bg-[#F5F7FA] dark:bg-[#20232B] border-[#E2E7F0] dark:border-[#2E323D] text-[#5A6270] dark:text-[#969EAE]"
                      }`}
                    >
                      <Activity className="w-3 h-3" />
                      Pulse
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowPins((v) => !v)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium border ${
                        showPins
                          ? "bg-[#E8F0FE] dark:bg-[#222D42] border-[#93B8FA] dark:border-[#395589] text-[#2563EB] dark:text-[#7BA8FA]"
                          : "bg-[#F5F7FA] dark:bg-[#20232B] border-[#E2E7F0] dark:border-[#2E323D] text-[#5A6270] dark:text-[#969EAE]"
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
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium border ${
                          showPathology
                            ? "bg-rose-50 dark:bg-rose-950/40 border-rose-300 dark:border-rose-800/60 text-rose-700 dark:text-rose-300"
                            : "bg-[#F5F7FA] dark:bg-[#20232B] border-[#E2E7F0] dark:border-[#2E323D] text-[#5A6270] dark:text-[#969EAE]"
                        }`}
                      >
                        <ShieldAlert className="w-3 h-3" />
                        Pathology ({pathologyMeshCount})
                      </button>
                    )}

                    <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-[#F5F7FA] dark:bg-[#20232B] border border-[#E2E7F0] dark:border-[#2E323D] text-[10.5px] font-semibold">
                      <span className="px-1.5 text-[#5A6270] dark:text-[#969EAE]">Peel Layer:</span>
                      <button
                        type="button"
                        onClick={() => applyPeelLayer(Math.max(0, peelLayer - 1) as 0 | 1 | 2 | 3 | 4)}
                        disabled={peelLayer === 0}
                        title="Restore 1 anatomical layer outward"
                        className="px-1.5 py-0.5 rounded-md bg-white dark:bg-[#171920] text-[#1D222B] dark:text-[#E5E9F0] disabled:opacity-40"
                      >
                        −
                      </button>
                      {(
                        [
                          { lvl: 0, label: "Intact" },
                          { lvl: 1, label: "No Skin" },
                          { lvl: 2, label: "Muscle Ghost" },
                          { lvl: 3, label: "Deep Viscera" },
                          { lvl: 4, label: "Core" },
                        ] as const
                      ).map((step) => (
                        <button
                          key={step.lvl}
                          type="button"
                          onClick={() => applyPeelLayer(step.lvl)}
                          className={`px-1.5 py-0.5 rounded-md transition-colors ${
                            peelLayer === step.lvl
                              ? "bg-[#2563EB] text-white"
                              : "text-[#5A6270] dark:text-[#969EAE] hover:text-[#1D222B] dark:hover:text-white"
                          }`}
                        >
                          {step.label}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => applyPeelLayer(Math.min(4, peelLayer + 1) as 0 | 1 | 2 | 3 | 4)}
                        disabled={peelLayer === 4}
                        title="Peel 1 anatomical layer deeper"
                        className="px-1.5 py-0.5 rounded-md bg-white dark:bg-[#171920] text-[#1D222B] dark:text-[#E5E9F0] disabled:opacity-40"
                      >
                        +
                      </button>
                    </div>

                    <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-[#F5F7FA] dark:bg-[#20232B] border border-[#E2E7F0] dark:border-[#2E323D]">
                      <span className="text-[11px] font-medium text-[#4A505B] dark:text-[#B8BFCC]">
                        Explode
                      </span>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={explodeAmount}
                        onChange={(e) => setExplodeAmount(Number(e.target.value))}
                        className="w-20 accent-[#2563EB] cursor-pointer"
                      />
                      <span className="text-[10px] font-mono tabular-nums text-[#6B7280] w-7 text-right">
                        {explodeAmount}%
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {clipMode !== "off" && (
                      <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-[#E8F0FE] dark:bg-[#222D42] border border-[#93B8FA] dark:border-[#395589]">
                        <span className="text-[10px] font-semibold text-[#2563EB] dark:text-[#7BA8FA]">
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
                          className="w-20 accent-[#2563EB] cursor-pointer"
                        />
                      </div>
                    )}
                    <div className="flex items-center gap-1 p-0.5 rounded-xl bg-[#F1F5FA] dark:bg-[#13151B]">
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
                              ? "bg-white dark:bg-[#232732] text-[#2563EB] dark:text-[#7BA8FA] shadow-2xs"
                              : "text-[#5A6270] dark:text-[#969EAE]"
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
        />
      )}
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
