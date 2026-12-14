import * as THREE from "three";
import { GLTFLoader, type GLTF } from "three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";
import { FBXLoader } from "three/addons/loaders/FBXLoader.js";
import type { BodySystemId } from "../types";
import { STRUCTURE_CATALOG } from "../data/anatomyCatalog";

import {
  listCustomPacksFromIdb,
  type PackCategory,
} from "./modelPackOptimizer";

export type ConcreteSystemId = Exclude<BodySystemId, "all">;
export type BiologicalSex = "male" | "female";

export interface AnatomyPackEntry {
  id: string;
  label: string;
  url: string;
  systemHint?: ConcreteSystemId;
  sex?: BiologicalSex;
  sizeBytes?: number;
  category?: PackCategory;
}

export interface AnatomyManifest {
  version: string;
  attribution?: string;
  dracoDecoderPath?: string;
  packs: AnatomyPackEntry[];
}

export interface RigNormalizationTransform {
  scale: number;
  offset: THREE.Vector3;
}

export interface AnatomyLandmarks {
  bodyBox: THREE.Box3;
  headBox?: THREE.Box3;
  thoraxBox?: THREE.Box3;
  pelvisBox?: THREE.Box3;
  pubisBox?: THREE.Box3;
  sacrumBox?: THREE.Box3;
  bladderBox?: THREE.Box3;
  leftArmBox?: THREE.Box3;
  rightArmBox?: THREE.Box3;
  leftLegBox?: THREE.Box3;
  rightLegBox?: THREE.Box3;
}

export interface LoadedGlbAnatomy {
  packIds: string[];
  attribution?: string;
  systemGroups: Record<ConcreteSystemId, THREE.Group>;
  pathologyGroup: THREE.Group;
  femalePelvisGroup?: THREE.Group;
  skinGroup: THREE.Group;
  clickables: THREE.Mesh[];
  heartPulseMeshes: THREE.Mesh[];
  meshCount: number;
  pathologyCount: number;
  detectedSystems: ConcreteSystemId[];
  rigTransform?: RigNormalizationTransform;
  landmarks?: AnatomyLandmarks;
  disposables: Array<{ dispose: () => void }>;
}

const DB_NAME = "meridian-anatomy-glb-cache";
const DB_VERSION = 1;
const STORE_NAME = "glb_packs";
const DEFAULT_DRACO_PATH =
  "/draco/";

const JUNK_MESH_KEYWORDS = [
  "cross section",
  "crosssection",
  "plane",
  "slice",
  "gizmo",
  "ruler",
  "grid",
  "reference",
  "bounding",
  "arrow",
  "axis",
  "axes",
  "leader",
  "callout",
  "annotation",
];

function isZAnatomyAnnotationLine(rawName: string, geo?: THREE.BufferGeometry): boolean {
  const trimmed = (rawName || "").trim();
  // Filter corrupted placeholder nodes & Z-Anatomy 3D pointer/leader lines (.j, .i, .t)
  if (!trimmed || /^\?+$/i.test(trimmed) || /^\?x(\.[lr])?$/i.test(trimmed)) return true;
  if (/\.(j|i|t)(\.\d+)?$/i.test(trimmed)) return true;
  if (/(^|[_\-\s])(label|pointer|text|caption)([_\-\s.]|\d|$)/i.test(trimmed)) return true;
  // Backup check if a Three.js PropertyBinding-sanitized node name still lacks dots
  if (/_(bone|fossa|sulcus|process|line|crest|angle|margin|spine|tubercle|foramen|canal|groove|notch|surface|head|neck|body|base|shaft|muscle|artery|vein|nerve|ligament|tendon|joint|cartilage|rib|clavicle|scapula|humerus|radius|ulna|femur|tibia|fibula|pelvis|sacrum|vertebra|sinus|gland|lobe|duct)[jit]$/i.test(trimmed)) {
    return true;
  }

  if (geo) {
    const pos = geo.getAttribute("position");
    const vertCount = pos ? pos.count : 0;
    if (vertCount > 0 && vertCount <= 800) {
      if (!geo.boundingBox) geo.computeBoundingBox();
      if (geo.boundingBox) {
        const dx = geo.boundingBox.max.x - geo.boundingBox.min.x;
        const dy = geo.boundingBox.max.y - geo.boundingBox.min.y;
        const dz = geo.boundingBox.max.z - geo.boundingBox.min.z;
        const dims = [dx, dy, dz].sort((a, b) => a - b);
        // Ultra-thin horizontal ribbon / stick characteristic of baked pointer lines
        if (dims[0] < 0.0014 && dims[1] < 0.0045 && dims[2] > 0.015) {
          const lower = trimmed.toLowerCase();
          const looksAnatomical = /\b(nerve|arter|vein|ligament|tendon|rib|muscle|bone|duct|sinus|fascia|aponeurosis|pleura|cartilage|menisc)\b/.test(
            lower
          );
          if (!looksAnatomical) return true;
        }
      }
    }
  }
  return false;
}

function isJunkMesh(name: string, geo?: THREE.BufferGeometry): boolean {
  const lower = (name || "").toLowerCase();
  if (JUNK_MESH_KEYWORDS.some((kw) => lower.includes(kw))) return true;
  return isZAnatomyAnnotationLine(name, geo);
}

export type MuscleAttachmentType = "origin" | "insertion" | null;

function detectAttachmentType(rawName: string): MuscleAttachmentType {
  const trimmed = (rawName || "").trim();
  if (/\.(o\d*[lr])(\.\d+)?$/i.test(trimmed)) return "origin";
  if (/\.(e\d*[lr])(\.\d+)?$/i.test(trimmed)) return "insertion";
  if (/[_a-z](o\d+[lr])$/i.test(trimmed)) return "origin";
  if (/[_a-z](e\d+[lr])$/i.test(trimmed)) return "insertion";
  return null;
}

function openCacheDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: "key" });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function getCachedGlb(key: string): Promise<ArrayBuffer | null> {
  const db = await openCacheDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).get(key);
      req.onsuccess = () => {
        const val = req.result as { key: string; data: ArrayBuffer } | undefined;
        resolve(val?.data ?? null);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function putCachedGlb(key: string, data: ArrayBuffer): Promise<void> {
  const db = await openCacheDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).put({ key, data });
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function getOfflineAtlasCacheSummary(
  manifestUrl = "/models/manifest.json"
): Promise<{ cachedPacks: number; totalPacks: number; cachedBytes: number }> {
  const manifest = await fetchAnatomyManifest(manifestUrl);
  if (!manifest || !Array.isArray(manifest.packs)) {
    return { cachedPacks: 0, totalPacks: 0, cachedBytes: 0 };
  }
  let cachedPacks = 0;
  let cachedBytes = 0;
  for (const pack of manifest.packs) {
    const cacheKey = `${manifest.version}:${pack.id}:${pack.url}`;
    const idbBuf = await getCachedGlb(cacheKey);
    if (idbBuf && idbBuf.byteLength > 0) {
      cachedPacks++;
      cachedBytes += idbBuf.byteLength;
      continue;
    }
    if (typeof caches !== "undefined") {
      try {
        const cachedResp = await caches.match(pack.url);
        if (cachedResp?.ok) {
          cachedPacks++;
          cachedBytes += pack.sizeBytes || 0;
        }
      } catch {
        /* ignore cache probe errors */
      }
    }
  }
  return { cachedPacks, totalPacks: manifest.packs.length, cachedBytes };
}

export async function clearGlbModelCache(): Promise<void> {
  const db = await openCacheDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function getSystemCacheStatusMap(
  manifestUrl = "/models/manifest.json"
): Promise<Record<string, boolean>> {
  const manifest = await fetchAnatomyManifest(manifestUrl);
  if (!manifest || !Array.isArray(manifest.packs)) return {};
  const map: Record<string, boolean> = {};
  for (const pack of manifest.packs) {
    const cacheKey = `${manifest.version}:${pack.id}:${pack.url}`;
    const idbBuf = await getCachedGlb(cacheKey);
    let isCached = Boolean(idbBuf && idbBuf.byteLength > 0);
    if (!isCached && typeof caches !== "undefined") {
      try {
        const match = await caches.match(pack.url);
        if (match?.ok) isCached = true;
      } catch {
        /* ignore */
      }
    }
    if (pack.systemHint) {
      map[pack.systemHint] = isCached;
    }
    map[pack.id] = isCached;
  }
  return map;
}

export async function precacheAllGlbSystems(
  manifestUrl = "/models/manifest.json",
  onProgress?: (completed: number, total: number, label: string) => void
): Promise<{ success: boolean; cachedCount: number; errorCount: number }> {
  const manifest = await fetchAnatomyManifest(manifestUrl);
  if (!manifest || !Array.isArray(manifest.packs)) {
    return { success: false, cachedCount: 0, errorCount: 0 };
  }
  let cachedCount = 0;
  let errorCount = 0;
  for (let i = 0; i < manifest.packs.length; i++) {
    const pack = manifest.packs[i];
    onProgress?.(i, manifest.packs.length, pack.label || pack.id);
    const cacheKey = `${manifest.version}:${pack.id}:${pack.url}`;
    const existing = await getCachedGlb(cacheKey);
    if (existing && existing.byteLength > 0) {
      cachedCount++;
      continue;
    }
    try {
      const resp = await fetch(pack.url);
      if (resp.ok) {
        const buf = await resp.arrayBuffer();
        await putCachedGlb(cacheKey, buf);
        cachedCount++;
      } else {
        errorCount++;
      }
    } catch {
      errorCount++;
    }
  }
  onProgress?.(manifest.packs.length, manifest.packs.length, "All Systems Ready");
  return { success: errorCount === 0, cachedCount, errorCount };
}

export function cleanAnatomicalMeshName(rawName: string): string {
  let clean = (rawName || "Anatomical Structure")
    .replace(/^fma\d+[_:\-\s]*/i, "")
    .replace(/^(mesh|node|obj|part|geo)[_\-\s]+/i, "")
    .replace(/\(\s*\/\/[^)]*\)/g, "")
    .replace(/\/\/.*$/g, "")
    .replace(/\.\d{3}$/, "")
    .replace(/_primitive\d+$/i, "")
    .replace(/[*'’]+/g, "")
    .replace(/[_\-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  // Normalize lateralized endings before stripping outer brackets/punctuation
  let sideSuffix = "";
  if (/\.(o\d*l)$/i.test(clean)) {
    clean = clean.replace(/\.(o\d*l)$/i, "").trim();
    sideSuffix = " (Origin, Left)";
  } else if (/\.(o\d*r)$/i.test(clean)) {
    clean = clean.replace(/\.(o\d*r)$/i, "").trim();
    sideSuffix = " (Origin, Right)";
  } else if (/\.(e\d*l)$/i.test(clean)) {
    clean = clean.replace(/\.(e\d*l)$/i, "").trim();
    sideSuffix = " (Insertion, Left)";
  } else if (/\.(e\d*r)$/i.test(clean)) {
    clean = clean.replace(/\.(e\d*r)$/i, "").trim();
    sideSuffix = " (Insertion, Right)";
  } else if (/\.(l|left)$/i.test(clean)) {
    clean = clean.replace(/\.(l|left)$/i, "").trim();
    sideSuffix = " (Left)";
  } else if (/\.(r|right)$/i.test(clean)) {
    clean = clean.replace(/\.(r|right)$/i, "").trim();
    sideSuffix = " (Right)";
  } else {
    const inlineSide = clean.match(
      /\b(artery|arteria|vein|vena|nerve|muscle|bone|ligament|tendon|cartilage|gland|plexus|sinus|duct|valve|node|branch|tract|fascia|joint|fossa|foramen|process|tubercle|condyle|epicondyle|head|neck|shaft|body|lobe|capsule|sheath|wrist|ankle|hand|foot|bursa|bursae|retinaculum)([lr])$/i
    );
    if (inlineSide) {
      sideSuffix = inlineSide[2].toLowerCase() === "l" ? " (Left)" : " (Right)";
      clean = clean.slice(0, -1).trim();
    }
  }

  // Remove trailing stray dots/spaces left after stripping .l/.r (e.g. "...artery..l")
  clean = clean.replace(/[.]+$/g, "").trim();

  // Strip full outer wrapper parentheses or square brackets, e.g. "(Ulnar recurrent artery)" or "[Trochlear spine]"
  if (/^\[[^\]]+\]$/.test(clean)) {
    clean = clean.slice(1, -1).trim();
  }
  if (/^\([^()]+\)$/.test(clean)) {
    clean = clean.slice(1, -1).trim();
  }

  if (/\b(bursal|bursar)\b/i.test(clean)) {
    clean = clean
      .replace(/\bbursal\b/gi, "bursa (Left)")
      .replace(/\bbursar\b/gi, "bursa (Right)");
  }

  const formatted = clean
    .replace(/\s+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .replace(/\b(Of|The|And|In|To|For|With|On|At|By|From)\b/g, (w, _p, offset) =>
      offset === 0 ? w : w.toLowerCase()
    )
    .replace(/\b(Iii|Ii|Iv|Vi|Vii|Viii|Ix|Xi|Xii)\b/g, (r) => r.toUpperCase())
    .replace(/\b([BSM][IVX]+|[CTLS]\d+|M[1-4]|A[1-4]|P[1-4])\b/gi, (code) => code.toUpperCase());

  if (
    (sideSuffix === " (Left)" && /^Left\b/i.test(formatted)) ||
    (sideSuffix === " (Right)" && /^Right\b/i.test(formatted))
  ) {
    return formatted.trim();
  }

  return `${formatted}${sideSuffix}`.trim();
}

export function inferSystemHintFromFilename(
  fileName: string
): ConcreteSystemId | undefined {
  const lower = (fileName || "").toLowerCase();
  if (/lymph|immune|thymus|spleen/.test(lower)) return "lymphatic";
  if (/skin|integument|dermis|epiderm|mammary/.test(lower)) return "integumentary";
  if (/joint|skeletal|skeleton|bone|skull|spine|vertebra|ligament|cartilage/.test(lower)) return "skeletal";
  if (/musc|fascia|tendon/.test(lower)) return "muscular";
  if (/cardio|heart|vessel|vascular|arter|vein|angio/.test(lower)) return "cardiovascular";
  if (/nerv|neuro|brain|cranial|spinal/.test(lower)) return "nervous";
  if (/resp|lung|pulm|airway|trachea/.test(lower)) return "respiratory";
  if (/digest|gastro|viscer|abdom|liver|bowel/.test(lower)) return "digestive";
  if (/renal|urogen|urinar|reprod|pelv|kidney/.test(lower)) return "renal";
  return undefined;
}

export function inferSystemAndCatalogId(
  rawMeshName: string,
  ancestorNames: string[],
  systemHint?: ConcreteSystemId
): {
  system: ConcreteSystemId;
  structureId: string;
  isVesselOrNerve: boolean;
  isHeart: boolean;
} {
  const hay = `${rawMeshName} ${ancestorNames.join(" ")}`
    .toLowerCase()
    .replace(/[_\-.]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  // 1. Integumentary & Mammary
  if (/\b(mammary|breast|areola|nipple|lactiferous)\b/.test(hay)) {
    return {
      system: "integumentary",
      structureId: "mammary_glands",
      isVesselOrNerve: false,
      isHeart: false,
    };
  }

  const isBursa = /\b(bursa|bursal|bursar|bursae)\b/.test(hay);

  if (
    !isBursa &&
    /(\bskin\b|integument|epiderm|dermis|hypoderm|subcut|\bnail\b|ungual|hair follicle|sebaceous|sudoriferous|sweat gland|surface shell|body shell)/.test(
      hay
    )
  ) {
    return {
      system: "integumentary",
      structureId: "integument_layers",
      isVesselOrNerve: false,
      isHeart: false,
    };
  }

  // 2. Bursae (Muscular)
  if (isBursa) {
    if (/\b(bicipitoradial|olecranon|epicondyl|cubital)\b/.test(hay)) {
      return { system: "muscular", structureId: "biceps_forearm", isVesselOrNerve: false, isHeart: false };
    }
    if (
      /\b(anserine|patellar|prepatellar|infrapatellar|suprapatellar|trochanteric|calcaneal|malleolus|tibia|poplite|gastrocnemius|semimembranosus|biceps femoris|iliopectineal|iliacus|gluteal|sciatic|obturator|piriformis|sartorius|tibialis|quadriceps|femoral)\b/.test(
        hay
      )
    ) {
      return { system: "muscular", structureId: "quadriceps_hamstrings", isVesselOrNerve: false, isHeart: false };
    }
    return { system: "muscular", structureId: "pectoralis_deltoid", isVesselOrNerve: false, isHeart: false };
  }

  // 3. Lymphatic (exclude spleen arteries/veins and cerebellar tonsil)
  if (
    /\b(spleen|splenic)\b/.test(hay) &&
    !/\b(arter(?:y|ies|ia|iae)|vein|vena|venae|venous)\b/.test(hay)
  ) {
    return { system: "lymphatic", structureId: "spleen_lymphoid", isVesselOrNerve: false, isHeart: false };
  }

  const isCardiacPacemakerNode = /\b(sa|av|sinuatrial|sinoatrial|atrioventricular)\s+node\b/.test(hay);
  const isCerebellarTonsil = /\btonsil of cerebellum\b/.test(hay);
  if (
    !isCardiacPacemakerNode &&
    !isCerebellarTonsil &&
    (/\b(lymph|thoracic duct|cisterna chyli|thymus|tonsil|adenoid|peyer|waldeyer|chyle|lymphoid)\b/.test(hay) ||
      (/\bnode(s)?\b/.test(hay) && systemHint === "cardiovascular"))
  ) {
    return {
      system: "lymphatic",
      structureId: "thoracic_duct_lymphatics",
      isVesselOrNerve: true,
      isHeart: false,
    };
  }

  // 4. Explicit Cardiac Papillary Muscles, Chordae & Valves BEFORE Muscular & Nervous traps
  if (
    /\b(papillary muscle|chordae tendineae|tricuspid valve|mitral valve|bicuspid valve|aortic valve|pulmonary valve|trabeculae carneae|pectinate muscle)\b/.test(
      hay
    )
  ) {
    return { system: "cardiovascular", structureId: "cardiac_valves", isVesselOrNerve: false, isHeart: true };
  }

  // 5. Explicit Nervous exceptions BEFORE cardiovascular/muscular/skeletal/renal traps:
  // Cerebral ventricles (Lateral/Third/Fourth ventricle), Central canal, Cerebellar tonsil, Lunate sulcus, Eyeball suspensory ligament, Nerves
  if (
    /\b(lateral ventricle|third ventricle|fourth ventricle|cerebral aqueduct|central canal|tonsil of cerebellum|lunate sulcus)\b/.test(
      hay
    )
  ) {
    return {
      system: "nervous",
      structureId: /\b(tonsil|cerebell)\b/.test(hay) ? "cerebellum" : "cerebrum",
      isVesselOrNerve: false,
      isHeart: false,
    };
  }
  if (/\bsuspensory ligament of eyeball\b|\beyeball\b/.test(hay)) {
    return { system: "nervous", structureId: "cerebrum", isVesselOrNerve: false, isHeart: false };
  }
  if (/\b(nerve|nerves|ganglion|ganglia|plexus)\b/.test(hay) && !/\bvenous plexus\b/.test(hay)) {
    if (/\b(brachial plexus|median nerve|ulnar nerve|radial nerve|axillary nerve|musculocutaneous)\b/.test(hay)) {
      return { system: "nervous", structureId: "brachial_plexus", isVesselOrNerve: true, isHeart: false };
    }
    if (/\b(sciatic|tibial nerve|fibular nerve|peroneal|pudendal|femoral nerve|obturator nerve|lumbosacral)\b/.test(hay)) {
      return { system: "nervous", structureId: "sciatic_nerve", isVesselOrNerve: true, isHeart: false };
    }
    return { system: "nervous", structureId: "brainstem_cord", isVesselOrNerve: true, isHeart: false };
  }

  // 6. Explicit Vascular Structures BEFORE reproductive / brain-lobe / skeletal / muscular keyword collisions
  // (e.g., Testicular artery/vein, Dorsal artery of penis, Temporal artery, Occipital vein/sinus, Phrenic artery/vein, Pudendal artery/vein)
  const hayIsExplicitVessel =
    /\b(arter(?:y|ies|ia|iae)|vein|veins|vena|venae|venous|venule|aort(?:a|ic)?|arteriol|vena cava|saphenous|jugular|azygos|hemiazygos|coronary sinus|sagittal sinus|transverse sinus|sigmoid sinus|cavernous sinus|petrosal sinus|straight sinus|occipital sinus|intercavernous sinus|pampiniform|basilic|cephalic|median cubital|portal vein|palmar arch|plantar arch)\b/.test(
      hay
    ) ||
    (systemHint === "cardiovascular" && /\b(branch|branches|trunk|anastomosis)\b/.test(hay));

  if (hayIsExplicitVessel) {
    const isVein =
      /(vein|vena|venae|venous|venule|vena cava|saphenous|jugular|azygos|hemiazygos|coronary sinus|sagittal sinus|transverse sinus|sigmoid sinus|cavernous sinus|petrosal sinus|straight sinus|occipital sinus|intercavernous sinus|pampiniform|basilic|cephalic|median cubital|portal)/i.test(
        hay
      ) && !/(arter(y|ies|ia|iae)|aort|arteriol|carotid sinus|aortic sinus)/i.test(hay);

    if (/\bintercostal\b/.test(hay)) {
      return { system: "cardiovascular", structureId: "intercostal_van", isVesselOrNerve: true, isHeart: false };
    }
    if (/\b(femoral|saphenous|popliteal|tibial|iliac|dorsalis pedis)\b/.test(hay)) {
      return { system: "cardiovascular", structureId: "femoral_triangle", isVesselOrNerve: true, isHeart: false };
    }
    if (/\b(coronary)\b/.test(hay)) {
      return { system: "cardiovascular", structureId: "heart", isVesselOrNerve: true, isHeart: false };
    }
    return {
      system: "cardiovascular",
      structureId: isVein ? "vena_cava" : "aorta",
      isVesselOrNerve: true,
      isHeart: false,
    };
  }

  // 7. Explicit Male Reproductive (catches Ejaculatory duct even if packaged in digestive.glb; vessels already handled above)
  if (
    /\b(testis|testes|testicle|prostate|prostatic|penis|penile|scrotum|seminal|vas deferens|ductus deferens|ejaculatory duct|epididym|spermatic cord)\b/.test(
      hay
    )
  ) {
    return { system: "renal", structureId: "male_reproductive", isVesselOrNerve: false, isHeart: false };
  }

  // 8. Explicit Renal Pelvis & Calyces BEFORE Skeletal "pelvis" check
  if (/\b(renal pelvis|renal calyx|renal calyces|major calyx|minor calyx)\b/.test(hay)) {
    return { system: "renal", structureId: "kidneys", isVesselOrNerve: false, isHeart: false };
  }

  // 9. Laryngeal cartilages & Airway (exclude intrinsic laryngeal muscles & Hyoid bone!)
  if (
    !/\b(muscle|muscles)\b/.test(hay) &&
    /\b(trachea|larynx|bronch|carina|thyroid cartilage|cricoid cartilage|arytenoid cartilage|corniculate cartilage|cuneiform cartilage|epiglottis|thyroid gland|parathyroid gland)\b/.test(
      hay
    )
  ) {
    return { system: "respiratory", structureId: "trachea", isVesselOrNerve: false, isHeart: false };
  }

  // 10. Explicit Skeletal Bones, Cranial Bones, Foot Phalanges, Sesamoids, Joints, Membranes & Ligaments
  // Prevents "Temporal bone", "Frontal bone", "Occipital bone", "Parietal bone", "Hyoid bone", "Oblique cord",
  // "Proximal phalanx of first finger of foot", "Plantar ... ligament", "Obturator membrane" from moving to nervous/muscular!
  const isReproductiveLigament = /\b(broad ligament|round ligament|uterosacral|ovarian ligament|suspensory ligament)\b/.test(hay);
  const isHepaticLigament = /\b(falciform|coronary ligament of liver|triangular ligament|venosum|teres hepatis)\b/.test(hay);
  const isExplicitSkeletal =
    /\b(bone|bones|cranium|skull|mandible|maxilla|zygoma|orbit|vertebra|sacrum|coccyx|rib|ribs|sternum|manubrium|xiphoid|pelvis|ilium|ischium|pubis|clavicle|scapula|humerus|radius|ulna|scaphoid|lunate|carpal|metacarpal|femur|patella|tibia|fibula|calcaneus|talus|tarsal|metatarsal|phalanx|phalanges|sesamoid|hyoid|tooth|teeth|meniscus|meniscotibial|articular capsule|oblique cord|obturator membrane|fat pad|zona orbicularis|intercostal membrane|thyrohyoid ligament)\b/.test(
      hay
    ) ||
    (!isReproductiveLigament &&
      !isHepaticLigament &&
      systemHint === "skeletal" &&
      /\b(ligament|ligaments|capsule|capsules|membrane|cartilage|symphysis|joint|disc|labrum|synovial)\b/.test(hay));

  if (isExplicitSkeletal) {
    if (/\b(humerus|radius|ulna|scaphoid|lunate|carpal|metacarpal|clavicle|scapula|oblique cord)\b/.test(hay)) {
      return { system: "skeletal", structureId: "upper_limb_bones", isVesselOrNerve: false, isHeart: false };
    }
    if (
      /\b(femur|patella|infrapatellar|tibia|fibula|calcaneus|talus|tarsal|metatarsal|meniscus|meniscotibial|popliteal|plantar|foot|zona orbicularis)\b/.test(
        hay
      )
    ) {
      return { system: "skeletal", structureId: "lower_limb_bones", isVesselOrNerve: false, isHeart: false };
    }
    return { system: "skeletal", structureId: "skeleton", isVesselOrNerve: false, isHeart: false };
  }

  // 11. Explicit Muscles, Fascia & Tendons (guards Brachial fascia, Temporal fascia, Scapular spinal part of deltoid, Intrinsic laryngeal muscles)
  if (
    systemHint === "muscular" ||
    (/\b(muscle|fascia|tendon|aponeurosis|retinaculum)\b/.test(hay) &&
      !/\b(diaphragm|diaphragmatic|levator ani|coccygeus|pelvic floor)\b/.test(hay))
  ) {
    if (/\b(inguinal ligament|transverse metacarpal ligament)\b/.test(hay)) {
      return { system: "skeletal", structureId: /\bmetacarpal\b/.test(hay) ? "upper_limb_bones" : "skeleton", isVesselOrNerve: false, isHeart: false };
    }
    if (/\btransverse metatarsal ligament\b/.test(hay)) {
      return { system: "skeletal", structureId: "lower_limb_bones", isVesselOrNerve: false, isHeart: false };
    }
    if (/\b(coccygeus|tendinous arch of levator ani)\b/.test(hay)) {
      return { system: "renal", structureId: "pelvic_floor", isVesselOrNerve: false, isHeart: false };
    }
    if (
      /\b(biceps brachii|triceps brachii|brachialis|brachioradialis|brachial fascia|pronator|flexor carpi|extensor carpi|extensor indicis|extensor digiti minimi|abductor pollicis|extensor pollicis|flexor pollicis|opponens pollicis|opponens digiti minimi|abductor digiti minimi of hand|palmaris|thenar|hypothenar|coracobrachialis|anconeus|supinator|antebrachial|retinaculum of wrist|palmar aponeurosis|palmar interossei|dorsal fascia of hand|lumbrical muscles of hand|dorsal interossei muscles of hand|flexor digitorum superficialis|flexor digitorum profundus|extensor digitorum)\b/.test(
        hay
      ) &&
      !/\b(foot|hallucis)\b/.test(hay)
    ) {
      return { system: "muscular", structureId: "biceps_forearm", isVesselOrNerve: false, isHeart: false };
    }
    if (
      /\b(quadriceps|rectus femoris|vastus|hamstring|biceps femoris|semitendinosus|semimembranosus|gluteus|sartorius|gracilis|adductor|gastrocnemius|soleus|tibialis|fibularis|peroneus|piriformis|achilles|calcaneal tendon|iliopsoas|psoas|iliacus|pectineus|tensor fasciae latae|iliotibial|popliteus|plantaris|quadratus femoris|gemellus|obturator|extensor hallucis|extensor digitorum longus|extensor digitorum brevis|flexor hallucis|flexor digitorum longus|flexor digitorum brevis|abductor hallucis|abductor digiti minimi of foot|quadratus plantae|plantar|crural fascia|fascia lata|foot)\b/.test(
        hay
      )
    ) {
      return { system: "muscular", structureId: "quadriceps_hamstrings", isVesselOrNerve: false, isHeart: false };
    }
    return { system: "muscular", structureId: "pectoralis_deltoid", isVesselOrNerve: false, isHeart: false };
  }

  // 12. Direct Catalog Match
  for (const key of Object.keys(STRUCTURE_CATALOG)) {
    if (hay.includes(key.replace(/_/g, " ")) || hay.includes(key)) {
      const meta = STRUCTURE_CATALOG[key];
      return {
        system: meta.system,
        structureId: key,
        isVesselOrNerve:
          meta.system === "cardiovascular" ||
          meta.system === "nervous" ||
          meta.system === "lymphatic",
        isHeart: key === "heart",
      };
    }
  }

  // 13. Brain & Cranial Neuroendocrine (Pituitary, Pineal)
  if (
    /\b(cerebr|cortex|frontal|parietal|temporal|occipital|hippocamp|thalam|basal ganglia|corpus callosum|gyrus|sulcus|adenohypophysis|neurohypophysis|hypophysis|pituitary|pineal gland)\b/.test(
      hay
    )
  ) {
    return { system: "nervous", structureId: "cerebrum", isVesselOrNerve: false, isHeart: false };
  }
  if (/\b(cerebell|vermis|folia)\b/.test(hay)) {
    return { system: "nervous", structureId: "cerebellum", isVesselOrNerve: false, isHeart: false };
  }
  if (/\b(willis|dural|mening|falx|tentorium)\b/.test(hay)) {
    return { system: "nervous", structureId: "circle_of_willis", isVesselOrNerve: true, isHeart: false };
  }
  if (/\b(brainstem|pons|medulla|midbrain|spinal|cord|vagus|phrenic|cranial|gangli|sympathetic)\b/.test(hay)) {
    return { system: "nervous", structureId: "brainstem_cord", isVesselOrNerve: true, isHeart: false };
  }

  // 14. Heart & Valves
  if (/\b(valve|leaflet|cusp|mitral|tricuspid|aortic valve|pulmonary valve|sa node|av node|purkinje|bundle of his)\b/.test(hay)) {
    return { system: "cardiovascular", structureId: "cardiac_valves", isVesselOrNerve: false, isHeart: true };
  }
  if (/\b(heart|myocard|atrium|ventricle|pericard|coronary|auricle)\b/.test(hay)) {
    return { system: "cardiovascular", structureId: "heart", isVesselOrNerve: false, isHeart: !/\bcoronary\b/.test(hay) };
  }

  // 13. Respiratory
  if (/\b(diaphragm|diaphragmatic)\b/.test(hay)) {
    return { system: "respiratory", structureId: "diaphragm", isVesselOrNerve: false, isHeart: false };
  }
  if (/\b(lung|pleura|lobe|lingula|alveol)\b/.test(hay)) {
    return { system: "respiratory", structureId: "lungs", isVesselOrNerve: false, isHeart: false };
  }

  // 14. Digestive
  if (/\b(portal|bile duct|hepatic duct|cystic duct|choledoch)\b/.test(hay)) {
    return { system: "digestive", structureId: "portal_triad", isVesselOrNerve: true, isHeart: false };
  }
  if (/\b(liver|hepat|gallbladder|falciform)\b/.test(hay)) {
    return { system: "digestive", structureId: "liver_gallbladder", isVesselOrNerve: false, isHeart: false };
  }
  if (/\b(colon|cecum|caecum|appendix|ileum|jejunum|intestin|rectum|sigmoid|duoden|bowel)\b/.test(hay)) {
    return { system: "digestive", structureId: "intestines", isVesselOrNerve: false, isHeart: false };
  }
  if (/\b(stomach|esophag|oesophag|pancrea|gastric|pylor)\b/.test(hay)) {
    return { system: "digestive", structureId: "stomach", isVesselOrNerve: false, isHeart: false };
  }

  // 15. Renal & Reproductive
  if (/\b(kidney|renal|adrenal|suprarenal|nephr|calyx|calyces)\b/.test(hay)) {
    return { system: "renal", structureId: "kidneys", isVesselOrNerve: false, isHeart: false };
  }
  if (/\b(ureter|bladder|urethra|detrusor|trigone)\b/.test(hay)) {
    return { system: "renal", structureId: "ureters_bladder", isVesselOrNerve: false, isHeart: false };
  }
  if (/\b(mons pubis|labia majora|labia minora|labium|clitor|prepuce|vestibul|bartholin|introitus|fourchette|vulva|perineal body)\b/.test(hay)) {
    return { system: "renal", structureId: "female_external_genitalia", isVesselOrNerve: false, isHeart: false };
  }
  if (/\b(uterus|uterine|ovary|ovaries|ovarian|fallopian|salpinx|cervix|vagina|vaginal|broad ligament|round ligament|uterosacral|suspensory ligament)\b/.test(hay)) {
    return { system: "renal", structureId: "female_reproductive", isVesselOrNerve: false, isHeart: false };
  }
  if (/\b(levator ani|pelvic floor|perine|coccygeus)\b/.test(hay)) {
    return { system: "renal", structureId: "pelvic_floor", isVesselOrNerve: false, isHeart: false };
  }

  const fallbackSys: ConcreteSystemId = systemHint || "skeletal";
  const fallbackStruct =
    Object.values(STRUCTURE_CATALOG).find((s) => s.system === fallbackSys)?.id ||
    "skeleton";
  return {
    system: fallbackSys,
    structureId: fallbackStruct,
    isVesselOrNerve:
      fallbackSys === "cardiovascular" || fallbackSys === "nervous" || fallbackSys === "lymphatic",
    isHeart: false,
  };
}

const PATHOLOGY_NAME_PATTERN =
  /\b(pathol|tumor|tumour|carcinoma|adenoma|metasta|sarcoma|lymphoma|lesion|nodule|mass|polyp|aneurysm|thromb|embol|infarct|ischemi|ischaemi|necrosis|fracture|hernia|stenosis|stricture|ulcer|abscess|cyst|fibrosis|cirrhosis|hemorrhag|haemorrhag|hematom|haematom|calcific|plaque|effusion)\b/i;

function createRichZAnatomyMaterial(
  system: ConcreteSystemId,
  rawName: string,
  ancestors: string[],
  attachmentType: MuscleAttachmentType,
  srcMat?: THREE.Material,
  isPathology = false
): THREE.MeshStandardMaterial {
  const lower = `${rawName} ${ancestors.join(" ")}`.toLowerCase();

  if (isPathology) {
    const isHemorrhage = /\b(hemorrhag|haemorrhag|hematom|haematom|aneurysm|thromb|infarct)\b/.test(
      lower
    );
    const isCystOrEffusion = /\b(cyst|effusion|abscess|oedema|edema)\b/.test(lower);
    const isCalcifOrFracture = /\b(calcif|plaque|fracture|fibrosis)\b/.test(lower);
    return new THREE.MeshStandardMaterial({
      color: isHemorrhage
        ? 0xbe123c
        : isCystOrEffusion
        ? 0xd97706
        : isCalcifOrFracture
        ? 0xfbbf24
        : 0xe11d48,
      emissive: new THREE.Color(isCystOrEffusion ? 0x78350f : 0x881337),
      emissiveIntensity: 0.22,
      roughness: 0.34,
      metalness: 0.08,
    });
  }

  // Preserve valid textured materials if a user uploads custom textured GLBs/FBXs
  if (srcMat && "map" in srcMat && (srcMat as THREE.MeshStandardMaterial).map) {
    const mapTex = (srcMat as THREE.MeshStandardMaterial).map;
    const img = mapTex?.image as
      | { width?: number; naturalWidth?: number }
      | undefined;
    const hasValidImage =
      Boolean(img) &&
      ((img?.width ?? 0) > 0 || (img?.naturalWidth ?? 0) > 0);
    if (mapTex && hasValidImage) {
      const safeTex = mapTex.clone();
      safeTex.needsUpdate = true;
      return new THREE.MeshStandardMaterial({
        map: safeTex,
        roughness: 0.48,
        metalness: 0.04,
      });
    }
  }

  // Z-Anatomy bone muscle-attachment patches (.ol/.or = Origin, .el/.er = Insertion)
  if (attachmentType === "origin") {
    return new THREE.MeshStandardMaterial({
      color: 0xd62839,
      roughness: 0.42,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
  }
  if (attachmentType === "insertion") {
    return new THREE.MeshStandardMaterial({
      color: 0x1d63dc,
      roughness: 0.42,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
  }

  if (system === "integumentary") {
    const isNail = /\b(nail|ungual)\b/.test(lower);
    const isMammary = /\b(mammary|breast|areola|nipple)\b/.test(lower);
    return new THREE.MeshStandardMaterial({
      color: isNail ? 0xefe5dc : isMammary ? 0xcf816c : 0xdca082,
      roughness: isNail ? 0.25 : 0.46,
      metalness: 0.02,
      transparent: true,
      opacity: 0.94,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
  }

  if (system === "lymphatic") {
    if (/\b(spleen|splenic)\b/.test(lower)) {
      return new THREE.MeshStandardMaterial({
        color: 0x742470,
        roughness: 0.3,
        metalness: 0.05,
      });
    }
    const isThymus = /\b(thymus|tonsil|adenoid)\b/.test(lower);
    return new THREE.MeshStandardMaterial({
      color: isThymus ? 0x2bbf66 : 0x1fa855,
      roughness: isThymus ? 0.36 : 0.3,
      metalness: 0.06,
    });
  }

  if (system === "skeletal") {
    if (/\b(tooth|teeth|incisor|canine|premolar|molar|enamel|crown)\b/.test(lower)) {
      return new THREE.MeshStandardMaterial({
        color: 0xf0ebe0,
        roughness: 0.24,
        metalness: 0.05,
      });
    }
    if (/\b(cartilage|disc|menisc|labrum|symphysis|xiphoid)\b/.test(lower)) {
      return new THREE.MeshStandardMaterial({
        color: 0x5c9bd6,
        roughness: 0.28,
        metalness: 0.06,
        transparent: true,
        opacity: 0.9,
      });
    }
    if (/\b(ligament|capsule|membrane|aponeurosis|retinacul|fascia|bursa)\b/.test(lower)) {
      return new THREE.MeshStandardMaterial({
        color: 0xc8b48a,
        roughness: 0.5,
        metalness: 0.02,
      });
    }
    // Warm sculpted cortical ivory so sutures, fossae & ridges pop cleanly on BOTH light and dark backgrounds
    return new THREE.MeshStandardMaterial({
      color: 0xd9ccb0,
      roughness: 0.56,
      metalness: 0.04,
    });
  }

  if (system === "muscular") {
    const isTendon = /\b(tendon|aponeurosis|fascia|retinaculum|linea alba|raphe|band|sheath|septum)\b/.test(
      lower
    );
    return new THREE.MeshStandardMaterial({
      color: isTendon ? 0xe4dac2 : 0xb8242c,
      roughness: isTendon ? 0.34 : 0.44,
      metalness: 0.04,
    });
  }

  if (system === "cardiovascular") {
    const isCardiacPacemaker = /\b(sa|av|sinuatrial|sinoatrial|atrioventricular)\s+node\b/.test(lower);
    const isLymph =
      !isCardiacPacemaker &&
      /\b(lymph|thoracic duct|cisterna chyli|node|nodes|thymus|tonsil)\b/.test(lower);
    if (isLymph) {
      return new THREE.MeshStandardMaterial({
        color: 0x1fa855,
        roughness: 0.32,
        metalness: 0.06,
      });
    }
    const isPericardOrValve = /\b(pericard|chordae|papillary|septum|valve|leaflet|cusp)\b/.test(lower);
    if (isPericardOrValve) {
      return new THREE.MeshStandardMaterial({
        color: 0xdcb89a,
        roughness: 0.36,
        metalness: 0.04,
      });
    }
    const normRaw = rawName
      .toLowerCase()
      .replace(/[_\-.]+/g, " ")
      .replace(
        /\b(artery|arteria|vein|vena|venae|sinus|trunk|branch|plexus)([lr])\b/gi,
        "$1 $2"
      )
      .trim();
    const normAll = `${normRaw} ${ancestors
      .join(" ")
      .toLowerCase()
      .replace(/[_\-.]+/g, " ")}`;

    const isExplicitArtery =
      /(arter(y|ies|ia|iae)|aort(a|ic)?|arteriol|carotid sinus|aortic sinus|truncus|trunk)/i.test(
        normRaw
      ) || /^(a|aa)\s|\s(a|aa)\s/i.test(normRaw);

    const isExplicitVein =
      /(vein|vena|venae|venous|venule|cava|saphenous|jugular|azygos|hemiazygos|coronary sinus|sagittal sinus|transverse sinus|sigmoid sinus|cavernous sinus|petrosal sinus|straight sinus|occipital sinus|intercavernous sinus|pampiniform|basilic|cephalic|median cubital|great cardiac|middle cardiac|small cardiac|anterior cardiac|portal)/i.test(
        normRaw
      ) || /^(v|vv)\s|\s(v|vv)\s/i.test(normRaw);

    const isVein =
      isExplicitVein ||
      (!isExplicitArtery &&
        /(vein|vena|venae|venous|cava|saphenous|jugular|azygos|portal)/i.test(
          normAll
        ) &&
        !/(arter(y|ies|ia|iae)|aort)/i.test(normAll));

    if (isVein) {
      return new THREE.MeshStandardMaterial({
        color: 0x1456db, // Rich Royal Blue for all Veins
        roughness: 0.36,
        metalness: 0.02,
      });
    }
    const isCoronaryArtery =
      /(coronary artery|interventricular branch|circumflex branch|marginal branch)/i.test(
        normRaw
      );
    const isHeartChamber =
      !isCoronaryArtery &&
      !isExplicitArtery &&
      /(heart|myocard|atrium|ventricle|auricle)/i.test(normRaw);
    return new THREE.MeshStandardMaterial({
      color: isHeartChamber ? 0x9e1826 : 0xd41724, // Deep Crimson for Heart & Red for Arteries
      roughness: isHeartChamber ? 0.36 : 0.34,
      metalness: 0.02,
    });
  }

  if (system === "nervous") {
    const isMeninges = /\b(dura|mening|falx|tentorium|arachnoid|pia|sinus)\b/.test(lower);
    if (isMeninges) {
      return new THREE.MeshStandardMaterial({
        color: 0x7da4cc,
        roughness: 0.34,
        metalness: 0.05,
        transparent: true,
        opacity: 0.82,
      });
    }
    const isCerebellum = /\b(cerebell|vermis|folia)\b/.test(lower);
    if (isCerebellum) {
      return new THREE.MeshStandardMaterial({
        color: 0xc26576,
        roughness: 0.44,
        metalness: 0.03,
      });
    }
    const isBrain = /\b(cerebr|cortex|gyrus|sulcus|frontal|parietal|temporal|occipital|hippocamp|thalam|amygdal|caudate|putamen|corpus callosum|hemisphere)\b/.test(
      lower
    );
    if (isBrain) {
      return new THREE.MeshStandardMaterial({
        color: 0xd47d8c,
        roughness: 0.4,
        metalness: 0.03,
      });
    }
    // Rich golden neural amber-yellow (high visibility on light & dark studios)
    return new THREE.MeshStandardMaterial({
      color: 0xe3a80b,
      roughness: 0.3,
      metalness: 0.08,
    });
  }

  if (system === "respiratory") {
    if (/\b(diaphragm)\b/.test(lower)) {
      return new THREE.MeshStandardMaterial({
        color: 0xb6323a,
        roughness: 0.44,
        metalness: 0.04,
      });
    }
    if (/\b(trachea|bronch|larynx|cartilage|hyoid|cricoid|thyroid cartilage|epiglottis)\b/.test(lower)) {
      return new THREE.MeshStandardMaterial({
        color: 0x5aa3db,
        roughness: 0.3,
        metalness: 0.05,
      });
    }
    return new THREE.MeshStandardMaterial({
      color: 0xd65b73,
      roughness: 0.38,
      metalness: 0.04,
    });
  }

  if (system === "digestive") {
    const color = /\b(liver|hepat|falciform)\b/.test(lower)
      ? 0x7c1d22
      : /\b(gallbladder|cystic duct|bile duct|choledoch|biliary)\b/.test(lower)
      ? 0x13854c
      : /\b(spleen|splenic)\b/.test(lower)
      ? 0x6c2468
      : /\b(pancrea)\b/.test(lower)
      ? 0xd69a24
      : /\b(oment|mesent|peritone)\b/.test(lower)
      ? 0xd6b042
      : /\b(stomach|gastric|esophag|oesophag|pylor)\b/.test(lower)
      ? 0xc85240
      : 0xca6c58;
    return new THREE.MeshStandardMaterial({
      color,
      roughness: 0.34,
      metalness: 0.04,
    });
  }

  // Renal & Pelvic/Reproductive
  const isFemaleGen = /\b(uterus|uterine|ovary|ovarian|vagina|fallopian|cervix|clitor|vestibular|bartholin|labia|labium|vulva|prepuce|introitus|mons pubis)\b/.test(lower);
  const isAdrenal = /\b(adrenal|suprarenal)\b/.test(lower);
  const isPelvicMuscle = /\b(levator ani|pelvic floor|coccygeus|sphincter|perineal body)\b/.test(lower);
  const color = isFemaleGen
    ? /\b(ovary|ovarian)\b/.test(lower)
      ? 0xf4dce2
      : /\b(labia minora|prepuce|clitor|vestibular|introitus)\b/.test(lower)
      ? 0xc65373
      : /\b(labia majora|mons pubis)\b/.test(lower)
      ? 0xdda480
      : 0xc94263
    : isAdrenal
    ? 0xdf9416
    : isPelvicMuscle
    ? 0xb62e38
    : /\b(ureter|bladder|urethra)\b/.test(lower)
    ? 0xd46a3a
    : 0x8f202a;
  return new THREE.MeshStandardMaterial({
    color,
    roughness: 0.3,
    metalness: 0.05,
  });
}

function expandBoxWithCleanMeshes(roots: THREE.Object3D[], outBox: THREE.Box3): void {
  const meshBox = new THREE.Box3();
  roots.forEach((r) => {
    r.updateMatrixWorld(true);
    r.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.geometry && !isJunkMesh(obj.name, obj.geometry)) {
        if (!obj.geometry.boundingBox) obj.geometry.computeBoundingBox();
        if (obj.geometry.boundingBox) {
          meshBox.copy(obj.geometry.boundingBox).applyMatrix4(obj.matrixWorld);
          outBox.union(meshBox);
        }
      }
    });
  });
  if (outBox.isEmpty()) {
    roots.forEach((r) => outBox.expandByObject(r));
  }
}

function normalizeModelRootToStandingRig(
  roots: THREE.Object3D[],
  existingTransform?: RigNormalizationTransform
): RigNormalizationTransform | undefined {
  const box = new THREE.Box3();
  expandBoxWithCleanMeshes(roots, box);
  if (box.isEmpty()) return existingTransform;

  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  // Unity/Blender FBX exports like *100.fbx often use centimeter / 100x scale
  const initialMaxSpan = Math.max(size.y, size.x, size.z, 0.001);
  if (initialMaxSpan > 15) {
    roots.forEach((r) => {
      r.scale.multiplyScalar(0.01);
      r.updateMatrixWorld(true);
    });
    box.makeEmpty();
    expandBoxWithCleanMeshes(roots, box);
    box.getSize(size);
    box.getCenter(center);
  }

  const fitsZAnatomyMetricSpace =
    existingTransform &&
    box.min.y > -0.45 &&
    box.max.y < 2.35 &&
    Math.abs(center.x) < 1.25 &&
    Math.abs(center.z) < 1.25;

  if (fitsZAnatomyMetricSpace && existingTransform) {
    roots.forEach((r) => {
      r.scale.multiplyScalar(existingTransform.scale);
      r.updateMatrixWorld(true);
      r.position.add(existingTransform.offset);
      r.updateMatrixWorld(true);
    });
    return existingTransform;
  }

  const maxSpan = Math.max(size.y, size.x, size.z, 0.001);
  const targetHeight = size.y >= size.x * 1.1 ? 4.0 : 2.6;
  const scale = targetHeight / maxSpan;

  roots.forEach((r) => {
    r.scale.multiplyScalar(scale);
    r.updateMatrixWorld(true);
  });

  const scaledBox = new THREE.Box3();
  expandBoxWithCleanMeshes(roots, scaledBox);
  const scaledCenter = new THREE.Vector3();
  scaledBox.getCenter(scaledCenter);

  const offset = new THREE.Vector3(
    -scaledCenter.x,
    -1.65 - scaledBox.min.y,
    -scaledCenter.z
  );

  roots.forEach((r) => {
    r.position.add(offset);
    r.updateMatrixWorld(true);
  });

  return { scale, offset };
}

function collectAncestorNames(obj: THREE.Object3D): string[] {
  const names: string[] = [];
  let cur = obj.parent;
  while (cur) {
    if (cur.name) names.push(cur.name);
    cur = cur.parent;
  }
  return names;
}

export async function fetchAnatomyManifest(
  manifestUrl = "/models/manifest.json"
): Promise<AnatomyManifest | null> {
  const parseManifestResp = async (resp: Response | null | undefined) => {
    if (!resp || !resp.ok) return null;
    const ct = resp.headers.get("content-type") || "";
    if (!ct.includes("json")) return null;
    const data = (await resp.json()) as AnatomyManifest;
    if (!data || !Array.isArray(data.packs) || data.packs.length === 0) {
      return null;
    }
    return data;
  };
  try {
    const resp = await fetch(manifestUrl, { cache: "no-cache" });
    const parsed = await parseManifestResp(resp);
    if (parsed) return parsed;
  } catch {
    /* network unavailable; fall back to CacheStorage */
  }
  if (typeof caches !== "undefined") {
    try {
      const cached = await caches.match(manifestUrl);
      const parsed = await parseManifestResp(cached);
      if (parsed) return parsed;
    } catch {
      /* ignore cache errors */
    }
  }
  return null;
}

function createConfiguredGltfLoader(dracoPath = DEFAULT_DRACO_PATH) {
  const loader = new GLTFLoader();
  const draco = new DRACOLoader();
  draco.setDecoderPath(dracoPath);
  loader.setDRACOLoader(draco);
  return { loader, draco };
}

async function parseGlbArrayBuffer(
  buffer: ArrayBuffer,
  dracoPath?: string
): Promise<GLTF> {
  const { loader, draco } = createConfiguredGltfLoader(dracoPath);
  return new Promise<GLTF>((resolve, reject) => {
    loader.parse(
      buffer,
      "",
      (gltf) => {
        // Restore unsanitized GLTF node/mesh names (GLTFLoader runs PropertyBinding.sanitizeNodeName,
        // which strips Z-Anatomy dots like .j/.i/.t/.l/.r/.o1l/.e1l and turns spaces into underscores).
        const parserAny = gltf.parser as {
          json?: {
            nodes?: Array<{ name?: string }>;
            meshes?: Array<{ name?: string }>;
          };
          associations?: Map<THREE.Object3D, { nodes?: number; meshes?: number }>;
        };
        const json = parserAny?.json;
        const associations = parserAny?.associations;
        if (json && associations) {
          gltf.scene.traverse((obj) => {
            const assoc = associations.get(obj);
            if (!assoc) return;
            const rawNodeName =
              assoc.nodes !== undefined ? json.nodes?.[assoc.nodes]?.name : undefined;
            const rawMeshName =
              assoc.meshes !== undefined ? json.meshes?.[assoc.meshes]?.name : undefined;
            const restored = rawNodeName || rawMeshName;
            if (restored) {
              obj.name = restored;
              obj.userData.rawGltfName = restored;
            }
          });
        }
        draco.dispose();
        resolve(gltf);
      },
      (err) => {
        draco.dispose();
        reject(err instanceof Error ? err : new Error(String(err)));
      }
    );
  });
}

function parseFbxArrayBuffer(buffer: ArrayBuffer): THREE.Group {
  const loader = new FBXLoader();
  return loader.parse(buffer, "");
}

const MALE_ONLY_MESH_PATTERN =
  /\b(testis|testes|testicle|testicular|pampiniform|prostate|prostatic|penis|penile|glans penis|corpus cavernosum|corpus spongiosum|scrotum|scrotal|epididym|vas deferens|ductus deferens|seminal vesicle|seminal gland|ejaculatory duct|spermatic cord|cremaster|bulbospongios)\b/i;

const FEMALE_ONLY_MESH_PATTERN =
  /\b(uterus|uterine|ovary|ovaries|ovarian|fallopian|salpinx|cervix|vagina|vaginal|clitoris|clitoral|prepuce|vulva|labium|labia|mons pubis|vestibular|bartholin|introitus|fourchette|perineal body|broad ligament|round ligament of uterus|ovarian ligament|suspensory ligament|uterosacral|mammary|breast|areola|nipple|lactiferous)\b/i;

function inferMeshSex(
  rawName: string,
  ancestors: string[],
  _packSex?: BiologicalSex
): BiologicalSex | undefined {
  const hay = `${rawName} ${ancestors.join(" ")}`.toLowerCase();
  if (MALE_ONLY_MESH_PATTERN.test(hay)) return "male";
  if (FEMALE_ONLY_MESH_PATTERN.test(hay)) return "female";
  return undefined;
}

function expandOptionalBox(
  current: THREE.Box3 | undefined,
  box: THREE.Box3
): THREE.Box3 {
  if (!current) return box.clone();
  current.union(box);
  return current;
}

function ingestLoadedScenes(
  items: Array<{
    root: THREE.Object3D;
    packId: string;
    systemHint?: ConcreteSystemId;
    sex?: BiologicalSex;
    category?: PackCategory;
  }>,
  isSoftwareGl: boolean,
  attribution?: string,
  existingTransform?: RigNormalizationTransform
): LoadedGlbAnatomy {
  const systemGroups: Record<ConcreteSystemId, THREE.Group> = {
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
  const pathologyGroup = new THREE.Group();
  const femalePelvisGroup = new THREE.Group();
  const skinGroup = new THREE.Group();
  const clickables: THREE.Mesh[] = [];
  const heartPulseMeshes: THREE.Mesh[] = [];
  const disposables: Array<{ dispose: () => void }> = [];
  const detectedSet = new Set<ConcreteSystemId>();

  const rawRoots = items.map((i) => i.root);
  const rigTransform = normalizeModelRootToStandingRig(
    rawRoots,
    existingTransform
  );

  let meshCount = 0;
  let pathologyCount = 0;
  const loadedCanonicalMeshes = new Set<string>();
  const landmarks: AnatomyLandmarks = {
    bodyBox: new THREE.Box3(),
  };

  for (const { root, packId, systemHint, sex, category } of items) {
    root.updateMatrixWorld(true);
    const meshes: THREE.Mesh[] = [];
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.geometry) {
        if (!isJunkMesh(obj.name, obj.geometry)) {
          meshes.push(obj);
        }
      }
    });

    const packIsPathology =
      category === "pathology" ||
      packId.startsWith("path_") ||
      PATHOLOGY_NAME_PATTERN.test(packId);

    for (const mesh of meshes) {
      const geo = mesh.geometry.clone();
      const posAttr = geo.getAttribute("position");
      if (!posAttr || posAttr.count === 0) {
        geo.dispose();
        continue;
      }

      // Bake static world transform and strip rig-only attributes from FBX/GLB meshes
      geo.morphAttributes = {};
      if (geo.getAttribute("skinIndex")) geo.deleteAttribute("skinIndex");
      if (geo.getAttribute("skinWeight")) geo.deleteAttribute("skinWeight");
      if (geo.getAttribute("color")) geo.deleteAttribute("color");

      const worldMatrix = mesh.matrixWorld.clone();
      geo.applyMatrix4(worldMatrix);
      if (!geo.getAttribute("normal")) {
        geo.computeVertexNormals();
      }
      geo.computeBoundingBox();
      geo.computeBoundingSphere();

      if (
        !geo.boundingSphere ||
        !Number.isFinite(geo.boundingSphere.radius)
      ) {
        geo.dispose();
        continue;
      }

      const rawName = mesh.name || mesh.parent?.name || "Anatomical Structure";
      const ancestors = collectAncestorNames(mesh);
      const { system, structureId, isVesselOrNerve, isHeart } =
        inferSystemAndCatalogId(rawName, ancestors, systemHint);
      const attachmentType = detectAttachmentType(rawName);
      const isPathologyMesh =
        packIsPathology ||
        PATHOLOGY_NAME_PATTERN.test(`${rawName} ${ancestors.join(" ")}`);
      const displayName0 = cleanAnatomicalMeshName(rawName);
      let meshSex = inferMeshSex(rawName, ancestors, sex);
      let displayName = displayName0;

      // The GLB Urethra mesh in renal.glb / female_pelvis.glb is the long anterior male penile+prostatic urethra;
      // tag it male-only so Female ♀ mode cleanly uses the anatomically accurate short Female Urethra.
      const canonicalName = displayName0.toLowerCase();
      if (
        canonicalName === "urethra" &&
        geo.boundingBox &&
        (geo.boundingBox.max.z > 0.06 || geo.boundingBox.min.y < 0.22)
      ) {
        meshSex = "male";
        displayName = "Male Urethra (Prostatic, Membranous & Spongy)";
      }

      // Deduplicate overlapping gallbladder/urinary structures across digestive, renal & female_pelvis packs
      const isSharedVisceralOverlap =
        !isPathologyMesh &&
        meshSex === undefined &&
        (packId === "renal" || packId === "female_pelvis") &&
        /\b(gallbladder|kidney|suprarenal|adrenal|ureter|bladder|urethra|renal pelvis|renal calyx)\b/.test(
          canonicalName
        );
      if (isSharedVisceralOverlap) {
        if (loadedCanonicalMeshes.has(canonicalName)) {
          geo.dispose();
          continue;
        }
        loadedCanonicalMeshes.add(canonicalName);
      } else if (packId === "digestive" && canonicalName.includes("gallbladder")) {
        loadedCanonicalMeshes.add(canonicalName);
      } else if (canonicalName === "urethra" || displayName.startsWith("Male Urethra")) {
        if (loadedCanonicalMeshes.has("male_urethra_glb")) {
          geo.dispose();
          continue;
        }
        loadedCanonicalMeshes.add("male_urethra_glb");
      }

      const srcMat = Array.isArray(mesh.material)
        ? mesh.material[0]
        : mesh.material;

      const mat = createRichZAnatomyMaterial(
        system,
        rawName,
        ancestors,
        attachmentType,
        srcMat,
        isPathologyMesh
      );

      const part = new THREE.Mesh(geo, mat);
      part.name = displayName;
      part.castShadow = !isSoftwareGl && !attachmentType && system !== "integumentary";
      part.receiveShadow = true;

      const meshCenter = new THREE.Vector3();
      if (geo.boundingBox) {
        geo.boundingBox.getCenter(meshCenter);
      }

      // Collect anatomical landmarks from clean shared skeletal & bladder meshes
      if (geo.boundingBox && !isPathologyMesh && !attachmentType) {
        landmarks.bodyBox.union(geo.boundingBox);
        const lower = `${rawName} ${displayName}`
          .toLowerCase()
          .replace(/[_\-.]+/g, " ");
        const isSurfaceSubfeature =
          /\b(fossa|sulcus|foramen|acetabul|notch|groove|canal|surface)\b/.test(
            lower
          );
        if (system === "skeletal") {
          if (
            /\b(skull|cranium|frontal bone|parietal|temporal|occipital|mandible|maxilla|zygomatic|nasal)\b/.test(
              lower
            )
          ) {
            landmarks.headBox = expandOptionalBox(landmarks.headBox, geo.boundingBox);
          } else if (/\b(rib|ribs|sternum|manubrium|xiphoid|clavicle)\b/.test(lower)) {
            landmarks.thoraxBox = expandOptionalBox(landmarks.thoraxBox, geo.boundingBox);
          } else if (/\b(hip bone|ilium|ischium|pubis|pubic|sacrum|coccyx|pelvis)\b/.test(lower)) {
            landmarks.pelvisBox = expandOptionalBox(landmarks.pelvisBox, geo.boundingBox);
            if (/\b(pubic symphysis|inferior pubic ligament|superior pubic ligament|interpubic disc|pubic crest)\b/.test(lower)) {
              landmarks.pubisBox = expandOptionalBox(landmarks.pubisBox, geo.boundingBox);
            } else if (/\b(sacrum|coccyx)\b/.test(lower)) {
              landmarks.sacrumBox = expandOptionalBox(landmarks.sacrumBox, geo.boundingBox);
            }
          } else if (
            !isSurfaceSubfeature &&
            /\b(humerus|radius|ulna|scaphoid|lunate|metacarpal|carpal)\b/.test(lower) &&
            meshCenter.y < 1.72 &&
            Math.abs(meshCenter.x) > 0.22
          ) {
            if (meshCenter.x >= 0) {
              landmarks.leftArmBox = expandOptionalBox(landmarks.leftArmBox, geo.boundingBox);
            } else {
              landmarks.rightArmBox = expandOptionalBox(landmarks.rightArmBox, geo.boundingBox);
            }
          } else if (
            !isSurfaceSubfeature &&
            /\b(femur|patella|tibia|fibula|calcaneus|talus|metatarsal|tarsal)\b/.test(lower) &&
            meshCenter.y < 0.65
          ) {
            if (meshCenter.x >= 0) {
              landmarks.leftLegBox = expandOptionalBox(landmarks.leftLegBox, geo.boundingBox);
            } else {
              landmarks.rightLegBox = expandOptionalBox(landmarks.rightLegBox, geo.boundingBox);
            }
          }
        } else if (/\b(urinary bladder|bladder)\b/.test(lower) && !/\bgallbladder\b/.test(lower)) {
          landmarks.bladderBox = expandOptionalBox(landmarks.bladderBox, geo.boundingBox);
        }
      }

      part.userData.structureId = structureId;
      part.userData.meshDisplayName = displayName;
      part.userData.rawMeshName = rawName;
      part.userData.system = system;
      if (meshSex) {
        part.userData.sex = meshSex;
      }
      part.userData.meshCenter = meshCenter;
      part.userData.packId = packId;
      if (isPathologyMesh) {
        part.userData.isPathology = true;
      }
      if (attachmentType) {
        part.userData.attachmentType = attachmentType;
      }

      if (isVesselOrNerve) part.userData.isVesselOrNerve = true;
      if (isHeart && !isPathologyMesh) {
        part.userData.baseScale = part.scale.clone();
        heartPulseMeshes.push(part);
      }

      detectedSet.add(system);

      if (isPathologyMesh) {
        clickables.push(part);
        pathologyGroup.add(part);
        pathologyCount += 1;
      } else if (meshSex === "female" && system === "renal") {
        clickables.push(part);
        femalePelvisGroup.add(part);
      } else {
        clickables.push(part);
        systemGroups[system].add(part);
      }

      if (mat.map) disposables.push(mat.map);
      disposables.push(geo, mat);
      meshCount += 1;
    }

    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry?.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material?.dispose();
        }
      }
    });
  }

  return {
    packIds: items.map((i) => i.packId),
    attribution,
    systemGroups,
    pathologyGroup,
    femalePelvisGroup,
    skinGroup,
    clickables,
    heartPulseMeshes,
    meshCount,
    pathologyCount,
    detectedSystems: Array.from(detectedSet),
    rigTransform,
    landmarks: landmarks.bodyBox.isEmpty() ? undefined : landmarks,
    disposables,
  };
}

export async function loadManifestGlbPacks(
  manifest: AnatomyManifest,
  isSoftwareGl: boolean,
  onProgress?: (loaded: number, total: number, currentLabel: string) => void
): Promise<LoadedGlbAnatomy> {
  const parsed: Array<{
    root: THREE.Object3D;
    packId: string;
    systemHint?: ConcreteSystemId;
    sex?: BiologicalSex;
    category?: PackCategory;
  }> = [];

  const manifestIds = new Set(manifest.packs.map((p) => p.id));
  const customIdbPacks = (await listCustomPacksFromIdb()).filter(
    (p) => !manifestIds.has(p.id)
  );
  const totalCount = manifest.packs.length + customIdbPacks.length;

  for (let i = 0; i < manifest.packs.length; i++) {
    const pack = manifest.packs[i];
    onProgress?.(i, totalCount, pack.label || pack.id);
    const cacheKey = `${manifest.version}:${pack.id}:${pack.url}`;
    let buffer = await getCachedGlb(cacheKey);
    if (!buffer) {
      let resp: Response | null = null;
      try {
        resp = await fetch(pack.url);
      } catch {
        resp = null;
      }
      if ((!resp || !resp.ok) && typeof caches !== "undefined") {
        resp = (await caches.match(pack.url)) || resp;
      }
      if (!resp || !resp.ok) {
        throw new Error(`Failed to fetch ${pack.url} (${resp?.status ?? "offline"})`);
      }
      buffer = await resp.arrayBuffer();
      void putCachedGlb(cacheKey, buffer);
    }
    const gltf = await parseGlbArrayBuffer(buffer, manifest.dracoDecoderPath);
    parsed.push({
      root: gltf.scene,
      packId: pack.id,
      systemHint: pack.systemHint,
      sex: pack.sex,
      category: pack.category,
    });
  }

  for (let j = 0; j < customIdbPacks.length; j++) {
    const custom = customIdbPacks[j];
    onProgress?.(
      manifest.packs.length + j,
      totalCount,
      custom.label || custom.id
    );
    try {
      const gltf = await parseGlbArrayBuffer(
        custom.glbBuffer,
        manifest.dracoDecoderPath
      );
      parsed.push({
        root: gltf.scene,
        packId: custom.id,
        systemHint: custom.systemHint,
        category: custom.category,
      });
    } catch {
      // Skip malformed cached custom pack safely
    }
  }

  onProgress?.(totalCount, totalCount, "Ready");
  return ingestLoadedScenes(parsed, isSoftwareGl, manifest.attribution);
}

export async function loadGlbArrayBufferAsAnatomy(
  glbBuffer: ArrayBuffer,
  meta: {
    packId: string;
    label: string;
    systemHint?: ConcreteSystemId;
    category?: PackCategory;
  },
  isSoftwareGl: boolean,
  existingTransform?: RigNormalizationTransform
): Promise<LoadedGlbAnatomy> {
  const gltf = await parseGlbArrayBuffer(glbBuffer);
  return ingestLoadedScenes(
    [
      {
        root: gltf.scene,
        packId: meta.packId,
        systemHint: meta.systemHint,
        category: meta.category,
      },
    ],
    isSoftwareGl,
    meta.label,
    existingTransform
  );
}

export async function loadLocalModelFiles(
  files: File[],
  isSoftwareGl: boolean,
  existingTransform?: RigNormalizationTransform,
  category?: PackCategory
): Promise<LoadedGlbAnatomy> {
  const parsed: Array<{
    root: THREE.Object3D;
    packId: string;
    systemHint?: ConcreteSystemId;
    category?: PackCategory;
  }> = [];

  for (const file of files) {
    const buffer = await file.arrayBuffer();
    const systemHint = inferSystemHintFromFilename(file.name);
    if (/\.fbx$/i.test(file.name)) {
      const fbxRoot = parseFbxArrayBuffer(buffer);
      parsed.push({ root: fbxRoot, packId: file.name, systemHint, category });
    } else {
      const gltf = await parseGlbArrayBuffer(buffer);
      parsed.push({ root: gltf.scene, packId: file.name, systemHint, category });
    }
  }

  return ingestLoadedScenes(
    parsed,
    isSoftwareGl,
    `Local 3D (${files.map((f) => f.name).join(", ")})`,
    existingTransform
  );
}

export const loadLocalGlbFiles = loadLocalModelFiles;
