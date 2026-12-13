import React, { useRef, useState } from "react";
import {
  BarChart3,
  GripHorizontal,
  Minimize2,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  Timer,
  X,
} from "lucide-react";
import { useFocusTimer } from "../FocusTimerContext";

export const FloatingFocusTimer: React.FC<{
  onOpenFocusStats?: () => void;
}> = ({ onOpenFocusStats }) => {
  const {
    timerMode,
    secondsRemaining,
    stopwatchSeconds,
    focusMinutes,
    examBlockMinutes,
    isTimerRunning,
    floatingTimerOpen,
    setFloatingTimerOpen,
    toggleTimerRunning,
    switchTimerMode,
    applyPomodoroPreset,
    setExamBlockDuration,
    resetTimer,
    formatTimer,
  } = useFocusTimer();

  const [compact, setCompact] = useState(false);
  const [customExamInput, setCustomExamInput] = useState(String(examBlockMinutes));
  const [pos, setPos] = useState<{ x: number; y: number }>(() => {
    if (typeof window === "undefined") return { x: 24, y: 76 };
    return {
      x: Math.max(16, window.innerWidth - 320),
      y: 72,
    };
  });

  const dragRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  if (!floatingTimerOpen) return null;

  const displaySeconds =
    timerMode === "stopwatch" ? stopwatchSeconds : secondsRemaining;

  const modeTitle =
    timerMode === "focus"
      ? `Pomodoro · ${focusMinutes}m`
      : timerMode === "shortBreak"
      ? "Short Break"
      : timerMode === "longBreak"
      ? "Long Break"
      : timerMode === "examBlock"
      ? `Exam Block · ${examBlockMinutes}m`
      : "Stopwatch";

  const onDragStart = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("button, input")) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: pos.x,
      origY: pos.y,
    };
  };

  const onDragMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    const maxW = typeof window !== "undefined" ? window.innerWidth - 220 : 800;
    const maxH = typeof window !== "undefined" ? window.innerHeight - 80 : 600;
    setPos({
      x: Math.min(maxW, Math.max(8, dragRef.current.origX + dx)),
      y: Math.min(maxH, Math.max(8, dragRef.current.origY + dy)),
    });
  };

  const onDragEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    dragRef.current = null;
  };

  return (
    <div
      style={{ left: pos.x, top: pos.y }}
      className={`fixed z-50 rounded-2xl border border-[var(--border-bright)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xl transition-[width] ${
        compact ? "w-[228px]" : "w-[300px]"
      }`}
    >
      {/* Drag Handle */}
      <div
        onPointerDown={onDragStart}
        onPointerMove={onDragMove}
        onPointerUp={onDragEnd}
        style={{ touchAction: "none" }}
        className="px-3 py-2 border-b border-[var(--border-dim)] bg-[var(--bg-elevated)] rounded-t-2xl flex items-center justify-between gap-2 cursor-grab active:cursor-grabbing select-none"
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <GripHorizontal className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
          <Timer className="w-3.5 h-3.5 text-[var(--color-accent)] shrink-0" />
          <span className="text-[11px] font-semibold truncate">{modeTitle}</span>
        </div>
        <div className="flex items-center gap-0.5 shrink-0">
          {onOpenFocusStats && (
            <button
              type="button"
              onClick={onOpenFocusStats}
              title="Open Study Lab Focus Stats"
              className="p-1 rounded-md text-[var(--text-muted)] hover:text-[var(--color-accent)] cursor-pointer"
            >
              <BarChart3 className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setCompact((c) => !c)}
            title={compact ? "Expand controls" : "Compact timer"}
            className="p-1 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            {compact ? (
              <Maximize2 className="w-3.5 h-3.5" />
            ) : (
              <Minimize2 className="w-3.5 h-3.5" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setFloatingTimerOpen(false)}
            title="Hide floating timer (timer continues running)"
            className="p-1 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Clock + Play/Pause/Reset */}
      <div className="p-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-2xl font-bold tracking-tight tabular-nums text-[var(--text-primary)]">
            {formatTimer(displaySeconds)}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={toggleTimerRunning}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[var(--color-accent)] text-white text-xs font-semibold hover:brightness-110 cursor-pointer"
            >
              {isTimerRunning ? (
                <>
                  <Pause className="w-3.5 h-3.5" /> Pause
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" /> Start
                </>
              )}
            </button>
            <button
              type="button"
              onClick={resetTimer}
              title="Reset timer"
              className="p-1.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {!compact && (
          <div className="space-y-2 pt-2 border-t border-[var(--border-dim)] text-[11px]">
            <div className="grid grid-cols-3 gap-1">
              <button
                type="button"
                onClick={() => applyPomodoroPreset(25, 5)}
                className={`px-2 py-1.5 rounded-lg border font-medium cursor-pointer ${
                  timerMode === "focus" && focusMinutes === 25
                    ? "bg-[var(--color-accent-soft)] border-[var(--color-accent)] text-[var(--color-accent)]"
                    : "border-[var(--border-dim)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                }`}
              >
                25 / 5
              </button>
              <button
                type="button"
                onClick={() => applyPomodoroPreset(50, 10)}
                className={`px-2 py-1.5 rounded-lg border font-medium cursor-pointer ${
                  timerMode === "focus" && focusMinutes === 50
                    ? "bg-[var(--color-accent-soft)] border-[var(--color-accent)] text-[var(--color-accent)]"
                    : "border-[var(--border-dim)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                }`}
              >
                50 / 10
              </button>
              <button
                type="button"
                onClick={() => switchTimerMode("shortBreak")}
                className={`px-2 py-1.5 rounded-lg border font-medium cursor-pointer ${
                  timerMode === "shortBreak"
                    ? "bg-emerald-500/15 border-emerald-500 text-emerald-700 dark:text-emerald-300"
                    : "border-[var(--border-dim)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                }`}
              >
                Break
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1">
              <button
                type="button"
                onClick={() => switchTimerMode("examBlock")}
                className={`px-2 py-1.5 rounded-lg border font-medium cursor-pointer ${
                  timerMode === "examBlock"
                    ? "bg-[var(--color-accent-soft)] border-[var(--color-accent)] text-[var(--color-accent)]"
                    : "border-[var(--border-dim)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                }`}
              >
                Exam Block ({examBlockMinutes}m)
              </button>
              <button
                type="button"
                onClick={() => switchTimerMode("stopwatch")}
                className={`px-2 py-1.5 rounded-lg border font-medium cursor-pointer ${
                  timerMode === "stopwatch"
                    ? "bg-[var(--color-accent-soft)] border-[var(--color-accent)] text-[var(--color-accent)]"
                    : "border-[var(--border-dim)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                }`}
              >
                Stopwatch
              </button>
            </div>

            {timerMode === "examBlock" && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setExamBlockDuration(Number(customExamInput) || 60);
                }}
                className="flex items-center gap-1.5 pt-0.5"
              >
                <span className="text-[var(--text-muted)]">Exam mins:</span>
                {[30, 60, 90, 120].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      setCustomExamInput(String(m));
                      setExamBlockDuration(m);
                    }}
                    className={`px-1.5 py-0.5 rounded border tabular-nums cursor-pointer ${
                      examBlockMinutes === m
                        ? "border-[var(--color-accent)] text-[var(--color-accent)] font-semibold"
                        : "border-[var(--border-dim)] text-[var(--text-muted)]"
                    }`}
                  >
                    {m}
                  </button>
                ))}
                <input
                  type="number"
                  min={5}
                  max={240}
                  value={customExamInput}
                  onChange={(e) => setCustomExamInput(e.target.value)}
                  onBlur={() => setExamBlockDuration(Number(customExamInput) || 60)}
                  className="w-12 px-1 py-0.5 rounded border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-center font-mono tabular-nums ml-auto"
                />
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
