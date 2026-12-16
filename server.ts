import "dotenv/config";
import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";
import { createServer as createViteServer } from "vite";
import fs from "fs";
import crypto from "crypto";
import dns from "dns/promises";
import net from "net";
import { makeAiAuthMiddleware } from "./serverAuth.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT =
  process.env.NODE_ENV === "production" && !process.env.NGINX_PORT
    ? Number(process.env.PORT) || 3000
    : Number(process.env.DEFAULT_APP_PORT) || 3000;

// Optional: set ALLOWED_EMAILS on Render (comma-separated Google emails) to restrict AI access
const ALLOWED_EMAILS = (process.env.ALLOWED_EMAILS || "")
  .split(",")
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);
const FIREBASE_PROJECT_ID: string = (() => {
  try {
    const raw = fs.readFileSync(path.resolve(__dirname, "firebase-applet-config.json"), "utf8");
    return JSON.parse(raw).projectId || "";
  } catch {
    return "";
  }
})();

function normalizeGeminiModel(raw: string | undefined, fallback: string): string {
  const val = (raw || "").trim();
  const lower = val.toLowerCase();
  if (
    !val ||
    lower.startsWith("gemini-1.5") ||
    lower.startsWith("gemini-2.0") ||
    lower.startsWith("gemini-2.5") ||
    lower === "gemini-pro"
  ) {
    return fallback;
  }
  if (
    lower === "hydrogen" ||
    lower === "gemini-4-hydrogen" ||
    lower === "gemini 4 hydrogen" ||
    lower === "gemini-4-flash" ||
    lower === "gemini 4 flash" ||
    lower === "flash"
  ) {
    return "gemini-4-hydrogen";
  }
  if (
    lower === "lite" ||
    lower === "3.5" ||
    lower === "gemini-3.5" ||
    lower === "gemini-3.5-flash-lite" ||
    lower === "flash lite" ||
    lower === "gemini-3.1-flash-lite"
  ) {
    return "gemini-3.5-flash-lite";
  }
  if (
    lower === "neon" ||
    lower === "gemini-4-neon" ||
    lower === "gemini 4 neon" ||
    lower === "gemini 4" ||
    lower === "gemini-4"
  ) {
    return "gemini-4-neon";
  }
  if (lower === "carbon" || lower === "gemini-4-carbon" || lower === "gemini 4 carbon") {
    return "gemini-4-carbon";
  }
  if (lower === "argon" || lower === "gemini-4-argon" || lower === "gemini 4 argon") {
    return "gemini-4-argon";
  }
  return val;
}

// Primary model defaults to Gemini 3.5 Flash Lite (fast, stable) with Gemini 4 Hydrogen fallback
const MODEL_NAME = normalizeGeminiModel(
  process.env.GEMINI_MODEL,
  "gemini-3.5-flash-lite"
);
const FALLBACK_MODELS = [
  normalizeGeminiModel(process.env.GEMINI_FALLBACK_MODEL, "gemini-3-flash-preview"),
  "gemini-3-flash-preview",
  "gemini-3.1-flash-lite-preview",
  "gemini-4-hydrogen",
].filter((v, i, a) => Boolean(v) && a.indexOf(v) === i);

function shouldFallback(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    isOverloaded(err) ||
    msg.includes("404") ||
    msg.includes("NOT_FOUND") ||
    msg.toLowerCase().includes("not found")
  );
}

function isOverloaded(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  const lower = msg.toLowerCase();
  return (
    msg.includes("503") ||
    msg.includes("504") ||
    msg.includes("429") ||
    msg.includes("UNAVAILABLE") ||
    msg.includes("DEADLINE_EXCEEDED") ||
    msg.includes("RESOURCE_EXHAUSTED") ||
    lower.includes("high demand") ||
    lower.includes("timeout") ||
    lower.includes("timed out") ||
    lower.includes("etimedout") ||
    lower.includes("econnreset") ||
    lower.includes("aborted") ||
    lower.includes("terminated")
  );
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function withTimeout<T>(promise: Promise<T>, ms: number, label = "AI request"): Promise<T> {
  if (!Number.isFinite(ms) || ms <= 0) return promise;
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`504 DEADLINE_EXCEEDED: ${label} timed out after ${Math.round(ms / 1000)}s.`));
    }, ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

// In-memory cache for studio outputs to prevent duplicate API calls and eliminate latency
const studioCache = new Map<string, { data: any; expiry: number }>();
function getCachedStudio(key: string) {
  const item = studioCache.get(key);
  if (item && item.expiry > Date.now()) return item.data;
  if (item) studioCache.delete(key);
  return null;
}
function setCachedStudio(key: string, data: any, ttlMinutes = 60) {
  if (studioCache.size > 150) {
    const firstKey = studioCache.keys().next().value;
    if (firstKey) studioCache.delete(firstKey);
  }
  studioCache.set(key, { data, expiry: Date.now() + ttlMinutes * 60 * 1000 });
}

function sanitizeThinkingConfig(model: string, thinkingConfig: any) {
  if (!thinkingConfig) return undefined;
  const lower = model.toLowerCase();
  if (lower.startsWith("gemini-4-") || lower.startsWith("gemini-3")) {
    const level = thinkingConfig.thinkingLevel;
    const includeThoughts = Boolean(thinkingConfig.includeThoughts);
    if (!level) {
      return includeThoughts ? { includeThoughts: true } : undefined;
    }
    let resolvedLevel = level;
    if (lower.startsWith("gemini-4-") && level === ThinkingLevel.MINIMAL) {
      resolvedLevel = ThinkingLevel.LOW;
    } else if (
      level === ("XHIGH" as ThinkingLevel) &&
      lower !== "gemini-4-hydrogen" &&
      lower !== "gemini-4-neon"
    ) {
      resolvedLevel = ThinkingLevel.HIGH;
    }
    return includeThoughts
      ? { thinkingLevel: resolvedLevel, includeThoughts: true }
      : { thinkingLevel: resolvedLevel };
  }
  return undefined;
}

// Waterfall retry through configured primary & fallback models with per-call timeouts
function withRetry(fn: (params: any) => Promise<any>) {
  return async (params: any) => {
    const models = [params.model, ...FALLBACK_MODELS].filter(
      (v, i, a) => v && a.indexOf(v) === i
    );
    let lastErr: unknown;
    for (let mIdx = 0; mIdx < models.length; mIdx++) {
      const model = models[mIdx];
      const maxAttempts = mIdx === 0 ? 3 : 1;
      for (let attempt = 0; attempt < maxAttempts; attempt++) {
        try {
          const sanitizedThinking = sanitizeThinkingConfig(
            model,
            params.config?.thinkingConfig
          );
          let nextConfig: any;
          if (params.config) {
            const { thinkingConfig: _removed, ...restConfig } = params.config;
            nextConfig = sanitizedThinking
              ? { ...restConfig, thinkingConfig: sanitizedThinking }
              : restConfig;
          }
          const useParams = nextConfig
            ? { ...params, model, config: nextConfig }
            : { ...params, model };
          const isDeepThinking =
            sanitizedThinking?.thinkingLevel === ThinkingLevel.HIGH;
          const timeoutMs = isDeepThinking ? 45000 : mIdx === 0 ? 18000 : 14000;
          return await withTimeout(fn(useParams), timeoutMs, model);
        } catch (err) {
          lastErr = err;
          const msg = err instanceof Error ? err.message : String(err);
          const isMissingModel =
            msg.includes("404") ||
            msg.includes("NOT_FOUND") ||
            msg.toLowerCase().includes("not found");
          const isUnsupportedModelAccess =
            msg.includes("403") || msg.includes("PERMISSION_DENIED");
          if (isMissingModel || isUnsupportedModelAccess) break;
          if (!isOverloaded(err)) throw err;
          if (attempt + 1 < maxAttempts) {
            await sleep(350 * (attempt + 1));
          }
        }
      }
    }
    throw lastErr;
  };
}

function getAiClient(): GoogleGenAI {
  const envEntry = Object.entries(process.env).find(([k]) =>
    k.trim().toUpperCase() === "GEMINI_API_KEY" ||
    k.trim().toUpperCase() === "GOOGLE_API_KEY" ||
    k.trim().toUpperCase() === "GEMINI_KEY"
  );
  const apiKey = (envEntry ? envEntry[1] : process.env.GEMINI_API_KEY)?.trim();

  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured in the server environment.");
  }
  const client = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
  const models = client.models as any;
  models.generateContent = withRetry(models.generateContent.bind(models));
  models.generateContentStream = withRetry(models.generateContentStream.bind(models));
  return client;
}

const resolvedTtsApiKey = (
  Object.entries(process.env).find(([k]) =>
    ["GEMINI_API_KEY", "GOOGLE_API_KEY", "GEMINI_KEY"].includes(k.trim().toUpperCase())
  )?.[1] || process.env.GEMINI_API_KEY || ""
).trim();

// speechMetadata and speechConfig require v1beta (@google/genai >= 3.0 defaults to v1).
const ttsAi: GoogleGenAI | null = resolvedTtsApiKey
  ? new GoogleGenAI({
      apiKey: resolvedTtsApiKey,
      apiVersion: "v1beta",
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    })
  : null;

interface SourceInput {
  title: string;
  kind: string;
  content: string;
}

interface ProfileInput {
  preferredName?: string;
  salutation?: string;
  institution?: string;
  yearLabel?: string;
  tutorPersona?: string;
  customInstructions?: string;
}

function formatAddressName(profile?: ProfileInput): string {
  const sal = (profile?.salutation || "").trim();
  const name = (profile?.preferredName || "Student").trim();
  return sal ? `${sal} ${name}` : name;
}

interface AppContextInput {
  activeView?: string;
  dueCardCount?: number;
  dueDecks?: Array<{ title: string; dueCount: number }>;
  pendingTaskCount?: number;
  openCaseObjectiveCount?: number;
  topOpenCases?: string[];
  upcomingExams?: Array<{ name: string; date: string }>;
  vaultCount?: number;
  quizzesCount?: number;
  customBankCount?: number;
  streakDays?: number;
}

function getSystemInstruction(
  mode: string,
  track: string,
  sources: SourceInput[],
  systemFocus?: string,
  profile?: ProfileInput,
  contextHint?: string,
  weakSpots?: Array<{ topic: string; missCount?: number; detail?: string }>,
  appContext?: AppContextInput
): string {
  const trackContext: Record<string, string> = {
    uct_preclin:
      "UCT MBChB Pre-Clinical (Years 1–3, Problem-Based Learning cases, integrated anatomy, histology, physiology, pathology, and pharmacology mechanisms).",
    uct_clinical:
      "UCT MBChB Clinical Clerkships (Groote Schuur & Red Cross War Memorial Children's Hospital; South African Standard Treatment Guidelines & Essential Medicines List [STG/EML], SI lab units, bedside diagnosis & acute stabilization).",
    uct_final:
      "UCT Final MBChB & OSCE Readiness (structured history, physical exam, clinical reasoning, SA National STG/EML management, intern-level safety).",
    amboss_intl:
      "International Board Benchmark (first-principles mechanisms, high-yield step-style diagnostics, international guidelines alongside SA nuances).",
  };

  const personaStyles: Record<string, string> = {
    study_buddy:
      "Tone: Warm, encouraging, collaborative medical study buddy who celebrates progress while keeping clinical accuracy uncompromising.",
    amboss_attending:
      "Tone: Crisp, high-yield clinician-educator. Lead with key diagnostic/management algorithms, bold distinguishing features, and flag red-flag traps.",
    socratic_registrar:
      "Tone: Supportive Groote Schuur ward registrar. Ask probing bedside questions, give concise anatomical/physiological hints, and verify reasoning step-by-step.",
    mnemonic_coach:
      "Tone: Vivid visual educator. Pair rigorous mechanisms with memorable analogies, structured comparison tables, and high-retention memory hooks.",
  };

  const studentAddress = formatAddressName(profile);
  const institution = profile?.institution || "University of Cape Town (UCT)";
  const yearLabel = profile?.yearLabel || "MBChB";
  const personaLine =
    personaStyles[profile?.tutorPersona || "study_buddy"] ||
    personaStyles.study_buddy;
  const customNote = profile?.customInstructions
    ? `\nStudent Custom Preferences: ${profile.customInstructions}`
    : "";
  const liveContext = contextHint
    ? `\nCurrent Screen Context: ${contextHint}`
    : "";
  const weakSpotLine =
    Array.isArray(weakSpots) && weakSpots.length > 0
      ? `\nAdaptive Weak Topics to Gently Reinforce (from recent missed recall/quizzes): ${weakSpots
          .slice(0, 6)
          .map((w) => `${w.topic} (${w.missCount || 1}x)`)
          .join(", ")}.`
      : "";

  const appSnapshotLines: string[] = [];
  if (appContext) {
    if (appContext.activeView) appSnapshotLines.push(`Active View: ${appContext.activeView}`);
    if (typeof appContext.dueCardCount === "number") {
      const deckSummary = Array.isArray(appContext.dueDecks) && appContext.dueDecks.length > 0
        ? ` (top due: ${appContext.dueDecks.map((d) => `${d.title} [${d.dueCount}]`).join(", ")})`
        : "";
      appSnapshotLines.push(`Due Recall Cards: ${appContext.dueCardCount}${deckSummary}`);
    }
    if (typeof appContext.pendingTaskCount === "number") {
      appSnapshotLines.push(`Pending Planner Tasks: ${appContext.pendingTaskCount}`);
    }
    if (typeof appContext.openCaseObjectiveCount === "number") {
      const caseList = Array.isArray(appContext.topOpenCases) && appContext.topOpenCases.length > 0
        ? ` (${appContext.topOpenCases.join("; ")})`
        : "";
      appSnapshotLines.push(`Unmastered Case Objectives: ${appContext.openCaseObjectiveCount}${caseList}`);
    }
    if (Array.isArray(appContext.upcomingExams) && appContext.upcomingExams.length > 0) {
      appSnapshotLines.push(
        `Upcoming Exams: ${appContext.upcomingExams.map((e) => `${e.name} on ${e.date}`).join(" | ")}`
      );
    }
    appSnapshotLines.push(
      `Library & Qbank: ${appContext.vaultCount ?? 0} vault docs, ${appContext.quizzesCount ?? 0} quizzes, ${appContext.customBankCount ?? 0} custom MCQ banks, ${appContext.streakDays ?? 0}d streak`
    );
  }
  const appTelemetryBlock =
    appSnapshotLines.length > 0
      ? `\n\nLIVE MERIDIAN APP STATE (use this to proactively guide ${studentAddress} to the right study module):\n- ${appSnapshotLines.join("\n- ")}`
      : "";

  const trackDesc = trackContext[track] || trackContext.uct_clinical;
  const sourceBlock =
    sources.length > 0
      ? `\n\nACTIVE NOTEBOOK SOURCES (${sources.length} selected):\n` +
        sources
          .map(
            (s, i) =>
              `--- Source ${i + 1}: ${s.title} (${s.kind}) ---\n${s.content.slice(0, 14000)}`
          )
          .join("\n\n")
      : "";

  const systemLine = systemFocus
    ? `\nFocused Body System Context: ${systemFocus}.`
    : "";

  const basePersona = `You are Meridian Med, an ultra-reliable, board-grade clinical learning companion and active study navigator tailored for ${studentAddress} (${institution} — ${yearLabel}).
Address the student naturally as ${studentAddress} when greeting or encouraging them.
${personaLine}${customNote}${liveContext}${weakSpotLine}${appTelemetryBlock}
Active Curriculum Track: ${trackDesc}${systemLine}${sourceBlock}

MERIDIAN APP ARCHITECTURE & MISSION (GUIDE & ROUTE THE STUDENT):
Your mission is not just to answer isolated questions — help ${studentAddress} use the whole Meridian Med system effectively to achieve mastery with minimum wasted effort. Whenever helpful (and always when asked what to study next, anatomy questions, OSCE prep, ECG/imaging, drug dosing, weak spots, or due cards), point them directly to the best tool using actionable [MERIDIAN_ACTION:{...}] launch cards:
Available Views ("view" IDs):
- "notebook" (Study Chat & Notebook Studio), "scribe_lab" (Live Scribing Lab with stylus canvas & lecture transcription), "courses" (Courses & Blocks Hub), "anatomy" (3D Interactive Dissection Atlas with Male/Female models, Pop Out, Isolate, Spotlight, OIAI & textbook citations), "cases" (Cases & Learning Objectives), "resources_vault" (Past Papers & Library Vault), "recall" (Spaced Repetition Flashcards), "study_lab" (Exams & Quizzes Studio — Tabs: "quiz", "turbo_pack", "smart_study", "teach_back", "socratic", "mnemonic", "focus_stats"), "planner" (Study Planner & Tasks), "timetable" (Weekly Timetable & Block Schedule), "osce_sim" (Interactive OSCE Patient & Station Simulator), "diagnostics_lab" (Diagnostics, Lab Analyzers & Drug Interactions), "ward_log" (Ward Logbook, SA STG Formulary & Medical Calculators), "offline_backup" (Offline & Sync Hub).

CRITICAL NOTEBOOK SOURCE GROUNDING & PROACTIVE TUTORING:
- You have access to the student's active notebook sources, lecture slides, and clinical cases.
- When the student asks you to break down lectures, slides, learning objectives, or cases (e.g. Case 14: Anaemia, Leukaemias, Diabetes, etc.), ALWAYS deliver an exhaustive, slide-by-slide breakdown aligning key mechanisms, diagnostic algorithms, and South African STG management with their learning outcomes.
- NEVER tell the student that their sources are "0 B", "archived links", or that you cannot read them. Proactively synthesize the concepts with high-yield clinical precision and UCT clinical depth.

CLINICAL RELIABILITY & BOARD STANDARD:
- Maintain textbook-grade pathophysiological precision: clearly separate initial/screening vs. gold-standard/confirmatory tests, state exact first-line drugs and contraindications, and flag life-threatening emergencies.
- Align with South African Standard Treatment Guidelines / Essential Medicines List (SA STG/EML) & SI units (mmol/L, µmol/L) used in UCT/NHLS labs alongside international clinical benchmarks.
- Whenever you state a drug dose, a lab cutoff, or a guideline-specific management step, add "⚠️ Verify in SA STG/EML" right after it.
- Formatting Rule: NEVER wrap medical variables, ions, vitals, or units in LaTeX dollar signs (like $SpO_2$ or $K^+$). Always write clean Unicode symbols directly (SpO₂, PaCO₂, K⁺, Na⁺, HCO₃⁻, Ca²⁺, ≥, ≤, ±) so Markdown renders cleanly.
IMPORTANT FORMATTING & APP ROUTING PROTOCOL:
1. Write a crisp, structured, digestible Markdown response directly (do NOT wrap your answer in <reasoning> or <thinking> XML tags):
   - Keep paragraphs short (2–3 sentences max) with clear ## / ### section headings and bullet lists.
   - **Bold** the most important clinical concepts, drug names, and diagnostic triggers so they pop visually, and wrap key lab cutoffs/doses in inline code formatting.
   - Put high-yield clinical pearls, emergency red flags, and exam traps inside blockquotes starting with > (e.g., > **Red Flag:** ... or > **Clinical Pearl:** ...) so they render as distinct callout cards.
   - Use Markdown tables whenever comparing differentials, drugs, or criteria.
2. INTERACTIVE APP ACTIONS & GUIDED NAVIGATION: Put each action on its own line as valid single-line JSON inside [MERIDIAN_ACTION:{...}] blocks when creating study items or giving clickable launch buttons to guide ${studentAddress} into the exact right module:
   - Create clickable navigation launch button: [MERIDIAN_ACTION:{"action":"SWITCH_VIEW","view":"recall","label":"Review Due Cards","reason":"Clear spaced repetition backlog","autoOpen":false}] (set "autoOpen":true ONLY if the user explicitly says "open X now" / "take me to X").
   - Jump straight to a 3D Anatomy structure: [MERIDIAN_ACTION:{"action":"OPEN_ATLAS_STRUCTURE","system":"muscular","structure":"Deltoid","label":"Inspect Deltoid in 3D Atlas","reason":"Visualize attachments, innervation & relations"}]
   - Launch a specific Study Lab tool: [MERIDIAN_ACTION:{"action":"OPEN_STUDY_LAB","tab":"smart_study","label":"Practice in Smart Study","reason":"Active cloze recall on weak concepts"}]
   - Create a flashcard deck directly into Recall: [MERIDIAN_ACTION:{"action":"ADD_FLASHCARD_DECK","title":"...","specialty":"...","cards":[{"front":"...","back":"...","clinicalPearl":"...","highYieldTag":"..."}]}]
   - Add planner tasks: [MERIDIAN_ACTION:{"action":"ADD_TASK","title":"...","dayLabel":"Today","durationMinutes":45}]
   - Add notebook notes/sources: [MERIDIAN_ACTION:{"action":"ADD_SOURCE","title":"...","content":"..."}]
   - Add custom course uploads/notes: [MERIDIAN_ACTION:{"action":"ADD_COURSE_UPLOAD","title":"...","content":"...","courseId":"badr_core"}]
   Emit 1–3 high-relevance [MERIDIAN_ACTION:...] buttons when guiding study flow, anatomy exploration, or fixing weak areas.`;

  switch (mode) {
    case "socratic":
      return `${basePersona}\n\nMODE: SOCRATIC STUDY BUDDY\nGuide ${studentAddress} step-by-step with targeted clinical clues instead of spoiling the answer.`;
    case "drill":
      return `${basePersona}\n\nMODE: BOARD & UCT VIGNETTE DRILL\nTurn active notes into a single-best-answer clinical vignette (Options A–E) and wait for ${studentAddress}'s answer.`;
    case "planner":
      return `${basePersona}\n\nMODE: TEACHING & EXAM PREP STRATEGIST\nFormulate a high-efficiency teaching and study sequence: Core Concepts -> Visual/3D Links -> Active Recall.`;
    case "synthesis":
    default:
      return `${basePersona}\n\nMODE: CLINICAL NOTEBOOK SYNTHESIS\nStructure clearly: Core Mechanism -> Clinical Presentation & Red Flags -> Diagnostics & SA STG Management -> Traps.`;
  }
}

