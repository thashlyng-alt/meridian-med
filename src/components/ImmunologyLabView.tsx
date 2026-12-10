import React, { useState } from "react";
import {
  ShieldAlert,
  ShieldCheck,
  Activity,
  CheckCircle2,
  BookmarkPlus,
  Sparkles,
  Layers,
  Search,
} from "lucide-react";

interface HypersensitivityType {
  type: string;
  name: string;
  mediator: string;
  mechanism: string;
  classicExamples: string[];
  clinicalFeatures: string;
  pearl: string;
}

const HYPERSENSITIVITY_TYPES: HypersensitivityType[] = [
  {
    type: "Type I",
    name: "Immediate (Allergic / Anaphylactic)",
    mediator: "IgE antibodies bound to high-affinity Fc-epsilon-RI on mast cells and basophils",
    mechanism: "Antigen cross-links preformed membrane-bound IgE, triggering immediate mast cell degranulation (histamine, tryptase, heparin) followed hours later by leukotrienes (LTC4, LTD4, LTE4) and prostaglandins (PGD2).",
    classicExamples: [
      "Systemic anaphylaxis (peanut, penicillin, bee sting)",
      "Allergic asthma and allergic rhinitis (hay fever)",
      "Atopic dermatitis (eczema) and urticaria (hives)",
      "Food allergies"
    ],
    clinicalFeatures: "Rapid onset within minutes of exposure. Features include wheezing, stridor, urticaria, angioedema, hypotension, and shock.",
    pearl: "Remember the ACID mnemonic for Hypersensitivity Types: A = Anaphylactic / Atopic (Type I); C = Cytotoxic antibody-mediated (Type II); I = Immune complex-mediated (Type III); D = Delayed-type cell-mediated (Type IV)!"
  },
  {
    type: "Type II",
    name: "Cytotoxic (Antibody-Mediated)",
    mediator: "IgM and IgG directed against fixed cell-surface or tissue antigens",
    mechanism: "Antibodies bind cellular antigens, leading to: 1. Complement activation and Membrane Attack Complex (MAC) lysis; 2. Opsonization and phagocytosis; 3. Antibody-Dependent Cellular Cytotoxicity (ADCC) via NK cells; or 4. Cellular receptor dysfunction.",
    classicExamples: [
      "Goodpasture syndrome (antibodies against alpha-3 chain of Type IV collagen in GBM and alveoli)",
      "Myasthenia Gravis (antibodies against post-synaptic acetylcholine receptors)",
      "Graves disease (stimulatory antibodies against TSH receptor)",
      "Autoimmune hemolytic anemia (Coombs-positive warm IgG / cold IgM)",
      "Rheumatic fever (molecular mimicry: anti-streptococcal M protein antibodies cross-react with cardiac myosin)"
    ],
    clinicalFeatures: "Tissue-specific destruction or altered cellular function without systemic circulating immune complex deposition.",
    pearl: "Type II reactions are tissue-specific (e.g. Goodpasture hits ONLY lung and kidney). In contrast, Type III reactions are systemic because circulating antigen-antibody complexes get trapped wherever blood filters (skin, joints, kidneys)!"
  },
  {
    type: "Type III",
    name: "Immune Complex-Mediated",
    mediator: "Circulating antigen-antibody complexes (predominantly IgG) with complement activation",
    mechanism: "Antigen-antibody complexes form in the circulation and deposit in vessel walls, activating complement (C3a and C5a anaphylatoxins). Neutrophils are recruited, releasing lysosomal enzymes that induce necrotizing vasculitis and tissue damage.",
    classicExamples: [
      "Systemic Lupus Erythematosus (SLE - anti-dsDNA and anti-Smith immune complexes)",
      "Post-Streptococcal Glomerulonephritis (PSGN - subepithelial 'humps')",
      "Serum sickness (fever, urticaria, arthralgia 1–2 weeks after heterologous serum or monoclonal antibodies)",
      "Polyarteritis Nodosa (PAN - hepatitis B surface antigen complexes)",
      "Hypersensitivity pneumonitis (Farmer's lung - extrinsic allergic alveolitis)"
    ],
    clinicalFeatures: "Triad of fever, rash (purpura), and arthralgia occurring 7–14 days post-antigen exposure. Associated with low serum complement (C3 and C4 consumption).",
    pearl: "Serum sickness is the quintessential Type III reaction! Presents ~10 days after administration of foreign protein (e.g. anti-venom, equine antitoxin, or chimeric monoclonal antibodies like rituximab) with fever, urticaria, polyarthralgia, and hypocomplementemia."
  },
  {
    type: "Type IV",
    name: "Delayed-Type Hypersensitivity (Cell-Mediated)",
    mediator: "Sensitized CD4+ Th1 lymphocytes (cytokine release) and CD8+ Cytotoxic T lymphocytes; NO ANTIBODIES INVOLVED",
    mechanism: "Antigen-presenting cells display antigen to sensitized T cells, which secrete interferon-gamma (IFN-gamma) to recruit and activate macrophages, culminating in chronic granulomatous inflammation or direct CD8+ cytotoxicity.",
    classicExamples: [
      "Tuberculin PPD skin test (Mantoux reaction peaking at 48–72 hours)",
      "Contact dermatitis (poison ivy [urushiol], nickel, topical neomycin)",
      "Multiple Sclerosis (autoimmune demyelination by myelin-reactive T cells)",
      "Hashimoto thyroiditis (chronic lymphocytic thyroiditis)",
      "Acute and chronic allograft rejection; Graft-versus-Host Disease (GVHD)"
    ],
    clinicalFeatures: "Delayed onset peaking 48 to 72 hours after antigen re-exposure. Characterized by induration, erythema, and epidermal spongiosis or tissue necrosis.",
    pearl: "Type IV is the ONLY hypersensitivity reaction that does NOT involve antibodies! T cells (CD4+ or CD8+) are entirely responsible. You cannot transfer Type IV hypersensitivity with serum/plasma; it requires transfer of viable T-cells."
  }
];

