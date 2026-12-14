import * as THREE from "three";
import type { BodySystemId } from "../types";
import type { AnatomyLandmarks } from "./anatomyModelLoader";

export interface SkinTonePreset {
  id: string;
  label: string;
  hex: string;
  areolaHex: string;
  sheenHex: string;
}

export const SKIN_TONE_PRESETS: SkinTonePreset[] = [
  { id: "fair", label: "Fair Ivory", hex: "#f1ccb4", areolaHex: "#c98374", sheenHex: "#f7c4b0" },
  { id: "light", label: "Warm Light", hex: "#dda480", areolaHex: "#a96652", sheenHex: "#e39876" },
  { id: "medium", label: "Medium Olive", hex: "#bb7c55", areolaHex: "#824938", sheenHex: "#bf734d" },
  { id: "tan", label: "Golden Brown", hex: "#8e5131", areolaHex: "#5e3121", sheenHex: "#914b2c" },
  { id: "deep", label: "Deep Umber", hex: "#522b1a", areolaHex: "#361c11", sheenHex: "#61301d" },
];

export interface BuiltAnatomyScene {
  systemGroups: Record<Exclude<BodySystemId, "all">, THREE.Group>;
  skinGroup: THREE.Group;
  explodeOffsets: Record<Exclude<BodySystemId, "all">, THREE.Vector3>;
  clickables: THREE.Mesh[];
  heartPulseMeshes: THREE.Mesh[];
  disposables: Array<{ dispose: () => void }>;
}

function createBrainGyriTexture(
  baseHex: string,
  sulcusHex: string,
  foliaOnly = false
): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = sulcusHex;
  ctx.lineCap = "round";

  if (foliaOnly) {
    ctx.lineWidth = 2.0;
    for (let y = 5; y < 256; y += 6) {
      ctx.beginPath();
      for (let x = 0; x <= 256; x += 14) {
        const wy = y + Math.sin(x * 0.08 + y) * 1.4;
        if (x === 0) ctx.moveTo(x, wy);
        else ctx.lineTo(x, wy);
      }
      ctx.stroke();
    }
  } else {
    ctx.lineWidth = 3.2;
    for (let i = 0; i < 48; i++) {
      const x0 = ((i * 59) % 240) + 8;
      const y0 = ((i * 83) % 240) + 8;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.bezierCurveTo(
        x0 + ((i % 3) - 1) * 28,
        y0 + 18,
        x0 - (i % 2 === 0 ? 1 : -1) * 24,
        y0 + 32,
        x0 + 18,
        y0 + 44
      );
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createMuscleFiberTexture(
  baseHex: string,
  fiberHex: string,
  vertical = false
): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = fiberHex;
  ctx.lineWidth = 1.8;
  if (vertical) {
    for (let x = 0; x < 260; x += 6) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.bezierCurveTo(x + 6, 85, x - 6, 170, x, 256);
      ctx.stroke();
    }
  } else {
    for (let y = -40; y < 300; y += 5) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(90, y + 18, 170, y + 24, 256, y + 40);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createPleuraLobuleTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#e89fab";
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = "rgba(135, 62, 78, 0.34)";
  ctx.lineWidth = 1.4;
  for (let gx = 0; gx < 256; gx += 22) {
    for (let gy = 0; gy < 256; gy += 22) {
      ctx.strokeRect(gx + ((gy / 22) % 2) * 8, gy, 18, 18);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createBonePorosityTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#f3eee2";
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 450; i++) {
    const x = (i * 61) % 256;
    const y = (i * 97) % 256;
    ctx.fillStyle = i % 2 === 0 ? "rgba(178,162,134,0.26)" : "rgba(255,253,248,0.32)";
    ctx.fillRect(x, y, 2, 8);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createOrganicBumpTexture(
  pattern: "gyri" | "fibers" | "lobular" | "granular"
): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#888888";
  ctx.fillRect(0, 0, 256, 256);

  if (pattern === "gyri") {
    ctx.strokeStyle = "#222222";
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    for (let i = 0; i < 46; i++) {
      const x0 = ((i * 59) % 240) + 8;
      const y0 = ((i * 83) % 240) + 8;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.bezierCurveTo(
        x0 + ((i % 3) - 1) * 28,
        y0 + 18,
        x0 - (i % 2 === 0 ? 1 : -1) * 24,
        y0 + 32,
        x0 + 18,
        y0 + 44
      );
      ctx.stroke();
    }
  } else if (pattern === "fibers") {
    ctx.strokeStyle = "#525252";
    ctx.lineWidth = 1.6;
    for (let y = -40; y < 300; y += 5) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(90, y + 18, 170, y + 24, 256, y + 40);
      ctx.stroke();
    }
  } else if (pattern === "lobular") {
    ctx.strokeStyle = "#484848";
    ctx.lineWidth = 2;
    for (let gx = 0; gx < 256; gx += 22) {
      for (let gy = 0; gy < 256; gy += 22) {
        ctx.strokeRect(gx + ((gy / 22) % 2) * 8, gy, 18, 18);
      }
    }
  } else {
    for (let i = 0; i < 420; i++) {
      const gx = (i * 53) % 256;
      const gy = (i * 97) % 256;
      ctx.fillStyle = i % 2 === 0 ? "#a8a8a8" : "#646464";
      ctx.beginPath();
      ctx.arc(gx, gy, (i % 3) + 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createSkinMaps(): {
  albedo: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
} {
  const size = 512;
  const albedoCanvas = document.createElement("canvas");
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const aCtx = albedoCanvas.getContext("2d")!;
  // High-value neutral base so multiplying with mat.color preserves rich, true skin tones across all shades
  aCtx.fillStyle = "#faf8f7";
  aCtx.fillRect(0, 0, size, size);

  const bumpCanvas = document.createElement("canvas");
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext("2d")!;
  bCtx.fillStyle = "#808080";
  bCtx.fillRect(0, 0, size, size);

  const roughCanvas = document.createElement("canvas");
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext("2d")!;
  rCtx.fillStyle = "#909090";
  rCtx.fillRect(0, 0, size, size);

  // Subtle neutral dermal micro-variation
  for (let i = 0; i < 1400; i++) {
    const x = (i * 197 + (i % 13) * 29) % size;
    const y = (i * 313 + (i % 17) * 23) % size;
    const radius = 3 + (i % 9);
    aCtx.fillStyle =
      i % 3 === 0
        ? "rgba(218, 198, 190, 0.08)"
        : i % 3 === 1
        ? "rgba(255, 255, 255, 0.06)"
        : "rgba(182, 160, 150, 0.06)";
    aCtx.beginPath();
    aCtx.arc(x, y, radius, 0, Math.PI * 2);
    aCtx.fill();
  }

  // Fine epidermal micro-pores and skin texture relief
  for (let i = 0; i < 4200; i++) {
    const x = (i * 131 + (i % 29) * 19) % size;
    const y = (i * 251 + (i % 31) * 11) % size;
    const r = (i % 2) + 0.7;
    bCtx.fillStyle = i % 2 === 0 ? "rgba(92,92,92,0.34)" : "rgba(154,154,154,0.22)";
    bCtx.beginPath();
    bCtx.arc(x, y, r, 0, Math.PI * 2);
    bCtx.fill();

    rCtx.fillStyle = i % 3 === 0 ? "rgba(116,116,116,0.25)" : "rgba(164,164,164,0.2)";
    rCtx.fillRect(x, y, 2, 2);
  }

  // Subtle organic skin tension lines
  bCtx.strokeStyle = "rgba(105,105,105,0.16)";
  bCtx.lineWidth = 0.8;
  for (let y = 8; y < size; y += 18) {
    bCtx.beginPath();
    for (let x = 0; x <= size; x += 24) {
      const wy = y + Math.sin(x * 0.04 + y * 0.1) * 2.2;
      if (x === 0) bCtx.moveTo(x, wy);
      else bCtx.lineTo(x, wy);
    }
    bCtx.stroke();
  }

  const albedo = new THREE.CanvasTexture(albedoCanvas);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = THREE.RepeatWrapping;
  albedo.wrapT = THREE.RepeatWrapping;
  albedo.repeat.set(3, 3);

  const bump = new THREE.CanvasTexture(bumpCanvas);
  bump.colorSpace = THREE.NoColorSpace;
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(4, 4);

  const roughness = new THREE.CanvasTexture(roughCanvas);
  roughness.colorSpace = THREE.NoColorSpace;
  roughness.wrapS = THREE.RepeatWrapping;
  roughness.wrapT = THREE.RepeatWrapping;
  roughness.repeat.set(4, 4);

  return { albedo, bump, roughness };
}

function createRealisticSkinMaterial(
  maps: { albedo: THREE.CanvasTexture; bump: THREE.CanvasTexture; roughness: THREE.CanvasTexture },
  toneHex = SKIN_TONE_PRESETS[1].hex,
  sheenHex?: string
): THREE.MeshPhysicalMaterial {
  const matchedPreset =
    SKIN_TONE_PRESETS.find((p) => p.hex.toLowerCase() === toneHex.toLowerCase()) ||
    SKIN_TONE_PRESETS[1];
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(toneHex),
    map: maps.albedo,
    bumpMap: maps.bump,
    bumpScale: 0.0028,
    roughnessMap: maps.roughness,
    roughness: 0.56,
    metalness: 0.01,
    sheen: 0.24,
    sheenColor: new THREE.Color(sheenHex || matchedPreset.sheenHex),
    sheenRoughness: 0.62,
    clearcoat: 0.03,
    clearcoatRoughness: 0.58,
    transparent: false,
    opacity: 1,
    depthWrite: true,
    side: THREE.FrontSide,
  });
}

interface LoftStation {
  y: number;
  rx: number;
  rz: number;
  cx?: number;
  cz?: number;
}

function createSculptedLoftGeometry(
  stations: LoftStation[],
  radialSegments = 28,
  pinchEnds = true
): THREE.BufferGeometry {
  const ringCount = stations.length;
  const cols = radialSegments + 1;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r < ringCount; r++) {
    const st = stations[r];
    const v = r / Math.max(1, ringCount - 1);
    const cx = st.cx ?? 0;
    const cz = st.cz ?? 0;
    for (let c = 0; c < cols; c++) {
      const u = c / radialSegments;
      const theta = u * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);
      // Subtle anatomical chest/back & quad curvature shaping
      const x = cx + cosT * st.rx;
      const z = cz + sinT * st.rz;
      positions.push(x, st.y, z);
      uvs.push(u, v);
    }
  }

  for (let r = 0; r < ringCount - 1; r++) {
    for (let c = 0; c < radialSegments; c++) {
      const a = r * cols + c;
      const b = a + 1;
      const d = (r + 1) * cols + c;
      const e = d + 1;
      // Counter-clockwise outward winding: (d - a) x (b - a) points outward
      indices.push(a, d, b);
      indices.push(b, d, e);
    }
  }

  if (pinchEnds && stations.length >= 2) {
    const bot = stations[0];
    const top = stations[stations.length - 1];
    const botCenterIdx = positions.length / 3;
    positions.push(bot.cx ?? 0, bot.y, bot.cz ?? 0);
    uvs.push(0.5, 0);
    const topCenterIdx = positions.length / 3;
    positions.push(top.cx ?? 0, top.y, top.cz ?? 0);
    uvs.push(0.5, 1);
    for (let c = 0; c < radialSegments; c++) {
      // Outward downward normal for bottom cap: CCW looking from -Y
      indices.push(botCenterIdx, c, c + 1);
      // Outward upward normal for top cap: CCW looking from +Y
      const base = (ringCount - 1) * cols;
      indices.push(topCenterIdx, base + c + 1, base + c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

function createLoftedLimbSegment(
  start: THREE.Vector3,
  end: THREE.Vector3,
  radii: Array<{ t: number; rx: number; rz: number; cz?: number }>,
  radialSegments = 22
): { geometry: THREE.BufferGeometry; position: THREE.Vector3; quaternion: THREE.Quaternion } {
  const dir = new THREE.Vector3().subVectors(end, start);
  const len = Math.max(dir.length(), 0.01);
  const stations: LoftStation[] = radii.map((r) => ({
    y: r.t * len - len * 0.5,
    rx: r.rx,
    rz: r.rz,
    cz: r.cz ?? 0,
  }));
  const geometry = createSculptedLoftGeometry(stations, radialSegments, true);
  const position = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);
  const quaternion = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    dir.clone().normalize()
  );
  return { geometry, position, quaternion };
}

function createLongBoneGeometry(
  start: THREE.Vector3,
  end: THREE.Vector3,
  shaftRadius: number,
  proxRadius: number,
  distRadius: number
): { geometry: THREE.LatheGeometry; position: THREE.Vector3; quaternion: THREE.Quaternion } {
  const dir = new THREE.Vector3().subVectors(end, start);
  const len = dir.length();
  const pts = [
    new THREE.Vector2(0.001, 0),
    new THREE.Vector2(proxRadius * 0.9, len * 0.04),
    new THREE.Vector2(proxRadius, len * 0.09),
    new THREE.Vector2(shaftRadius * 1.18, len * 0.19),
    new THREE.Vector2(shaftRadius * 0.96, len * 0.5),
    new THREE.Vector2(shaftRadius * 1.15, len * 0.82),
    new THREE.Vector2(distRadius, len * 0.92),
    new THREE.Vector2(distRadius * 0.85, len * 0.97),
    new THREE.Vector2(0.001, len),
  ];
  const geometry = new THREE.LatheGeometry(pts, 14);
  geometry.translate(0, -len / 2, 0);
  const position = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);
  const quaternion = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    dir.clone().normalize()
  );
  return { geometry, position, quaternion };
}

function createMuscleBellyGeometry(
  start: THREE.Vector3,
  end: THREE.Vector3,
  maxRadius: number,
  scaleX = 1.0,
  scaleZ = 0.72,
  peakAt = 0.45
): { geometry: THREE.LatheGeometry; position: THREE.Vector3; quaternion: THREE.Quaternion } {
  const dir = new THREE.Vector3().subVectors(end, start);
  const len = dir.length();
  const pts: THREE.Vector2[] = [];
  const steps = 12;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const bell =
      t < peakAt
        ? Math.sin((t / peakAt) * (Math.PI / 2))
        : Math.cos(((t - peakAt) / (1 - peakAt)) * (Math.PI / 2));
    const r = Math.max(0.004, maxRadius * Math.pow(Math.max(0, bell), 0.75));
    pts.push(new THREE.Vector2(r, t * len));
  }
  const geometry = new THREE.LatheGeometry(pts, 14);
  geometry.scale(scaleX, 1, scaleZ);
  geometry.translate(0, -len / 2, 0);
  const position = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);
  const quaternion = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    dir.clone().normalize()
  );
  return { geometry, position, quaternion };
}

