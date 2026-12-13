import * as THREE from "three";
import type { ConcreteSystemId } from "../components/AnatomyAtlas3D";
import type { BiologicalSex } from "./anatomyModelLoader";

export type ExplodeLayoutMode = "radial" | "tray" | "side_by_side" | "by_size";

export interface KnollGroupHeader {
  id: string;
  label: string;
  worldPos: THREE.Vector3;
}

const SYSTEM_LABELS: Record<string, string> = {
  skeletal: "Skeletal",
  muscular: "Muscular",
  cardiovascular: "Cardiovascular",
  respiratory: "Respiratory",
  nervous: "Nervous",
  digestive: "Digestive",
  renal: "Renal & Urinary",
  lymphatic: "Lymphatic",
  integumentary: "Integumentary",
  reproductive: "Reproductive",
};

export function ensureMeshKnollMetrics(mesh: THREE.Mesh): void {
  if (!mesh.userData) mesh.userData = {};
  if (!mesh.userData.originalPosition) {
    mesh.userData.originalPosition = mesh.position.clone();
  }
  if (!mesh.userData.knollCenter || !mesh.userData.knollSize) {
    const savedPos = mesh.position.clone();
    mesh.position.copy(mesh.userData.originalPosition as THREE.Vector3);
    mesh.updateWorldMatrix(true, false);

    const box = new THREE.Box3().setFromObject(mesh);
    const center = new THREE.Vector3();
    const size = new THREE.Vector3();
    if (!box.isEmpty()) {
      box.getCenter(center);
      box.getSize(size);
    }
    mesh.userData.knollCenter = center;
    mesh.userData.knollSize = size;
    mesh.userData.knollLocalCenter = mesh.parent
      ? mesh.parent.worldToLocal(center.clone())
      : center.clone();
    const vol = Math.max(0.0001, size.x * size.y * size.z);
    mesh.userData.knollSortScore = Math.cbrt(vol) * 0.45 + size.length() * 0.55;

    mesh.position.copy(savedPos);
    mesh.updateWorldMatrix(true, false);
  }
}

function isMeshExcludedForSex(mesh: THREE.Mesh, biologicalSex: BiologicalSex): boolean {
  const meshSex = mesh.userData?.sex as BiologicalSex | undefined;
  const sTag = (mesh.userData?.sexTag || "unisex") as string;
  if (biologicalSex === "male") {
    if (meshSex === "female" || sTag === "female_only" || sTag === "pregnancy") return true;
  } else {
    if (meshSex === "male" || sTag === "male_only") return true;
  }
  const nl = (mesh.name || "").toLowerCase();
  if (
    biologicalSex === "female" &&
    /\b(testis|testicular|pampiniform|prostate|penis|glans|cavernosum|spongiosum|bulbospongios|scrotum|scrotal|vas deferens|ductus deferens|seminal|male urethra|epididym)\b/.test(
      nl
    )
  ) {
    return true;
  }
  if (
    biologicalSex === "male" &&
    /\b(uterus|uterine|ovary|ovarian|fallopian|fimbriae|infundibulum|cervix|vagina|clitor|prepuce|vulva|vestibular|bartholin|introitus|labia|labium|mons pubis|perineal body|broad ligament|round ligament of uterus|suspensory ligament of ovary|uterosacral|female urethra|mammary|breast|areola|nipple)\b/.test(
      nl
    )
  ) {
    return true;
  }
  return false;
}

function setMeshKnollTargetWorld(mesh: THREE.Mesh, targetWorldCenter: THREE.Vector3): void {
  ensureMeshKnollMetrics(mesh);
  const knollLocalCenter = mesh.userData.knollLocalCenter as THREE.Vector3;
  const targetLocal = mesh.parent
    ? mesh.parent.worldToLocal(targetWorldCenter.clone())
    : targetWorldCenter.clone();
  mesh.userData.knollLocalDelta = targetLocal.sub(knollLocalCenter);
}

interface ComputeKnollingParams {
  mode: ExplodeLayoutMode;
  systemMeshes: Record<ConcreteSystemId, THREE.Mesh[]>;
  femalePelvisMeshes: THREE.Mesh[];
  visibleSystems: Record<ConcreteSystemId, boolean>;
  biologicalSex: BiologicalSex;
}