interface PrimaryImmunodeficiency {
  name: string;
  defect: string;
  inheritance: string;
  cardinalFeatures: string[];
  diagnosticTest: string;
  pearl: string;
}

const PRIMARY_IMMUNODEFICIENCIES: PrimaryImmunodeficiency[] = [
  {
    name: "X-Linked Agammaglobulinemia (Bruton Disease)",
    defect: "Mutation in Bruton Tyrosine Kinase (BTK) gene on X chromosome, blocking B-cell maturation from pre-B to mature naive B-cells.",
    inheritance: "X-linked recessive (male infants ~6 months old when maternal transplacental IgG wanes).",
    cardinalFeatures: [
      "Absent or markedly reduced mature B-cells (CD19+, CD20+) in peripheral blood",
      "Profound reduction of ALL immunoglobulin classes (IgG, IgA, IgM, IgE)",
      "Absent or tiny tonsils, adenoids, and lymph nodes (lack of germinal centers)",
      "Recurrent pyogenic bacterial sinopulmonary infections (S. pneumoniae, H. influenzae) and enteroviral infections (coxsackievirus, polio)"
    ],
    diagnosticTest: "Flow cytometry showing absent CD19+/CD20+ peripheral B-cells and virtually undetectable serum immunoglobulins.",
    pearl: "Patients with Bruton agammaglobulinemia are uniquely susceptible to Enteroviruses (echovirus, coxsackievirus) causing chronic debilitating meningoencephalitis because mucosal neutralizing IgA and systemic IgG are absent. Live polio vaccine is strictly contraindicated!"
  },
  {
    name: "Severe Combined Immunodeficiency (SCID)",
    defect: "Most common form is X-linked recessive mutation in the common gamma chain (IL-2RG) shared by interleukin receptors (IL-2, IL-4, IL-7, IL-15, IL-21). Second most common is autosomal recessive Adenosine Deaminase (ADA) deficiency.",
    inheritance: "X-linked recessive (~50%) or Autosomal recessive (ADA deficiency).",
    cardinalFeatures: [
      "Profound combined deficiency of both T-cells (cell-mediated) and B-cells (humoral)",
      "Severe recurrent opportunistic infections: Pneumocystis jirovecii pneumonia (PJP), oral thrush (Candida), and CMV",
      "Chronic intractable diarrhea and profound failure to thrive in infancy",
      "Absent thymic shadow on infant chest radiograph"
    ],
    diagnosticTest: "Newborn screening via T-cell receptor excision circles (TRECs) in dried blood spots; absolute lymphopenia.",
    pearl: "SCID is a pediatric medical emergency requiring reverse isolation ('bubble boy'). Curative therapy is hematopoietic stem cell transplantation (HSCT) or ADA gene therapy. All live vaccines (rotavirus, MMR, BCG) are lethal and contraindicated!"
  },
  {
    name: "Chronic Granulomatous Disease (CGD)",
    defect: "Deficiency of phagocyte NADPH oxidase (typically gp91phox mutation), preventing generation of superoxide radicals (respiratory burst).",
    inheritance: "X-linked recessive (~70%) or Autosomal recessive.",
    cardinalFeatures: [
      "Recurrent severe infections with Catalase-Positive Organisms that destroy endogenous bacterial H2O2",
      "Classic 5 culprits: Staphylococcus aureus, Serratia marcescens, Aspergillus, Nocardia, Burkholderia cepacia",
      "Granuloma formation in urinary tract and gastrointestinal tract leading to obstruction"
    ],
    diagnosticTest: "Dihydro-rhodamine (DHR) 123 flow cytometry (absent green fluorescence) or Nitroblue tetrazolium (NBT) dye reduction test (failure to turn blue).",
    pearl: "Why only catalase-positive bugs in CGD? Catalase-negative organisms (like Streptococci) produce their own hydrogen peroxide, which the patient's myeloperoxidase can use to kill them! Catalase-positive organisms destroy their own H2O2, leaving the patient helpless without NADPH oxidase."
  }
];

