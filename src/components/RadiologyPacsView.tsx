import React, { useState } from "react";
import {
  Scan,
  ZoomIn,
  ZoomOut,
  Maximize2,
  CheckCircle2,
  BookmarkPlus,
  Sparkles,
  Sliders,
  Eye,
  Info,
  ShieldAlert,
  Search,
} from "lucide-react";

interface PacsCase {
  id: string;
  modality: "CXR" | "CT Head" | "AXR" | "FAST US";
  title: string;
  clinicalScenario: string;
  keyFinding: string;
  imagingDescription: string;
  systematicSigns: string[];
  windowPreset: "lung" | "bone" | "soft_tissue" | "brain";
  invertedPossible: boolean;
  pearl: string;
}

const PACS_CASES: PacsCase[] = [
  {
    id: "rad_1",
    modality: "CXR",
    title: "Tension Pneumothorax with Contralateral Tracheal Shift",
    clinicalScenario: "26-year-old tall male presents with sudden-onset pleuritic right-sided chest pain, acute tachypnea, and hypotension (BP 82/50 mmHg).",
    keyFinding: "Deep sulcus sign, absent visceral pleural line in the right hemithorax, and tracheal deviation to the left.",
    imagingDescription: "Complete collapse of the right lung with a hyperlucent right hemithorax lacking bronchovascular markings. The mediastinum, cardiac silhouette, and trachea are displaced contralaterally towards the left.",
    systematicSigns: [
      "Airway: Marked tracheal deviation to contralateral side",
      "Breathing: Absent lung markings on right; collapsed lung margin visible",
      "Circulation: Compressed superior/inferior vena cava leading to obstructive shock",
      "Diaphragm: Flattened or inverted right hemidiaphragm"
    ],
    windowPreset: "lung",
    invertedPossible: true,
    pearl: "Tension pneumothorax is fundamentally a clinical diagnosis. Never delay needle decompression (2nd intercostal space MCL or 5th ICS anterior axillary line) to obtain imaging if patient is in shock."
  },
  {
    id: "rad_2",
    modality: "CT Head",
    title: "Acute Epidural (Extradural) Hematoma",
    clinicalScenario: "19-year-old cyclist struck by car with temporal impact. Experienced brief loss of consciousness, a 2-hour 'lucid interval', followed by rapid neurological deterioration and right pupillary dilation.",
    keyFinding: "Hyperdense biconvex (lenticular) extra-axial collection limited by cranial sutures.",
    imagingDescription: "Lenticular high-attenuation collection in the right temporoparietal region adjacent to the fractured squamous temporal bone. Does not cross cranial sutures (limited by dural attachments) but may cross venous sinuses.",
    systematicSigns: [
      "Shape: Classic biconvex ('lens-shaped') collection",
      "Suture Restriction: Does not cross cranial sutures (unlike subdural hematoma)",
      "Mass Effect: Uncal herniation with ipsilateral CN III palsy (blown pupil) and contralateral hemiparesis",
      "Vessel Involved: Middle meningeal artery laceration beneath the pterion"
    ],
    windowPreset: "brain",
    invertedPossible: false,
    pearl: "Epidural hematomas arise from middle meningeal artery rupture at the pterion. The 'lucid interval' is classic, and emergent neurosurgical burr hole or craniotomy is life-saving."
  },
  {
    id: "rad_3",
    modality: "AXR",
    title: "Pneumoperitoneum (Rigler's Double Wall Sign)",
    clinicalScenario: "64-year-old female with long-standing NSAID use presents with acute-onset severe generalized peritonitis and board-like abdominal rigidity.",
    keyFinding: "Free air outlining both inner and outer surfaces of the bowel wall (Rigler's sign) and subdiaphragmatic gas crescent.",
    imagingDescription: "On erect abdominal radiograph, crescentic radiolucency is seen under the right hemidiaphragm. On supine view, both the mucosal and serosal borders of the small intestine are sharply visualized due to surrounding free peritoneal gas.",
    systematicSigns: [
      "Subdiaphragmatic Air: Thin sickle-shaped crescent under the right hemidiaphragm",
      "Rigler's Sign: Visualization of both mucosal and serosal bowel walls",
      "Falciform Ligament Sign: Outlining of the falciform ligament by free abdominal gas",
      "Continuous Diaphragm Sign: Gas traversing across the midline under both hemidiaphragms"
    ],
    windowPreset: "soft_tissue",
    invertedPossible: true,
    pearl: "An erect chest radiograph is often more sensitive than an abdominal radiograph for detecting small volumes of free peritoneal air (as little as 1–2 mL)."
  },
  {
    id: "rad_4",
    modality: "FAST US",
    title: "FAST Exam: Hemoperitoneum in Morison's Pouch",
    clinicalScenario: "31-year-old unrestrained driver with blunt abdominal trauma, seatbelt sign, and persistent tachycardia (HR 125 bpm).",
    keyFinding: "Anechoic (jet-black) fluid strip separating the liver parenchyma and right kidney cortex.",
    imagingDescription: "Focused Assessment with Sonography for Trauma (FAST) showing fluid accumulation in the hepatorenal recess (Morison's pouch), the most dependent space of the upper peritoneal cavity in the supine patient.",
    systematicSigns: [
      "Hepatorenal Space: Anechoic strip between liver and right renal capsule",
      "Splenorenal Recess: Assessment of perisplenic space for left-sided injury",
      "Pelvic View: Retrovesical space (males) or Pouch of Douglas (females)",
      "Pericardial Window: Subxiphoid 4-chamber view ruling out hemopericardium"
    ],
    windowPreset: "soft_tissue",
    invertedPossible: false,
    pearl: "A FAST exam requires ~200 mL of free intraperitoneal fluid for detection. A negative FAST in a persistently unstable trauma patient warrants emergent diagnostic peritoneal lavage or exploratory laparotomy."
  }
];