export function buildFullHumanAnatomy(isSoftwareGl: boolean): BuiltAnatomyScene {
  const clickables: THREE.Mesh[] = [];
  const heartPulseMeshes: THREE.Mesh[] = [];
  const skinGroup = new THREE.Group();

  const systemGroups: Record<Exclude<BodySystemId, "all">, THREE.Group> = {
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

  const explodeOffsets: Record<Exclude<BodySystemId, "all">, THREE.Vector3> = {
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

  const disposables: Array<{ dispose: () => void }> = [];

  const registerPart = (
    mesh: THREE.Mesh,
    structureId: string,
    system: Exclude<BodySystemId, "all">,
    extra?: { isVesselOrNerve?: boolean; isHeart?: boolean; sex?: "male" | "female" }
  ) => {
    mesh.userData.structureId = structureId;
    mesh.userData.system = system;
    if (extra?.sex) mesh.userData.sex = extra.sex;
    if (extra?.isVesselOrNerve) mesh.userData.isVesselOrNerve = true;
    if (extra?.isHeart) {
      mesh.userData.baseScale = mesh.scale.clone();
      heartPulseMeshes.push(mesh);
    }
    mesh.castShadow = !isSoftwareGl;
    mesh.receiveShadow = true;
    clickables.push(mesh);
    systemGroups[system].add(mesh);
    disposables.push(mesh.geometry);
    if (Array.isArray(mesh.material)) {
      mesh.material.forEach((m) => disposables.push(m));
    } else {
      disposables.push(mesh.material);
    }
  };

  const addTube = (
    pts: THREE.Vector3[],
    radius: number,
    mat: THREE.Material,
    structureId: string,
    system: Exclude<BodySystemId, "all">,
    tubularSegments = 24,
    radialSegments = 10,
    extra?: { isVesselOrNerve?: boolean; isHeart?: boolean; sex?: "male" | "female" }
  ) => {
    const curve = new THREE.CatmullRomCurve3(pts);
    const geo = new THREE.TubeGeometry(curve, tubularSegments, radius, radialSegments, false);
    const mesh = new THREE.Mesh(geo, mat.clone());
    registerPart(mesh, structureId, system, extra);
    return mesh;
  };

  const gyriTex = createBrainGyriTexture("#ecc4d4", "#7c425a");
  const foliaTex = createBrainGyriTexture("#e3b3c5", "#6f3a4f", true);
  const muscleTex = createMuscleFiberTexture("#be444a", "#6b1c21", false);
  const muscleVertTex = createMuscleFiberTexture("#c2474c", "#6b1c21", true);
  const pleuraTex = createPleuraLobuleTexture();
  const boneTex = createBonePorosityTexture();

  const gyriBump = createOrganicBumpTexture("gyri");
  const fiberBump = createOrganicBumpTexture("fibers");
  const lobuleBump = createOrganicBumpTexture("lobular");
  const granularBump = createOrganicBumpTexture("granular");

  disposables.push(
    gyriTex,
    foliaTex,
    muscleTex,
    muscleVertTex,
    pleuraTex,
    boneTex,
    gyriBump,
    fiberBump,
    lobuleBump,
    granularBump
  );

  const boneMat = new THREE.MeshStandardMaterial({
    color: 0xf3eee2,
    map: boneTex,
    roughness: 0.52,
    metalness: 0.05,
    transparent: true,
    opacity: 0.96,
  });
  const cartilageMat = new THREE.MeshStandardMaterial({
    color: 0xc8d8e8,
    roughness: 0.22,
    metalness: 0.02,
    transparent: true,
    opacity: 0.75,
  });
  const discMat = new THREE.MeshStandardMaterial({
    color: 0xa2bedc,
    roughness: 0.32,
    transparent: true,
    opacity: 0.92,
  });
  const brainMat = new THREE.MeshStandardMaterial({
    map: gyriTex,
    bumpMap: gyriBump,
    bumpScale: 0.016,
    roughness: 0.36,
    metalness: 0.04,
  });
  const cerebellumMat = new THREE.MeshStandardMaterial({
    map: foliaTex,
    bumpMap: fiberBump,
    bumpScale: 0.014,
    roughness: 0.4,
  });
  const nerveGoldMat = new THREE.MeshStandardMaterial({
    color: 0xf5c832,
    roughness: 0.25,
    metalness: 0.09,
  });
  const peripheralNerveMat = new THREE.MeshStandardMaterial({
    color: 0xedd055,
    roughness: 0.3,
  });
  const sinusBlueMat = new THREE.MeshStandardMaterial({
    color: 0x3865b2,
    roughness: 0.28,
    transparent: true,
    opacity: 0.88,
  });
  const heartMuscleMat = new THREE.MeshStandardMaterial({
    map: muscleTex,
    bumpMap: fiberBump,
    bumpScale: 0.012,
    color: 0xc22d3b,
    roughness: 0.26,
    metalness: 0.04,
  });
  const skeletalMuscleMat = new THREE.MeshStandardMaterial({
    map: muscleVertTex,
    bumpMap: fiberBump,
    bumpScale: 0.014,
    color: 0xc8464b,
    roughness: 0.42,
    metalness: 0.02,
  });
  const tendonMat = new THREE.MeshStandardMaterial({
    color: 0xeae5db,
    roughness: 0.35,
    metalness: 0.02,
  });
  const arteryMat = new THREE.MeshStandardMaterial({
    color: 0xdc1e2e,
    roughness: 0.22,
    metalness: 0.08,
  });
  const veinMat = new THREE.MeshStandardMaterial({
    color: 0x1659d8,
    roughness: 0.26,
    metalness: 0.06,
  });
  const valveMat = new THREE.MeshStandardMaterial({
    color: 0xf3f2ee,
    roughness: 0.18,
    metalness: 0.05,
    transparent: true,
    opacity: 0.85,
  });
  const conductionMat = new THREE.MeshStandardMaterial({
    color: 0xefd852,
    roughness: 0.28,
    metalness: 0.08,
  });
  const tracheaMat = new THREE.MeshStandardMaterial({
    color: 0xd2e4f7,
    roughness: 0.32,
  });
  const lungMat = new THREE.MeshStandardMaterial({
    map: pleuraTex,
    bumpMap: lobuleBump,
    bumpScale: 0.009,
    color: 0xf5b8c4,
    roughness: 0.36,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
  });
  const diaphragmMat = new THREE.MeshStandardMaterial({
    map: muscleTex,
    color: 0xad4747,
    roughness: 0.46,
    side: THREE.DoubleSide,
  });
  const liverMat = new THREE.MeshStandardMaterial({
    color: 0x822d28,
    bumpMap: granularBump,
    bumpScale: 0.007,
    roughness: 0.24,
    metalness: 0.04,
  });
  const gallbladderMat = new THREE.MeshStandardMaterial({
    color: 0x2d8a5c,
    roughness: 0.24,
    metalness: 0.06,
  });
  const stomachMat = new THREE.MeshStandardMaterial({
    color: 0xde947b,
    roughness: 0.36,
  });
  const pancreasMat = new THREE.MeshStandardMaterial({
    color: 0xe2c278,
    bumpMap: granularBump,
    bumpScale: 0.012,
    roughness: 0.46,
  });
  const spleenMat = new THREE.MeshStandardMaterial({
    color: 0x73294b,
    roughness: 0.28,
  });
  const colonMat = new THREE.MeshStandardMaterial({
    color: 0xcc8270,
    roughness: 0.42,
  });
  const smallBowelMat = new THREE.MeshStandardMaterial({
    color: 0xe2a392,
    roughness: 0.38,
  });
  const kidneyMat = new THREE.MeshStandardMaterial({
    color: 0x94343b,
    roughness: 0.26,
  });
  const adrenalMat = new THREE.MeshStandardMaterial({
    color: 0xdec048,
    roughness: 0.42,
  });
  const ureterMat = new THREE.MeshStandardMaterial({
    color: 0xe0b680,
    roughness: 0.4,
  });
  const skinMaps = createSkinMaps();
  disposables.push(skinMaps.albedo, skinMaps.bump, skinMaps.roughness);
  const skinShellMat = createRealisticSkinMaterial(skinMaps);
  const lymphMat = new THREE.MeshStandardMaterial({
    color: 0x1fa855,
    roughness: 0.3,
    metalness: 0.06,
  });
  const thymusMat = new THREE.MeshStandardMaterial({
    color: 0x2bbf66,
    roughness: 0.36,
    metalness: 0.04,
  });
  const uterineMat = new THREE.MeshStandardMaterial({
    color: 0xc8526b,
    roughness: 0.38,
    metalness: 0.04,
  });
  const ovaryMat = new THREE.MeshStandardMaterial({
    color: 0xf0d8dc,
    roughness: 0.32,
    metalness: 0.02,
  });
  const prostateMat = new THREE.MeshStandardMaterial({
    color: 0xb8885c,
    roughness: 0.36,
    metalness: 0.04,
  });
  const testisMat = new THREE.MeshStandardMaterial({
    color: 0xdec0a6,
    roughness: 0.28,
    metalness: 0.02,
  });
  const erectileMat = new THREE.MeshStandardMaterial({
    color: 0xa84252,
    roughness: 0.32,
    metalness: 0.04,
  });
  const mammaryMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(SKIN_TONE_PRESETS[1].hex),
    map: skinMaps.albedo,
    bumpMap: skinMaps.bump,
    bumpScale: 0.0022,
    roughness: 0.54,
    metalness: 0.01,
    sheen: 0.24,
    sheenColor: new THREE.Color(SKIN_TONE_PRESETS[1].sheenHex),
    sheenRoughness: 0.6,
    side: THREE.FrontSide,
  });

  disposables.push(
    boneMat,
    cartilageMat,
    discMat,
    brainMat,
    cerebellumMat,
    nerveGoldMat,
    peripheralNerveMat,
    sinusBlueMat,
    heartMuscleMat,
    skeletalMuscleMat,
    tendonMat,
    arteryMat,
    veinMat,
    valveMat,
    conductionMat,
    tracheaMat,
    lungMat,
    diaphragmMat,
    liverMat,
    gallbladderMat,
    stomachMat,
    pancreasMat,
    spleenMat,
    colonMat,
    smallBowelMat,
    kidneyMat,
    adrenalMat,
    ureterMat,
    skinShellMat,
    lymphMat,
    thymusMat,
    uterineMat,
    ovaryMat,
    prostateMat,
    testisMat,
    erectileMat,
    mammaryMat
  );

  // Integumentary synthetic loft omitted (real Z-Anatomy GLB assets cover 8 core anatomical systems)

  // =====================================================================
  // 1. SKELETAL SYSTEM
  // =====================================================================
  const craniumPts = [
    new THREE.Vector2(0.02, -0.14),
    new THREE.Vector2(0.115, -0.1),
    new THREE.Vector2(0.14, 0.0),
    new THREE.Vector2(0.132, 0.12),
    new THREE.Vector2(0.085, 0.2),
    new THREE.Vector2(0.001, 0.225),
  ];
  const craniumGeo = new THREE.LatheGeometry(craniumPts, 24);
  craniumGeo.scale(0.92, 1.0, 1.12);
  const craniumMesh = new THREE.Mesh(craniumGeo, boneMat.clone());
  craniumMesh.position.set(0, 2.15, -0.015);
  registerPart(craniumMesh, "skeleton", "skeletal");

  for (const side of [-1, 1] as const) {
    const orbit = new THREE.Mesh(
      new THREE.TorusGeometry(0.031, 0.0095, 8, 18),
      boneMat.clone()
    );
    orbit.position.set(side * 0.048, 2.13, 0.118);
    orbit.rotation.y = side * 0.14;
    registerPart(orbit, "skeleton", "skeletal");

    addTube(
      [
        new THREE.Vector3(side * 0.072, 2.105, 0.112),
        new THREE.Vector3(side * 0.118, 2.095, 0.06),
        new THREE.Vector3(side * 0.115, 2.085, 0.0),
      ],
      0.011,
      boneMat,
      "skeleton",
      "skeletal",
      10,
      8
    );
  }

  const maxillaGeo = new THREE.CylinderGeometry(0.052, 0.046, 0.065, 14);
  maxillaGeo.scale(1.15, 1, 0.85);
  const maxilla = new THREE.Mesh(maxillaGeo, boneMat.clone());
  maxilla.position.set(0, 2.045, 0.105);
  registerPart(maxilla, "skeleton", "skeletal");

  addTube(
    [
      new THREE.Vector3(-0.095, 2.065, 0.015),
      new THREE.Vector3(-0.088, 1.985, 0.045),
      new THREE.Vector3(-0.042, 1.945, 0.112),
      new THREE.Vector3(0.0, 1.94, 0.125),
      new THREE.Vector3(0.042, 1.945, 0.112),
      new THREE.Vector3(0.088, 1.985, 0.045),
      new THREE.Vector3(0.095, 2.065, 0.015),
    ],
    0.016,
    boneMat,
    "skeleton",
    "skeletal",
    20,
    8
  );

  for (let i = 0; i < 22; i++) {
    const t = i / 21;
    const y = 0.2 + t * 1.66;
    const zCurve = -0.105 - Math.sin(t * Math.PI * 1.85) * 0.032 + (t > 0.7 ? (t - 0.7) * 0.15 : 0);
    const vRadius = 0.042 - t * 0.016;
    const vHeight = 0.052 - t * 0.015;

    const vPos = new THREE.Vector3(0, y, zCurve);
    const vBody = new THREE.Mesh(
      new THREE.CylinderGeometry(vRadius, vRadius * 1.04, vHeight, 12),
      boneMat.clone()
    );
    vBody.position.copy(vPos);
    registerPart(vBody, "skeleton", "skeletal");

    const spinous = new THREE.Mesh(
      new THREE.BoxGeometry(0.012, 0.022, 0.055),
      boneMat.clone()
    );
    spinous.position.set(0, y - 0.008, zCurve - vRadius - 0.022);
    spinous.rotation.x = 0.35;
    registerPart(spinous, "skeleton", "skeletal");

    if (i < 21) {
      const disc = new THREE.Mesh(
        new THREE.CylinderGeometry(vRadius * 0.98, vRadius * 0.98, 0.016, 12),
        discMat.clone()
      );
      disc.position.set(0, y + vHeight * 0.65, zCurve);
      registerPart(disc, "skeleton", "skeletal");
    }
  }

  const sacrumGeo = new THREE.ConeGeometry(0.075, 0.22, 10);
  sacrumGeo.rotateX(Math.PI);
  sacrumGeo.scale(1.3, 1, 0.52);
  const sacrum = new THREE.Mesh(sacrumGeo, boneMat.clone());
  sacrum.position.set(0, 0.06, -0.125);
  sacrum.rotation.x = 0.22;
  registerPart(sacrum, "skeleton", "skeletal");

  const manubriumShape = new THREE.Shape();
  manubriumShape.moveTo(-0.048, 0.042);
  manubriumShape.lineTo(0.048, 0.042);
  manubriumShape.lineTo(0.032, -0.04);
  manubriumShape.lineTo(-0.032, -0.04);
  manubriumShape.closePath();
  const manubriumGeo = new THREE.ExtrudeGeometry(manubriumShape, {
    depth: 0.018,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.005,
    bevelSegments: 2,
  });
  const manubrium = new THREE.Mesh(manubriumGeo, boneMat.clone());
  manubrium.position.set(0, 1.49, 0.165);
  manubrium.rotation.x = -0.16;
  registerPart(manubrium, "skeleton", "skeletal");
  disposables.push(manubriumGeo);

  const sternumBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.046, 0.24, 0.018),
    boneMat.clone()
  );
  sternumBody.position.set(0, 1.32, 0.185);
  sternumBody.rotation.x = -0.04;
  registerPart(sternumBody, "skeleton", "skeletal");

  for (let r = 0; r < 12; r++) {
    const t = r / 11;
    const ribY = 1.52 - t * 0.66;
    const ribWidth = 0.145 + Math.sin(t * Math.PI * 0.85) * 0.125;
    const ribDepth = 0.14 + Math.sin(t * Math.PI * 0.85) * 0.065;
    const spineZ = -0.125;

    for (const side of [-1, 1] as const) {
      const endAntY = ribY - 0.075 - t * 0.05;
      const isFloating = r >= 10;
      const isFalse = r >= 7 && r < 10;
      const pts = isFloating
        ? [
            new THREE.Vector3(side * 0.03, ribY, spineZ),
            new THREE.Vector3(side * ribWidth * 0.88, ribY - 0.04, spineZ + 0.03),
            new THREE.Vector3(side * ribWidth * 0.94, ribY - 0.09, 0.02),
          ]
        : [
            new THREE.Vector3(side * 0.03, ribY, spineZ),
            new THREE.Vector3(side * ribWidth * 0.72, ribY - 0.02, spineZ - 0.015),
            new THREE.Vector3(side * ribWidth, ribY - 0.045, 0.02),
            new THREE.Vector3(
              side * (isFalse ? ribWidth * 0.56 : 0.095),
              endAntY,
              ribDepth * 0.72
            ),
          ];

      addTube(pts, 0.011, boneMat, "skeleton", "skeletal", 22, 8);

      if (!isFloating) {
        const sternTargetY = r < 7 ? endAntY + 0.012 : 1.15;
        const sternTargetX = side * (r < 7 ? 0.028 : 0.075);
        addTube(
          [
            pts[pts.length - 1],
            new THREE.Vector3(
              (pts[pts.length - 1].x + sternTargetX) * 0.5,
              (pts[pts.length - 1].y + sternTargetY) * 0.5,
              0.185
            ),
            new THREE.Vector3(sternTargetX, sternTargetY, 0.188),
          ],
          0.01,
          cartilageMat,
          "skeleton",
          "skeletal",
          10,
          7
        );
      }
    }
  }

  const scapShape = new THREE.Shape();
  scapShape.moveTo(0, 0.14);
  scapShape.lineTo(0.14, 0.12);
  scapShape.lineTo(0.03, -0.15);
  scapShape.closePath();
  const scapGeo = new THREE.ExtrudeGeometry(scapShape, {
    depth: 0.014,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.004,
    bevelSegments: 2,
  });

  for (const side of [-1, 1] as const) {
    addTube(
      [
        new THREE.Vector3(side * 0.03, 1.54, 0.16),
        new THREE.Vector3(side * 0.15, 1.56, 0.145),
        new THREE.Vector3(side * 0.27, 1.55, 0.05),
        new THREE.Vector3(side * 0.355, 1.545, -0.01),
      ],
      0.0155,
      boneMat,
      "skeleton",
      "skeletal",
      14,
      8
    );

    const scap = new THREE.Mesh(scapGeo.clone(), boneMat.clone());
    scap.position.set(side * 0.13, 1.37, -0.18);
    scap.scale.x = side;
    scap.rotation.y = side * -0.28;
    scap.rotation.x = 0.08;
    registerPart(scap, "skeleton", "skeletal");

    const iliumShape = new THREE.Shape();
    iliumShape.moveTo(0.04, 0.04);
    iliumShape.quadraticCurveTo(0.18, 0.17, 0.24, 0.07);
    iliumShape.quadraticCurveTo(0.24, -0.08, 0.16, -0.14);
    iliumShape.lineTo(0.08, -0.18);
    iliumShape.quadraticCurveTo(0.04, -0.08, 0.04, 0.04);
    const iliumGeo = new THREE.ExtrudeGeometry(iliumShape, {
      depth: 0.024,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.007,
      bevelSegments: 2,
    });
    const ilium = new THREE.Mesh(iliumGeo, boneMat.clone());
    ilium.position.set(side * 0.035, 0.04, -0.065);
    ilium.scale.x = side;
    ilium.rotation.y = side * -0.52;
    registerPart(ilium, "skeleton", "skeletal");
    disposables.push(iliumGeo);

    addTube(
      [
        new THREE.Vector3(0, -0.07, 0.11),
        new THREE.Vector3(side * 0.12, -0.06, 0.075),
        new THREE.Vector3(side * 0.165, -0.04, -0.01),
      ],
      0.018,
      boneMat,
      "skeleton",
      "skeletal",
      12,
      8
    );
  }
  disposables.push(scapGeo);

  for (const side of [-1, 1] as const) {
    const shoulder = new THREE.Vector3(side * 0.355, 1.49, -0.015);
    const elbow = new THREE.Vector3(side * 0.405, 0.94, -0.005);
    const wristRad = new THREE.Vector3(side * 0.475, 0.36, 0.055);
    const wristUln = new THREE.Vector3(side * 0.44, 0.36, 0.035);

    const humerus = createLongBoneGeometry(shoulder, elbow, 0.022, 0.04, 0.034);
    const hMesh = new THREE.Mesh(humerus.geometry, boneMat.clone());
    hMesh.position.copy(humerus.position);
    hMesh.quaternion.copy(humerus.quaternion);
    registerPart(hMesh, "upper_limb_bones", "skeletal");

    const radius = createLongBoneGeometry(
      new THREE.Vector3(elbow.x + side * 0.016, elbow.y - 0.01, elbow.z + 0.012),
      wristRad,
      0.014,
      0.02,
      0.026
    );
    const rMesh = new THREE.Mesh(radius.geometry, boneMat.clone());
    rMesh.position.copy(radius.position);
    rMesh.quaternion.copy(radius.quaternion);
    registerPart(rMesh, "upper_limb_bones", "skeletal");

    const ulna = createLongBoneGeometry(
      new THREE.Vector3(elbow.x - side * 0.014, elbow.y + 0.01, elbow.z - 0.01),
      wristUln,
      0.013,
      0.024,
      0.017
    );
    const uMesh = new THREE.Mesh(ulna.geometry, boneMat.clone());
    uMesh.position.copy(ulna.position);
    uMesh.quaternion.copy(ulna.quaternion);
    registerPart(uMesh, "upper_limb_bones", "skeletal");

    const carpal = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.042, 0.024), boneMat.clone());
    carpal.position.set(side * 0.46, 0.33, 0.045);
    carpal.rotation.z = side * 0.08;
    registerPart(carpal, "upper_limb_bones", "skeletal");

    for (let f = 0; f < 5; f++) {
      const fx = side * (0.432 + f * 0.014);
      const fLen = f === 0 ? 0.085 : 0.135 - Math.abs(f - 2) * 0.015;
      const fingerStart = new THREE.Vector3(fx, 0.31, 0.048);
      const fingerEnd = new THREE.Vector3(
        fx + (f === 0 ? side * 0.032 : side * 0.008),
        0.31 - fLen,
        0.056
      );
      const phal = createLongBoneGeometry(fingerStart, fingerEnd, 0.006, 0.009, 0.0065);
      const pMesh = new THREE.Mesh(phal.geometry, boneMat.clone());
      pMesh.position.copy(phal.position);
      pMesh.quaternion.copy(phal.quaternion);
      registerPart(pMesh, "upper_limb_bones", "skeletal");
    }

    const hipSocket = new THREE.Vector3(side * 0.168, -0.025, 0.0);
    const greaterTroch = new THREE.Vector3(side * 0.222, -0.055, -0.01);
    const knee = new THREE.Vector3(side * 0.168, -0.82, 0.015);
    const ankle = new THREE.Vector3(side * 0.158, -1.54, 0.0);

    const fHead = new THREE.Mesh(new THREE.SphereGeometry(0.036, 14, 12), boneMat.clone());
    fHead.position.copy(hipSocket);
    registerPart(fHead, "lower_limb_bones", "skeletal");

    const fNeck = createLongBoneGeometry(hipSocket, greaterTroch, 0.019, 0.026, 0.024);
    const fnMesh = new THREE.Mesh(fNeck.geometry, boneMat.clone());
    fnMesh.position.copy(fNeck.position);
    fnMesh.quaternion.copy(fNeck.quaternion);
    registerPart(fnMesh, "lower_limb_bones", "skeletal");

    const femur = createLongBoneGeometry(greaterTroch, knee, 0.027, 0.044, 0.046);
    const femMesh = new THREE.Mesh(femur.geometry, boneMat.clone());
    femMesh.position.copy(femur.position);
    femMesh.quaternion.copy(femur.quaternion);
    registerPart(femMesh, "lower_limb_bones", "skeletal");

    const patella = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 10), boneMat.clone());
    patella.scale.set(1.0, 1.15, 0.55);
    patella.position.set(side * 0.168, -0.81, 0.068);
    registerPart(patella, "lower_limb_bones", "skeletal");

    const tibia = createLongBoneGeometry(
      new THREE.Vector3(knee.x - side * 0.008, knee.y - 0.03, knee.z),
      ankle,
      0.024,
      0.044,
      0.035
    );
    const tibMesh = new THREE.Mesh(tibia.geometry, boneMat.clone());
    tibMesh.position.copy(tibia.position);
    tibMesh.quaternion.copy(tibia.quaternion);
    registerPart(tibMesh, "lower_limb_bones", "skeletal");

    const fibula = createLongBoneGeometry(
      new THREE.Vector3(knee.x + side * 0.038, knee.y - 0.06, knee.z - 0.022),
      new THREE.Vector3(ankle.x + side * 0.032, ankle.y - 0.015, ankle.z - 0.012),
      0.011,
      0.02,
      0.018
    );
    const fibMesh = new THREE.Mesh(fibula.geometry, boneMat.clone());
    fibMesh.position.copy(fibula.position);
    fibMesh.quaternion.copy(fibula.quaternion);
    registerPart(fibMesh, "lower_limb_bones", "skeletal");

    const calcaneus = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.058, 0.08), boneMat.clone());
    calcaneus.position.set(side * 0.158, -1.605, -0.025);
    registerPart(calcaneus, "lower_limb_bones", "skeletal");

    addTube(
      [
        new THREE.Vector3(side * 0.158, -1.585, -0.01),
        new THREE.Vector3(side * 0.16, -1.595, 0.065),
        new THREE.Vector3(side * 0.158, -1.628, 0.155),
      ],
      0.026,
      boneMat,
      "lower_limb_bones",
      "skeletal",
      12,
      8
    );
  }

  // =====================================================================
  // 2. MUSCULAR SYSTEM
  // =====================================================================
  for (const side of [-1, 1] as const) {
    const scm = createMuscleBellyGeometry(
      new THREE.Vector3(side * 0.092, 1.98, -0.03),
      new THREE.Vector3(side * 0.028, 1.56, 0.155),
      0.022,
      0.9,
      0.65
    );
    const scmMesh = new THREE.Mesh(scm.geometry, skeletalMuscleMat.clone());
    scmMesh.position.copy(scm.position);
    scmMesh.quaternion.copy(scm.quaternion);
    registerPart(scmMesh, "pectoralis_deltoid", "muscular");

    const pec = new THREE.Mesh(new THREE.SphereGeometry(0.145, 16, 14), skeletalMuscleMat.clone());
    pec.scale.set(1.05, 0.72, 0.42);
    pec.position.set(side * 0.145, 1.38, 0.17);
    pec.rotation.z = side * -0.14;
    registerPart(pec, "pectoralis_deltoid", "muscular");

    const deltoid = createMuscleBellyGeometry(
      new THREE.Vector3(side * 0.34, 1.57, 0.0),
      new THREE.Vector3(side * 0.39, 1.24, 0.0),
      0.068,
      0.95,
      1.05,
      0.38
    );
    const deltMesh = new THREE.Mesh(deltoid.geometry, skeletalMuscleMat.clone());
    deltMesh.position.copy(deltoid.position);
    deltMesh.quaternion.copy(deltoid.quaternion);
    registerPart(deltMesh, "pectoralis_deltoid", "muscular");

    const oblique = createMuscleBellyGeometry(
      new THREE.Vector3(side * 0.255, 0.88, 0.04),
      new THREE.Vector3(side * 0.225, 0.14, 0.06),
      0.062,
      0.7,
      1.25
    );
    const obMesh = new THREE.Mesh(oblique.geometry, skeletalMuscleMat.clone());
    obMesh.position.copy(oblique.position);
    obMesh.quaternion.copy(oblique.quaternion);
    registerPart(obMesh, "pectoralis_deltoid", "muscular");

    for (let ab = 0; ab < 4; ab++) {
      const belly = new THREE.Mesh(
        new THREE.BoxGeometry(0.072, 0.135, 0.028),
        skeletalMuscleMat.clone()
      );
      belly.position.set(side * 0.048, 0.92 - ab * 0.165, 0.17 - ab * 0.008);
      registerPart(belly, "pectoralis_deltoid", "muscular");
    }

    const trap = createMuscleBellyGeometry(
      new THREE.Vector3(side * 0.04, 1.94, -0.095),
      new THREE.Vector3(side * 0.29, 1.48, -0.115),
      0.075,
      1.1,
      0.55
    );
    const trapMesh = new THREE.Mesh(trap.geometry, skeletalMuscleMat.clone());
    trapMesh.position.copy(trap.position);
    trapMesh.quaternion.copy(trap.quaternion);
    registerPart(trapMesh, "pectoralis_deltoid", "muscular");

    const lat = createMuscleBellyGeometry(
      new THREE.Vector3(side * 0.31, 1.32, -0.11),
      new THREE.Vector3(side * 0.11, 0.56, -0.155),
      0.095,
      1.15,
      0.48
    );
    const latMesh = new THREE.Mesh(lat.geometry, skeletalMuscleMat.clone());
    latMesh.position.copy(lat.position);
    latMesh.quaternion.copy(lat.quaternion);
    registerPart(latMesh, "pectoralis_deltoid", "muscular");

    const biceps = createMuscleBellyGeometry(
      new THREE.Vector3(side * 0.365, 1.4, 0.03),
      new THREE.Vector3(side * 0.405, 0.95, 0.032),
      0.048,
      0.92,
      0.95
    );
    const bicMesh = new THREE.Mesh(biceps.geometry, skeletalMuscleMat.clone());
    bicMesh.position.copy(biceps.position);
    bicMesh.quaternion.copy(biceps.quaternion);
    registerPart(bicMesh, "biceps_forearm", "muscular");

    const triceps = createMuscleBellyGeometry(
      new THREE.Vector3(side * 0.365, 1.42, -0.042),
      new THREE.Vector3(side * 0.402, 0.96, -0.038),
      0.048,
      0.94,
      0.9
    );
    const triMesh = new THREE.Mesh(triceps.geometry, skeletalMuscleMat.clone());
    triMesh.position.copy(triceps.position);
    triMesh.quaternion.copy(triceps.quaternion);
    registerPart(triMesh, "biceps_forearm", "muscular");

    const foreFlex = createMuscleBellyGeometry(
      new THREE.Vector3(side * 0.402, 0.93, 0.025),
      new THREE.Vector3(side * 0.458, 0.39, 0.055),
      0.042,
      0.95,
      0.88,
      0.28
    );
    const ffMesh = new THREE.Mesh(foreFlex.geometry, skeletalMuscleMat.clone());
    ffMesh.position.copy(foreFlex.position);
    ffMesh.quaternion.copy(foreFlex.quaternion);
    registerPart(ffMesh, "biceps_forearm", "muscular");

    const foreExt = createMuscleBellyGeometry(
      new THREE.Vector3(side * 0.415, 0.93, -0.022),
      new THREE.Vector3(side * 0.468, 0.4, 0.025),
      0.038,
      0.92,
      0.88,
      0.28
    );
    const feMesh = new THREE.Mesh(foreExt.geometry, skeletalMuscleMat.clone());
    feMesh.position.copy(foreExt.position);
    feMesh.quaternion.copy(foreExt.quaternion);
    registerPart(feMesh, "biceps_forearm", "muscular");

    const glut = new THREE.Mesh(new THREE.SphereGeometry(0.115, 16, 14), skeletalMuscleMat.clone());
    glut.scale.set(0.95, 1.05, 0.65);
    glut.position.set(side * 0.14, -0.02, -0.145);
    registerPart(glut, "quadriceps_hamstrings", "muscular");

    const rectFem = createMuscleBellyGeometry(
      new THREE.Vector3(side * 0.175, -0.04, 0.068),
      new THREE.Vector3(side * 0.168, -0.78, 0.06),
      0.055,
      0.92,
      0.92,
      0.38
    );
    const rfMesh = new THREE.Mesh(rectFem.geometry, skeletalMuscleMat.clone());
    rfMesh.position.copy(rectFem.position);
    rfMesh.quaternion.copy(rectFem.quaternion);
    registerPart(rfMesh, "quadriceps_hamstrings", "muscular");

    const vastLat = createMuscleBellyGeometry(
      new THREE.Vector3(side * 0.23, -0.1, 0.015),
      new THREE.Vector3(side * 0.205, -0.76, 0.02),
      0.058,
      0.85,
      1.05,
      0.42
    );
    const vlMesh = new THREE.Mesh(vastLat.geometry, skeletalMuscleMat.clone());
    vlMesh.position.copy(vastLat.position);
    vlMesh.quaternion.copy(vastLat.quaternion);
    registerPart(vlMesh, "quadriceps_hamstrings", "muscular");

    const vastMed = createMuscleBellyGeometry(
      new THREE.Vector3(side * 0.125, -0.2, 0.04),
      new THREE.Vector3(side * 0.132, -0.76, 0.045),
      0.048,
      0.88,
      0.95,
      0.66
    );
    const vmMesh = new THREE.Mesh(vastMed.geometry, skeletalMuscleMat.clone());
    vmMesh.position.copy(vastMed.position);
    vmMesh.quaternion.copy(vastMed.quaternion);
    registerPart(vmMesh, "quadriceps_hamstrings", "muscular");

    const hams = createMuscleBellyGeometry(
      new THREE.Vector3(side * 0.175, -0.08, -0.07),
      new THREE.Vector3(side * 0.165, -0.79, -0.055),
      0.065,
      0.95,
      0.85,
      0.44
    );
    const hamMesh = new THREE.Mesh(hams.geometry, skeletalMuscleMat.clone());
    hamMesh.position.copy(hams.position);
    hamMesh.quaternion.copy(hams.quaternion);
    registerPart(hamMesh, "quadriceps_hamstrings", "muscular");

    const gastroc = createMuscleBellyGeometry(
      new THREE.Vector3(side * 0.165, -0.84, -0.045),
      new THREE.Vector3(side * 0.155, -1.32, -0.048),
      0.06,
      1.05,
      0.88,
      0.34
    );
    const gMesh = new THREE.Mesh(gastroc.geometry, skeletalMuscleMat.clone());
    gMesh.position.copy(gastroc.position);
    gMesh.quaternion.copy(gastroc.quaternion);
    registerPart(gMesh, "quadriceps_hamstrings", "muscular");

    const achilles = createLongBoneGeometry(
      new THREE.Vector3(side * 0.155, -1.28, -0.052),
      new THREE.Vector3(side * 0.158, -1.59, -0.058),
      0.012,
      0.022,
      0.015
    );
    const achMesh = new THREE.Mesh(achilles.geometry, tendonMat.clone());
    achMesh.position.copy(achilles.position);
    achMesh.quaternion.copy(achilles.quaternion);
    registerPart(achMesh, "quadriceps_hamstrings", "muscular");

    const tibAnt = createMuscleBellyGeometry(
      new THREE.Vector3(side * 0.185, -0.88, 0.032),
      new THREE.Vector3(side * 0.168, -1.48, 0.032),
      0.03,
      0.85,
      1.0,
      0.32
    );
    const taMesh = new THREE.Mesh(tibAnt.geometry, skeletalMuscleMat.clone());
    taMesh.position.copy(tibAnt.position);
    taMesh.quaternion.copy(tibAnt.quaternion);
    registerPart(taMesh, "quadriceps_hamstrings", "muscular");
  }

  // =====================================================================
  // 3. NERVOUS SYSTEM
  // =====================================================================
  for (const side of [-1, 1] as const) {
    const hemiGeo = new THREE.SphereGeometry(0.115, 22, 18);
    hemiGeo.scale(0.56, 0.86, 1.15);
    const hemi = new THREE.Mesh(hemiGeo, brainMat.clone());
    hemi.position.set(side * 0.054, 2.2, -0.01);
    registerPart(hemi, "cerebrum", "nervous");

    const tempLobeGeo = new THREE.SphereGeometry(0.054, 14, 12);
    tempLobeGeo.scale(0.66, 0.65, 1.38);
    const tempLobe = new THREE.Mesh(tempLobeGeo, brainMat.clone());
    tempLobe.position.set(side * 0.072, 2.13, 0.012);
    tempLobe.rotation.x = 0.25;
    registerPart(tempLobe, "cerebrum", "nervous");

    const cbGeo = new THREE.SphereGeometry(0.056, 18, 14);
    cbGeo.scale(0.86, 0.72, 0.84);
    const cb = new THREE.Mesh(cbGeo, cerebellumMat.clone());
    cb.position.set(side * 0.044, 2.04, -0.095);
    registerPart(cb, "cerebellum", "nervous");
  }

  const cowPts = [
    new THREE.Vector3(0.0, 2.09, 0.072),
    new THREE.Vector3(0.038, 2.09, 0.045),
    new THREE.Vector3(0.044, 2.09, -0.005),
    new THREE.Vector3(0.0, 2.09, -0.034),
    new THREE.Vector3(-0.044, 2.09, -0.005),
    new THREE.Vector3(-0.038, 2.09, 0.045),
  ];
  const cowRing = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cowPts, true), 28, 0.0065, 8, true),
    arteryMat.clone()
  );
  registerPart(cowRing, "circle_of_willis", "nervous", { isVesselOrNerve: true });

  addTube(
    [
      new THREE.Vector3(0, 2.18, 0.115),
      new THREE.Vector3(0, 2.31, 0.03),
      new THREE.Vector3(0, 2.24, -0.115),
      new THREE.Vector3(0, 2.07, -0.145),
    ],
    0.0095,
    sinusBlueMat,
    "circle_of_willis",
    "nervous",
    20,
    8,
    { isVesselOrNerve: true }
  );

  addTube(
    [
      new THREE.Vector3(0, 2.11, -0.035),
      new THREE.Vector3(0, 1.98, -0.065),
      new THREE.Vector3(0, 1.72, -0.095),
      new THREE.Vector3(0, 1.25, -0.128),
      new THREE.Vector3(0, 0.65, -0.105),
    ],
    0.015,
    nerveGoldMat,
    "brainstem_cord",
    "nervous",
    32,
    10,
    { isVesselOrNerve: true }
  );

  for (const side of [-1, 1] as const) {
    addTube(
      [
        new THREE.Vector3(side * 0.03, 1.82, -0.05),
        new THREE.Vector3(side * 0.065, 1.54, 0.025),
        new THREE.Vector3(side * 0.095, 1.24, 0.045),
        new THREE.Vector3(side * 0.14, 0.94, 0.04),
      ],
      0.006,
      peripheralNerveMat,
      "brainstem_cord",
      "nervous",
      18,
      7,
      { isVesselOrNerve: true }
    );

    addTube(
      [
        new THREE.Vector3(side * 0.03, 1.76, -0.08),
        new THREE.Vector3(side * 0.14, 1.62, -0.025),
        new THREE.Vector3(side * 0.27, 1.54, 0.0),
        new THREE.Vector3(side * 0.355, 1.44, 0.0),
        new THREE.Vector3(side * 0.39, 1.15, 0.015),
        new THREE.Vector3(side * 0.41, 0.93, 0.018),
        new THREE.Vector3(side * 0.445, 0.62, 0.04),
        new THREE.Vector3(side * 0.46, 0.32, 0.05),
      ],
      0.0075,
      nerveGoldMat,
      "brachial_plexus",
      "nervous",
      24,
      8,
      { isVesselOrNerve: true }
    );

    addTube(
      [
        new THREE.Vector3(side * 0.04, 0.25, -0.105),
        new THREE.Vector3(side * 0.145, 0.01, -0.095),
        new THREE.Vector3(side * 0.185, -0.35, -0.068),
        new THREE.Vector3(side * 0.172, -0.78, -0.045),
        new THREE.Vector3(side * 0.158, -1.25, -0.03),
        new THREE.Vector3(side * 0.152, -1.55, -0.015),
      ],
      0.011,
      nerveGoldMat,
      "sciatic_nerve",
      "nervous",
      24,
      8,
      { isVesselOrNerve: true }
    );
  }

  // =====================================================================
  // 4. CARDIOVASCULAR SYSTEM
  // =====================================================================
  const heartPts = [
    new THREE.Vector2(0.001, -0.16),
    new THREE.Vector2(0.065, -0.11),
    new THREE.Vector2(0.115, -0.02),
    new THREE.Vector2(0.128, 0.06),
    new THREE.Vector2(0.105, 0.13),
    new THREE.Vector2(0.001, 0.15),
  ];
  const heartGeo = new THREE.LatheGeometry(heartPts, 22);
  heartGeo.scale(1.02, 1.0, 0.88);
  const heartMesh = new THREE.Mesh(heartGeo, heartMuscleMat.clone());
  heartMesh.position.set(0.055, 1.24, 0.095);
  heartMesh.rotation.z = 0.42;
  heartMesh.rotation.x = 0.22;
  registerPart(heartMesh, "heart", "cardiovascular", { isHeart: true });

  addTube(
    [
      new THREE.Vector3(0.03, 1.32, 0.16),
      new THREE.Vector3(0.075, 1.24, 0.185),
      new THREE.Vector3(0.115, 1.14, 0.175),
    ],
    0.0055,
    arteryMat,
    "heart",
    "cardiovascular",
    12,
    6,
    { isVesselOrNerve: true, isHeart: true }
  );

  for (const [vx, vy, vz, rotZ] of [
    [0.02, 1.34, 0.14, 0.12],
    [0.08, 1.32, 0.08, -0.08],
    [0.0, 1.2, 0.09, 0.15],
    [0.04, 1.22, 0.13, 0.05],
  ] as const) {
    const valve = new THREE.Mesh(
      new THREE.TorusGeometry(0.024, 0.006, 8, 14),
      valveMat.clone()
    );
    valve.position.set(vx, vy, vz);
    valve.rotation.z = rotZ;
    registerPart(valve, "cardiac_valves", "cardiovascular");
  }

  addTube(
    [
      new THREE.Vector3(0.05, 1.22, 0.09),
      new THREE.Vector3(0.02, 1.28, 0.02),
      new THREE.Vector3(-0.02, 1.35, -0.03),
    ],
    0.014,
    conductionMat,
    "cardiac_valves",
    "cardiovascular",
    16,
    8
  );

  const aortaPts = [
    new THREE.Vector3(0.04, 1.28, 0.08),
    new THREE.Vector3(0.02, 1.44, 0.02),
    new THREE.Vector3(0.0, 1.54, -0.02),
    new THREE.Vector3(-0.03, 1.52, -0.08),
    new THREE.Vector3(-0.05, 1.36, -0.11),
    new THREE.Vector3(-0.04, 0.75, -0.08),
    new THREE.Vector3(-0.02, -0.02, -0.05),
  ];
  addTube(aortaPts, 0.024, arteryMat, "aorta", "cardiovascular", 32, 10, { isVesselOrNerve: true });

  addTube(
    [
      new THREE.Vector3(0.01, 1.54, -0.01),
      new THREE.Vector3(-0.04, 1.68, 0.01),
      new THREE.Vector3(-0.05, 1.95, 0.02),
    ],
    0.01,
    arteryMat,
    "aorta",
    "cardiovascular",
    12,
    7,
    { isVesselOrNerve: true }
  );
  addTube(
    [
      new THREE.Vector3(-0.01, 1.54, -0.04),
      new THREE.Vector3(0.04, 1.72, -0.01),
      new THREE.Vector3(0.045, 1.96, 0.01),
    ],
    0.0085,
    arteryMat,
    "aorta",
    "cardiovascular",
    12,
    7,
    { isVesselOrNerve: true }
  );

  const vcPts = [
    new THREE.Vector3(-0.07, 1.48, 0.06),
    new THREE.Vector3(-0.06, 1.32, 0.08),
    new THREE.Vector3(-0.05, 0.72, -0.02),
    new THREE.Vector3(-0.03, 0.02, -0.03),
  ];
  addTube(vcPts, 0.026, veinMat, "vena_cava", "cardiovascular", 28, 10, { isVesselOrNerve: true });

  for (const side of [-1, 1] as const) {
    const ribY = 1.35;

    addTube(
      [
        new THREE.Vector3(side * 0.04, ribY, -0.09),
        new THREE.Vector3(side * 0.11, ribY - 0.02, 0.02),
        new THREE.Vector3(side * 0.13, ribY - 0.04, 0.11),
      ],
      0.0055,
      arteryMat,
      "intercostal_van",
      "cardiovascular",
      16,
      6,
      { isVesselOrNerve: true }
    );

    addTube(
      [
        new THREE.Vector3(side * 0.04, ribY - 0.008, -0.09),
        new THREE.Vector3(side * 0.11, ribY - 0.028, 0.02),
        new THREE.Vector3(side * 0.13, ribY - 0.048, 0.11),
      ],
      0.0065,
      veinMat,
      "intercostal_van",
      "cardiovascular",
      16,
      6,
      { isVesselOrNerve: true }
    );

    addTube(
      [
        new THREE.Vector3(side * 0.04, ribY - 0.016, -0.09),
        new THREE.Vector3(side * 0.11, ribY - 0.036, 0.02),
        new THREE.Vector3(side * 0.13, ribY - 0.056, 0.11),
      ],
      0.0045,
      peripheralNerveMat,
      "intercostal_van",
      "cardiovascular",
      16,
      6,
      { isVesselOrNerve: true }
    );
  }

  for (const side of [-1, 1] as const) {
    addTube(
      [
        new THREE.Vector3(side * 0.08, 0.01, 0.04),
        new THREE.Vector3(side * 0.14, -0.06, 0.08),
        new THREE.Vector3(side * 0.17, -0.32, 0.05),
        new THREE.Vector3(side * 0.16, -0.76, 0.02),
      ],
      0.014,
      arteryMat,
      "femoral_triangle",
      "cardiovascular",
      24,
      8,
      { isVesselOrNerve: true }
    );
    addTube(
      [
        new THREE.Vector3(side * 0.06, 0.01, 0.05),
        new THREE.Vector3(side * 0.12, -0.06, 0.09),
        new THREE.Vector3(side * 0.15, -0.32, 0.06),
        new THREE.Vector3(side * 0.14, -0.76, 0.03),
      ],
      0.016,
      veinMat,
      "femoral_triangle",
      "cardiovascular",
      24,
      8,
      { isVesselOrNerve: true }
    );
  }

  // =====================================================================
  // 5. RESPIRATORY SYSTEM
  // =====================================================================
  const tracheaPts = [
    new THREE.Vector3(0.0, 1.86, 0.02),
    new THREE.Vector3(0.0, 1.72, 0.03),
    new THREE.Vector3(0.0, 1.54, 0.03),
  ];
  addTube(tracheaPts, 0.03, tracheaMat, "trachea", "respiratory", 20, 12);

  addTube(
    [
      new THREE.Vector3(0.0, 1.54, 0.03),
      new THREE.Vector3(-0.07, 1.46, 0.03),
      new THREE.Vector3(-0.14, 1.4, 0.04),
    ],
    0.022,
    tracheaMat,
    "trachea",
    "respiratory",
    10,
    10
  );
  addTube(
    [
      new THREE.Vector3(0.0, 1.54, 0.03),
      new THREE.Vector3(0.09, 1.48, 0.03),
      new THREE.Vector3(0.16, 1.43, 0.04),
    ],
    0.019,
    tracheaMat,
    "trachea",
    "respiratory",
    10,
    10
  );

  for (const side of [-1, 1] as const) {
    const lungPts = [
      new THREE.Vector2(0.01, -0.24),
      new THREE.Vector2(0.16, -0.22),
      new THREE.Vector2(0.175, -0.06),
      new THREE.Vector2(0.145, 0.12),
      new THREE.Vector2(0.075, 0.24),
      new THREE.Vector2(0.001, 0.27),
    ];
    const lungGeo = new THREE.LatheGeometry(lungPts, 20);
    lungGeo.scale(0.86, 1.0, 0.96);
    const lung = new THREE.Mesh(lungGeo, lungMat.clone());
    lung.position.set(side * 0.185, 1.32, 0.06);
    lung.rotation.z = side * 0.1;
    registerPart(lung, "lungs", "respiratory");
  }

  const diagGeo = new THREE.CircleGeometry(0.32, 24);
  diagGeo.rotateX(-Math.PI / 2);
  const diaphragm = new THREE.Mesh(diagGeo, diaphragmMat.clone());
  diaphragm.position.set(0, 0.96, 0.05);
  diaphragm.scale.set(1.15, 0.55, 0.85);
  registerPart(diaphragm, "diaphragm", "respiratory");

  // =====================================================================
  // 6. DIGESTIVE & HEPATOBILIARY SYSTEM
  // =====================================================================
  const liverGeo = new THREE.SphereGeometry(0.175, 18, 16);
  liverGeo.scale(1.38, 0.82, 0.98);
  const liver = new THREE.Mesh(liverGeo, liverMat.clone());
  liver.position.set(-0.135, 0.78, 0.12);
  liver.rotation.z = -0.18;
  registerPart(liver, "liver_gallbladder", "digestive");

  const gb = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 10), gallbladderMat.clone());
  gb.scale.set(0.65, 1.3, 0.65);
  gb.position.set(-0.24, 0.68, 0.16);
  gb.rotation.z = 0.35;
  registerPart(gb, "liver_gallbladder", "digestive");

  const portalVein = new THREE.Mesh(
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.08, 0.74, 0.05),
        new THREE.Vector3(-0.04, 0.71, 0.07),
        new THREE.Vector3(-0.02, 0.67, 0.06),
      ]),
      12,
      0.009,
      8,
      false
    ),
    veinMat.clone()
  );
  const commonBileDuct = new THREE.Mesh(
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.22, 0.69, 0.15),
        new THREE.Vector3(-0.12, 0.68, 0.11),
        new THREE.Vector3(-0.03, 0.65, 0.07),
      ]),
      12,
      0.007,
      8,
      false
    ),
    gallbladderMat.clone()
  );
  const hepaticArteryProper = new THREE.Mesh(
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.0, 0.64, 0.02),
        new THREE.Vector3(-0.03, 0.66, 0.06),
        new THREE.Vector3(-0.05, 0.68, 0.08),
      ]),
      12,
      0.0075,
      8,
      false
    ),
    arteryMat.clone()
  );
  const splenicArtery = new THREE.Mesh(
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.03, 0.72, -0.02),
        new THREE.Vector3(0.11, 0.69, -0.025),
        new THREE.Vector3(0.17, 0.71, -0.035),
        new THREE.Vector3(0.24, 0.69, -0.055),
        new THREE.Vector3(0.28, 0.7, -0.075),
      ]),
      18,
      0.0075,
      8,
      false
    ),
    arteryMat.clone()
  );
  const leftGastricArtery = new THREE.Mesh(
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.03, 0.72, -0.02),
        new THREE.Vector3(0.06, 0.81, 0.01),
        new THREE.Vector3(0.04, 0.85, 0.015),
      ]),
      10,
      0.0065,
      8,
      false
    ),
    arteryMat.clone()
  );
  registerPart(portalVein, "portal_triad", "digestive", { isVesselOrNerve: true });
  registerPart(commonBileDuct, "portal_triad", "digestive", { isVesselOrNerve: true });
  registerPart(hepaticArteryProper, "portal_triad", "digestive", { isVesselOrNerve: true });
  registerPart(splenicArtery, "portal_triad", "digestive", { isVesselOrNerve: true });
  registerPart(leftGastricArtery, "portal_triad", "digestive", { isVesselOrNerve: true });

  const stomach = new THREE.Mesh(
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.04, 0.87, -0.01),
        new THREE.Vector3(0.17, 0.82, 0.04),
        new THREE.Vector3(0.21, 0.69, 0.085),
        new THREE.Vector3(0.12, 0.59, 0.08),
        new THREE.Vector3(0.02, 0.62, 0.055),
      ]),
      24,
      0.07,
      14,
      false
    ),
    stomachMat.clone()
  );
  registerPart(stomach, "stomach", "digestive");

  const pancreas = new THREE.Mesh(
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.04, 0.56, -0.01),
        new THREE.Vector3(0.06, 0.61, -0.025),
        new THREE.Vector3(0.22, 0.66, -0.05),
      ]),
      16,
      0.03,
      10,
      false
    ),
    pancreasMat.clone()
  );
  registerPart(pancreas, "stomach", "digestive");

  const spleenGeo = new THREE.SphereGeometry(0.09, 16, 14);
  spleenGeo.scale(0.58, 1.18, 0.88);
  const spleen = new THREE.Mesh(spleenGeo, spleenMat.clone());
  spleen.name = "Spleen (Splenic Lymphoid Parenchyma)";
  spleen.userData.meshDisplayName = "Spleen";
  spleen.position.set(0.3, 0.7, -0.08);
  spleen.rotation.z = 0.25;
  registerPart(spleen, "spleen_lymphoid", "lymphatic");

  const colonCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.22, 0.14, 0.07),
    new THREE.Vector3(-0.23, 0.51, 0.08),
    new THREE.Vector3(0.0, 0.49, 0.145),
    new THREE.Vector3(0.23, 0.58, 0.06),
    new THREE.Vector3(0.22, 0.15, 0.05),
    new THREE.Vector3(0.04, 0.01, 0.03),
    new THREE.Vector3(0.0, -0.14, -0.03),
  ]);
  const colon = new THREE.Mesh(
    new THREE.TubeGeometry(colonCurve, 48, 0.048, 12, false),
    colonMat.clone()
  );
  registerPart(colon, "intestines", "digestive");

  const smallBowel = new THREE.Mesh(
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.02, 0.52, 0.04),
        new THREE.Vector3(-0.11, 0.43, 0.08),
        new THREE.Vector3(0.11, 0.36, 0.09),
        new THREE.Vector3(-0.12, 0.28, 0.08),
        new THREE.Vector3(0.11, 0.21, 0.08),
        new THREE.Vector3(-0.08, 0.14, 0.07),
        new THREE.Vector3(-0.19, 0.14, 0.07),
      ]),
      48,
      0.028,
      10,
      false
    ),
    smallBowelMat.clone()
  );
  registerPart(smallBowel, "intestines", "digestive");

  // =====================================================================
  // 7. RENAL & URINARY SYSTEM
  // =====================================================================
  const buildKidney = (side: -1 | 1, y: number) => {
    const kMesh = new THREE.Mesh(
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * 0.14, y + 0.085, -0.09),
          new THREE.Vector3(side * 0.2, y, -0.095),
          new THREE.Vector3(side * 0.145, y - 0.085, -0.09),
        ]),
        16,
        0.046,
        12,
        false
      ),
      kidneyMat.clone()
    );
    kMesh.scale.set(1.0, 1.05, 0.72);
    registerPart(kMesh, "kidneys", "renal");

    const pelvis = new THREE.Mesh(
      new THREE.ConeGeometry(0.025, 0.048, 10),
      ureterMat.clone()
    );
    pelvis.position.set(side * 0.135, y - 0.005, -0.088);
    pelvis.rotation.z = side * Math.PI * 0.55;
    registerPart(pelvis, "kidneys", "renal");

    const adr = new THREE.Mesh(
      new THREE.ConeGeometry(0.034, 0.048, 8),
      adrenalMat.clone()
    );
    adr.position.set(side * 0.145, y + 0.125, -0.09);
    adr.rotation.z = side * -0.2;
    registerPart(adr, "kidneys", "renal");
  };

  buildKidney(-1, 0.51);
  buildKidney(1, 0.59);

  for (const side of [-1, 1] as const) {
    const startY = side === -1 ? 0.5 : 0.58;
    const ureter = new THREE.Mesh(
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * 0.13, startY, -0.085),
          new THREE.Vector3(side * 0.105, 0.24, -0.04),
          new THREE.Vector3(side * 0.048, -0.04, 0.045),
        ]),
        18,
        0.012,
        8,
        false
      ),
      ureterMat.clone()
    );
    registerPart(ureter, "ureters_bladder", "renal");
  }

  const bladder = new THREE.Mesh(
    new THREE.SphereGeometry(0.085, 18, 14),
    stomachMat.clone()
  );
  bladder.scale.set(1.08, 0.82, 0.94);
  bladder.position.set(0, -0.08, 0.065);
  registerPart(bladder, "ureters_bladder", "renal");

  for (const side of [-1, 1] as const) {
    const levatorGeo = new THREE.CylinderGeometry(0.12, 0.05, 0.14, 14, 1, true, 0, Math.PI);
    const levator = new THREE.Mesh(levatorGeo, diaphragmMat.clone());
    levator.position.set(side * 0.055, -0.145, 0.01);
    levator.rotation.z = side * 0.35;
    levator.rotation.y = side === -1 ? Math.PI * 0.5 : -Math.PI * 0.5;
    registerPart(levator, "pelvic_floor", "renal");
    disposables.push(levatorGeo);

    const obturatorNerve = new THREE.Mesh(
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * 0.06, 0.05, -0.06),
          new THREE.Vector3(side * 0.135, -0.08, 0.0),
          new THREE.Vector3(side * 0.145, -0.13, 0.06),
        ]),
        10,
        0.006,
        6,
        false
      ),
      peripheralNerveMat.clone()
    );
    registerPart(obturatorNerve, "pelvic_floor", "renal", {
      isVesselOrNerve: true,
    });
  }

  // =====================================================================
  // 7B. FEMALE REPRODUCTIVE ORGANS & EXTERNAL GENITALIA
  // =====================================================================
  const uterusPts = [
    new THREE.Vector2(0.005, -0.052),
    new THREE.Vector2(0.024, -0.038),
    new THREE.Vector2(0.036, 0.0),
    new THREE.Vector2(0.044, 0.032),
    new THREE.Vector2(0.04, 0.052),
    new THREE.Vector2(0.001, 0.058),
  ];
  const uterusGeo = new THREE.LatheGeometry(uterusPts, 20);
  uterusGeo.scale(1.0, 1.0, 0.68);
  const uterusMesh = new THREE.Mesh(uterusGeo, uterineMat.clone());
  uterusMesh.name = "Uterus (Fundus, Corpus & Internal Os)";
  uterusMesh.userData.meshDisplayName = "Uterus";
  uterusMesh.position.set(0, -0.048, 0.022);
  uterusMesh.rotation.x = 0.45;
  registerPart(uterusMesh, "female_reproductive", "renal", { sex: "female" });

  const cervixMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.018, 0.022, 0.04, 16),
    uterineMat.clone()
  );
  cervixMesh.name = "Uterine Cervix & External Os";
  cervixMesh.userData.meshDisplayName = "Uterine Cervix";
  cervixMesh.position.set(0, -0.095, -0.006);
  cervixMesh.rotation.x = 0.25;
  registerPart(cervixMesh, "female_reproductive", "renal", { sex: "female" });

  const vaginaCurvePts = [
    new THREE.Vector3(0, -0.102, -0.006),
    new THREE.Vector3(0, -0.145, 0.018),
    new THREE.Vector3(0, -0.188, 0.048),
  ];
  const vaginaMesh = addTube(vaginaCurvePts, 0.021, uterineMat, "female_reproductive", "renal", 16, 12, { sex: "female" });
  vaginaMesh.name = "Vaginal Canal & Fornices";
  vaginaMesh.userData.meshDisplayName = "Vaginal Canal";

  // External Female Genitalia (Clitoris, Vestibular Bulbs, Labia Minora/Majora, Mons Pubis)
  const femaleCutaneousMat = skinShellMat.clone();
  femaleCutaneousMat.transparent = false;
  femaleCutaneousMat.opacity = 1.0;
  femaleCutaneousMat.roughness = 0.56;
  disposables.push(femaleCutaneousMat);

  const femaleMons = new THREE.Mesh(
    new THREE.SphereGeometry(0.044, 16, 12),
    femaleCutaneousMat.clone()
  );
  femaleMons.scale.set(1.25, 0.85, 0.65);
  femaleMons.position.set(0, -0.125, 0.118);
  femaleMons.name = "Mons Pubis";
  femaleMons.userData.meshDisplayName = "Mons Pubis";
  femaleMons.userData.skinToneSync = true;
  registerPart(femaleMons, "female_external_genitalia", "renal", { sex: "female" });

  const clitMesh = addTube(
    [
      new THREE.Vector3(0, -0.145, 0.084),
      new THREE.Vector3(0, -0.148, 0.102),
      new THREE.Vector3(0, -0.162, 0.104),
    ],
    0.0065,
    erectileMat,
    "female_external_genitalia",
    "renal",
    10,
    8,
    { sex: "female" }
  );
  clitMesh.name = "Clitoral Body & Glans";
  clitMesh.userData.meshDisplayName = "Clitoral Body & Glans";

  for (const side of [-1, 1] as const) {
    const sideLabel = side === -1 ? "Right" : "Left";
    const tubePts = [
      new THREE.Vector3(side * 0.034, -0.025, 0.028),
      new THREE.Vector3(side * 0.068, -0.015, 0.03),
      new THREE.Vector3(side * 0.096, -0.02, 0.014),
      new THREE.Vector3(side * 0.106, -0.035, -0.005),
    ];
    const ft = addTube(tubePts, 0.0055, uterineMat, "female_reproductive", "renal", 14, 8, { sex: "female" });
    ft.name = `Fallopian Tube (Ampulla & Fimbriae - ${sideLabel})`;
    ft.userData.meshDisplayName = ft.name;

    const ovaryGeo = new THREE.SphereGeometry(0.018, 12, 10);
    ovaryGeo.scale(0.85, 1.45, 0.7);
    const ovaryMesh = new THREE.Mesh(ovaryGeo, ovaryMat.clone());
    ovaryMesh.name = `Ovary & Follicular Stroma (${sideLabel})`;
    ovaryMesh.userData.meshDisplayName = `Ovary (${sideLabel})`;
    ovaryMesh.position.set(side * 0.098, -0.04, -0.008);
    registerPart(ovaryMesh, "female_reproductive", "renal", { sex: "female" });

    // Ovarian ligament
    addTube(
      [
        new THREE.Vector3(side * 0.034, -0.032, 0.025),
        new THREE.Vector3(side * 0.095, -0.04, -0.005),
      ],
      0.003,
      tendonMat,
      "female_reproductive",
      "renal",
      8,
      6,
      { sex: "female" }
    );

    // Uterine artery crossing over ureter ('water under the bridge')
    addTube(
      [
        new THREE.Vector3(side * 0.08, -0.06, -0.03),
        new THREE.Vector3(side * 0.05, -0.065, 0.01),
        new THREE.Vector3(side * 0.035, -0.07, 0.035),
      ],
      0.004,
      arteryMat,
      "female_reproductive",
      "renal",
      10,
      6,
      { isVesselOrNerve: true, sex: "female" }
    );

    const labMajor = addTube(
      [
        new THREE.Vector3(side * 0.022, -0.145, 0.114),
        new THREE.Vector3(side * 0.03, -0.18, 0.072),
        new THREE.Vector3(side * 0.022, -0.195, 0.018),
      ],
      0.012,
      femaleCutaneousMat,
      "female_external_genitalia",
      "renal",
      12,
      8,
      { sex: "female" }
    );
    labMajor.name = `Labium Majus (${sideLabel})`;
    labMajor.userData.meshDisplayName = labMajor.name;
    labMajor.userData.skinToneSync = true;

    const labMinor = addTube(
      [
        new THREE.Vector3(side * 0.008, -0.158, 0.098),
        new THREE.Vector3(side * 0.014, -0.184, 0.066),
        new THREE.Vector3(side * 0.007, -0.192, 0.025),
      ],
      0.005,
      erectileMat,
      "female_external_genitalia",
      "renal",
      10,
      8,
      { sex: "female" }
    );
    labMinor.name = `Labium Minus (${sideLabel})`;
    labMinor.userData.meshDisplayName = labMinor.name;
  }

  // =====================================================================
  // 7C. MALE REPRODUCTIVE ORGANS (PROSTATE, TESTES, DUCTUS DEFERENS, PENIS)
  // =====================================================================
  const prostateGeo = new THREE.ConeGeometry(0.038, 0.046, 14);
  prostateGeo.rotateX(Math.PI);
  prostateGeo.scale(1.15, 0.9, 0.85);
  const prostateMesh = new THREE.Mesh(prostateGeo, prostateMat.clone());
  prostateMesh.name = "Prostate Gland (Peripheral & Transition Zones)";
  prostateMesh.userData.meshDisplayName = "Prostate Gland";
  prostateMesh.position.set(0, -0.13, 0.055);
  registerPart(prostateMesh, "male_reproductive", "renal", { sex: "male" });

  for (const side of [-1, 1] as const) {
    const sideLabel = side === -1 ? "Right" : "Left";
    const svGeo = new THREE.SphereGeometry(0.016, 10, 8);
    svGeo.scale(0.7, 1.8, 0.7);
    const svMesh = new THREE.Mesh(svGeo, prostateMat.clone());
    svMesh.name = `Seminal Vesicle (${sideLabel})`;
    svMesh.userData.meshDisplayName = svMesh.name;
    svMesh.position.set(side * 0.032, -0.105, 0.025);
    svMesh.rotation.z = side * -0.3;
    registerPart(svMesh, "male_reproductive", "renal", { sex: "male" });

    const testisGeo = new THREE.SphereGeometry(0.024, 14, 12);
    testisGeo.scale(0.8, 1.25, 0.8);
    const testisMesh = new THREE.Mesh(testisGeo, testisMat.clone());
    testisMesh.name = `Testis & Tunica Albuginea (${sideLabel})`;
    testisMesh.userData.meshDisplayName = `Testis (${sideLabel})`;
    testisMesh.position.set(side * 0.034, -0.21, 0.088);
    testisMesh.rotation.z = side * 0.12;
    registerPart(testisMesh, "male_reproductive", "renal", { sex: "male" });

    const epididGeo = new THREE.CylinderGeometry(0.007, 0.005, 0.045, 8);
    const epidMesh = new THREE.Mesh(epididGeo, prostateMat.clone());
    epidMesh.name = `Epididymis (${sideLabel})`;
    epidMesh.userData.meshDisplayName = epidMesh.name;
    epidMesh.position.set(side * 0.042, -0.205, 0.072);
    epidMesh.rotation.z = side * 0.15;
    registerPart(epidMesh, "male_reproductive", "renal", { sex: "male" });

    const vasPts = [
      new THREE.Vector3(side * 0.038, -0.22, 0.072),
      new THREE.Vector3(side * 0.07, -0.12, 0.09),
      new THREE.Vector3(side * 0.11, -0.05, 0.085),
      new THREE.Vector3(side * 0.085, 0.01, 0.04),
      new THREE.Vector3(side * 0.045, -0.06, 0.015),
      new THREE.Vector3(side * 0.016, -0.115, 0.038),
    ];
    const vas = addTube(vasPts, 0.004, ureterMat, "male_reproductive", "renal", 18, 6, { sex: "male" });
    vas.name = `Ductus (Vas) Deferens (${sideLabel})`;
    vas.userData.meshDisplayName = vas.name;
  }

  const shaftGeo = new THREE.CylinderGeometry(0.016, 0.018, 0.09, 12);
  shaftGeo.scale(1.2, 1, 0.9);
  const shaftMesh = new THREE.Mesh(shaftGeo, erectileMat.clone());
  shaftMesh.name = "Corpus Cavernosum & Penile Shaft";
  shaftMesh.userData.meshDisplayName = "Penile Shaft";
  shaftMesh.position.set(0, -0.175, 0.115);
  shaftMesh.rotation.x = -0.35;
  registerPart(shaftMesh, "male_reproductive", "renal", { sex: "male" });

  const glansGeo = new THREE.ConeGeometry(0.02, 0.028, 12);
  glansGeo.rotateX(-Math.PI * 0.5 - 0.35);
  const glansMesh = new THREE.Mesh(glansGeo, erectileMat.clone());
  glansMesh.name = "Glans Penis & Urethral Meatus";
  glansMesh.userData.meshDisplayName = "Glans Penis";
  glansMesh.position.set(0, -0.215, 0.138);
  registerPart(glansMesh, "male_reproductive", "renal", { sex: "male" });

  // =====================================================================
  // 8. LYMPHATIC SYSTEM (THYMUS, THORACIC DUCT, NODE CHAINS)
  // =====================================================================
  const addLymphNode = (pos: [number, number, number], r: number, label: string) => {
    const node = new THREE.Mesh(
      new THREE.SphereGeometry(r, 10, 8),
      lymphMat.clone()
    );
    node.name = label;
    node.userData.meshDisplayName = label;
    node.scale.set(0.85, 1.25, 0.78);
    node.position.set(...pos);
    registerPart(node, "thoracic_duct_lymphatics", "lymphatic", {
      isVesselOrNerve: true,
    });
  };

  // Cisterna chyli (L1-L2) & Thoracic duct
  const cisterna = new THREE.Mesh(
    new THREE.SphereGeometry(0.022, 12, 10),
    lymphMat.clone()
  );
  cisterna.name = "Cisterna Chyli";
  cisterna.userData.meshDisplayName = "Cisterna Chyli";
  cisterna.scale.set(0.9, 1.85, 0.85);
  cisterna.position.set(0.015, 0.52, -0.055);
  registerPart(cisterna, "thoracic_duct_lymphatics", "lymphatic", {
    isVesselOrNerve: true,
  });

  addTube(
    [
      new THREE.Vector3(0.015, 0.54, -0.055),
      new THREE.Vector3(0.018, 0.86, -0.055),
      new THREE.Vector3(0.014, 1.12, -0.052),
      new THREE.Vector3(-0.028, 1.34, -0.048),
      new THREE.Vector3(-0.068, 1.54, -0.018),
      new THREE.Vector3(-0.075, 1.57, 0.015),
    ],
    0.0085,
    lymphMat,
    "thoracic_duct_lymphatics",
    "lymphatic",
    28,
    8,
    { isVesselOrNerve: true }
  );

  // Right lymphatic duct
  addTube(
    [
      new THREE.Vector3(0.065, 1.46, -0.025),
      new THREE.Vector3(0.075, 1.56, 0.012),
    ],
    0.007,
    lymphMat,
    "thoracic_duct_lymphatics",
    "lymphatic",
    10,
    8,
    { isVesselOrNerve: true }
  );

  // Bilobed Thymus (anterior superior mediastinum)
  for (const side of [-1, 1] as const) {
    const thymusLobe = new THREE.Mesh(
      new THREE.SphereGeometry(0.036, 14, 12),
      thymusMat.clone()
    );
    thymusLobe.name = `Thymus Gland (${side === -1 ? "Right" : "Left"} Lobe)`;
    thymusLobe.userData.meshDisplayName = thymusLobe.name;
    thymusLobe.scale.set(0.72, 1.55, 0.52);
    thymusLobe.position.set(side * 0.024, 1.29, 0.072);
    thymusLobe.rotation.z = side * 0.14;
    registerPart(thymusLobe, "thoracic_duct_lymphatics", "lymphatic");
  }

  // Bilateral Lymphatic Trunks & Node Chains (Cervical, Axillary, Mediastinal, Para-aortic, Inguinal)
  for (const side of [-1, 1] as const) {
    const sideLabel = side === -1 ? "Right" : "Left";
    addTube(
      [
        new THREE.Vector3(side * 0.072, 1.82, -0.01),
        new THREE.Vector3(side * 0.078, 1.62, 0.0),
        new THREE.Vector3(side * 0.07, 1.52, 0.012),
      ],
      0.0055,
      lymphMat,
      "thoracic_duct_lymphatics",
      "lymphatic",
      14,
      6,
      { isVesselOrNerve: true }
    );
    addTube(
      [
        new THREE.Vector3(side * 0.28, 1.38, 0.01),
        new THREE.Vector3(side * 0.18, 1.48, 0.015),
        new THREE.Vector3(side * 0.072, 1.54, 0.015),
      ],
      0.0055,
      lymphMat,
      "thoracic_duct_lymphatics",
      "lymphatic",
      14,
      6,
      { isVesselOrNerve: true }
    );
    addTube(
      [
        new THREE.Vector3(side * 0.14, -0.02, 0.07),
        new THREE.Vector3(side * 0.09, 0.18, -0.02),
        new THREE.Vector3(side * 0.035, 0.42, -0.048),
        new THREE.Vector3(0.015, 0.52, -0.055),
      ],
      0.006,
      lymphMat,
      "thoracic_duct_lymphatics",
      "lymphatic",
      18,
      6,
      { isVesselOrNerve: true }
    );

    // Cervical nodes
    addLymphNode([side * 0.072, 1.79, -0.008], 0.013, `Deep Cervical Lymph Node (${sideLabel})`);
    addLymphNode([side * 0.076, 1.69, 0.0], 0.013, `Jugular Lymph Node (${sideLabel})`);
    addLymphNode([side * 0.088, 1.58, 0.012], 0.014, `Supraclavicular Lymph Node (${sideLabel})`);

    // Axillary nodes
    addLymphNode([side * 0.26, 1.38, 0.015], 0.014, `Central Axillary Lymph Node (${sideLabel})`);
    addLymphNode([side * 0.21, 1.45, 0.02], 0.013, `Apical Axillary Lymph Node (${sideLabel})`);
    addLymphNode([side * 0.28, 1.3, 0.035], 0.013, `Pectoral Axillary Lymph Node (${sideLabel})`);

    // Para-aortic & Inguinal nodes
    addLymphNode([side * 0.04, 0.44, -0.045], 0.013, `Para-aortic Lymph Node (${sideLabel})`);
    addLymphNode([side * 0.12, 0.08, 0.04], 0.014, `External Iliac Lymph Node (${sideLabel})`);
    addLymphNode([side * 0.145, -0.04, 0.072], 0.015, `Superficial Inguinal Lymph Node (${sideLabel})`);
  }

  const procSkin = buildSyntheticIntegumentaryGroup(undefined, undefined, {
    toneHex: SKIN_TONE_PRESETS[1].hex,
    includeMammaryGlands: true,
  });
  procSkin.meshes.forEach((m) => {
    clickables.push(m);
    systemGroups.integumentary.add(m);
  });
  disposables.push(...procSkin.disposables);

  return {
    systemGroups,
    skinGroup,
    explodeOffsets,
    clickables,
    heartPulseMeshes,
    disposables,
  };
}