export const ImmunologyLabView: React.FC<{
  onSaveToRecall: (card: {
    front: string;
    back: string;
    clinicalPearl: string;
    highYieldTag: string;
  }) => void;
}> = ({ onSaveToRecall }) => {
  const [activeTab, setActiveTab] = useState<"hypersensitivity" | "immunodeficiency">("hypersensitivity");
  const [selectedHyper, setSelectedHyper] = useState<HypersensitivityType>(HYPERSENSITIVITY_TYPES[0]);
  const [selectedPid, setSelectedPid] = useState<PrimaryImmunodeficiency>(PRIMARY_IMMUNODEFICIENCIES[0]);
  const [savedStatus, setSavedStatus] = useState<Record<string, boolean>>({});

  const handleSaveHyperCard = (h: HypersensitivityType) => {
    onSaveToRecall({
      front: `[Preclinical Immunology - ${h.type}: ${h.name}]\nWhat is the mediator, mechanism, and classic clinical examples of ${h.type} hypersensitivity?`,
      back: `• Type: ${h.type} (${h.name})\n• Mediator: ${h.mediator}\n• Mechanism: ${h.mechanism}\n\nClassic Examples:\n${h.classicExamples.join("\n")}`,
      clinicalPearl: h.pearl,
      highYieldTag: "immunology",
    });
    setSavedStatus((prev) => ({ ...prev, [h.type]: true }));
  };

  const handleSavePidCard = (pid: PrimaryImmunodeficiency) => {
    onSaveToRecall({
      front: `[Preclinical Immunology - ${pid.name}]\nWhat is the molecular defect, inheritance, cardinal clinical presentation, and diagnostic test?`,
      back: `• Defect: ${pid.defect}\n• Inheritance: ${pid.inheritance}\n• Features:\n${pid.cardinalFeatures.join("\n")}\n\nDiagnostic Test: ${pid.diagnosticTest}`,
      clinicalPearl: pid.pearl,
      highYieldTag: "immunodeficiency",
    });
    setSavedStatus((prev) => ({ ...prev, [pid.name]: true }));
  };

  return (
    <div className="max-w-6xl mx-auto p-4 md:p-6 space-y-6 animate-fadeIn">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[var(--border-color)] pb-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium bg-[var(--color-accent-soft)] text-[var(--color-accent)] mb-1">
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>Preclinical Basic Sciences & Immunology</span>
          </div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">
            Immunology & Hypersensitivity Reactions Lab
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Gell & Coombs Types I–IV hypersensitivity mechanisms and primary immunodeficiency diagnostic profiles.
          </p>
        </div>

        {/* Tab Toggle */}
        <div className="flex items-center rounded-xl border border-[var(--border-color)] bg-[var(--surface-color)] p-1">
          <button
            type="button"
            onClick={() => setActiveTab("hypersensitivity")}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
              activeTab === "hypersensitivity"
                ? "bg-[var(--color-accent)] text-white shadow-sm"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Hypersensitivity I–IV</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("immunodeficiency")}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
              activeTab === "immunodeficiency"
                ? "bg-[var(--color-accent)] text-white shadow-sm"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Immunodeficiencies</span>
          </button>
        </div>
      </div>

      {/* Hypersensitivity Tab */}
      {activeTab === "hypersensitivity" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Types List */}
          <div className="lg:col-span-4 space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-2">
              Gell & Coombs Classification
            </h3>
            {HYPERSENSITIVITY_TYPES.map((h) => (
              <div
                key={h.type}
                onClick={() => setSelectedHyper(h)}
                className={`p-3.5 rounded-2xl border cursor-pointer transition space-y-1 ${
                  selectedHyper.type === h.type
                    ? "border-[var(--color-accent)] bg-[var(--color-accent-soft)]/30 shadow-sm"
                    : "border-[var(--border-color)] bg-[var(--surface-color)] hover:border-[var(--color-accent)]/50"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-[var(--text-primary)]">{h.type}</span>
                  <span className="text-[11px] font-mono font-bold text-[var(--color-accent)]">
                    {h.name.split(" ")[0]}
                  </span>
                </div>
                <p className="text-xs text-[var(--text-secondary)] line-clamp-1">
                  {h.mediator}
                </p>
              </div>
            ))}
          </div>

          {/* Selected Type Details */}
          <div className="lg:col-span-8 rounded-2xl border border-[var(--border-color)] bg-[var(--surface-color)] p-6 shadow-sm space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--border-color)] pb-4">
              <div>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[var(--color-accent-soft)] text-[var(--color-accent)]">
                  {selectedHyper.type} Hypersensitivity
                </span>
                <h2 className="text-xl font-bold text-[var(--text-primary)] mt-1">
                  {selectedHyper.name}
                </h2>
              </div>

              <button
                type="button"
                onClick={() => handleSaveHyperCard(selectedHyper)}
                disabled={savedStatus[selectedHyper.type]}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium transition cursor-pointer shrink-0 ${
                  savedStatus[selectedHyper.type]
                    ? "bg-emerald-500/10 text-emerald-600 border border-emerald-500/30"
                    : "bg-[var(--surface-hover)] text-[var(--text-primary)] hover:border-[var(--color-accent)]"
                }`}
              >
                {savedStatus[selectedHyper.type] ? (
                  <CheckCircle2 className="w-4 h-4" />
                ) : (
                  <BookmarkPlus className="w-4 h-4" />
                )}
                <span>{savedStatus[selectedHyper.type] ? "Saved to Recall" : "Save Reaction Card"}</span>
              </button>
            </div>

            {/* Mediator & Mechanism */}
            <div className="space-y-3">
              <div className="p-3.5 rounded-xl border border-[var(--border-color)] bg-[var(--surface-hover)] space-y-1">
                <span className="text-xs font-bold uppercase tracking-wider text-[var(--color-accent)] block">
                  Immune Mediator
                </span>
                <p className="text-xs text-[var(--text-primary)] font-serif leading-relaxed">
                  {selectedHyper.mediator}
                </p>
              </div>

              <div className="p-3.5 rounded-xl border border-[var(--border-color)] bg-[var(--surface-hover)] space-y-1">
                <span className="text-xs font-bold uppercase tracking-wider text-[var(--color-accent)] block">
                  Pathophysiological Mechanism
                </span>
                <p className="text-xs text-[var(--text-primary)] font-serif leading-relaxed">
                  {selectedHyper.mechanism}
                </p>
              </div>
            </div>

            {/* Classic Clinical Examples */}
            <div className="space-y-2">
              <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                Classic Clinical Disease Examples
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {selectedHyper.classicExamples.map((ex, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-xl border border-[var(--border-color)] bg-[var(--surface-hover)] text-xs text-[var(--text-primary)] flex items-start gap-2"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{ex}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Board Pearl */}
            <div className="rounded-xl border border-[var(--color-accent)]/30 bg-[var(--color-accent-soft)]/30 p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-bold text-[var(--color-accent)] uppercase tracking-wider">
                <Sparkles className="w-4 h-4" />
                <span>Preclinical Immunology Board Pearl</span>
              </div>
              <p className="text-xs text-[var(--text-primary)] leading-relaxed font-serif">
                {selectedHyper.pearl}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Primary Immunodeficiencies Tab */}
      {activeTab === "immunodeficiency" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-2">
              Immunodeficiency Syndromes
            </h3>
            {PRIMARY_IMMUNODEFICIENCIES.map((pid) => (
              <div
                key={pid.name}
                onClick={() => setSelectedPid(pid)}
                className={`p-3.5 rounded-2xl border cursor-pointer transition space-y-1 ${
                  selectedPid.name === pid.name
                    ? "border-[var(--color-accent)] bg-[var(--color-accent-soft)]/30 shadow-sm"
                    : "border-[var(--border-color)] bg-[var(--surface-color)] hover:border-[var(--color-accent)]/50"
                }`}
              >
                <h4 className="text-sm font-bold text-[var(--text-primary)]">{pid.name}</h4>
                <p className="text-xs text-[var(--text-secondary)] line-clamp-1">{pid.defect}</p>
              </div>
            ))}
          </div>

          <div className="lg:col-span-8 rounded-2xl border border-[var(--border-color)] bg-[var(--surface-color)] p-6 shadow-sm space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--border-color)] pb-4">
              <div>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[var(--color-accent-soft)] text-[var(--color-accent)]">
                  {selectedPid.inheritance}
                </span>
                <h2 className="text-xl font-bold text-[var(--text-primary)] mt-1">
                  {selectedPid.name}
                </h2>
              </div>

              <button
                type="button"
                onClick={() => handleSavePidCard(selectedPid)}
                disabled={savedStatus[selectedPid.name]}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium transition cursor-pointer shrink-0 ${
                  savedStatus[selectedPid.name]
                    ? "bg-emerald-500/10 text-emerald-600 border border-emerald-500/30"
                    : "bg-[var(--surface-hover)] text-[var(--text-primary)] hover:border-[var(--color-accent)]"
                }`}
              >
                {savedStatus[selectedPid.name] ? (
                  <CheckCircle2 className="w-4 h-4" />
                ) : (
                  <BookmarkPlus className="w-4 h-4" />
                )}
                <span>{savedStatus[selectedPid.name] ? "Saved to Recall" : "Save Immunodeficiency Card"}</span>
              </button>
            </div>

            <div className="p-3.5 rounded-xl border border-[var(--border-color)] bg-[var(--surface-hover)] space-y-1">
              <span className="text-xs font-bold uppercase tracking-wider text-[var(--color-accent)] block">
                Molecular & Genetic Defect
              </span>
              <p className="text-xs text-[var(--text-primary)] font-serif leading-relaxed">
                {selectedPid.defect}
              </p>
            </div>

            <div className="space-y-2">
              <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                Cardinal Clinical Presentation
              </span>
              <div className="space-y-1.5">
                {selectedPid.cardinalFeatures.map((feat, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-xl border border-[var(--border-color)] bg-[var(--surface-hover)] text-xs text-[var(--text-primary)] font-serif"
                  >
                    {feat}
                  </div>
                ))}
              </div>
            </div>

            <div className="p-3.5 rounded-xl border border-indigo-500/30 bg-indigo-500/10 space-y-1">
              <span className="text-xs font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300 block">
                Gold-Standard Diagnostic Test
              </span>
              <p className="text-xs text-[var(--text-primary)] font-mono font-bold">
                {selectedPid.diagnosticTest}
              </p>
            </div>

            <div className="rounded-xl border border-[var(--color-accent)]/30 bg-[var(--color-accent-soft)]/30 p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-bold text-[var(--color-accent)] uppercase tracking-wider">
                <Sparkles className="w-4 h-4" />
                <span>Preclinical Immunology Pearl</span>
              </div>
              <p className="text-xs text-[var(--text-primary)] leading-relaxed font-serif">
                {selectedPid.pearl}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