export function computeKnollingLayout({
  mode,
  systemMeshes,
  femalePelvisMeshes,
  visibleSystems,
  biologicalSex,
}: ComputeKnollingParams): {
  headers: KnollGroupHeader[];
  boundsCenter: THREE.Vector3;
  boundsSize: THREE.Vector3;
} {
  const headers: KnollGroupHeader[] = [];

  // Always reset all knollLocalDelta to (0,0,0) first so hidden/inactive systems (e.g. X-ray skeleton) stay centered
  for (const sysId of Object.keys(systemMeshes) as ConcreteSystemId[]) {
    for (const mesh of systemMeshes[sysId]) {
      if (!mesh.userData) mesh.userData = {};
      if (!mesh.userData.knollLocalDelta) {
        mesh.userData.knollLocalDelta = new THREE.Vector3(0, 0, 0);
      } else {
        (mesh.userData.knollLocalDelta as THREE.Vector3).set(0, 0, 0);
      }
    }
  }
  for (const mesh of femalePelvisMeshes) {
    if (!mesh.userData) mesh.userData = {};
    if (!mesh.userData.knollLocalDelta) {
      mesh.userData.knollLocalDelta = new THREE.Vector3(0, 0, 0);
    } else {
      (mesh.userData.knollLocalDelta as THREE.Vector3).set(0, 0, 0);
    }
  }

  if (mode === "radial") {
    return {
      headers,
      boundsCenter: new THREE.Vector3(0, 0.36, 0),
      boundsSize: new THREE.Vector3(2.5, 3.2, 1.8),
    };
  }

  const activeSystems = (Object.keys(systemMeshes) as ConcreteSystemId[]).filter(
    (sysId) => Boolean(visibleSystems[sysId])
  );

  const getActiveMeshesForSystem = (sysId: ConcreteSystemId): THREE.Mesh[] => {
    const list = systemMeshes[sysId] || [];
    return list.filter((mesh) => {
      if (mesh.userData?.attachmentType) return false;
      if (isMeshExcludedForSex(mesh, biologicalSex)) return false;
      return true;
    });
  };

  if (activeSystems.length === 0) {
    return {
      headers,
      boundsCenter: new THREE.Vector3(0, 0.36, 0),
      boundsSize: new THREE.Vector3(2.5, 3.2, 1.8),
    };
  }

  const overallBox = new THREE.Box3();

  if (mode === "side_by_side") {
    const spacing = 1.45;
    const totalW = (activeSystems.length - 1) * spacing;
    const startX = -totalW / 2;

    activeSystems.forEach((sysId, idx) => {
      const meshes = getActiveMeshesForSystem(sysId);
      const offsetX = startX + idx * spacing;

      headers.push({
        id: `sys-sbs-${sysId}`,
        label: `${SYSTEM_LABELS[sysId] || sysId} (${meshes.length})`,
        worldPos: new THREE.Vector3(offsetX, 2.38, 0),
      });

      const sysBox = new THREE.Box3();
      meshes.forEach((m) => {
        ensureMeshKnollMetrics(m);
        const c = m.userData.knollCenter as THREE.Vector3;
        if (c) sysBox.expandByPoint(c);
      });
      const sysCenter = new THREE.Vector3();
      if (!sysBox.isEmpty()) sysBox.getCenter(sysCenter);

      meshes.forEach((mesh) => {
        ensureMeshKnollMetrics(mesh);
        const restCenter = mesh.userData.knollCenter as THREE.Vector3;
        const size = mesh.userData.knollSize as THREE.Vector3;
        const targetWorldCenter = new THREE.Vector3(
          restCenter.x - sysCenter.x + offsetX,
          restCenter.y,
          restCenter.z
        );
        setMeshKnollTargetWorld(mesh, targetWorldCenter);

        const half = size.clone().multiplyScalar(0.5);
        overallBox.expandByPoint(targetWorldCenter.clone().sub(half));
        overallBox.expandByPoint(targetWorldCenter.clone().add(half));
      });

      if (sysId === "renal" && biologicalSex === "female") {
        femalePelvisMeshes.forEach((mesh) => {
          if (mesh.userData?.attachmentType) return;
          ensureMeshKnollMetrics(mesh);
          const restCenter = mesh.userData.knollCenter as THREE.Vector3;
          const targetWorldCenter = new THREE.Vector3(
            restCenter.x - sysCenter.x + offsetX,
            restCenter.y,
            restCenter.z
          );
          setMeshKnollTargetWorld(mesh, targetWorldCenter);
        });
      }
    });

    const boundsCenter = new THREE.Vector3(0, 0.75, 0);
    const boundsSize = new THREE.Vector3(Math.max(3.5, totalW + 1.8), 3.4, 2.0);
    if (!overallBox.isEmpty()) {
      overallBox.getCenter(boundsCenter);
      overallBox.getSize(boundsSize);
    }
    return { headers, boundsCenter, boundsSize };
  }

  // Tray or By Size
  interface GridItem {
    mesh: THREE.Mesh;
    score: number;
    w: number;
    h: number;
    sysId: string;
  }

  const allItems: GridItem[] = [];
  activeSystems.forEach((sysId) => {
    const meshes = getActiveMeshesForSystem(sysId);
    meshes.forEach((mesh) => {
      ensureMeshKnollMetrics(mesh);
      const size = (mesh.userData.knollSize as THREE.Vector3) || new THREE.Vector3(0.2, 0.2, 0.2);
      allItems.push({
        mesh,
        score: (mesh.userData.knollSortScore as number) || 0.1,
        w: Math.max(0.08, Math.min(1.8, size.x)),
        h: Math.max(0.08, Math.min(1.8, size.y)),
        sysId,
      });
    });
  });

  if (biologicalSex === "female" && visibleSystems.renal) {
    femalePelvisMeshes.forEach((mesh) => {
      if (mesh.userData?.attachmentType) return;
      ensureMeshKnollMetrics(mesh);
      const size = (mesh.userData.knollSize as THREE.Vector3) || new THREE.Vector3(0.2, 0.2, 0.2);
      allItems.push({
        mesh,
        score: (mesh.userData.knollSortScore as number) || 0.1,
        w: Math.max(0.08, Math.min(1.8, size.x)),
        h: Math.max(0.08, Math.min(1.8, size.y)),
        sysId: "renal",
      });
    });
  }

  if (allItems.length === 0) {
    return {
      headers,
      boundsCenter: new THREE.Vector3(0, 0.45, 0),
      boundsSize: new THREE.Vector3(3.0, 3.0, 1.5),
    };
  }

  const packGrid = (
    itemsToPack: GridItem[],
    maxRowWidth: number,
    gap = 0.08
  ): { placements: Array<{ item: GridItem; cx: number; cy: number }>; width: number; height: number } => {
    const sorted = [...itemsToPack].sort((a, b) => b.score - a.score);
    const rows: Array<{ items: GridItem[]; width: number; height: number }> = [];
    let curRow: GridItem[] = [];
    let curW = 0;
    let curH = 0;

    for (const it of sorted) {
      const nextW = curRow.length === 0 ? it.w : curW + gap + it.w;
      if (curRow.length > 0 && nextW > maxRowWidth) {
        rows.push({ items: curRow, width: curW, height: curH });
        curRow = [it];
        curW = it.w;
        curH = it.h;
      } else {
        curRow.push(it);
        curW = nextW;
        curH = Math.max(curH, it.h);
      }
    }
    if (curRow.length > 0) {
      rows.push({ items: curRow, width: curW, height: curH });
    }

    const totalH =
      rows.reduce((sum, r) => sum + r.height, 0) + Math.max(0, rows.length - 1) * gap;
    const maxW = rows.reduce((m, r) => Math.max(m, r.width), 0);

    const placements: Array<{ item: GridItem; cx: number; cy: number }> = [];
    let yTop = totalH / 2;

    for (const r of rows) {
      let xLeft = -r.width / 2;
      const rowCy = yTop - r.height / 2;
      for (const it of r.items) {
        placements.push({
          item: it,
          cx: xLeft + it.w / 2,
          cy: rowCy,
        });
        xLeft += it.w + gap;
      }
      yTop -= r.height + gap;
    }

    return { placements, width: maxW, height: totalH };
  };

  if (mode === "by_size") {
    const targetRowW = Math.max(3.2, Math.sqrt(allItems.length) * 0.48);
    const packed = packGrid(allItems, targetRowW, 0.08);
    const centerY = 0.45;

    headers.push({
      id: "grid-all-size",
      label: `All Structures · Largest First (${allItems.length})`,
      worldPos: new THREE.Vector3(0, centerY + packed.height / 2 + 0.35, 0),
    });

    packed.placements.forEach(({ item, cx, cy }) => {
      const targetWorld = new THREE.Vector3(cx, centerY + cy, 0);
      setMeshKnollTargetWorld(item.mesh, targetWorld);
      overallBox.expandByPoint(new THREE.Vector3(cx - item.w / 2, centerY + cy - item.h / 2, -0.2));
      overallBox.expandByPoint(new THREE.Vector3(cx + item.w / 2, centerY + cy + item.h / 2, 0.2));
    });

    const boundsCenter = new THREE.Vector3(0, centerY, 0);
    const boundsSize = new THREE.Vector3(
      Math.max(2.5, packed.width + 0.8),
      Math.max(2.5, packed.height + 1.1),
      1.6
    );
    return { headers, boundsCenter, boundsSize };
  }

  // "tray": Group by system, largest first per system, arranged in 1 row (<= 4 systems) or 2 rows (> 4)
  const sysOrder = activeSystems.filter((sid) => allItems.some((it) => it.sysId === sid));
  const packedBlocks = sysOrder.map((sysId) => {
    const sysItems = allItems.filter((it) => it.sysId === sysId);
    const blockMaxW = Math.max(1.4, Math.sqrt(sysItems.length) * 0.36);
    const packed = packGrid(sysItems, blockMaxW, 0.06);
    return {
      sysId,
      count: sysItems.length,
      ...packed,
    };
  });

  const rowsOfBlocks: typeof packedBlocks[] =
    packedBlocks.length <= 4
      ? [packedBlocks]
      : [
          packedBlocks.slice(0, Math.ceil(packedBlocks.length / 2)),
          packedBlocks.slice(Math.ceil(packedBlocks.length / 2)),
        ];

  const blockGapX = 0.55;
  const blockGapY = 0.85;
  const rowMetas = rowsOfBlocks.map((row) => ({
    blocks: row,
    width: row.reduce((s, b) => s + b.width, 0) + Math.max(0, row.length - 1) * blockGapX,
    height: row.reduce((m, b) => Math.max(m, b.height), 0),
  }));

  const totalTrayH =
    rowMetas.reduce((s, r) => s + r.height, 0) + Math.max(0, rowMetas.length - 1) * blockGapY;
  const centerTrayY = 0.45;
  let curRowTopY = centerTrayY + totalTrayH / 2;

  rowMetas.forEach((rm) => {
    let curBlockX = -rm.width / 2;
    const rowCy = curRowTopY - rm.height / 2;

    rm.blocks.forEach((blk) => {
      const blockCx = curBlockX + blk.width / 2;
      headers.push({
        id: `tray-${blk.sysId}`,
        label: `${SYSTEM_LABELS[blk.sysId] || blk.sysId} (${blk.count})`,
        worldPos: new THREE.Vector3(blockCx, rowCy + blk.height / 2 + 0.28, 0),
      });

      blk.placements.forEach(({ item, cx, cy }) => {
        const targetWorld = new THREE.Vector3(blockCx + cx, rowCy + cy, 0);
        setMeshKnollTargetWorld(item.mesh, targetWorld);
        overallBox.expandByPoint(
          new THREE.Vector3(targetWorld.x - item.w / 2, targetWorld.y - item.h / 2, -0.2)
        );
        overallBox.expandByPoint(
          new THREE.Vector3(targetWorld.x + item.w / 2, targetWorld.y + item.h / 2, 0.2)
        );
      });

      curBlockX += blk.width + blockGapX;
    });

    curRowTopY -= rm.height + blockGapY;
  });

  const boundsCenter = new THREE.Vector3(0, centerTrayY, 0);
  const boundsSize = new THREE.Vector3(3.5, 3.5, 1.8);
  if (!overallBox.isEmpty()) {
    overallBox.getCenter(boundsCenter);
    overallBox.getSize(boundsSize);
    boundsSize.x += 0.8;
    boundsSize.y += 1.0;
  }
  return { headers, boundsCenter, boundsSize };
}
