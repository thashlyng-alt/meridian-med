import * as THREE from "three";
import type { BodySystemId } from "../types";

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
    color: 0xd42f3a,
    roughness: 0.22,
    metalness: 0.08,
  });
  const veinMat = new THREE.MeshStandardMaterial({
    color: 0x2d6dbf,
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
  const skinShellMat = new THREE.MeshStandardMaterial({
    color: 0xdca082,
    roughness: 0.44,
    metalness: 0.02,
    transparent: true,
    opacity: 0.94,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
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
  const mammaryMat = new THREE.MeshStandardMaterial({
    color: 0xe0a28f,
    roughness: 0.42,
    metalness: 0.02,
    transparent: true,
    opacity: 0.95,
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

  // =====================================================================
  // 9. INTEGUMENTARY SYSTEM (INTERACTIVE SKIN ENVELOPE)
  // =====================================================================
  const addIntegumentPart = (
    geo: THREE.BufferGeometry,
    label: string,
    pos?: [number, number, number]
  ) => {
    const m = new THREE.Mesh(geo, skinShellMat.clone());
    m.name = label;
    m.userData.meshDisplayName = label;
    if (pos) m.position.set(...pos);
    registerPart(m, "integument_layers", "integumentary");
  };

  const torsoSkinPts = [
    new THREE.Vector2(0.01, -0.18),
    new THREE.Vector2(0.24, -0.12),
    new THREE.Vector2(0.27, 0.06),
    new THREE.Vector2(0.24, 0.38),
    new THREE.Vector2(0.275, 0.88),
    new THREE.Vector2(0.32, 1.38),
    new THREE.Vector2(0.35, 1.54),
    new THREE.Vector2(0.115, 1.66),
    new THREE.Vector2(0.105, 1.84),
    new THREE.Vector2(0.01, 1.88),
  ];
  const torsoSkinGeo = new THREE.LatheGeometry(torsoSkinPts, 28);
  torsoSkinGeo.scale(1.02, 1, 0.62);
  addIntegumentPart(torsoSkinGeo, "Thoracoabdominal & Neck Integument");

  const headSkinGeo = new THREE.SphereGeometry(0.165, 24, 20);
  headSkinGeo.scale(0.86, 1.18, 0.98);
  addIntegumentPart(headSkinGeo, "Cranial & Facial Integument", [0, 2.12, 0.01]);

  // Female Mammary Glands & Areola Complexes (2nd to 6th rib level)
  for (const side of [-1, 1] as const) {
    const sideLabel = side === -1 ? "Right" : "Left";
    const breastPts = [
      new THREE.Vector2(0.01, 0),
      new THREE.Vector2(0.065, 0.015),
      new THREE.Vector2(0.088, 0.04),
      new THREE.Vector2(0.082, 0.075),
      new THREE.Vector2(0.048, 0.1),
      new THREE.Vector2(0.015, 0.115),
      new THREE.Vector2(0.001, 0.118),
    ];
    const breastGeo = new THREE.LatheGeometry(breastPts, 18);
    breastGeo.scale(1.05, 1.05, 0.88);
    const breastMesh = new THREE.Mesh(breastGeo, mammaryMat.clone());
    breastMesh.name = `Mammary Gland & Glandular Lobules (${sideLabel})`;
    breastMesh.userData.meshDisplayName = `Mammary Gland (${sideLabel})`;
    breastMesh.position.set(side * 0.145, 1.34, 0.185);
    breastMesh.rotation.x = 0.1;
    breastMesh.rotation.y = side * -0.14;
    registerPart(breastMesh, "mammary_glands", "integumentary", { sex: "female" });

    const areolaMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.015, 12, 10),
      new THREE.MeshStandardMaterial({ color: 0xba6a58, roughness: 0.52 })
    );
    areolaMesh.scale.set(1.0, 1.0, 0.4);
    areolaMesh.position.set(side * 0.145, 1.335, 0.28);
    areolaMesh.name = `Areola & Nipple Complex (${sideLabel})`;
    areolaMesh.userData.meshDisplayName = `Areola & Nipple (${sideLabel})`;
    registerPart(areolaMesh, "mammary_glands", "integumentary", { sex: "female" });
  }

  for (const side of [-1, 1] as const) {
    const sideLabel = side === -1 ? "Right" : "Left";
    const upperArm = createMuscleBellyGeometry(
      new THREE.Vector3(side * 0.365, 1.52, -0.02),
      new THREE.Vector3(side * 0.405, 0.94, 0.0),
      0.088,
      1.0,
      0.95,
      0.4
    );
    const uArmMesh = new THREE.Mesh(upperArm.geometry, skinShellMat.clone());
    uArmMesh.name = `Brachial Integument (${sideLabel})`;
    uArmMesh.userData.meshDisplayName = `Brachial Integument (${sideLabel})`;
    uArmMesh.position.copy(upperArm.position);
    uArmMesh.quaternion.copy(upperArm.quaternion);
    registerPart(uArmMesh, "integument_layers", "integumentary");

    const forearm = createMuscleBellyGeometry(
      new THREE.Vector3(side * 0.405, 0.94, 0.0),
      new THREE.Vector3(side * 0.465, 0.35, 0.05),
      0.068,
      1.0,
      0.9,
      0.32
    );
    const fArmMesh = new THREE.Mesh(forearm.geometry, skinShellMat.clone());
    fArmMesh.name = `Antebrachial Integument (${sideLabel})`;
    fArmMesh.userData.meshDisplayName = `Antebrachial Integument (${sideLabel})`;
    fArmMesh.position.copy(forearm.position);
    fArmMesh.quaternion.copy(forearm.quaternion);
    registerPart(fArmMesh, "integument_layers", "integumentary");

    const thigh = createMuscleBellyGeometry(
      new THREE.Vector3(side * 0.18, -0.03, 0.0),
      new THREE.Vector3(side * 0.165, -0.82, 0.01),
      0.132,
      1.0,
      1.0,
      0.35
    );
    const thighMesh = new THREE.Mesh(thigh.geometry, skinShellMat.clone());
    thighMesh.name = `Femoral Thigh Integument (${sideLabel})`;
    thighMesh.userData.meshDisplayName = `Femoral Thigh Integument (${sideLabel})`;
    thighMesh.position.copy(thigh.position);
    thighMesh.quaternion.copy(thigh.quaternion);
    registerPart(thighMesh, "integument_layers", "integumentary");

    const calf = createMuscleBellyGeometry(
      new THREE.Vector3(side * 0.165, -0.82, 0.01),
      new THREE.Vector3(side * 0.15, -1.55, 0.0),
      0.086,
      0.95,
      1.05,
      0.3
    );
    const calfMesh = new THREE.Mesh(calf.geometry, skinShellMat.clone());
    calfMesh.name = `Crural Leg Integument (${sideLabel})`;
    calfMesh.userData.meshDisplayName = `Crural Leg Integument (${sideLabel})`;
    calfMesh.position.copy(calf.position);
    calfMesh.quaternion.copy(calf.quaternion);
    registerPart(calfMesh, "integument_layers", "integumentary");
  }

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
  // 7B. FEMALE REPRODUCTIVE ORGANS (UTERUS, TUBES, OVARIES, VAGINA)
  // =====================================================================
  const uterusPts = [
    new THREE.Vector2(0.005, -0.052),
    new THREE.Vector2(0.024, -0.038),
    new THREE.Vector2(0.036, 0.0),
    new THREE.Vector2(0.044, 0.032),
    new THREE.Vector2(0.04, 0.052),
    new THREE.Vector2(0.001, 0.058),
  ];
  const uterusGeo = new THREE.LatheGeometry(uterusPts, 16);
  uterusGeo.scale(1.0, 1.0, 0.68);
  const uterusMesh = new THREE.Mesh(uterusGeo, uterineMat.clone());
  uterusMesh.name = "Uterus (Fundus, Corpus & Internal Os)";
  uterusMesh.userData.meshDisplayName = "Uterus";
  uterusMesh.position.set(0, -0.055, 0.025);
  uterusMesh.rotation.x = 0.28;
  registerPart(uterusMesh, "female_reproductive", "renal", { sex: "female" });

  const vaginaGeo = new THREE.CylinderGeometry(0.022, 0.026, 0.065, 12);
  vaginaGeo.scale(1.1, 1, 0.72);
  const vaginaMesh = new THREE.Mesh(vaginaGeo, uterineMat.clone());
  vaginaMesh.name = "Vagina & Cervix";
  vaginaMesh.userData.meshDisplayName = "Vagina & Cervix";
  vaginaMesh.position.set(0, -0.115, 0.045);
  vaginaMesh.rotation.x = 0.35;
  registerPart(vaginaMesh, "female_reproductive", "renal", { sex: "female" });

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

  return {
    systemGroups,
    skinGroup,
    explodeOffsets,
    clickables,
    heartPulseMeshes,
    disposables,
  };
}

export function buildSyntheticIntegumentaryGroup(targetBox?: THREE.Box3): {
  group: THREE.Group;
  meshes: THREE.Mesh[];
  disposables: Array<{ dispose: () => void }>;
} {
  const group = new THREE.Group();
  const meshes: THREE.Mesh[] = [];
  const disposables: Array<{ dispose: () => void }> = [];

  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xdca082,
    roughness: 0.44,
    metalness: 0.02,
    transparent: true,
    opacity: 0.94,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  disposables.push(skinMat);

  const registerSkin = (
    geo: THREE.BufferGeometry,
    label: string,
    pos?: [number, number, number],
    quat?: THREE.Quaternion,
    sex?: "male" | "female",
    structureId = "integument_layers"
  ) => {
    const mat = skinMat.clone();
    const m = new THREE.Mesh(geo, mat);
    m.name = label;
    m.userData.meshDisplayName = label;
    m.userData.rawMeshName = label;
    m.userData.structureId = structureId;
    m.userData.system = "integumentary";
    m.userData.isSyntheticFallback = true;
    if (sex) m.userData.sex = sex;
    if (pos) m.position.set(...pos);
    if (quat) m.quaternion.copy(quat);
    geo.computeBoundingBox();
    const mc = new THREE.Vector3();
    if (geo.boundingBox) geo.boundingBox.getCenter(mc);
    if (pos) mc.add(new THREE.Vector3(...pos));
    m.userData.meshCenter = mc;
    m.receiveShadow = true;
    group.add(m);
    meshes.push(m);
    disposables.push(geo, mat);
  };

  const torsoPts = [
    new THREE.Vector2(0.01, -0.18),
    new THREE.Vector2(0.24, -0.12),
    new THREE.Vector2(0.275, 0.06),
    new THREE.Vector2(0.24, 0.38),
    new THREE.Vector2(0.275, 0.88),
    new THREE.Vector2(0.32, 1.38),
    new THREE.Vector2(0.355, 1.54),
    new THREE.Vector2(0.118, 1.66),
    new THREE.Vector2(0.105, 1.84),
    new THREE.Vector2(0.01, 1.88),
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoPts, 28);
  torsoGeo.scale(1.02, 1, 0.62);
  registerSkin(torsoGeo, "Thoracoabdominal & Cervical Integument");

  // Female Breasts contour
  for (const side of [-1, 1] as const) {
    const sideLabel = side === -1 ? "Right" : "Left";
    const bGeo = new THREE.SphereGeometry(0.08, 16, 12);
    bGeo.scale(1.05, 1.15, 0.75);
    registerSkin(
      bGeo,
      `Mammary Skin & Subcutis (${sideLabel})`,
      [side * 0.145, 1.34, 0.22],
      undefined,
      "female",
      "mammary_glands"
    );
  }

  const headGeo = new THREE.SphereGeometry(0.168, 24, 20);
  headGeo.scale(0.86, 1.18, 0.98);
  registerSkin(headGeo, "Cranial & Facial Integument", [0, 2.12, 0.01]);

  for (const side of [-1, 1] as const) {
    const sideLabel = side === -1 ? "Right" : "Left";
    const upperArm = createMuscleBellyGeometry(
      new THREE.Vector3(side * 0.37, 1.52, -0.02),
      new THREE.Vector3(side * 0.41, 0.94, 0.0),
      0.09,
      1.0,
      0.95,
      0.4
    );
    registerSkin(
      upperArm.geometry,
      `Brachial Skin & Subcutis (${sideLabel})`,
      [upperArm.position.x, upperArm.position.y, upperArm.position.z],
      upperArm.quaternion
    );

    const forearm = createMuscleBellyGeometry(
      new THREE.Vector3(side * 0.41, 0.94, 0.0),
      new THREE.Vector3(side * 0.465, 0.35, 0.05),
      0.07,
      1.0,
      0.9,
      0.32
    );
    registerSkin(
      forearm.geometry,
      `Antebrachial & Palmar Integument (${sideLabel})`,
      [forearm.position.x, forearm.position.y, forearm.position.z],
      forearm.quaternion
    );

    const thigh = createMuscleBellyGeometry(
      new THREE.Vector3(side * 0.18, -0.03, 0.0),
      new THREE.Vector3(side * 0.165, -0.82, 0.01),
      0.134,
      1.0,
      1.0,
      0.35
    );
    registerSkin(
      thigh.geometry,
      `Femoral Thigh Integument (${sideLabel})`,
      [thigh.position.x, thigh.position.y, thigh.position.z],
      thigh.quaternion
    );

    const calf = createMuscleBellyGeometry(
      new THREE.Vector3(side * 0.165, -0.82, 0.01),
      new THREE.Vector3(side * 0.15, -1.56, 0.0),
      0.088,
      0.95,
      1.05,
      0.3
    );
    registerSkin(
      calf.geometry,
      `Crural & Pedal Integument (${sideLabel})`,
      [calf.position.x, calf.position.y, calf.position.z],
      calf.quaternion
    );
  }

  if (targetBox && !targetBox.isEmpty()) {
    group.updateMatrixWorld(true);
    const localBox = new THREE.Box3().setFromObject(group);
    const localSize = new THREE.Vector3();
    const targetSize = new THREE.Vector3();
    localBox.getSize(localSize);
    targetBox.getSize(targetSize);
    if (localSize.y > 0.1 && targetSize.y > 0.1) {
      const sy = (targetSize.y * 1.02) / localSize.y;
      const sx = Math.min(sy * 1.15, Math.max(sy * 0.85, (targetSize.x * 1.04) / Math.max(localSize.x, 0.1)));
      const targetCenter = new THREE.Vector3();
      targetBox.getCenter(targetCenter);
      const localCenter = new THREE.Vector3();
      localBox.getCenter(localCenter);

      for (const m of meshes) {
        m.position.x = (m.position.x - localCenter.x) * sx + targetCenter.x;
        m.position.y = (m.position.y - localBox.min.y) * sy + targetBox.min.y;
        m.position.z = (m.position.z - localCenter.z) * sx + targetCenter.z;
        m.scale.multiply(new THREE.Vector3(sx, sy, sx));
        m.userData.originalPosition = m.position.clone();
        m.userData.meshCenter = m.position.clone();
      }
    }
  }

  return { group, meshes, disposables };
}
