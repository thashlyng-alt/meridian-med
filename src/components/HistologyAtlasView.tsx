import React, { useState } from "react";
import {
  Microscope,
  ZoomIn,
  ZoomOut,
  Maximize2,
  CheckCircle2,
  BookmarkPlus,
  Sparkles,
  Layers,
  Eye,
  Info,
  ShieldCheck,
  Search,
} from "lucide-react";

interface HistologySlide {
  id: string;
  organSystem: "Respiratory" | "Hematology" | "Renal" | "Gastrointestinal" | "Hepatic";
  title: string;
  pathology: string;
  stain: "H&E" | "PAS" | "Congo Red" | "Ziehl-Neelsen" | "Wright-Giemsa";
  buzzword: string;
  lowPowerDescription: string;
  highPowerDescription: string;
  keyFeatures: string[];
  clinicalSignificance: string;
  pearl: string;
}

const HISTOLOGY_SLIDES: HistologySlide[] = [
  {
    id: "tb_granuloma",
    organSystem: "Respiratory",
    title: "Caseating Granuloma with Langhans Giant Cells",
    pathology: "Mycobacterium tuberculosis (Secondary Pulmonary TB)",
    stain: "H&E",
    buzzword: "Horseshoe-shaped peripheral nuclei",
    lowPowerDescription: "Nodular inflammatory collection with central amorphous, eosinophilic, acellular debris (caseous necrosis) surrounded by a collar of epithelioid histiocytes, lymphocytes, and fibrous tissue.",
    highPowerDescription: "Multinucleated Langhans giant cells with 10–20 nuclei arranged in a neat horseshoe-shaped arc at the periphery of the cytoplasm. Epithelioid histiocytes have slipper-shaped pale vesicular nuclei.",
    keyFeatures: [
      "Central cheesy, acellular caseous necrosis",
      "Langhans multinucleated giant cells with peripheral horseshoe nuclei",
      "Activated CD4+ Th1 lymphocytes secreting IFN-gamma to activate macrophages",
      "Fibroblastic walling-off at the granuloma periphery"
    ],
    clinicalSignificance: "Pathognomonic hallmark of cell-mediated (Type IV hypersensitivity) defense against intracellular M. tuberculosis. Acid-fast bacilli can be confirmed using Ziehl-Neelsen or Auramine-O fluorescence staining.",
    pearl: "Do not confuse Langhans giant cells (horseshoe nuclei of TB/granulomas) with Langerhans cells (antigen-presenting dendritic cells of the skin with Birbeck tennis-racket granules) or Foreign Body giant cells (random haphazard nuclei)!"
  },
  {
    id: "hodgkin_rs",
    organSystem: "Hematology",
    title: "Reed-Sternberg Cells in Classic Hodgkin Lymphoma",
    pathology: "Hodgkin Lymphoma (Nodular Sclerosis / Mixed Cellularity)",
    stain: "H&E",
    buzzword: "'Owl's eye' binucleate appearance",
    lowPowerDescription: "Lymph node architecture effaced by a polymorphic reactive inflammatory background composed of small mature lymphocytes, plasma cells, eosinophils, and histiocytes.",
    highPowerDescription: "Very large binucleate or bilobed tumor cell with two mirror-image nuclei ('owl's eyes'). Each nucleus contains a prominent, inclusion-like, cherry-red eosinophilic nucleolus surrounded by a clear halo.",
    keyFeatures: [
      "Large binucleate giant cell ('owl-eye' inclusion nucleoli)",
      "Vast reactive background (eosinophils attracted by IL-5)",
      "Immunophenotype: CD15+ and CD30+ positive, typically CD20- and CD45- negative",
      "In nodular sclerosis subtype: collagen bands divide tissue into nodules; lacunar cell variants"
    ],
    clinicalSignificance: "Bimodal age distribution (young adults ~20s and older adults ~60s). Presents with painless cervical lymphadenopathy, Pel-Ebstein fevers, and constitutional B symptoms (fever, night sweats, weight loss).",
    pearl: "Reed-Sternberg cells represent transformed clonal germinal center B-cells, but they comprise only 1–2% of the total tumor mass! The bulk of the tumor is a reactive inflammatory infiltrate driven by cytokine release."
  },
  {
    id: "rpgn_crescents",
    organSystem: "Renal",
    title: "Glomerular Crescents in Rapidly Progressive Glomerulonephritis (RPGN)",
    pathology: "Crescentic Glomerulonephritis (e.g. Goodpasture, Granulomatosis with Polyangiitis)",
    stain: "H&E",
    buzzword: "Hypercellular crescent in Bowman's space",
    lowPowerDescription: "Multiple glomeruli displaying partial or complete compression of the capillary tuft by a cellular moon-shaped mass occupying Bowman's urinary space.",
    highPowerDescription: "Crescents consist of proliferated parietal epithelial cells mixed with infiltrating macrophages, monocytes, and abundant fibrin strands leaking from ruptured glomerular basement membranes.",
    keyFeatures: [
      "Crescent-shaped proliferation filling Bowman's capsule",
      "Parietal epithelial cells + Monocytes/Macrophages + Fibrin",
      "Compressed, collapsed glomerular capillary loops",
      "Eventual progression to fibrocellular and fibrous scar with irreversible renal failure"
    ],
    clinicalSignificance: "Presents as acute nephritic syndrome with rapid progression to oliguric acute renal failure over weeks to months. Classified into Anti-GBM (linear IF), Immune Complex (granular IF), and Pauci-immune / ANCA-associated.",
    pearl: "The presence of crescents in >50% of glomeruli defines RPGN. The crescent is formed by fibrin exudation triggering parietal epithelial proliferation. Requires urgent immunosuppression (steroids + cyclophosphamide / rituximab) ± plasmapheresis."
  },
  {
    id: "celiac_villi",
    organSystem: "Gastrointestinal",
    title: "Duodenal Villous Atrophy & Crypt Hyperplasia (Celiac Disease)",
    pathology: "Gluten-Sensitive Enteropathy (Celiac Sprue)",
    stain: "H&E",
    buzzword: "Blunted flat mucosal architecture with IELs",
    lowPowerDescription: "Complete or near-complete flattening and blunting of duodenal/jejunal mucosal villi, producing a flat mosaic mucosal surface with elongated, hyperplastic crypts.",
    highPowerDescription: "Marked intraepithelial lymphocytosis (>25 CD8+ T-lymphocytes per 100 enterocytes) in the surface epithelium, accompanied by lamina propria chronic inflammation (plasma cells and eosinophils).",
    keyFeatures: [
      "Total or subtotal villous atrophy (loss of absorptive surface area)",
      "Elongated, branched crypt hyperplasia (increased mitotic activity)",
      "Intraepithelial lymphocytosis (IELs infiltrating surface enterocytes)",
      "Predominantly affects duodenum and proximal jejunum (highest gluten concentration)"
    ],
    clinicalSignificance: "Associated with HLA-DQ2 / HLA-DQ8. Positive anti-tissue transglutaminase (anti-tTG) IgA and anti-endomysial antibodies. Presents with malabsorption, chronic diarrhea, iron deficiency, and dermatitis herpetiformis.",
    pearl: "Marsh classification stages Celiac disease: Marsh 1 = Infiltrative (increased IELs), Marsh 2 = Hyperplastic (crypts elongated), Marsh 3 = Destructive (villous atrophy). Responds completely to a strict gluten-free diet!"
  },
  {
    id: "aml_auer_rods",
    organSystem: "Hematology",
    title: "Auer Rods in Acute Myeloid Leukemia (AML)",
    pathology: "Acute Myeloid Leukemia (especially Acute Promyelocytic Leukemia, APML / M3)",
    stain: "Wright-Giemsa",
    buzzword: "Needle-like crystalline azurophilic rods",
    lowPowerDescription: "Bone marrow aspirate or peripheral blood smear showing marked monomorphic blast hypercellularity (>20% myeloid blasts) with suppression of normal erythroid and megakaryocytic lineages.",
    highPowerDescription: "Myeloblasts display high nuclear-to-cytoplasmic ratio, delicate lace-like chromatin, prominent nucleoli, and distinct rod- or needle-shaped red-purple cytoplasmic inclusions (Auer rods).",
    keyFeatures: [
      "Clustered needle-shaped cytoplasmic inclusions (Auer rods)",
      "Formed by fused lysosomal primary azurophilic granules",
      "Myeloperoxidase (MPO) and Sudan Black positive",
      "Multiple stacked Auer rods ('faggot cells') are pathognomonic of t(15;17) Acute Promyelocytic Leukemia"
    ],
    clinicalSignificance: "Presence of Auer rods confirms myeloid lineage (definitively rules out Acute Lymphoblastic Leukemia). APML carries a high risk of life-threatening Disseminated Intravascular Coagulation (DIC) but responds rapidly to All-Trans Retinoic Acid (ATRA).",
    pearl: "Auer rods = Myeloid lineage guaranteed! In APML with t(15;17) PML-RARA fusion, chemotherapy triggers release of procoagulants leading to catastrophic DIC. Always initiate ATRA immediately upon suspicion!"
  }
];