export function buildSyntheticIntegumentaryGroup(
  targetBox?: THREE.Box3,
  landmarks?: AnatomyLandmarks,
  options?: { toneHex?: string; includeMammaryGlands?: boolean }
): {
  group: THREE.Group;
  meshes: THREE.Mesh[];
  disposables: Array<{ dispose: () => void }>;
} {
  const group = new THREE.Group();
  const meshes: THREE.Mesh[] = [];
  const disposables: Array<{ dispose: () => void }> = [];

  const toneHex = options?.toneHex || SKIN_TONE_PRESETS[1].hex;
  const preset =
    SKIN_TONE_PRESETS.find((p) => p.hex.toLowerCase() === toneHex.toLowerCase()) ||
    SKIN_TONE_PRESETS[1];
  const skinMaps = createSkinMaps();
  disposables.push(skinMaps.albedo, skinMaps.bump, skinMaps.roughness);

  const skinMat = createRealisticSkinMaterial(skinMaps, preset.hex, preset.sheenHex);
  const areolaMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(preset.areolaHex),
    bumpMap: skinMaps.bump,
    bumpScale: 0.002,
    roughness: 0.54,
    sheen: 0.16,
    sheenColor: new THREE.Color(preset.sheenHex),
    side: THREE.FrontSide,
  });
  disposables.push(skinMat, areolaMat);

  const registerSkin = (
    geo: THREE.BufferGeometry,
    label: string,
    pos?: [number, number, number],
    quat?: THREE.Quaternion,
    sex?: "male" | "female",
    structureId = "integument_layers",
    customMat?: THREE.Material,
    role?: string
  ) => {
    const mat = customMat ? customMat.clone() : skinMat.clone();
    const m = new THREE.Mesh(geo, mat);
    m.name = label;
    m.userData.meshDisplayName = label;
    m.userData.rawMeshName = label;
    m.userData.structureId = structureId;
    m.userData.system = "integumentary";
    m.userData.isSyntheticFallback = true;
    m.userData.isSkinSurface = role !== "areola";
    if (role) m.userData.skinRole = role;
    if (sex) m.userData.sex = sex;
    if (pos) m.position.set(...pos);
    if (quat) m.quaternion.copy(quat);
    geo.computeBoundingBox();
    const mc = new THREE.Vector3();
    if (geo.boundingBox) geo.boundingBox.getCenter(mc);
    if (pos) mc.add(new THREE.Vector3(...pos));
    m.userData.meshCenter = mc;
    m.userData.originalPosition = m.position.clone();
    m.receiveShadow = true;
    m.castShadow = false;
    group.add(m);
    meshes.push(m);
    disposables.push(geo, mat);
    return m;
  };

  // Derive vertical & radial proportions dynamically from normalized Z-Anatomy landmarks when present
  const hasLandmarks = Boolean(
    landmarks?.thoraxBox &&
      !landmarks.thoraxBox.isEmpty() &&
      landmarks?.pelvisBox &&
      !landmarks.pelvisBox.isEmpty()
  );

  const groundY =
    landmarks?.bodyBox && !landmarks.bodyBox.isEmpty()
      ? landmarks.bodyBox.min.y
      : -1.65;

  const thorBox = landmarks?.thoraxBox;
  const pelvBox = landmarks?.pelvisBox;
  const headBox = landmarks?.headBox;

  const thorSize = thorBox && !thorBox.isEmpty() ? thorBox.getSize(new THREE.Vector3()) : null;
  const thorCenter = thorBox && !thorBox.isEmpty() ? thorBox.getCenter(new THREE.Vector3()) : null;
  const pelvSize = pelvBox && !pelvBox.isEmpty() ? pelvBox.getSize(new THREE.Vector3()) : null;
  const pelvCenter = pelvBox && !pelvBox.isEmpty() ? pelvBox.getCenter(new THREE.Vector3()) : null;
  const headSize = headBox && !headBox.isEmpty() ? headBox.getSize(new THREE.Vector3()) : null;
  const headCenter = headBox && !headBox.isEmpty() ? headBox.getCenter(new THREE.Vector3()) : null;

  const centerX = thorCenter ? thorCenter.x : 0;

  const pelvMinY = hasLandmarks && pelvBox ? pelvBox.min.y - 0.045 : -0.18;
  const pelvMidY = hasLandmarks && pelvBox && pelvSize ? pelvBox.min.y + pelvSize.y * 0.44 : 0.02;
  const pelvMaxY = hasLandmarks && pelvBox ? pelvBox.max.y + 0.02 : 0.24;

  const thorMinY = hasLandmarks && thorBox ? thorBox.min.y + 0.1 : 0.84;
  const thorMidY = hasLandmarks && thorBox && thorSize ? thorBox.min.y + thorSize.y * 0.56 : 1.24;
  const thorMaxY = hasLandmarks && thorBox ? thorBox.max.y - 0.05 : 1.56;

  const waistY = hasLandmarks ? (pelvMaxY + thorMinY) * 0.5 : 0.54;
  const neckBaseY = hasLandmarks ? thorMaxY + 0.03 : 1.63;
  const neckTopY =
    hasLandmarks && headBox && !headBox.isEmpty()
      ? headBox.min.y + 0.07
      : hasLandmarks
      ? thorMaxY + 0.24
      : 1.94;

  const pelvHalfW = hasLandmarks && pelvSize ? Math.max(0.36, pelvSize.x * 0.57) : 0.38;
  const pelvHalfD = hasLandmarks && pelvSize ? Math.max(0.26, pelvSize.z * 0.74) : 0.25;
  const thorHalfW = hasLandmarks && thorSize ? Math.max(0.41, thorSize.x * 0.57) : 0.46;
  const thorHalfD = hasLandmarks && thorSize ? Math.max(0.27, thorSize.z * 0.55) : 0.27;
  const torCZ = hasLandmarks && thorCenter ? thorCenter.z + 0.015 : 0;
  const pelvCZ = hasLandmarks && pelvCenter ? pelvCenter.z + 0.028 : 0;

  // Sculpted Male Torso & Cervical Contour
  const maleTorsoStations: LoftStation[] = [
    { y: pelvMinY, rx: 0.072, rz: 0.068, cx: centerX, cz: pelvCZ + 0.015 },
    { y: pelvMinY + 0.065, rx: pelvHalfW * 0.84, rz: pelvHalfD * 0.88, cx: centerX, cz: pelvCZ - 0.008 },
    { y: pelvMidY, rx: pelvHalfW * 1.0, rz: pelvHalfD * 1.02, cx: centerX, cz: pelvCZ - 0.012 },
    { y: pelvMaxY, rx: pelvHalfW * 0.94, rz: pelvHalfD * 0.94, cx: centerX, cz: pelvCZ + 0.012 },
    { y: waistY, rx: pelvHalfW * 0.9, rz: pelvHalfD * 0.9, cx: centerX, cz: (pelvCZ + torCZ) * 0.5 + 0.02 },
    { y: thorMinY, rx: thorHalfW * 0.9, rz: thorHalfD * 0.93, cx: centerX, cz: torCZ + 0.024 },
    { y: thorMidY, rx: thorHalfW * 1.04, rz: thorHalfD * 1.03, cx: centerX, cz: torCZ + 0.028 },
    { y: thorMaxY - 0.08, rx: thorHalfW * 1.12, rz: thorHalfD * 0.96, cx: centerX, cz: torCZ + 0.01 },
    { y: thorMaxY, rx: thorHalfW * 0.98, rz: thorHalfD * 0.82, cx: centerX, cz: torCZ - 0.004 },
    { y: neckBaseY, rx: 0.155, rz: 0.132, cx: centerX, cz: torCZ - 0.015 },
    { y: (neckBaseY + neckTopY) * 0.5, rx: 0.118, rz: 0.114, cx: centerX, cz: torCZ },
    { y: neckTopY + 0.02, rx: 0.114, rz: 0.108, cx: centerX, cz: torCZ + 0.005 },
  ];
  registerSkin(
    createSculptedLoftGeometry(maleTorsoStations, 36, true),
    "Thoracoabdominal & Cervical Integument (Male)",
    undefined,
    undefined,
    "male"
  );

  // Subtle Male Inguinal / External Perineal Cutaneous Contour
  const malePelvicCutisGeo = new THREE.SphereGeometry(0.056, 18, 14);
  malePelvicCutisGeo.scale(0.84, 1.15, 0.92);
  registerSkin(
    malePelvicCutisGeo,
    "Pubic & External Genital Integument (Male)",
    [centerX, pelvMinY + 0.04, pelvCZ + pelvHalfD * 0.42],
    undefined,
    "male",
    "male_reproductive",
    undefined,
    "genital_skin"
  );

  const femalePelvFloorY = pelvMinY + 0.03;
  const femaleThorMidHalfD = thorHalfD * 0.88;
  const femaleTorsoStations: LoftStation[] = [
    { y: femalePelvFloorY, rx: 0.072, rz: 0.074, cx: centerX, cz: pelvCZ + 0.02 },
    { y: femalePelvFloorY + 0.06, rx: pelvHalfW * 0.94, rz: pelvHalfD * 0.96, cx: centerX, cz: pelvCZ },
    { y: pelvMidY, rx: pelvHalfW * 1.12, rz: pelvHalfD * 1.1, cx: centerX, cz: pelvCZ - 0.012 },
    { y: pelvMaxY, rx: pelvHalfW * 0.95, rz: pelvHalfD * 0.94, cx: centerX, cz: pelvCZ + 0.008 },
    { y: waistY, rx: pelvHalfW * 0.74, rz: pelvHalfD * 0.78, cx: centerX, cz: (pelvCZ + torCZ) * 0.5 + 0.018 },
    { y: thorMinY, rx: thorHalfW * 0.75, rz: thorHalfD * 0.82, cx: centerX, cz: torCZ + 0.02 },
    { y: thorMidY, rx: thorHalfW * 0.86, rz: femaleThorMidHalfD, cx: centerX, cz: torCZ + 0.022 },
    { y: thorMaxY - 0.08, rx: thorHalfW * 0.9, rz: thorHalfD * 0.84, cx: centerX, cz: torCZ + 0.008 },
    { y: thorMaxY, rx: thorHalfW * 0.79, rz: thorHalfD * 0.72, cx: centerX, cz: torCZ - 0.004 },
    { y: neckBaseY, rx: 0.122, rz: 0.112, cx: centerX, cz: torCZ - 0.015 },
    { y: (neckBaseY + neckTopY) * 0.5, rx: 0.095, rz: 0.092, cx: centerX, cz: torCZ },
    { y: neckTopY + 0.02, rx: 0.092, rz: 0.09, cx: centerX, cz: torCZ + 0.005 },
  ];
  registerSkin(
    createSculptedLoftGeometry(femaleTorsoStations, 38, true),
    "Thoracoabdominal & Cervical Integument (Female)",
    undefined,
    undefined,
    "female"
  );

  const hdCenter = headCenter ? headCenter.clone() : new THREE.Vector3(centerX, 2.14, 0);
  const hdBot = headBox && !headBox.isEmpty() ? headBox.min.y + 0.012 : 1.92;
  const hdTop = headBox && !headBox.isEmpty() ? headBox.max.y + 0.026 : 2.35;
  const hdSpan = Math.max(0.32, hdTop - hdBot);
  const hdRX = headSize ? Math.max(0.145, headSize.x * 0.52) : 0.14;
  const hdRZ = headSize ? Math.max(0.16, headSize.z * 0.45) : 0.16;

  const maleHeadStations: LoftStation[] = [
    { y: hdBot, rx: hdRX * 0.72, rz: hdRZ * 0.66, cx: hdCenter.x, cz: hdCenter.z + 0.012 },
    { y: hdBot + hdSpan * 0.18, rx: hdRX * 0.88, rz: hdRZ * 0.84, cx: hdCenter.x, cz: hdCenter.z + 0.022 },
    { y: hdBot + hdSpan * 0.38, rx: hdRX * 0.96, rz: hdRZ * 0.94, cx: hdCenter.x, cz: hdCenter.z + 0.018 },
    { y: hdBot + hdSpan * 0.58, rx: hdRX * 1.02, rz: hdRZ * 0.98, cx: hdCenter.x, cz: hdCenter.z + 0.008 },
    { y: hdBot + hdSpan * 0.78, rx: hdRX * 0.98, rz: hdRZ * 0.96, cx: hdCenter.x, cz: hdCenter.z - 0.004 },
    { y: hdBot + hdSpan * 0.93, rx: hdRX * 0.74, rz: hdRZ * 0.74, cx: hdCenter.x, cz: hdCenter.z - 0.01 },
    { y: hdTop, rx: hdRX * 0.32, rz: hdRZ * 0.34, cx: hdCenter.x, cz: hdCenter.z - 0.014 },
  ];
  registerSkin(
    createSculptedLoftGeometry(maleHeadStations, 34, true),
    "Cranial & Facial Integument (Male)",
    undefined,
    undefined,
    "male"
  );

  const femaleHeadStations: LoftStation[] = [
    { y: hdBot, rx: hdRX * 0.62, rz: hdRZ * 0.58, cx: hdCenter.x, cz: hdCenter.z + 0.01 },
    { y: hdBot + hdSpan * 0.18, rx: hdRX * 0.78, rz: hdRZ * 0.78, cx: hdCenter.x, cz: hdCenter.z + 0.02 },
    { y: hdBot + hdSpan * 0.38, rx: hdRX * 0.9, rz: hdRZ * 0.89, cx: hdCenter.x, cz: hdCenter.z + 0.016 },
    { y: hdBot + hdSpan * 0.58, rx: hdRX * 0.96, rz: hdRZ * 0.94, cx: hdCenter.x, cz: hdCenter.z + 0.008 },
    { y: hdBot + hdSpan * 0.78, rx: hdRX * 0.93, rz: hdRZ * 0.92, cx: hdCenter.x, cz: hdCenter.z - 0.004 },
    { y: hdBot + hdSpan * 0.93, rx: hdRX * 0.69, rz: hdRZ * 0.7, cx: hdCenter.x, cz: hdCenter.z - 0.01 },
    { y: hdTop, rx: hdRX * 0.31, rz: hdRZ * 0.33, cx: hdCenter.x, cz: hdCenter.z - 0.014 },
  ];
  registerSkin(
    createSculptedLoftGeometry(femaleHeadStations, 34, true),
    "Cranial & Facial Integument (Female)",
    undefined,
    undefined,
    "female"
  );

  // Nose bridge & bilateral auricles anchored to headBox
  const noseGeo = new THREE.ConeGeometry(0.023, 0.072, 14);
  noseGeo.scale(0.84, 1.0, 1.15);
  const noseQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.32, 0, 0));
  registerSkin(
    noseGeo,
    "Nasal Bridge & Cartilaginous Tip",
    [hdCenter.x, hdBot + hdSpan * 0.45, hdCenter.z + hdRZ + 0.008],
    noseQuat
  );

  for (const side of [-1, 1] as const) {
    const sideLabel = side === -1 ? "Right" : "Left";
    const earGeo = new THREE.SphereGeometry(0.032, 14, 12);
    earGeo.scale(0.38, 1.25, 0.72);
    registerSkin(
      earGeo,
      `External Ear / Auricle (${sideLabel})`,
      [hdCenter.x + side * (hdRX + 0.002), hdBot + hdSpan * 0.48, hdCenter.z]
    );
  }

  // Female Mammary Glands & Areola Complexes fitted flush onto the anterior female thoracic wall
  if (options?.includeMammaryGlands !== false) {
    const femaleChestWallZ = torCZ + 0.022 + femaleThorMidHalfD * 0.92;
    const breastY = hasLandmarks ? THREE.MathUtils.lerp(thorMinY, thorMaxY, 0.51) : 1.31;
    const bScale = 1.0;

    for (const side of [-1, 1] as const) {
      const sideLabel = side === -1 ? "Right" : "Left";
      const breastPts = [
        new THREE.Vector2(0.001, 0),
        new THREE.Vector2(0.102, 0.004),
        new THREE.Vector2(0.106, 0.026),
        new THREE.Vector2(0.092, 0.062),
        new THREE.Vector2(0.063, 0.094),
        new THREE.Vector2(0.027, 0.114),
        new THREE.Vector2(0.004, 0.12),
      ];
      const breastGeo = new THREE.LatheGeometry(breastPts, 28);
      breastGeo.scale(bScale * 1.02, bScale * 1.04, bScale * 0.94);
      const q = new THREE.Quaternion().setFromEuler(
        new THREE.Euler(Math.PI * 0.49, side * -0.13, 0)
      );
      registerSkin(
        breastGeo,
        `Mammary Gland & Subcutis (${sideLabel})`,
        [centerX + side * 0.13 * bScale, breastY, femaleChestWallZ - 0.036 * bScale],
        q,
        "female",
        "mammary_glands"
      );

      const areolaGeo = new THREE.SphereGeometry(0.021 * bScale, 16, 12);
      areolaGeo.scale(1.0, 1.0, 0.34);
      registerSkin(
        areolaGeo,
        `Areola & Nipple Complex (${sideLabel})`,
        [
          centerX + side * 0.146 * bScale,
          breastY - 0.008 * bScale,
          femaleChestWallZ + 0.084 * bScale,
        ],
        q,
        "female",
        "mammary_glands",
        areolaMat,
        "areola"
      );
    }
  }

  // Dimorphic Male & Female Articulated Limbs (continuous smooth lofts fitted to bone & muscle spans)
  for (const limbSex of ["male", "female"] as const) {
    const isFemaleLimb = limbSex === "female";
    const sexTag = isFemaleLimb ? "Female" : "Male";
    const armBulk = isFemaleLimb ? 0.85 : 1.04;
    const legBulk = isFemaleLimb ? 0.94 : 1.04;
    const thighHipFlare = isFemaleLimb ? 1.06 : 0.98;
    const shoulderInset = isFemaleLimb ? 0.03 : 0.0;

    for (const side of [-1, 1] as const) {
      const sideLabel = side === -1 ? "Right" : "Left";
      const armBox = side === 1 ? landmarks?.leftArmBox : landmarks?.rightArmBox;
      const legBox = side === 1 ? landmarks?.leftLegBox : landmarks?.rightLegBox;

      const hasArmBox = Boolean(armBox && !armBox.isEmpty());
      const armInnerX = hasArmBox && armBox ? (side === 1 ? armBox.min.x : armBox.max.x) : 0;
      const armOuterX = hasArmBox && armBox ? (side === 1 ? armBox.max.x : armBox.min.x) : 0;
      const armH = hasArmBox && armBox ? Math.max(0.9, armBox.max.y - armBox.min.y) : 1.5;
      const armD = hasArmBox && armBox ? Math.max(0.18, armBox.max.z - armBox.min.z) : 0.26;

      const shoulderPos =
        hasArmBox && armBox
          ? new THREE.Vector3(
              centerX + side * (thorHalfW * (isFemaleLimb ? 0.94 : 1.04)) - side * shoulderInset,
              Math.min(armBox.max.y - (isFemaleLimb ? 0.04 : 0.02), thorMaxY + 0.01),
              armBox.min.z + armD * 0.38
            )
          : new THREE.Vector3(
              centerX + side * (thorHalfW * (isFemaleLimb ? 0.93 : 1.05)),
              thorMaxY - (isFemaleLimb ? 0.08 : 0.065),
              torCZ - 0.005
            );

      const handTipPos =
        hasArmBox && armBox
          ? new THREE.Vector3(
              centerX + (armOuterX - centerX) * 0.89,
              armBox.min.y - 0.155,
              armBox.max.z + 0.09
            )
          : new THREE.Vector3(
              centerX + side * (thorHalfW * (isFemaleLimb ? 0.98 : 1.14) + 0.09),
              waistY - 0.2,
              torCZ + 0.065
            );

      const elbowPos =
        hasArmBox && armBox
          ? new THREE.Vector3(
              shoulderPos.x + side * 0.08,
              armBox.min.y + armH * 0.5,
              armBox.min.z + armD * 0.3
            )
          : new THREE.Vector3().lerpVectors(shoulderPos, handTipPos, 0.43).add(new THREE.Vector3(0, 0, -0.02));
      const wristPos =
        hasArmBox && armBox
          ? new THREE.Vector3(
              centerX + (armInnerX - centerX) * 0.28 + (armOuterX - centerX) * 0.72,
              armBox.min.y + armH * 0.135,
              armBox.max.z - 0.05
            )
          : new THREE.Vector3().lerpVectors(shoulderPos, handTipPos, 0.83);

      const armStart = shoulderPos.clone().add(new THREE.Vector3(0, 0.055, 0));
      const upperArm = createLoftedLimbSegment(armStart, elbowPos, [
        { t: 0.0, rx: 0.068 * armBulk, rz: 0.068 * armBulk },
        { t: 0.08, rx: 0.124 * armBulk, rz: 0.12 * armBulk },
        { t: 0.18, rx: 0.14 * armBulk, rz: 0.134 * armBulk },
        { t: 0.42, rx: 0.124 * armBulk, rz: 0.12 * armBulk },
        { t: 0.72, rx: 0.108 * armBulk, rz: 0.104 * armBulk },
        { t: 1.0, rx: 0.094 * armBulk, rz: 0.09 * armBulk },
      ]);
      registerSkin(
        upperArm.geometry,
        `Deltoid & Brachial Integument (${sideLabel}, ${sexTag})`,
        [upperArm.position.x, upperArm.position.y, upperArm.position.z],
        upperArm.quaternion,
        limbSex
      );

      const forearm = createLoftedLimbSegment(elbowPos, wristPos, [
        { t: 0.0, rx: 0.093 * armBulk, rz: 0.089 * armBulk },
        { t: 0.24, rx: 0.089 * armBulk, rz: 0.084 * armBulk },
        { t: 0.65, rx: 0.068 * armBulk, rz: 0.061 * armBulk },
        { t: 1.0, rx: 0.049 * armBulk, rz: 0.038 * armBulk },
      ]);
      registerSkin(
        forearm.geometry,
        `Antebrachial Integument (${sideLabel}, ${sexTag})`,
        [forearm.position.x, forearm.position.y, forearm.position.z],
        forearm.quaternion,
        limbSex
      );

      const hand = createLoftedLimbSegment(
        wristPos,
        handTipPos,
        [
          { t: 0.0, rx: 0.044 * armBulk, rz: 0.032 * armBulk },
          { t: 0.38, rx: 0.058 * armBulk, rz: 0.026 * armBulk },
          { t: 0.72, rx: 0.047 * armBulk, rz: 0.021 * armBulk },
          { t: 1.0, rx: 0.023 * armBulk, rz: 0.013 * armBulk },
        ],
        18
      );
      registerSkin(
        hand.geometry,
        `Palmar & Digital Integument (${sideLabel}, ${sexTag})`,
        [hand.position.x, hand.position.y, hand.position.z],
        hand.quaternion,
        limbSex
      );

      const hipPos =
        legBox && !legBox.isEmpty()
          ? new THREE.Vector3(
              legBox.getCenter(new THREE.Vector3()).x + side * (isFemaleLimb ? 0.018 : 0.008),
              hasLandmarks ? pelvMidY + 0.035 : legBox.max.y - 0.04,
              legBox.getCenter(new THREE.Vector3()).z - 0.015
            )
          : new THREE.Vector3(
              centerX + side * (isFemaleLimb ? 0.192 : 0.172),
              pelvMidY - 0.01,
              pelvCZ
            );

      const anklePos =
        legBox && !legBox.isEmpty()
          ? new THREE.Vector3(
              legBox.getCenter(new THREE.Vector3()).x,
              legBox.min.y + 0.1,
              legBox.getCenter(new THREE.Vector3()).z - 0.02
            )
          : new THREE.Vector3(centerX + side * 0.15, groundY + 0.1, pelvCZ);

      const kneePos = new THREE.Vector3().lerpVectors(hipPos, anklePos, 0.54);
      kneePos.z += 0.015;

      const legStart = hipPos.clone().add(new THREE.Vector3(0, 0.085, -0.008));
      const thigh = createLoftedLimbSegment(legStart, kneePos, [
        { t: 0.0, rx: 0.11 * legBulk * thighHipFlare, rz: 0.112 * legBulk * thighHipFlare },
        { t: 0.14, rx: 0.188 * legBulk * thighHipFlare, rz: 0.192 * legBulk * thighHipFlare, cz: -0.01 },
        { t: 0.38, rx: 0.178 * legBulk, rz: 0.18 * legBulk, cz: 0.008 },
        { t: 0.68, rx: 0.148 * legBulk, rz: 0.15 * legBulk },
        { t: 0.92, rx: 0.122 * legBulk, rz: 0.124 * legBulk },
        { t: 1.0, rx: 0.114 * legBulk, rz: 0.116 * legBulk },
      ]);
      registerSkin(
        thigh.geometry,
        `Gluteal & Femoral Integument (${sideLabel}, ${sexTag})`,
        [thigh.position.x, thigh.position.y, thigh.position.z],
        thigh.quaternion,
        limbSex
      );

      const calfBulk = isFemaleLimb ? 0.89 : 1.03;
      const calf = createLoftedLimbSegment(kneePos, anklePos, [
        { t: 0.0, rx: 0.112 * legBulk, rz: 0.116 * legBulk },
        { t: 0.28, rx: 0.128 * calfBulk, rz: 0.138 * calfBulk, cz: -0.014 },
        { t: 0.65, rx: 0.093 * calfBulk, rz: 0.101 * calfBulk, cz: -0.006 },
        { t: 0.92, rx: 0.072 * calfBulk, rz: 0.081 * calfBulk },
        { t: 1.0, rx: 0.068 * calfBulk, rz: 0.078 * calfBulk },
      ]);
      registerSkin(
        calf.geometry,
        `Crural Leg Integument (${sideLabel}, ${sexTag})`,
        [calf.position.x, calf.position.y, calf.position.z],
        calf.quaternion,
        limbSex
      );

      const heelY = groundY + 0.055;
      const heelZ = legBox && !legBox.isEmpty() ? legBox.min.z + 0.035 : anklePos.z - 0.045;
      const toeZ = legBox && !legBox.isEmpty() ? legBox.max.z + 0.085 : anklePos.z + 0.21;
      const footHeel = new THREE.Vector3(anklePos.x, heelY, heelZ);
      const footToe = new THREE.Vector3(anklePos.x + side * 0.01, heelY - 0.015, toeZ);
      const footScale = isFemaleLimb ? 0.91 : 1.02;
      const foot = createLoftedLimbSegment(
        footHeel,
        footToe,
        [
          { t: 0.0, rx: 0.048 * footScale, rz: 0.046 * footScale },
          { t: 0.35, rx: 0.054 * footScale, rz: 0.052 * footScale },
          { t: 0.72, rx: 0.062 * footScale, rz: 0.036 * footScale },
          { t: 1.0, rx: 0.048 * footScale, rz: 0.022 * footScale },
        ],
        18
      );
      registerSkin(
        foot.geometry,
        `Dorsal & Plantar Pedal Integument (${sideLabel}, ${sexTag})`,
        [foot.position.x, foot.position.y, foot.position.z],
        foot.quaternion,
        limbSex
      );
    }
  }

  return { group, meshes, disposables };
}

