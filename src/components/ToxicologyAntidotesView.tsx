import React, { useState } from "react";
import {
  Skull,
  Pill,
  Activity,
  CheckCircle2,
  BookmarkPlus,
  Sparkles,
  AlertTriangle,
  Flame,
  Search,
} from "lucide-react";

interface Toxidrome {
  id: string;
  name: string;
  culpritAgents: string[];
  vitals: { hr: string; bp: string; rr: string; temp: string; pupils: string };
  cardinalSigns: string[];
  primaryAntidote: string;
  antidoteMechanism: string;
  pearl: string;
}

const TOXIDROMES_DATABASE: Toxidrome[] = [
  {
    id: "anticholinergic",
    name: "Anticholinergic Toxidrome",
    culpritAgents: ["Atropine", "Tricyclic Antidepressants (TCAs)", "Diphenhydramine (1st gen antihistamines)", "Scopolamine", "Jimson weed"],
    vitals: { hr: "Tachycardia (>110)", bp: "Hypertension / Normal", rr: "Normal / Tachypneic", temp: "Hyperthermia", pupils: "Mydriasis (Dilated)" },
    cardinalSigns: [
      "Skin: Dry, flushed, warm (anhidrosis - 'red as a beet, dry as a bone')",
      "Mental Status: Delirium, hallucinations, picking at air ('mad as a hatter')",
      "Eyes: Mydriasis with blurry vision ('blind as a bat')",
      "GI / GU: Decreased bowel sounds, urinary retention ('bowel and bladder lose tone')"
    ],
    primaryAntidote: "Physostigmine (Acetylcholinesterase inhibitor - crosses blood-brain barrier)",
    antidoteMechanism: "Reversibly inhibits acetylcholinesterase, increasing synaptic acetylcholine to overcome competitive muscarinic blockade.",
    pearl: "Crucial discriminator: Anticholinergic toxicity presents with DRY skin (anhidrosis); Sympathomimetic toxicity (cocaine/meth) presents with DIAPHORESIS (sweating)!"
  },
  {
    id: "cholinergic",
    name: "Cholinergic / Organophosphate Toxidrome",
    culpritAgents: ["Organophosphate pesticides", "Carbamates", "Nerve agents (Sarin, VX)", "Physostigmine toxicity"],
    vitals: { hr: "Bradycardia", bp: "Hypotension", rr: "Tachypnea / Dyspnea", temp: "Normal / Hypothermic", pupils: "Miosis (Pinpoint)" },
    cardinalSigns: [
      "Muscarinic (DUMBBELSS): Diarrhea, Urination, Miosis, Bradycardia, Bronchospasm/Bronchorrhea, Emesis, Lacrimation, Salivation, Sweating",
      "Nicotinic (MATCH): Muscle fasciculations, Adrenal activation, Tachycardia (early), Cramping, Hypertension",
      "Killer B's: Bradycardia, Bronchospasm, and copious Bronchorrhea cause asphyxiation"
    ],
    primaryAntidote: "Atropine (titrate until pulmonary secretions clear) PLUS Pralidoxime (2-PAM)",
    antidoteMechanism: "Atropine competitively blocks muscarinic receptors; Pralidoxime reactivates phosphorylated acetylcholinesterase before chemical 'aging' occurs.",
    pearl: "In organophosphate poisoning, the end-point of Atropine titration is NOT pupil dilation or heart rate—it is the CLEARING OF BRONCHIAL SECRETIONS ('drying of lungs')!"
  },
  {
    id: "opioid",
    name: "Opioid Toxidrome",
    culpritAgents: ["Heroin", "Morphine", "Fentanyl", "Oxycodone", "Methadone", "Codeine"],
    vitals: { hr: "Bradycardia", bp: "Hypotension", rr: "Bradypnea (<8–10 bpm)", temp: "Hypothermia", pupils: "Miosis (Pinpoint / Constricted)" },
    cardinalSigns: [
      "Respiratory Depression: Decreased tidal volume and low respiratory rate (primary cause of mortality)",
      "CNS: Stupor, coma, depressed level of consciousness",
      "Eyes: Pinpoint pupils (except Meperidine which causes mydriasis)",
      "GI: Decreased or absent bowel sounds, constipation"
    ],
    primaryAntidote: "Naloxone (Narcan) IV, IM, or Intranasal (0.04mg – 2mg titrate to spontaneous breathing)",
    antidoteMechanism: "Pure competitive mu-opioid receptor antagonist.",
    pearl: "The goal of Naloxone administration in opioid overdose is NOT full awakening—it is RESTORATION OF ADEQUATE SPONTANEOUS VENTILATION to avoid precipitating violent acute withdrawal!"
  },
  {
    id: "serotonin",
    name: "Serotonin Syndrome (Hunter Criteria)",
    culpritAgents: ["SSRIs", "SNRIs", "MAOIs (Tranylcypromine, Phenelzine)", "MDMA (Ecstasy)", "Linezolid", "Tramadol", "St. John's Wort"],
    vitals: { hr: "Tachycardia", bp: "Hypertension (labile)", rr: "Tachypnea", temp: "Hyperthermia (>38.5°C in severe cases)", pupils: "Mydriasis" },
    cardinalSigns: [
      "Neuromuscular (Hallmark): Spontaneous, inducible, or ocular CLONUS; hyperreflexia (greater in lower limbs)",
      "Autonomic: Diaphoresis, hyperthermia, shivering, tachycardia, diarrhea",
      "Mental Status: Agitation, pressured speech, delirium, restlessness"
    ],
    primaryAntidote: "Cyproheptadine (5-HT2A antagonist) PLUS IV Benzodiazepines (Lorazepam/Diazepam)",
    antidoteMechanism: "Potent first-generation antihistamine with strong serotonin 5-HT1A and 5-HT2A receptor antagonist properties.",
    pearl: "Clonus (ocular, inducible, or spontaneous) is the single most specific diagnostic finding for Serotonin Syndrome on the Hunter Criteria! Differentiate from Neuroleptic Malignant Syndrome (NMS), which features 'lead-pipe' rigidity rather than hyperreflexia/clonus."
  }
];