export const HistologyAtlasView: React.FC<{
  onSaveToRecall: (card: {
    front: string;
    back: string;
    clinicalPearl: string;
    highYieldTag: string;
  }) => void;
}> = ({ onSaveToRecall }) => {
  const [selectedSlide, setSelectedSlide] = useState<HistologySlide>(HISTOLOGY_SLIDES[0]);
  const [powerMode, setPowerMode] = useState<"low" | "high">("high");
  const [savedStatus, setSavedStatus] = useState<Record<string, boolean>>({});
  const [search, setSearch] = useState("");

  const filtered = HISTOLOGY_SLIDES.filter(
    (s) =>
      s.title.toLowerCase().includes(search.toLowerCase()) ||
      s.pathology.toLowerCase().includes(search.toLowerCase()) ||
      s.buzzword.toLowerCase().includes(search.toLowerCase())
  );

  const handleSaveCard = (slide: HistologySlide) => {
    onSaveToRecall({
      front: `[Medical Histopathology - ${slide.title}]\nBuzzword: "${slide.buzzword}"\nWhat are the microscopic architectural features, stain, and clinical diagnosis?`,
      back: `• Diagnosis: ${slide.pathology}\n• Stain: ${slide.stain}\n• Low-Power: ${slide.lowPowerDescription}\n• High-Power: ${slide.highPowerDescription}\n\nKey Diagnostic Features:\n${slide.keyFeatures.join("\n")}`,
      clinicalPearl: slide.pearl,
      highYieldTag: "histopathology",
    });
    setSavedStatus((prev) => ({ ...prev, [slide.id]: true }));
  };

  return (
    <div className="max-w-6xl mx-auto p-4 md:p-6 space-y-6 animate-fadeIn">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[var(--border-dim)] pb-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--color-accent)] mb-1">
            <Microscope className="w-3.5 h-3.5" />
            <span>Preclinical Basic Sciences & Pathology</span>
          </div>
          <h1 className="font-display text-xl sm:text-2xl font-semibold text-[var(--text-primary)]">
            Medical Histology & Pathology Slide Atlas
          </h1>
          <p className="text-sm text-[var(--text-muted)]">
            High-yield microscopic architecture, diagnostic cellular buzzwords, and clinicopathological correlations.
          </p>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-2.5 w-4 h-4 text-[var(--text-muted)]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search slides or buzzwords..."
            className="w-full md:w-64 pl-9 pr-3 py-1.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)]"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Slide List Sidebar */}
        <div className="lg:col-span-4 space-y-3">
          <h3 className="text-xs font-semibold text-[var(--text-muted)] tabular-nums">
            Histology Specimens ({filtered.length})
          </h3>
          <div className="space-y-2">
            {filtered.map((s) => {
              const isSelected = selectedSlide.id === s.id;
              return (
                <div
                  key={s.id}
                  onClick={() => setSelectedSlide(s)}
                  className={`p-3.5 rounded-xl border cursor-pointer transition space-y-1.5 ${
                    isSelected
                      ? "border-[var(--color-accent)] bg-[var(--color-accent-soft)]/30"
                      : "border-[var(--border-dim)] bg-[var(--bg-surface)] hover:border-[var(--color-accent)]/50"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
                    <span className="font-mono font-semibold text-[var(--color-accent)]">
                      {s.stain}
                    </span>
                    <span>
                      {s.organSystem}
                    </span>
                  </div>
                  <h4 className="text-sm font-semibold text-[var(--text-primary)]">{s.title}</h4>
                  <p className="text-xs text-[var(--color-accent)] font-medium line-clamp-1">
                    "{s.buzzword}"
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Microscope Viewing Stage */}
        <div className="lg:col-span-8 space-y-5">
          {/* Virtual Slide Stage Card */}
          <div className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-5 sm:p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--border-dim)] pb-4">
              <div>
                <span className="text-xs font-medium text-[var(--color-accent)]">
                  {selectedSlide.organSystem} Pathology · Stain: {selectedSlide.stain}
                </span>
                <h2 className="text-xl font-semibold text-[var(--text-primary)] mt-1">
                  {selectedSlide.title}
                </h2>
                <p className="text-xs text-[var(--text-muted)] font-medium mt-0.5">
                  Associated Disease: {selectedSlide.pathology}
                </p>
              </div>

              <button
                type="button"
                onClick={() => handleSaveCard(selectedSlide)}
                disabled={savedStatus[selectedSlide.id]}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium transition cursor-pointer whitespace-nowrap shrink-0 border ${
                  savedStatus[selectedSlide.id]
                    ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                    : "bg-[var(--bg-elevated)] border-[var(--border-dim)] text-[var(--text-primary)] hover:border-[var(--color-accent)]"
                }`}
              >
                {savedStatus[selectedSlide.id] ? (
                  <CheckCircle2 className="w-4 h-4" />
                ) : (
                  <BookmarkPlus className="w-4 h-4" />
                )}
                <span>{savedStatus[selectedSlide.id] ? "Saved to Recall" : "Save Slide Card"}</span>
              </button>
            </div>

            {/* Magnification Lens Objective Control */}
            <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)]">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
                <Microscope className="w-4 h-4 text-[var(--color-accent)] shrink-0" />
                <span>Microscope Objective Lens</span>
              </div>
              <div className="flex items-center rounded-lg border border-[var(--border-dim)] bg-[var(--bg-surface)] p-0.5 text-xs font-mono">
                <button
                  type="button"
                  onClick={() => setPowerMode("low")}
                  className={`px-3 py-1 rounded-md transition cursor-pointer whitespace-nowrap shrink-0 ${
                    powerMode === "low"
                      ? "bg-[var(--color-accent)] text-white font-semibold"
                      : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  Low Power (10x)
                </button>
                <button
                  type="button"
                  onClick={() => setPowerMode("high")}
                  className={`px-3 py-1 rounded-md transition cursor-pointer whitespace-nowrap shrink-0 ${
                    powerMode === "high"
                      ? "bg-[var(--color-accent)] text-white font-semibold"
                      : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  High Power (40x / 100x Oil)
                </button>
              </div>
            </div>

            {/* Virtual Slide Field of View */}
            <div className="p-5 sm:p-6 rounded-2xl border border-[var(--color-accent)]/30 bg-[var(--bg-elevated)] space-y-3 relative overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-[var(--color-accent)] font-semibold">
                <span className="flex items-center gap-1.5">
                  <Eye className="w-3.5 h-3.5 shrink-0" />
                  <span>Microscopic Field ({powerMode === "low" ? "10x Scanning" : "40x High Dry"})</span>
                </span>
                <span className="text-[var(--text-primary)]">
                  Buzzword: "{selectedSlide.buzzword}"
                </span>
              </div>

              <p className="text-sm text-[var(--text-primary)] leading-relaxed">
                {powerMode === "low"
                  ? selectedSlide.lowPowerDescription
                  : selectedSlide.highPowerDescription}
              </p>
            </div>

            {/* Diagnostic Checklist */}
            <div className="space-y-2.5">
              <h3 className="text-xs font-semibold text-[var(--text-muted)]">
                Pathognomonic Histopathologic Criteria
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {selectedSlide.keyFeatures.map((feat, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-xs text-[var(--text-primary)] flex items-start gap-2.5"
                  >
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span className="leading-snug">{feat}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Clinical Pathology Correlate */}
            <div className="rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] p-4 space-y-1.5">
              <span className="text-xs font-semibold text-[var(--text-muted)] block">
                Clinical Significance
              </span>
              <p className="text-xs text-[var(--text-primary)] leading-relaxed">
                {selectedSlide.clinicalSignificance}
              </p>
            </div>

            {/* High-Yield Pathology Examination Pearl */}
            <div className="rounded-xl border border-[var(--color-accent)]/30 bg-[var(--color-accent-soft)]/30 p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--color-accent)]">
                <Sparkles className="w-4 h-4 shrink-0" />
                <span>Preclinical Histopathology Board Pearl</span>
              </div>
              <p className="text-xs text-[var(--text-primary)] leading-relaxed">
                {selectedSlide.pearl}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
