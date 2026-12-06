import * as THREE from "three";
import { GLTFLoader, type GLTF } from "three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";
import { FBXLoader } from "three/addons/loaders/FBXLoader.js";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { SimplifyModifier } from "three/addons/modifiers/SimplifyModifier.js";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import type { BodySystemId } from "../types";

export type ConcreteSystemId = Exclude<BodySystemId, "all">;
export type PackCategory = "anatomy" | "pathology";
export type CompressionPreset = "compact" | "balanced";

export interface SavedCustomPackRecord {
  id: string;
  label: string;
  systemHint?: ConcreteSystemId;
  category: PackCategory;
  sizeBytes: number;
  originalBytes: number;
  meshCount: number;
  savedAt: number;
  url?: string;
}

export interface StoredCustomPack extends SavedCustomPackRecord {
  glbBuffer: ArrayBuffer;
}

export interface OptimizedPackResult {
  glbBuffer: ArrayBuffer;
  originalBytes: number;
  compressedBytes: number;
  meshCount: number;
  verticesBefore: number;
  verticesAfter: number;
  suggestedPackId: string;
  suggestedLabel: string;
  systemHint?: ConcreteSystemId;
  category: PackCategory;
}

const CUSTOM_DB_NAME = "meridian-anatomy-custom-packs";
const CUSTOM_DB_VERSION = 1;
const CUSTOM_STORE_NAME = "custom_packs";
const DEFAULT_DRACO_PATH =
  "https://www.gstatic.com/draco/versioned/decoders/1.5.7/";

function openCustomPacksDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(CUSTOM_DB_NAME, CUSTOM_DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(CUSTOM_STORE_NAME)) {
          db.createObjectStore(CUSTOM_STORE_NAME, { keyPath: "id" });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveCustomPackToIdb(
  record: SavedCustomPackRecord,
  glbBuffer: ArrayBuffer
): Promise<void> {
  const db = await openCustomPacksDb();
  if (!db) return;
  const payload: StoredCustomPack = { ...record, glbBuffer };
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(CUSTOM_STORE_NAME, "readwrite");
      tx.objectStore(CUSTOM_STORE_NAME).put(payload);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function listCustomPacksFromIdb(): Promise<StoredCustomPack[]> {
  const db = await openCustomPacksDb();
  if (!db) return [];
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(CUSTOM_STORE_NAME, "readonly");
      const req = tx.objectStore(CUSTOM_STORE_NAME).getAll();
      req.onsuccess = () => {
        const items = (req.result as StoredCustomPack[] | undefined) || [];
        items.sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0));
        resolve(items);
      };
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

export async function deleteCustomPackFromIdb(id: string): Promise<void> {
  const db = await openCustomPacksDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(CUSTOM_STORE_NAME, "readwrite");
      tx.objectStore(CUSTOM_STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function clearCustomPacksFromIdb(): Promise<void> {
  const db = await openCustomPacksDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(CUSTOM_STORE_NAME, "readwrite");
      tx.objectStore(CUSTOM_STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export function slugifyPackId(
  name: string,
  category: PackCategory
): string {
  const base = (name || "custom_layer")
    .replace(/\.(fbx|glb|gltf)$/i, "")
    .replace(/100$/i, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 34);
  const core = base || "custom_layer";
  const prefix = category === "pathology" && !core.startsWith("path_") ? "path_" : "";
  const id = `${prefix}${core}`.slice(0, 48);
  return /^[a-z0-9][a-z0-9_-]{0,48}$/.test(id) ? id : "custom_layer";
}

function formatPackDisplayLabel(fileName: string, category: PackCategory): string {
  const clean = (fileName || "Custom Pack")
    .replace(/\.(fbx|glb|gltf)$/i, "")
    .replace(/100$/i, "")
    .replace(/[_\-]+/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/\s+/g, " ")
    .trim();
  const titled = clean.replace(/\b\w/g, (c) => c.toUpperCase()) || "Custom Layer";
  return category === "pathology" && !/path|lesion|tumor|fracture/i.test(titled)
    ? `${titled} (Pathology)`
    : titled;
}

function inferSystemHintLocal(fileName: string): ConcreteSystemId | undefined {
  const lower = (fileName || "").toLowerCase();
  if (/lymph|immune|thymus|spleen/.test(lower)) return "lymphatic";
  if (/skin|integument|dermis|epiderm|subcut|mammary/.test(lower))
    return "integumentary";
  if (/joint|skeletal|skeleton|bone|skull|spine|vertebra|ligament|cartilage/.test(lower))
    return "skeletal";
  if (/musc|fascia|tendon/.test(lower)) return "muscular";
  if (/cardio|heart|vessel|vascular|arter|vein|angio/.test(lower))
    return "cardiovascular";
  if (/nerv|neuro|brain|cranial|spinal/.test(lower)) return "nervous";
  if (/resp|lung|pulm|airway|trachea/.test(lower)) return "respiratory";
  if (/digest|gastro|viscer|abdom|liver|bowel/.test(lower)) return "digestive";
  if (/renal|urogen|urinar|reprod|pelv|kidney/.test(lower)) return "renal";
  return undefined;
}

function isExportJunkMesh(name: string, geo?: THREE.BufferGeometry): boolean {
  const trimmed = (name || "").trim();
  const lower = trimmed.toLowerCase();
  const junkWords = [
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
  if (junkWords.some((kw) => lower.includes(kw))) return true;
  if (/\.(j|i|t)(\.\d+)?$/i.test(trimmed)) return true;
  if (/(^|[_\-\s])(label|pointer|text|caption)([_\-\s.]|\d|$)/i.test(trimmed)) {
    return true;
  }
  if (geo) {
    const pos = geo.getAttribute("position");
    const vCount = pos ? pos.count : 0;
    if (vCount > 0 && vCount <= 800) {
      if (!geo.boundingBox) geo.computeBoundingBox();
      if (geo.boundingBox) {
        const dx = geo.boundingBox.max.x - geo.boundingBox.min.x;
        const dy = geo.boundingBox.max.y - geo.boundingBox.min.y;
        const dz = geo.boundingBox.max.z - geo.boundingBox.min.z;
        const dims = [dx, dy, dz].sort((a, b) => a - b);
        if (dims[0] < 0.0014 && dims[1] < 0.0045 && dims[2] > 0.015) {
          const looksAnatomical =
            /\b(nerve|arter|vein|ligament|tendon|rib|muscle|bone|duct|sinus|fascia|aponeurosis|pleura|cartilage|menisc)\b/.test(
              lower
            );
          if (!looksAnatomical) return true;
        }
      }
    }
  }
  return false;
}

async function parseBufferToObject3D(
  file: File,
  buffer: ArrayBuffer
): Promise<THREE.Object3D> {
  if (/\.fbx$/i.test(file.name)) {
    const fbx = new FBXLoader();
    return fbx.parse(buffer, "");
  }
  const loader = new GLTFLoader();
  const draco = new DRACOLoader();
  draco.setDecoderPath(DEFAULT_DRACO_PATH);
  loader.setDRACOLoader(draco);
  return new Promise<THREE.Object3D>((resolve, reject) => {
    loader.parse(
      buffer,
      "",
      (gltf: GLTF) => {
        draco.dispose();
        resolve(gltf.scene);
      },
      (err) => {
        draco.dispose();
        reject(err instanceof Error ? err : new Error(String(err)));
      }
    );
  });
}

function yieldToMainThread(): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, 0));
}

export async function optimizeAndCompressModelFiles(
  files: File[],
  options: {
    label?: string;
    systemHint?: ConcreteSystemId;
    category: PackCategory;
    compressionPreset: CompressionPreset;
    onProgress?: (stage: string, pct: number) => void;
  }
): Promise<OptimizedPackResult> {
  const {
    label,
    systemHint: explicitHint,
    category,
    compressionPreset,
    onProgress,
  } = options;

  const originalBytes = files.reduce((sum, f) => sum + (f.size || 0), 0);
  const firstFileName = files[0]?.name || "custom_pack";
  const inferredHint = explicitHint || inferSystemHintLocal(firstFileName);
  const suggestedPackId = slugifyPackId(label || firstFileName, category);
  const suggestedLabel =
    label?.trim() || formatPackDisplayLabel(firstFileName, category);

  const parsedRoots: THREE.Object3D[] = [];
  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    onProgress?.(
      `Reading ${file.name} (${i + 1}/${files.length})...`,
      Math.round((i / Math.max(files.length, 1)) * 22)
    );
    const buffer = await file.arrayBuffer();
    const root = await parseBufferToObject3D(file, buffer);
    parsedRoots.push(root);
    await yieldToMainThread();
  }

  // Keep exported geometry in Z-Anatomy metric scale (scale *100 FBX files by 0.01)
  const rawBox = new THREE.Box3();
  parsedRoots.forEach((r) => {
    r.updateMatrixWorld(true);
    rawBox.expandByObject(r);
  });
  const rawSize = new THREE.Vector3();
  rawBox.getSize(rawSize);
  const maxSpan = Math.max(rawSize.x, rawSize.y, rawSize.z, 0.001);
  if (maxSpan > 15) {
    parsedRoots.forEach((r) => {
      r.scale.multiplyScalar(0.01);
      r.updateMatrixWorld(true);
    });
  }

  const candidateMeshes: THREE.Mesh[] = [];
  for (const root of parsedRoots) {
    root.updateMatrixWorld(true);
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.geometry) {
        if (!isExportJunkMesh(obj.name || obj.parent?.name || "", obj.geometry)) {
          candidateMeshes.push(obj);
        }
      }
    });
  }

  if (candidateMeshes.length === 0) {
    throw new Error("No valid 3D meshes found in the uploaded file(s).");
  }

  const exportRoot = new THREE.Group();
  exportRoot.name = suggestedPackId;

  const simplifier = new SimplifyModifier();
  const vertexThreshold = compressionPreset === "compact" ? 900 : 1800;
  const keepRatio = compressionPreset === "compact" ? 0.38 : 0.56;
  const minVertFloor = compressionPreset === "compact" ? 260 : 480;

  // Deduplicate exported materials by color hex so GLB contains minimal material entries
  const materialCache = new Map<number, THREE.MeshStandardMaterial>();
  const getExportMaterial = (
    srcMat: THREE.Material | THREE.Material[] | undefined,
    preserveTextured: boolean
  ): THREE.MeshStandardMaterial => {
    const firstMat = Array.isArray(srcMat) ? srcMat[0] : srcMat;
    if (
      preserveTextured &&
      firstMat &&
      "map" in firstMat &&
      (firstMat as THREE.MeshStandardMaterial).map
    ) {
      const tex = (firstMat as THREE.MeshStandardMaterial).map;
      const img = tex?.image as
        | { width?: number; naturalWidth?: number }
        | undefined;
      if (tex && img && ((img.width ?? 0) > 0 || (img.naturalWidth ?? 0) > 0)) {
        return new THREE.MeshStandardMaterial({
          map: tex,
          roughness: 0.45,
          metalness: 0.04,
        });
      }
    }

    const defaultHex = category === "pathology" ? 0xe11d48 : 0xc8ccd4;
    let hex = defaultHex;
    if (firstMat && "color" in firstMat && firstMat.color instanceof THREE.Color) {
      hex = firstMat.color.getHex();
    }
    let cached = materialCache.get(hex);
    if (!cached) {
      cached = new THREE.MeshStandardMaterial({
        color: hex,
        roughness: 0.45,
        metalness: 0.04,
      });
      materialCache.set(hex, cached);
    }
    return cached;
  };

  let verticesBefore = 0;
  let verticesAfter = 0;
  let exportedCount = 0;
  const exportDisposables: THREE.BufferGeometry[] = [];

  for (let i = 0; i < candidateMeshes.length; i++) {
    const mesh = candidateMeshes[i];
    if (i % 16 === 0) {
      const pct = 25 + Math.round((i / candidateMeshes.length) * 58);
      onProgress?.(
        `Welding & compressing mesh ${i + 1}/${candidateMeshes.length}...`,
        pct
      );
      await yieldToMainThread();
    }

    let geo: THREE.BufferGeometry = mesh.geometry.clone();
    const posAttr = geo.getAttribute("position");
    if (!posAttr || posAttr.count < 3) {
      geo.dispose();
      continue;
    }

    verticesBefore += posAttr.count;

    const srcMat = Array.isArray(mesh.material)
      ? mesh.material[0]
      : mesh.material;
    const hasValidTexture = Boolean(
      srcMat &&
        "map" in srcMat &&
        (srcMat as THREE.MeshStandardMaterial).map?.image &&
        (((srcMat as THREE.MeshStandardMaterial).map?.image as { width?: number })
          ?.width ||
          ((srcMat as THREE.MeshStandardMaterial).map?.image as { naturalWidth?: number })
            ?.naturalWidth)
    );

    // Strip bloat attributes before vertex welding & export
    geo.morphAttributes = {};
    geo.deleteAttribute("skinIndex");
    geo.deleteAttribute("skinWeight");
    geo.deleteAttribute("color");
    geo.deleteAttribute("tangent");
    geo.deleteAttribute("uv1");
    geo.deleteAttribute("uv2");
    if (!hasValidTexture) {
      geo.deleteAttribute("uv");
    }

    // Bake baked scale/transform directly into geometry vertices
    geo.applyMatrix4(mesh.matrixWorld);

    if (!geo.getAttribute("normal")) {
      geo.computeVertexNormals();
    }

    // Weld duplicate vertices & create indexed BufferGeometry (~65% instant size drop)
    try {
      const welded = mergeVertices(geo, 1e-4);
      geo.dispose();
      geo = welded;
    } catch {
      // Keep original cloned geometry if mergeVertices fails on malformed triangles
    }

    const weldedPos = geo.getAttribute("position");
    if (
      weldedPos &&
      geo.getIndex() &&
      weldedPos.count > vertexThreshold
    ) {
      const targetVerts = Math.max(
        minVertFloor,
        Math.floor(weldedPos.count * keepRatio)
      );
      const removeCount = Math.max(0, weldedPos.count - targetVerts);
      if (removeCount > 30) {
        try {
          const simplified = await simplifier.modify(geo, removeCount);
          const sPos = simplified.getAttribute("position");
          const sIdx = simplified.getIndex();
          if (sPos && sPos.count >= 3 && sIdx && sIdx.count >= 3) {
            geo.dispose();
            geo = simplified;
            if (!geo.getAttribute("normal")) {
              geo.computeVertexNormals();
            }
          } else {
            simplified.dispose();
          }
        } catch {
          // Keep welded geometry if simplification throws on degenerate topology
        }
      }
    }

    const finalPos = geo.getAttribute("position");
    if (!finalPos || finalPos.count < 3) {
      geo.dispose();
      continue;
    }
    verticesAfter += finalPos.count;

    const rawName = mesh.name || mesh.parent?.name || `Part_${i + 1}`;
    const exportMat = getExportMaterial(mesh.material, hasValidTexture);
    const outMesh = new THREE.Mesh(geo, exportMat);
    outMesh.name = rawName;
    exportRoot.add(outMesh);
    exportDisposables.push(geo);
    exportedCount += 1;
  }

  // Dispose raw parsed source assets promptly
  for (const root of parsedRoots) {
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

  if (exportedCount === 0) {
    exportDisposables.forEach((g) => g.dispose());
    materialCache.forEach((m) => m.dispose());
    throw new Error("All meshes were empty or invalid after cleanup.");
  }

  onProgress?.("Packing binary .glb archive...", 88);
  await yieldToMainThread();

  const exporter = new GLTFExporter();
  const gltfResult = await exporter.parseAsync(exportRoot, {
    binary: true,
    onlyVisible: false,
    forceIndices: true,
    maxTextureSize: 512,
  });

  exportDisposables.forEach((g) => g.dispose());
  materialCache.forEach((m) => m.dispose());

  if (!(gltfResult instanceof ArrayBuffer)) {
    throw new Error("Binary GLB export did not produce an ArrayBuffer.");
  }

  onProgress?.("Compression complete", 100);

  return {
    glbBuffer: gltfResult,
    originalBytes,
    compressedBytes: gltfResult.byteLength,
    meshCount: exportedCount,
    verticesBefore,
    verticesAfter,
    suggestedPackId,
    suggestedLabel,
    systemHint: inferredHint,
    category,
  };
}