export function buildLymphaticSupplement(
  landmarks: AnatomyLandmarks | undefined,
  isSoftwareGl: boolean
): {
  meshes: THREE.Mesh[];
  disposables: Array<{ dispose: () => void }>;
} {
  const meshes: THREE.Mesh[] = [];
  const disposables: Array<{ dispose: () => void }> = [];

  const thorBox = landmarks?.thoraxBox;
  const pelvBox = landmarks?.pelvisBox;
  const headBox = landmarks?.headBox;
  const hasLandmarks = Boolean(
    thorBox && !thorBox.isEmpty() && pelvBox && !pelvBox.isEmpty()
  );

  const thorCenter = thorBox && !thorBox.isEmpty() ? thorBox.getCenter(new THREE.Vector3()) : null;
  const cx = thorCenter ? thorCenter.x : 0;
  const pelvTop = hasLandmarks && pelvBox ? pelvBox.max.y : 0.71;
  const pelvBot = hasLandmarks && pelvBox ? pelvBox.min.y : 0.21;
  const thorBot = hasLandmarks && thorBox ? thorBox.min.y : 0.82;
  const thorTop = hasLandmarks && thorBox ? thorBox.max.y : 1.72;
  const thorHalfW = hasLandmarks && thorBox ? thorBox.getSize(new THREE.Vector3()).x * 0.5 : 0.36;
  const neckTop = headBox && !headBox.isEmpty() ? headBox.min.y + 0.04 : 1.88;
  const spineZ = thorCenter ? thorCenter.z - 0.06 : -0.05;

  const lymphMat = new THREE.MeshStandardMaterial({
    color: 0x1fb35b,
    roughness: 0.3,
    metalness: 0.06,
  });
  disposables.push(lymphMat);

  const registerLymph = (mesh: THREE.Mesh, label: string) => {
    mesh.name = label;
    mesh.userData.meshDisplayName = label;
    mesh.userData.rawMeshName = label;
    mesh.userData.structureId = "thoracic_duct_lymphatics";
    mesh.userData.system = "lymphatic";
    mesh.userData.isVesselOrNerve = true;
    mesh.userData.packId = "lymphatic_supplement";
    mesh.castShadow = !isSoftwareGl;
    mesh.receiveShadow = true;
    mesh.geometry.computeBoundingBox();
    const mc = new THREE.Vector3();
    if (mesh.geometry.boundingBox) mesh.geometry.boundingBox.getCenter(mc);
    mc.applyMatrix4(mesh.matrix);
    mesh.userData.meshCenter = mc;
    meshes.push(mesh);
    disposables.push(mesh.geometry, mesh.material as THREE.Material);
  };

  const addLymphTube = (pts: THREE.Vector3[], r: number, label: string, segs = 20) => {
    const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), segs, r, 8, false);
    const m = new THREE.Mesh(geo, lymphMat.clone());
    m.updateMatrix();
    registerLymph(m, label);
  };

  const addNode = (pos: [number, number, number], r: number, label: string) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), lymphMat.clone());
    m.scale.set(0.85, 1.25, 0.78);
    m.position.set(...pos);
    m.updateMatrix();
    registerLymph(m, label);
  };

  const cisternaY = thorBot - 0.08;
  const cisterna = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 10), lymphMat.clone());
  cisterna.scale.set(0.9, 1.85, 0.85);
  cisterna.position.set(cx + 0.015, cisternaY, spineZ);
  cisterna.updateMatrix();
  registerLymph(cisterna, "Cisterna Chyli (L1–L2)");

  // Thoracic Duct ascending behind esophagus & crossing to Left Venous Angle (+X is anatomical Left)
  addLymphTube(
    [
      new THREE.Vector3(cx + 0.015, cisternaY + 0.02, spineZ),
      new THREE.Vector3(cx + 0.014, thorBot + 0.25, spineZ),
      new THREE.Vector3(cx + 0.006, (thorBot + thorTop) * 0.56, spineZ),
      new THREE.Vector3(cx + 0.048, thorTop - 0.14, spineZ + 0.025),
      new THREE.Vector3(cx + 0.095, thorTop - 0.06, spineZ + 0.065),
    ],
    0.0082,
    "Thoracic Duct",
    28
  );

  // Right Lymphatic Duct draining to Right Venous Angle (-X)
  addLymphTube(
    [
      new THREE.Vector3(cx - 0.075, thorTop - 0.16, spineZ + 0.025),
      new THREE.Vector3(cx - 0.095, thorTop - 0.06, spineZ + 0.06),
    ],
    0.0068,
    "Right Lymphatic Duct",
    12
  );

  for (const side of [-1, 1] as const) {
    const sideLabel = side === -1 ? "Right" : "Left";
    // Jugular / Cervical trunk
    addLymphTube(
      [
        new THREE.Vector3(cx + side * 0.078, neckTop + 0.02, spineZ + 0.055),
        new THREE.Vector3(cx + side * 0.084, (neckTop + thorTop) * 0.5, spineZ + 0.055),
        new THREE.Vector3(cx + side * 0.092, thorTop - 0.06, spineZ + 0.062),
      ],
      0.0052,
      `Jugular Lymphatic Trunk (${sideLabel})`,
      14
    );

    // Subclavian / Axillary trunk
    addLymphTube(
      [
        new THREE.Vector3(cx + side * (thorHalfW * 0.94), thorTop - 0.24, spineZ + 0.03),
        new THREE.Vector3(cx + side * (thorHalfW * 0.62), thorTop - 0.12, spineZ + 0.045),
        new THREE.Vector3(cx + side * 0.095, thorTop - 0.065, spineZ + 0.062),
      ],
      0.0052,
      `Subclavian Lymphatic Trunk (${sideLabel})`,
      14
    );

    // Iliac -> Para-aortic Lumbar trunk
    addLymphTube(
      [
        new THREE.Vector3(cx + side * 0.145, pelvBot - 0.06, spineZ + 0.115),
        new THREE.Vector3(cx + side * 0.105, (pelvBot + pelvTop) * 0.45, spineZ + 0.04),
        new THREE.Vector3(cx + side * 0.042, (pelvTop + cisternaY) * 0.5, spineZ + 0.01),
        new THREE.Vector3(cx + 0.015, cisternaY, spineZ),
      ],
      0.0058,
      `Lumbar & Iliac Lymphatic Trunk (${sideLabel})`,
      18
    );

    addNode([cx + side * 0.078, neckTop, spineZ + 0.055], 0.013, `Deep Cervical Lymph Node (${sideLabel})`);
    addNode([cx + side * 0.084, thorTop + 0.04, spineZ + 0.058], 0.013, `Jugular Lymph Node (${sideLabel})`);
    addNode([cx + side * 0.105, thorTop - 0.04, spineZ + 0.068], 0.014, `Supraclavicular (Virchow's) Node (${sideLabel})`);
    addNode([cx + side * (thorHalfW * 0.88), thorTop - 0.23, spineZ + 0.032], 0.014, `Central Axillary Lymph Node (${sideLabel})`);
    addNode([cx + side * (thorHalfW * 0.72), thorTop - 0.16, spineZ + 0.04], 0.013, `Apical Axillary Lymph Node (${sideLabel})`);
    addNode([cx + side * (thorHalfW * 0.94), thorTop - 0.31, spineZ + 0.055], 0.013, `Pectoral Axillary Lymph Node (${sideLabel})`);
    addNode([cx + side * 0.044, pelvTop + 0.02, spineZ + 0.01], 0.013, `Para-aortic Lymph Node (${sideLabel})`);
    addNode([cx + side * 0.115, (pelvBot + pelvTop) * 0.5, spineZ + 0.055], 0.014, `External Iliac Lymph Node (${sideLabel})`);
    addNode([cx + side * 0.148, pelvBot - 0.05, spineZ + 0.115], 0.015, `Superficial Inguinal Lymph Node (${sideLabel})`);
  }

  return { meshes, disposables };
}

