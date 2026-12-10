import React, { useState } from "react";
import {
  Dna,
  Zap,
  Activity,
  CheckCircle2,
  BookmarkPlus,
  Sparkles,
  Layers,
  ArrowRight,
  ShieldAlert,
  Flame,
  Search,
} from "lucide-react";

interface PathwayStep {
  substrate: string;
  product: string;
  enzyme: string;
  cofactors?: string[];
  regulation?: string;
  isRateLimiting?: boolean;
}

interface MetabolicPathway {
  id: string;
  title: string;
  category: "Carbohydrate" | "Storage Diseases" | "Amino Acids" | "Bioenergetics" | "Nucleotides";
  cellularLocation: string;
  rateLimitingEnzyme: string;
  keyRegulators: { activators: string[]; inhibitors: string[] };
  steps: PathwayStep[];
  clinicalDisorder: {
    name: string;
    deficiency: string;
    presentation: string;
    treatment: string;
  };
  pearl: string;
}

const BIOCHEM_PATHWAYS: MetabolicPathway[] = [
  {
    id: "glycolysis",
    title: "Glycolysis & Pyruvate Fate",
    category: "Carbohydrate",
    cellularLocation: "Cytoplasm",
    rateLimitingEnzyme: "Phosphofructokinase-1 (PFK-1)",
    keyRegulators: {
      activators: ["AMP", "Fructose-2,6-bisphosphate (F-2,6-BP) via Insulin"],
      inhibitors: ["ATP", "Citrate", "Glucagon (lowers F-2,6-BP)"]
    },
    steps: [
      { substrate: "Glucose", product: "Glucose-6-Phosphate (G6P)", enzyme: "Hexokinase (all tissues) / Glucokinase (liver/pancreas)", cofactors: ["ATP -> ADP"], regulation: "Hexokinase inhibited by G6P; Glucokinase has high Km, high Vmax" },
      { substrate: "Fructose-6-Phosphate", product: "Fructose-1,6-Bisphosphate", enzyme: "Phosphofructokinase-1 (PFK-1)", cofactors: ["ATP -> ADP"], isRateLimiting: true, regulation: "Activated by AMP, F-2,6-BP; Inhibited by ATP, Citrate" },
      { substrate: "Phosphoenolpyruvate (PEP)", product: "Pyruvate", enzyme: "Pyruvate Kinase", cofactors: ["ADP -> ATP"], regulation: "Activated by F-1,6-BP (feedforward); Inhibited by ATP, Alanine" },
      { substrate: "Pyruvate", product: "Acetyl-CoA", enzyme: "Pyruvate Dehydrogenase Complex (PDH)", cofactors: ["Thiamine (B1)", "FAD (B2)", "NAD+ (B3)", "CoA (B5)", "Lipoic Acid"], regulation: "Deficiency in chronic alcoholism leads to Wernicke-Korsakoff / Lactic Acidosis" }
    ],
    clinicalDisorder: {
      name: "Pyruvate Kinase Deficiency",
      deficiency: "Autosomal recessive defect in Pyruvate Kinase enzyme",
      presentation: "Extravascular hemolytic anemia in newborns/infants with echinocytes ('burr cells') and splenomegaly due to lack of ATP in erythrocytes (RBCs lack mitochondria and depend solely on glycolysis).",
      treatment: "Supportive blood transfusions, folic acid, splenectomy in refractory severe hemolysis."
    },
    pearl: "Remember the 5 TLCFN cofactors for Pyruvate Dehydrogenase and alpha-Ketoglutarate Dehydrogenase: Thiamine (B1), Lipoic acid, CoA (B5), FAD (B2), NAD+ (B3). Arsenic poisoning inhibits lipoic acid, causing vomiting, garlic breath, and QT prolongation."
  },
  {
    id: "gsd",
    title: "Glycogen Storage Diseases (GSD)",
    category: "Storage Diseases",
    cellularLocation: "Cytoplasm & Lysosomes (Liver / Muscle)",
    rateLimitingEnzyme: "Glycogen Synthase (synthesis) / Glycogen Phosphorylase (breakdown)",
    keyRegulators: {
      activators: ["Insulin, G6P (Synthesis); Glucagon, Epinephrine, AMP (Breakdown)"],
      inhibitors: ["Glucagon, Epinephrine (Synthesis); Insulin, ATP, G6P (Breakdown)"]
    },
    steps: [
      { substrate: "Type I (von Gierke)", product: "Severe Fasting Hypoglycemia, Lactic Acidosis, Gout", enzyme: "Glucose-6-Phosphatase deficiency", regulation: "Hepatomegaly, renomegaly, 'doll-like' facies, hyperuricemia (gout), hyperlipidemia" },
      { substrate: "Type II (Pompe)", product: "Hypertrophic Cardiomyopathy, Early Infantile Death", enzyme: "Lysosomal alpha-1,4-glucosidase (acid maltase)", regulation: "Cardiomegaly, exercise intolerance, PAS-positive glycogen accumulation in lysosomes ('Pompe trashes the pump - heart, liver, muscle')" },
      { substrate: "Type III (Cori)", product: "Mild fasting hypoglycemia, normal blood lactate", enzyme: "Debranching enzyme (alpha-1,6-glucosidase)", regulation: "Accumulation of limit dextrin-like structures with short outer branches; gluconeogenesis intact" },
      { substrate: "Type V (McArdle)", product: "Painful muscle cramps, myoglobinuria with strenuous exercise", enzyme: "Skeletal muscle glycogen phosphorylase (myophosphorylase)", regulation: "Second-wind phenomenon due to increased blood flow; normal blood glucose and no lactic acid rise with exercise" }
    ],
    clinicalDisorder: {
      name: "von Gierke Disease (GSD Type I)",
      deficiency: "Glucose-6-Phosphatase defect preventing glucose release from liver",
      presentation: "Infant presenting with severe hypoglycemia upon fasting, massive hepatomegaly, lactic acidosis, hyperuricemia (gout), and xanthomas.",
      treatment: "Frequent oral glucose / raw cornstarch feedings, nocturnal nasogastric glucose infusion, avoidance of galactose and fructose."
    },
    pearl: "To distinguish von Gierke (Type I) from Cori (Type III): von Gierke has severe lactic acidosis and hyperuricemia because gluconeogenesis is blocked; Cori has NORMAL blood lactate and milder hypoglycemia because gluconeogenesis is intact!"
  },
  {
    id: "etc",
    title: "Electron Transport Chain & Oxidative Phosphorylation",
    category: "Bioenergetics",
    cellularLocation: "Inner Mitochondrial Membrane",
    rateLimitingEnzyme: "Cytochrome c Oxidase (Complex IV) / ATP Synthase (Complex V)",
    keyRegulators: {
      activators: ["ADP, Pi (respiratory control)"],
      inhibitors: ["High ATP/ADP ratio, specific toxin poisons"]
    },
    steps: [
      { substrate: "NADH -> Complex I (NADH Dehydrogenase)", product: "Pumps 4 H+ across membrane", enzyme: "Complex I", regulation: "Inhibited by Rotenone (pesticide)" },
      { substrate: "FADH2 -> Complex II (Succinate Dehydrogenase)", product: "Transfers electrons to Ubiquinone (CoQ)", enzyme: "Complex II", regulation: "No protons pumped; direct link to Krebs Cycle" },
      { substrate: "CoQ -> Complex III (Cytochrome bc1)", product: "Pumps 4 H+ across membrane", enzyme: "Complex III", regulation: "Inhibited by Antimycin A" },
      { substrate: "Cytochrome c -> Complex IV (Cytochrome c Oxidase)", product: "Reduces O2 to H2O; pumps 2 H+", enzyme: "Complex IV", isRateLimiting: true, regulation: "Inhibited by Cyanide (CN-), Carbon Monoxide (CO), Hydrogen Sulfide (H2S), Sodium Azide" },
      { substrate: "Proton Gradient -> Complex V (ATP Synthase)", product: "Generates ATP from ADP + Pi", enzyme: "ATP Synthase (F0/F1)", regulation: "Inhibited by Oligomycin (increases proton gradient, stops electron flow)" }
    ],
    clinicalDisorder: {
      name: "Cyanide Poisoning vs Uncoupling Agents",
      deficiency: "Cyanide binds Fe3+ in Complex IV, halting the proton gradient and aerobic respiration",
      presentation: "Bitter almond odor on breath, headache, cherry-red skin (due to venous oxygen saturation remaining 100%), profound lactic acidosis.",
      treatment: "Hydroxycobalamin (forms cyanocobalamin / B12), or sodium nitrite (induces methemoglobinemia to bind CN) + sodium thiosulfate (forms thiocyanate)."
    },
    pearl: "Uncoupling agents (such as 2,4-Dinitrophenol [DNP] or brown fat Thermogenin) increase membrane proton permeability, collapsing the gradient without generating ATP. Electron transport runs at maximum velocity, generating massive lethal hyperthermia!"
  },
  {
    id: "amino_acids",
    title: "Inborn Errors of Amino Acid Metabolism",
    category: "Amino Acids",
    cellularLocation: "Liver Cytoplasm & Mitochondria",
    rateLimitingEnzyme: "Carbamoyl Phosphate Synthetase I (Urea Cycle) / Phenylalanine Hydroxylase",
    keyRegulators: {
      activators: ["N-acetylglutamate (NAG) activates CPS I in urea cycle"],
      inhibitors: ["Hyperammonemia occurs when urea cycle enzymes are blocked"]
    },
    steps: [
      { substrate: "Phenylalanine -> Tyrosine", product: "DOPA -> Melanin & Catecholamines", enzyme: "Phenylalanine Hydroxylase (PAH) [Cofactor: BH4]", isRateLimiting: true, regulation: "Defect causes Phenylketonuria (PKU): intellectual disability, musty odor, hypopigmentation" },
      { substrate: "Homogentisic Acid -> Maleylacetoacetate", product: "Fumarate -> TCA cycle", enzyme: "Homogentisate Oxidase", regulation: "Defect causes Alkaptonuria: dark urine on standing, black cartilage (ochronosis), debilitating arthralgias" },
      { substrate: "Branched-Chain Amino Acids (Isoleucine, Leucine, Valine)", product: "Degradation into Acetyl-CoA / Propionyl-CoA", enzyme: "Branched-chain alpha-ketoacid dehydrogenase (BCKDH) [Cofactor: B1 Thiamine]", regulation: "Defect causes Maple Syrup Urine Disease (MSUD): sweet-smelling urine, dystonia, vomiting, severe CNS damage ('I Love Vermont maple syrup')" },
      { substrate: "Carbamoyl Phosphate + Ornithine -> Citrulline", product: "Urea synthesis in urea cycle", enzyme: "Ornithine Transcarbamylase (OTC)", regulation: "OTC deficiency (X-linked): hyperammonemia, high orotic acid in urine, low BUN, no megaloblastic anemia" }
    ],
    clinicalDisorder: {
      name: "Classic Phenylketonuria (PKU)",
      deficiency: "Autosomal recessive deficiency in Phenylalanine Hydroxylase (PAH) or BH4 cofactor",
      presentation: "Microcephaly, fair skin/blonde hair, blue eyes, eczema, intellectual disability, and characteristic mousy/musty body odor.",
      treatment: "Strict restriction of dietary phenylalanine (avoid aspartame) and supplementation of tyrosine. In BH4 deficiency, supplement sapropterin."
    },
    pearl: "Differentiating OTC deficiency from Orotic Aciduria: Both have elevated urine orotic acid! BUT OTC deficiency has severe hyperammonemia with encephalopathy, whereas Orotic Aciduria has megaloblastic anemia non-responsive to B12/folate with NORMAL blood ammonia."
  }
];

