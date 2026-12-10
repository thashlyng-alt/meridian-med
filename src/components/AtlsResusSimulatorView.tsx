import React, { useState } from "react";
import { ShieldAlert, Activity, CheckCircle2, AlertTriangle, RefreshCw, Zap } from "lucide-react";

interface TraumaCase {
  id: string;
  title: string;
  scenario: string;
  vitals: { hr: string; bp: string; spo2: string; gcs: string };
  priorityStep: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  pearl: string;
}

const TRAUMA_CASES: TraumaCase[] = [
  {
    id: "atls_1",
    title: "Blunt Chest Trauma with Tracheal Deviation",
    scenario: "A 32-year-old male involved in a high-speed motor vehicle collision presents to the trauma bay in severe respiratory distress. Vital signs: HR 135 bpm, BP 80/50 mmHg, SpO2 82% on room air, GCS 14. Physical exam reveals absent breath sounds on the left hemithorax, JVD, and tracheal deviation to the right.",
    vitals: { hr: "135 bpm", bp: "80/50 mmHg", spo2: "82%", gcs: "14" },
    priorityStep: "Airway & Breathing (ABCDE): Tension Pneumothorax",
    options: [
      "A) Immediate endotracheal intubation and mechanical ventilation",
      "B) Immediate needle decompression of the left 2nd intercostal space at mid-clavicular line followed by chest tube insertion",
      "C) Urgent CT scan of the chest and abdomen",
      "D) Administer 2L normal saline rapid IV bolus"
    ],
    correctIndex: 1,
    explanation: "This patient has classic signs of a life-threatening Tension Pneumothorax causing obstructive shock (hypotension, tracheal deviation, absent breath sounds). Immediate needle decompression (or finger thoracostomy) relieves the intrapleural pressure before chest tube insertion. Do not wait for chest X-ray.",
    pearl: "Tension pneumothorax is a clinical diagnosis. Immediate needle decompression is lifesaving and must precede diagnostic imaging."
  },
  {
    id: "atls_2",
    title: "Hemorrhagic Shock in Penetrating Abdominal Trauma",
    scenario: "A 24-year-old female presents with a stab wound to the left upper quadrant. She is confused, pale, and diaphoretic. HR 145 bpm, BP 75/40 mmHg, SpO2 96%, GCS 13.",
    vitals: { hr: "145 bpm", bp: "75/40 mmHg", spo2: "96%", gcs: "13" },
    priorityStep: "Circulation & Hemorrhage Control: Class IV Shock",
    options: [
      "A) Massive Transfusion Protocol (MTP) with 1:1:1 packed red cells, fresh frozen plasma, and platelets; urgent surgical exploration",
      "B) 3 Liters of normal saline rapid crystalloid infusion",
      "C) Diagnostic peritoneal lavage (DPL) in trauma bay",
      "D) Oral analgesics and observation"
    ],
    correctIndex: 0,
    explanation: "Class IV hemorrhagic shock (>40% blood volume loss) requires immediate activation of the Massive Transfusion Protocol (MTP) with blood products (1:1:1 ratio) rather than large-volume crystalloid resuscitation, which worsens coagulopathy and hypothermia.",
    pearl: "Avoid aggressive crystalloid resuscitation in trauma. Damage control resuscitation prioritizes blood products and early surgical hemostasis."
  }
];