export function buildFemaleReproductiveSupplement(
  landmarks: AnatomyLandmarks | undefined,
  isSoftwareGl: boolean,
  initialToneHex = SKIN_TONE_PRESETS[1].hex
): {
  pelvicMeshes: THREE.Mesh[];
  mammaryMeshes: THREE.Mesh[];
  disposables: Array<{ dispose: () => void }>;
} {
  const pelvicMeshes: THREE.Mesh[] = [];
  const mammaryMeshes: THREE.Mesh[] = [];
  const disposables: Array<{ dispose: () => void }> = [];

  // Exact normalized Z-Anatomy GLB landmarks:
  // Urinary bladder: X[-0.086,0.089], Y[0.286,0.407], Z[-0.112,0.084]
  // Pubic symphysis / Inf. pubic lig: Y[0.299,0.345], Z[0.056,0.117]
  // Pelvis: Y[0.211,0.717], Z[-0.238,0.178]
  // Sacrum / Coccyx: Y[0.289,0.642], Z[-0.238,-0.022]
  const pelvisCenterX =
    landmarks?.pelvisBox && !landmarks.pelvisBox.isEmpty()
      ? landmarks.pelvisBox.getCenter(new THREE.Vector3()).x
      : 0;
  const scaleFactor =
    landmarks?.pelvisBox && !landmarks.pelvisBox.isEmpty()
      ? THREE.MathUtils.clamp(landmarks.pelvisBox.getSize(new THREE.Vector3()).x / 0.54, 0.9, 1.26)
      : 1.2;

  const bladderMinY =
    landmarks?.bladderBox && !landmarks.bladderBox.isEmpty()
      ? landmarks.bladderBox.min.y
      : 0.286;
  const bladderMaxY =
    landmarks?.bladderBox && !landmarks.bladderBox.isEmpty()
      ? landmarks.bladderBox.max.y
      : 0.407;
  const bladderMinZ =
    landmarks?.bladderBox && !landmarks.bladderBox.isEmpty()
      ? landmarks.bladderBox.min.z
      : -0.112;
  const bladderMaxZ =
    landmarks?.bladderBox && !landmarks.bladderBox.isEmpty()
      ? landmarks.bladderBox.max.z
      : 0.084;
  const bladderCenterY = (bladderMinY + bladderMaxY) * 0.5;
  const bladderCenterZ = (bladderMinZ + bladderMaxZ) * 0.5;
  const cx =
    landmarks?.bladderBox && !landmarks.bladderBox.isEmpty()
      ? landmarks.bladderBox.getCenter(new THREE.Vector3()).x
      : pelvisCenterX;

  const subpubicY =
    landmarks?.pubisBox && !landmarks.pubisBox.isEmpty()
      ? landmarks.pubisBox.min.y - 0.012
      : 0.287;
  const pubisTopY =
    landmarks?.pubisBox && !landmarks.pubisBox.isEmpty()
      ? landmarks.pubisBox.max.y
      : 0.345;
  const pubisFrontZ =
    landmarks?.pubisBox && !landmarks.pubisBox.isEmpty()
      ? landmarks.pubisBox.max.z
      : 0.117;
  const subpubicArchZ =
    landmarks?.pubisBox && !landmarks.pubisBox.isEmpty()
      ? (landmarks.pubisBox.min.z + landmarks.pubisBox.max.z) * 0.5 + 0.008
      : 0.095;
  const sacrumFrontZ =
    landmarks?.sacrumBox && !landmarks.sacrumBox.isEmpty()
      ? landmarks.sacrumBox.max.z - 0.09
      : -0.175;
  const coccyxY =
    landmarks?.sacrumBox && !landmarks.sacrumBox.isEmpty()
      ? landmarks.sacrumBox.min.y + 0.012
      : 0.302;

  const tonePreset =
    SKIN_TONE_PRESETS.find((t) => t.hex.toLowerCase() === initialToneHex.toLowerCase()) ||
    SKIN_TONE_PRESETS[1];

  const uterineMat = new THREE.MeshStandardMaterial({
    color: 0xc94263,
    roughness: 0.32,
    metalness: 0.04,
  });
  const cervixMat = new THREE.MeshStandardMaterial({
    color: 0xd96883,
    roughness: 0.34,
    metalness: 0.03,
  });
  const vaginaMat = new THREE.MeshStandardMaterial({
    color: 0xbf4d6c,
    roughness: 0.38,
    metalness: 0.03,
  });
  const labiaMinoraMat = new THREE.MeshStandardMaterial({
    color: 0xc95a7a,
    roughness: 0.35,
    metalness: 0.03,
  });
  const cutaneousVulvaMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(tonePreset.hex),
    roughness: 0.52,
    metalness: 0.01,
    sheen: 0.22,
    sheenRoughness: 0.65,
    sheenColor: new THREE.Color(tonePreset.sheenHex),
  });
  const femaleUrethraMat = new THREE.MeshStandardMaterial({
    color: 0xd46a3a,
    roughness: 0.3,
    metalness: 0.04,
  });
  const ovaryMat = new THREE.MeshStandardMaterial({
    color: 0xf4dce2,
    roughness: 0.28,
    metalness: 0.02,
  });
  const glandMat = new THREE.MeshStandardMaterial({
    color: 0xe6ad7c,
    roughness: 0.36,
    metalness: 0.02,
  });
  const ligamentMat = new THREE.MeshStandardMaterial({
    color: 0xe6d4be,
    roughness: 0.44,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
  });
  const arteryMat = new THREE.MeshStandardMaterial({
    color: 0xdc1e2e,
    roughness: 0.22,
    metalness: 0.08,
  });
  const veinMat = new THREE.MeshStandardMaterial({
    color: 0x1659d8,
    roughness: 0.25,
    metalness: 0.08,
  });
  const erectileFemaleMat = new THREE.MeshStandardMaterial({
    color: 0xa82e52,
    roughness: 0.3,
    metalness: 0.05,
  });
  const pelvicMuscleMat = new THREE.MeshStandardMaterial({
    color: 0xb63642,
    roughness: 0.46,
    side: THREE.DoubleSide,
  });

  disposables.push(
    uterineMat,
    cervixMat,
    vaginaMat,
    labiaMinoraMat,
    cutaneousVulvaMat,
    femaleUrethraMat,
    ovaryMat,
    glandMat,
    ligamentMat,
    arteryMat,
    veinMat,
    erectileFemaleMat,
    pelvicMuscleMat
  );

  const registerFemalePelvic = (
    mesh: THREE.Mesh,
    displayName: string,
    structureId = "female_reproductive",
    options?: { isVesselOrNerve?: boolean; skinToneSync?: boolean }
  ) => {
    mesh.name = displayName;
    mesh.userData.meshDisplayName = displayName;
    mesh.userData.rawMeshName = displayName;
    mesh.userData.structureId = structureId;
    mesh.userData.system = "renal";
    mesh.userData.sex = "female";
    mesh.userData.packId = "female_reproductive_supplement";
    if (options?.isVesselOrNerve) mesh.userData.isVesselOrNerve = true;
    if (options?.skinToneSync) mesh.userData.skinToneSync = true;
    mesh.castShadow = !isSoftwareGl;
    mesh.receiveShadow = true;
    mesh.geometry.computeBoundingBox();
    const mc = new THREE.Vector3();
    if (mesh.geometry.boundingBox) mesh.geometry.boundingBox.getCenter(mc);
    mc.applyMatrix4(mesh.matrix);
    mesh.userData.meshCenter = mc;
    pelvicMeshes.push(mesh);
    disposables.push(mesh.geometry, mesh.material as THREE.Material);
  };

  // =========================================================================
  // A. INTERNAL PELVIC GENITALIA ALIGNED TO Z-ANATOMY BLADDER, PUBIS & SACRUM
  // =========================================================================
  const cervixPos = new THREE.Vector3(cx, bladderCenterY - 0.022, bladderMinZ + 0.028); // ~(0, 0.325, -0.084)
  const corpusPos = new THREE.Vector3(cx, bladderMaxY - 0.008, bladderCenterZ - 0.015); // ~(0, 0.399, -0.029)
  const introitusPos = new THREE.Vector3(cx, subpubicY - 0.068, subpubicArchZ - 0.068); // ~(0, 0.219, 0.027)
  const urethralMeatusPos = new THREE.Vector3(cx, subpubicY - 0.052, subpubicArchZ - 0.028); // ~(0, 0.235, 0.067)
  const clitoralGlansPos = new THREE.Vector3(cx, subpubicY - 0.024, subpubicArchZ + 0.010); // ~(0, 0.263, 0.105)

  // 1. Uterus (Anteverted & Anteflexed resting posterosuperior to the bladder dome)
  const uterusPts = [
    new THREE.Vector2(0.004, -0.064),
    new THREE.Vector2(0.022, -0.046),
    new THREE.Vector2(0.034, -0.014),
    new THREE.Vector2(0.046, 0.022),
    new THREE.Vector2(0.051, 0.052),
    new THREE.Vector2(0.041, 0.072),
    new THREE.Vector2(0.001, 0.079),
  ];
  const uterusGeo = new THREE.LatheGeometry(uterusPts, 24);
  uterusGeo.scale(scaleFactor * 0.92, scaleFactor * 0.92, scaleFactor * 0.66);
  const uterusMesh = new THREE.Mesh(uterusGeo, uterineMat.clone());
  uterusMesh.position.copy(corpusPos);
  uterusMesh.rotation.x = 0.72; // true physiological anteversion over bladder dome
  uterusMesh.updateMatrix();
  registerFemalePelvic(uterusMesh, "Uterus (Fundus, Body & Isthmus)");

  // 2. Uterine Cervix & External Os projecting into vaginal fornices
  const cervixGeo = new THREE.CylinderGeometry(
    0.021 * scaleFactor,
    0.025 * scaleFactor,
    0.046 * scaleFactor,
    18
  );
  cervixGeo.scale(1.04, 1, 0.88);
  const cervixMesh = new THREE.Mesh(cervixGeo, cervixMat.clone());
  cervixMesh.position.copy(cervixPos);
  cervixMesh.rotation.x = 0.34;
  cervixMesh.updateMatrix();
  registerFemalePelvic(cervixMesh, "Uterine Cervix & External Os");

  // 3. Vaginal Canal & Vaginal Introitus (Orifice)
  const vaginaCurve = new THREE.CatmullRomCurve3([
    cervixPos.clone().add(new THREE.Vector3(0, -0.014, 0.004)),
    new THREE.Vector3(cx, (cervixPos.y + introitusPos.y) * 0.52, (cervixPos.z + introitusPos.z) * 0.5 - 0.006),
    introitusPos.clone(),
  ]);
  const vaginaGeo = new THREE.TubeGeometry(vaginaCurve, 20, 0.021 * scaleFactor, 16, false);
  const vaginaMesh = new THREE.Mesh(vaginaGeo, vaginaMat.clone());
  vaginaMesh.updateMatrix();
  registerFemalePelvic(vaginaMesh, "Vaginal Canal & Fornices");

  const introitusRingGeo = new THREE.TorusGeometry(0.018 * scaleFactor, 0.0065 * scaleFactor, 10, 20);
  const introitusRingMesh = new THREE.Mesh(introitusRingGeo, labiaMinoraMat.clone());
  introitusRingMesh.position.copy(introitusPos).add(new THREE.Vector3(0, -0.002, 0.004));
  introitusRingMesh.rotation.x = Math.PI * 0.42;
  introitusRingMesh.scale.set(0.84, 1.18, 0.9);
  introitusRingMesh.updateMatrix();
  registerFemalePelvic(introitusRingMesh, "Vaginal Orifice (Introitus) & Vestibule", "female_external_genitalia");

  // 4. Short Female Urethra (4 cm, strictly behind pubic symphysis & anterior to vagina)
  const urethraCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(cx, bladderMinY + 0.006, bladderCenterZ + 0.028),
    new THREE.Vector3(cx, (bladderMinY + urethralMeatusPos.y) * 0.5, (bladderCenterZ + 0.028 + urethralMeatusPos.z) * 0.5 + 0.006),
    urethralMeatusPos.clone(),
  ]);
  const femaleUrethraGeo = new THREE.TubeGeometry(
    urethraCurve,
    14,
    0.0065 * scaleFactor,
    10,
    false
  );
  const femaleUrethraMesh = new THREE.Mesh(femaleUrethraGeo, femaleUrethraMat.clone());
  femaleUrethraMesh.updateMatrix();
  registerFemalePelvic(femaleUrethraMesh, "Female Urethra (4 cm)", "ureters_bladder");

  // =========================================================================
  // B. EXTERNAL FEMALE GENITALIA (VULVA) MOUNTED TO SUBPUBIC ARCH & PERINEUM
  // =========================================================================

  // 5. Mons Pubis (adipose cushion directly anterior/superior to Z-Anatomy Pubic Symphysis)
  const monsGeo = new THREE.SphereGeometry(0.056 * scaleFactor, 22, 16);
  monsGeo.scale(1.18, 0.94, 0.56);
  const monsMesh = new THREE.Mesh(monsGeo, cutaneousVulvaMat.clone());
  monsMesh.position.set(cx, (subpubicY + pubisTopY) * 0.5 + 0.006, pubisFrontZ + 0.01);
  monsMesh.rotation.x = -0.34;
  monsMesh.updateMatrix();
  registerFemalePelvic(monsMesh, "Mons Pubis", "female_external_genitalia", { skinToneSync: true });

  // 6. Clitoral Body & Glans Clitoridis (tucked right beneath the Inferior Pubic Ligament)
  const clitBodyCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(cx, subpubicY - 0.006, subpubicArchZ - 0.014),
    new THREE.Vector3(cx, subpubicY - 0.008, subpubicArchZ + 0.006),
    clitoralGlansPos.clone(),
  ]);
  const clitBodyMesh = new THREE.Mesh(
    new THREE.TubeGeometry(clitBodyCurve, 12, 0.0062 * scaleFactor, 10, false),
    erectileFemaleMat.clone()
  );
  clitBodyMesh.updateMatrix();
  registerFemalePelvic(clitBodyMesh, "Clitoral Body & Suspensory Root", "female_external_genitalia");

  const glansClitGeo = new THREE.SphereGeometry(0.0075 * scaleFactor, 14, 12);
  glansClitGeo.scale(0.88, 1.12, 1.15);
  const glansClitMesh = new THREE.Mesh(glansClitGeo, erectileFemaleMat.clone());
  glansClitMesh.position.copy(clitoralGlansPos);
  glansClitMesh.updateMatrix();
  registerFemalePelvic(glansClitMesh, "Glans Clitoridis", "female_external_genitalia");

  // Clitoral Prepuce / Hood formed anteriorly by the labia minora bifurcation
  const prepuceGeo = new THREE.TorusGeometry(0.0105 * scaleFactor, 0.004 * scaleFactor, 10, 18, Math.PI * 1.15);
  const prepuceMesh = new THREE.Mesh(prepuceGeo, labiaMinoraMat.clone());
  prepuceMesh.position.copy(clitoralGlansPos).add(new THREE.Vector3(0, 0.003, 0.003));
  prepuceMesh.rotation.z = -Math.PI * 0.075;
  prepuceMesh.rotation.x = 0.45;
  prepuceMesh.updateMatrix();
  registerFemalePelvic(prepuceMesh, "Clitoral Prepuce (Hood)", "female_external_genitalia");

  // 7. Perineal Body (fibromuscular wedge between vaginal introitus & Z-Anatomy external anal sphincter)
  const perinealBodyGeo = new THREE.SphereGeometry(0.016 * scaleFactor, 14, 12);
  perinealBodyGeo.scale(1.05, 0.9, 1.4);
  const perinealBodyMesh = new THREE.Mesh(perinealBodyGeo, pelvicMuscleMat.clone());
  perinealBodyMesh.position.set(cx, introitusPos.y + 0.004, introitusPos.z - 0.068);
  perinealBodyMesh.updateMatrix();
  registerFemalePelvic(perinealBodyMesh, "Perineal Body (Central Tendon of Perineum)", "female_external_genitalia");

  // 8. Bilateral Internal & External Structures (Fallopian Tubes, Ovaries, Ligaments, Vessels, Crura, Bulbs, Labia, Bartholin)
  for (const side of [-1, 1] as const) {
    const sideLabel = side === -1 ? "Right" : "Left";

    // Fallopian (Uterine) Tube: cornu -> isthmus -> ampulla -> infundibulum
    const cornuPt = new THREE.Vector3(cx + side * 0.032 * scaleFactor, corpusPos.y + 0.026, corpusPos.z + 0.022);
    const ovaryPos = new THREE.Vector3(cx + side * 0.095 * scaleFactor, corpusPos.y - 0.022, corpusPos.z - 0.048);
    const infundibPos = new THREE.Vector3(cx + side * 0.112 * scaleFactor, corpusPos.y - 0.014, corpusPos.z - 0.044);

    const tubeCurve = new THREE.CatmullRomCurve3([
      cornuPt,
      new THREE.Vector3(cx + side * 0.068 * scaleFactor, corpusPos.y + 0.034, corpusPos.z + 0.008),
      new THREE.Vector3(cx + side * 0.104 * scaleFactor, corpusPos.y + 0.016, corpusPos.z - 0.022),
      infundibPos,
    ]);
    const tubeGeo = new THREE.TubeGeometry(tubeCurve, 22, 0.0068 * scaleFactor, 10, false);
    const tubeMesh = new THREE.Mesh(tubeGeo, uterineMat.clone());
    tubeMesh.updateMatrix();
    registerFemalePelvic(tubeMesh, `Fallopian Tube (${sideLabel})`);

    // Flared Infundibulum & Fimbriae
    const fimbriaeGeo = new THREE.ConeGeometry(0.018 * scaleFactor, 0.025 * scaleFactor, 14, 1, true);
    const fimbriaeMesh = new THREE.Mesh(fimbriaeGeo, cervixMat.clone());
    fimbriaeMesh.position.copy(infundibPos).add(new THREE.Vector3(0, -0.006, -0.003));
    fimbriaeMesh.rotation.z = side * -0.45;
    fimbriaeMesh.rotation.x = 0.55;
    fimbriaeMesh.updateMatrix();
    registerFemalePelvic(fimbriaeMesh, `Infundibulum & Fimbriae (${sideLabel})`);

    // Ovary (almond follicular gonad in ovarian fossa)
    const ovaryGeo = new THREE.SphereGeometry(0.022 * scaleFactor, 18, 14);
    ovaryGeo.scale(0.8, 1.46, 0.7);
    const ovaryMesh = new THREE.Mesh(ovaryGeo, ovaryMat.clone());
    ovaryMesh.position.copy(ovaryPos);
    ovaryMesh.rotation.z = side * 0.22;
    ovaryMesh.updateMatrix();
    registerFemalePelvic(ovaryMesh, `Ovary & Follicular Cortex (${sideLabel})`);

    // Utero-ovarian Ligament
    const uoCurve = new THREE.CatmullRomCurve3([
      cornuPt.clone().add(new THREE.Vector3(0, -0.008, -0.008)),
      new THREE.Vector3((cornuPt.x + ovaryPos.x) * 0.5, (cornuPt.y + ovaryPos.y) * 0.5, (cornuPt.z + ovaryPos.z) * 0.5),
      ovaryPos.clone(),
    ]);
    const uoMesh = new THREE.Mesh(
      new THREE.TubeGeometry(uoCurve, 10, 0.0036 * scaleFactor, 8, false),
      ligamentMat.clone()
    );
    uoMesh.updateMatrix();
    registerFemalePelvic(uoMesh, `Ligament of Ovary (${sideLabel})`);

    // Suspensory (Infundibulopelvic) Ligament ascending over pelvic brim
    const suspCurve = new THREE.CatmullRomCurve3([
      ovaryPos.clone().add(new THREE.Vector3(side * 0.006, 0.012, 0)),
      new THREE.Vector3(cx + side * 0.118 * scaleFactor, ovaryPos.y + 0.095, ovaryPos.z + 0.012),
      new THREE.Vector3(cx + side * 0.095 * scaleFactor, ovaryPos.y + 0.21, ovaryPos.z + 0.024),
    ]);
    const suspMesh = new THREE.Mesh(
      new THREE.TubeGeometry(suspCurve, 12, 0.0045 * scaleFactor, 8, false),
      ligamentMat.clone()
    );
    suspMesh.updateMatrix();
    registerFemalePelvic(suspMesh, `Suspensory Ligament of Ovary (${sideLabel})`);

    // Curved Broad Ligament peritoneal fold
    const broadGeo = new THREE.CylinderGeometry(
      0.08 * scaleFactor,
      0.086 * scaleFactor,
      0.07 * scaleFactor,
      12,
      1,
      true,
      side === 1 ? 0 : Math.PI,
      Math.PI * 0.4
    );
    const broadMesh = new THREE.Mesh(broadGeo, ligamentMat.clone());
    broadMesh.position.set(cx + side * 0.03 * scaleFactor, (corpusPos.y + cervixPos.y) * 0.5, corpusPos.z - 0.018);
    broadMesh.rotation.y = side === 1 ? Math.PI * 0.35 : -Math.PI * 0.35;
    broadMesh.updateMatrix();
    registerFemalePelvic(broadMesh, `Broad Ligament of Uterus (${sideLabel})`);

    // Round Ligament of Uterus coursing from cornua through inguinal canal to labia majora
    const roundCurve = new THREE.CatmullRomCurve3([
      cornuPt.clone().add(new THREE.Vector3(0, -0.004, 0.006)),
      new THREE.Vector3(cx + side * 0.108 * scaleFactor, corpusPos.y - 0.018, pubisFrontZ - 0.015),
      new THREE.Vector3(cx + side * 0.056 * scaleFactor, pubisTopY - 0.02, pubisFrontZ + 0.012),
      new THREE.Vector3(cx + side * 0.028 * scaleFactor, subpubicY + 0.008, pubisFrontZ + 0.012),
    ]);
    const roundMesh = new THREE.Mesh(
      new THREE.TubeGeometry(roundCurve, 16, 0.0038 * scaleFactor, 8, false),
      ligamentMat.clone()
    );
    roundMesh.updateMatrix();
    registerFemalePelvic(roundMesh, `Round Ligament of Uterus (${sideLabel})`);

    // Uterosacral Ligament anchoring cervix posteriorly to Z-Anatomy Sacrum
    const uterosacralCurve = new THREE.CatmullRomCurve3([
      cervixPos.clone().add(new THREE.Vector3(side * 0.018 * scaleFactor, 0.004, -0.006)),
      new THREE.Vector3(cx + side * 0.044 * scaleFactor, (cervixPos.y + coccyxY) * 0.5 + 0.03, (cervixPos.z + sacrumFrontZ) * 0.5),
      new THREE.Vector3(cx + side * 0.052 * scaleFactor, coccyxY + 0.095, sacrumFrontZ),
    ]);
    const uterosacralMesh = new THREE.Mesh(
      new THREE.TubeGeometry(uterosacralCurve, 12, 0.0038 * scaleFactor, 8, false),
      ligamentMat.clone()
    );
    uterosacralMesh.updateMatrix();
    registerFemalePelvic(uterosacralMesh, `Uterosacral Ligament (${sideLabel})`);

    // Uterine Artery (Red) arising directly from Z-Anatomy Internal Iliac Anterior Division (y~0.515)
    const arteryCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(cx + side * 0.074, 0.515, -0.045),
      new THREE.Vector3(cx + side * 0.088, 0.378, -0.058),
      new THREE.Vector3(cx + side * 0.044, cervixPos.y + 0.014, cervixPos.z + 0.008),
      new THREE.Vector3(cx + side * 0.036 * scaleFactor, corpusPos.y + 0.02, corpusPos.z + 0.014),
    ]);
    const arteryMesh = new THREE.Mesh(
      new THREE.TubeGeometry(arteryCurve, 18, 0.0042 * scaleFactor, 8, false),
      arteryMat.clone()
    );
    arteryMesh.updateMatrix();
    registerFemalePelvic(arteryMesh, `Uterine Artery (${sideLabel})`, "female_reproductive", { isVesselOrNerve: true });

    // Ovarian Artery (Red) descending retroperitoneally from L2 Aorta into Ovary
    const ovarianArtCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(cx + side * 0.018, 0.86, 0.008),
      new THREE.Vector3(cx + side * 0.085, 0.68, -0.025),
      new THREE.Vector3(cx + side * 0.112, 0.50, -0.048),
      ovaryPos.clone(),
    ]);
    const ovarianArtMesh = new THREE.Mesh(
      new THREE.TubeGeometry(ovarianArtCurve, 18, 0.0036 * scaleFactor, 8, false),
      arteryMat.clone()
    );
    ovarianArtMesh.updateMatrix();
    registerFemalePelvic(ovarianArtMesh, `Ovarian Artery (${sideLabel})`, "female_reproductive", { isVesselOrNerve: true });

    // Ovarian & Uterine Venous Plexus (Blue) draining to IVC (right) / Left Renal Vein (left)
    const veinCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(cx + side * 0.04 * scaleFactor, corpusPos.y + 0.008, corpusPos.z + 0.006),
      ovaryPos.clone().add(new THREE.Vector3(side * 0.006, 0.015, 0.006)),
      new THREE.Vector3(cx + side * 0.118, 0.54, -0.042),
      new THREE.Vector3(cx + side * 0.068, 0.78, -0.008),
      new THREE.Vector3(side === -1 ? cx - 0.024 : cx + 0.048, side === -1 ? 0.88 : 0.94, 0.012),
    ]);
    const veinMesh = new THREE.Mesh(
      new THREE.TubeGeometry(veinCurve, 20, 0.004 * scaleFactor, 8, false),
      veinMat.clone()
    );
    veinMesh.updateMatrix();
    registerFemalePelvic(veinMesh, `Ovarian & Uterine Venous Plexus (${sideLabel})`, "female_reproductive", { isVesselOrNerve: true });

    // Crus of Clitoris anchored along Z-Anatomy Ischiopubic Ramus
    const crusCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(cx + side * 0.006 * scaleFactor, subpubicY - 0.008, subpubicArchZ - 0.006),
      new THREE.Vector3(cx + side * 0.025 * scaleFactor, subpubicY - 0.028, subpubicArchZ - 0.038),
      new THREE.Vector3(cx + side * 0.044 * scaleFactor, subpubicY - 0.056, subpubicArchZ - 0.078),
    ]);
    const crusMesh = new THREE.Mesh(
      new THREE.TubeGeometry(crusCurve, 12, 0.0062 * scaleFactor, 8, false),
      erectileFemaleMat.clone()
    );
    crusMesh.updateMatrix();
    registerFemalePelvic(crusMesh, `Crus of Clitoris (${sideLabel})`, "female_external_genitalia");

    // Bulb of Vestibule flanking the Vaginal Introitus & Urethra
    const bulbCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(cx + side * 0.008 * scaleFactor, clitoralGlansPos.y - 0.004, clitoralGlansPos.z - 0.01),
      new THREE.Vector3(cx + side * 0.024 * scaleFactor, urethralMeatusPos.y, urethralMeatusPos.z - 0.012),
      new THREE.Vector3(cx + side * 0.024 * scaleFactor, introitusPos.y + 0.004, introitusPos.z - 0.022),
    ]);
    const bulbMesh = new THREE.Mesh(
      new THREE.TubeGeometry(bulbCurve, 12, 0.0105 * scaleFactor, 10, false),
      erectileFemaleMat.clone()
    );
    bulbMesh.updateMatrix();
    registerFemalePelvic(bulbMesh, `Vestibular Bulb (${sideLabel})`, "female_external_genitalia");

    // Greater Vestibular (Bartholin's) Gland posterolateral to introitus
    const bartholinMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.0072 * scaleFactor, 12, 10),
      glandMat.clone()
    );
    bartholinMesh.position.set(cx + side * 0.022 * scaleFactor, introitusPos.y + 0.003, introitusPos.z - 0.018);
    bartholinMesh.updateMatrix();
    registerFemalePelvic(bartholinMesh, `Greater Vestibular (Bartholin's) Gland (${sideLabel})`, "female_external_genitalia");

    // Labium Minus (inner mucosal fold framing vestibule -> posterior fourchette)
    const labMinorCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(cx + side * 0.008 * scaleFactor, clitoralGlansPos.y - 0.002, clitoralGlansPos.z - 0.004),
      new THREE.Vector3(cx + side * 0.015 * scaleFactor, urethralMeatusPos.y - 0.008, urethralMeatusPos.z - 0.006),
      new THREE.Vector3(cx + side * 0.014 * scaleFactor, introitusPos.y - 0.004, introitusPos.z - 0.006),
      new THREE.Vector3(cx + side * 0.004 * scaleFactor, introitusPos.y - 0.005, introitusPos.z - 0.032),
    ]);
    const labMinorMesh = new THREE.Mesh(
      new THREE.TubeGeometry(labMinorCurve, 16, 0.005 * scaleFactor, 10, false),
      labiaMinoraMat.clone()
    );
    labMinorMesh.updateMatrix();
    registerFemalePelvic(labMinorMesh, `Labium Minus (${sideLabel})`, "female_external_genitalia");

    // Labium Majus (outer cutaneous fold framing pudendal cleft)
    const labMajorCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(cx + side * 0.022 * scaleFactor, subpubicY + 0.014, pubisFrontZ + 0.012),
      new THREE.Vector3(cx + side * 0.032 * scaleFactor, urethralMeatusPos.y + 0.008, urethralMeatusPos.z + 0.014),
      new THREE.Vector3(cx + side * 0.029 * scaleFactor, introitusPos.y - 0.006, introitusPos.z - 0.006),
      new THREE.Vector3(cx + side * 0.014 * scaleFactor, introitusPos.y - 0.006, introitusPos.z - 0.044),
    ]);
    const labMajorGeo = new THREE.TubeGeometry(labMajorCurve, 18, 0.0125 * scaleFactor, 12, false);
    const labMajorMesh = new THREE.Mesh(labMajorGeo, cutaneousVulvaMat.clone());
    labMajorMesh.updateMatrix();
    registerFemalePelvic(labMajorMesh, `Labium Majus (${sideLabel})`, "female_external_genitalia", { skinToneSync: true });

    // Levator Ani Pelvic Floor Muscular Sling
    const levatorGeo = new THREE.CylinderGeometry(
      0.118 * scaleFactor,
      0.048 * scaleFactor,
      0.105 * scaleFactor,
      16,
      1,
      true,
      0,
      Math.PI
    );
    const levatorMesh = new THREE.Mesh(levatorGeo, pelvicMuscleMat.clone());
    levatorMesh.position.set(cx + side * 0.052 * scaleFactor, bladderMinY - 0.012, bladderCenterZ - 0.02);
    levatorMesh.rotation.z = side * 0.38;
    levatorMesh.rotation.y = side === -1 ? Math.PI * 0.5 : -Math.PI * 0.5;
    levatorMesh.updateMatrix();
    registerFemalePelvic(levatorMesh, `Levator Ani Pelvic Floor (${sideLabel})`, "pelvic_floor");
  }

  return { pelvicMeshes, mammaryMeshes, disposables };
}
