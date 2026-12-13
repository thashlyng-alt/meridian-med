import * as THREE from "three";

export type CellTypeId = "plant" | "animal";

export interface CellOrganelleInfo {
  id: string;
  name: string;
  colorHex: string;
  cellTypes: CellTypeId[];
  anchor: [number, number, number];
  summary: string;
  medBioPearl: string;
}

export const CELL_ORGANELLES: CellOrganelleInfo[] = [
  {
    id: "nucleus",
    name: "Nucleus & Nucleolus",
    colorHex: "#8b5cf6",
    cellTypes: ["plant", "animal"],
    anchor: [0, 0.35, 0],
    summary: "Command center housing genomic DNA in chromatin and assembling ribosomal RNA inside the dense nucleolus.",
    medBioPearl: "High-Yield: Nuclear pore complexes regulate selective bidirectional nucleocytoplasmic transport via importins/exportins.",
  },
  {
    id: "mitochondrion",
    name: "Mitochondrion",
    colorHex: "#f97316",
    cellTypes: ["plant", "animal"],
    anchor: [0.62, -0.08, 0.32],
    summary: "Powerhouse of the cell generating ATP via oxidative phosphorylation across folded inner cristae membranes.",
    medBioPearl: "High-Yield: Maternal inheritance of mitochondrial DNA (mtDNA); mutations cause mitochondrial myopathies (MELAS, MERRF).",
  },
  {
    id: "golgi",
    name: "Golgi Apparatus",
    colorHex: "#eab308",
    cellTypes: ["plant", "animal"],
    anchor: [-0.54, 0.12, 0.36],
    summary: "Series of flattened cisternae (cis to trans face) responsible for protein glycosylation, sorting, and packaging.",
    medBioPearl: "High-Yield: I-cell disease results from deficiency in N-acetylglucosaminyl-1-phosphotransferase, preventing Golgi mannose-6-phosphate tagging.",
  },
  {
    id: "er",
    name: "Endoplasmic Reticulum (RER & SER)",
    colorHex: "#3b82f6",
    cellTypes: ["plant", "animal"],
    anchor: [0.18, 0.44, -0.26],
    summary: "Interconnected membranous network: Rough ER studded with ribosomes for protein synthesis; Smooth ER for lipid metabolism & Ca2+ storage.",
    medBioPearl: "High-Yield: Sarcoplasmic reticulum in muscle cells is specialized SER storing calcium for troponin-C contraction coupling.",
  },
  {
    id: "plasma_membrane",
    name: "Plasma Membrane",
    colorHex: "#06b6d4",
    cellTypes: ["plant", "animal"],
    anchor: [0.95, 0.05, 0.45],
    summary: "Selectively permeable phospholipid bilayer embedded with transmembrane proteins and cholesterol modulating fluidity.",
    medBioPearl: "High-Yield: Fluid mosaic model; disruption by complement membrane attack complex (MAC) causes osmotic lysis.",
  },
  {
    id: "cytoplasm",
    name: "Cytoplasm / Cytosol",
    colorHex: "#64748b",
    cellTypes: ["plant", "animal"],
    anchor: [-0.72, -0.35, 0.42],
    summary: "Aqueous gel matrix suspending organelles and hosting intermediary metabolism, glycolysis, and cytoskeletal filaments.",
    medBioPearl: "High-Yield: Cytoskeleton comprises microfilaments (actin), intermediate filaments (vimentin/keratin), and microtubules (tubulin).",
  },
  {
    id: "chloroplast",
    name: "Chloroplast",
    colorHex: "#22c55e",
    cellTypes: ["plant"],
    anchor: [-0.68, -0.22, -0.18],
    summary: "Site of photosynthesis containing thylakoid grana stacks embedded in stroma with chlorophyll pigments.",
    medBioPearl: "High-Yield: Light-dependent reactions occur in thylakoid membranes; Calvin cycle carbon fixation occurs in stroma.",
  },
  {
    id: "central_vacuole",
    name: "Central Vacuole",
    colorHex: "#14b8a6",
    cellTypes: ["plant"],
    anchor: [0.42, -0.1, 0.34],
    summary: "Large membrane-bound organelle maintaining turgor pressure, storing water, ions, and secondary metabolites.",
    medBioPearl: "High-Yield: Tonoplast membrane pumps protons into vacuole lumen maintaining acidic internal pH and osmotic rigidity.",
  },
  {
    id: "cell_wall",
    name: "Cell Wall",
    colorHex: "#84cc16",
    cellTypes: ["plant"],
    anchor: [1.14, -0.35, 0.0],
    summary: "Rigid outer structural boundary composed of cellulose microfibrils, hemicellulose, and pectin.",
    medBioPearl: "High-Yield: Provides mechanical tensile strength and protects against osmotic bursting in hypotonic environments.",
  },
  {
    id: "centrosome",
    name: "Centrosome & Centrioles",
    colorHex: "#ec4899",
    cellTypes: ["animal"],
    anchor: [-0.32, 0.56, -0.18],
    summary: "Microtubule-organizing center containing orthogonal centriole pairs that organize the mitotic spindle during cell division.",
    medBioPearl: "High-Yield: Basal bodies derive from centrioles, giving rise to cilia and flagella (9+2 microtubule doublet arrangement).",
  },
  {
    id: "lysosome",
    name: "Lysosome",
    colorHex: "#f43f5e",
    cellTypes: ["animal"],
    anchor: [0.52, -0.44, 0.25],
    summary: "Vesicles containing acidic hydrolytic enzymes (proteases, nucleases, lipases) for macromolecule degradation and autophagy.",
    medBioPearl: "High-Yield: Tay-Sachs and other lysosomal storage disorders result from deficient acid hydrolase enzymes causing substrate accumulation.",
  },
];