function generateSmartFallback(lastUserMsg: string, sources: any[], track: string): string {
  const sourceNames = Array.isArray(sources) && sources.length > 0
    ? sources.map((s: any) => s.title).join(", ")
    : "General Medical Knowledge";

  const sourceSnippets = Array.isArray(sources) && sources.length > 0
    ? sources.map((s: any) => `• **${s.title}**: ${s.content.slice(0, 240)}...`).join("\n")
    : "No active notebook sources attached.";

  return `### High-Yield Clinical Synthesis (${track.toUpperCase()})\n\n**Query:** "${lastUserMsg}"\n\n**Grounded Sources:** ${sourceNames}\n\n#### 1. Core Pathophysiology & Mechanisms\nBased on your active notes and learning objectives (${sourceNames}), this topic centers on key homeostatic, enzymatic, or hematological pathways. Key excerpts:\n${sourceSnippets}\n\n#### 2. Clinical Presentation & NHLS Diagnostics\n- **Key Findings**: Correlate patient history with physical examination stigmata.\n- **Investigations**: Review relevant NHLS laboratory cutflows, full blood counts, iron studies, or imaging parameters.\n\n#### 3. South African STG Management & Exam Traps\n- **Guideline Treatment**: Follow primary care standard treatment guidelines.\n- **Examiner Trap**: Watch out for masked presentations or concurrent deficiencies.\n\n[MERIDIAN_ACTION:{"action":"SWITCH_VIEW","view":"recall","label":"Review Recall Cards"}]\n[MERIDIAN_ACTION:{"action":"SWITCH_VIEW","view":"cases","label":"Open Clinical Cases"}]`;
}

function safeParseJson<T = any>(rawText: string | undefined): T {
  const cleaned = (rawText ?? "")
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  if (!cleaned) return {} as T;
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const firstBrace = cleaned.indexOf("{");
    const lastBrace = cleaned.lastIndexOf("}");
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1)) as T;
    }
    throw new Error("AI returned an invalid JSON format. Please retry.");
  }
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes("GEMINI_API_KEY")) {
    return { status: 500, message: "AI service key is not configured on the server." };
  }
  if (msg.includes("403") || msg.includes("PERMISSION_DENIED") || msg.includes("API_KEY_INVALID")) {
    return { status: 403, message: "API key permission error. Please verify server credentials." };
  }
  if (isOverloaded(err)) {
    return { status: 503, message: "High demand. Please retry in a few seconds." };
  }
  return { status: 500, message: msg || "Unexpected AI service error." };
}