export const RadiologyPacsView: React.FC<{
  onSaveToRecall: (card: {
    front: string;
    back: string;
    clinicalPearl: string;
    highYieldTag: string;
  }) => void;
}> = ({ onSaveToRecall }) => {
  const [selectedCase, setSelectedCase] = useState<PacsCase>(PACS_CASES[0]);
  const [activeWindow, setActiveWindow] = useState<string>(PACS_CASES[0].windowPreset);
  const [inverted, setInverted] = useState(false);
  const [zoomLevel, setZoomLevel] = useState(1);
  const [showChecklist, setShowChecklist] = useState(true);
  const [savedStatus, setSavedStatus] = useState<Record<string, boolean>>({});
  const [searchQuery, setSearchQuery] = useState("");

  const filteredCases = PACS_CASES.filter(
    (c) =>
      c.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.modality.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.keyFinding.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleSaveCard = (c: PacsCase) => {
    onSaveToRecall({
      front: `[Radiology - ${c.modality}] ${c.title}\n\nClinical Scenario: ${c.clinicalScenario}\nWhat are the cardinal imaging findings and systematic signs?`,
      back: `Cardinal Finding: ${c.keyFinding}\n\nDetailed Imaging Signs:\n${c.systematicSigns.join("\n")}`,
      clinicalPearl: c.pearl,
      highYieldTag: "radiology_pacs",
    });
    setSavedStatus((prev) => ({ ...prev, [c.id]: true }));
  };

  return (
    <div className="max-w-7xl mx-auto p-4 md:p-6 space-y-6 animate-fadeIn">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[var(--border-dim)] pb-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--color-accent)] mb-1">
            <Scan className="w-3.5 h-3.5" />
            <span>Diagnostic Imaging & PACS Station</span>
          </div>
          <h1 className="font-display text-xl sm:text-2xl font-semibold text-[var(--text-primary)]">
            Clinical Radiology & PACS Viewer
          </h1>
          <p className="text-sm text-[var(--text-muted)]">
            Interactive radiographic windowing, systematic sign checklists, and board-yield imaging pearls.
          </p>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-2.5 w-4 h-4 text-[var(--text-muted)]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search imaging cases..."
            className="w-full md:w-64 pl-9 pr-3 py-1.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)]"
          />
        </div>
      </div>

      {/* Main PACS Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Case Selector Sidebar */}
        <div className="lg:col-span-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-[var(--text-muted)] tabular-nums">
              Imaging Studies ({filteredCases.length})
            </h3>
            <span className="text-[11px] text-[var(--text-muted)]">DICOM Simulator</span>
          </div>

          <div className="space-y-2">
            {filteredCases.map((c) => {
              const isSelected = selectedCase.id === c.id;
              return (
                <div
                  key={c.id}
                  onClick={() => {
                    setSelectedCase(c);
                    setActiveWindow(c.windowPreset);
                    setInverted(false);
                    setZoomLevel(1);
                  }}
                  className={`p-3.5 rounded-xl border cursor-pointer transition space-y-1.5 ${
                    isSelected
                      ? "border-[var(--color-accent)] bg-[var(--color-accent-soft)]/30"
                      : "border-[var(--border-dim)] bg-[var(--bg-surface)] hover:border-[var(--color-accent)]/50"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
                    <span className="font-mono font-semibold text-[var(--color-accent)]">
                      {c.modality}
                    </span>
                    <span>
                      {c.windowPreset.replace("_", " ")} window
                    </span>
                  </div>
                  <h4 className="text-sm font-semibold text-[var(--text-primary)] line-clamp-1">
                    {c.title}
                  </h4>
                  <p className="text-xs text-[var(--text-muted)] line-clamp-2">
                    {c.clinicalScenario}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Diagnostic PACS Screen & Viewer */}
        <div className="lg:col-span-8 space-y-4">
          {/* Simulated Monitor Screen */}
          <div className="rounded-2xl border border-neutral-800 bg-neutral-950 text-neutral-100 p-5 relative overflow-hidden">
            {/* PACS HUD Overlay Top */}
            <div className="flex items-center justify-between border-b border-neutral-800 pb-3 text-xs font-mono tabular-nums text-neutral-400">
              <div className="flex items-center gap-3">
                <span className="text-emerald-400 font-semibold">{selectedCase.modality}</span>
                <span>WL: 40 / WW: 350</span>
                <span className="hidden sm:inline">Zoom: {Math.round(zoomLevel * 100)}%</span>
              </div>
              <div className="flex items-center gap-2 text-[11px]">
                <span className="text-neutral-400">
                  Study {selectedCase.id.toUpperCase()}
                </span>
                <span className="text-amber-400 font-medium">Simulated</span>
              </div>
            </div>

            {/* PACS Tool Control Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs border-b border-neutral-800/80">
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                <span className="text-[11px] text-neutral-400 mr-1 shrink-0">Preset:</span>
                {(["lung", "bone", "soft_tissue", "brain"] as const).map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => setActiveWindow(w)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-mono transition cursor-pointer whitespace-nowrap shrink-0 capitalize ${
                      activeWindow === w
                        ? "bg-neutral-200 text-neutral-900 font-semibold"
                        : "bg-neutral-900 text-neutral-400 hover:text-neutral-200 border border-neutral-800"
                    }`}
                  >
                    {w.replace("_", " ")}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setInverted(!inverted)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-mono transition cursor-pointer border border-neutral-800 whitespace-nowrap shrink-0 ${
                    inverted ? "bg-amber-400 text-black font-semibold" : "text-neutral-300 hover:bg-neutral-900"
                  }`}
                  title="Invert Grayscale (Bones white vs black)"
                >
                  Invert
                </button>
                <button
                  type="button"
                  onClick={() => setZoomLevel((z) => Math.max(0.8, z - 0.2))}
                  className="p-1.5 rounded-md hover:bg-neutral-900 text-neutral-300 cursor-pointer"
                  title="Zoom Out"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setZoomLevel((z) => Math.min(1.8, z + 0.2))}
                  className="p-1.5 rounded-md hover:bg-neutral-900 text-neutral-300 cursor-pointer"
                  title="Zoom In"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setZoomLevel(1);
                    setInverted(false);
                  }}
                  className="p-1.5 rounded-md hover:bg-neutral-900 text-neutral-300 cursor-pointer"
                  title="Reset View"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Diagnostic Visualization Canvas */}
            <div
              className={`my-4 p-6 rounded-xl border border-neutral-800/80 min-h-[260px] flex flex-col items-center justify-center text-center transition-all duration-300 relative ${
                inverted ? "bg-neutral-100 text-neutral-900" : "bg-neutral-900 text-neutral-100"
              }`}
              style={{
                transform: `scale(${zoomLevel})`,
                transformOrigin: "center center",
              }}
            >
              {/* Radiographic Schematic Representation */}
              <div className="max-w-md space-y-3">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-neutral-800/70 text-[11px] font-mono border border-neutral-700 text-neutral-200">
                  <Eye className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>Window: {activeWindow.replace("_", " ")} · Filter: {inverted ? "Inverted" : "Standard"}</span>
                </div>
                <h3 className="text-base font-semibold font-mono tracking-tight text-emerald-400">
                  [{selectedCase.modality}] {selectedCase.title}
                </h3>
                <p className="text-xs leading-relaxed opacity-90">
                  {selectedCase.imagingDescription}
                </p>
                <div className="p-3 rounded-lg bg-neutral-950/60 border border-neutral-700/60 text-xs font-mono text-left space-y-1">
                  <span className="text-amber-400 font-semibold block text-[11px]">
                    Pathognomonic Finding
                  </span>
                  <span className="text-neutral-200">{selectedCase.keyFinding}</span>
                </div>
              </div>
            </div>

            {/* Case Actions Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-neutral-800 text-xs">
              <div className="text-neutral-300 text-xs leading-relaxed">
                <span className="font-semibold text-neutral-200">Presentation: </span>
                {selectedCase.clinicalScenario}
              </div>
              <button
                type="button"
                onClick={() => handleSaveCard(selectedCase)}
                disabled={savedStatus[selectedCase.id]}
                className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl font-medium transition cursor-pointer whitespace-nowrap shrink-0 ${
                  savedStatus[selectedCase.id]
                    ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                    : "bg-[var(--color-accent)] text-white hover:brightness-110"
                }`}
              >
                {savedStatus[selectedCase.id] ? (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                ) : (
                  <BookmarkPlus className="w-3.5 h-3.5" />
                )}
                <span>{savedStatus[selectedCase.id] ? "Saved to Recall" : "Save to Active Recall"}</span>
              </button>
            </div>
          </div>

          {/* Systematic Sign Checklist */}
          <div className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
                <Sliders className="w-4 h-4 text-[var(--color-accent)] shrink-0" />
                <span>Systematic Imaging Sign Checklist</span>
              </h4>
              <button
                type="button"
                onClick={() => setShowChecklist(!showChecklist)}
                className="text-xs text-[var(--color-accent)] font-medium hover:underline cursor-pointer whitespace-nowrap shrink-0"
              >
                {showChecklist ? "Collapse" : "Expand"}
              </button>
            </div>

            {showChecklist && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {selectedCase.systematicSigns.map((sign, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-xs text-[var(--text-primary)] flex items-start gap-2.5"
                  >
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span className="leading-snug">{sign}</span>
                  </div>
                ))}
              </div>
            )}

            {/* High-Yield Radiologist Pearl */}
            <div className="rounded-xl border border-[var(--color-accent)]/30 bg-[var(--color-accent-soft)]/30 p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--color-accent)]">
                <Sparkles className="w-4 h-4 shrink-0" />
                <span>Attending Radiologist Pearl</span>
              </div>
              <p className="text-xs text-[var(--text-primary)] leading-relaxed">
                {selectedCase.pearl}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