export async function saveCompressedPackToCodebase(
  meta: {
    id: string;
    label: string;
    systemHint?: ConcreteSystemId;
    category: PackCategory;
  },
  glbBuffer: ArrayBuffer
): Promise<{ savedToRepo: boolean; url?: string; error?: string }> {
  try {
    const resp = await fetch("/api/models/save-pack", {
      method: "POST",
      headers: {
        "Content-Type": "application/octet-stream",
        "x-pack-id": meta.id,
        "x-pack-label": meta.label.slice(0, 80),
        ...(meta.systemHint ? { "x-system-hint": meta.systemHint } : {}),
        "x-category": meta.category,
      },
      body: glbBuffer,
    });
    const data = (await resp.json().catch(() => ({}))) as {
      ok?: boolean;
      url?: string;
      error?: string;
    };
    if (!resp.ok) {
      return {
        savedToRepo: false,
        error: data.error || `Server returned ${resp.status}`,
      };
    }
    return { savedToRepo: true, url: data.url };
  } catch (err) {
    return {
      savedToRepo: false,
      error: err instanceof Error ? err.message : "Network error",
    };
  }
}

export async function deletePackFromCodebase(packId: string): Promise<boolean> {
  try {
    const resp = await fetch(
      `/api/models/pack/${encodeURIComponent(packId)}`,
      { method: "DELETE" }
    );
    return resp.ok;
  } catch {
    return false;
  }
}

export function downloadGlbBuffer(filename: string, glbBuffer: ArrayBuffer): void {
  const safeName = filename.endsWith(".glb") ? filename : `${filename}.glb`;
  const blob = new Blob([glbBuffer], { type: "model/gltf-binary" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = safeName;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}
