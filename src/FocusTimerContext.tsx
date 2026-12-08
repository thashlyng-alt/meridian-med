import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

export type FocusTimerMode = "focus" | "shortBreak" | "longBreak";

const MODE_SECONDS: Record<FocusTimerMode, number> = {
  focus: 25 * 60,
  shortBreak: 5 * 60,
  longBreak: 15 * 60,
};

interface FocusTimerContextValue {
  timerMode: FocusTimerMode;
  secondsRemaining: number;
  isTimerRunning: boolean;
  isActiveSession: boolean;
  toggleTimerRunning: () => void;
  setIsTimerRunning: React.Dispatch<React.SetStateAction<boolean>>;
  switchTimerMode: (mode: FocusTimerMode) => void;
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
  const [secondsRemaining, setSecondsRemaining] = useState(MODE_SECONDS.focus);
  const [isTimerRunning, setIsTimerRunning] = useState(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const onCompleteRef = useRef(onFocusComplete);

  useEffect(() => {
    onCompleteRef.current = onFocusComplete;
  }, [onFocusComplete]);

  useEffect(() => {
    if (isTimerRunning) {
      intervalRef.current = setInterval(() => {
        setSecondsRemaining((prev) => {
          if (prev <= 1) {
            if (intervalRef.current) clearInterval(intervalRef.current);
            setIsTimerRunning(false);
            playCompletionChime();
            if (timerMode === "focus") {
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

  const switchTimerMode = useCallback((mode: FocusTimerMode) => {
    setIsTimerRunning(false);
    setTimerMode(mode);
    setSecondsRemaining(MODE_SECONDS[mode]);
  }, []);

  const toggleTimerRunning = useCallback(() => {
    setIsTimerRunning((prev) => {
      if (!prev && secondsRemaining === 0) {
        setSecondsRemaining(MODE_SECONDS[timerMode]);
      }
      return !prev;
    });
  }, [secondsRemaining, timerMode]);

  const formatTimer = useCallback((totalSeconds: number) => {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }, []);

  const isActiveSession =
    isTimerRunning || secondsRemaining !== MODE_SECONDS[timerMode];

  return (
    <FocusTimerContext.Provider
      value={{
        timerMode,
        secondsRemaining,
        isTimerRunning,
        isActiveSession,
        toggleTimerRunning,
        setIsTimerRunning,
        switchTimerMode,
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