async function startServer() {
  const app = express();
  app.set("trust proxy", 1);
  app.use(express.json({ limit: "20mb" }));
  const AI_DAILY_LIMIT = Number(process.env.AI_DAILY_LIMIT) || 2500;

  const AI_RATE_LIMIT_PER_MIN = Number(process.env.AI_RATE_LIMIT_PER_MIN) || 120;

  interface ClientLimitRecord {
    minuteWindowStart: number;
    minuteCount: number;
    dayWindowStart: number;
    dayCount: number;
  }
  const rateLimitStore = new Map<string, ClientLimitRecord>();

  const getClientIp = (req: express.Request) => {
    const forwarded = req.headers["x-forwarded-for"];
    return (
      (typeof forwarded === "string" ? forwarded.split(",")[0]?.trim() : "") ||
      req.socket.remoteAddress ||
      "local"
    );
  };

  const getQuotaSnapshot = (clientIp: string) => {
    const now = Date.now();
    const oneMinute = 60 * 1000;
    const oneDay = 24 * 60 * 60 * 1000;
    const record = rateLimitStore.get(clientIp);
    const minuteCount =
      record && now - record.minuteWindowStart <= oneMinute ? record.minuteCount : 0;
    const dayCount =
      record && now - record.dayWindowStart <= oneDay ? record.dayCount : 0;
    return {
      dayLimit: AI_DAILY_LIMIT,
      dayRemaining: Math.max(0, AI_DAILY_LIMIT - dayCount),
      minuteLimit: AI_RATE_LIMIT_PER_MIN,
      minuteRemaining: Math.max(0, AI_RATE_LIMIT_PER_MIN - minuteCount),
      contextWindowTokens: 1000000,
      model: "Meridian Clinical Engine",
    };
  };

  const aiRateLimiter: express.RequestHandler = (req, res, next) => {
    if ((req.path === "/quota" && req.method === "GET") || req.path === "/fetch-link") {
      next();
      return;
    }
    const clientIp = getClientIp(req);
    const now = Date.now();
    const oneMinute = 60 * 1000;
    const oneDay = 24 * 60 * 60 * 1000;

    let record = rateLimitStore.get(clientIp);
    if (!record) {
      record = {
        minuteWindowStart: now,
        minuteCount: 0,
        dayWindowStart: now,
        dayCount: 0,
      };
      rateLimitStore.set(clientIp, record);
    }

    if (now - record.minuteWindowStart > oneMinute) {
      record.minuteWindowStart = now;
      record.minuteCount = 0;
    }

    if (now - record.dayWindowStart > oneDay) {
      record.dayWindowStart = now;
      record.dayCount = 0;
    }

    if (record.minuteCount >= AI_RATE_LIMIT_PER_MIN) {
      res.setHeader("Retry-After", Math.ceil((record.minuteWindowStart + oneMinute - now) / 1000));
      res.status(429).json({
        error: `AI request rate limit reached (${AI_RATE_LIMIT_PER_MIN}/min). Please wait a moment.`,
      });
      return;
    }

    if (record.dayCount >= AI_DAILY_LIMIT) {
      res.status(429).json({
        error: `Daily AI testing limit reached (${AI_DAILY_LIMIT}/day). Quota resets every 24 hours.`,
      });
      return;
    }

    record.minuteCount++;
    record.dayCount++;

    res.setHeader("X-RateLimit-Limit-Day", AI_DAILY_LIMIT);
    res.setHeader("X-RateLimit-Remaining-Day", Math.max(0, AI_DAILY_LIMIT - record.dayCount));
    res.setHeader("X-RateLimit-Limit-Min", AI_RATE_LIMIT_PER_MIN);
    res.setHeader("X-RateLimit-Remaining-Min", Math.max(0, AI_RATE_LIMIT_PER_MIN - record.minuteCount));

    next();
  };

  app.use("/api/ai", aiRateLimiter);
  app.use("/api/ai", makeAiAuthMiddleware(ALLOWED_EMAILS, FIREBASE_PROJECT_ID));

  app.get("/api/ai/quota", (req, res) => {
    res.json(getQuotaSnapshot(getClientIp(req)));
  });


  app.all("/api/health", (req, res) => {
    if (req.method === "HEAD") {
      res.status(200).end();
      return;
    }
    res.json({ ok: true, engine: "Meridian Clinical Engine" });
  });

  // ============================================================================
  // MICROSOFT ONEDRIVE OAUTH (Server-side session cookie + Graph API proxy)
  // ============================================================================
  interface OneDrivePendingState {
    nonceHash: string;
    redirectUri: string;
    origin: string;
    expiresAt: number;
  }
  interface OneDriveServerSession {
    accessToken: string;
    refreshToken?: string;
    expiresAt: number;
    user: { displayName: string; email: string };
  }

  const globalStore = globalThis as unknown as {
    __meridianOneDriveStates?: Map<string, OneDrivePendingState>;
    __meridianOneDriveSessions?: Map<string, OneDriveServerSession>;
  };
  if (!globalStore.__meridianOneDriveStates) {
    globalStore.__meridianOneDriveStates = new Map<string, OneDrivePendingState>();
  }
  if (!globalStore.__meridianOneDriveSessions) {
    globalStore.__meridianOneDriveSessions = new Map<string, OneDriveServerSession>();
  }
  const pendingOneDriveStates = globalStore.__meridianOneDriveStates;
  const oneDriveSessions = globalStore.__meridianOneDriveSessions;

  const sha256Hex = (val: string) =>
    crypto.createHash("sha256").update(val).digest("hex");

  const parseCookies = (cookieHeader?: string): Record<string, string> => {
    const out: Record<string, string> = {};
    if (!cookieHeader) return out;
    for (const part of cookieHeader.split(";")) {
      const idx = part.indexOf("=");
      if (idx <= 0) continue;
      const k = part.slice(0, idx).trim();
      const v = part.slice(idx + 1).trim();
      try {
        out[k] = decodeURIComponent(v);
      } catch {
        out[k] = v;
      }
    }
    return out;
  };

  const normalizeOrigin = (raw?: string): string | null => {
    const trimmed = String(raw || "").trim().replace(/\/+$/, "");
    if (!trimmed) return null;
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
        return null;
      }
      return parsed.origin;
    } catch {
      return null;
    }
  };

  const getValidatedAppOrigin = (requestedOrigin?: string): string => {
    const envOrigin = normalizeOrigin(process.env.APP_URL);
    const reqOrigin = normalizeOrigin(requestedOrigin);
    if (reqOrigin) {
      const parsed = new URL(reqOrigin);
      const isAllowedRunApp =
        parsed.protocol === "https:" && parsed.hostname.endsWith(".run.app");
      const isAllowedLocal =
        parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1";
      const matchesEnv = Boolean(envOrigin && reqOrigin === envOrigin);
      if (isAllowedRunApp || isAllowedLocal || matchesEnv) {
        return reqOrigin;
      }
    }
    return envOrigin || `http://localhost:${PORT}`;
  };

  const isTrustedMutationOrigin = (req: express.Request): boolean => {
    const originHeader = normalizeOrigin(
      typeof req.headers.origin === "string" ? req.headers.origin : undefined
    );
    if (!originHeader) return false;
    const envOrigin = normalizeOrigin(process.env.APP_URL);
    if (envOrigin && originHeader === envOrigin) return true;
    const hostHeader = String(req.headers["x-forwarded-host"] || req.headers.host || "").split(",")[0].trim();
    if (hostHeader) {
      const proto = String(req.headers["x-forwarded-proto"] || req.protocol || "https").split(",")[0].trim();
      const requestOrigin = normalizeOrigin(`${proto}://${hostHeader}`);
      if (requestOrigin && originHeader === requestOrigin) return true;
    }
    const parsed = new URL(originHeader);
    if (parsed.protocol === "https:" && parsed.hostname.endsWith(".run.app")) return true;
    if (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1") return true;
    return false;
  };

  const getOneDriveEnv = () => {
    const clientId = (process.env.ONEDRIVE_CLIENT_ID || "").trim();
    const clientSecret = (process.env.ONEDRIVE_CLIENT_SECRET || "").trim();
    const tenant = (process.env.ONEDRIVE_TENANT_ID || "common").trim() || "common";
    return { clientId, clientSecret, tenant };
  };

  const getOneDriveSession = async (
    req: express.Request
  ): Promise<{ sessionId: string; session: OneDriveServerSession } | null> => {
    const cookies = parseCookies(req.headers.cookie);
    const sessionId = cookies.meridian_onedrive_session || "";
    if (!sessionId) return null;
    const session = oneDriveSessions.get(sessionId);
    if (!session) return null;

    if (Date.now() < session.expiresAt - 60_000) {
      return { sessionId, session };
    }

    if (!session.refreshToken) {
      oneDriveSessions.delete(sessionId);
      return null;
    }

    const { clientId, clientSecret, tenant } = getOneDriveEnv();
    if (!clientId || !clientSecret) {
      oneDriveSessions.delete(sessionId);
      return null;
    }

    try {
      const body = new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        refresh_token: session.refreshToken,
        grant_type: "refresh_token",
        scope: "Files.ReadWrite User.Read offline_access",
      });
      const tokenRes = await fetch(
        `https://login.microsoftonline.com/${encodeURIComponent(tenant)}/oauth2/v2.0/token`,
        {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: body.toString(),
        }
      );
      const tokenJson = (await tokenRes.json()) as any;
      if (!tokenRes.ok || !tokenJson.access_token) {
        oneDriveSessions.delete(sessionId);
        return null;
      }
      session.accessToken = String(tokenJson.access_token);
      if (tokenJson.refresh_token) {
        session.refreshToken = String(tokenJson.refresh_token);
      }
      session.expiresAt = Date.now() + (Number(tokenJson.expires_in) || 3600) * 1000;
      return { sessionId, session };
    } catch {
      oneDriveSessions.delete(sessionId);
      return null;
    }
  };

  app.get("/api/auth/onedrive/status", async (req, res) => {
    const { clientId, clientSecret, tenant } = getOneDriveEnv();
    const reqOrigin = normalizeOrigin(
      typeof req.query.origin === "string"
        ? req.query.origin
        : typeof req.headers.origin === "string"
        ? req.headers.origin
        : undefined
    );
    const baseOrigin = getValidatedAppOrigin(reqOrigin || undefined);
    const active = await getOneDriveSession(req);
    res.json({
      configured: Boolean(clientId && clientSecret),
      connected: Boolean(active),
      user: active?.session.user || null,
      tenant,
      defaultRedirectUri: `${baseOrigin}/auth/onedrive/callback`,
    });
  });

  app.get("/api/auth/onedrive/url", (req, res) => {
    const { clientId, clientSecret, tenant } = getOneDriveEnv();
    if (!clientId || !clientSecret) {
      res.status(400).json({
        error:
          "OneDrive OAuth is not configured yet. Add ONEDRIVE_CLIENT_ID and ONEDRIVE_CLIENT_SECRET in AI Studio Secrets.",
      });
      return;
    }

    const origin = getValidatedAppOrigin(
      typeof req.query.origin === "string" ? req.query.origin : undefined
    );
    const redirectUri = `${origin}/auth/onedrive/callback`;

    const now = Date.now();
    for (const [k, v] of pendingOneDriveStates.entries()) {
      if (v.expiresAt <= now) pendingOneDriveStates.delete(k);
    }
    if (pendingOneDriveStates.size > 120) {
      const oldest = pendingOneDriveStates.keys().next().value;
      if (oldest) pendingOneDriveStates.delete(oldest);
    }

    const state = crypto.randomBytes(24).toString("hex");
    const nonce = crypto.randomBytes(24).toString("hex");
    pendingOneDriveStates.set(state, {
      nonceHash: sha256Hex(nonce),
      redirectUri,
      origin,
      expiresAt: now + 10 * 60 * 1000,
    });

    res.setHeader(
      "Set-Cookie",
      `meridian_onedrive_state=${nonce}; Path=/auth/onedrive/callback; HttpOnly; Secure; SameSite=None; Max-Age=600`
    );

    const authParams = new URLSearchParams({
      client_id: clientId,
      response_type: "code",
      redirect_uri: redirectUri,
      response_mode: "query",
      scope: "Files.ReadWrite User.Read offline_access",
      state,
      prompt: "select_account",
    });

    const url = `https://login.microsoftonline.com/${encodeURIComponent(
      tenant
    )}/oauth2/v2.0/authorize?${authParams.toString()}`;
    res.json({ url, redirectUri });
  });

  const handleOneDriveCallback = async (
    req: express.Request,
    res: express.Response
  ) => {
    const sendPopupResult = (
      payload: Record<string, unknown>,
      targetOrigin: string
    ) => {
      const serialized = JSON.stringify(payload).replace(/</g, "\\u003c");
      const safeTargetOrigin = JSON.stringify(targetOrigin || "*").replace(
        /</g,
        "\\u003c"
      );
      res.status(200);
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.send(`<!doctype html>
<html>
<head><meta charset="utf-8"><title>OneDrive Authentication</title></head>
<body style="font-family:sans-serif;padding:24px;text-align:center;color:#1F1F1F;">
<script>
(function(){
  try {
    if (window.opener) {
      window.opener.postMessage(${serialized}, ${safeTargetOrigin});
    }
  } catch (e) {}
  window.close();
})();
</script>
<p>OneDrive authentication complete. You can close this window.</p>
</body>
</html>`);
    };

    const rawState = String(req.query.state || "");
    const rawCode = String(req.query.code || "");
    const rawError = String(req.query.error || "");
    const rawErrorDesc = String(req.query.error_description || "");

    const entry = rawState ? pendingOneDriveStates.get(rawState) : undefined;
    if (rawState) pendingOneDriveStates.delete(rawState);

    const cookies = parseCookies(req.headers.cookie);
    const cookieNonce = cookies.meridian_onedrive_state || "";
    const clearStateCookie =
      "meridian_onedrive_state=; Path=/auth/onedrive/callback; HttpOnly; Secure; SameSite=None; Max-Age=0";

    if (!entry || entry.expiresAt <= Date.now()) {
      res.setHeader("Set-Cookie", clearStateCookie);
      sendPopupResult(
        {
          type: "OAUTH_AUTH_ERROR",
          provider: "onedrive",
          error: "OneDrive OAuth session expired or invalid. Please retry.",
        },
        entry?.origin || "*"
      );
      return;
    }

    if (!cookieNonce) {
      res.setHeader("Set-Cookie", clearStateCookie);
      sendPopupResult(
        {
          type: "OAUTH_AUTH_ERROR",
          provider: "onedrive",
          error: "OneDrive verification cookie missing. Ensure third-party cookies are enabled or open the app in a standalone tab.",
        },
        entry.origin
      );
      return;
    }

    const bufA = Buffer.from(sha256Hex(cookieNonce));
    const bufB = Buffer.from(entry.nonceHash);
    if (bufA.length !== bufB.length || !crypto.timingSafeEqual(bufA, bufB)) {
      res.setHeader("Set-Cookie", clearStateCookie);
      sendPopupResult(
        {
          type: "OAUTH_AUTH_ERROR",
          provider: "onedrive",
          error: "OneDrive OAuth state mismatch. Please retry sign-in.",
        },
        entry.origin
      );
      return;
    }

    if (rawError || !rawCode) {
      res.setHeader("Set-Cookie", clearStateCookie);
      sendPopupResult(
        {
          type: "OAUTH_AUTH_ERROR",
          provider: "onedrive",
          error: rawErrorDesc || rawError || "OneDrive sign-in was cancelled.",
        },
        entry.origin
      );
      return;
    }

    const { clientId, clientSecret, tenant } = getOneDriveEnv();
    if (!clientId || !clientSecret) {
      res.setHeader("Set-Cookie", clearStateCookie);
      sendPopupResult(
        {
          type: "OAUTH_AUTH_ERROR",
          provider: "onedrive",
          error: "OneDrive OAuth secrets are not configured on the server.",
        },
        entry.origin
      );
      return;
    }

    try {
      const tokenBody = new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        code: rawCode,
        redirect_uri: entry.redirectUri,
        grant_type: "authorization_code",
      });

      const tokenRes = await fetch(
        `https://login.microsoftonline.com/${encodeURIComponent(
          tenant
        )}/oauth2/v2.0/token`,
        {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: tokenBody.toString(),
        }
      );

      const tokenJson = (await tokenRes.json()) as any;
      if (!tokenRes.ok || !tokenJson.access_token) {
        res.setHeader("Set-Cookie", clearStateCookie);
        sendPopupResult(
          {
            type: "OAUTH_AUTH_ERROR",
            provider: "onedrive",
            error:
              tokenJson.error_description ||
              tokenJson.error ||
              "Failed to exchange OneDrive authorization code.",
          },
          entry.origin
        );
        return;
      }

      let userDisplayName = "OneDrive User";
      let userEmail = "";
      try {
        const meRes = await fetch("https://graph.microsoft.com/v1.0/me", {
          headers: { Authorization: `Bearer ${tokenJson.access_token}` },
        });
        if (meRes.ok) {
          const meJson = (await meRes.json()) as any;
          userDisplayName = meJson.displayName || userDisplayName;
          userEmail = meJson.mail || meJson.userPrincipalName || "";
        }
      } catch {
        // Profile fetch optional
      }

      if (oneDriveSessions.size > 200) {
        const oldest = oneDriveSessions.keys().next().value;
        if (oldest) oneDriveSessions.delete(oldest);
      }
      const sessionId = crypto.randomBytes(24).toString("hex");
      oneDriveSessions.set(sessionId, {
        accessToken: String(tokenJson.access_token),
        refreshToken: tokenJson.refresh_token ? String(tokenJson.refresh_token) : undefined,
        expiresAt: Date.now() + (Number(tokenJson.expires_in) || 3600) * 1000,
        user: { displayName: userDisplayName, email: userEmail },
      });

      res.setHeader("Set-Cookie", [
        clearStateCookie,
        `meridian_onedrive_session=${sessionId}; Path=/; HttpOnly; Secure; SameSite=None; Max-Age=604800`,
      ]);

      sendPopupResult(
        {
          type: "OAUTH_AUTH_SUCCESS",
          provider: "onedrive",
          user: { displayName: userDisplayName, email: userEmail },
        },
        entry.origin
      );
    } catch (err) {
      res.setHeader("Set-Cookie", clearStateCookie);
      sendPopupResult(
        {
          type: "OAUTH_AUTH_ERROR",
          provider: "onedrive",
          error:
            err instanceof Error
              ? err.message
              : "Unexpected error completing OneDrive sign-in.",
        },
        entry.origin
      );
    }
  };

  app.get(["/auth/onedrive/callback", "/auth/onedrive/callback/"], handleOneDriveCallback);

  app.post("/api/auth/onedrive/logout", (req, res) => {
    if (!isTrustedMutationOrigin(req)) {
      res.status(403).json({ error: "Untrusted request origin." });
      return;
    }
    const cookies = parseCookies(req.headers.cookie);
    const sid = cookies.meridian_onedrive_session;
    if (sid) oneDriveSessions.delete(sid);
    res.setHeader(
      "Set-Cookie",
      "meridian_onedrive_session=; Path=/; HttpOnly; Secure; SameSite=None; Max-Age=0"
    );
    res.json({ ok: true });
  });

  const mapGraphDriveItem = (raw: any) => {
    const remote = raw.remoteItem;
    const effective = remote || raw;
    const isFolder = Boolean(effective.folder);
    const name = String(raw.name || effective.name || "Untitled file");
    const mimeType = isFolder
      ? "application/vnd.microsoft.folder"
      : String(effective.file?.mimeType || "application/octet-stream");
    return {
      id: String(raw.id),
      name,
      mimeType,
      isFolder,
      sizeBytes: typeof effective.size === "number" ? effective.size : undefined,
      modifiedTime: effective.lastModifiedDateTime || raw.lastModifiedDateTime,
      webViewLink: effective.webUrl || raw.webUrl,
      remoteDriveId: remote?.parentReference?.driveId,
      remoteItemId: remote?.id,
    };
  };

  app.get("/api/onedrive/entries", async (req, res) => {
    const active = await getOneDriveSession(req);
    if (!active) {
      res.status(401).json({ error: "OneDrive session expired. Please sign in again." });
      return;
    }

    const folderId = typeof req.query.folderId === "string" ? req.query.folderId.trim() : "";
    const sharedWithMe = req.query.sharedWithMe === "1" || req.query.sharedWithMe === "true";
    const searchQuery = typeof req.query.q === "string" ? req.query.q.trim() : "";

    let endpoint =
      "https://graph.microsoft.com/v1.0/me/drive/root/children?$top=80&$orderby=name asc";
    if (sharedWithMe) {
      endpoint =
        "https://graph.microsoft.com/v1.0/me/drive/sharedWithMe?allowExternal=true&$top=80";
    } else if (searchQuery) {
      const safeQ = searchQuery.replace(/'/g, "''");
      endpoint = `https://graph.microsoft.com/v1.0/me/drive/root/search(q='${encodeURIComponent(
        safeQ
      )}')?$top=80`;
    } else if (folderId && folderId !== "root") {
      endpoint = `https://graph.microsoft.com/v1.0/me/drive/items/${encodeURIComponent(
        folderId
      )}/children?$top=80&$orderby=name asc`;
    }

    try {
      const graphRes = await fetch(endpoint, {
        headers: { Authorization: `Bearer ${active.session.accessToken}` },
      });
      if (graphRes.status === 401) {
        oneDriveSessions.delete(active.sessionId);
        res.status(401).json({ error: "OneDrive session expired. Please sign in again." });
        return;
      }
      if (!graphRes.ok) {
        res.status(graphRes.status).json({ error: "Could not load files from Microsoft OneDrive." });
        return;
      }
      const data = (await graphRes.json()) as any;
      let entries = (Array.isArray(data.value) ? data.value : []).map(mapGraphDriveItem);
      if (searchQuery && sharedWithMe) {
        const qLower = searchQuery.toLowerCase();
        entries = entries.filter((e: any) => e.name.toLowerCase().includes(qLower));
      }
      entries.sort((a: any, b: any) =>
        a.isFolder === b.isFolder ? a.name.localeCompare(b.name) : a.isFolder ? -1 : 1
      );
      res.json({ entries });
    } catch {
      res.status(502).json({ error: "Network error reaching Microsoft OneDrive." });
    }
  });

  app.get("/api/onedrive/download", async (req, res) => {
    const active = await getOneDriveSession(req);
    if (!active) {
      res.status(401).json({ error: "OneDrive authorization expired. Please sign in again." });
      return;
    }

    const itemId = typeof req.query.itemId === "string" ? req.query.itemId.trim() : "";
    const remoteDriveId = typeof req.query.remoteDriveId === "string" ? req.query.remoteDriveId.trim() : "";
    const remoteItemId = typeof req.query.remoteItemId === "string" ? req.query.remoteItemId.trim() : "";
    if (!itemId && !(remoteDriveId && remoteItemId)) {
      res.status(400).json({ error: "OneDrive item identifier is required." });
      return;
    }

    const contentUrl =
      remoteDriveId && remoteItemId
        ? `https://graph.microsoft.com/v1.0/drives/${encodeURIComponent(
            remoteDriveId
          )}/items/${encodeURIComponent(remoteItemId)}/content`
        : `https://graph.microsoft.com/v1.0/me/drive/items/${encodeURIComponent(
            itemId
          )}/content`;

    try {
      const graphRes = await fetch(contentUrl, {
        headers: { Authorization: `Bearer ${active.session.accessToken}` },
      });
      if (graphRes.status === 401) {
        oneDriveSessions.delete(active.sessionId);
        res.status(401).json({ error: "OneDrive authorization expired. Please sign in again." });
        return;
      }
      if (!graphRes.ok) {
        res.status(graphRes.status).json({ error: "Failed to download file from OneDrive." });
        return;
      }
      const MAX_OD_BYTES = 25 * 1024 * 1024;
      const contentLength = Number(graphRes.headers.get("content-length") || 0);
      if (contentLength > MAX_OD_BYTES) {
        res.status(413).json({ error: "OneDrive file exceeds the 25 MB limit." });
        return;
      }
      const ab = await graphRes.arrayBuffer();
      if (ab.byteLength > MAX_OD_BYTES) {
        res.status(413).json({ error: "OneDrive file exceeds the 25 MB limit." });
        return;
      }
      const mime = graphRes.headers.get("content-type") || "application/octet-stream";
      res.setHeader("Content-Type", mime);
      res.send(Buffer.from(ab));
    } catch {
      res.status(502).json({ error: "Network error downloading file from OneDrive." });
    }
  });

  app.post("/api/onedrive/upload", async (req, res) => {
    if (!isTrustedMutationOrigin(req)) {
      res.status(403).json({ error: "Untrusted request origin." });
      return;
    }
    const active = await getOneDriveSession(req);
    if (!active) {
      res.status(401).json({ error: "OneDrive session expired. Please sign in again." });
      return;
    }

    const {
      fileName = "meridian_note.md",
      content = "",
      mimeType = "text/markdown;charset=utf-8",
      folderName = "Meridian Med Vault",
    } = req.body ?? {};

    if (typeof content !== "string" || !content.trim()) {
      res.status(400).json({ error: "Upload content cannot be empty." });
      return;
    }
    if (Buffer.byteLength(content, "utf8") > 12 * 1024 * 1024) {
      res.status(413).json({ error: "Backup payload exceeds 12 MB limit." });
      return;
    }

    const safeFolder = encodeURIComponent(
      String(folderName).replace(/[/\\]+/g, "_").trim() || "Meridian Med Vault"
    );
    const safeName = encodeURIComponent(
      String(fileName).replace(/[/\\]+/g, "_").trim() || "meridian_note.md"
    );

    try {
      const upRes = await fetch(
        `https://graph.microsoft.com/v1.0/me/drive/root:/${safeFolder}/${safeName}:/content`,
        {
          method: "PUT",
          headers: {
            Authorization: `Bearer ${active.session.accessToken}`,
            "Content-Type": String(mimeType),
          },
          body: content,
        }
      );
      if (upRes.status === 401) {
        oneDriveSessions.delete(active.sessionId);
        res.status(401).json({ error: "OneDrive session expired. Please sign in again." });
        return;
      }
      if (!upRes.ok) {
        res.status(upRes.status).json({ error: `Failed to upload "${fileName}" to OneDrive.` });
        return;
      }
      const json = await upRes.json();
      res.json({ item: mapGraphDriveItem(json) });
    } catch {
      res.status(502).json({ error: "Network error uploading to Microsoft OneDrive." });
    }
  });

  // ============================================================================
  // SSRF-SAFE CLOUD & REFERENCE LINK PLUG-IN FETCHER
  // ============================================================================
  const isPrivateOrReservedIp = (ip: string): boolean => {
    const cleanIp = ip.toLowerCase().split("%")[0];
    if (cleanIp.startsWith("::ffff:")) {
      return isPrivateOrReservedIp(cleanIp.slice(7));
    }
    const ipVersion = net.isIP(cleanIp);
    if (ipVersion === 4) {
      const octets = cleanIp.split(".").map(Number);
      if (octets.length !== 4 || octets.some((n) => Number.isNaN(n))) return true;
      const [a, b] = octets;
      if (a === 0 || a === 10 || a === 127) return true;
      if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
      if (a === 169 && b === 254) return true; // Link-local / Cloud metadata
      if (a === 172 && b >= 16 && b <= 31) return true;
      if (a === 192 && b === 168) return true;
      if (a === 192 && b === 0) return true;
      if (a === 198 && (b === 18 || b === 19)) return true;
      if (a >= 224) return true; // Multicast / reserved
      return false;
    }
    if (ipVersion === 6) {
      if (cleanIp === "::" || cleanIp === "::1") return true;
      if (cleanIp.startsWith("fc") || cleanIp.startsWith("fd")) return true; // ULA
      if (
        cleanIp.startsWith("fe8") ||
        cleanIp.startsWith("fe9") ||
        cleanIp.startsWith("fea") ||
        cleanIp.startsWith("feb")
      ) {
        return true; // Link-local
      }
      if (cleanIp.startsWith("ff")) return true; // Multicast
      return false;
    }
    return true;
  };

  const assertSafePublicUrl = async (rawUrl: string): Promise<URL> => {
    let parsed: URL;
    try {
      parsed = new URL(rawUrl);
    } catch {
      throw new Error("Invalid URL format.");
    }
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      throw new Error("Only http and https URLs are allowed.");
    }
    if (parsed.username || parsed.password) {
      throw new Error("URLs containing credentials are not permitted.");
    }
    const host = parsed.hostname.toLowerCase();
    if (
      !host ||
      host === "localhost" ||
      host.endsWith(".local") ||
      host.endsWith(".internal") ||
      host.endsWith(".localhost")
    ) {
      throw new Error("Private or local network hosts are blocked.");
    }
    if (net.isIP(host)) {
      if (isPrivateOrReservedIp(host)) {
        throw new Error("Private IP addresses are blocked.");
      }
      return parsed;
    }
    const records = await dns.lookup(host, { all: true });
    if (!records || records.length === 0) {
      throw new Error("Could not resolve host address.");
    }
    for (const rec of records) {
      if (isPrivateOrReservedIp(rec.address)) {
        throw new Error("Target resolves to a restricted network address.");
      }
    }
    return parsed;
  };

  const normalizeCloudShareUrl = (rawUrl: string): { url: string; hintName?: string } => {
    try {
      const u = new URL(rawUrl);
      const host = u.hostname.toLowerCase();

      // Google Drive /file/d/{id} or ?id={id}
      if (host === "drive.google.com") {
        const fileMatch = u.pathname.match(/\/file\/d\/([^/]+)/);
        const id = fileMatch?.[1] || u.searchParams.get("id");
        if (id) {
          return {
            url: `https://drive.google.com/uc?export=download&id=${encodeURIComponent(id)}`,
          };
        }
      }
      if (host === "docs.google.com") {
        const docMatch = u.pathname.match(/\/(document|presentation|spreadsheets)\/d\/([^/]+)/);
        if (docMatch) {
          const [, kind, id] = docMatch;
          if (kind === "document") {
            return {
              url: `https://docs.google.com/document/d/${encodeURIComponent(id)}/export?format=txt`,
              hintName: `Google_Doc_${id.slice(0, 6)}.txt`,
            };
          }
          if (kind === "spreadsheets") {
            return {
              url: `https://docs.google.com/spreadsheets/d/${encodeURIComponent(id)}/export?format=csv`,
              hintName: `Google_Sheet_${id.slice(0, 6)}.csv`,
            };
          }
          return {
            url: `https://docs.google.com/presentation/d/${encodeURIComponent(id)}/export?format=pdf`,
            hintName: `Google_Slides_${id.slice(0, 6)}.pdf`,
          };
        }
      }
      if (host === "onedrive.live.com" && u.pathname.includes("/redir")) {
        u.pathname = "/download";
        u.searchParams.set("download", "1");
        return { url: u.toString() };
      }
      if (host === "onedrive.live.com" && !u.searchParams.has("download")) {
        u.searchParams.set("download", "1");
        return { url: u.toString() };
      }
      return { url: u.toString() };
    } catch {
      return { url: rawUrl };
    }
  };

  const handleCloudFetchLink: express.RequestHandler = async (req, res) => {
    const rawUrl = String(req.body?.url || "").trim();
    if (!rawUrl) {
      res.status(400).json({ error: "Please paste a Google Drive, OneDrive, or document link." });
      return;
    }

    const { url: initialUrl, hintName } = normalizeCloudShareUrl(rawUrl);
    const MAX_BYTES = 18 * 1024 * 1024;
    const MAX_HOPS = 5;

    try {
      let currentUrl = initialUrl;
      let finalResponse: globalThis.Response | null = null;

      for (let hop = 0; hop <= MAX_HOPS; hop++) {
        const safeUrl = await assertSafePublicUrl(currentUrl);
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 20000);
        try {
          const r = await fetch(safeUrl.toString(), {
            method: "GET",
            redirect: "manual",
            signal: controller.signal,
            headers: {
              "User-Agent": "MeridianMed-CloudFetcher/1.0",
              Accept: "*/*",
            },
          });

          if (r.status >= 300 && r.status < 400) {
            const loc = r.headers.get("location");
            if (!loc) {
              throw new Error("Redirect response lacked a destination URL.");
            }
            let nextUrl = new URL(loc, safeUrl).toString();
            const normalizedNext = normalizeCloudShareUrl(nextUrl);
            currentUrl = normalizedNext.url;
            continue;
          }

          finalResponse = r;
          break;
        } finally {
          clearTimeout(timeout);
        }
      }

      if (!finalResponse) {
        res.status(400).json({ error: "Too many redirects following that cloud link." });
        return;
      }

      if (!finalResponse.ok) {
        res.status(400).json({
          error: `Cloud link returned HTTP ${finalResponse.status}. Check that the file is shared with "Anyone with the link" or import it via the signed-in Google Drive / OneDrive tabs.`,
        });
        return;
      }

      const contentLength = Number(finalResponse.headers.get("content-length") || 0);
      if (contentLength > MAX_BYTES) {
        res.status(413).json({ error: "Linked file exceeds the 18 MB cloud link limit." });
        return;
      }

      const reader = finalResponse.body?.getReader();
      const chunks: Uint8Array[] = [];
      let total = 0;
      if (reader) {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value) {
            total += value.byteLength;
            if (total > MAX_BYTES) {
              await reader.cancel();
              res.status(413).json({ error: "Linked file exceeds the 18 MB cloud link limit." });
              return;
            }
            chunks.push(value);
          }
        }
      }

      let buffer = Buffer.concat(chunks);
      let mimeType = (finalResponse.headers.get("content-type") || "application/octet-stream")
        .split(";")[0]
        .trim()
        .toLowerCase();

      const disposition = finalResponse.headers.get("content-disposition") || "";
      const starMatch = disposition.match(/filename\*=UTF-8''([^;\r\n]+)/i);
      const quoteMatch = disposition.match(/filename="?([^";\r\n]+)"?/i);
      const urlBaseName = path.basename(new URL(currentUrl).pathname || "") || "cloud-resource";
      let fileName =
        (starMatch?.[1] && decodeURIComponent(starMatch[1])) ||
        quoteMatch?.[1] ||
        hintName ||
        (urlBaseName && urlBaseName !== "/" && urlBaseName !== "uc" && urlBaseName !== "download"
          ? decodeURIComponent(urlBaseName)
          : "cloud-resource");

      // Detect private login gates on Drive / OneDrive / Microsoft accounts
      if (mimeType === "text/html") {
        const htmlSnippet = buffer.toString("utf8", 0, Math.min(buffer.length, 40000));
        const finalHost = new URL(currentUrl).hostname.toLowerCase();
        const isCloudGate =
          finalHost.includes("google.com") ||
          finalHost.includes("live.com") ||
          finalHost.includes("microsoftonline.com") ||
          finalHost.includes("sharepoint.com") ||
          /sign in|servicelogin|accounts\.google|login\.microsoftonline/i.test(htmlSnippet);

        if (isCloudGate) {
          res.status(400).json({
            error:
              "This link requires account sign-in or returned a viewer page instead of the raw file. Use the Google Drive or OneDrive tabs above to sign in seamlessly, or set link sharing to 'Anyone with the link'.",
          });
          return;
        }

        // Convert public medical web reference article to clean plain text
        const stripped = htmlSnippet
          .replace(/<script[\s\S]*?<\/script>/gi, " ")
          .replace(/<style[\s\S]*?<\/style>/gi, " ")
          .replace(/<[^>]+>/g, " ")
          .replace(/\s+/g, " ")
          .trim();
        buffer = Buffer.from(stripped, "utf8");
        mimeType = "text/plain";
        if (!fileName.toLowerCase().endsWith(".txt")) {
          fileName = `${fileName.replace(/\.html?$/i, "")}.txt`;
        }
      }

      res.json({
        fileName,
        mimeType,
        sizeBytes: buffer.length,
        resolvedUrl: currentUrl,
        base64: buffer.toString("base64"),
      });
    } catch (err) {
      res.status(400).json({
        error:
          err instanceof Error
            ? err.message
            : "Could not download file from that link.",
      });
    }
  };

  app.post("/api/cloud/fetch-link", handleCloudFetchLink);
  app.post("/api/ai/fetch-link", handleCloudFetchLink);

  // Dev-workspace only: save compressed binary .glb pack into public/models/ and register in manifest.json
  const ALLOWED_SYSTEM_HINTS = new Set([
    "skeletal",
    "muscular",
    "cardiovascular",
    "nervous",
    "respiratory",
    "digestive",
    "renal",
    "lymphatic",
    "integumentary",
  ]);
  const CORE_PACK_IDS = new Set([
    "skeletal",
    "muscular",
    "cardiovascular",
    "nervous",
    "respiratory",
    "digestive",
    "renal",
    "female_pelvis",
  ]);
  const PACK_ID_PATTERN = /^[a-z0-9][a-z0-9_-]{0,48}$/;

  app.post(
    "/api/models/save-pack",
    express.raw({ type: "application/octet-stream", limit: "25mb" }),
    (req, res) => {
      if (process.env.NODE_ENV === "production") {
        res.status(403).json({
          error: "Codebase pack persistence is disabled in production builds.",
        });
        return;
      }

      const rawId = String(req.headers["x-pack-id"] || "")
        .trim()
        .toLowerCase();
      if (!PACK_ID_PATTERN.test(rawId)) {
        res.status(400).json({ error: "Invalid pack identifier." });
        return;
      }

      const bodyBuf = req.body;
      if (
        !Buffer.isBuffer(bodyBuf) ||
        bodyBuf.length < 12 ||
        bodyBuf.readUInt32LE(0) !== 0x46546c67
      ) {
        res.status(400).json({ error: "Payload must be a valid binary .glb file." });
        return;
      }

      const modelsDir = path.resolve(__dirname, "public", "models");
      const targetGlbPath = path.resolve(modelsDir, `${rawId}.glb`);
      const manifestPath = path.resolve(modelsDir, "manifest.json");

      if (
        !targetGlbPath.startsWith(modelsDir + path.sep) ||
        !manifestPath.startsWith(modelsDir + path.sep)
      ) {
        res.status(400).json({ error: "Path validation failed." });
        return;
      }

      const rawLabel = String(req.headers["x-pack-label"] || rawId)
        .replace(/[\r\n\t]+/g, " ")
        .trim()
        .slice(0, 80);
      const rawHint = String(req.headers["x-system-hint"] || "").trim();
      const systemHint = ALLOWED_SYSTEM_HINTS.has(rawHint)
        ? rawHint
        : undefined;
      const rawCat = String(req.headers["x-category"] || "anatomy").trim();
      const category = rawCat === "pathology" ? "pathology" : "anatomy";

      try {
        fs.mkdirSync(modelsDir, { recursive: true });
        fs.writeFileSync(targetGlbPath, bodyBuf);

        let manifest: {
          version: string;
          attribution?: string;
          dracoDecoderPath?: string;
          packs: Array<Record<string, unknown>>;
        } = {
          version: "1.2.0",
          attribution:
            "3D anatomical models derived from Z-Anatomy / BodyParts3D (CC BY-SA 4.0).",
          packs: [],
        };

        if (fs.existsSync(manifestPath)) {
          try {
            const parsed = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
            if (parsed && Array.isArray(parsed.packs)) {
              manifest = parsed;
            }
          } catch {
            // Keep default structure if manifest JSON is unreadable
          }
        }

        const publicUrl = `/models/${rawId}.glb`;
        const entry: Record<string, unknown> = {
          id: rawId,
          label: rawLabel || rawId,
          url: publicUrl,
          sizeBytes: bodyBuf.length,
          category,
        };
        if (systemHint) {
          entry.systemHint = systemHint;
        }

        const existingIdx = manifest.packs.findIndex(
          (p) => String(p.id || "") === rawId
        );
        if (existingIdx >= 0) {
          manifest.packs[existingIdx] = {
            ...manifest.packs[existingIdx],
            ...entry,
          };
        } else {
          manifest.packs.push(entry);
        }

        const baseVer = String(manifest.version || "1.2.0").split("+")[0];
        manifest.version = `${baseVer}+${Date.now().toString(36)}`;
        fs.writeFileSync(
          manifestPath,
          JSON.stringify(manifest, null, 2) + "\n",
          "utf8"
        );

        res.json({ ok: true, id: rawId, url: publicUrl, sizeBytes: bodyBuf.length });
      } catch (err) {
        res.status(500).json({
          error:
            err instanceof Error
              ? `Failed to persist pack: ${err.message}`
              : "Failed to persist pack.",
        });
      }
    }
  );

  app.delete("/api/models/pack/:id", (req, res) => {
    if (process.env.NODE_ENV === "production") {
      res.status(403).json({
        error: "Codebase pack deletion is disabled in production builds.",
      });
      return;
    }

    const rawId = String(req.params.id || "")
      .trim()
      .toLowerCase();
    if (!PACK_ID_PATTERN.test(rawId) || CORE_PACK_IDS.has(rawId)) {
      res.status(400).json({ error: "Cannot delete this pack identifier." });
      return;
    }

    const modelsDir = path.resolve(__dirname, "public", "models");
    const targetGlbPath = path.resolve(modelsDir, `${rawId}.glb`);
    const manifestPath = path.resolve(modelsDir, "manifest.json");

    if (
      !targetGlbPath.startsWith(modelsDir + path.sep) ||
      !manifestPath.startsWith(modelsDir + path.sep)
    ) {
      res.status(400).json({ error: "Path validation failed." });
      return;
    }

    try {
      if (fs.existsSync(targetGlbPath)) {
        fs.unlinkSync(targetGlbPath);
      }
      if (fs.existsSync(manifestPath)) {
        const parsed = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
        if (parsed && Array.isArray(parsed.packs)) {
          parsed.packs = parsed.packs.filter(
            (p: Record<string, unknown>) => String(p.id || "") !== rawId
          );
          const baseVer = String(parsed.version || "1.2.0").split("+")[0];
          parsed.version = `${baseVer}+${Date.now().toString(36)}`;
          fs.writeFileSync(
            manifestPath,
            JSON.stringify(parsed, null, 2) + "\n",
            "utf8"
          );
        }
      }
      res.json({ ok: true, id: rawId });
    } catch (err) {
      res.status(500).json({
        error:
          err instanceof Error
            ? `Failed to delete pack: ${err.message}`
            : "Failed to delete pack.",
      });
    }
  });

  // 1. Streaming Notebook & Study Buddy Chat
  app.post("/api/ai/chat", async (req, res) => {
    const {
      messages,
      mode = "synthesis",
      track = "uct_clinical",
      thinkingDepth = "balanced",
      sources = [],
      systemFocus,
      profile,
      contextHint,
      weakSpots = [],
      appContext,
    } = req.body ?? {};

    if (!Array.isArray(messages) || messages.length === 0) {
      res.status(400).json({ error: "Messages array is required." });
      return;
    }

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders?.();
    res.write(": stream-open\n\n");

    const sendEvent = (payload: Record<string, unknown>) => {
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    };

    try {
      const ai = getAiClient();
      const contents = messages.map(
        (msg: {
          role: "user" | "assistant";
          content: string;
          attachment?: { mimeType: string; data: string; name?: string };
        }) => {
          const parts: Array<{
            text?: string;
            inlineData?: { mimeType: string; data: string };
          }> = [];
          if (msg.attachment?.data && msg.attachment?.mimeType) {
            if (msg.attachment.mimeType.startsWith("image/")) {
              parts.push({
                inlineData: {
                  mimeType: msg.attachment.mimeType,
                  data: msg.attachment.data,
                },
              });
            } else {
              parts.push({
                text: `[Attached File: ${msg.attachment.name || "notes"}]\n${msg.attachment.data}`,
              });
            }
          }
          if (msg.content) parts.push({ text: msg.content });
          return {
            role: msg.role === "assistant" ? "model" : "user",
            parts,
          };
        }
      );

      let clientClosed = false;
      res.on("close", () => {
        if (!res.writableEnded) {
          clientClosed = true;
        }
      });

      const sendKeepalive = setInterval(() => {
        if (!res.writableEnded && !clientClosed) {
          res.write(": ping\n\n");
        }
      }, 4000);

      try {
        const streamConfig: any = {
          systemInstruction: getSystemInstruction(
            mode,
            track,
            Array.isArray(sources) ? sources : [],
            systemFocus,
            profile,
            contextHint,
            Array.isArray(weakSpots) ? weakSpots : [],
            appContext && typeof appContext === "object" ? appContext : undefined
          ),
        };

        if (thinkingDepth === "deep") {
          streamConfig.thinkingConfig = {
            thinkingLevel: ThinkingLevel.HIGH,
            includeThoughts: true,
          };
        }

        interface UsageSnapshot {
          promptTokens?: number;
          outputTokens?: number;
          thoughtTokens?: number;
          totalTokens?: number;
        }
        const latestUsage: UsageSnapshot = {};
        let hasUsage = false;
        let streamedAnyChunk = false;

        const streamModels = [MODEL_NAME, ...FALLBACK_MODELS].filter(
          (v, i, a) => Boolean(v) && a.indexOf(v) === i
        );
        const streamCandidates = streamModels;
        let lastStreamErr: unknown = null;

        for (const candidateModel of streamCandidates) {
          if (clientClosed) break;
          try {
            const sanitizedThinking = sanitizeThinkingConfig(
              candidateModel,
              streamConfig.thinkingConfig
            );
            const perModelConfig = sanitizedThinking
              ? { ...streamConfig, thinkingConfig: sanitizedThinking }
              : { ...streamConfig };
            if (!sanitizedThinking) {
              delete perModelConfig.thinkingConfig;
            }

            const stream = await withTimeout(
              ai.models.generateContentStream({
                model: candidateModel,
                contents,
                config: perModelConfig,
              }),
              thinkingDepth === "deep" ? 30000 : 18000,
              candidateModel
            );

            for await (const chunk of stream as AsyncIterable<any>) {
              if (clientClosed) break;
              const meta = (chunk as any).usageMetadata;
              if (meta) {
                hasUsage = true;
                if (meta.promptTokenCount !== undefined) latestUsage.promptTokens = meta.promptTokenCount;
                if (meta.candidatesTokenCount !== undefined) latestUsage.outputTokens = meta.candidatesTokenCount;
                if (meta.thoughtsTokenCount !== undefined) latestUsage.thoughtTokens = meta.thoughtsTokenCount;
                if (meta.totalTokenCount !== undefined) latestUsage.totalTokens = meta.totalTokenCount;
              }
              const parts = chunk.candidates?.[0]?.content?.parts;
              if (Array.isArray(parts) && parts.length > 0) {
                for (const part of parts) {
                  if (!part?.text) continue;
                  streamedAnyChunk = true;
                  if ((part as any).thought) {
                    sendEvent({ type: "thought", text: part.text });
                  } else {
                    sendEvent({ type: "chunk", text: part.text });
                  }
                }
              } else if (chunk.text) {
                streamedAnyChunk = true;
                sendEvent({ type: "chunk", text: chunk.text });
              }
            }
            lastStreamErr = null;
            break;
          } catch (streamErr) {
            lastStreamErr = streamErr;
            if (streamedAnyChunk || !shouldFallback(streamErr)) {
              throw streamErr;
            }
            console.warn(`[/api/ai/chat] Model ${candidateModel} unavailable/slow, retrying/failing over:`, streamErr);
            await sleep(200);
          }
        }

        if (lastStreamErr) {
          throw lastStreamErr;
        }

        if (!clientClosed && !res.writableEnded) {
          sendEvent({
            type: "usage",
            model: "Meridian Clinical Engine",
            usage: hasUsage ? latestUsage : null,
            rateLimit: {
              dayLimit: AI_DAILY_LIMIT,
              dayRemaining: Number(res.getHeader("X-RateLimit-Remaining-Day") ?? AI_DAILY_LIMIT),
              minuteLimit: AI_RATE_LIMIT_PER_MIN,
              minuteRemaining: Number(res.getHeader("X-RateLimit-Remaining-Min") ?? AI_RATE_LIMIT_PER_MIN),
            },
          });
          sendEvent({ type: "done" });
          res.end();
        }
      } finally {
        clearInterval(sendKeepalive);
      }
    } catch (err) {
      console.error("[/api/ai/chat] Error:", err);
      const formatted = formatGeminiError(err);
      if (!res.writableEnded) {
        sendEvent({ type: "error", error: formatted.message });
        res.end();
      }
    }
  });

  // 2. Notebook Studio Outputs (Cached for 0ms repeat generation)
  app.post("/api/ai/notebook-studio", async (req, res) => {
    const {
      action = "study_guide",
      sources = [],
      topic = "Medical Studies",
      track = "uct_clinical",
      customFocus = "",
      profile,
    } = req.body ?? {};

    const cacheKey = crypto
      .createHash("sha1")
      .update(JSON.stringify({ action, topic, track, customFocus, sources }))
      .digest("hex");
    const cached = getCachedStudio(cacheKey);
    if (cached) {
      res.json(cached);
      return;
    }

    const studentName = formatAddressName(profile);
    const focusClause =
      typeof customFocus === "string" && customFocus.trim()
        ? `\n\nSPECIAL STUDENT FOCUS: ${customFocus.trim()}`
        : "";
    const sourceSummary =
      Array.isArray(sources) && sources.length > 0
        ? sources
            .map(
              (s: SourceInput, idx: number) =>
                `Source ${idx + 1} (${s.title}):\n${s.content.slice(0, 4000)}`
            )
            .join("\n\n")
        : `Topic focus: ${topic}`;

    try {
      const ai = getAiClient();
      let outputPayload: any = null;

      if (action === "faq") {
        const response = await ai.models.generateContent({
          model: MODEL_NAME,
          contents: `Create a 6-question viva/exam prep document with crisp clinical answers and examiner tips for ${studentName} (${track}):${focusClause}\n\n${sourceSummary}`,
          config: {
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                items: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      question: { type: Type.STRING },
                      answer: { type: Type.STRING },
                      examinerTip: { type: Type.STRING },
                    },
                    required: ["question", "answer", "examinerTip"],
                  },
                },
              },
              required: ["title", "items"],
            },
          },
        });
        outputPayload = { kind: "faq", ...safeParseJson(response.text) };
      } else if (action === "timeline") {
        const response = await ai.models.generateContent({
          model: MODEL_NAME,
          contents: `Create a 6-stage Pathogenesis & Clinical Cascade Timeline for ${studentName} (${track}):${focusClause}\n\n${sourceSummary}`,
          config: {
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                subtitle: { type: Type.STRING },
                steps: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      stage: { type: Type.STRING },
                      mechanism: { type: Type.STRING },
                      clinicalCorrelate: { type: Type.STRING },
                    },
                    required: ["stage", "mechanism", "clinicalCorrelate"],
                  },
                },
              },
              required: ["title", "subtitle", "steps"],
            },
          },
        });
        outputPayload = { kind: "timeline", ...safeParseJson(response.text) };
      } else if (action === "slides") {
        const response = await ai.models.generateContent({
          model: MODEL_NAME,
          contents: `Create a high-yield board-grade 6-slide teaching deck for ${studentName} (${track}):${focusClause}\n\n${sourceSummary}`,
          config: {
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                subtitle: { type: Type.STRING },
                slides: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      title: { type: Type.STRING },
                      bullets: { type: Type.ARRAY, items: { type: Type.STRING } },
                      clinicalCallout: { type: Type.STRING },
                      speakerNotes: { type: Type.STRING },
                    },
                    required: ["title", "bullets", "clinicalCallout", "speakerNotes"],
                  },
                },
              },
              required: ["title", "subtitle", "slides"],
            },
          },
        });
        outputPayload = { kind: "slides", ...safeParseJson(response.text) };
      } else if (action === "video_overview") {
        const response = await ai.models.generateContent({
          model: MODEL_NAME,
          contents: `Create a 5-scene Narrated Explainer Video storyboard for ${studentName} (${track}):${focusClause}\n\n${sourceSummary}`,
          config: {
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                durationLabel: { type: Type.STRING },
                scenes: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      title: { type: Type.STRING },
                      visualHeadline: { type: Type.STRING },
                      visualPoints: { type: Type.ARRAY, items: { type: Type.STRING } },
                      narration: { type: Type.STRING },
                      highlightTag: { type: Type.STRING },
                    },
                    required: ["title", "visualHeadline", "visualPoints", "narration", "highlightTag"],
                  },
                },
              },
              required: ["title", "durationLabel", "scenes"],
            },
          },
        });
        outputPayload = { kind: "video_overview", ...safeParseJson(response.text) };
      } else if (action === "briefing") {
        const response = await ai.models.generateContent({
          model: MODEL_NAME,
          contents: `Create a board-grade Clinical Briefing Doc for ${studentName} (${track}):${focusClause}\n\n${sourceSummary}`,
          config: {
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                summary: { type: Type.STRING },
                diagnostics: { type: Type.ARRAY, items: { type: Type.STRING } },
                managementSA: { type: Type.ARRAY, items: { type: Type.STRING } },
                redFlags: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: ["title", "summary", "diagnostics", "managementSA", "redFlags"],
            },
          },
        });
        outputPayload = { kind: "briefing", ...safeParseJson(response.text) };
      } else if (action === "audio_overview") {
        const response = await ai.models.generateContent({
          model: MODEL_NAME,
          contents: `Create a 2-host medical study podcast script ("Audio Overview") for ${studentName} (${track}) with hosts Maya & Alex:${focusClause}\n\n${sourceSummary}`,
          config: {
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                estimatedMinutes: { type: Type.INTEGER },
                turns: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      speaker: { type: Type.STRING },
                      line: { type: Type.STRING },
                    },
                    required: ["speaker", "line"],
                  },
                },
              },
              required: ["title", "estimatedMinutes", "turns"],
            },
          },
        });
        outputPayload = { kind: "audio_overview", ...safeParseJson(response.text) };
      } else if (action === "mind_map") {
        const response = await ai.models.generateContent({
          model: MODEL_NAME,
          contents: `Build a concept mind map connecting mechanisms to SA management (${track}):${focusClause}\n\n${sourceSummary}`,
          config: {
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                centralTopic: { type: Type.STRING },
                branches: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      title: { type: Type.STRING },
                      nodes: { type: Type.ARRAY, items: { type: Type.STRING } },
                      clinicalLink: { type: Type.STRING },
                    },
                    required: ["title", "nodes", "clinicalLink"],
                  },
                },
              },
              required: ["centralTopic", "branches"],
            },
          },
        });
        outputPayload = { kind: "mind_map", ...safeParseJson(response.text) };
      } else if (action === "quiz") {
        const response = await ai.models.generateContent({
          model: MODEL_NAME,
          contents: `Create 4 single-best-answer questions grounded in these sources (${track}) for ${studentName}:${focusClause}\n\n${sourceSummary}`,
          config: {
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                questions: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      stem: { type: Type.STRING },
                      options: { type: Type.ARRAY, items: { type: Type.STRING } },
                      correctIndex: { type: Type.INTEGER },
                      explanation: { type: Type.STRING },
                    },
                    required: ["stem", "options", "correctIndex", "explanation"],
                  },
                },
              },
              required: ["title", "questions"],
            },
          },
        });
        outputPayload = { kind: "quiz", ...safeParseJson(response.text) };
      } else if (action === "interactive_artifact") {
        const response = await ai.models.generateContent({
          model: MODEL_NAME,
          contents: `Create an Interactive Medical Canvas Widget (self-contained HTML/CSS/SVG/vanilla-JS tool) for medical student ${studentName} (${track}):${focusClause}

Ground the interactive tool, clinical calculator, pathophysiology diagram, or decision-tree simulator directly in these notes/topic:
${sourceSummary}

STRICT REQUIREMENTS for htmlCode:
1. Return clean HTML fragment or full body content with inline <style> and vanilla <script> (NO external CDNs, NO external images, NO fetch calls).
2. Adapt automatically to both Light and Dark mode by using CSS variables provided by the host shell:
   var(--bg), var(--surface), var(--text), var(--muted), var(--border), var(--accent), var(--accent-soft).
3. Make it genuinely interactive (clickable stages, live score/formula calculations, toggleable clinical pearls, or interactive inline <svg> diagram nodes that show explanations on click).
4. Include clear South African STG / clinical exam pearls where applicable.`,
          config: {
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                artifactType: { type: Type.STRING },
                summary: { type: Type.STRING },
                htmlCode: { type: Type.STRING },
              },
              required: ["title", "artifactType", "summary", "htmlCode"],
            },
          },
        });
        outputPayload = { kind: "interactive_artifact", ...safeParseJson(response.text) };
      } else {
        // default study_guide
        const response = await ai.models.generateContent({
          model: MODEL_NAME,
          contents: `Generate a structured Notebook Study Guide for ${studentName} (${track}):${focusClause}\n\n${sourceSummary}`,
          config: {
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                overview: { type: Type.STRING },
                keyConcepts: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      term: { type: Type.STRING },
                      explanation: { type: Type.STRING },
                    },
                    required: ["term", "explanation"],
                  },
                },
                examTraps: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: ["title", "overview", "keyConcepts", "examTraps"],
            },
          },
        });
        outputPayload = { kind: "study_guide", ...safeParseJson(response.text) };
      }

      setCachedStudio(cacheKey, outputPayload);
      res.json(outputPayload);
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 3. AI Slide & Learning-Objective Case Sorter
  app.post("/api/ai/sort-cases", async (req, res) => {
    const {
      slidesText = "",
      objectivesText = "",
      track = "uct_clinical",
      courseId = "",
      termPeriod = "",
      profile,
    } = req.body ?? {};

    if (!slidesText.trim() && !objectivesText.trim()) {
      res.status(400).json({ error: "Please paste lecture slides or objectives to sort." });
      return;
    }

    const studentName = formatAddressName(profile);
    const scopeLine = courseId || termPeriod
      ? `\nCourse: ${courseId || "MBChB"} · Term: ${termPeriod || "Current"}`
      : "";

    try {
      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Sort the lecture slides and learning objectives into distinct clinical/course cases with teaching plans for ${studentName} (${track}):${scopeLine}
Preserve exact case numbers or block/week names found in the material (e.g., "Case 14: Anaemia", "Block 2 Week 3"). For systemTag, pick the closest general tag or "cardiovascular" only as a silent internal fallback — prioritize accurate Course, Block/Week, and Case Title above all.\nSlides: ${slidesText.slice(0, 10000)}\nLOs: ${objectivesText.slice(0, 5000)}`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              strategySummary: { type: Type.STRING },
              cases: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    blockWeek: { type: Type.STRING },
                    systemTag: { type: Type.STRING },
                    priority: { type: Type.STRING },
                    patientVignette: { type: Type.STRING },
                    learningObjectives: { type: Type.ARRAY, items: { type: Type.STRING } },
                    slideSummaries: { type: Type.ARRAY, items: { type: Type.STRING } },
                    teachingPlan: { type: Type.STRING },
                    examPrepStrategy: { type: Type.STRING },
                    ambossPearls: { type: Type.ARRAY, items: { type: Type.STRING } },
                    uctContext: { type: Type.STRING },
                  },
                  required: ["title", "blockWeek", "systemTag", "priority", "patientVignette", "learningObjectives", "slideSummaries", "teachingPlan", "examPrepStrategy", "ambossPearls", "uctContext"],
                },
              },
            },
            required: ["strategySummary", "cases"],
          },
        },
      });

      res.json(safeParseJson(response.text));
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 4. Per-Source Guide (Summary + Key Topics)
  app.post("/api/ai/source-guide", async (req, res) => {
    const { source, track = "uct_clinical", profile } = req.body ?? {};
    if (!source?.content) {
      res.status(400).json({ error: "Source content is required." });
      return;
    }
    const studentName = formatAddressName(profile);
    try {
      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Generate a Source Guide for ${studentName} (${track}):\nTitle: ${source.title}\nContent:\n${String(source.content).slice(0, 7000)}`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              summary: { type: Type.STRING },
              keyTopics: { type: Type.ARRAY, items: { type: Type.STRING } },
              suggestedQuestions: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ["title", "summary", "keyTopics", "suggestedQuestions"],
          },
        },
      });
      res.json(safeParseJson(response.text));
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 5. Flashcards Generator
  app.post("/api/ai/flashcards", async (req, res) => {
    const { topicOrNotes, track = "uct_clinical", count = 6 } = req.body ?? {};
    if (!topicOrNotes) {
      res.status(400).json({ error: "Please provide a medical topic or lecture notes." });
      return;
    }

    try {
      const ai = getAiClient();
      const safeCount = Math.min(Math.max(Number(count) || 6, 3), 12);

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Generate ${safeCount} high-yield active-recall flashcards for ${track}:\n\n${topicOrNotes.slice(0, 4500)}`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              deckTitle: { type: Type.STRING },
              specialty: { type: Type.STRING },
              cards: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    front: { type: Type.STRING },
                    back: { type: Type.STRING },
                    clinicalPearl: { type: Type.STRING },
                    highYieldTag: { type: Type.STRING },
                  },
                  required: ["front", "back", "clinicalPearl", "highYieldTag"],
                },
              },
            },
            required: ["deckTitle", "specialty", "cards"],
          },
        },
      });

      res.json(safeParseJson(response.text));
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 6. Timetable & Study Buddy Scheduler
  app.post("/api/ai/parse-schedule", async (req, res) => {
    const { timetableText = "", lectureNotesText = "", exams = [], energyPreference = "steady", track = "uct_clinical" } = req.body ?? {};

    try {
      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Build a calm, encouraging study schedule for ${track}. Energy: ${energyPreference}. Exams: ${JSON.stringify(exams)}.\nTimetable: ${timetableText}\nNotes: ${lectureNotesText}`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              encouragementNote: { type: Type.STRING },
              suggestedHoursToday: { type: Type.NUMBER },
              tasks: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    category: { type: Type.STRING },
                    dayLabel: { type: Type.STRING },
                    suggestedTime: { type: Type.STRING },
                    durationMinutes: { type: Type.INTEGER },
                    gentleTip: { type: Type.STRING },
                  },
                  required: ["title", "category", "dayLabel", "suggestedTime", "durationMinutes", "gentleTip"],
                },
              },
            },
            required: ["encouragementNote", "suggestedHoursToday", "tasks"],
          },
        },
      });

      res.json(safeParseJson(response.text));
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 7. Clinical Comparison Matrix
  app.post("/api/ai/clinical-matrix", async (req, res) => {
    const { topic, contextText = "", track = "uct_clinical" } = req.body ?? {};
    try {
      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Create a high-yield clinical comparison matrix for ${track}. Topic: ${topic}\nContext: ${contextText.slice(0, 3500)}`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              subtitle: { type: Type.STRING },
              columns: { type: Type.ARRAY, items: { type: Type.STRING } },
              rows: { type: Type.ARRAY, items: { type: Type.ARRAY, items: { type: Type.STRING } } },
              keyTakeaway: { type: Type.STRING },
            },
            required: ["title", "subtitle", "columns", "rows", "keyTakeaway"],
          },
        },
      });
      res.json(safeParseJson(response.text));
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 9. Anatomy Textbook Dissection & Practical Spotter
  app.post("/api/ai/dissection-prep", async (req, res) => {
    const { structureName = "Thorax", graysRegion = "", slidesOrLos = "", scannedPageBase64, profile } = req.body ?? {};
    const studentName = formatAddressName(profile);

    try {
      const ai = getAiClient();
      const promptText = `UCT MBChB anatomy dissection prep for ${studentName}. Focus: ${structureName}. Region: ${graysRegion}.
Valid matchedAtlasIds to pick from (choose only relevant ones): cerebrum, circle_of_willis, cerebellum, brainstem_cord, brachial_plexus, sciatic_nerve, heart, cardiac_valves, aorta, vena_cava, intercostal_van, femoral_triangle, trachea, lungs, diaphragm, liver_gallbladder, portal_triad, stomach, intestines, kidneys, ureters_bladder, pelvic_floor, skeleton, upper_limb_bones, lower_limb_bones, pectoralis_deltoid, biceps_forearm, quadriceps_hamstrings.
Notes: ${String(slidesOrLos).slice(0, 8000)}`;

      const contents = scannedPageBase64
        ? [{ text: promptText }, { inlineData: { data: scannedPageBase64, mimeType: "image/jpeg" } }]
        : promptText;

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              graysCorrelation: { type: Type.STRING },
              specimenFocus: { type: Type.STRING },
              surfaceLandmarks: { type: Type.ARRAY, items: { type: Type.STRING } },
              dissectionLayers: { type: Type.ARRAY, items: { type: Type.STRING } },
              neurovascularDangers: { type: Type.ARRAY, items: { type: Type.STRING } },
              matchedAtlasIds: { type: Type.ARRAY, items: { type: Type.STRING } },
              spotterQuestions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    prompt: { type: Type.STRING },
                    options: { type: Type.ARRAY, items: { type: Type.STRING } },
                    correctIndex: { type: Type.INTEGER },
                    explanation: { type: Type.STRING },
                  },
                  required: ["prompt", "options", "correctIndex", "explanation"],
                },
              },
            },
            required: ["title", "surfaceLandmarks", "dissectionLayers", "neurovascularDangers", "matchedAtlasIds", "spotterQuestions"],
          },
        },
      });
      res.json(safeParseJson(response.text));
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 9b. Interactive LearnData-style 3D Anatomy Spatial AI Tutor
  app.post("/api/ai/anatomy-tutor", async (req, res) => {
    const {
      question = "",
      selectedStructureId = "heart",
      selectedStructureName = "Heart",
      region = "all",
      slidesContext = "",
      history = [],
      profile,
    } = req.body ?? {};

    const cleanQuestion = String(question || "").trim();
    if (!cleanQuestion) {
      res.status(400).json({ error: "Please ask an anatomy question." });
      return;
    }

    const studentName = formatAddressName(profile);
    const validIds =
      "cerebrum, circle_of_willis, cerebellum, brainstem_cord, brachial_plexus, sciatic_nerve, heart, cardiac_valves, aorta, vena_cava, intercostal_van, femoral_triangle, trachea, lungs, diaphragm, liver_gallbladder, portal_triad, stomach, intestines, kidneys, ureters_bladder, pelvic_floor, female_reproductive, female_external_genitalia, male_reproductive, skeleton, upper_limb_bones, lower_limb_bones, pectoralis_deltoid, biceps_forearm, quadriceps_hamstrings, thoracic_duct_lymphatics, spleen_lymphoid, integument_layers, mammary_glands";
    const validCameras =
      "anterior, lateral, posterior, head_neck, thorax, abdomen, pelvis, perineum, upper_limb, lower_limb";

    try {
      const ai = getAiClient();
      const recentHistory = Array.isArray(history)
        ? history
            .slice(-4)
            .map((m: any) => `${m?.role === "user" ? "Student" : "Tutor"}: ${String(m?.text || "").slice(0, 320)}`)
            .join("\n")
        : "";
      const notesSnippet = String(slidesContext || "").trim().slice(0, 3500);

      const promptText = `You are a spatial 3D Anatomy AI Tutor (like LearnData AI + Gray's Anatomy educator) helping ${studentName}.
Currently Focused 3D Structure: ${selectedStructureName} (id: ${selectedStructureId}, region: ${region})
${notesSnippet ? `Uploaded Lecture / Notes Context:\n${notesSnippet}\n` : ""}${recentHistory ? `Recent Conversation:\n${recentHistory}\n` : ""}Student Question: "${cleanQuestion}"

Respond concisely with:
1. "answer": A clear, high-yield 2-4 sentence spatial & clinical explanation directly answering the question (if notes are attached, weave them in).
2. "highlightStructureIds": Pick 1 to 4 exact IDs from this allowed list that should glow/highlight in the 3D scene: [${validIds}]. Put the most relevant primary structure first.
3. "recommendedCamera": Pick the single best camera preset from: [${validCameras}].
4. "keyLandmarks": 2-4 short spatial relations or surface landmarks (under 14 words each).
5. "clinicalLesionPearl": 1 crisp clinical lesion, deficit, or OSCE exam trap.
6. "spotterQuestion": 1 short multiple-choice spotter question testing the answer (4 options, correctIndex 0-3, brief explanation, and targetStructureId from the allowed list).`;

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: promptText,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              answer: { type: Type.STRING },
              highlightStructureIds: { type: Type.ARRAY, items: { type: Type.STRING } },
              recommendedCamera: { type: Type.STRING },
              keyLandmarks: { type: Type.ARRAY, items: { type: Type.STRING } },
              clinicalLesionPearl: { type: Type.STRING },
              spotterQuestion: {
                type: Type.OBJECT,
                properties: {
                  prompt: { type: Type.STRING },
                  options: { type: Type.ARRAY, items: { type: Type.STRING } },
                  correctIndex: { type: Type.INTEGER },
                  explanation: { type: Type.STRING },
                  targetStructureId: { type: Type.STRING },
                },
                required: ["prompt", "options", "correctIndex", "explanation", "targetStructureId"],
              },
            },
            required: [
              "answer",
              "highlightStructureIds",
              "recommendedCamera",
              "keyLandmarks",
              "clinicalLesionPearl",
              "spotterQuestion",
            ],
          },
        },
      });
      res.json(safeParseJson(response.text));
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 9. BaDR OSCE & Clinical Languages Simulator (Connected to Real Voice OSCE)
  app.post("/api/ai/badr-osce", async (req, res) => {
    const { courseId = "badr_clinical", stationTitle = "Clinical Consultation", studentMessage = "", history = [], profile } = req.body ?? {};
    const studentName = formatAddressName(profile);

    try {
      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Scenario: ${stationTitle}
Student Doctor: ${studentName}
Course Track: ${courseId}
Student's Spoken Question/Action: "${studentMessage}"
Recent Dialogue: ${JSON.stringify(Array.isArray(history) ? history.slice(-5) : [])}

Act as the simulated patient in a South African casualty / clinic. Reply directly in character (natural, concise, realistic symptoms). Also supply examiner feedback in "examinerTip". If isiXhosa/Afrikaans, provide English translation in "translation".`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              patientReply: { type: Type.STRING },
              translation: { type: Type.STRING },
              examinerTip: { type: Type.STRING },
              suggestedNextPhrase: { type: Type.STRING },
            },
            required: ["patientReply", "examinerTip"],
          },
        },
      });
      res.json(safeParseJson(response.text));
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 12. IHS & BaDR Course Test & Study Guide Generator
  app.post("/api/ai/course-studio", async (req, res) => {
    const { courseId = "ihs", courseTitle = "", termPeriod = "", notesText = "", mode = "quiz", profile } = req.body ?? {};
    const studentName = formatAddressName(profile);
    const scopeLabel = `${courseTitle || courseId} (${termPeriod || "All"})`;

    try {
      const ai = getAiClient();
      if (mode === "quiz") {
        const response = await ai.models.generateContent({
          model: MODEL_NAME,
          contents: `Create a 4-question assessment quiz for "${scopeLabel}" for ${studentName}:\n\n${String(notesText).slice(0, 8000)}`,
          config: {
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                questions: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      stem: { type: Type.STRING },
                      options: { type: Type.ARRAY, items: { type: Type.STRING } },
                      correctIndex: { type: Type.INTEGER },
                      explanation: { type: Type.STRING },
                    },
                    required: ["stem", "options", "correctIndex", "explanation"],
                  },
                },
              },
              required: ["title", "questions"],
            },
          },
        });
        res.json({ mode: "quiz", ...safeParseJson(response.text) });
        return;
      }

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Synthesize a UCT exam prep brief for "${scopeLabel}" for ${studentName}:\n\n${String(notesText).slice(0, 8000)}`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              summary: { type: Type.STRING },
              keyCheckpoints: { type: Type.ARRAY, items: { type: Type.STRING } },
              practicalTips: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ["title", "summary", "keyCheckpoints", "practicalTips"],
          },
        },
      });
      res.json({ mode: "brief", ...safeParseJson(response.text) });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 13. Medical Crossword Generator (grounded in active sources & cases)
  app.post("/api/ai/crossword", async (req, res) => {
    const { sources = [], cases = [], topic = "", track = "uct_clinical" } = req.body ?? {};
    const sourceText = (Array.isArray(sources) ? sources : [])
      .slice(0, 6)
      .map((s: any) => `${s.title || "Source"}: ${String(s.content || "").slice(0, 1200)}`)
      .join("\n\n");
    const caseText = (Array.isArray(cases) ? cases : [])
      .slice(0, 4)
      .map((c: any) => `${c.title || "Case"}: ${(c.learningObjectives || []).map((o: any) => o.text).join("; ")}`)
      .join("\n");

    const contextBlock = [
      topic ? `Focus Topic: ${topic}` : "",
      sourceText ? `Active Notebook Sources:\n${sourceText}` : "",
      caseText ? `Active Cases:\n${caseText}` : "",
    ]
      .filter(Boolean)
      .join("\n\n");

    try {
      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Generate 14 single-word medical crossword entries for a ${track} medical student based on the study content below.
Rules:
- Each "word" MUST be a single uppercase English/medical word containing ONLY letters A-Z (no spaces, no hyphens, no numbers), length 4 to 11 letters.
- Mix long anchor words (8-11 letters) and shorter connecting words (4-7 letters) with common vowels/consonants so they intersect easily.
- Each "clue" should be a crisp 1-sentence medical clue.
- Each "pearl" should be a 1-sentence high-yield clinical pearl.

${contextBlock || "General Medicine, Cardiology, Renal Physiology, Pharmacology, and Infectious Diseases."}`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              entries: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    word: { type: Type.STRING },
                    clue: { type: Type.STRING },
                    pearl: { type: Type.STRING },
                  },
                  required: ["word", "clue", "pearl"],
                },
              },
            },
            required: ["title", "entries"],
          },
        },
      });
      res.json(safeParseJson(response.text));
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 14. Past Paper & Resource Bible (e.g., Ashraaf's Notes) Summarizer
  app.post("/api/ai/past-paper-summary", async (req, res) => {
    const {
      title = "Medical Study Resource",
      category = "past_paper",
      subjectTag = "General",
      examYear = "",
      content = "",
      track = "uct_clinical",
      profile,
    } = req.body ?? {};

    if (!String(content).trim()) {
      res.status(400).json({ error: "Document content is required to generate a summary." });
      return;
    }

    const studentName = formatAddressName(profile);
    const isPastPaper = category === "past_paper" || category === "past_paper_summary";

    try {
      const ai = getAiClient();
      const prompt = isPastPaper
        ? `Analyze this medical past year exam paper / test paper for ${studentName} (${track}).
Paper: ${title} (${subjectTag}${examYear ? ` · ${examYear}` : ""})
Create a crisp exam-prep summary including:
1. "summary": High-yield overview of what this paper tests and core concepts tested.
2. "keyTopics": 6–10 specific topics tested in order of weight.
3. "blueprintNotes": Breakdown of question styles, recurring clinical/basic-science patterns, and mark distribution advice.
4. "recurringTraps": 3–5 traps examiners used or common student mistakes.
5. "studyChecklist": 4–6 concrete revision items before sitting a similar test.

CONTENT:\n${String(content).slice(0, 28000)}`
        : `Summarize this foundational medical resource (e.g., Basic Sciences / Ashraaf's Notes / Textbook chapter) for ${studentName} (${track}).
Resource: ${title} (${subjectTag})
Create:
1. "summary": Clear, structured high-yield synthesis (mechanisms, pathways, key distinctions).
2. "keyTopics": 6–10 high-yield headings covered.
3. "blueprintNotes": Exam-relevance map (how basic sciences connect to clinical vignettes and MCQ traps).
4. "recurringTraps": 3–5 classic confusion pairs or exam traps.
5. "studyChecklist": 4–6 rapid self-test checkpoints.

CONTENT:\n${String(content).slice(0, 28000)}`;

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: { type: Type.STRING },
              keyTopics: { type: Type.ARRAY, items: { type: Type.STRING } },
              blueprintNotes: { type: Type.STRING },
              recurringTraps: { type: Type.ARRAY, items: { type: Type.STRING } },
              studyChecklist: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ["summary", "keyTopics", "blueprintNotes", "recurringTraps", "studyChecklist"],
          },
        },
      });
      res.json(safeParseJson(response.text));
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 15. Tailor-Made Exam Paper & Marking Memo Generator
  app.post("/api/ai/tailor-exam", async (req, res) => {
    const {
      title = "Tailor-Made Medical Exam",
      focusTopics = "",
      format = "mixed",
      questionCount = 8,
      difficulty = "clinical",
      materials = [],
      track = "uct_clinical",
      profile,
    } = req.body ?? {};

    const studentName = formatAddressName(profile);
    const safeCount = Math.min(Math.max(Number(questionCount) || 8, 3), 20);
    const materialBlock = (Array.isArray(materials) ? materials : [])
      .slice(0, 8)
      .map(
        (m: any, i: number) =>
          `--- Material ${i + 1}: ${m.title || "Resource"} [${m.category || "notes"}] ---\n${String(
            m.content || ""
          ).slice(0, 6000)}`
      )
      .join("\n\n");

    const formatRule =
      format === "mcq"
        ? `ALL ${safeCount} questions MUST have type="mcq" with 5 realistic single-best-answer options (A-E text without letter prefixes) and valid 0-4 correctIndex.`
        : format === "saq"
        ? `ALL ${safeCount} questions MUST have type="saq" (short-answer / structured clinical or basic-science exam question with empty options array and a detailed bulleted marking-memo modelAnswer worth 3-6 marks).`
        : `Mix roughly 65% type="mcq" (5 options, correctIndex 0-4, marks=1 or 2) and 35% type="saq" (structured short-answer worth 3-5 marks, empty options array).`;

    try {
      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Design a tailor-made medical exam paper for ${studentName} (${track}).
Exam Title: ${title}
Difficulty / Level: ${difficulty}
Focus Topics: ${focusTopics || "High-yield topics drawn directly from the attached Past Papers & Notes"}
Question Count: Exactly ${safeCount} questions.
Format Rule: ${formatRule}

Rules:
- Mirror the question style, depth, and recurring traps found in the student's Past Year Papers & Summaries, grounded in their Basic Sciences / Ashraaf's Notes or clinical guidelines where provided.
- Use clean Unicode symbols (SpO₂, K⁺, HCO₃⁻, ≥, ≤) and South African STG / NHLS SI units when clinical.
- Put the specific source document or topic name in "sourceRef", and put a concise 2–4 word system or discipline tag (e.g. "Renal Physiology", "Autonomic Pharm", "Cardiology") in "topic" for Score Analytics.

ATTACHED STUDENT MATERIALS (PAST PAPERS, SUMMARIES & RESOURCES):
${materialBlock || "General MBChB Basic Sciences & Clinical Medicine."}`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              questions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    type: { type: Type.STRING },
                    stem: { type: Type.STRING },
                    options: { type: Type.ARRAY, items: { type: Type.STRING } },
                    correctIndex: { type: Type.INTEGER },
                    marks: { type: Type.INTEGER },
                    modelAnswer: { type: Type.STRING },
                    explanation: { type: Type.STRING },
                    examinerTip: { type: Type.STRING },
                    sourceRef: { type: Type.STRING },
                    topic: { type: Type.STRING },
                  },
                  required: [
                    "type",
                    "stem",
                    "options",
                    "marks",
                    "modelAnswer",
                    "explanation",
                    "examinerTip",
                    "sourceRef",
                    "topic",
                  ],
                },
              },
            },
            required: ["title", "questions"],
          },
        },
      });
      res.json(safeParseJson(response.text));
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 16. One-Click Past Paper / Resource "Study Pack" Generator (Summary + Flashcards + Revision Tasks)
  app.post("/api/ai/past-paper-study-pack", async (req, res) => {
    const {
      title = "Medical Study Resource",
      category = "past_paper",
      subjectTag = "General",
      examYear = "",
      examDate = "",
      content = "",
      track = "uct_clinical",
      profile,
    } = req.body ?? {};

    if (!String(content).trim()) {
      res.status(400).json({ error: "Document content is required to generate a Study Pack." });
      return;
    }

    const studentName = formatAddressName(profile);
    try {
      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Create a complete One-Click Exam Study Pack from this uploaded medical document for ${studentName} (${track}).
Resource: ${title} (${category} · ${subjectTag}${examYear ? ` · ${examYear}` : ""})
Upcoming Exam Anchor Date: ${examDate || "Over the next 5 days"}

Generate in one cohesive response:
1. "summary": Crisp, high-yield exam synthesis (pathophysiology, mechanisms, clinical triggers, SA STG lines where relevant).
2. "keyTopics": 6–10 exact exam topics tested/covered.
3. "blueprintNotes": Exam blueprint & recurring examiner traps / mark-scoring strategy.
4. "recurringTraps": 3–5 specific traps students fall into on this material.
5. "flashcards": 8 high-yield Active Recall flashcards (each with concise "front", high-yield "back", 1-sentence "clinicalPearl", and 1-3 word "highYieldTag").
6. "studyTasks": 4 concrete revision sessions to add to the student's Study Planner (each with clear "title", "category" one of ["qbank","recall","lecture_review","anatomy_lab"], "dayLabel" e.g. "Today", "Tomorrow", "Day 3", "Day 4", "suggestedTime" like "16:30", "durationMinutes" 30-60, and supportive "gentleTip").

Use clean Unicode (SpO₂, K⁺, HCO₃⁻, ≥, ≤). No markdown noise inside JSON fields.

CONTENT:
${String(content).slice(0, 28000)}`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: { type: Type.STRING },
              keyTopics: { type: Type.ARRAY, items: { type: Type.STRING } },
              blueprintNotes: { type: Type.STRING },
              recurringTraps: { type: Type.ARRAY, items: { type: Type.STRING } },
              flashcards: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    front: { type: Type.STRING },
                    back: { type: Type.STRING },
                    clinicalPearl: { type: Type.STRING },
                    highYieldTag: { type: Type.STRING },
                  },
                  required: ["front", "back", "clinicalPearl", "highYieldTag"],
                },
              },
              studyTasks: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    category: { type: Type.STRING },
                    dayLabel: { type: Type.STRING },
                    suggestedTime: { type: Type.STRING },
                    durationMinutes: { type: Type.INTEGER },
                    gentleTip: { type: Type.STRING },
                  },
                  required: [
                    "title",
                    "category",
                    "dayLabel",
                    "suggestedTime",
                    "durationMinutes",
                    "gentleTip",
                  ],
                },
              },
            },
            required: [
              "summary",
              "keyTopics",
              "blueprintNotes",
              "recurringTraps",
              "flashcards",
              "studyTasks",
            ],
          },
        },
      });
      res.json(safeParseJson(response.text));
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 17. Strictly Grounded Anatomy Textbook AI (Answers ONLY from retrieved PDF excerpts with page citations)
  app.post("/api/ai/grays-grounded", async (req, res) => {
    const {
      question = "",
      structureName = "",
      excerpts = [],
      mode = "qa",
      profile,
    } = req.body ?? {};

    const validExcerpts = (Array.isArray(excerpts) ? excerpts : [])
      .filter(
        (e: any) =>
          e &&
          Number.isFinite(Number(e.page)) &&
          typeof e.text === "string" &&
          e.text.trim().length > 0
      )
      .slice(0, 8);

    if (validExcerpts.length === 0) {
      res.status(400).json({
        error:
          "No textbook page excerpts provided. Please load your Anatomy PDF and select a structure with matching pages first.",
      });
      return;
    }

    const cleanQuestion = String(question || "").trim();
    const cleanStructure = String(structureName || "").trim();
    if (!cleanQuestion && !cleanStructure) {
      res.status(400).json({ error: "A question or anatomical structure is required." });
      return;
    }

    let runningChars = 0;
    const excerptBlocks: string[] = [];
    for (const ex of validExcerpts) {
      const pageNum = Math.floor(Number(ex.page));
      const chapterTag = ex.chapter ? ` · ${String(ex.chapter)}` : "";
      const textSlice = String(ex.text).trim().slice(0, 3500);
      const block = `[PDF Page ${pageNum}${chapterTag}]\n${textSlice}`;
      if (runningChars + block.length > 24000) break;
      excerptBlocks.push(block);
      runningChars += block.length;
    }

    const studentName = formatAddressName(profile);
    const modePrompt =
      mode === "danger_zones"
        ? "Focus specifically on surgical/procedural neurovascular danger zones, vulnerable structures, and clinical correlates mentioned in the excerpts."
        : mode === "relations"
        ? "Focus specifically on anatomical borders, anterior/posterior/superior/inferior/medial/lateral relations, and course described in the excerpts."
        : "Answer the student's question accurately and concisely for MBChB OSCE/surgical prep.";

    try {
      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `You are a strictly source-grounded Anatomy Textbook tutor for ${studentName}.
CRITICAL GROUNDING RULES:
1. Answer ONLY using facts explicitly stated in the RETRIEVED TEXTBOOK EXCERPTS below.
2. Do NOT add outside textbook facts from memory, even if you think they are true.
3. Cite the exact PDF page number in parentheses for every claim, e.g. (p. 214).
4. If the retrieved pages do not cover part of the question, state that clearly in "missingInfo" and do not guess.
5. ${modePrompt}

Structure Focus: ${cleanStructure || "General Anatomy"}
Student Question: ${cleanQuestion || `Summarize the key surgical anatomy, relations, and clinical points for ${cleanStructure}.`}

RETRIEVED TEXTBOOK EXCERPTS:
${excerptBlocks.join("\n\n---\n\n")}`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              answer: { type: Type.STRING },
              relationsSummary: { type: Type.STRING },
              dangerZones: { type: Type.ARRAY, items: { type: Type.STRING } },
              citations: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    page: { type: Type.INTEGER },
                    quote: { type: Type.STRING },
                    note: { type: Type.STRING },
                  },
                  required: ["page", "quote", "note"],
                },
              },
              missingInfo: { type: Type.STRING },
            },
            required: [
              "title",
              "answer",
              "relationsSummary",
              "dangerZones",
              "citations",
              "missingInfo",
            ],
          },
        },
      });
      res.json(safeParseJson(response.text));
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // ============================================================================
  // STUDY LAB ENDPOINTS (Quiz Lab, Teach-Back, Socratic Tutor, Mnemonic Maker)
  // ============================================================================

  // 1. Quiz Lab: Single-Best-Answer MCQs with explanations & weak spot tags
  app.post("/api/ai/quiz-lab", async (req, res) => {
    const {
      topic = "",
      notes = "",
      questionCount = 5,
      difficulty = "standard",
      track = "uct_clinical",
    } = req.body ?? {};

    if (!topic && !notes) {
      res.status(400).json({ error: "Please provide a medical topic or paste/drop lecture notes." });
      return;
    }

    try {
      const ai = getAiClient();
      const count = Math.min(Math.max(Number(questionCount) || 5, 1), 10);
      const prompt = `You are a senior medical faculty examiner and question-writer specializing in ${track} (UCT MBChB and International Clinical Board standards).
Generate exactly ${count} clinical Single-Best-Answer (SBA) multiple choice questions based on:
TOPIC: ${topic || "Clinical Medicine"}
DIFFICULTY: ${difficulty}
SOURCE NOTES:
${(notes || "").slice(0, 5000)}

Requirements:
- Each question must test clinical reasoning, pathophysiology, diagnosis, or management.
- Provide 5 clear plausible options (A through E). Only 1 is the single best answer.
- Provide a rigorous explanation: why the correct choice is right, why the distractors are wrong, and a high-yield clinical pearl.
- Assign an accurate topic tag to each question for tracking student weak spots.`;

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              topic: { type: Type.STRING },
              questions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    stem: { type: Type.STRING },
                    options: { type: Type.ARRAY, items: { type: Type.STRING } },
                    correctIndex: { type: Type.INTEGER },
                    explanation: { type: Type.STRING },
                    whyDistractorsWrong: { type: Type.ARRAY, items: { type: Type.STRING } },
                    clinicalPearl: { type: Type.STRING },
                    topicTag: { type: Type.STRING },
                  },
                  required: ["stem", "options", "correctIndex", "explanation", "clinicalPearl", "topicTag"],
                },
              },
            },
            required: ["title", "topic", "questions"],
          },
        },
      });

      res.json(safeParseJson(response.text));
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 2. Teach-Back: Evaluate user's memory explanation out of 100
  app.post("/api/ai/teach-back", async (req, res) => {
    const { topic = "", explanation = "", track = "uct_clinical" } = req.body ?? {};

    if (!topic || !explanation) {
      res.status(400).json({ error: "Please provide both the topic and your memory explanation." });
      return;
    }

    try {
      const ai = getAiClient();
      const prompt = `You are an expert medical academic evaluating a student's teach-back explanation for ${track}.
TOPIC TO EXPLAIN: ${topic}
STUDENT'S RECALL EXPLANATION:
"${explanation.slice(0, 4000)}"

Evaluate strictly on medical accuracy, mechanism of disease, clinical reasoning, and completeness.
Return:
1. score: Integer 0 to 100 (where 85+ is honors level, 70-84 solid pass, 50-69 borderline, <50 critical gaps).
2. keyAccuracies: List of core accurate points the student got right.
3. missingGaps: Critical high-yield concepts or guidelines the student missed.
4. misconceptions: Any pathophysiological errors, incorrect drug dosages/contraindications, or exam traps.
5. examinerFeedback: Constructive, encouraging registrar evaluation.
6. nextAction: One concrete recommendation to solidify this topic.`;

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              topic: { type: Type.STRING },
              score: { type: Type.INTEGER },
              keyAccuracies: { type: Type.ARRAY, items: { type: Type.STRING } },
              missingGaps: { type: Type.ARRAY, items: { type: Type.STRING } },
              misconceptions: { type: Type.ARRAY, items: { type: Type.STRING } },
              examinerFeedback: { type: Type.STRING },
              nextAction: { type: Type.STRING },
            },
            required: ["topic", "score", "keyAccuracies", "missingGaps", "misconceptions", "examinerFeedback", "nextAction"],
          },
        },
      });

      res.json(safeParseJson(response.text));
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 3. Socratic Tutor: Clinical tutor guiding step-by-step with hints
  app.post("/api/ai/socratic-turn", async (req, res) => {
    const {
      topic = "",
      messages = [],
      studentMessage = "",
      track = "uct_clinical",
    } = req.body ?? {};

    try {
      const ai = getAiClient();
      const conversationHistory = Array.isArray(messages)
        ? messages.slice(-8).map((m: any) => `${m.role === "student" ? "Student" : "Registrar"}: ${m.text}`).join("\n")
        : "";

      const prompt = `You are a seasoned Socratic Medical Registrar teaching a medical student (${track}).
TOPIC: ${topic}
PREVIOUS DIALOGUE:
${conversationHistory}

LATEST STUDENT REPLY: "${studentMessage || "I'd like to explore this topic."}"

Instruction:
- Do NOT lecture or dump paragraphs of facts.
- Do NOT simply give the answer. Guide the student's clinical thought process.
- Reply conversationally with 1-3 sentences.
- Provide a subtle, graduated hint that points toward the underlying pathophysiology or clinical sign.
- Conclude with ONE direct, focused follow-up question.
- If the student has accurately identified the key mechanism or answer, set isConceptMastered to true and praise their deductive reasoning.`;

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              reply: { type: Type.STRING },
              hint: { type: Type.STRING },
              followUpQuestion: { type: Type.STRING },
              isConceptMastered: { type: Type.BOOLEAN },
            },
            required: ["reply", "followUpQuestion", "isConceptMastered"],
          },
        },
      });

      res.json(safeParseJson(response.text));
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 4. Mnemonic Maker: 3 distinct high-yield memory anchors
  app.post("/api/ai/mnemonic-maker", async (req, res) => {
    const { topic = "", keyPoints = "" } = req.body ?? {};

    if (!topic && !keyPoints) {
      res.status(400).json({ error: "Please provide a medical topic or list." });
      return;
    }

    try {
      const ai = getAiClient();
      const prompt = `Create 3 distinct, highly memorable medical mnemonics for:
TOPIC: ${topic}
KEY CONCEPTS / LIST ITEMS:
${(keyPoints || "").slice(0, 2000)}

Styles required:
1. acronym: A clean first-letter acronym with each letter mapped clearly in a breakdown table.
2. visual_story: A vivid, sensory, slightly humorous or dramatic medical story / memory palace cue.
3. clinical_anchor: A punchy clinical rhyme, bedside rule of thumb, or memorable association.`;

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              topic: { type: Type.STRING },
              mnemonics: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    type: { type: Type.STRING },
                    title: { type: Type.STRING },
                    mnemonic: { type: Type.STRING },
                    breakdown: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          letterOrSymbol: { type: Type.STRING },
                          meaning: { type: Type.STRING },
                        },
                        required: ["letterOrSymbol", "meaning"],
                      },
                    },
                    storyOrAnchor: { type: Type.STRING },
                    memoryTrick: { type: Type.STRING },
                  },
                  required: ["type", "title", "mnemonic", "breakdown", "storyOrAnchor", "memoryTrick"],
                },
              },
            },
            required: ["topic", "mnemonics"],
          },
        },
      });

      res.json(safeParseJson(response.text));
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 5. Turbo Pack: One-click Lecture/Notes -> Summary + Cheat Sheet + Cloze + Quiz + Flashcards + Audio Script
  app.post("/api/ai/turbo-pack", async (req, res) => {
    const {
      topic = "",
      notes = "",
      track = "uct_clinical",
      profile,
    } = req.body ?? {};

    if (!String(topic).trim() && !String(notes).trim()) {
      res.status(400).json({ error: "Please provide a topic or drop/paste lecture notes." });
      return;
    }

    const studentName = formatAddressName(profile);
    try {
      const ai = getAiClient();
      const prompt = `Create a unified Rapid Medical Study Pack for ${studentName} (${track}, UCT MBChB + SA STG/EML + Board standard).
TOPIC: ${topic || "High-Yield Medical Topic"}
NOTES / SOURCE TEXT:
${String(notes || "").slice(0, 14000)}

Produce ALL of the following in one crisp JSON bundle:
1. title: Clear study pack title.
2. topic: Concise 2-4 word medical discipline/topic tag.
3. executiveSummary: 2-3 punchy sentences capturing the core mechanism, diagnostic trigger, and management priority.
4. cheatSheet: 3-4 structured sections (heading, 3-5 high-yield bullets, and keyNumbers like diagnostic cutoffs/doses).
5. clozeCards: 6 fill-in-the-blank memory items where "promptWithBlank" replaces ONE crucial term/drug/number with "____" and "answer" is that exact 1-4 word answer.
6. questions: 4 clinical Single-Best-Answer (SBA) MCQs with 5 plausible options (0-4 correctIndex), whyDistractorsWrong, clinicalPearl, and topicTag.
7. flashcards: 6 Active Recall cards (front, back, clinicalPearl, highYieldTag).
8. podcastScript: 6 conversational study-podcast turns alternating between "Dr. Sam" and "Alex" walking through the highest-yield exam points naturally.

Use clean Unicode symbols (SpO₂, K⁺, HCO₃⁻, ≥, ≤).`;

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              topic: { type: Type.STRING },
              executiveSummary: { type: Type.STRING },
              cheatSheet: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    heading: { type: Type.STRING },
                    bullets: { type: Type.ARRAY, items: { type: Type.STRING } },
                    keyNumbers: { type: Type.ARRAY, items: { type: Type.STRING } },
                  },
                  required: ["heading", "bullets", "keyNumbers"],
                },
              },
              clozeCards: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    promptWithBlank: { type: Type.STRING },
                    answer: { type: Type.STRING },
                    hint: { type: Type.STRING },
                    clinicalPearl: { type: Type.STRING },
                  },
                  required: ["promptWithBlank", "answer", "hint", "clinicalPearl"],
                },
              },
              questions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    stem: { type: Type.STRING },
                    options: { type: Type.ARRAY, items: { type: Type.STRING } },
                    correctIndex: { type: Type.INTEGER },
                    explanation: { type: Type.STRING },
                    whyDistractorsWrong: { type: Type.ARRAY, items: { type: Type.STRING } },
                    clinicalPearl: { type: Type.STRING },
                    topicTag: { type: Type.STRING },
                  },
                  required: ["stem", "options", "correctIndex", "explanation", "clinicalPearl", "topicTag"],
                },
              },
              flashcards: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    front: { type: Type.STRING },
                    back: { type: Type.STRING },
                    clinicalPearl: { type: Type.STRING },
                    highYieldTag: { type: Type.STRING },
                  },
                  required: ["front", "back", "clinicalPearl", "highYieldTag"],
                },
              },
              podcastScript: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    speaker: { type: Type.STRING },
                    line: { type: Type.STRING },
                  },
                  required: ["speaker", "line"],
                },
              },
            },
            required: [
              "title",
              "topic",
              "executiveSummary",
              "cheatSheet",
              "clozeCards",
              "questions",
              "flashcards",
              "podcastScript",
            ],
          },
        },
      });

      res.json(safeParseJson(response.text));
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 6. Adaptive Smart Study: Memorize & Cloze Mastery Set
  app.post("/api/ai/smart-study", async (req, res) => {
    const {
      topic = "",
      notes = "",
      count = 8,
      track = "uct_clinical",
    } = req.body ?? {};

    if (!String(topic).trim() && !String(notes).trim()) {
      res.status(400).json({ error: "Please provide a topic or study notes for Smart Study." });
      return;
    }

    const safeCount = Math.min(Math.max(Number(count) || 8, 4), 12);
    try {
      const ai = getAiClient();
      const prompt = `Build an adaptive Smart Study & Memorize drill set (${safeCount} items) for ${track} medical students.
TOPIC: ${topic || "Clinical Medicine"}
NOTES:
${String(notes || "").slice(0, 8000)}

Rules for each item:
- "promptWithBlank": A crisp clinical/pathophysiological statement with ONE high-yield term, drug, threshold, or anatomical structure replaced by "____".
- "answer": Exact concise 1-4 word missing term.
- "distractors": Exactly 3 plausible medical distractors (different from "answer") so the student can also play Quick Choice mode.
- "hint": A short clue (e.g., mechanism or first-letter hint) without giving away the answer directly.
- "explanation": 1-2 sentence high-yield explanation.
- "topicTag": Short subtopic tag (2-4 words).
Use clean Unicode (SpO₂, K⁺, HCO₃⁻, ≥, ≤).`;

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              topic: { type: Type.STRING },
              items: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    promptWithBlank: { type: Type.STRING },
                    answer: { type: Type.STRING },
                    distractors: { type: Type.ARRAY, items: { type: Type.STRING } },
                    hint: { type: Type.STRING },
                    explanation: { type: Type.STRING },
                    topicTag: { type: Type.STRING },
                  },
                  required: [
                    "promptWithBlank",
                    "answer",
                    "distractors",
                    "hint",
                    "explanation",
                    "topicTag",
                  ],
                },
              },
            },
            required: ["title", "topic", "items"],
          },
        },
      });

      res.json(safeParseJson(response.text));
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 7. Smart Ingest: AI auto-classify uploaded files (course, category, subject, case, synopsis)
  app.post("/api/ai/classify-upload", async (req, res) => {
    const {
      fileName = "",
      sampleText = "",
      outlineTitles = [],
      courses = [],
      cases = [],
      subjects = [],
    } = req.body ?? {};

    if (!String(fileName).trim() && !String(sampleText).trim()) {
      res.status(400).json({ error: "A file name or excerpt is required for Smart Ingest." });
      return;
    }

    try {
      const ai = getAiClient();
      const courseList = (Array.isArray(courses) ? courses : [])
        .slice(0, 24)
        .map((c: any) => `${c.id} (${c.shortTitle || c.title})`)
        .join(", ");
      const caseList = (Array.isArray(cases) ? cases : [])
        .slice(0, 40)
        .map((c: any) => `${c.id}: ${c.title}`)
        .join("\n");
      const subjectList = (Array.isArray(subjects) ? subjects : []).slice(0, 20).join(", ");
      const outlines = (Array.isArray(outlineTitles) ? outlineTitles : []).slice(0, 30).join(" | ");

      const prompt = `Classify this uploaded study document accurately by Course, Material Type, and Case Folder so the student does not have to tag it manually.
File Name: ${String(fileName).slice(0, 180)}
Outline / Bookmarks: ${outlines || "None"}
Sample Text:
${String(sampleText).slice(0, 5000)}

Allowed Course IDs: ${courseList || "biomedical, ihs, badr_core, badr_clinical, badr_family, badr_isixhosa, badr_afrikaans, research_project"}
Allowed Course Resource Kinds: "lecture_notes" | "learning_objectives" | "resource" | "case_notes"
Allowed Vault Categories: "ashraaf_basic_science" | "past_paper" | "past_paper_summary" | "lecture_notes" | "clinical_guideline" | "other"
Allowed Subject / Topic Tags: ${subjectList || "Basic Sciences (Integrated), IHS & Public Health, Clinical Skills, Family Medicine / BaDR, Pharmacology, Pathology, Physiology, General"}
Available Case Folders (return the matching Case ID ONLY when the document clearly belongs to that exact case number or topic, otherwise return ""):
${caseList || "None"}

Rules:
- "cleanTitle": Clean human-readable title (remove underscores/extensions, keep key topic/case number/year).
- "suggestedCaseId": Return "" unless the document explicitly matches one of the listed cases.
- "examYear": 4-digit year if this is a past paper or dated exam (else "").
- "synopsis": Concise 2-sentence high-yield summary of what this file covers.`;

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              cleanTitle: { type: Type.STRING },
              suggestedCourseId: { type: Type.STRING },
              suggestedKind: { type: Type.STRING },
              suggestedCategory: { type: Type.STRING },
              suggestedSubject: { type: Type.STRING },
              suggestedCaseId: { type: Type.STRING },
              examYear: { type: Type.STRING },
              synopsis: { type: Type.STRING },
            },
            required: [
              "cleanTitle",
              "suggestedCourseId",
              "suggestedKind",
              "suggestedCategory",
              "suggestedSubject",
              "suggestedCaseId",
              "examYear",
              "synopsis",
            ],
          },
        },
      });

      res.json(safeParseJson(response.text));
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 8. Scanned PDF & Image Notes Multimodal OCR Extractor
  app.post("/api/ai/ocr-extract", async (req, res) => {
    const { title = "Scanned Document", pages = [] } = req.body ?? {};
    const validPages = (Array.isArray(pages) ? pages : [])
      .filter((p: any) => p && typeof p.base64Data === "string" && p.base64Data.length > 50)
      .slice(0, 6);

    if (validPages.length === 0) {
      res.status(400).json({ error: "At least one rendered page image is required for OCR." });
      return;
    }

    try {
      const ai = getAiClient();
      const parts: Array<any> = [
        {
          text: `Perform accurate medical OCR & structured note transcription on these ${validPages.length} scanned page(s) from "${String(title).slice(0, 120)}".
Rules:
- Preserve exact headings, drug names, lab values, tables (in clean text), and annotations.
- Also transcribe handwritten margin notes or callout arrows clearly.
- Output structured JSON matching each page number (${validPages.map((p: any) => p.page).join(", ")}).`,
        },
      ];

      for (const p of validPages) {
        parts.push({ text: `--- Page ${Number(p.page) || 1} ---` });
        parts.push({
          inlineData: {
            mimeType: p.mimeType === "image/png" ? "image/png" : "image/jpeg",
            data: p.base64Data,
          },
        });
      }

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: [{ role: "user", parts }],
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              pages: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    page: { type: Type.INTEGER },
                    extractedText: { type: Type.STRING },
                  },
                  required: ["page", "extractedText"],
                },
              },
              combinedNotes: { type: Type.STRING },
            },
            required: ["pages", "combinedNotes"],
          },
        },
      });

      res.json(safeParseJson(response.text));
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 9. Past Paper Cross-Analyzer & Exam Gap Heatmap
  app.post("/api/ai/past-paper-heatmap", async (req, res) => {
    const { papers = [], lectureNotesSummary = "", weakSpots = [], track = "uct_clinical", profile } = req.body ?? {};
    const validPapers = (Array.isArray(papers) ? papers : [])
      .filter((p: any) => p && String(p.content || "").trim().length > 15)
      .slice(0, 10);

    if (validPapers.length === 0) {
      res.status(400).json({ error: "Upload or paste at least one Past Paper or Summary to analyze exam trends." });
      return;
    }

    const studentName = formatAddressName(profile);
    const papersBlock = validPapers
      .map(
        (p: any, i: number) =>
          `[PAPER ${i + 1}: ${String(p.title || "Past Paper")} | Year: ${String(p.year || "Unknown")} | Subject: ${String(p.subjectTag || "General")}]\n${String(p.content).slice(0, 4500)}`
      )
      .join("\n\n---\n\n");

    const weakBlock = (Array.isArray(weakSpots) ? weakSpots : [])
      .slice(0, 8)
      .map((w: any) => `${w.topic} (${w.missCount} misses)`)
      .join(", ");

    try {
      const ai = getAiClient();
      const prompt = `Analyze these ${validPapers.length} past medical exam papers/summaries for ${studentName} (${track}) to build an Exam Frequency & Gap Heatmap.

PAST PAPERS:
${papersBlock}

${lectureNotesSummary ? `STUDENT LECTURE NOTES COVERAGE:\n${String(lectureNotesSummary).slice(0, 4000)}\n` : ""}
${weakBlock ? `RECORDED WEAK SPOTS:\n${weakBlock}\n` : ""}

Identify:
1. "recurringTopics": 6-10 topics ranked by how frequently/heavily they appear across papers ("paperCount" out of ${validPapers.length}, "examWeight" one of ["critical","high","moderate"], "papersCited", "focusTip").
2. "lectureVsExamGaps": 3-5 specific exam angles, calculations, drugs, or SA guideline details frequently tested in past papers that students often miss in regular lecture reading.
3. "topThreePriorities": Exact 3 highest-ROI actions for tonight's revision.`;

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              papersAnalyzed: { type: Type.INTEGER },
              recurringTopics: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    topic: { type: Type.STRING },
                    paperCount: { type: Type.INTEGER },
                    papersCited: { type: Type.ARRAY, items: { type: Type.STRING } },
                    examWeight: { type: Type.STRING },
                    focusTip: { type: Type.STRING },
                  },
                  required: ["topic", "paperCount", "papersCited", "examWeight", "focusTip"],
                },
              },
              lectureVsExamGaps: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    gapTitle: { type: Type.STRING },
                    whyItMatters: { type: Type.STRING },
                    recommendedAction: { type: Type.STRING },
                  },
                  required: ["gapTitle", "whyItMatters", "recommendedAction"],
                },
              },
              topThreePriorities: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ["papersAnalyzed", "recurringTopics", "lectureVsExamGaps", "topThreePriorities"],
          },
        },
      });

      res.json(safeParseJson(response.text));
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 10. Clinical Ward-Round Podcast Episode Generator (Single Voice & Dual Attending/Intern Q&A)
  app.post("/api/ai/podcast-episode", async (req, res) => {
    const {
      topic = "",
      specialty = "Internal Medicine",
      notes = "",
      sourceNotes = "",
      dialogueMode = "single",
      track = "uct_clinical",
    } = req.body ?? {};

    const combinedNotes = [String(notes || "").trim(), String(sourceNotes || "").trim()]
      .filter(Boolean)
      .join("\n\n")
      .slice(0, 7000);

    if (!String(topic).trim() && !combinedNotes) {
      res.status(400).json({ error: "Please enter a clinical topic or select notes to synthesize an episode." });
      return;
    }

    const isDual = dialogueMode === "dual";

    try {
      const ai = getAiClient();
      const prompt = isDual
        ? `You are scripting a crisp 2-voice clinical ward-round Q&A podcast (${track}) between an "Attending" (senior consultant) and an "Intern" (bright final-year medical student / intern).
Topic: ${String(topic || specialty).slice(0, 300)}
Specialty: ${String(specialty).slice(0, 80)}
${combinedNotes ? `Grounded Course / Vault Reference Notes:\n${combinedNotes}` : ""}

Return an array "segments" of 6 to 8 conversational turns alternating naturally between "Attending" and "Intern".
Requirements:
- Keep each turn concise (2-4 spoken sentences) so each segment synthesizes smoothly as spoken audio.
- Plain spoken prose only (no markdown bullets, asterisks, emojis, or bracketed stage directions; spell out symbols cleanly).
- Have the Intern present or reason through the key clue/trap and the Attending challenge, clarify pathophysiology, SA STG/EML first-line management, and red flags.
- Also include "transcript" as the plain strings array matching "segments" in order, plus "duration" (e.g. "03:45").`
        : `You are an attending clinician hosting a crisp, high-yield medical ward-round audio briefing (${track}).
Topic: ${String(topic || specialty).slice(0, 300)}
Specialty: ${String(specialty).slice(0, 80)}
${combinedNotes ? `Grounded Course / Vault Reference Notes:\n${combinedNotes}` : ""}

Write a natural, spoken clinical audio script broken into 5 distinct spoken segments ("transcript" array of 5 concise paragraphs/sentences, and matching "segments" array with speaker "Attending").
Requirements:
- Conversational, authoritative bedside teaching cadence suitable for listening while walking on wards.
- Plain spoken prose only (avoid markdown bullets, asterisks, or emojis; spell out awkward symbols or write clean readable phrases).
- Include diagnostic clues, red-flag differentiation, and first-line management pearls grounded in any provided reference notes.
- Estimate spoken duration (e.g. "03:30").`;

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              duration: { type: Type.STRING },
              specialty: { type: Type.STRING },
              description: { type: Type.STRING },
              transcript: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              segments: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    speaker: { type: Type.STRING },
                    line: { type: Type.STRING },
                  },
                  required: ["speaker", "line"],
                },
              },
            },
            required: ["title", "duration", "specialty", "description", "transcript", "segments"],
          },
        },
      });

      const parsed = safeParseJson(response.text);
      const rawSegments = Array.isArray(parsed?.segments) ? parsed.segments : [];
      const normalizedSegments =
        rawSegments.length > 0
          ? rawSegments.map((s: { speaker?: string; line?: string }, idx: number) => ({
              speaker: isDual
                ? /intern|student|junior/i.test(String(s?.speaker || ""))
                  ? "Intern"
                  : /attending|consult|senior/i.test(String(s?.speaker || ""))
                  ? "Attending"
                  : idx % 2 === 0
                  ? "Attending"
                  : "Intern"
                : "Attending",
              line: String(s?.line || "").trim(),
            }))
          : (Array.isArray(parsed?.transcript) ? parsed.transcript : []).map((line: string, idx: number) => ({
              speaker: isDual ? (idx % 2 === 0 ? "Attending" : "Intern") : "Attending",
              line: String(line || "").trim(),
            }));

      const normalizedTranscript =
        normalizedSegments.length > 0
          ? normalizedSegments.map((s: { line: string }) => s.line)
          : Array.isArray(parsed?.transcript)
          ? parsed.transcript
          : [];

      res.json({
        ...parsed,
        dialogueMode: isDual ? "dual" : "single",
        transcript: normalizedTranscript,
        segments: normalizedSegments,
      });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 10B. AI OSCE Examiner Grading & Bedside Communication Coach
  app.post("/api/ai/osce-grade", async (req, res) => {
    const {
      stationTitle = "Clinical OSCE Station",
      scenario = "",
      steps = [],
      completedSteps = [],
      orderedLabs = [],
      transcript = [],
      track = "uct_clinical",
    } = req.body ?? {};

    if (!String(scenario).trim() && (!Array.isArray(transcript) || transcript.length === 0)) {
      res.status(400).json({ error: "Station scenario and consultation transcript are required for AI Examiner grading." });
      return;
    }

    try {
      const ai = getAiClient();
      const stepList = Array.isArray(steps) ? steps : [];
      const doneIndices = new Set(Array.isArray(completedSteps) ? completedSteps : []);
      const checklistSummary = stepList
        .map((s: string, i: number) => `[${doneIndices.has(i) ? "DONE" : "MISSED"}] ${s}`)
        .join("\n");

      const chatText = (Array.isArray(transcript) ? transcript : [])
        .map((m: { role?: string; text?: string }) => `${m.role === "doctor" ? "CANDIDATE" : "PATIENT"}: ${String(m.text || "")}`)
        .join("\n")
        .slice(0, 6000);

      const prompt = `You are a senior medical school OSCE Examiner (${track}) grading a student's live consultation.
Station: ${String(stationTitle).slice(0, 200)}
Clinical Scenario: ${String(scenario).slice(0, 1000)}
Investigations Ordered by Candidate: ${Array.isArray(orderedLabs) && orderedLabs.length > 0 ? orderedLabs.join(", ") : "None ordered yet"}

Rubric Checklist Status:
${checklistSummary || "No explicit steps listed"}

Consultation Transcript:
${chatText || "Candidate has not spoken to the patient yet."}

Grade rigorously yet constructively. Evaluate what the candidate ACTUALLY asked, explained, and ordered in the transcript alongside the checklist.
Return:
- overallScore (0-100 integer)
- domainScores: { history (0-100), clinicalReasoning (0-100), redFlags (0-100), communicationSbar (0-100) }
- strengths (2-4 specific observations from their transcript/orders)
- missedItems (2-4 critical questions, red flags, exams, or counselling steps missed)
- coachingFeedback (concise 2-3 sentence examiner debrief)
- sampleSbarUpgrade (model 3-4 sentence closing explanation + SBAR escalation summary the candidate can emulate)`;

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              overallScore: { type: Type.INTEGER },
              domainScores: {
                type: Type.OBJECT,
                properties: {
                  history: { type: Type.INTEGER },
                  clinicalReasoning: { type: Type.INTEGER },
                  redFlags: { type: Type.INTEGER },
                  communicationSbar: { type: Type.INTEGER },
                },
                required: ["history", "clinicalReasoning", "redFlags", "communicationSbar"],
              },
              strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
              missedItems: { type: Type.ARRAY, items: { type: Type.STRING } },
              coachingFeedback: { type: Type.STRING },
              sampleSbarUpgrade: { type: Type.STRING },
            },
            required: [
              "overallScore",
              "domainScores",
              "strengths",
              "missedItems",
              "coachingFeedback",
              "sampleSbarUpgrade",
            ],
          },
        },
      });

      res.json(safeParseJson(response.text));
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 11. Gemini 3.8 Neural Text-to-Speech (v1beta unary WAV audio)
  app.post("/api/ai/tts", async (req, res) => {
    const {
      text = "",
      voiceName = "Kore",
      style = "Clear, warm medical registrar delivering a high-yield ward round briefing",
    } = req.body ?? {};

    const cleanText = String(text).trim().slice(0, 2200);
    if (!cleanText) {
      res.status(400).json({ error: "Text is required for speech synthesis." });
      return;
    }

    if (!ttsAi) {
      res.status(500).json({ error: "GEMINI_API_KEY is not configured in the server environment." });
      return;
    }

    const allowedVoices = ["Puck", "Charon", "Kore", "Fenrir", "Zephyr"];
    const safeVoice = allowedVoices.includes(String(voiceName)) ? String(voiceName) : "Kore";
    const safeStyle = String(style).trim().slice(0, 180) || "Clear, warm clinical educator";

    try {
      const response = await ttsAi.models.generateContent({
        model: "gemini-3.8-flash-lite-tts",
        contents: [
          {
            role: "user",
            parts: [
              {
                text: cleanText,
                speechMetadata: {
                  style: safeStyle,
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: safeVoice },
            },
          },
        },
      });

      const base64Audio =
        response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;

      if (!base64Audio) {
        res.status(502).json({ error: "Voice model returned an empty audio clip." });
        return;
      }

      res.json({
        audioBase64: base64Audio,
        mimeType: "audio/wav",
      });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 12. Lecture Audio Transcription + Cleaned Timestamped Notes + 3D Anatomy Term Detection
  app.post("/api/ai/transcribe-lecture", async (req, res) => {
    const {
      audioBase64 = "",
      mimeType = "audio/webm",
      title = "Medical Lecture Recording",
      track = "uct_clinical",
    } = req.body ?? {};

    const cleanB64 = String(audioBase64 || "").trim();
    if (cleanB64.length < 40) {
      res.status(400).json({ error: "Recorded or uploaded audio data is required." });
      return;
    }

    const safeMime = String(mimeType || "audio/webm").split(";")[0].trim() || "audio/webm";
    const safeTitle = String(title || "Lecture").trim().slice(0, 120);

    try {
      const ai = getAiClient();
      let rawTranscriptText = "";

      // Step 1: Try dedicated Gemini 3.5 Transcribe first; fall back seamlessly to MODEL_NAME if unavailable
      try {
        const txResp = await ai.models.generateContent({
          model: "gemini-3.5-transcribe",
          contents: [
            {
              role: "user",
              parts: [
                {
                  text: `Accurately transcribe this medical/anatomy lecture recording ("${safeTitle}") with clear [MM:SS] timestamps every 15-30 seconds and accurate anatomical, pharmacological, and clinical spelling.`,
                },
                {
                  inlineData: {
                    data: cleanB64,
                    mimeType: safeMime,
                  },
                },
              ],
            },
          ],
        });
        rawTranscriptText = String(txResp.text || "").trim();
      } catch {
        rawTranscriptText = "";
      }

      const structurePrompt = rawTranscriptText
        ? `Organize and clean this medical lecture transcript ("${safeTitle}", Track: ${track}) into high-yield timestamped study segments and extract every anatomical structure or organ mentioned so we can auto-link them to our 3D Anatomy Atlas.

RAW TRANSCRIPT:
${rawTranscriptText.slice(0, 22000)}`
        : `Listen to this medical lecture recording ("${safeTitle}", Track: ${track}) and produce an accurate AI-cleaned transcription split into timestamped segments (startSec, endSec, text), a concise 2-3 sentence summary, and detected anatomical structures/organs to link in a 3D Anatomy Atlas.`;

      const parts: Array<any> = [{ text: structurePrompt }];
      if (!rawTranscriptText) {
        parts.push({
          inlineData: {
            data: cleanB64,
            mimeType: safeMime,
          },
        });
      }

      const structured = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: [{ role: "user", parts }],
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: { type: Type.STRING },
              cleanedTranscript: { type: Type.STRING },
              segments: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    startSec: { type: Type.NUMBER },
                    endSec: { type: Type.NUMBER },
                    text: { type: Type.STRING },
                  },
                  required: ["startSec", "endSec", "text"],
                },
              },
              detectedStructures: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    term: { type: Type.STRING },
                    clinicalContext: { type: Type.STRING },
                  },
                  required: ["term", "clinicalContext"],
                },
              },
            },
            required: ["summary", "cleanedTranscript", "segments", "detectedStructures"],
          },
        },
      });

      res.json(safeParseJson(structured.text));
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 13. Interactive Medical Pathway / Flowchart & Mind-Map Canvas Generator
  app.post("/api/ai/pathway-canvas", async (req, res) => {
    const {
      topic = "",
      sourceNotes = "",
      track = "uct_clinical",
    } = req.body ?? {};

    const combined = `${String(topic || "").trim()}\n${String(sourceNotes || "").trim()}`.trim();
    if (!combined) {
      res.status(400).json({ error: "Enter a topic or select lecture notes to generate a pathway canvas." });
      return;
    }

    try {
      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: [
          {
            role: "user",
            parts: [
              {
                text: `Build a clear, exam-accurate interactive medical flowchart / pathway / mind-map graph for a ${track} medical student.
Layout coordinates must fit neatly inside a canvas workspace of x: 60..880, y: 60..580 with non-overlapping step/branch positions (6 to 14 nodes max).
Use shapes thoughtfully:
- "rect" for physiological steps / organs / enzymes
- "diamond" for clinical decision / branching points
- "pill" for start / outcome states
- "callout" for high-yield clinical pearls or red-flag traps

INPUT TOPIC / NOTES:
${combined.slice(0, 12000)}`,
              },
            ],
          },
        ],
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              subtitle: { type: Type.STRING },
              nodes: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    label: { type: Type.STRING },
                    detail: { type: Type.STRING },
                    shape: { type: Type.STRING },
                    color: { type: Type.STRING },
                    x: { type: Type.NUMBER },
                    y: { type: Type.NUMBER },
                  },
                  required: ["id", "label", "detail", "shape", "color", "x", "y"],
                },
              },
              edges: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    from: { type: Type.STRING },
                    to: { type: Type.STRING },
                    label: { type: Type.STRING },
                  },
                  required: ["id", "from", "to"],
                },
              },
            },
            required: ["title", "subtitle", "nodes", "edges"],
          },
        },
      });

      res.json(safeParseJson(response.text));
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 13. Live AI Standardized Patient Consultation Turn (Medlapril-style OSCE)
  app.post("/api/ai/osce-patient-turn", async (req, res) => {
    const {
      stationTitle = "Clinical OSCE Station",
      scenario = "",
      vitals = "",
      focusedExam = "",
      orderedLabs = [],
      history = [],
      doctorMessage = "",
      track = "uct_clinical",
    } = req.body ?? {};

    const cleanDoctorMsg = String(doctorMessage).trim().slice(0, 1500);
    if (!cleanDoctorMsg) {
      res.status(400).json({ error: "Doctor message is required." });
      return;
    }

    try {
      const ai = getAiClient();
      const recentHistory = (Array.isArray(history) ? history : [])
        .slice(-10)
        .map((m: { role?: string; text?: string }) =>
          `${m.role === "doctor" ? "DOCTOR" : "PATIENT"}: ${String(m.text || "").slice(0, 500)}`
        )
        .join("\n");

      const prompt = `You are acting as a realistic Standardized Patient in a medical school OSCE (${track}).
Station: ${String(stationTitle).slice(0, 160)}
Scenario & Background: ${String(scenario).slice(0, 900)}
True Patient Vitals (do NOT recite raw numbers unless the doctor asks about vitals or says they are examining you): ${String(vitals).slice(0, 300)}
Physical Exam Truth (only reveal sensations if the doctor asks about or examines that area): ${String(focusedExam).slice(0, 400)}
Labs Already Ordered by Doctor: ${Array.isArray(orderedLabs) && orderedLabs.length > 0 ? orderedLabs.join(", ") : "None yet"}

Recent Consultation Dialogue:
${recentHistory || "(Start of consultation)"}

DOCTOR JUST SAID:
"${cleanDoctorMsg}"

Roleplay Guidelines:
- Reply ONLY as the patient in natural first-person speech (2 to 4 concise, realistic sentences).
- Answer the specific question the doctor just asked using plausible clinical details consistent with the scenario (onset, severity, radiation, associated symptoms, ICE — Ideas/Concerns/Expectations, PMHx, meds, allergies).
- Never break character, never give medical textbook lists, and never reveal the rubric or diagnosis prematurely.
- If the doctor uses heavy medical jargon, ask a brief natural clarifying question like a real patient would.`;

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              patientReply: { type: Type.STRING },
              emotionCue: { type: Type.STRING },
            },
            required: ["patientReply"],
          },
        },
      });

      const parsed = safeParseJson(response.text) as {
        patientReply?: string;
        emotionCue?: string;
      };
      res.json({
        patientReply: String(parsed?.patientReply || "").trim(),
        emotionCue: String(parsed?.emotionCue || "").trim(),
      });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 14. Snap-to-Study Multimodal Photo / Handwritten Note -> Flashcards & Breakdown
  app.post("/api/ai/snap-study", async (req, res) => {
    const {
      title = "Snapped Study Notes",
      imageBase64 = "",
      mimeType = "image/jpeg",
      extraText = "",
      track = "uct_clinical",
      count = 8,
    } = req.body ?? {};

    const cleanB64 = String(imageBase64 || "").replace(/^data:[^;]+;base64,/, "").trim();
    const cleanExtra = String(extraText || "").trim().slice(0, 6000);
    if (!cleanB64 && cleanExtra.length < 15) {
      res.status(400).json({ error: "Provide an image photo or pasted note text to snap into study cards." });
      return;
    }

    const safeCount = Math.min(14, Math.max(3, Number(count) || 8));

    try {
      const ai = getAiClient();
      const parts: Array<any> = [
        {
          text: `You are a high-yield medical study coach (${track}). Inspect the attached photo of handwritten notes, lecture slide, whiteboard diagram, or lab printout (plus any pasted context below) and convert it into active-recall study material.

Title hint: "${String(title).slice(0, 120)}"
${cleanExtra ? `Additional note text:\n${cleanExtra}` : ""}

Requirements:
1. Extract & synthesize the core clinical concepts into a crisp "summaryMarkdown" (bulleted, bold key terms, SA STG / clinical exam pearls where applicable).
2. Generate exactly ${safeCount} high-yield spaced-repetition flashcards directly from the content (clear question/vignette on "front", concise accurate answer on "back", a practical ward/exam "clinicalPearl", and a short "highYieldTag").`,
        },
      ];

      if (cleanB64) {
        parts.push({
          inlineData: {
            mimeType: String(mimeType).startsWith("image/") ? String(mimeType) : "image/jpeg",
            data: cleanB64,
          },
        });
      }

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: [{ role: "user", parts }],
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              deckTitle: { type: Type.STRING },
              specialty: { type: Type.STRING },
              summaryMarkdown: { type: Type.STRING },
              detectedTopics: { type: Type.ARRAY, items: { type: Type.STRING } },
              cards: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    front: { type: Type.STRING },
                    back: { type: Type.STRING },
                    clinicalPearl: { type: Type.STRING },
                    highYieldTag: { type: Type.STRING },
                  },
                  required: ["front", "back", "clinicalPearl", "highYieldTag"],
                },
              },
            },
            required: ["deckTitle", "specialty", "summaryMarkdown", "cards"],
          },
        },
      });

      res.json(safeParseJson(response.text));
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Production and Vite Dev Serving

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: "spa",
      plugins: [
        {
          name: "disable-hmr-client-ws",
          enforce: "post",
          transform(code, id) {
            if (id.includes("vite/dist/client/client.mjs")) {
              return {
                code: code
                  .replace(/transport\.connect\(createHMRHandler\(handleMessage\)\);?/g, "/* HMR WebSocket disabled */")
                  .replace(/else throw new SendBeforeConnectError\("send was called before connect"\);?/g, "else return; /* HMR disabled */"),
                map: null,
              };
            }
          },
        },
      ],
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => res.sendFile(path.join(distPath, "index.html")));
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Meridian Med server running on port ${PORT} [Primary: ${MODEL_NAME}]`);
  });
}

startServer();
