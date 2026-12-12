import React, { useState } from "react";
import { Activity, CheckCircle2, BookmarkPlus, ShieldAlert, Sparkles, Heart } from "lucide-react";

interface EcgRhythm {
  id: string;
  title: string;
  rate: string;
  rhythm: string;
  pWaves: string;
  prInterval: string;
  qrsComplex: string;
  interpretation: string;
  pearl: string;
}

const ECG_DATABASE: EcgRhythm[] = [
  {
    id: "ecg_1",
    title: "Acute Anterior ST-Elevation Myocardial Infarction (STEMI)",
    rate: "88 bpm",
    rhythm: "Regular",
    pWaves: "Present, normal sinus",
    prInterval: "Normal (0.16s)",
    qrsComplex: "Wide (>0.12s) with ST-segment elevation in V1–V4 and reciprocal depression in II, III, aVF",
    interpretation: "Acute occlusion of the Left Anterior Descending (LAD) coronary artery leading to transmural myocardial ischemia/infarction of the anterior wall.",
    pearl: "Reciprocal ST depression in inferior leads (II, III, aVF) strongly supports anterior STEMI. Urgent primary PCI or thrombolysis is required."
  },
  {
    id: "ecg_2",
    title: "Atrial Fibrillation with Rapid Ventricular Response (RVR)",
    rate: "142 bpm (irregularly irregular)",
    rhythm: "Grossly irregular",
    pWaves: "Absent (replaced by erratic fibrillatory baseline waves)",
    prInterval: "Not measurable",
    qrsComplex: "Narrow (<0.10s)",
    interpretation: "Atrial Fibrillation with RVR. Chaotic atrial electrical activity resulting in irregular ventricular filling and risk of thromboembolism.",
    pearl: "Look for the classic 'irregularly irregular' rhythm with no discrete P waves. Rate control (beta-blockers or rate-lowering calcium channel blockers) and anticoagulation assessment are key."
  },
  {
    id: "ecg_3",
    title: "Third-Degree (Complete) Atrioventricular Block",
    rate: "38 bpm (junctional escape)",
    rhythm: "Regular P waves and regular QRS, but completely dissociated",
    pWaves: "Present and regular (rate ~85 bpm), marching through QRS complexes",
    prInterval: "Variable / None (AV dissociation)",
    qrsComplex: "Wide or narrow depending on escape pacemaker site",
    interpretation: "Complete electrical block between atria and ventricles. Atria and ventricles beat independently.",
    pearl: "Look for P waves bearing no fixed relationship to QRS complexes ('P waves walking through QRS'). Requires emergent transcutaneous or transvenous pacing."
  }
];

