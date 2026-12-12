import React, { useState } from "react";
import {
  Brain,
  Activity,
  Layers,
  CheckCircle2,
  BookmarkPlus,
  Sparkles,
  ShieldAlert,
  ArrowRight,
  Search,
} from "lucide-react";

interface CordSyndrome {
  id: string;
  name: string;
  etiology: string;
  motorDeficit: string;
  painTemperatureDeficit: string;
  proprioceptionDeficit: string;
  pathophysiology: string;
  pearl: string;
}

const CORD_SYNDROMES: CordSyndrome[] = [
  {
    id: "brown_sequard",
    name: "Brown-Séquard Syndrome (Hemicord Lesion)",
    etiology: "Penetrating spinal cord trauma (stab/bullet), lateral disc herniation, spinal cord tumor.",
    motorDeficit: "Ipsilateral UMN weakness below level of lesion (corticospinal tract decussates in medullary pyramids).",
    painTemperatureDeficit: "Contralateral loss of pain and temperature starting 1–2 dermatomes below the lesion (spinothalamic tract decussates in anterior white commissure).",
    proprioceptionDeficit: "Ipsilateral loss of vibration, fine touch, and proprioception below lesion (dorsal columns do not decussate until the medulla).",
    pathophysiology: "Hemisection of the spinal cord damaging the ipsilateral dorsal column, ipsilateral lateral corticospinal tract, and crossing spinothalamic fibers.",
    pearl: "Remember the rule: Motor and Vibration/Proprioception are lost on the SAME side as the lesion (ipsilateral); Pain and Temperature are lost on the OPPOSITE side (contralateral)!"
  },
  {
    id: "anterior_cord",
    name: "Anterior Cord Syndrome",
    etiology: "Anterior Spinal Artery (ASA) infarction (e.g. aortic aneurysm repair, hypotension) or cervical flexion-compression fracture.",
    motorDeficit: "Bilateral complete motor paralysis below lesion (bilateral lateral corticospinal tracts infarcted).",
    painTemperatureDeficit: "Bilateral loss of pain and temperature sensation below lesion (bilateral spinothalamic tracts infarcted).",
    proprioceptionDeficit: "Completely PRESERVED vibration, light touch, and joint proprioception (posterior columns supplied by paired posterior spinal arteries).",
    pathophysiology: "Ischemic infarction of the anterior two-thirds of the spinal cord with intact dorsal columns.",
    pearl: "Classic presentation: Paraplegia or quadriplegia with loss of pain/temperature, but patient can still accurately feel tuning fork vibration and toe movement!"
  },
  {
    id: "central_cord",
    name: "Central Cord Syndrome (Syringomyelia / Hyperextension)",
    etiology: "Syringomyelia (Chiari I malformation) or cervical hyperextension injury in elderly patients with pre-existing cervical spondylosis.",
    motorDeficit: "Upper extremity weakness MUCH GREATER than lower extremity weakness (corticospinal fibers for arms are situated more medially in the cord).",
    painTemperatureDeficit: "Bilateral 'cape-like' loss of pain and temperature across shoulders and upper arms (involvement of anterior white commissure).",
    proprioceptionDeficit: "Preserved until late in disease (dorsal columns peripherally located).",
    pathophysiology: "Centrally expanding cystic cavity or contusion compressing decussating spinothalamic fibers in the anterior white commissure and medial corticospinal fibers.",
    pearl: "The 'cape-like' distribution over the shoulders and arms with spared lower extremities is pathognomonic for syringomyelia and central cord syndrome."
  },
  {
    id: "cauda_equina",
    name: "Cauda Equina vs Conus Medullaris Syndrome",
    etiology: "Massive central disc herniation (L4-L5/L5-S1) or spinal canal stenosis compressing lumbosacral nerve roots.",
    motorDeficit: "Flaccid, asymmetric lower extremity weakness with absent ankle reflexes (LMN lesion of multiple roots).",
    painTemperatureDeficit: "Saddle anesthesia (numbness in perineum, buttocks, inner thighs corresponding to S3–S5 roots).",
    proprioceptionDeficit: "Variable lower limb sensory loss.",
    pathophysiology: "Compression of the lumbosacral nerve roots below the termination of the spinal cord (L1–L2).",
    pearl: "Cauda Equina Syndrome is an urgent neurosurgical emergency. Red flags: Saddle anesthesia, new urinary retention with overflow incontinence, and lax anal sphincter tone. Emergency MRI and surgical decompression within 24–48 hours prevents permanent bladder/sexual paralysis."
  }
];