export const BiochemPathwaysView: React.FC<{
  onSaveToRecall: (card: {
    front: string;
    back: string;
    clinicalPearl: string;
    highYieldTag: string;
  }) => void;
}> = ({ onSaveToRecall }) => {
  const [selectedPathway, setSelectedPathway] = useState<MetabolicPathway>(BIOCHEM_PATHWAYS[0]);
  const [savedStatus, setSavedStatus] = useState<Record<string, boolean>>({});
  const [search, setSearch] = useState("");

  const filtered = BIOCHEM_PATHWAYS.filter(
    (p) =>
      p.title.toLowerCase().includes(search.toLowerCase()) ||
      p.rateLimitingEnzyme.toLowerCase().includes(search.toLowerCase()) ||
      p.clinicalDisorder.name.toLowerCase().includes(search.toLowerCase())
  );

  const handleSaveCard = (pathway: MetabolicPathway) => {
    onSaveToRecall({
      front: `[Preclinical Biochemistry - ${pathway.title}]\nWhat is the rate-limiting enzyme, key regulation, and clinical presentation of ${pathway.clinicalDisorder.name}?`,
      back: `• Rate-Limiting Enzyme: ${pathway.rateLimitingEnzyme}\n• Location: ${pathway.cellularLocation}\n• Key Activators: ${pathway.keyRegulators.activators.join(", ")}\n• Key Inhibitors: ${pathway.keyRegulators.inhibitors.join(", ")}\n\nClinical Disorder: ${pathway.clinicalDisorder.name}\n• Deficiency: ${pathway.clinicalDisorder.deficiency}\n• Presentation: ${pathway.clinicalDisorder.presentation}`,
      clinicalPearl: pathway.pearl,
      highYieldTag: "biochemistry",
    });
    setSavedStatus((prev) => ({ ...prev, [pathway.id]: true }));
  };

  return (
    <div className="max-w-6xl mx-auto p-4 md:p-6 space-y-6 animate-fadeIn">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[var(--border-color)] pb-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium bg-[var(--color-accent-soft)] text-[var(--color-accent)] mb-1">
            <Dna className="w-3.5 h-3.5" />
            <span>Preclinical Basic Sciences & Metabolism</span>
          </div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">
            Metabolic Pathways & Inborn Errors Engine
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            High-yield biochemical regulation, rate-limiting enzymes, cofactors, and genetic storage disease correlates.
          </p>
        </div>

        {/* Search Bar */}
        <div className="relative">
          <Search className="absolute left-3 top-2.5 w-4 h-4 text-[var(--text-secondary)]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search pathway or enzyme..."
            className="w-full md:w-64 pl-9 pr-3 py-1.5 rounded-xl border border-[var(--border-color)] bg-[var(--surface-color)] text-xs text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)]"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Pathway List Sidebar */}
        <div className="lg:col-span-4 space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
            Core Pathways ({filtered.length})
          </h3>
          <div className="space-y-2">
            {filtered.map((p) => {
              const isSelected = selectedPathway.id === p.id;
              return (
                <div
                  key={p.id}
                  onClick={() => setSelectedPathway(p)}
                  className={`p-3.5 rounded-2xl border cursor-pointer transition space-y-1.5 ${
                    isSelected
                      ? "border-[var(--color-accent)] bg-[var(--color-accent-soft)]/30 shadow-sm"
                      : "border-[var(--border-color)] bg-[var(--surface-color)] hover:border-[var(--color-accent)]/50"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-[var(--surface-hover)] text-[var(--text-primary)]">
                      {p.category}
                    </span>
                    <span className="text-[11px] text-[var(--text-secondary)]">
                      {p.cellularLocation}
                    </span>
                  </div>
                  <h4 className="text-sm font-bold text-[var(--text-primary)]">{p.title}</h4>
                  <p className="text-xs text-[var(--text-secondary)] line-clamp-1">
                    Enzyme: {p.rateLimitingEnzyme}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Selected Pathway Deep Dive */}
        <div className="lg:col-span-8 space-y-5">
          {/* Main Card */}
          <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-color)] p-6 shadow-sm space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--border-color)] pb-4">
              <div>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[var(--color-accent-soft)] text-[var(--color-accent)]">
                  {selectedPathway.category} Metabolism · {selectedPathway.cellularLocation}
                </span>
                <h2 className="text-xl font-bold text-[var(--text-primary)] mt-1">
                  {selectedPathway.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => handleSaveCard(selectedPathway)}
                disabled={savedStatus[selectedPathway.id]}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium transition cursor-pointer shrink-0 ${
                  savedStatus[selectedPathway.id]
                    ? "bg-emerald-500/10 text-emerald-600 border border-emerald-500/30"
                    : "bg-[var(--surface-hover)] text-[var(--text-primary)] hover:border-[var(--color-accent)]"
                }`}
              >
                {savedStatus[selectedPathway.id] ? (
                  <CheckCircle2 className="w-4 h-4" />
                ) : (
                  <BookmarkPlus className="w-4 h-4" />
                )}
                <span>{savedStatus[selectedPathway.id] ? "Saved to Recall" : "Save Biochem Card"}</span>
              </button>
            </div>

            {/* Rate Limiting Regulation Summary */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 font-mono text-xs">
              <div className="p-3.5 rounded-xl bg-[var(--surface-hover)] border border-[var(--border-color)] space-y-1">
                <span className="block text-[11px] font-sans text-rose-600 font-bold uppercase tracking-wider">
                  Rate-Limiting Enzyme
                </span>
                <span className="font-bold text-[var(--text-primary)] text-sm">
                  {selectedPathway.rateLimitingEnzyme}
                </span>
              </div>
              <div className="p-3.5 rounded-xl bg-[var(--surface-hover)] border border-[var(--border-color)] space-y-1">
                <span className="block text-[11px] font-sans text-emerald-600 font-bold uppercase tracking-wider">
                  Key Positive Regulators
                </span>
                <span className="font-sans text-xs text-[var(--text-primary)] block">
                  {selectedPathway.keyRegulators.activators.join(", ")}
                </span>
              </div>
            </div>

            {/* Step-by-Step Reaction Flow */}
            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                Reaction Cascade & Cofactor Requirements
              </h3>
              <div className="space-y-2">
                {selectedPathway.steps.map((st, idx) => (
                  <div
                    key={idx}
                    className={`p-3 rounded-xl border text-xs space-y-1 transition ${
                      st.isRateLimiting
                        ? "border-amber-500/50 bg-amber-500/10"
                        : "border-[var(--border-color)] bg-[var(--surface-hover)]"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 font-mono font-bold text-[var(--text-primary)]">
                        <span>{st.substrate}</span>
                        <ArrowRight className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                        <span>{st.product}</span>
                      </div>
                      {st.isRateLimiting && (
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/20 text-amber-700 dark:text-amber-300">
                          RATE-LIMITING
                        </span>
                      )}
                    </div>
                    <div className="text-[var(--text-secondary)] font-mono text-[11px]">
                      <strong className="text-[var(--text-primary)]">Enzyme:</strong> {st.enzyme}
                      {st.cofactors && <span> · Cofactors: {st.cofactors.join(", ")}</span>}
                    </div>
                    {st.regulation && (
                      <div className="text-[11px] text-[var(--text-secondary)] pt-0.5">
                        {st.regulation}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* High-Yield Clinical Inborn Error Correlate */}
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold text-rose-600 uppercase tracking-wider">
                <ShieldAlert className="w-4 h-4" />
                <span>Clinical Inborn Error Correlate: {selectedPathway.clinicalDisorder.name}</span>
              </div>
              <p className="text-xs text-[var(--text-primary)] leading-relaxed font-serif">
                <strong>Enzyme Defect:</strong> {selectedPathway.clinicalDisorder.deficiency}
              </p>
              <p className="text-xs text-[var(--text-primary)] leading-relaxed font-serif">
                <strong>Presentation:</strong> {selectedPathway.clinicalDisorder.presentation}
              </p>
              <p className="text-xs text-[var(--text-primary)] leading-relaxed font-serif">
                <strong>Management:</strong> {selectedPathway.clinicalDisorder.treatment}
              </p>
            </div>

            {/* Board Examination Pearl */}
            <div className="rounded-xl border border-[var(--color-accent)]/30 bg-[var(--color-accent-soft)]/30 p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-bold text-[var(--color-accent)] uppercase tracking-wider">
                <Sparkles className="w-4 h-4" />
                <span>Preclinical USMLE & MBChB Examination Pearl</span>
              </div>
              <p className="text-xs text-[var(--text-primary)] leading-relaxed font-serif">
                {selectedPathway.pearl}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
