import React, { useEffect, useRef } from "react";
import {
  Activity,
  ArrowLeft,
  Brain,
  Heart,
  RotateCw,
  Sparkles,
  Wind,
} from "lucide-react";

export type OrganStudioId = "heart" | "brain" | "lungs" | "kidneys";
export type OrganStudioTab = "explore" | "physiology";

interface OrganStudioPanelProps {
  activeOrgan: OrganStudioId;
  onSelectOrgan: (org: OrganStudioId) => void;
  tab: OrganStudioTab;
  onSelectTab: (tab: OrganStudioTab) => void;
  autoRotate: boolean;
  onToggleAutoRotate: () => void;
  heartRateBpm: number;
  onSetHeartRateBpm: (bpm: number) => void;
  breathingBpm: number;
  onSetBreathingBpm: (bpm: number) => void;
  gfrRate: number;
  onSetGfrRate: (gfr: number) => void;
  cerebralMap: number;
  onSetCerebralMap: (map: number) => void;
  brainDeepVessels: boolean;
  onToggleBrainDeepVessels: () => void;
  onFocusSubPart: (query: string) => void;
  onClose: () => void;
  onAskStudyBuddy: (topic: string, sub: string, notes: string) => void;
}

const SUB_PARTS: Record<OrganStudioId, Array<{ label: string; query: string }>> = {
  heart: [
    { label: "Left Ventricle", query: "heart" },
    { label: "Right Atrium", query: "atrium" },
    { label: "Aorta", query: "aorta" },
    { label: "Coronary Vessels", query: "coronary" },
  ],
  brain: [
    { label: "Cortical Surface", query: "cerebrum" },
    { label: "Cerebellum & Brainstem", query: "cerebellum" },
    { label: "Circle of Willis", query: "circle_of_willis" },
  ],
  lungs: [
    { label: "Right Lung", query: "right lung" },
    { label: "Left Lung", query: "left lung" },
    { label: "Trachea & Bronchi", query: "trachea" },
  ],
  kidneys: [
    { label: "Left Kidney", query: "left kidney" },
    { label: "Right Kidney", query: "right kidney" },
    { label: "Renal Vessels & Ureters", query: "ureter" },
  ],
};