export const NeuroLocalizerView: React.FC<{
  onSaveToRecall: (card: {
    front: string;
    back: string;
    clinicalPearl: string;
    highYieldTag: string;
  }) => void;
}> = ({ onSaveToRecall }) => {
  const [selectedSyndrome, setSelectedSyndrome] = useState<CordSyndrome>(CORD_SYNDROMES[0]);
  const [savedStatus, setSavedStatus] = useState<Record<string, boolean>>({});

  const handleSaveCard = (syn: CordSyndrome) => {
    onSaveToRecall({
      front: `[Neurology Localization - ${syn.name}]\nWhat are the motor, pain/temp, and proprioceptive deficits, and where is the lesion?`,
      back: `• Motor: ${syn.motorDeficit}\n• Pain/Temp: ${syn.painTemperatureDeficit}\n• Proprioception/Vibration: ${syn.proprioceptionDeficit}\n• Pathophysiology: ${syn.pathophysiology}`,
      clinicalPearl: syn.pearl,
      highYieldTag: "neurology_localization",
    });
    setSavedStatus((prev) => ({ ...prev, [syn.id]: true }));
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 space-y-5 animate-fadeIn">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[var(--border-dim)] pb-4">
        <div>
          <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--color-accent)] mb-1">
            <Brain className="w-3.5 h-3.5" />
            <span>Preclinical Neuroanatomy &amp; Localization</span>
          </div>
          <h1 className="font-display text-xl sm:text-2xl font-semibold text-[var(--text-primary)]">
            Neurological Localization &amp; Spinal Cord Simulator
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-muted)]">
            Spinal cord transection syndromes, tract decussation rules, and UMN vs LMN clinical localizers.
          </p>
        </div>
      </div>

      {/* UMN vs LMN Quick Comparison Strip */}
      <div className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-4 space-y-2.5">
        <span className="text-xs font-semibold text-[var(--text-muted)] block">
          Upper Motor Neuron (UMN) vs Lower Motor Neuron (LMN) Rapid Localizer
        </span>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs font-mono">
          <div className="p-2.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)]">
            <span className="block text-[11px] text-[var(--text-muted)] font-sans">Muscle Tone</span>
            <span className="font-semibold text-[var(--text-primary)]">UMN: Spastic / Clasp-knife</span>
            <span className="block text-emerald-600 dark:text-emerald-400">LMN: Flaccid / Atonic</span>
          </div>
          <div className="p-2.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)]">
            <span className="block text-[11px] text-[var(--text-muted)] font-sans">Deep Tendon Reflexes</span>
            <span className="font-semibold text-[var(--text-primary)]">UMN: Hyperreflexia + Clonus</span>
            <span className="block text-emerald-600 dark:text-emerald-400">LMN: Hyporeflexia / Absent</span>
          </div>
          <div className="p-2.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)]">
            <span className="block text-[11px] text-[var(--text-muted)] font-sans">Plantar Reflex (Babinski)</span>
            <span className="font-semibold text-rose-600 dark:text-rose-400">UMN: Upgoing (Positive)</span>
            <span className="block text-emerald-600 dark:text-emerald-400">LMN: Downgoing (Normal)</span>
          </div>
          <div className="p-2.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)]">
            <span className="block text-[11px] text-[var(--text-muted)] font-sans">Fasciculations &amp; Wasting</span>
            <span className="font-semibold text-[var(--text-primary)]">UMN: Absent / Disuse only</span>
            <span className="block text-rose-600 dark:text-rose-400">LMN: Prominent fasciculations</span>
          </div>
        </div>
      </div>

      {/* Spinal Cord Syndromes Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Syndromes List */}
        <div className="lg:col-span-4 space-y-2">
          <h3 className="text-xs font-semibold text-[var(--text-muted)] mb-2">
            Spinal Cord Syndromes
          </h3>
          {CORD_SYNDROMES.map((syn) => {
            const isSelected = selectedSyndrome.id === syn.id;
            return (
              <div
                key={syn.id}
                onClick={() => setSelectedSyndrome(syn)}
                className={`p-3.5 rounded-xl border cursor-pointer transition space-y-1 ${
                  isSelected
                    ? "border-[var(--color-accent)] bg-[var(--color-accent-soft)]/35"
                    : "border-[var(--border-dim)] bg-[var(--bg-surface)] hover:border-[var(--color-accent)]/50"
                }`}
              >
                <h4 className="text-sm font-semibold text-[var(--text-primary)]">{syn.name}</h4>
                <p className="text-xs text-[var(--text-muted)] line-clamp-1">{syn.etiology}</p>
              </div>
            );
          })}
        </div>

        {/* Selected Syndrome Detailed Breakdown */}
        <div className="lg:col-span-8 rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--border-dim)] pb-4">
            <div>
              <span className="text-xs font-medium text-[var(--color-accent)]">
                Spinal Cord Localization
              </span>
              <h2 className="font-display text-xl font-semibold text-[var(--text-primary)] mt-0.5">
                {selectedSyndrome.name}
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">{selectedSyndrome.etiology}</p>
            </div>

            <button
              type="button"
              onClick={() => handleSaveCard(selectedSyndrome)}
              disabled={savedStatus[selectedSyndrome.id]}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium border transition cursor-pointer whitespace-nowrap shrink-0 ${
                savedStatus[selectedSyndrome.id]
                  ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/30"
                  : "bg-[var(--bg-elevated)] border-[var(--border-dim)] text-[var(--text-primary)] hover:border-[var(--color-accent)]"
              }`}
            >
              {savedStatus[selectedSyndrome.id] ? (
                <CheckCircle2 className="w-4 h-4" />
              ) : (
                <BookmarkPlus className="w-4 h-4" />
              )}
              <span>{savedStatus[selectedSyndrome.id] ? "Saved to Recall" : "Save Neuro Card"}</span>
            </button>
          </div>

          {/* Tract Deficit Breakdown Grid */}
          <div className="space-y-3 text-xs">
            {/* Corticospinal / Motor */}
            <div className="p-3.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] space-y-1">
              <span className="text-xs font-semibold text-rose-600 dark:text-rose-400 block">
                1. Corticospinal Tract (Motor Function)
              </span>
              <p className="text-xs text-[var(--text-primary)] leading-relaxed">{selectedSyndrome.motorDeficit}</p>
            </div>

            {/* Spinothalamic / Pain & Temp */}
            <div className="p-3.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] space-y-1">
              <span className="text-xs font-semibold text-amber-600 dark:text-amber-400 block">
                2. Spinothalamic Tract (Pain &amp; Temperature)
              </span>
              <p className="text-xs text-[var(--text-primary)] leading-relaxed">{selectedSyndrome.painTemperatureDeficit}</p>
            </div>

            {/* Dorsal Columns / Vibration & Proprioception */}
            <div className="p-3.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] space-y-1">
              <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 block">
                3. Dorsal Column-Medial Lemniscus (Vibration &amp; Proprioception)
              </span>
              <p className="text-xs text-[var(--text-primary)] leading-relaxed">{selectedSyndrome.proprioceptionDeficit}</p>
            </div>
          </div>

          {/* Neuro Examination Pearl */}
          <div className="rounded-xl border border-[var(--color-accent)]/30 bg-[var(--color-accent-soft)]/30 p-4 space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--color-accent)]">
              <Sparkles className="w-4 h-4" />
              <span>Neurology Attending Examination Pearl</span>
            </div>
            <p className="text-xs text-[var(--text-primary)] leading-relaxed">
              {selectedSyndrome.pearl}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
