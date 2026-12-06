import React, { useState } from "react";
import { Scan, Eye, Sliders, CheckCircle2, AlertTriangle, Sparkles, BookOpen, ChevronRight } from "lucide-react";

interface RadiologyCase {
  id: string;
  title: string;
  modality: "Chest X-Ray" | "Brain CT" | "Abdominal CT" | "Musculoskeletal X-Ray";
  clinicalHistory: string;
  findings: string[];
  impression: string;
  attendingPearl: string;
  windowLevel: string;
}

const RADIOLOGY_CASES: RadiologyCase[] = [
  {
    id: "rad-1",
    title: "Tension Pneumothorax vs Simple Pneumothorax",
    modality: "Chest X-Ray",
    clinicalHistory: "24-year-old male presents with acute onset sharp right-sided pleuritic chest pain and sudden dyspnea following heavy weightlifting.",
    findings: [
      "Visceral pleural line visible with complete absence of lung markings peripheral to this line in the right hemithorax.",
      "Shift of the mediastinum and trachea to the contralateral (left) side (indicates tension physiology).",
      "Deep sulcus sign in supine view."
    ],
    impression: "Right-angled tension pneumothorax requiring immediate needle decompression followed by chest tube insertion.",
    attendingPearl: "Tension pneumothorax is a clinical emergency diagnosed by hemodynamic instability and tracheal deviation. Do not wait for X-Ray confirmation if vital signs are crashing.",
    windowLevel: "Lung Window (WL: -600, WW: 1500)"
  },
  {
    id: "rad-2",
    title: "Acute Subdural Hematoma (SDH)",
    modality: "Brain CT",
    clinicalHistory: "68-year-old female on warfarin presents with progressive confusion and lethargy 3 days after a mechanical fall.",
    findings: [
      "Crescent-shaped (sickle-shaped) extra-axial hyperdensity along the right cerebral convexity.",
      "Crosses cranial suture lines (unlike epidural hematoma).",
      "Mass effect with midline shift to the left and effacement of the right lateral ventricle."
    ],
    impression: "Acute-on-chronic right subdural hematoma with significant mass effect.",
    attendingPearl: "Subdural hematomas result from shearing of bridging veins. Elderly patients and anticoagulated patients are at exceptionally high risk even after minor trauma.",
    windowLevel: "Brain Window (WL: 40, WW: 80)"
  },
  {
    id: "rad-3",
    title: "Acute Appendicitis with Appendicolith",
    modality: "Abdominal CT",
    clinicalHistory: "19-year-old male presents with periumbilical pain migrating to McBurney's point, low-grade fever, and focal peritoneal signs.",
    findings: [
      "Dilated, fluid-filled tubular appendix measuring >8mm in outer-to-outer diameter.",
      "Prominent surrounding periappendiceal fat stranding and inflammatory edema.",
      "Calcified appendicolith visualized at the base of the appendix."
    ],
    impression: "Acute acute appendicitis with appendicolith and localized periappendiceal inflammation.",
    attendingPearl: "An appendicolith on CT significantly increases the risk of perforation and failure of non-operative antibiotic management.",
    windowLevel: "Abdomen Soft Tissue (WL: 50, WW: 400)"
  },
  {
    id: "rad-4",
    title: "Posterior Shoulder Dislocation",
    modality: "Musculoskeletal X-Ray",
    clinicalHistory: "32-year-old male presents after a generalized tonic-clonic seizure with inability to externally rotate his right shoulder.",
    findings: [
      "'Lightbulb sign' on AP projection due to internal rotation and fixed humeral head.",
      "'Trough line' or reverse Hill-Sachs lesion representing impaction fracture of anterior humeral head.",
      "Widened glenohumeral joint space (>6mm - 'rim sign')."
    ],
    impression: "Posterior glenohumeral shoulder dislocation (often missed on standard AP views without axillary or Y-view).",
    attendingPearl: "Always obtain an axillary or scapular Y-view when evaluating shoulder trauma. Posterior dislocations are classically associated with seizures, electric shock, and electroconvulsive therapy.",
    windowLevel: "Bone Window (WL: 300, WW: 1500)"
  }
];

