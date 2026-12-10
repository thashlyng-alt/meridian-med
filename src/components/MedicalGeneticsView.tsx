import React, { useState } from "react";
import {
  Dna,
  Layers,
  Activity,
  CheckCircle2,
  BookmarkPlus,
  Sparkles,
  ShieldAlert,
  Search,
  Binary,
} from "lucide-react";

interface GeneticDisorder {
  id: string;
  name: string;
  category: "Chromosomal Aneuploidy" | "Microdeletion" | "Trinucleotide Repeat" | "Genomic Imprinting";
  geneticDefect: string;
  inheritance: string;
  physicalPhenotype: string[];
  systemicComplications: string[];
  highYieldBuzzword: string;
  pearl: string;
}

const GENETIC_DISORDERS: GeneticDisorder[] = [
  {
    id: "down_syn",
    name: "Down Syndrome (Trisomy 21)",
    category: "Chromosomal Aneuploidy",
    geneticDefect: "Trisomy 21 (95% meiotic nondisjunction during maternal meiosis I; 4% Robertsonian translocation [typically 14;21]; 1% mitotic mosaicism).",
    inheritance: "Usually sporadic; increased risk with advanced maternal age (>35yo).",
    physicalPhenotype: [
      "Flat facial profile with depressed nasal bridge",
      "Upslanting palpebral fissures & prominent epicanthic folds",
      "Single transverse palmar crease (simian crease)",
      "Sandalgap deformity between 1st and 2nd toes",
      "Brushfield spots (speckled ring of spots in the iris)"
    ],
    systemicComplications: [
      "Cardiac: Endocardial cushion defect (AV canal defect, ASD, VSD)",
      "GI: Duodenal atresia (radiographic 'double-bubble' sign), Hirschsprung disease",
      "Oncologic: 10–20x increased risk of Acute Lymphoblastic Leukemia (ALL) and Acute Megakaryoblastic Leukemia (AML)",
      "Neurologic: Early-onset Alzheimer disease by age 40 (due to extra copy of APP amyloid precursor protein gene on chr 21)"
    ],
    highYieldBuzzword: "'Double bubble' duodenal atresia & early Alzheimer disease",
    pearl: "First trimester maternal screening shows: Increased nuchal translucency, decreased serum PAPP-A, and elevated free beta-hCG. Second trimester quad screen: low AFP, elevated beta-hCG, low estriol, elevated inhibin A ('hi-hCG and inhibin are HIGH in 21')."
  },
  {
    id: "edwards_syn",
    name: "Edwards Syndrome (Trisomy 18)",
    category: "Chromosomal Aneuploidy",
    geneticDefect: "Trisomy 18 (47, XX,+18 or 47, XY,+18). Second most common autosomal trisomy resulting in live birth.",
    inheritance: "Sporadic meiotic nondisjunction; advanced maternal age.",
    physicalPhenotype: [
      "Micrognathia (small, recessed jaw) and prominent occiput",
      "Low-set, malformed ears",
      "Clenched fists with overlapping fingers (index finger over 3rd, 5th over 4th)",
      "Rocker-bottom feet with prominent calcaneus"
    ],
    systemicComplications: [
      "Cardiac: Ventricular Septal Defect (VSD), Patent Ductus Arteriosus (PDA)",
      "Renal: Horseshoe kidney",
      "Severe intellectual disability and failure to thrive; median survival < 1 year"
    ],
    highYieldBuzzword: "Clenched hands with overlapping fingers & Rocker-bottom feet",
    pearl: "Remember 'Election age 18': Edwards syndrome = Trisomy 18. Maternal quad screen shows all four markers decreased: low AFP, low hCG, low estriol, and normal/low inhibin A!"
  },
  {
    id: "patau_syn",
    name: "Patau Syndrome (Trisomy 13)",
    category: "Chromosomal Aneuploidy",
    geneticDefect: "Trisomy 13 (47, +13). Severe defective prechordal mesoderm development.",
    inheritance: "Sporadic meiotic nondisjunction.",
    physicalPhenotype: [
      "Microphthalmia or anophthalmia (small or absent eyes)",
      "Holoprosencephaly (failure of forebrain to divide into hemispheres)",
      "Cleft lip and cleft palate",
      "Postaxial polydactyly (extra digits)",
      "Cutis aplasia (punched-out focal scalp defect without epidermis)"
    ],
    systemicComplications: [
      "Cardiac: VSD, ASD, PDA",
      "Renal: Polycystic kidney disease",
      "Severe brain anomalies with death typically within first month of life"
    ],
    highYieldBuzzword: "Cutis aplasia scalp defect, Holoprosencephaly & Polydactyly",
    pearl: "Remember 'Puberty age 13': Patau syndrome = Trisomy 13. High-yield 5 P's: Polydactyly, Palate/cleft lip, holoprosencePhaly, aPlasia cutis, and Polycystic kidneys."
  },
  {
    id: "digeorge_syn",
    name: "DiGeorge Syndrome (22q11.2 Deletion)",
    category: "Microdeletion",
    geneticDefect: "Microdeletion on chromosome 22q11.2 leading to defective development of the 3rd and 4th pharyngeal pouches.",
    inheritance: "Autosomal dominant (mostly de novo microdeletion detected by FISH or chromosomal microarray).",
    physicalPhenotype: [
      "Dysmorphic facies: Micrognathia, low-set ears, bulbous nasal tip",
      "Cleft palate or bifid uvula, velopharyngeal insufficiency"
    ],
    systemicComplications: [
      "Cardiac: Conotruncal heart defects (Truncus Arteriosus, Tetralogy of Fallot, Interrupted Aortic Arch)",
      "Immunologic: Thymic hypoplasia / aplasia resulting in profound T-cell deficiency (frequent fungal and viral infections)",
      "Endocrine: Parathyroid gland hypoplasia causing hypocalcemia and neonatal tetany/seizures"
    ],
    highYieldBuzzword: "CATCH-22: Cardiac, Abnormal facies, Thymic, Cleft palate, Hypocalcemia",
    pearl: "Classic presentation: Newborn with cyanosis (truncus arteriosus/TOF), neonatal seizures (hypocalcemia), and recurrent Candida or viral infections (T-cell immunodeficiency)."
  },
  {
    id: "fragile_x",
    name: "Fragile X Syndrome (CGG Repeat Expansion)",
    category: "Trinucleotide Repeat",
    geneticDefect: "Trinucleotide repeat expansion (>200 CGG repeats) in the 5' untranslated region of the FMR1 gene on the X chromosome.",
    inheritance: "X-linked dominant with reduced penetrance; exhibits genetic anticipation through maternal transmission.",
    physicalPhenotype: [
      "Post-pubertal macroorchidism (enlarged testes)",
      "Long and narrow face with prominent jaw (prognathism)",
      "Large, everted ears",
      "Joint hypermobility & pes planus (flat feet)"
    ],
    systemicComplications: [
      "Neurodevelopmental: Second most common genetic cause of intellectual disability (after Down syndrome) and leading monogenic cause of Autism Spectrum Disorder",
      "Cardiac: Mitral valve prolapse (late systolic click and murmur)",
      "Hypermethylation of FMR1 gene leads to transcriptional silencing and loss of FMRP protein"
    ],
    highYieldBuzzword: "CGG repeat, Macroorchidism, Large ears, Long face",
    pearl: "Remember the trinucleotide repeats: Fragile X = CGG ('Chin / protruding jaw, Giant Gonads'). Huntington = CAG ('Caudate, ACh down, GABA down'). Friedreich = GAA ('GAA-t / Ataxic gait'). Myotonic Dystrophy = CTG ('Cataracts, Toupee/balding, Gonadal atrophy')."
  },
  {
    id: "prader_willi",
    name: "Prader-Willi vs Angelman Syndrome (Chr 15 Imprinting)",
    category: "Genomic Imprinting",
    geneticDefect: "Imprinting defect on chromosome 15q11-q13. Prader-Willi = Paternal allele deleted (or maternal uniparental disomy 25%). Angelman = Maternal allele deleted / UBE3A mutation (or paternal uniparental disomy 5%).",
    inheritance: "Epigenetic imprinting (parent-of-origin specific gene expression).",
    physicalPhenotype: [
      "Prader-Willi: Neonatal hypotonia, poor suck reflex, followed in childhood by hyperphagia, morbid obesity, small hands/feet, hypogonadism.",
      "Angelman: Inappropriate laughter ('happy puppet'), severe intellectual disability, microcephaly, ataxia with jerky gait, absent speech."
    ],
    systemicComplications: [
      "Prader-Willi: Type 2 diabetes and metabolic syndrome due to uncontrollable appetite (elevated ghrelin levels).",
      "Angelman: Severe intractable seizures, sleep disorders."
    ],
    highYieldBuzzword: "Prader-Willi = Paternal deleted (hyperphagia); Angelman = Maternal deleted (happy puppet)",
    pearl: "Mnemonic: Prader-Willi is due to Paternal deletion ('Pop is missing'). Angelman is due to Maternal deletion ('Mom is missing'). Uniparental disomy occurs when offspring receives two copies of a chromosome from one parent and none from the other."
  }
];

