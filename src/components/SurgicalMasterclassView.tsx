import React, { useState } from "react";
import { Scissors, ShieldCheck, CheckCircle2, Award, BookOpen, Sparkles } from "lucide-react";

interface Technique {
  id: string;
  title: string;
  category: string;
  difficulty: "Beginner" | "Intermediate" | "Advanced";
  steps: string[];
  pearl: string;
}

const TECHNIQUES: Technique[] = [
  {
    id: "tech_1",
    title: "Instrument Square Tie (Two-Handed & One-Handed)",
    category: "Suturing & Knot Tying",
    difficulty: "Beginner",
    steps: [
      "1. Hold needle driver in dominant hand and suture end in non-dominant hand.",
      "2. Wrap suture over needle driver twice for a surgeon's throw (friction lock).",
      "3. Grasp opposite free end and pull tight in opposing direction across the wound axis.",
      "4. Execute subsequent single throws alternating direction to lay down a flat square knot."
    ],
    pearl: "Never pull the knot back and forth across the incision; always lay throws flat by crossing hands."
  },
  {
    id: "tech_2",
    title: "Simple Interrupted Suture Placement",
    category: "Skin Closure",
    difficulty: "Beginner",
    steps: [
      "1. Load needle at 1/3 to 1/2 distance from swage, perpendicular to skin edge.",
      "2. Enter skin at 90-degree angle, pronating wrist to follow needle curve.",
      "3. Take equal bites of tissue in epidermis, dermis, and subcutaneous fat on both wound margins.",
      "4. Tie square knot with tension apposing wound edges without strangulating tissue."
    ],
    pearl: "Evert skin edges slightly ('bottle-nose' appearance) because scars tend to contract and flatten over time."
  },
  {
    id: "tech_3",
    title: "Vertical Mattress Suture (Far-Far, Near-Near)",
    category: "Advanced Wound Closure",
    difficulty: "Advanced",
    steps: [
      "1. Enter wide (far-far) across the wound incision, ~8-10mm from wound edge.",
      "2. Exit on contralateral side symmetrically.",
      "3. Reverse needle direction and take shallow bite (near-near) ~2-3mm from wound edge on both sides.",
      "4. Tie knot securely; provides excellent eversion and deep tension relief in high-tension areas."
    ],
    pearl: "Ideal for scalp lacerations, skin creases, and areas prone to wound inversion."
  }
];

export const SurgicalMasterclassView: React.FC = () => {
  const [selectedTech, setSelectedTech] = useState<Technique>(TECHNIQUES[0]);
  const [completedSteps, setCompletedSteps] = useState<Record<string, boolean>>({});

  const toggleStep = (stepIdx: number) => {
    const key = `${selectedTech.id}_${stepIdx}`;
    setCompletedSteps(prev => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-8 animate-fadeIn">
      {/* Header */}
      <div className="border-b border-[var(--border-color)] pb-6">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium bg-[var(--color-accent-soft)] text-[var(--color-accent)] mb-2">
          <Scissors className="w-3.5 h-3.5" />
          <span>Surgical Skills & Procedures</span>
        </div>
        <h1 className="text-2xl font-bold text-[var(--text-primary)]">Surgical Knot & Instrument Masterclass</h1>
        <p className="text-sm text-[var(--text-secondary)] mt-1">Master fundamental surgical techniques, suture placement, and knot tying for clinical rotations.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Techniques List */}
        <div className="space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">Techniques & Procedures</h3>
          {TECHNIQUES.map(tech => (
            <div
              key={tech.id}
              onClick={() => setSelectedTech(tech)}
              className={`p-4 rounded-2xl border cursor-pointer transition space-y-2 ${
                selectedTech.id === tech.id
                  ? "border-[var(--color-accent)] bg-[var(--color-accent-soft)]/30 shadow-sm"
                  : "border-[var(--border-color)] bg-[var(--surface-color)] hover:border-[var(--color-accent)]/50"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold px-2 py-0.5 rounded bg-[var(--surface-hover)] text-[var(--text-primary)]">
                  {tech.difficulty}
                </span>
                <span className="text-xs text-[var(--text-secondary)]">{tech.category}</span>
              </div>
              <h4 className="font-bold text-sm text-[var(--text-primary)]">{tech.title}</h4>
            </div>
          ))}
        </div>

        {/* Selected Technique Detail */}
        <div className="lg:col-span-2 rounded-2xl border border-[var(--border-color)] bg-[var(--surface-color)] p-6 shadow-sm space-y-6">
          <div className="flex items-center justify-between border-b border-[var(--border-color)] pb-4">
            <div>
              <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-[var(--color-accent-soft)] text-[var(--color-accent)]">
                {selectedTech.category}
              </span>
              <h2 className="text-xl font-bold text-[var(--text-primary)] mt-1">{selectedTech.title}</h2>
            </div>
            <span className="text-xs font-mono font-semibold px-3 py-1 rounded-xl bg-[var(--surface-hover)] text-[var(--text-primary)]">
              {selectedTech.difficulty}
            </span>
          </div>

          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">Procedural Steps & Checklist</h3>
            <div className="space-y-2.5">
              {selectedTech.steps.map((step, idx) => {
                const isChecked = completedSteps[`${selectedTech.id}_${idx}`];
                return (
                  <div
                    key={idx}
                    onClick={() => toggleStep(idx)}
                    className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition ${
                      isChecked
                        ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200"
                        : "border-[var(--border-color)] bg-[var(--surface-hover)] text-[var(--text-primary)] hover:border-[var(--color-accent)]"
                    }`}
                  >
                    <CheckCircle2 className={`w-5 h-5 shrink-0 mt-0.5 ${isChecked ? "text-emerald-600" : "text-[var(--text-secondary)]"}`} />
                    <span className="text-sm font-medium leading-relaxed">{step}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-xl border border-[var(--color-accent)]/30 bg-[var(--color-accent-soft)]/40 p-4 space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-[var(--color-accent)] uppercase tracking-wider">
              <Sparkles className="w-4 h-4" />
              <span>Attending Surgeon Pearl</span>
            </div>
            <p className="text-sm text-[var(--text-primary)] font-serif leading-relaxed">{selectedTech.pearl}</p>
          </div>
        </div>
      </div>
    </div>
  );
};
