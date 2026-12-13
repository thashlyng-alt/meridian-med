import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

export type FocusTimerMode =
  | "focus"
  | "shortBreak"
  | "longBreak"
  | "examBlock"
  | "stopwatch";

interface FocusTimerContextValue {
  timerMode: FocusTimerMode;
  secondsRemaining: number;
  stopwatchSeconds: number;
  focusMinutes: number;
  shortBreakMinutes: number;
  examBlockMinutes: number;
  isTimerRunning: boolean;
  isActiveSession: boolean;
  floatingTimerOpen: boolean;
  setFloatingTimerOpen: React.Dispatch<React.SetStateAction<boolean>>;
  toggleTimerRunning: () => void;
  setIsTimerRunning: React.Dispatch<React.SetStateAction<boolean>>;
  switchTimerMode: (mode: FocusTimerMode) => void;
  applyPomodoroPreset: (focusMins: number, breakMins: number) => void;
  setExamBlockDuration: (mins: number) => void;
  resetTimer: () => void;
  formatTimer: (totalSeconds: number) => string;
}

const FocusTimerContext = createContext<FocusTimerContextValue | null>(null);

function playCompletionChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(587.33, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.3);
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.9);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.9);
  } catch {
    // Audio blocked or unsupported
  }
}

export const FocusTimerProvider: React.FC<{
  children: React.ReactNode;
  onFocusComplete: () => void;
}> = ({ children, onFocusComplete }) => {
  const [timerMode, setTimerMode] = useState<FocusTimerMode>("focus");
  const [focusMinutes, setFocusMinutes] = useState(25);
  const [shortBreakMinutes, setShortBreakMinutes] = useState(5);
  const [examBlockMinutes, setExamBlockMinutes] = useState(60);
  const [secondsRemaining, setSecondsRemaining] = useState(25 * 60);
  const [stopwatchSeconds, setStopwatchSeconds] = useState(0);
  const [isTimerRunning, setIsTimerRunning] = useState(false);
  const [floatingTimerOpen, setFloatingTimerOpen] = useState(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const onCompleteRef = useRef(onFocusComplete);

  useEffect(() => {
    onCompleteRef.current = onFocusComplete;
  }, [onFocusComplete]);

  const getDefaultSecondsForMode = useCallback(
    (mode: FocusTimerMode) => {
      if (mode === "focus") return focusMinutes * 60;
      if (mode === "shortBreak") return shortBreakMinutes * 60;
      if (mode === "longBreak") return 15 * 60;
      if (mode === "examBlock") return examBlockMinutes * 60;
      return 0;
    },
    [focusMinutes, shortBreakMinutes, examBlockMinutes]
  );

  useEffect(() => {
    if (isTimerRunning) {
      intervalRef.current = setInterval(() => {
        if (timerMode === "stopwatch") {
          setStopwatchSeconds((s) => s + 1);
          return;
        }
        setSecondsRemaining((prev) => {
          if (prev <= 1) {
            if (intervalRef.current) clearInterval(intervalRef.current);
            setIsTimerRunning(false);
            playCompletionChime();
            if (timerMode === "focus" || timerMode === "examBlock") {
              onCompleteRef.current();
            }
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else if (intervalRef.current) {
      clearInterval(intervalRef.current);
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [isTimerRunning, timerMode]);

  const switchTimerMode = useCallback(
    (mode: FocusTimerMode) => {
      setIsTimerRunning(false);
      setTimerMode(mode);
      if (mode === "stopwatch") {
        setStopwatchSeconds(0);
      } else {
        setSecondsRemaining(getDefaultSecondsForMode(mode));
      }
    },
    [getDefaultSecondsForMode]
  );

  const applyPomodoroPreset = useCallback((focusMins: number, breakMins: number) => {
    const f = Math.max(5, Math.min(180, Math.round(focusMins)));
    const b = Math.max(1, Math.min(60, Math.round(breakMins)));
    setIsTimerRunning(false);
    setFocusMinutes(f);
    setShortBreakMinutes(b);
    setTimerMode("focus");
    setSecondsRemaining(f * 60);
  }, []);

  const setExamBlockDuration = useCallback((mins: number) => {
    const safe = Math.max(5, Math.min(240, Math.round(mins)));
    setIsTimerRunning(false);
    setExamBlockMinutes(safe);
    setTimerMode("examBlock");
    setSecondsRemaining(safe * 60);
  }, []);

  const resetTimer = useCallback(() => {
    setIsTimerRunning(false);
    if (timerMode === "stopwatch") {
      setStopwatchSeconds(0);
    } else {
      setSecondsRemaining(getDefaultSecondsForMode(timerMode));
    }
  }, [timerMode, getDefaultSecondsForMode]);

  const toggleTimerRunning = useCallback(() => {
    setIsTimerRunning((prev) => {
      if (!prev && timerMode !== "stopwatch" && secondsRemaining === 0) {
        setSecondsRemaining(getDefaultSecondsForMode(timerMode));
      }
      return !prev;
    });
  }, [secondsRemaining, timerMode, getDefaultSecondsForMode]);

  const formatTimer = useCallback((totalSeconds: number) => {
    const safe = Math.max(0, Math.floor(totalSeconds));
    const hrs = Math.floor(safe / 3600);
    const mins = Math.floor((safe % 3600) / 60);
    const secs = safe % 60;
    if (hrs > 0) {
      return `${hrs}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
    }
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }, []);

  const isActiveSession =
    isTimerRunning ||
    (timerMode === "stopwatch"
      ? stopwatchSeconds > 0
      : secondsRemaining !== getDefaultSecondsForMode(timerMode));

  return (
    <FocusTimerContext.Provider
      value={{
        timerMode,
        secondsRemaining,
        stopwatchSeconds,
        focusMinutes,
        shortBreakMinutes,
        examBlockMinutes,
        isTimerRunning,
        isActiveSession,
        floatingTimerOpen,
        setFloatingTimerOpen,
        toggleTimerRunning,
        setIsTimerRunning,
        switchTimerMode,
        applyPomodoroPreset,
        setExamBlockDuration,
        resetTimer,
        formatTimer,
      }}
    >
      {children}
    </FocusTimerContext.Provider>
  );
};

export function useFocusTimer(): FocusTimerContextValue {
  const ctx = useContext(FocusTimerContext);
  if (!ctx) {
    throw new Error("useFocusTimer must be used within FocusTimerProvider");
  }
  return ctx;
}