export const OrganStudioPanel: React.FC<OrganStudioPanelProps> = ({
  activeOrgan,
  onSelectOrgan,
  tab,
  onSelectTab,
  autoRotate,
  onToggleAutoRotate,
  heartRateBpm,
  onSetHeartRateBpm,
  breathingBpm,
  onSetBreathingBpm,
  gfrRate,
  onSetGfrRate,
  cerebralMap,
  onSetCerebralMap,
  brainDeepVessels,
  onToggleBrainDeepVessels,
  onFocusSubPart,
  onClose,
  onAskStudyBuddy,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Animate live ECG / Lung / GFR / Cerebral Perfusion waveforms
  useEffect(() => {
    if (tab !== "physiology") return;
    let animId = 0;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const startMs = performance.now();

    const renderWaveform = (now: number) => {
      const elapsedSec = (now - startMs) / 1000;
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      // Subtle clinical grid lines
      ctx.strokeStyle = "rgba(148, 163, 184, 0.14)";
      ctx.lineWidth = 1;
      for (let gx = 0; gx < w; gx += 32) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, h);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(0, h * 0.58);
      ctx.lineTo(w, h * 0.58);
      ctx.stroke();

      ctx.strokeStyle =
        activeOrgan === "heart"
          ? "#f43f5e"
          : activeOrgan === "lungs"
          ? "#06b6d4"
          : activeOrgan === "kidneys"
          ? "#10b981"
          : "#8b5cf6";
      ctx.lineWidth = 2.2;
      ctx.beginPath();

      for (let x = 0; x < w; x++) {
        const u = x / w;
        let y = h * 0.58;

        if (activeOrgan === "heart") {
          const cyclesPerSec = heartRateBpm / 60;
          const phase = ((u * 2.2 + elapsedSec * cyclesPerSec) % 1 + 1) % 1;
          if (phase > 0.12 && phase < 0.2) {
            y -= Math.sin(((phase - 0.12) / 0.08) * Math.PI) * 9;
          } else if (phase >= 0.25 && phase < 0.29) {
            y += Math.sin(((phase - 0.25) / 0.04) * Math.PI) * 7;
          } else if (phase >= 0.29 && phase < 0.34) {
            y -= Math.sin(((phase - 0.29) / 0.05) * Math.PI) * 34;
          } else if (phase >= 0.34 && phase < 0.39) {
            y += Math.sin(((phase - 0.34) / 0.05) * Math.PI) * 11;
          } else if (phase >= 0.52 && phase < 0.68) {
            y -= Math.sin(((phase - 0.52) / 0.16) * Math.PI) * 13;
          }
        } else if (activeOrgan === "lungs") {
          const cyclesPerSec = breathingBpm / 60;
          const phase = ((u * 1.6 + elapsedSec * cyclesPerSec) % 1 + 1) % 1;
          const tidal =
            phase < 0.42
              ? 0.5 - 0.5 * Math.cos((phase / 0.42) * Math.PI)
              : 0.5 + 0.5 * Math.cos(((phase - 0.42) / 0.58) * Math.PI);
          y = h * 0.78 - tidal * (h * 0.56);
        } else if (activeOrgan === "kidneys") {
          const amp = 8 + ((gfrRate - 30) / 90) * 16;
          const ph = u * Math.PI * 6 + elapsedSec * 3.8;
          y -= Math.sin(ph) * amp + Math.sin(ph * 2 - 0.6) * (amp * 0.28);
        } else {
          const amp = 7 + ((cerebralMap - 70) / 30) * 10;
          const ph = u * Math.PI * 8 + elapsedSec * 4.5;
          y -= Math.sin(ph) * amp + Math.cos(ph * 2.4) * (amp * 0.35);
        }

        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      animId = requestAnimationFrame(renderWaveform);
    };

    animId = requestAnimationFrame(renderWaveform);
    return () => cancelAnimationFrame(animId);
  }, [tab, activeOrgan, heartRateBpm, breathingBpm, gfrRate, cerebralMap]);

  return (
    <div className="w-full sm:w-[355px] max-w-full rounded-2xl border border-[var(--border-bright)] bg-[var(--bg-surface)]/95 shadow-xl p-3.5 space-y-3 max-h-[70vh] overflow-y-auto">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-[var(--border-dim)] pb-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[11px] font-semibold text-[var(--text-primary)] hover:border-[var(--color-accent)] transition-colors shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-3 h-3 text-[var(--color-accent)]" />
            Body
          </button>
          <div className="min-w-0 flex items-center gap-1.5">
            {activeOrgan === "heart" && <Heart className="w-3.5 h-3.5 text-rose-500 shrink-0" />}
            {activeOrgan === "brain" && <Brain className="w-3.5 h-3.5 text-purple-500 shrink-0" />}
            {activeOrgan === "lungs" && <Wind className="w-3.5 h-3.5 text-cyan-500 shrink-0" />}
            {activeOrgan === "kidneys" && <Activity className="w-3.5 h-3.5 text-emerald-500 shrink-0" />}
            <span className="font-display text-xs font-bold text-[var(--text-primary)] truncate">
              Organ Studio
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onToggleAutoRotate}
          title="Auto-rotate isolated organ"
          className={`inline-flex items-center gap-1 px-2 py-1 rounded-xl border text-[10.5px] font-semibold transition-colors cursor-pointer shrink-0 ${
            autoRotate
              ? "border-[var(--color-accent)] bg-[var(--color-accent-soft)] text-[var(--color-accent)]"
              : "border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[var(--text-muted)]"
          }`}
        >
          <RotateCw className={`w-3 h-3 ${autoRotate ? "animate-spin" : ""}`} />
          Spin
        </button>
      </div>

      {/* Organ Selector */}
      <div className="grid grid-cols-4 gap-1 bg-[var(--bg-canvas)] p-1 rounded-xl border border-[var(--border-dim)]">
        {(
          [
            { id: "heart", label: "Heart", icon: Heart },
            { id: "brain", label: "Brain", icon: Brain },
            { id: "lungs", label: "Lungs", icon: Wind },
            { id: "kidneys", label: "Kidneys", icon: Activity },
          ] as const
        ).map((org) => {
          const IconComponent = org.icon;
          const active = activeOrgan === org.id;
          return (
            <button
              key={org.id}
              type="button"
              onClick={() => onSelectOrgan(org.id)}
              className={`inline-flex items-center justify-center gap-1 px-1.5 py-1 rounded-lg text-[11px] font-semibold transition-all cursor-pointer ${
                active
                  ? "bg-[var(--color-accent)] text-white shadow-xs"
                  : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              }`}
            >
              <IconComponent className="w-3 h-3 shrink-0" />
              <span className="truncate">{org.label}</span>
            </button>
          );
        })}
      </div>

      {/* Explore vs Live Physiology Tabs */}
      <div className="grid grid-cols-2 gap-1 bg-[var(--bg-canvas)] p-1 rounded-xl border border-[var(--border-dim)]">
        <button
          type="button"
          onClick={() => onSelectTab("explore")}
          className={`px-2 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
            tab === "explore"
              ? "bg-[var(--bg-surface)] text-[var(--color-accent)] border border-[var(--border-dim)] shadow-2xs"
              : "text-[var(--text-muted)]"
          }`}
        >
          Explore Sub-Parts
        </button>
        <button
          type="button"
          onClick={() => onSelectTab("physiology")}
          className={`px-2 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
            tab === "physiology"
              ? "bg-[var(--bg-surface)] text-[var(--color-accent)] border border-[var(--border-dim)] shadow-2xs"
              : "text-[var(--text-muted)]"
          }`}
        >
          Live Physiology
        </button>
      </div>

      {tab === "explore" ? (
        <div className="space-y-2.5">
          <div className="p-2.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-dim)] space-y-1.5">
            <h3 className="text-[11px] font-semibold text-[var(--color-accent)]">
              Focus Sub-Regions
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {SUB_PARTS[activeOrgan].map((part) => (
                <button
                  key={part.label}
                  type="button"
                  onClick={() => onFocusSubPart(part.query)}
                  className="px-2 py-1 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-dim)] hover:border-[var(--color-accent)] text-[10.5px] font-medium text-[var(--text-primary)] transition-colors cursor-pointer"
                >
                  {part.label}
                </button>
              ))}
            </div>
            {activeOrgan === "brain" && (
              <button
                type="button"
                onClick={onToggleBrainDeepVessels}
                className={`mt-1 w-full px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer ${
                  brainDeepVessels
                    ? "bg-[var(--color-accent)] text-white border-[var(--color-accent)]"
                    : "bg-[var(--bg-elevated)] text-[var(--text-primary)] border-[var(--border-dim)] hover:border-[var(--color-accent)]"
                }`}
              >
                {brainDeepVessels ? "Hide Deep Vessels Ghosting" : "Expose Deep Vessels (Circle of Willis)"}
              </button>
            )}
          </div>

          <div className="p-2.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-dim)] space-y-1">
            <h3 className="text-[11px] font-semibold text-[var(--text-primary)]">
              Anatomical Relations &amp; Clinical Pearl
            </h3>
            <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
              {activeOrgan === "heart" &&
                "Left/right ventricles, atria, coronary arteries (RCA, LAD, LCx), and great vessels. Plaque rupture in the proximal LAD causes anterior STEMI."}
              {activeOrgan === "brain" &&
                "Cerebral lobes, cerebellum, brainstem, and Circle of Willis. Berry aneurysms classically rupture at the ACom/PCom bifurcations."}
              {activeOrgan === "lungs" &&
                "Superior/middle/inferior lobes, tracheal bifurcation (carina at T4/T5), and pulmonary hila. Right main bronchus is wider and more vertical."}
              {activeOrgan === "kidneys" &&
                "Retroperitoneal T12–L3; renal hilum runs anterior-to-posterior V-A-P (Vein, Artery, Pelvis). Left renal vein crosses anterior to the aorta."}
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-2.5 p-2.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-dim)]">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-[var(--text-primary)]">
              {activeOrgan === "heart" && "Heart Rate (ECG Sync)"}
              {activeOrgan === "lungs" && "Breathing Rhythm"}
              {activeOrgan === "kidneys" && "Renal Filtration (GFR)"}
              {activeOrgan === "brain" && "Cerebral Perfusion (MAP)"}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  if (activeOrgan === "heart") onSetHeartRateBpm(Math.max(40, heartRateBpm - 5));
                  else if (activeOrgan === "lungs") onSetBreathingBpm(Math.max(6, breathingBpm - 2));
                  else if (activeOrgan === "kidneys") onSetGfrRate(Math.max(30, gfrRate - 5));
                  else onSetCerebralMap(Math.max(70, cerebralMap - 5));
                }}
                className="px-2 py-0.5 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-surface)] text-xs font-bold hover:border-[var(--color-accent)] cursor-pointer"
              >
                -
              </button>
              <span className="text-[11px] font-mono font-bold tabular-nums min-w-[68px] text-center text-[var(--color-accent)]">
                {activeOrgan === "heart"
                  ? `${heartRateBpm} BPM`
                  : activeOrgan === "lungs"
                  ? `${breathingBpm} BPM`
                  : activeOrgan === "kidneys"
                  ? `${gfrRate} mL/m`
                  : `${cerebralMap} mmHg`}
              </span>
              <button
                type="button"
                onClick={() => {
                  if (activeOrgan === "heart") onSetHeartRateBpm(Math.min(160, heartRateBpm + 5));
                  else if (activeOrgan === "lungs") onSetBreathingBpm(Math.min(30, breathingBpm + 2));
                  else if (activeOrgan === "kidneys") onSetGfrRate(Math.min(120, gfrRate + 5));
                  else onSetCerebralMap(Math.min(100, cerebralMap + 5));
                }}
                className="px-2 py-0.5 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-surface)] text-xs font-bold hover:border-[var(--color-accent)] cursor-pointer"
              >
                +
              </button>
            </div>
          </div>

          <input
            type="range"
            min={activeOrgan === "heart" ? 40 : activeOrgan === "lungs" ? 6 : activeOrgan === "kidneys" ? 30 : 70}
            max={activeOrgan === "heart" ? 160 : activeOrgan === "lungs" ? 30 : activeOrgan === "kidneys" ? 120 : 100}
            step={1}
            value={
              activeOrgan === "heart"
                ? heartRateBpm
                : activeOrgan === "lungs"
                ? breathingBpm
                : activeOrgan === "kidneys"
                ? gfrRate
                : cerebralMap
            }
            onChange={(e) => {
              const val = Number(e.target.value);
              if (activeOrgan === "heart") onSetHeartRateBpm(val);
              else if (activeOrgan === "lungs") onSetBreathingBpm(val);
              else if (activeOrgan === "kidneys") onSetGfrRate(val);
              else onSetCerebralMap(val);
            }}
            className="w-full accent-[var(--color-accent)] cursor-pointer"
          />

          <div className="relative w-full h-20 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] overflow-hidden">
            <canvas ref={canvasRef} width={340} height={80} className="w-full h-full block" />
            <div className="absolute top-1.5 left-2 text-[9px] font-mono text-[var(--text-muted)] uppercase tracking-wider">
              {activeOrgan === "heart"
                ? "Lead II ECG"
                : activeOrgan === "lungs"
                ? "Tidal Volume"
                : activeOrgan === "kidneys"
                ? "Glomerular Flow"
                : "Cerebral Perfusion"}
            </div>
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() =>
          onAskStudyBuddy(
            activeOrgan,
            `Organ Studio: ${activeOrgan.toUpperCase()}`,
            `Review high-yield clinical anatomy, vascular supply, and ${tab === "physiology" ? "live physiology" : "structural relations"} of the ${activeOrgan}.`
          )
        }
        className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--color-accent)] text-white text-xs font-semibold hover:brightness-110 shadow-xs cursor-pointer"
      >
        <Sparkles className="w-3.5 h-3.5" />
        Ask Study Buddy about {activeOrgan.charAt(0).toUpperCase() + activeOrgan.slice(1)}
      </button>
    </div>
  );
};
