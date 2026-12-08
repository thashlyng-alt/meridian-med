import React, { useEffect, useState } from "react";
import {
  Stethoscope,
  Send,
  CheckCircle2,
  AlertCircle,
  Award,
  Play,
  Pause,
  RotateCcw,
  Clock,
  History,
  XCircle,
  Volume2,
} from "lucide-react";
import type { UserProfile, OsceChecklistStation } from "../types";

interface OsceSimulatorViewProps {
  profile: UserProfile;
}

interface OsceAttempt {
  id: string;
  stationId: string;
  stationTitle: string;
  completedAt: string;
  scorePct: number;
  completedSteps: number;
  totalSteps: number;
  missedSteps: string[];
  orderedLabs: string[];
  elapsedSeconds: number;
}

const OSCE_ATTEMPTS_STORAGE_KEY = "meridian_osce_attempts_v1";

const INITIAL_STATIONS: OsceChecklistStation[] = [
  {
    id: "osce-1",
    courseId: "badr_clinical",
    title: "Acute Chest Pain & Shortness of Breath",
    durationMinutes: 7,
    scenario:
      "A 58-year-old male presents to the emergency department with sudden-onset retrosternal chest tightness radiating to the left arm and diaphoresis.",
    steps: [
      "Introduced self, verified patient identity, and established rapport.",
      "Asked about onset, provocation, quality, radiation, severity, and time (OPQRST).",
      "Inquired about cardiac risk factors (HTN, DM, smoking, family history).",
      "Performed focused cardiovascular and respiratory examination.",
      "Ordered 12-lead ECG, troponin, and chest X-ray promptly.",
      "Explained differential diagnosis (ACS vs PE vs Aortic Dissection) clearly.",
    ],
    examinerPearls: [
      "Look for calm bedside manner and empathetic tone.",
      "Never miss ruling out life-threatening pulmonary embolism or acute coronary syndrome.",
    ],
  },
  {
    id: "osce-2",
    courseId: "badr_clinical",
    title: "Chronic Cough & Night Sweats in Primary Care",
    durationMinutes: 7,
    scenario:
      "A 34-year-old female presents with a 6-week productive cough, low-grade evening fevers, and unintentional 4kg weight loss.",
    steps: [
      "Took thorough history of presenting complaint and duration.",
      "Asked targeted TB screening questions (contact history, night sweats, weight loss).",
      "Recommended sputum AFB smear, GeneXpert MTB/RIF assay, and chest radiograph.",
      "Discussed infection control and isolation counseling.",
      "Offered HIV counseling and testing as per national guidelines.",
    ],
    examinerPearls: [
      "Emphasize occupational and TB contact history in high-burden settings.",
      "Demonstrate structured infection prevention protocols.",
    ],
  },
];