export const RadiologyViewer: React.FC = () => {
  const [selectedCaseId, setSelectedCaseId] = useState<string>(RADIOLOGY_CASES[0].id);
  const [contrastInverted, setContrastInverted] = useState<boolean>(false);
  const [annotationsVisible, setAnnotationsVisible] = useState<boolean>(true);
  const [savedToast, setSavedToast] = useState<boolean>(false);

  const selectedCase = RADIOLOGY_CASES.find((c) => c.id === selectedCaseId) || RADIOLOGY_CASES[0];

  const handleSaveToRecall = () => {
    try {
      const raw = localStorage.getItem("meridian_med_decks_v2");
      let decks = raw ? JSON.parse(raw) : [];
      let targetDeck = decks.find((d: any) => d.title === "Radiology & Diagnostic Imaging High-Yield");
      const front = `Radiology Case (${selectedCase.modality}): ${selectedCase.title}`;
      const back = `Impression: ${selectedCase.impression}\n\nKey Findings: ${selectedCase.findings.join("; ")}`;
      const pearl = selectedCase.attendingPearl;

      const newCard = {
        id: `card-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        front,
        back,
        clinicalPearl: pearl,
        highYieldTag: "Radiology High-Yield",
        intervalDays: 1,
        easeFactor: 2.5,
        reviews: 0,
        nextReviewAt: Date.now(),
      };
      if (targetDeck) {
        targetDeck.cards.push(newCard);
      } else {
        decks.unshift({
          id: `deck-${Date.now()}`,
          title: "Radiology & Diagnostic Imaging High-Yield",
          specialty: "Radiology & Diagnostics",
          cards: [newCard],
        });
      }
      localStorage.setItem("meridian_med_decks_v2", JSON.stringify(decks));
      setSavedToast(true);
      setTimeout(() => setSavedToast(false), 3500);
    } catch {
      // ignore
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-8">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-blue-950 via-slate-900 to-indigo-950 text-white rounded-2xl p-8 shadow-xl border border-blue-800/30 relative">
        {savedToast && (
          <div className="absolute top-4 right-4 bg-emerald-600 text-white px-4 py-2 rounded-xl text-xs font-bold shadow-lg animate-in fade-in flex items-center gap-2">
            <Sparkles className="w-4 h-4" /> Added to Active Recall Spaced Repetition Deck!
          </div>
        )}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-blue-400 text-xs font-semibold tracking-wider uppercase">
              <Scan className="w-4 h-4" /> DICOM PACS & Clinical Radiology Lab
            </div>
            <h1 className="text-3xl font-bold tracking-tight">Radiology & Imaging Case Viewer</h1>
            <p className="text-slate-300 max-w-2xl text-sm leading-relaxed">
              Examine high-yield radiological case studies with simulated contrast windowing, anatomical landmark annotations, and attending diagnostic pearls.
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Case List Sidebar */}
        <div className="lg:col-span-4 space-y-4">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Radiology Cases</h2>
          <div className="space-y-2">
            {RADIOLOGY_CASES.map((c) => {
              const isSelected = c.id === selectedCaseId;
              return (
                <button
                  key={c.id}
                  onClick={() => setSelectedCaseId(c.id)}
                  className={`w-full text-left p-4 rounded-xl border transition-all flex items-center justify-between ${
                    isSelected
                      ? "border-blue-600 bg-blue-50/50 dark:bg-blue-950/20 shadow-sm"
                      : "border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-white dark:bg-slate-900"
                  }`}
                >
                  <div className="space-y-1">
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300">
                      {c.modality}
                    </span>
                    <h3 className="font-semibold text-slate-900 dark:text-white text-sm mt-1">{c.title}</h3>
                  </div>
                  <ChevronRight className={`w-4 h-4 text-slate-400 transition-transform ${isSelected ? "translate-x-1 text-blue-600" : ""}`} />
                </button>
              );
            })}
          </div>
        </div>

        {/* Main Viewer Area */}
        <div className="lg:col-span-8 space-y-6">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-6 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
              <div>
                <span className="text-xs font-semibold text-blue-600 dark:text-blue-400 uppercase tracking-wider">{selectedCase.modality}</span>
                <h2 className="text-2xl font-bold text-slate-900 dark:text-white mt-0.5">{selectedCase.title}</h2>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setContrastInverted(!contrastInverted)}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors flex items-center gap-1.5"
                >
                  <Sliders className="w-3.5 h-3.5" /> {contrastInverted ? "Inverted Contrast" : "Standard Contrast"}
                </button>
                <button
                  onClick={() => setAnnotationsVisible(!annotationsVisible)}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors flex items-center gap-1.5"
                >
                  <Eye className="w-3.5 h-3.5" /> {annotationsVisible ? "Hide Overlays" : "Show Overlays"}
                </button>
                <button
                  onClick={handleSaveToRecall}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white transition-colors flex items-center gap-1.5 shadow-sm"
                >
                  <Sparkles className="w-3.5 h-3.5" /> Save Recall
                </button>
              </div>
            </div>

            {/* Simulated PACS Viewer Canvas */}
            <div className={`rounded-xl p-8 text-center space-y-4 border transition-all relative overflow-hidden shadow-inner ${
              contrastInverted ? "bg-white text-slate-900 border-slate-300" : "bg-slate-950 text-emerald-400 border-slate-800"
            }`}>
              <div className="flex items-center justify-between text-xs opacity-75 font-mono border-b pb-2">
                <span>PATIENT ID: MERIDIAN-MED-DICOM · {selectedCase.windowLevel}</span>
                <span className="animate-pulse">● PACS CONNECTED</span>
              </div>

              <div className="py-16 space-y-3">
                <Scan className={`w-16 h-16 mx-auto opacity-80 ${contrastInverted ? "text-blue-600" : "text-blue-400"}`} />
                <div className="text-base font-bold">{selectedCase.modality} Study Preview</div>
                <p className="text-xs max-w-md mx-auto opacity-80">
                  {annotationsVisible ? selectedCase.impression : "Annotations hidden for self-assessment mode."}
                </p>
              </div>
            </div>

            {/* Clinical History */}
            <div className="space-y-2">
              <h3 className="text-xs font-semibold uppercase text-slate-500 dark:text-slate-400 tracking-wider">Clinical Vignette</h3>
              <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed bg-slate-50 dark:bg-slate-800/50 p-4 rounded-xl border border-slate-200 dark:border-slate-700">{selectedCase.clinicalHistory}</p>
            </div>

            {/* Findings & Impression */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-blue-600" /> Radiological Findings
                </h3>
                <ul className="space-y-2">
                  {selectedCase.findings.map((f, idx) => (
                    <li key={idx} className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-300">
                      <span className="w-1.5 h-1.5 rounded-full bg-blue-600 mt-2 shrink-0" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-emerald-600" /> Attending Pearl
                </h3>
                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed bg-emerald-50/50 dark:bg-emerald-950/20 p-4 rounded-xl border border-emerald-100 dark:border-emerald-900/30">
                  {selectedCase.attendingPearl}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
