import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Brain,
  CheckCircle2,
  CloudOff,
  Flame,
  Lightbulb,
  ListChecks,
  Loader2,
  MessageCircleQuestion,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Timer,
  Trash2,
  XCircle,
} from "lucide-react";
import type { ExamTrack, WeakSpotTopic } from "../types";
import { useOnlineStatus } from "../hooks/usePWAInstall";
import {
  addBank,
  addFocusMinutes,
  currentStreak,
  deleteBank,
  enqueueQuiz,
  loadBanks,
  loadQueue,
  loadStats,
  recordAnswer,
  requestQuiz,
  type QuizBank,
  type StudyStats,
} from "../utils/studyStore";

interface StudyLabProps {
  track: ExamTrack;
  onLogWeakSpot?: (topic: string, source: WeakSpotTopic["source"], detail: string) => void;
}

type Tab = "quiz" | "teachback" | "socratic" | "mnemonic" | "focus";

const card =
  "rounded-2xl border border-[#DDE3EA] dark:border-[#333537] bg-white dark:bg-[#1E1F20] p-5";
const input =
  "w-full rounded-xl border border-[#DDE3EA] dark:border-[#333537] bg-[#F8FAFD] dark:bg-[#131314] px-3 py-2 text-sm text-[#1F1F1F] dark:text-[#E3E3E3] outline-none focus:border-[#0B57D0]";
const primaryBtn =
  "inline-flex items-center justify-center gap-2 rounded-full bg-[#0B57D0] hover:bg-[#0842A0] disabled:opacity-50 text-white text-sm font-medium px-4 py-2 transition-colors";
const ghostBtn =
  "inline-flex items-center justify-center gap-2 rounded-full border border-[#DDE3EA] dark:border-[#333537] hover:bg-[#F0F4F9] dark:hover:bg-[#282A2C] text-sm font-medium px-4 py-2 text-[#444746] dark:text-[#C4C7C5] transition-colors";
const muted = "text-xs text-[#5F6368] dark:text-[#9AA0A6]";

async function callLab(body: Record<string, unknown>) {
  const res = await fetch("/api/ai/study-lab", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error || "Something went wrong. Please try again.");
  return data;
}