export const AtlsResusSimulatorView: React.FC = () => {
  const [cases] = useState<TraumaCase[]>(TRAUMA_CASES);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});

  const handleSelect = (caseId: string, optIdx: number) => {
    setSelectedAnswers(prev => ({ ...prev, [caseId]: optIdx }));
    setRevealed(prev => ({ ...prev, [caseId]: true }));
  };

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-8 animate-fadeIn">
      {/* Header */}
      <div className="border-b border-[var(--border-color)] pb-6">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium bg-rose-500/10 text-rose-600 mb-2">
          <ShieldAlert className="w-3.5 h-3.5" />
          <span>Emergency & Trauma Life Support</span>
        </div>
        <h1 className="text-2xl font-bold text-[var(--text-primary)]">ATLS ABCDE Resuscitation Simulator</h1>
        <p className="text-sm text-[var(--text-secondary)] mt-1">Manage critical trauma scenarios, prioritize ABCDE resuscitation, and master advanced trauma life support protocols.</p>
      </div>

      <div className="space-y-6">
        {cases.map((c, idx) => {
          const userAns = selectedAnswers[c.id];
          const isRev = revealed[c.id];

          return (
            <div key={c.id} className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-color)] p-6 shadow-sm space-y-5">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[var(--border-color)] pb-4">
                <div>
                  <span className="px-2.5 py-0.5 rounded-md text-xs font-semibold bg-[var(--color-accent-soft)] text-[var(--color-accent)]">
                    Trauma Case #{idx + 1}
                  </span>
                  <h3 className="text-lg font-bold text-[var(--text-primary)] mt-1">{c.title}</h3>
                </div>
                {/* Vitals badge */}
                <div className="grid grid-cols-4 gap-2 font-mono text-xs">
                  <div className="p-2 rounded-lg bg-[var(--surface-hover)] border border-[var(--border-color)] text-center">
                    <span className="block text-[var(--text-secondary)]">HR</span>
                    <span className="font-bold text-rose-600">{c.vitals.hr}</span>
                  </div>
                  <div className="p-2 rounded-lg bg-[var(--surface-hover)] border border-[var(--border-color)] text-center">
                    <span className="block text-[var(--text-secondary)]">BP</span>
                    <span className="font-bold text-rose-600">{c.vitals.bp}</span>
                  </div>
                  <div className="p-2 rounded-lg bg-[var(--surface-hover)] border border-[var(--border-color)] text-center">
                    <span className="block text-[var(--text-secondary)]">SpO2</span>
                    <span className="font-bold text-amber-600">{c.vitals.spo2}</span>
                  </div>
                  <div className="p-2 rounded-lg bg-[var(--surface-hover)] border border-[var(--border-color)] text-center">
                    <span className="block text-[var(--text-secondary)]">GCS</span>
                    <span className="font-bold text-[var(--text-primary)]">{c.vitals.gcs}</span>
                  </div>
                </div>
              </div>

              <p className="text-base text-[var(--text-primary)] font-serif leading-relaxed">{c.scenario}</p>

              <div className="space-y-2.5">
                {c.options.map((opt, optIdx) => {
                  let btnStyle = "border-[var(--border-color)] bg-[var(--surface-hover)] text-[var(--text-primary)]";
                  if (isRev) {
                    if (optIdx === c.correctIndex) {
                      btnStyle = "border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-semibold";
                    } else if (userAns === optIdx) {
                      btnStyle = "border-rose-500 bg-rose-500/10 text-rose-700 dark:text-rose-300 font-semibold";
                    }
                  } else if (userAns === optIdx) {
                    btnStyle = "border-[var(--color-accent)] bg-[var(--color-accent-soft)] text-[var(--color-accent)]";
                  }

                  return (
                    <button
                      key={optIdx}
                      type="button"
                      onClick={() => handleSelect(c.id, optIdx)}
                      className={`w-full text-left px-4 py-3 rounded-xl border text-sm transition cursor-pointer flex items-center justify-between ${btnStyle}`}
                    >
                      <span>{opt}</span>
                      {isRev && optIdx === c.correctIndex && (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 ml-2" />
                      )}
                    </button>
                  );
                })}
              </div>

              {isRev && (
                <div className="rounded-xl border border-[var(--color-accent)]/30 bg-[var(--color-accent-soft)]/40 p-4 space-y-3 mt-4 animate-fadeIn">
                  <div className="flex items-center gap-2 text-xs font-bold text-[var(--color-accent)] uppercase tracking-wider">
                    <Activity className="w-4 h-4" />
                    <span>ATLS Protocol Rationale & Pearl</span>
                  </div>
                  <p className="text-sm text-[var(--text-primary)] leading-relaxed">{c.explanation}</p>
                  <div className="pt-2 border-t border-[var(--color-accent)]/20 text-xs font-medium text-[var(--text-secondary)]">
                    <span className="font-bold text-[var(--color-accent)]">Trauma Pearl:</span> {c.pearl}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