export const ToxicologyAntidotesView: React.FC<{
  onSaveToRecall: (card: {
    front: string;
    back: string;
    clinicalPearl: string;
    highYieldTag: string;
  }) => void;
}> = ({ onSaveToRecall }) => {
  const [selectedToxidrome, setSelectedToxidrome] = useState<Toxidrome>(TOXIDROMES_DATABASE[0]);
  const [savedStatus, setSavedStatus] = useState<Record<string, boolean>>({});

  const handleSaveCard = (tox: Toxidrome) => {
    onSaveToRecall({
      front: `[Clinical Toxicology - ${tox.name}]\nWhat are the cardinal vitals, physical signs, primary antidote, and mechanism for ${tox.name}?`,
      back: `• Culprits: ${tox.culpritAgents.join(", ")}\n• Vitals: HR ${tox.vitals.hr}, BP ${tox.vitals.bp}, Pupils ${tox.vitals.pupils}\n• Signs:\n${tox.cardinalSigns.join("\n")}\n\nAntidote: ${tox.primaryAntidote}\nMechanism: ${tox.antidoteMechanism}`,
      clinicalPearl: tox.pearl,
      highYieldTag: "toxicology",
    });
    setSavedStatus((prev) => ({ ...prev, [tox.id]: true }));
  };

  return (
    <div className="max-w-6xl mx-auto p-4 md:p-6 space-y-6 animate-fadeIn">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[var(--border-color)] pb-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium bg-[var(--color-accent-soft)] text-[var(--color-accent)] mb-1">
            <Skull className="w-3.5 h-3.5" />
            <span>Emergency Toxicology & Pharmacology</span>
          </div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">
            Clinical Toxicology & Poisoning Antidote Compass
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Toxidrome physical identification, vital sign patterns, and targeted emergency antidote protocols.
          </p>
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Toxidromes List Sidebar */}
        <div className="lg:col-span-4 space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-2">
            Clinical Toxidromes
          </h3>
          {TOXIDROMES_DATABASE.map((tox) => {
            const isSelected = selectedToxidrome.id === tox.id;
            return (
              <div
                key={tox.id}
                onClick={() => setSelectedToxidrome(tox)}
                className={`p-3.5 rounded-2xl border cursor-pointer transition space-y-1 ${
                  isSelected
                    ? "border-[var(--color-accent)] bg-[var(--color-accent-soft)]/30 shadow-sm"
                    : "border-[var(--border-color)] bg-[var(--surface-color)] hover:border-[var(--color-accent)]/50"
                }`}
              >
                <h4 className="text-sm font-bold text-[var(--text-primary)]">{tox.name}</h4>
                <p className="text-xs text-[var(--text-secondary)] line-clamp-1">
                  Antidote: {tox.primaryAntidote.split("(")[0]}
                </p>
              </div>
            );
          })}
        </div>

        {/* Selected Toxidrome Details */}
        <div className="lg:col-span-8 rounded-2xl border border-[var(--border-color)] bg-[var(--surface-color)] p-6 shadow-sm space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--border-color)] pb-4">
            <div>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[var(--color-accent-soft)] text-[var(--color-accent)]">
                Toxidrome Recognition
              </span>
              <h2 className="text-xl font-bold text-[var(--text-primary)] mt-1">
                {selectedToxidrome.name}
              </h2>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                Culprits: {selectedToxidrome.culpritAgents.join(", ")}
              </p>
            </div>

            <button
              type="button"
              onClick={() => handleSaveCard(selectedToxidrome)}
              disabled={savedStatus[selectedToxidrome.id]}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium transition cursor-pointer shrink-0 ${
                savedStatus[selectedToxidrome.id]
                  ? "bg-emerald-500/10 text-emerald-600 border border-emerald-500/30"
                  : "bg-[var(--surface-hover)] text-[var(--text-primary)] hover:border-[var(--color-accent)]"
              }`}
            >
              {savedStatus[selectedToxidrome.id] ? (
                <CheckCircle2 className="w-4 h-4" />
              ) : (
                <BookmarkPlus className="w-4 h-4" />
              )}
              <span>{savedStatus[selectedToxidrome.id] ? "Saved to Recall" : "Save Toxidrome Card"}</span>
            </button>
          </div>

          {/* Vitals Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 font-mono text-xs">
            <div className="p-3 rounded-xl bg-[var(--surface-hover)] border border-[var(--border-color)] text-center">
              <span className="block text-[10px] text-[var(--text-secondary)] font-sans">Heart Rate</span>
              <span className="font-bold text-[var(--text-primary)]">{selectedToxidrome.vitals.hr}</span>
            </div>
            <div className="p-3 rounded-xl bg-[var(--surface-hover)] border border-[var(--border-color)] text-center">
              <span className="block text-[10px] text-[var(--text-secondary)] font-sans">Blood Pressure</span>
              <span className="font-bold text-[var(--text-primary)]">{selectedToxidrome.vitals.bp}</span>
            </div>
            <div className="p-3 rounded-xl bg-[var(--surface-hover)] border border-[var(--border-color)] text-center">
              <span className="block text-[10px] text-[var(--text-secondary)] font-sans">Respiratory</span>
              <span className="font-bold text-[var(--text-primary)]">{selectedToxidrome.vitals.rr}</span>
            </div>
            <div className="p-3 rounded-xl bg-[var(--surface-hover)] border border-[var(--border-color)] text-center">
              <span className="block text-[10px] text-[var(--text-secondary)] font-sans">Temperature</span>
              <span className="font-bold text-rose-600">{selectedToxidrome.vitals.temp}</span>
            </div>
            <div className="p-3 rounded-xl bg-[var(--surface-hover)] border border-[var(--border-color)] text-center col-span-2 sm:col-span-1">
              <span className="block text-[10px] text-[var(--text-secondary)] font-sans">Pupil Size</span>
              <span className="font-bold text-[var(--color-accent)]">{selectedToxidrome.vitals.pupils}</span>
            </div>
          </div>

          {/* Physical Signs */}
          <div className="space-y-2">
            <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
              Cardinal Physical Signs & Clinical Mnemonics
            </span>
            <div className="space-y-1.5">
              {selectedToxidrome.cardinalSigns.map((sign, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-xl border border-[var(--border-color)] bg-[var(--surface-hover)] text-xs text-[var(--text-primary)] font-serif"
                >
                  {sign}
                </div>
              ))}
            </div>
          </div>

          {/* Specific Antidote Box */}
          <div className="p-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 space-y-1.5">
            <div className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Targeted Antidote & Reversal Protocol</span>
            </div>
            <div className="text-sm font-bold text-[var(--text-primary)] font-mono">
              {selectedToxidrome.primaryAntidote}
            </div>
            <div className="text-xs text-[var(--text-secondary)] font-serif pt-1">
              <strong>Pharmacological Mechanism:</strong> {selectedToxidrome.antidoteMechanism}
            </div>
          </div>

          {/* Toxicologist Examination Pearl */}
          <div className="rounded-xl border border-[var(--color-accent)]/30 bg-[var(--color-accent-soft)]/30 p-4 space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-bold text-[var(--color-accent)] uppercase tracking-wider">
              <Sparkles className="w-4 h-4" />
              <span>Attending Medical Toxicologist Pearl</span>
            </div>
            <p className="text-xs text-[var(--text-primary)] leading-relaxed font-serif">
              {selectedToxidrome.pearl}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
