// Local-first storage for Study Lab: quiz banks, study stats and the "ask later" queue.
// Everything lives in localStorage so it works with no data or Wi-Fi.

export interface QuizQuestion {
  stem: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  subtopic: string;
}

export interface QuizBank {
  id: string;
  title: string;
  topic: string;
  createdAt: number;
  questions: QuizQuestion[];
}

export interface StudyDay {
  minutes: number;
  answered: number;
  correct: number;
}

export interface StudyStats {
  days: Record<string, StudyDay>;
  bySubtopic: Record<string, { right: number; wrong: number }>;
}

export interface QueuedQuizRequest {
  id: string;
  kind: "mcq";
  topic: string;
  content: string;
  count: number;
  difficulty: string;
  track: string;
  createdAt: number;
}

export const STUDY_KEYS = {
  banks: "meridian_med_quizbanks_v1",
  stats: "meridian_med_studystats_v1",
  queue: "meridian_med_ai_queue_v2",
  noticeAck: "meridian_med_notice_ack_v1",
} as const;

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false; // storage full or blocked
  }
}

export const todayKey = () => new Date().toISOString().slice(0, 10);

export const loadBanks = () => read<QuizBank[]>(STUDY_KEYS.banks, []);
export const saveBanks = (banks: QuizBank[]) => write(STUDY_KEYS.banks, banks);

export function addBank(bank: QuizBank): boolean {
  return saveBanks([bank, ...loadBanks()].slice(0, 60));
}

export function deleteBank(id: string) {
  saveBanks(loadBanks().filter((b) => b.id !== id));
}

export const loadStats = () =>
  read<StudyStats>(STUDY_KEYS.stats, { days: {}, bySubtopic: {} });

export function recordAnswer(subtopic: string, correct: boolean) {
  const stats = loadStats();
  const day = todayKey();
  const d = stats.days[day] || { minutes: 0, answered: 0, correct: 0 };
  d.answered += 1;
  if (correct) d.correct += 1;
  stats.days[day] = d;
  const key = (subtopic || "General").slice(0, 60);
  const s = stats.bySubtopic[key] || { right: 0, wrong: 0 };
  if (correct) s.right += 1;
  else s.wrong += 1;
  stats.bySubtopic[key] = s;
  write(STUDY_KEYS.stats, stats);
}

export function addFocusMinutes(minutes: number) {
  const stats = loadStats();
  const day = todayKey();
  const d = stats.days[day] || { minutes: 0, answered: 0, correct: 0 };
  d.minutes += minutes;
  stats.days[day] = d;
  write(STUDY_KEYS.stats, stats);
}

// Consecutive days (ending today or yesterday) with any study activity.
export function currentStreak(stats: StudyStats): number {
  let streak = 0;
  const d = new Date();
  const active = (k: string) => {
    const x = stats.days[k];
    return !!x && (x.minutes > 0 || x.answered > 0);
  };
  if (!active(d.toISOString().slice(0, 10))) d.setDate(d.getDate() - 1);
  while (active(d.toISOString().slice(0, 10))) {
    streak += 1;
    d.setDate(d.getDate() - 1);
  }
  return streak;
}

// ---- "Ask later" queue ----
export const loadQueue = () => read<QueuedQuizRequest[]>(STUDY_KEYS.queue, []);
export const saveQueue = (q: QueuedQuizRequest[]) => write(STUDY_KEYS.queue, q);

export function enqueueQuiz(req: Omit<QueuedQuizRequest, "id" | "createdAt" | "kind">) {
  const item: QueuedQuizRequest = {
    ...req,
    kind: "mcq",
    id: `q-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    createdAt: Date.now(),
  };
  saveQueue([...loadQueue(), item].slice(-20));
  return item;
}

export async function requestQuiz(req: {
  topic: string;
  content: string;
  count: number;
  difficulty: string;
  track: string;
}): Promise<QuizBank> {
  const res = await fetch("/api/ai/study-lab", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "mcq", ...req }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error || "Could not create the quiz.");
  const questions = (data.questions || []) as QuizQuestion[];
  if (!questions.length) throw new Error("The AI returned no usable questions. Try again.");
  return {
    id: `bank-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title: data.title || req.topic || "Practice quiz",
    topic: req.topic,
    createdAt: Date.now(),
    questions,
  };
}

let flushing = false;
// Sends queued quiz requests once back online; finished banks are saved for offline practice.
export async function flushQueue(): Promise<number> {
  if (flushing || (typeof navigator !== "undefined" && !navigator.onLine)) return 0;
  flushing = true;
  let done = 0;
  try {
    for (const item of loadQueue()) {
      try {
        const bank = await requestQuiz(item);
        addBank(bank);
        saveQueue(loadQueue().filter((q) => q.id !== item.id));
        done += 1;
      } catch {
        break; // stop on first failure; keep the rest queued
      }
    }
  } finally {
    flushing = false;
  }
  return done;
}

// ---- Backup helpers (used by the main Backup button) ----
export function exportStudyData() {
  return {
    banks: loadBanks(),
    stats: loadStats(),
  };
}

export function importStudyData(data: any) {
  if (!data || typeof data !== "object") return;
  if (Array.isArray(data.banks)) saveBanks(data.banks);
  if (data.stats && typeof data.stats === "object") write(STUDY_KEYS.stats, data.stats);
}