export const EcgLabView: React.FC<{
  onSaveToRecall: (card: { front: string; back: string; clinicalPearl: string; highYieldTag: string }) => void;
}> = ({ onSaveToRecall }) => {
  const [selectedEcg, setSelectedEcg] = useState<EcgRhythm>(ECG_DATABASE[0]);
  const [savedStatus, setSavedStatus] = useState<Record<string, boolean>>({});

  const handleSaveCard = (ecg: EcgRhythm) => {
    onSaveToRecall({
      front: `[ECG Interpretation] Identify the rhythm and key diagnostic criteria: Rate: ${ecg.rate}, Rhythm: ${ecg.rhythm}, QRS: ${ecg.qrsComplex}`,
      back: `Diagnosis: ${ecg.title}\n\nInterpretation: ${ecg.interpretation}\n\nKey Criteria: Rate (${ecg.rate}), Rhythm (${ecg.rhythm}), P waves (${ecg.pWaves})`,
      clinicalPearl: ecg.pearl,
      highYieldTag: "ecg_interpretation",
    });
    setSavedStatus(prev => ({ ...prev, [ecg.id]: true }));
  };

  return (
    <div className="max-w-6xl mx-auto p-4 md:p-6 space-y-6 animate-fadeIn">
      {/* Header */}
      <div className="border-b border-[var(--border-dim)] pb-4">
        <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--color-accent)] mb-1">
          <Heart className="w-3.5 h-3.5" />
          <span>Cardiology Diagnostics</span>
        </div>
        <h1 className="font-display text-xl sm:text-2xl font-semibold text-[var(--text-primary)]">ECG Interpretation & Rhythm Lab</h1>
        <p className="text-sm text-[var(--text-muted)] mt-1">Master electrocardiogram waveforms, ST changes, arrhythmias, and conduction blocks for clinical exams.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* List */}
        <div className="space-y-3">
          <h3 className="text-xs font-semibold text-[var(--text-muted)]">Cardiac Rhythms & Pathologies</h3>
          {ECG_DATABASE.map(ecg => (
            <div
              key={ecg.id}
              onClick={() => setSelectedEcg(ecg)}
              className={`p-3.5 rounded-xl border cursor-pointer transition space-y-1.5 ${
                selectedEcg.id === ecg.id
                  ? "border-[var(--color-accent)] bg-[var(--color-accent-soft)]/30"
                  : "border-[var(--border-dim)] bg-[var(--bg-surface)] hover:border-[var(--color-accent)]/50"
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                <span className="font-mono font-semibold text-[var(--color-accent)] tabular-nums">
                  {ecg.rate}
                </span>
                <span className="truncate">{ecg.rhythm}</span>
              </div>
              <h4 className="font-semibold text-sm text-[var(--text-primary)]">{ecg.title}</h4>
            </div>
          ))}
        </div>

        {/* Detail */}
        <div className="lg:col-span-2 rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-5 sm:p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--border-dim)] pb-4">
            <div>
              <h2 className="text-xl font-semibold text-[var(--text-primary)]">{selectedEcg.title}</h2>
              <p className="text-xs font-medium text-[var(--text-muted)] mt-1">Systematic ECG Analysis</p>
            </div>
            <button
              type="button"
              onClick={() => handleSaveCard(selectedEcg)}
              disabled={savedStatus[selectedEcg.id]}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium transition cursor-pointer whitespace-nowrap shrink-0 border ${
                savedStatus[selectedEcg.id]
                  ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                  : "bg-[var(--bg-elevated)] border-[var(--border-dim)] text-[var(--text-primary)] hover:border-[var(--color-accent)]"
              }`}
            >
              {savedStatus[selectedEcg.id] ? <CheckCircle2 className="w-4 h-4" /> : <BookmarkPlus className="w-4 h-4" />}
              <span>{savedStatus[selectedEcg.id] ? "Saved to Recall" : "Save ECG Flashcard"}</span>
            </button>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 font-mono tabular-nums text-xs">
            <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] text-center">
              <span className="block text-[11px] text-[var(--text-muted)] font-sans">Heart Rate</span>
              <span className="font-semibold text-[var(--text-primary)] text-sm">{selectedEcg.rate}</span>
            </div>
            <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] text-center">
              <span className="block text-[11px] text-[var(--text-muted)] font-sans">Rhythm</span>
              <span className="font-semibold text-[var(--text-primary)] text-sm">{selectedEcg.rhythm}</span>
            </div>
            <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] text-center">
              <span className="block text-[11px] text-[var(--text-muted)] font-sans">P Waves</span>
              <span className="font-semibold text-[var(--text-primary)] text-sm">{selectedEcg.pWaves}</span>
            </div>
            <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] text-center">
              <span className="block text-[11px] text-[var(--text-muted)] font-sans">QRS Complex</span>
              <span className="font-semibold text-[var(--text-primary)] text-sm">{selectedEcg.qrsComplex.slice(0, 16)}...</span>
            </div>
          </div>

          <div className="space-y-2">
            <h3 className="text-xs font-semibold text-[var(--text-muted)]">Detailed Interpretation</h3>
            <p className="text-sm text-[var(--text-primary)] leading-relaxed">{selectedEcg.interpretation}</p>
          </div>

          <div className="rounded-xl border border-[var(--color-accent)]/30 bg-[var(--color-accent-soft)]/30 p-4 space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--color-accent)]">
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>High-Yield ECG Pearl</span>
            </div>
            <p className="text-sm text-[var(--text-primary)] leading-relaxed">{selectedEcg.pearl}</p>
          </div>
        </div>
      </div>
    </div>
  );
};