export function build3DCellScene(
  cellType: CellTypeId,
  isSoftwareGl = false
): {
  group: THREE.Group;
  clickables: THREE.Mesh[];
  organelles: CellOrganelleInfo[];
  disposables: Array<{ dispose: () => void }>;
} {
  const group = new THREE.Group();
  const clickables: THREE.Mesh[] = [];
  const disposables: Array<{ dispose: () => void }> = [];

  const activeOrganelles = CELL_ORGANELLES.filter((o) => o.cellTypes.includes(cellType));

  const addOrganelleMesh = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    orgId: string,
    pos: [number, number, number],
    scale: [number, number, number] = [1, 1, 1],
    rot: [number, number, number] = [0, 0, 0]
  ): THREE.Mesh => {
    disposables.push(geo);
    disposables.push(mat);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(...pos);
    mesh.scale.set(...scale);
    mesh.rotation.set(...rot);
    mesh.castShadow = !isSoftwareGl;
    mesh.receiveShadow = !isSoftwareGl;

    if (!mesh.userData) mesh.userData = {};
    mesh.userData.organelleId = orgId;
    const colHex = activeOrganelles.find((o) => o.id === orgId)?.colorHex || "#ffffff";
    mesh.userData.baseColor = new THREE.Color(colHex);
    const stdMat = mat as THREE.MeshStandardMaterial;
    mesh.userData.baseEmissive = stdMat.emissive ? stdMat.emissive.clone() : new THREE.Color(0x000000);
    mesh.userData.baseEmissiveIntensity = stdMat.emissiveIntensity ?? 0.2;

    group.add(mesh);
    clickables.push(mesh);
    return mesh;
  };

  // 1. Open-Top Cutaway Cytoplasm Basin + Outer Plasma Membrane + Cell Wall (so inner organelles are directly clickable!)
  if (cellType === "plant") {
    // Cutaway rigid Cell Wall tray (lower basin + back wall)
    const wallMat = new THREE.MeshStandardMaterial({
      color: 0x65a30d,
      roughness: 0.42,
      metalness: 0.05,
      emissive: 0x365314,
      emissiveIntensity: 0.18,
    });
    const wallBase = addOrganelleMesh(new THREE.BoxGeometry(2.38, 0.24, 2.2), wallMat, "cell_wall", [0, -0.78, 0]);
    wallBase.renderOrder = 1;
    const wallBack = addOrganelleMesh(new THREE.BoxGeometry(2.38, 1.35, 0.18), wallMat.clone(), "cell_wall", [0, -0.22, -1.01]);
    wallBack.renderOrder = 1;
    const wallLeft = addOrganelleMesh(new THREE.BoxGeometry(0.18, 1.35, 2.2), wallMat.clone(), "cell_wall", [-1.1, -0.22, 0]);
    wallLeft.renderOrder = 1;

    // Inner Plasma Membrane rim lining the wall
    const pmMat = new THREE.MeshStandardMaterial({
      color: 0x06b6d4,
      roughness: 0.28,
      metalness: 0.08,
      emissive: 0x0891b2,
      emissiveIntensity: 0.28,
    });
    addOrganelleMesh(new THREE.BoxGeometry(2.14, 0.08, 1.98), pmMat, "plasma_membrane", [0, -0.62, 0]);
    addOrganelleMesh(new THREE.BoxGeometry(2.14, 1.15, 0.07), pmMat.clone(), "plasma_membrane", [0, -0.18, -0.89]);
    addOrganelleMesh(new THREE.BoxGeometry(0.07, 1.15, 1.98), pmMat.clone(), "plasma_membrane", [-0.99, -0.18, 0]);

    // Translucent Cytoplasm gel bed
    const cytoGeo = new THREE.BoxGeometry(2.02, 0.62, 1.86);
    const cytoMat = new THREE.MeshPhysicalMaterial({
      color: 0x166534,
      transmission: 0,
      opacity: 0.42,
      transparent: true,
      roughness: 0.22,
      metalness: 0.05,
      depthWrite: false,
    });
    const cytoMesh = addOrganelleMesh(cytoGeo, cytoMat, "cytoplasm", [0.02, -0.32, 0.02]);
    cytoMesh.renderOrder = 2;
  } else {
    // Animal Cell: Open-top cutaway lower hemisphere cradle so every organelle sits visibly in the bowl
    const pmGeo = new THREE.SphereGeometry(1.34, 40, 24, 0, Math.PI * 2, Math.PI * 0.48, Math.PI * 0.52);
    const pmMat = new THREE.MeshStandardMaterial({
      color: 0x06b6d4,
      roughness: 0.3,
      metalness: 0.08,
      emissive: 0x0e7490,
      emissiveIntensity: 0.25,
      side: THREE.DoubleSide,
    });
    const pmMesh = addOrganelleMesh(pmGeo, pmMat, "plasma_membrane", [0, 0.02, 0]);
    pmMesh.renderOrder = 1;

    // Cutaway plasma membrane equatorial ring lip
    const pmRimGeo = new THREE.TorusGeometry(1.33, 0.045, 14, 48);
    const pmRimMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      roughness: 0.25,
      emissive: 0x0891b2,
      emissiveIntensity: 0.35,
    });
    addOrganelleMesh(pmRimGeo, pmRimMat, "plasma_membrane", [0, 0.09, 0], [1, 1, 1], [Math.PI / 2, 0, 0]);

    // Translucent Cytoplasm matrix filling the lower cutaway bowl
    const cytoGeo = new THREE.SphereGeometry(1.26, 36, 20, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5);
    const cytoMat = new THREE.MeshPhysicalMaterial({
      color: 0x312e81,
      transmission: 0,
      opacity: 0.45,
      transparent: true,
      roughness: 0.22,
      metalness: 0.05,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const cytoMesh = addOrganelleMesh(cytoGeo, cytoMat, "cytoplasm", [0, 0.03, 0]);
    cytoMesh.renderOrder = 2;
  }

  // 2. Central Vacuole (Plant only) or Lysosomes (Animal)
  if (cellType === "plant") {
    const vacGeo = new THREE.CylinderGeometry(0.56, 0.48, 0.72, 24);
    const vacMat = new THREE.MeshPhysicalMaterial({
      color: 0x2dd4bf,
      transmission: isSoftwareGl ? 0 : 0.35,
      opacity: 0.76,
      transparent: true,
      roughness: 0.14,
      emissive: 0x0f766e,
      emissiveIntensity: 0.3,
    });
    addOrganelleMesh(vacGeo, vacMat, "central_vacuole", [0.46, -0.06, 0.32], [1.1, 0.9, 0.95]);
  } else {
    // Lysosomes
    const lysGeo = new THREE.SphereGeometry(0.13, 18, 18);
    const lysMat = new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      roughness: 0.28,
      emissive: 0x9f1239,
      emissiveIntensity: 0.38,
    });
    addOrganelleMesh(lysGeo, lysMat, "lysosome", [0.52, -0.28, 0.34]);
    addOrganelleMesh(lysGeo.clone(), lysMat.clone(), "lysosome", [-0.62, -0.26, 0.42]);
  }

  // 3. Nucleus & Nucleolus (cutaway nuclear envelope arc + glowing nucleolus)
  const nucGeo = new THREE.SphereGeometry(0.42, 28, 28);
  const nucMat = new THREE.MeshStandardMaterial({
    color: 0x8b5cf6,
    roughness: 0.3,
    emissive: 0x4c1d95,
    emissiveIntensity: 0.34,
  });
  addOrganelleMesh(nucGeo, nucMat, "nucleus", [0, 0.26, 0]);

  const nucleolusGeo = new THREE.SphereGeometry(0.16, 18, 18);
  const nucleolusMat = new THREE.MeshStandardMaterial({
    color: 0xc084fc,
    roughness: 0.2,
    emissive: 0x7e22ce,
    emissiveIntensity: 0.55,
  });
  addOrganelleMesh(nucleolusGeo, nucleolusMat, "nucleus", [0.16, 0.38, 0.22]);

  // 4. Mitochondria (outer capsule + cristae rib rings)
  const mitoGeo = new THREE.CapsuleGeometry(0.12, 0.32, 8, 18);
  const mitoMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    roughness: 0.28,
    emissive: 0xc2410c,
    emissiveIntensity: 0.38,
  });
  addOrganelleMesh(mitoGeo, mitoMat, "mitochondrion", [0.64, -0.06, -0.28], [1, 1, 1], [0.45, 0.8, 0.2]);
  addOrganelleMesh(mitoGeo.clone(), mitoMat.clone(), "mitochondrion", [-0.62, 0.14, -0.38], [1, 1, 1], [1.1, 0.2, 0.4]);
  if (cellType === "animal") {
    addOrganelleMesh(mitoGeo.clone(), mitoMat.clone(), "mitochondrion", [0.58, -0.02, 0.44], [0.95, 0.95, 0.95], [0.3, -0.6, 1.1]);
  }

  // 5. Golgi Apparatus (stacked cisternae ribbons)
  const golgiGeo = new THREE.TorusKnotGeometry(0.2, 0.06, 36, 10, 2, 3);
  const golgiMat = new THREE.MeshStandardMaterial({
    color: 0xeab308,
    roughness: 0.26,
    emissive: 0xa16207,
    emissiveIntensity: 0.36,
  });
  addOrganelleMesh(golgiGeo, golgiMat, "golgi", [-0.54, 0.06, 0.36], [1, 0.72, 1], [0.3, 0.5, 0]);

  // 6. Endoplasmic Reticulum (RER & SER arcs wrapping nucleus)
  const erGeo = new THREE.TorusGeometry(0.52, 0.075, 12, 36, Math.PI * 1.35);
  const erMat = new THREE.MeshStandardMaterial({
    color: 0x3b82f6,
    roughness: 0.36,
    emissive: 0x1d4ed8,
    emissiveIntensity: 0.3,
  });
  addOrganelleMesh(erGeo, erMat, "er", [0.04, 0.26, -0.08], [1, 0.85, 1], [0.35, 0.9, 0.1]);
  addOrganelleMesh(
    new THREE.TorusGeometry(0.62, 0.055, 10, 32, Math.PI * 1.1),
    erMat.clone(),
    "er",
    [0.08, 0.18, -0.14],
    [1, 0.85, 1],
    [-0.25, 1.35, 0.2]
  );

  // 7. Chloroplasts (Plant only)
  if (cellType === "plant") {
    const chloGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.11, 20);
    const chloMat = new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      roughness: 0.28,
      emissive: 0x15803d,
      emissiveIntensity: 0.42,
    });
    addOrganelleMesh(chloGeo, chloMat, "chloroplast", [-0.68, -0.1, -0.16], [1.2, 1, 0.9], [0.4, 0.2, 0.75]);
    addOrganelleMesh(chloGeo.clone(), chloMat.clone(), "chloroplast", [-0.15, -0.18, 0.62], [1.1, 1, 0.85], [0.2, 0.8, 0.3]);
    addOrganelleMesh(chloGeo.clone(), chloMat.clone(), "chloroplast", [0.58, 0.18, -0.42], [1.05, 1, 0.85], [0.15, 0.5, 0.5]);
  }

  // 8. Centrosome & Orthogonal Centrioles (Animal only)
  if (cellType === "animal") {
    const centGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.28, 12);
    const centMat = new THREE.MeshStandardMaterial({
      color: 0xec4899,
      roughness: 0.28,
      emissive: 0xbe185d,
      emissiveIntensity: 0.45,
    });
    addOrganelleMesh(centGeo, centMat, "centrosome", [-0.32, 0.46, -0.18], [1, 1, 1], [0, 0, 1.57]);
    addOrganelleMesh(centGeo.clone(), centMat.clone(), "centrosome", [-0.26, 0.5, -0.12], [1, 1, 1], [1.57, 0.4, 0]);
  }

  return { group, clickables, organelles: activeOrganelles, disposables };
}