export const MedicalGeneticsView: React.FC<{
  onSaveToRecall: (card: {
    front: string;
    back: string;
    clinicalPearl: string;
    highYieldTag: string;
  }) => void;
}> = ({ onSaveToRecall }) => {
  const [selectedDisorder, setSelectedDisorder] = useState<GeneticDisorder>(GENETIC_DISORDERS[0]);
  const [savedStatus, setSavedStatus] = useState<Record<string, boolean>>({});
  const [search, setSearch] = useState("");

  const filtered = GENETIC_DISORDERS.filter(
    (d) =>
      d.name.toLowerCase().includes(search.toLowerCase()) ||
      d.category.toLowerCase().includes(search.toLowerCase()) ||
      d.highYieldBuzzword.toLowerCase().includes(search.toLowerCase())
  );

  const handleSaveCard = (d: GeneticDisorder) => {
    onSaveToRecall({
      front: `[Preclinical Medical Genetics - ${d.name}]\nWhat is the genetic defect, inheritance, phenotype, and complications for ${d.name}?`,
      back: `• Genetic Defect: ${d.geneticDefect}\n• Inheritance: ${d.inheritance}\n• Phenotype:\n${d.physicalPhenotype.join("\n")}\n\nKey Complications:\n${d.systemicComplications.join("\n")}`,
      clinicalPearl: d.pearl,
      highYieldTag: "medical_genetics",
    });
    setSavedStatus((prev) => ({ ...prev, [d.id]: true }));
  };

  return (
    <div className="max-w-6xl mx-auto p-4 md:p-6 space-y-6 animate-fadeIn">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[var(--border-color)] pb-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium bg-[var(--color-accent-soft)] text-[var(--color-accent)] mb-1">
            <Dna className="w-3.5 h-3.5" />
            <span>Preclinical Basic Sciences & Cytogenetics</span>
          </div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">
            Medical Genetics & Chromosomal Syndromes Engine
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Aneuploidies, microdeletions, trinucleotide repeats, and non-Mendelian genomic imprinting syndromes.
          </p>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-2.5 w-4 h-4 text-[var(--text-secondary)]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search genetics syndromes..."
            className="w-full md:w-64 pl-9 pr-3 py-1.5 rounded-xl border border-[var(--border-color)] bg-[var(--surface-color)] text-xs text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)]"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Syndromes List */}
        <div className="lg:col-span-4 space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-2">
            Genetic Disorders ({filtered.length})
          </h3>
          {filtered.map((d) => {
            const isSelected = selectedDisorder.id === d.id;
            return (
              <div
                key={d.id}
                onClick={() => setSelectedDisorder(d)}
                className={`p-3.5 rounded-2xl border cursor-pointer transition space-y-1 ${
                  isSelected
                    ? "border-[var(--color-accent)] bg-[var(--color-accent-soft)]/30 shadow-sm"
                    : "border-[var(--border-color)] bg-[var(--surface-color)] hover:border-[var(--color-accent)]/50"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-[var(--text-primary)]">{d.name}</span>
                  <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-[var(--surface-hover)] text-[var(--color-accent)]">
                    {d.category.split(" ")[0]}
                  </span>
                </div>
                <p className="text-xs text-[var(--text-secondary)] line-clamp-1">
                  {d.highYieldBuzzword}
                </p>
              </div>
            );
          })}
        </div>

        {/* Selected Disorder Details */}
        <div className="lg:col-span-8 rounded-2xl border border-[var(--border-color)] bg-[var(--surface-color)] p-6 shadow-sm space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--border-color)] pb-4">
            <div>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[var(--color-accent-soft)] text-[var(--color-accent)]">
                {selectedDisorder.category} · {selectedDisorder.inheritance}
              </span>
              <h2 className="text-xl font-bold text-[var(--text-primary)] mt-1">
                {selectedDisorder.name}
              </h2>
            </div>

            <button
              type="button"
              onClick={() => handleSaveCard(selectedDisorder)}
              disabled={savedStatus[selectedDisorder.id]}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium transition cursor-pointer shrink-0 ${
                savedStatus[selectedDisorder.id]
                  ? "bg-emerald-500/10 text-emerald-600 border border-emerald-500/30"
                  : "bg-[var(--surface-hover)] text-[var(--text-primary)] hover:border-[var(--color-accent)]"
              }`}
            >
              {savedStatus[selectedDisorder.id] ? (
                <CheckCircle2 className="w-4 h-4" />
              ) : (
                <BookmarkPlus className="w-4 h-4" />
              )}
              <span>{savedStatus[selectedDisorder.id] ? "Saved to Recall" : "Save Genetics Card"}</span>
            </button>
          </div>

          {/* Molecular Defect */}
          <div className="p-4 rounded-xl border border-[var(--border-color)] bg-[var(--surface-hover)] space-y-1">
            <span className="text-xs font-bold uppercase tracking-wider text-[var(--color-accent)] block">
              Cytogenetic / Molecular Defect
            </span>
            <p className="text-xs text-[var(--text-primary)] font-mono leading-relaxed">
              {selectedDisorder.geneticDefect}
            </p>
          </div>

          {/* Clinical Phenotype Features */}
          <div className="space-y-2">
            <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
              Cardinal Physical Phenotype
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {selectedDisorder.physicalPhenotype.map((pheno, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-xl border border-[var(--border-color)] bg-[var(--surface-hover)] text-xs text-[var(--text-primary)] flex items-start gap-2"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                  <span>{pheno}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Systemic Organ Complications */}
          <div className="space-y-2">
            <span className="text-xs font-bold uppercase tracking-wider text-rose-600">
              Systemic & Organ Complications
            </span>
            <div className="space-y-1.5">
              {selectedDisorder.systemicComplications.map((comp, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-xl border border-rose-500/20 bg-rose-500/5 text-xs text-[var(--text-primary)] font-serif"
                >
                  {comp}
                </div>
              ))}
            </div>
          </div>

          {/* Preclinical Examination Pearl */}
          <div className="rounded-xl border border-[var(--color-accent)]/30 bg-[var(--color-accent-soft)]/30 p-4 space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-bold text-[var(--color-accent)] uppercase tracking-wider">
              <Sparkles className="w-4 h-4" />
              <span>Preclinical Genetics Board Pearl</span>
            </div>
            <p className="text-xs text-[var(--text-primary)] leading-relaxed font-serif">
              {selectedDisorder.pearl}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