function shuffle(n: number): number[] {
  const a = Array.from({ length: n }, (_, i) => i);
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/* ------------------------------ Quiz Lab ------------------------------ */
const QuizLab: React.FC<StudyLabProps> = ({ track, onLogWeakSpot }) => {
  const online = useOnlineStatus();
  const [banks, setBanks] = useState<QuizBank[]>(() => loadBanks());
  const [queued, setQueued] = useState(() => loadQueue().length);
  const [topic, setTopic] = useState("");
  const [notes, setNotes] = useState("");
  const [count, setCount] = useState(5);
  const [difficulty, setDifficulty] = useState("mixed");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  const [active, setActive] = useState<QuizBank | null>(null);
  const [idx, setIdx] = useState(0);
  const [order, setOrder] = useState<number[]>([]);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);

  const refresh = () => {
    setBanks(loadBanks());
    setQueued(loadQueue().length);
  };

  useEffect(() => {
    const onOnline = () => setTimeout(refresh, 4000);
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, []);

  const generate = async () => {
    setError("");
    setInfo("");
    if (!topic.trim() && !notes.trim()) {
      setError("Enter a topic or paste some notes first.");
      return;
    }
    const req = { topic: topic.trim(), content: notes.trim(), count, difficulty, track };
    if (!online) {
      enqueueQuiz(req);
      setInfo("Saved. This quiz will be created automatically the next time you are online.");
      refresh();
      return;
    }
    setBusy(true);
    try {
      const bank = await requestQuiz(req);
      if (!addBank(bank)) setError("Quiz made, but your device storage is full so it could not be saved.");
      refresh();
      start(bank);
    } catch (e: any) {
      setError(e?.message || "Could not create the quiz.");
    } finally {
      setBusy(false);
    }
  };

  const start = (bank: QuizBank) => {
    setActive(bank);
    setIdx(0);
    setScore(0);
    setPicked(null);
    setFinished(false);
    setOrder(shuffle(bank.questions[0].options.length));
  };

  const q = active?.questions[idx];

  const choose = (displayPos: number) => {
    if (!q || picked !== null) return;
    const original = order[displayPos];
    setPicked(displayPos);
    const ok = original === q.correctIndex;
    if (ok) setScore((s) => s + 1);
    recordAnswer(q.subtopic, ok);
    if (!ok && onLogWeakSpot) onLogWeakSpot(q.subtopic || active?.topic || "Quiz", "quiz", q.stem);
  };

  const next = () => {
    if (!active) return;
    if (idx + 1 >= active.questions.length) {
      setFinished(true);
      return;
    }
    const n = idx + 1;
    setIdx(n);
    setPicked(null);
    setOrder(shuffle(active.questions[n].options.length));
  };

  if (active && finished) {
    const total = active.questions.length;
    return (
      <div className={`${card} space-y-4 text-center`}>
        <h3 className="font-display text-xl font-semibold">Quiz complete</h3>
        <p className="text-3xl font-bold text-[#0B57D0] dark:text-[#A8C7FA]">
          {score} / {total}
        </p>
        <p className={muted}>Missed topics were added to your weak spots so you can revisit them.</p>
        <div className="flex justify-center gap-2">
          <button className={primaryBtn} onClick={() => start(active)}>
            <RotateCcw className="w-4 h-4" /> Retry
          </button>
          <button className={ghostBtn} onClick={() => setActive(null)}>
            Back to banks
          </button>
        </div>
      </div>
    );
  }

  if (active && q) {
    const correctDisplay = order.findIndex((o) => o === q.correctIndex);
    return (
      <div className={`${card} space-y-4`}>
        <div className="flex items-center justify-between">
          <span className={muted}>
            {active.title} · Question {idx + 1} of {active.questions.length}
          </span>
          <button className={ghostBtn} onClick={() => setActive(null)}>
            Exit
          </button>
        </div>
        <p className="text-sm leading-relaxed whitespace-pre-wrap">{q.stem}</p>
        <div className="space-y-2">
          {order.map((orig, pos) => {
            const isCorrect = pos === correctDisplay;
            const isPicked = picked === pos;
            let cls = "border-[#DDE3EA] dark:border-[#333537] hover:bg-[#F0F4F9] dark:hover:bg-[#282A2C]";
            if (picked !== null) {
              if (isCorrect) cls = "border-green-500 bg-green-50 dark:bg-green-900/20";
              else if (isPicked) cls = "border-red-500 bg-red-50 dark:bg-red-900/20";
              else cls = "border-[#DDE3EA] dark:border-[#333537] opacity-60";
            }
            return (
              <button
                key={pos}
                onClick={() => choose(pos)}
                disabled={picked !== null}
                className={`w-full text-left rounded-xl border px-4 py-3 text-sm transition-colors flex gap-3 ${cls}`}
              >
                <span className="font-semibold">{String.fromCharCode(65 + pos)}.</span>
                <span>{q.options[orig]}</span>
              </button>
            );
          })}
        </div>
        {picked !== null && (
          <div className="rounded-xl bg-[#F0F4F9] dark:bg-[#282A2C] p-4 text-sm space-y-2">
            <p className="font-semibold flex items-center gap-2">
              {picked === correctDisplay ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-green-600" /> Correct
                </>
              ) : (
                <>
                  <XCircle className="w-4 h-4 text-red-600" /> Not quite. The answer is {String.fromCharCode(65 + correctDisplay)}.
                </>
              )}
            </p>
            <p className="leading-relaxed">{q.explanation}</p>
            <button className={primaryBtn} onClick={next}>
              {idx + 1 >= active.questions.length ? "See results" : "Next question"}
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className={`${card} space-y-3`}>
        <h3 className="font-display text-lg font-semibold flex items-center gap-2">
          <ListChecks className="w-5 h-5 text-[#0B57D0] dark:text-[#A8C7FA]" /> Make a practice quiz
        </h3>
        <input className={input} placeholder="Topic, e.g. Heart failure management" value={topic} onChange={(e) => setTopic(e.target.value)} />
        <textarea
          className={`${input} min-h-[90px]`}
          placeholder="Optional: paste lecture notes and the questions will be built from them"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
        <div className="flex flex-wrap gap-3 items-center">
          <label className={muted}>
            Questions{" "}
            <select className={input + " !w-auto inline-block"} value={count} onChange={(e) => setCount(Number(e.target.value))}>
              {[5, 8, 10].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          <label className={muted}>
            Level{" "}
            <select className={input + " !w-auto inline-block"} value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
              <option value="easy">Easy</option>
              <option value="mixed">Mixed</option>
              <option value="hard">Hard</option>
            </select>
          </label>
          <button className={primaryBtn} onClick={generate} disabled={busy}>
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : online ? <Sparkles className="w-4 h-4" /> : <CloudOff className="w-4 h-4" />}
            {online ? "Create quiz" : "Queue for when I'm online"}
          </button>
        </div>
        {error && <p className="text-sm text-red-600">{error}</p>}
        {info && <p className="text-sm text-green-700 dark:text-green-400">{info}</p>}
        {queued > 0 && <p className={muted}>{queued} quiz request(s) waiting for a connection.</p>}
      </div>

      <div className={`${card} space-y-3`}>
        <h3 className="font-display text-lg font-semibold">Saved quizzes (work offline)</h3>
        {banks.length === 0 ? (
          <p className={muted}>No saved quizzes yet. Create one above and it stays on this device.</p>
        ) : (
          banks.map((b) => (
            <div key={b.id} className="flex items-center justify-between gap-3 rounded-xl border border-[#DDE3EA] dark:border-[#333537] px-4 py-3">
              <div className="min-w-0">
                <p className="text-sm font-medium truncate">{b.title}</p>
                <p className={muted}>
                  {b.questions.length} questions · {new Date(b.createdAt).toLocaleDateString()}
                </p>
              </div>
              <div className="flex gap-2 shrink-0">
                <button className={primaryBtn} onClick={() => start(b)}>
                  Practice
                </button>
                <button
                  aria-label="Delete quiz"
                  className={ghostBtn}
                  onClick={() => {
                    deleteBank(b.id);
                    refresh();
                  }}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

/* ----------------------------- Teach-back ----------------------------- */
const TeachBack: React.FC<StudyLabProps> = ({ track }) => {
  const online = useOnlineStatus();
  const [topic, setTopic] = useState("");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [r, setR] = useState<any>(null);

  const grade = async () => {
    setError("");
    setR(null);
    setBusy(true);
    try {
      setR(await callLab({ action: "teachback", topic, explanation: text, track }));
    } catch (e: any) {
      setError(e?.message);
    } finally {
      setBusy(false);
    }
  };

  const List = ({ title, items }: { title: string; items?: string[] }) =>
    items && items.length ? (
      <div>
        <p className="text-sm font-semibold mb-1">{title}</p>
        <ul className="list-disc pl-5 text-sm space-y-1">
          {items.map((x, i) => (
            <li key={i}>{x}</li>
          ))}
        </ul>
      </div>
    ) : null;

  return (
    <div className="space-y-5">
      <div className={`${card} space-y-3`}>
        <h3 className="font-display text-lg font-semibold flex items-center gap-2">
          <Brain className="w-5 h-5 text-[#0B57D0] dark:text-[#A8C7FA]" /> Teach it back
        </h3>
        <p className={muted}>
          Explain a topic in your own words, as if teaching a classmate, with no notes. The AI grades it and points out gaps and misconceptions.
        </p>
        <input className={input} placeholder="Topic, e.g. Mechanism of action of ACE inhibitors" value={topic} onChange={(e) => setTopic(e.target.value)} />
        <textarea className={`${input} min-h-[160px]`} placeholder="Type your explanation here..." value={text} onChange={(e) => setText(e.target.value)} />
        <button className={primaryBtn} onClick={grade} disabled={busy || !online || !topic.trim()}>
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
          {online ? "Grade my explanation" : "Needs internet"}
        </button>
        {error && <p className="text-sm text-red-600">{error}</p>}
      </div>
      {r && (
        <div className={`${card} space-y-4`}>
          <p className="text-3xl font-bold text-[#0B57D0] dark:text-[#A8C7FA]">{r.score}/100</p>
          <p className="text-sm">{r.verdict}</p>
          <List title="What you got right" items={r.strengths} />
          <List title="Gaps to fill" items={r.gaps} />
          <List title="Misconceptions" items={r.misconceptions} />
          {r.modelAnswer && (
            <div>
              <p className="text-sm font-semibold mb-1">A strong answer looks like</p>
              <p className="text-sm leading-relaxed whitespace-pre-wrap">{r.modelAnswer}</p>
            </div>
          )}
          {r.followUpQuestion && (
            <p className="text-sm rounded-xl bg-[#F0F4F9] dark:bg-[#282A2C] p-3">
              <strong>Now try:</strong> {r.followUpQuestion}
            </p>
          )}
        </div>
      )}
    </div>
  );
};

/* ------------------------------ Socratic ------------------------------ */
interface Turn {
  role: "tutor" | "student";
  text: string;
}
const Socratic: React.FC<StudyLabProps> = ({ track }) => {
  const online = useOnlineStatus();
  const [topic, setTopic] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [answer, setAnswer] = useState("");
  const [hint, setHint] = useState("");
  const [showHint, setShowHint] = useState(false);
  const [summary, setSummary] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => endRef.current?.scrollIntoView({ behavior: "smooth" }), [turns, summary]);

  const step = async (history: Turn[]) => {
    setBusy(true);
    setError("");
    try {
      const d = await callLab({ action: "socratic", topic, transcript: history, track });
      const tutorText = [d.feedback, d.question].filter(Boolean).join("\n\n");
      setTurns([...history, { role: "tutor", text: tutorText }]);
      setHint(d.hint || "");
      setShowHint(false);
      if (d.done) setSummary(d.summary || "Session complete.");
    } catch (e: any) {
      setError(e?.message);
    } finally {
      setBusy(false);
    }
  };

  const send = () => {
    if (!answer.trim() || busy) return;
    const history: Turn[] = [...turns, { role: "student", text: answer.trim() }];
    setTurns(history);
    setAnswer("");
    void step(history);
  };

  return (
    <div className={`${card} space-y-3`}>
      <h3 className="font-display text-lg font-semibold flex items-center gap-2">
        <MessageCircleQuestion className="w-5 h-5 text-[#0B57D0] dark:text-[#A8C7FA]" /> Socratic tutor
      </h3>
      <p className={muted}>The tutor never lectures. It asks one question at a time and gives hints, not answers, so you do the thinking.</p>
      {turns.length === 0 ? (
        <div className="flex gap-2">
          <input className={input} placeholder="Topic, e.g. Causes of a raised JVP" value={topic} onChange={(e) => setTopic(e.target.value)} />
          <button className={primaryBtn} disabled={!topic.trim() || busy || !online} onClick={() => step([])}>
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : "Start"}
          </button>
        </div>
      ) : (
        <>
          <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
            {turns.map((t, i) => (
              <div key={i} className={`text-sm rounded-xl p-3 whitespace-pre-wrap ${t.role === "tutor" ? "bg-[#F0F4F9] dark:bg-[#282A2C]" : "bg-[#D3E3FD] dark:bg-[#0B3A7A] ml-8"}`}>
                {t.text}
              </div>
            ))}
            {summary && <div className="text-sm rounded-xl p-3 border border-green-500 whitespace-pre-wrap">{summary}</div>}
            <div ref={endRef} />
          </div>
          {!summary && (
            <>
              <textarea className={`${input} min-h-[70px]`} placeholder="Your answer..." value={answer} onChange={(e) => setAnswer(e.target.value)} />
              <div className="flex gap-2 flex-wrap">
                <button className={primaryBtn} onClick={send} disabled={busy || !online || !answer.trim()}>
                  {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : "Send"}
                </button>
                {hint && (
                  <button className={ghostBtn} onClick={() => setShowHint(true)}>
                    <Lightbulb className="w-4 h-4" /> Hint
                  </button>
                )}
              </div>
              {showHint && <p className="text-sm italic">{hint}</p>}
            </>
          )}
          <button
            className={ghostBtn}
            onClick={() => {
              setTurns([]);
              setSummary("");
              setHint("");
            }}
          >
            New topic
          </button>
        </>
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );
};

/* ------------------------------ Mnemonics ------------------------------ */
const Mnemonics: React.FC<StudyLabProps> = ({ track }) => {
  const online = useOnlineStatus();
  const [topic, setTopic] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [r, setR] = useState<any>(null);

  const go = async () => {
    setBusy(true);
    setError("");
    setR(null);
    try {
      setR(await callLab({ action: "mnemonic", topic, content: notes, track }));
    } catch (e: any) {
      setError(e?.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className={`${card} space-y-3`}>
        <h3 className="font-display text-lg font-semibold flex items-center gap-2">
          <Lightbulb className="w-5 h-5 text-[#0B57D0] dark:text-[#A8C7FA]" /> Mnemonic maker
        </h3>
        <input className={input} placeholder="What do you need to remember? e.g. Cranial nerves" value={topic} onChange={(e) => setTopic(e.target.value)} />
        <textarea className={`${input} min-h-[80px]`} placeholder="Optional: paste the exact list or facts" value={notes} onChange={(e) => setNotes(e.target.value)} />
        <button className={primaryBtn} onClick={go} disabled={busy || !online || (!topic.trim() && !notes.trim())}>
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
          {online ? "Make mnemonics" : "Needs internet"}
        </button>
        {error && <p className="text-sm text-red-600">{error}</p>}
      </div>
      {r?.mnemonics?.map((m: any, i: number) => (
        <div key={i} className={`${card} space-y-2`}>
          <p className={muted}>{m.style}</p>
          <p className="text-base font-medium whitespace-pre-wrap">{m.text}</p>
          <p className="text-sm whitespace-pre-wrap">{m.mapping}</p>
        </div>
      ))}
      {r?.recallTip && <p className="text-sm rounded-xl bg-[#F0F4F9] dark:bg-[#282A2C] p-3">{r.recallTip}</p>}
    </div>
  );
};

/* ----------------------------- Focus & stats ----------------------------- */
const Focus: React.FC = () => {
  const [stats, setStats] = useState<StudyStats>(() => loadStats());
  const [minutes, setMinutes] = useState(25);
  const [endAt, setEndAt] = useState<number | null>(null);
  const [left, setLeft] = useState(0);
  const [paused, setPaused] = useState(false);
  const [doneMsg, setDoneMsg] = useState("");

  useEffect(() => {
    if (!endAt || paused) return;
    const t = setInterval(() => {
      const remaining = Math.max(0, endAt - Date.now());
      setLeft(remaining);
      if (remaining === 0) {
        addFocusMinutes(minutes);
        setStats(loadStats());
        setEndAt(null);
        setDoneMsg(`Nice work. ${minutes} focused minutes logged.`);
      }
    }, 500);
    return () => clearInterval(t);
  }, [endAt, paused, minutes]);

  const startTimer = () => {
    setDoneMsg("");
    setPaused(false);
    setEndAt(Date.now() + minutes * 60_000);
    setLeft(minutes * 60_000);
  };
  const togglePause = () => {
    if (!endAt) return;
    if (paused) {
      setEndAt(Date.now() + left);
      setPaused(false);
    } else {
      setLeft(Math.max(0, endAt - Date.now()));
      setPaused(true);
    }
  };

  const days = useMemo(() => {
    const out: { key: string; label: string; minutes: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      out.push({ key, label: d.toLocaleDateString(undefined, { weekday: "short" }), minutes: stats.days[key]?.minutes || 0 });
    }
    return out;
  }, [stats]);
  const maxMin = Math.max(30, ...days.map((d) => d.minutes));
  const today = stats.days[new Date().toISOString().slice(0, 10)] || { minutes: 0, answered: 0, correct: 0 };
  const weak = Object.entries(stats.bySubtopic)
    .map(([name, v]) => ({ name, ...v, total: v.right + v.wrong }))
    .filter((x) => x.wrong > 0)
    .sort((a, b) => b.wrong / b.total - a.wrong / a.total || b.wrong - a.wrong)
    .slice(0, 5);
  const mm = String(Math.floor(left / 60000)).padStart(2, "0");
  const ss = String(Math.floor((left % 60000) / 1000)).padStart(2, "0");

  return (
    <div className="space-y-5">
      <div className={`${card} space-y-4 text-center`}>
        <h3 className="font-display text-lg font-semibold flex items-center justify-center gap-2">
          <Timer className="w-5 h-5 text-[#0B57D0] dark:text-[#A8C7FA]" /> Focus timer
        </h3>
        <p className="text-5xl font-bold tabular-nums">{endAt || paused ? `${mm}:${ss}` : `${String(minutes).padStart(2, "0")}:00`}</p>
        {!endAt && !paused && (
          <div className="flex justify-center gap-2">
            {[15, 25, 45, 60].map((m) => (
              <button key={m} className={m === minutes ? primaryBtn : ghostBtn} onClick={() => setMinutes(m)}>
                {m}m
              </button>
            ))}
          </div>
        )}
        <div className="flex justify-center gap-2">
          {!endAt && !paused ? (
            <button className={primaryBtn} onClick={startTimer}>
              <Play className="w-4 h-4" /> Start
            </button>
          ) : (
            <>
              <button className={primaryBtn} onClick={togglePause}>
                {paused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />} {paused ? "Resume" : "Pause"}
              </button>
              <button
                className={ghostBtn}
                onClick={() => {
                  setEndAt(null);
                  setPaused(false);
                }}
              >
                Cancel
              </button>
            </>
          )}
        </div>
        {doneMsg && <p className="text-sm text-green-700 dark:text-green-400">{doneMsg}</p>}
      </div>

      <div className={`${card} space-y-4`}>
        <div className="grid grid-cols-3 gap-3 text-center">
          <div>
            <p className="text-2xl font-bold flex items-center justify-center gap-1">
              <Flame className="w-5 h-5 text-orange-500" />
              {currentStreak(stats)}
            </p>
            <p className={muted}>day streak</p>
          </div>
          <div>
            <p className="text-2xl font-bold">{today.minutes}</p>
            <p className={muted}>focus min today</p>
          </div>
          <div>
            <p className="text-2xl font-bold">{today.answered ? Math.round((today.correct / today.answered) * 100) + "%" : "–"}</p>
            <p className={muted}>quiz accuracy today</p>
          </div>
        </div>
        <div className="flex items-end gap-2 h-24">
          {days.map((d) => (
            <div key={d.key} className="flex-1 flex flex-col items-center justify-end h-full">
              <div className="w-full rounded-t bg-[#0B57D0] dark:bg-[#A8C7FA]" style={{ height: `${(d.minutes / maxMin) * 100}%`, minHeight: d.minutes ? 4 : 0 }} title={`${d.minutes} min`} />
              <span className={muted}>{d.label}</span>
            </div>
          ))}
        </div>
        {weak.length > 0 && (
          <div>
            <p className="text-sm font-semibold mb-1">Weakest quiz topics</p>
            <ul className="text-sm space-y-1">
              {weak.map((w) => (
                <li key={w.name}>
                  {w.name} <span className={muted}>({w.wrong} wrong of {w.total})</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
};

/* -------------------------------- Shell -------------------------------- */
export const StudyLab: React.FC<StudyLabProps> = (props) => {
  const [tab, setTab] = useState<Tab>("quiz");
  const tabs: { id: Tab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: "quiz", label: "Quiz Lab", icon: ListChecks },
    { id: "teachback", label: "Teach-back", icon: Brain },
    { id: "socratic", label: "Socratic", icon: MessageCircleQuestion },
    { id: "mnemonic", label: "Mnemonics", icon: Lightbulb },
    { id: "focus", label: "Focus & Stats", icon: Timer },
  ];
  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 text-[#1F1F1F] dark:text-[#E3E3E3]">
      <div className="max-w-3xl mx-auto space-y-5">
        <div>
          <h2 className="font-display text-2xl font-semibold">Study Lab</h2>
          <p className={muted}>AI study tools. Saved quizzes, the timer and your stats work offline. AI answers are a study aid, not clinical advice.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {tabs.map((t) => (
            <button key={t.id} onClick={() => setTab(t.id)} className={tab === t.id ? primaryBtn : ghostBtn}>
              <t.icon className="w-4 h-4" /> {t.label}
            </button>
          ))}
        </div>
        {tab === "quiz" && <QuizLab {...props} />}
        {tab === "teachback" && <TeachBack {...props} />}
        {tab === "socratic" && <Socratic {...props} />}
        {tab === "mnemonic" && <Mnemonics {...props} />}
        {tab === "focus" && <Focus />}
      </div>
    </div>
  );
};