function formatCountdown(totalSec: number): string {
  const safe = Math.max(0, totalSec);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export const OsceSimulatorView: React.FC<OsceSimulatorViewProps> = ({ profile }) => {
  const [stations] = useState<OsceChecklistStation[]>(INITIAL_STATIONS);
  const [activeStation, setActiveStation] = useState<OsceChecklistStation>(INITIAL_STATIONS[0]);
  const [messages, setMessages] = useState<Array<{ role: "patient" | "doctor"; text: string }>>([
    {
      role: "patient",
      text: "Doctor... my chest feels really tight, like an elephant is sitting on it, and I can't catch my breath properly since about an hour ago.",
    },
  ]);
  const [inputMessage, setInputMessage] = useState("");
  const [orderedLabs, setOrderedLabs] = useState<string[]>([]);
  const [completedSteps, setCompletedSteps] = useState<number[]>([]);
  const [evalSubmitted, setEvalSubmitted] = useState(false);

  // Station 7-minute countdown timer
  const [secondsLeft, setSecondsLeft] = useState<number>(INITIAL_STATIONS[0].durationMinutes * 60);
  const [timerRunning, setTimerRunning] = useState<boolean>(false);

  // Persistent attempt history
  const [attempts, setAttempts] = useState<OsceAttempt[]>(() => {
    try {
      const raw = localStorage.getItem(OSCE_ATTEMPTS_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [showHistory, setShowHistory] = useState(false);

  useEffect(() => {
    if (!timerRunning || evalSubmitted) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning, evalSubmitted]);

  const startStationSession = (st: OsceChecklistStation) => {
    setActiveStation(st);
    setMessages([
      {
        role: "patient",
        text:
          st.id === "osce-1"
            ? "Doctor... my chest feels really tight, like an elephant is sitting on it, and I can't catch my breath properly since about an hour ago."
            : "Hello doctor, I've had this persistent cough for about six weeks now and I feel exhausted most evenings.",
      },
    ]);
    setOrderedLabs([]);
    setCompletedSteps([]);
    setEvalSubmitted(false);
    setSecondsLeft(st.durationMinutes * 60);
    setTimerRunning(false);
    setShowHistory(false);
  };

  const resetCurrentTimer = () => {
    setTimerRunning(false);
    setSecondsLeft(activeStation.durationMinutes * 60);
  };

  const handleSpeakPatient = (text: string) => {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.rate = 0.9;
    window.speechSynthesis.speak(utter);
  };

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputMessage.trim()) return;

    if (!timerRunning && !evalSubmitted && secondsLeft > 0) {
      setTimerRunning(true);
    }

    const userText = inputMessage.trim();
    setMessages((prev) => [...prev, { role: "doctor", text: userText }]);
    setInputMessage("");

    setTimeout(() => {
      const lower = userText.toLowerCase();
      let patientReply =
        activeStation.id === "osce-1"
          ? "I understand doctor. The pain is still there, maybe a 7 out of 10. It feels worse when I take a deep breath."
          : "Yes doctor, it's mostly productive in the mornings and I've noticed my clothes feel much looser lately.";

      if (activeStation.id === "osce-1") {
        if (lower.includes("pain") || lower.includes("hurt") || lower.includes("feel") || lower.includes("onset")) {
          patientReply =
            "It started suddenly while I was walking up the stairs. It radiates down my left arm a bit, and I feel nauseous.";
        } else if (
          lower.includes("smoke") ||
          lower.includes("history") ||
          lower.includes("hypertension") ||
          lower.includes("pressure") ||
          lower.includes("risk")
        ) {
          patientReply =
            "I have high blood pressure and take medication for it. I used to smoke a pack a day for 10 years but quit last year.";
        } else if (lower.includes("breath") || lower.includes("resp")) {
          patientReply =
            "Yes, breathing feels slightly shallow because the chest pressure gets worse if I inhale too deeply.";
        }
      } else {
        if (lower.includes("sweat") || lower.includes("fever") || lower.includes("weight")) {
          patientReply =
            "I wake up drenched in sweat most nights and I've lost around 4 kilograms over the past month without trying.";
        } else if (lower.includes("contact") || lower.includes("home") || lower.includes("work") || lower.includes("tb")) {
          patientReply =
            "My uncle who stays in the same house was diagnosed with TB three months ago, though he stopped taking his tablets early.";
        } else if (lower.includes("hiv") || lower.includes("test") || lower.includes("sputum")) {
          patientReply =
            "I haven't tested for HIV in over two years, doctor. I'm willing to do the sputum test and blood test today.";
        }
      }

      setMessages((prev) => [...prev, { role: "patient", text: patientReply }]);
    }, 650);
  };

  const handleOrderTest = (testName: string) => {
    if (orderedLabs.includes(testName)) return;
    if (!timerRunning && !evalSubmitted && secondsLeft > 0) {
      setTimerRunning(true);
    }
    setOrderedLabs((prev) => [...prev, testName]);

    if (
      activeStation.id === "osce-1" &&
      (testName.includes("ECG") || testName.includes("Troponin")) &&
      !completedSteps.includes(4)
    ) {
      setCompletedSteps((prev) => [...prev, 4]);
    }
    if (
      activeStation.id === "osce-2" &&
      (testName.includes("Chest X-Ray") || testName.includes("GeneXpert")) &&
      !completedSteps.includes(2)
    ) {
      setCompletedSteps((prev) => [...prev, 2]);
    }
  };

  const handleToggleStep = (index: number) => {
    setCompletedSteps((prev) =>
      prev.includes(index) ? prev.filter((i) => i !== index) : [...prev, index]
    );
  };

  const handleScoreAndSaveStation = () => {
    setTimerRunning(false);
    setEvalSubmitted(true);

    const total = activeStation.steps.length;
    const completed = completedSteps.length;
    const scorePct = total > 0 ? Math.round((completed / total) * 100) : 0;
    const missedSteps = activeStation.steps.filter((_, idx) => !completedSteps.includes(idx));
    const totalSec = activeStation.durationMinutes * 60;
    const elapsedSeconds = Math.max(0, totalSec - secondsLeft);

    const newAttempt: OsceAttempt = {
      id: `osce_${Date.now()}`,
      stationId: activeStation.id,
      stationTitle: activeStation.title,
      completedAt: new Date().toISOString(),
      scorePct,
      completedSteps: completed,
      totalSteps: total,
      missedSteps,
      orderedLabs: [...orderedLabs],
      elapsedSeconds,
    };

    const updated = [newAttempt, ...attempts].slice(0, 25);
    setAttempts(updated);
    try {
      localStorage.setItem(OSCE_ATTEMPTS_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // ignore storage quota errors
    }
  };

  const totalDurationSec = activeStation.durationMinutes * 60;
  const currentScorePct =
    activeStation.steps.length > 0
      ? Math.round((completedSteps.length / activeStation.steps.length) * 100)
      : 0;
  const averageScore =
    attempts.length > 0
      ? Math.round(attempts.reduce((sum, a) => sum + a.scorePct, 0) / attempts.length)
      : null;

  const availableTests =
    activeStation.id === "osce-1"
      ? ["12-Lead ECG", "Cardiac Troponin T", "Chest X-Ray", "ABG", "Full Blood Count", "U&E"]
      : ["Sputum GeneXpert", "Sputum AFB", "Chest X-Ray", "HIV Rapid Test", "Full Blood Count", "LFTs"];

  return (
    <div className="flex-1 flex flex-col lg:flex-row h-full bg-[var(--bg-canvas)] text-[var(--text-primary)] overflow-y-auto lg:overflow-hidden">
      {/* Left: Station List, History & Rubric */}
      <div className="w-full lg:w-96 shrink-0 border-b lg:border-b-0 lg:border-r border-[var(--border-dim)] flex flex-col bg-[var(--bg-surface)] lg:overflow-y-auto">
        <div className="p-4 border-b border-[var(--border-dim)] space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--color-accent)]">
              <Stethoscope className="w-3.5 h-3.5" />
              OSCE Simulator
            </span>
            <button
              type="button"
              onClick={() => setShowHistory((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border whitespace-nowrap transition-colors ${
                showHistory
                  ? "bg-[var(--color-accent)] text-white border-[var(--color-accent)]"
                  : "bg-[var(--bg-elevated)] border-[var(--border-dim)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              }`}
            >
              <History className="w-3.5 h-3.5" />
              History · <span className="tabular-nums">{attempts.length}</span>
            </button>
          </div>
          <h1 className="text-xl font-bold tracking-tight">Clinical Encounter Stations</h1>
          <p className="text-xs text-[var(--text-muted)]">
            {profile?.preferredName ? `${profile.preferredName}'s timed` : "Timed"} standardized patient stations &amp; examiner rubrics.
          </p>
        </div>

        {showHistory ? (
          <div className="p-4 space-y-3 flex-1 overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-mono uppercase tracking-wider text-[var(--text-muted)]">
                Past Station Attempts
              </h2>
              {averageScore !== null && (
                <span className="text-xs font-semibold tabular-nums text-[var(--color-accent)]">
                  Avg {averageScore}%
                </span>
              )}
            </div>

            {attempts.length === 0 ? (
              <div className="p-4 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] text-xs text-[var(--text-muted)]">
                No scored OSCE stations yet. Complete a checklist and click Score &amp; Save Station to record your trend.
              </div>
            ) : (
              <div className="space-y-2.5">
                {attempts.map((att) => {
                  const targetStation = stations.find((s) => s.id === att.stationId) || stations[0];
                  return (
                    <div
                      key={att.id}
                      className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="font-semibold text-xs truncate">{att.stationTitle}</h3>
                          <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                            {new Date(att.completedAt).toLocaleDateString()} · {formatCountdown(att.elapsedSeconds)} elapsed
                          </p>
                        </div>
                        <span
                          className={`text-sm font-bold tabular-nums shrink-0 ${
                            att.scorePct >= 80
                              ? "text-emerald-600 dark:text-emerald-400"
                              : att.scorePct >= 60
                              ? "text-amber-600 dark:text-amber-400"
                              : "text-rose-600 dark:text-rose-400"
                          }`}
                        >
                          {att.scorePct}%
                        </span>
                      </div>
                      <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                        Rubric: {att.completedSteps}/{att.totalSteps} · Labs ordered: {att.orderedLabs.length}
                      </p>
                      {att.missedSteps.length > 0 && (
                        <p className="text-[11px] text-rose-600 dark:text-rose-400 line-clamp-2">
                          Missed: {att.missedSteps[0]}
                        </p>
                      )}
                      <button
                        type="button"
                        onClick={() => startStationSession(targetStation)}
                        className="text-[11px] font-semibold text-[var(--color-accent)] hover:underline"
                      >
                        Re-run this station →
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <>
            <div className="p-4 space-y-2.5">
              <h2 className="text-xs font-mono uppercase tracking-wider text-[var(--text-muted)]">
                Select Station
              </h2>
              {stations.map((st) => {
                const selected = activeStation.id === st.id;
                return (
                  <button
                    key={st.id}
                    onClick={() => startStationSession(st)}
                    className={`w-full text-left p-3.5 rounded-xl border transition-colors ${
                      selected
                        ? "border-[var(--color-accent)] bg-[var(--color-accent-soft)]"
                        : "border-[var(--border-dim)] bg-[var(--bg-elevated)] hover:border-[var(--border-bright)]"
                    }`}
                  >
                    <span className="text-[11px] font-mono text-[var(--color-accent)] tabular-nums">
                      {st.durationMinutes} min station
                    </span>
                    <h3 className="font-semibold text-sm mt-0.5">{st.title}</h3>
                    <p className="text-xs text-[var(--text-muted)] line-clamp-2 mt-1">{st.scenario}</p>
                  </button>
                );
              })}
            </div>

            {/* Rubric Checklist */}
            <div className="p-4 border-t border-[var(--border-dim)] mt-auto space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-mono uppercase tracking-wider text-[var(--text-muted)]">
                  Examiner Rubric
                </h3>
                <span className="text-xs font-bold tabular-nums text-[var(--text-primary)]">
                  {completedSteps.length} / {activeStation.steps.length} · {currentScorePct}%
                </span>
              </div>
              <div className="space-y-1.5">
                {activeStation.steps.map((step, idx) => {
                  const checked = completedSteps.includes(idx);
                  return (
                    <button
                      key={idx}
                      onClick={() => handleToggleStep(idx)}
                      className={`w-full text-left p-2.5 rounded-xl border text-xs flex items-start gap-2.5 transition-colors ${
                        checked
                          ? "bg-emerald-50 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200"
                          : "border-[var(--border-dim)] bg-[var(--bg-elevated)] hover:border-[var(--border-bright)]"
                      }`}
                    >
                      <CheckCircle2
                        className={`w-4 h-4 shrink-0 mt-0.5 ${
                          checked ? "text-emerald-600 dark:text-emerald-400" : "text-[var(--text-muted)]"
                        }`}
                      />
                      <span className="leading-snug">{step}</span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={handleScoreAndSaveStation}
                className="w-full py-2.5 px-3 rounded-xl bg-[var(--color-accent)] hover:opacity-90 text-white text-xs font-semibold flex items-center justify-center gap-2 transition-opacity"
              >
                <Award className="w-4 h-4" />
                {evalSubmitted ? "Saved · Score Again" : "Score & Save Station"}
              </button>
            </div>
          </>
        )}
      </div>

      {/* Right: Patient Chat & Investigation Panel */}
      <div className="flex-1 flex flex-col min-h-0 bg-[var(--bg-canvas)]">
        {/* Station Banner + 7-Min Countdown Timer */}
        <div className="p-4 bg-[var(--bg-surface)] border-b border-[var(--border-dim)] flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="text-xs font-mono text-[var(--color-accent)]">
              Standardized Patient Encounter · {activeStation.durationMinutes} min bell
            </span>
            <h2 className="text-lg font-bold tracking-tight truncate">{activeStation.title}</h2>
          </div>
          <div className="flex items-center gap-2">
            <div
              className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-mono font-semibold tabular-nums ${
                secondsLeft === 0
                  ? "bg-rose-50 dark:bg-rose-950/40 border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300"
                  : secondsLeft <= 60
                  ? "bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800 text-amber-700 dark:text-amber-300"
                  : "bg-[var(--bg-elevated)] border-[var(--border-dim)] text-[var(--text-primary)]"
              }`}
            >
              <Clock className="w-3.5 h-3.5 text-[var(--color-accent)]" />
              <span>{formatCountdown(secondsLeft)}</span>
            </div>
            <button
              type="button"
              onClick={() => setTimerRunning((r) => !r)}
              disabled={secondsLeft === 0 || evalSubmitted}
              aria-label={timerRunning ? "Pause station timer" : "Start station timer"}
              className="p-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] hover:border-[var(--color-accent)] text-[var(--text-primary)] disabled:opacity-40 transition-colors"
            >
              {timerRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={resetCurrentTimer}
              aria-label="Reset station timer"
              className="p-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] hover:border-[var(--color-accent)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Clinical Scenario Context */}
        <div className="p-3.5 bg-[var(--bg-elevated)] border-b border-[var(--border-dim)] text-xs flex items-start gap-3">
          <AlertCircle className="w-4 h-4 text-[var(--color-accent)] shrink-0 mt-0.5" />
          <div>
            <span className="font-bold">Case Prompt: </span>
            <span className="text-[var(--text-primary)]">{activeStation.scenario}</span>
          </div>
        </div>

        {/* Examiner Feedback Card (Shown after scoring) */}
        {evalSubmitted && (
          <div className="mx-6 mt-4 p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--color-accent)]/40 shadow-xs space-y-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <Award className="w-4 h-4 text-[var(--color-accent)]" />
                <h3 className="font-bold text-sm">Examiner Station Debrief</h3>
              </div>
              <span className="text-sm font-bold tabular-nums text-[var(--color-accent)]">
                Score: {currentScorePct}% · {formatCountdown(totalDurationSec - secondsLeft)} elapsed
              </span>
            </div>
            {activeStation.steps.some((_, idx) => !completedSteps.includes(idx)) && (
              <div className="space-y-1">
                <p className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                  Missed Checklist Items:
                </p>
                <ul className="space-y-1 text-xs text-[var(--text-muted)]">
                  {activeStation.steps
                    .filter((_, idx) => !completedSteps.includes(idx))
                    .map((missed, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <XCircle className="w-3.5 h-3.5 text-rose-500 shrink-0 mt-0.5" />
                        <span>{missed}</span>
                      </li>
                    ))}
                </ul>
              </div>
            )}
            <div className="pt-2 border-t border-[var(--border-dim)] text-xs space-y-1">
              <p className="font-semibold text-[var(--text-primary)]">Examiner Pearls:</p>
              {activeStation.examinerPearls.map((p, idx) => (
                <p key={idx} className="text-[var(--text-muted)]">
                  · {p}
                </p>
              ))}
            </div>
          </div>
        )}

        {/* Chat Feed */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {messages.map((m, idx) => (
            <div
              key={idx}
              className={`flex flex-col ${m.role === "doctor" ? "items-end" : "items-start"}`}
            >
              <div className="flex items-center gap-2 mb-1 px-1">
                <span className="text-[10px] font-mono uppercase text-[var(--text-muted)]">
                  {m.role === "doctor" ? "You (Doctor)" : "Standardized Patient"}
                </span>
                {m.role === "patient" && (
                  <button
                    type="button"
                    onClick={() => handleSpeakPatient(m.text)}
                    className="p-1 rounded text-[var(--color-accent)] hover:bg-[var(--color-accent-soft)] transition-colors inline-flex items-center gap-1 text-[10px]"
                    title="Listen to Patient Voice"
                  >
                    <Volume2 className="w-3 h-3" />
                    <span>Listen</span>
                  </button>
                )}
              </div>
              <div
                className={`max-w-xl rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                  m.role === "doctor"
                    ? "bg-[var(--color-accent)] text-white rounded-tr-sm shadow-xs"
                    : "bg-[var(--bg-surface)] border border-[var(--border-dim)] rounded-tl-sm shadow-xs"
                }`}
              >
                {m.text}
              </div>
            </div>
          ))}
        </div>

        {/* Quick Investigations Bar */}
        <div className="p-3 bg-[var(--bg-surface)] border-t border-[var(--border-dim)] flex flex-wrap items-center gap-2">
          <span className="text-xs font-mono uppercase text-[var(--text-muted)] mr-1">Order Labs:</span>
          {availableTests.map((test) => {
            const ordered = orderedLabs.includes(test);
            return (
              <button
                key={test}
                onClick={() => handleOrderTest(test)}
                className={`px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap transition-colors border ${
                  ordered
                    ? "bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 border-emerald-300 dark:border-emerald-700"
                    : "bg-[var(--bg-elevated)] hover:border-[var(--border-bright)] border-[var(--border-dim)] text-[var(--text-primary)]"
                }`}
              >
                {ordered ? `✓ ${test} Ready` : `+ ${test}`}
              </button>
            );
          })}
        </div>

        {/* Input Form */}
        <form
          onSubmit={handleSendMessage}
          className="p-4 bg-[var(--bg-surface)] border-t border-[var(--border-dim)] flex items-center gap-3"
        >
          <input
            type="text"
            value={inputMessage}
            onChange={(e) => setInputMessage(e.target.value)}
            placeholder="Ask history question, explain diagnosis, or give management plan..."
            className="flex-1 px-4 py-2.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--color-accent)]"
          />
          <button
            type="submit"
            className="p-3 rounded-xl bg-[var(--color-accent)] hover:opacity-90 text-white transition-opacity shadow-xs shrink-0"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
};

