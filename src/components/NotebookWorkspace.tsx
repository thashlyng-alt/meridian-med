
import React, { useEffect, useMemo, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  CloudDrivePicker,
  type CloudAiAction,
  type CloudPickedFile,
  type CloudProviderId,
} from "./CloudDrivePicker";
import {
  ArrowDown,
  ArrowLeftRight,
  ArrowRight,
  ArrowUp,
  BookmarkPlus,
  BookOpen,
  Box,
  Brain,
  Check,
  CheckSquare,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Cloud,
  Code2,
  Coffee,
  Compass,
  Copy,
  Download,
  Eye,
  FileCheck2,
  FileText,
  Film,
  Flame,
  GraduationCap,
  Headphones,
  HelpCircle,
  Layers,
  Loader2,
  Maximize2,
  Minimize2,
  MoreHorizontal,
  Network,
  PanelLeft,
  PanelRight,
  Paperclip,
  Pause,
  Pin,
  Play,
  Plus,
  Presentation,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Square,
  Table2,
  Timer,
  Trash2,
  AlertTriangle,
  Info,
  Upload,
  Volume2,
  VolumeX,
  X,
  Mic,
  MicOff,
} from "lucide-react";
import { useFocusTimer } from "../FocusTimerContext";
import type {
  AiQuotaSnapshot,
  AttachmentPayload,
  BodySystemId,
  ChatMessage,
  CourseUpload,
  ExamTrack,
  MeridianUiAction,
  NotebookLayoutMode,
  NotebookSource,
  SourceGuideResult,
  StudioOutput,
  ThinkingDepth,
  TutorMode,
  UserProfile,
  WeakSpotTopic,
  WorkspaceView,
} from "../types";
import {
  MODE_META,
  STARTER_PROMPTS,
  TRACK_LABELS,
  getTrackLabel,
} from "../data/seedData";
import { cleanMedicalMarkdown } from "../utils/markdownClean";
import { extractAnyFile, saveVaultFilePayload } from "../utils/fileVault";
import { FileDropzone } from "./FileDropzone";
import { GeminiSpark } from "./GeminiSpark";
import { ArtifactStudioPanel, type ArtifactItem } from "./ArtifactStudioPanel";
import { buildOfflineDeckFromNotes } from "../utils/offlineStudyEngine";

interface NotebookWorkspaceProps {
  profile: UserProfile;
  darkMode?: boolean;
  sources: NotebookSource[];
  messages: ChatMessage[];
  mode: TutorMode;
  track: ExamTrack;
  thinkingDepth: ThinkingDepth;
  systemFocus: BodySystemId;
  isStreaming: boolean;
  notebookLayout?: NotebookLayoutMode;
  onNotebookLayoutChange?: (layout: NotebookLayoutMode) => void;
  onToggleSource: (id: string) => void;
  onBulkSelectSources?: (mode: "all" | "none" | "only_ids", ids?: string[]) => void;
  onAddSource: (src: Omit<NotebookSource, "id" | "addedAt">) => void;
  onDeleteSource: (id: string) => void;
  onTogglePinSource?: (id: string) => void;
  onMoveSource?: (id: string, dir: "up" | "down") => void;
  onUpdateSource?: (id: string, patch: { title?: string; content?: string }) => void;
  onSystemFocusChange: (sys: BodySystemId) => void;
  onModeChange: (mode: TutorMode) => void;
  onTrackChange: (track: ExamTrack) => void;
  onThinkingDepthChange: (depth: ThinkingDepth) => void;
  onSendMessage: (
    text: string,
    attachment?: AttachmentPayload,
    overrideMode?: TutorMode,
    contextDirective?: string
  ) => void;
  onStopStreaming?: () => void;
  onRegenerateLastResponse?: () => void;
  onSaveCardsToRecall: (
    title: string,
    specialty: string,
    cards: Array<{
      front: string;
      back: string;
      clinicalPearl: string;
      highYieldTag: string;
    }>,
    skipNavigate?: boolean
  ) => void;
  onJumpToAnatomy: (sys: BodySystemId) => void;
  onLogWeakSpot?: (
    topic: string,
    source: WeakSpotTopic["source"],
    detail: string
  ) => void;
  onTriggerAiAction?: (action: MeridianUiAction) => void;
  studioLibrary?: SavedStudioEntry[];
  onSaveStudioLibrary?: (next: SavedStudioEntry[]) => void;
  courseUploads?: CourseUpload[];
  onImportCourseUploads?: (uploads: CourseUpload[]) => void;
  onEnrichSource?: (sourceId: string) => void;
  onRestoreAllLectureNotes?: () => void;
  aiQuota?: AiQuotaSnapshot;
  dueCardCount?: number;
  pendingTaskCount?: number;
  activeWeakSpotCount?: number;
  onOpenView?: (view: WorkspaceView, studyLabTab?: "quiz" | "exam_sim" | "focus_stats") => void;
  onOpenPathwayCanvas?: (mindMap: {
    centralTopic: string;
    branches: Array<{ title: string; nodes: string[]; clinicalLink: string }>;
  }) => void;
}

export interface SavedStudioEntry {
  id: string;
  createdAt: number;
  focusLabel?: string;
  output: StudioOutput;
}

const STUDIO_LIBRARY_KEY = "meridian_studio_library_v1";

function extractNodeText(node: React.ReactNode): string {
  if (node == null || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(extractNodeText).join(" ");
  if (React.isValidElement<{ children?: React.ReactNode }>(node)) {
    return extractNodeText(node.props.children);
  }
  return "";
}

const MEDICAL_MARKDOWN_COMPONENTS: React.ComponentProps<typeof ReactMarkdown>["components"] = {
  table: ({ children }) => (
    <div className="overflow-x-auto my-3.5 rounded-2xl">
      <table>{children}</table>
    </div>
  ),
  blockquote: ({ children }) => {
    const plain = extractNodeText(children);
    const isAlert =
      /red flag|warning|trap|contraindic|never|emergency|caution|⚠️|fatal|toxic/i.test(
        plain
      );
    return (
      <div
        className={`my-3.5 rounded-2xl border px-4 py-3 text-[13.5px] leading-relaxed flex items-start gap-2.5 ${
          isAlert
            ? "bg-amber-50/90 dark:bg-amber-500/10 border-amber-300/80 dark:border-amber-500/35 text-amber-950 dark:text-amber-100"
            : "bg-[var(--color-accent-soft)] border-[var(--color-accent)]/25 text-[var(--text-primary)]"
        }`}
      >
        {isAlert ? (
          <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
        ) : (
          <Info className="w-4 h-4 text-[var(--color-accent)] shrink-0 mt-0.5" />
        )}
        <div className="min-w-0 flex-1 [&>p]:mb-1 [&>p:last-child]:mb-0">
          {children}
        </div>
      </div>
    );
  },
};

interface ThinkingProcessDrawerProps {
  msg: ChatMessage;
  sourceCount: number;
  expanded: boolean | undefined;
  onToggle: () => void;
}

type LearningLensId =
  | "standard"
  | "feynman"
  | "mechanism"
  | "ward_pitch"
  | "exam_traps";

const LEARNING_LENSES: Array<{
  id: LearningLensId;
  label: string;
  hint: string;
  directive?: string;
}> = [
  {
    id: "standard",
    label: "Standard Clinical",
    hint: "Balanced structure: mechanism, features, diagnostics & management",
  },
  {
    id: "feynman",
    label: "Feynman Simple",
    hint: "Plain-English intuition & everyday analogies before technical terms",
    directive:
      "LEARNING LENS — FEYNMAN SIMPLE: Explain using crystal-clear plain-English intuition, everyday clinical analogies, and zero unnecessary jargon before tying back to key exam terms.",
  },
  {
    id: "mechanism",
    label: "Deep Mechanism",
    hint: "Cellular physiology, receptor pathways & biochemical cascades",
    directive:
      "LEARNING LENS — DEEP MECHANISM: Emphasize first-principles cellular physiology, receptor pathways, biochemical cascades, and why each sign or lab change occurs.",
  },
  {
    id: "ward_pitch",
    label: "60s Ward Pitch",
    hint: "Ultra-concise Groote Schuur bedside round summary & STG plan",
    directive:
      "LEARNING LENS — 60s WARD ROUND PITCH: Be ultra-concise, scannable, and practical for groote schuur ward presentation — Lead with 1-line assessment, critical investigations, and SA STG first-line plan.",
  },
  {
    id: "exam_traps",
    label: "Examiner Traps",
    hint: "High-yield distractors, look-alike differentials & next-best-step pivots",
    directive:
      "LEARNING LENS — BOARD EXAMINER TRAPS: Focus sharply on look-alike differentials, classic exam distractors, contraindications, and subtle next-best-step pivots.",
  },
];

function buildSmartFollowups(content: string, track: ExamTrack): string[] {
  const lower = content.toLowerCase();
  const isPreClin =
    track === "uct_preclin" ||
    /\b(embryo|ontogeny|histolog|pathway|enzyme|receptor|transcription|anatomy|nerve|muscle|wave|progenitor)\b/.test(
      lower
    );
  const hasClinicalTx =
    /\b(treatment|management|dose|stg|antibiotic|insulin|diuretic|prognosis|emergency|resus)\b/.test(
      lower
    );

  if (isPreClin && !hasClinicalTx) {
    return [
      "Walk me through this mechanism step-by-step",
      "Contrast the key stages or structures in a table",
      "What are the top 3 exam traps on this topic?",
    ];
  }
  return [
    "Contrast top differentials in a table",
    "Summarize SA STG first-line plan & doses",
    "Quiz me on red flags & next best step",
  ];
}

interface SlashCommandItem {
  cmd: string;
  label: string;
  description: string;
  mode: TutorMode;
  lensId?: LearningLensId;
  prompt: string;
}

const SLASH_COMMANDS: SlashCommandItem[] = [
  {
    cmd: "/outcomes",
    label: "Learning Outcomes Breakdown",
    description: "Map key lecture points cleanly to learning outcomes",
    mode: "synthesis",
    prompt:
      "Give me a structured breakdown of all key points in my active sources aligned clearly with their learning outcomes, pathophysiology mechanisms, and high-yield exam takeaways.",
  },
  {
    cmd: "/ddx",
    label: "Differential Diagnosis Matrix",
    description: "Contrast top differentials & discriminating features in a table",
    mode: "synthesis",
    prompt:
      "Build a high-yield differential diagnosis comparison table from my active sources, showing key discriminating clinical features, bedside signs, and gold-standard investigations.",
  },
  {
    cmd: "/stg",
    label: "SA STG & EML Plan",
    description: "First-line South African management, doses & red flags",
    mode: "synthesis",
    prompt:
      "Summarize the South African STG / EML first-line diagnostic workup, drug choices, escalation triggers, and critical red flags for the conditions in my active sources.",
  },
  {
    cmd: "/traps",
    label: "Board Examiner Traps",
    description: "Classic distractors, look-alikes & next-best-step pivots",
    mode: "synthesis",
    lensId: "exam_traps",
    prompt:
      "Identify the top examiner traps, look-alike conditions, contraindications, and subtle next-best-step pivots tested from my active sources.",
  },
  {
    cmd: "/sba",
    label: "3 Rapid-Fire SBAs",
    description: "Interactive board-style vignettes before revealing answers",
    mode: "drill",
    prompt:
      "Test me with 3 rapid-fire single-best-answer clinical vignettes grounded in my active sources. Wait for my answers before revealing the explanations.",
  },
  {
    cmd: "/ward",
    label: "60s Ward Round Pitch",
    description: "Concise Groote Schuur bedside presentation summary",
    mode: "synthesis",
    lensId: "ward_pitch",
    prompt:
      "Condense the core clinical takeaways from my active sources into a crisp 60-second Groote Schuur ward-round pitch.",
  },
  {
    cmd: "/feynman",
    label: "Feynman Intuition",
    description: "Plain-English mechanism explanation from first principles",
    mode: "synthesis",
    lensId: "feynman",
    prompt:
      "Explain the core mechanism in my active sources using the Feynman technique—clear first-principles intuition before linking back to clinical terms.",
  },
];

const STUDIO_FOCUS_CHIPS = [
  "Exam Traps",
  "SA STG Doses",
  "5-Min High Yield",
  "OSCE Viva Prep",
];

const STUDIO_KIND_META: Record<
  StudioOutput["kind"],
  { label: string; badgeCls: string }
> = {
  study_guide: { label: "Study Guide", badgeCls: "bg-cyan-500/15 text-cyan-500" },
  slides: { label: "Slide Deck", badgeCls: "bg-sky-500/15 text-sky-400" },
  video_overview: { label: "Video Explainer", badgeCls: "bg-rose-500/15 text-rose-400" },
  briefing: { label: "Briefing Doc", badgeCls: "bg-teal-500/15 text-teal-400" },
  audio_overview: { label: "Audio Deep-Dive", badgeCls: "bg-indigo-500/15 text-indigo-400" },
  mind_map: { label: "Mind Map", badgeCls: "bg-emerald-500/15 text-emerald-400" },
  faq: { label: "Viva FAQ", badgeCls: "bg-violet-500/15 text-violet-400" },
  timeline: { label: "Timeline", badgeCls: "bg-cyan-500/15 text-cyan-400" },
  quiz: { label: "MCQ Quiz", badgeCls: "bg-amber-500/15 text-amber-400" },
  matrix: { label: "Compare Table", badgeCls: "bg-purple-500/15 text-purple-400" },
  interactive_artifact: { label: "Interactive Canvas", badgeCls: "bg-violet-500/15 text-violet-400" },
};

function extractInteractiveArtifactFromMarkdown(
  content: string,
  msgId: string
): ArtifactItem | null {
  const match = /```(html|svg)\s*\n([\s\S]*?)```/i.exec(content);
  if (!match) return null;
  const lang = match[1].toLowerCase();
  const code = match[2].trim();
  if (!code || code.length < 30) return null;
  const headingMatch = /^#+\s+(.+)$/m.exec(content);
  return {
    id: `chat-art-${msgId}`,
    title: headingMatch
      ? headingMatch[1].replace(/[*`]/g, "").trim().slice(0, 60)
      : `Interactive ${lang.toUpperCase()} Visual`,
    artifactType: lang === "svg" ? "SVG Diagram" : "Interactive Canvas",
    code,
    createdAt: Date.now(),
  };
}

const ThinkingProcessDrawer: React.FC<ThinkingProcessDrawerProps> = ({
  msg,
  sourceCount,
  expanded,
  onToggle,
}) => {
  const isActivelyThinking = Boolean(
    msg.isStreaming && !msg.isReasoningComplete && !msg.error
  );
  const [liveMs, setLiveMs] = useState<number>(() =>
    msg.thinkingStartedAt ? Math.max(100, Date.now() - msg.thinkingStartedAt) : 0
  );

  useEffect(() => {
    if (!isActivelyThinking || !msg.thinkingStartedAt) return;
    const start = msg.thinkingStartedAt;
    const tick = () => setLiveMs(Math.max(100, Date.now() - start));
    tick();
    const id = window.setInterval(tick, 100);
    return () => window.clearInterval(id);
  }, [isActivelyThinking, msg.thinkingStartedAt]);

  const displayMs = isActivelyThinking
    ? liveMs
    : msg.thinkingDurationMs ?? (msg.reasoning ? 1400 : 0);

  if (!isActivelyThinking && !msg.reasoning && !displayMs) {
    return null;
  }

  const secondsNum = displayMs / 1000;
  const secondsText =
    secondsNum >= 10
      ? `${Math.round(secondsNum)}s`
      : `${secondsNum.toFixed(1)}s`;
  const isOpen = expanded ?? isActivelyThinking;

  return (
    <div className="space-y-1.5">
      <button
        type="button"
        onClick={onToggle}
        className="group inline-flex items-center gap-2 py-1 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer select-none"
      >
        <span
          className={`inline-flex items-center justify-center shrink-0 ${
            isActivelyThinking
              ? "text-[var(--color-accent)] animate-pulse"
              : "text-[var(--text-muted)] group-hover:text-[var(--color-accent)]"
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
        </span>
        <span className={isActivelyThinking ? "text-[var(--text-primary)]" : ""}>
          {isActivelyThinking ? "Thinking" : "Clinical Reasoning"}
        </span>
        <span aria-hidden="true" className="opacity-50">
          ·
        </span>
        <span className="font-mono tabular-nums text-[11.5px]">
          {isActivelyThinking ? secondsText : `Thought for ${secondsText}`}
        </span>
        {isOpen ? (
          <ChevronDown className="w-3.5 h-3.5 opacity-70" />
        ) : (
          <ChevronRight className="w-3.5 h-3.5 opacity-70" />
        )}
      </button>

      {isOpen && (
        <div className="ml-1.5 pl-3.5 border-l border-[var(--border-bright)] space-y-2 py-0.5 text-xs text-[var(--text-muted)] leading-relaxed">
          {msg.reasoning ? (
            <div className="prose-medical text-xs leading-relaxed text-[var(--text-muted)]">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>
                {cleanMedicalMarkdown(msg.reasoning)}
              </ReactMarkdown>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-[11.5px] text-[var(--text-muted)] py-0.5">
              <Clock className="w-3 h-3 text-[var(--color-accent)] shrink-0 animate-spin" />
              <span>
                Synthesizing {sourceCount} active{" "}
                {sourceCount === 1 ? "source" : "sources"}...
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

function getStudioTitle(out: StudioOutput): string {
  if (out.kind === "mind_map") return out.centralTopic;
  return out.title;
}

function formatStudioOutputToMarkdown(out: StudioOutput): {
  title: string;
  content: string;
} {
  if (out.kind === "study_guide") {
    return {
      title: `Study Guide: ${out.title}`,
      content: `# ${out.title}\n\n${out.overview}\n\n## Core Concepts\n${out.keyConcepts
        .map((k) => `- **${k.term}**: ${k.explanation}`)
        .join("\n")}\n\n## Exam Traps\n${out.examTraps.map((t) => `- ${t}`).join("\n")}`,
    };
  }
  if (out.kind === "slides") {
    return {
      title: `Slides: ${out.title}`,
      content: `# ${out.title}\n${out.subtitle}\n\n${out.slides
        .map(
          (sl, i) =>
            `## Slide ${i + 1}: ${sl.title}\n${sl.bullets
              .map((b) => `- ${b}`)
              .join("\n")}\n> Clinical Callout: ${sl.clinicalCallout}\n*Notes:* ${sl.speakerNotes}`
        )
        .join("\n\n")}`,
    };
  }
  if (out.kind === "briefing") {
    return {
      title: `Briefing: ${out.title}`,
      content: `# ${out.title}\n\n${out.summary}\n\n## Diagnostics\n${out.diagnostics
        .map((d) => `- ${d}`)
        .join("\n")}\n\n## SA STG Management\n${out.managementSA
        .map((m) => `- ${m}`)
        .join("\n")}\n\n## Red Flags\n${out.redFlags.map((r) => `- ${r}`).join("\n")}`,
    };
  }
  if (out.kind === "faq") {
    return {
      title: `Viva FAQ: ${out.title}`,
      content: `# ${out.title}\n\n${out.items
        .map(
          (it, i) =>
            `### Q${i + 1}: ${it.question}\n${it.answer}\n*Examiner Tip:* ${it.examinerTip}`
        )
        .join("\n\n")}`,
    };
  }
  if (out.kind === "timeline") {
    return {
      title: `Timeline: ${out.title}`,
      content: `# ${out.title}\n${out.subtitle}\n\n${out.steps
        .map(
          (st) =>
            `### ${st.stage}\n${st.mechanism}\n*Clinical Correlate:* ${st.clinicalCorrelate}`
        )
        .join("\n\n")}`,
    };
  }
  if (out.kind === "mind_map") {
    return {
      title: `Mind Map: ${out.centralTopic}`,
      content: `# ${out.centralTopic}\n\n${out.branches
        .map(
          (b) =>
            `## ${b.title}\n${b.nodes.map((n) => `- ${n}`).join("\n")}\n*Clinical Link:* ${b.clinicalLink}`
        )
        .join("\n\n")}`,
    };
  }
  if (out.kind === "audio_overview") {
    return {
      title: `Audio Script: ${out.title}`,
      content: `# ${out.title}\n\n${out.turns
        .map((t) => `**${t.speaker}:** ${t.line}`)
        .join("\n\n")}`,
    };
  }
  if (out.kind === "video_overview") {
    return {
      title: `Video Script: ${out.title}`,
      content: `# ${out.title}\n\n${out.scenes
        .map(
          (sc, i) =>
            `## Scene ${i + 1}: ${sc.title}\n${sc.visualPoints
              .map((p) => `- ${p}`)
              .join("\n")}\n*Narration:* ${sc.narration}`
        )
        .join("\n\n")}`,
    };
  }
  if (out.kind === "matrix") {
    const header = `| ${out.columns.join(" | ")} |`;
    const sep = `| ${out.columns.map(() => "---").join(" | ")} |`;
    const rows = out.rows.map((r) => `| ${r.join(" | ")} |`).join("\n");
    return {
      title: `Matrix: ${out.title}`,
      content: `# ${out.title}\n\n${header}\n${sep}\n${rows}\n\n**Takeaway:** ${out.keyTakeaway}`,
    };
  }
  if (out.kind === "interactive_artifact") {
    return {
      title: `Artifact: ${out.title}`,
      content: `# ${out.title} (${out.artifactType})\n\n${out.summary}\n\n\`\`\`html\n${out.htmlCode}\n\`\`\``,
    };
  }
  return {
    title: `Quiz: ${out.title}`,
    content: `# ${out.title}\n\n${out.questions
      .map(
        (q, i) =>
          `### ${i + 1}. ${q.stem}\nAnswer: **${q.options[q.correctIndex] || ""}**\n${q.explanation}`
      )
      .join("\n\n")}`,
  };
}

export const NotebookWorkspace: React.FC<NotebookWorkspaceProps> = ({
  profile,
  darkMode = false,
  sources,
  messages,
  mode,
  track,
  thinkingDepth,
  isStreaming,
  notebookLayout = "sources_chat",
  onNotebookLayoutChange,
  onToggleSource,
  onBulkSelectSources,
  onAddSource,
  onDeleteSource,
  onTogglePinSource,
  onMoveSource,
  onUpdateSource,
  onModeChange,
  onTrackChange,
  onThinkingDepthChange,
  onSendMessage,
  onStopStreaming,
  onRegenerateLastResponse,
  onSaveCardsToRecall,
  onLogWeakSpot,
  onTriggerAiAction,
  studioLibrary: syncedStudioLibrary,
  onSaveStudioLibrary,
  courseUploads = [],
  onImportCourseUploads,
  onEnrichSource,
  onRestoreAllLectureNotes,
  aiQuota,
  dueCardCount = 0,
  pendingTaskCount = 0,
  activeWeakSpotCount = 0,
  onOpenView,
  onOpenPathwayCanvas,
}) => {
  const [mobileTab, setMobileTab] = useState<"sources" | "chat" | "studio">(
    "chat"
  );
  const [input, setInput] = useState("");
  const [attachment, setAttachment] = useState<AttachmentPayload | undefined>(
    undefined
  );
  const [expandedReasoning, setExpandedReasoning] = useState<
    Record<string, boolean>
  >({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [noticeBanner, setNoticeBanner] = useState<string | null>(null);
  const [learningLens, setLearningLens] = useState<LearningLensId>("standard");
  const [studyMood, setStudyMood] = useState<"steady" | "tired" | "sprint">("steady");
  const {
    isTimerRunning,
    isActiveSession,
    secondsRemaining,
    toggleTimerRunning,
    switchTimerMode,
    formatTimer,
  } = useFocusTimer();
  const [expandedMsgActions, setExpandedMsgActions] = useState<Record<string, boolean>>({});
  const [openSourceMenuId, setOpenSourceMenuId] = useState<string | null>(null);
  const [showAttachMenu, setShowAttachMenu] = useState(false);
  const [showAllStudioTools, setShowAllStudioTools] = useState(false);
  const [showTuneAiPopover, setShowTuneAiPopover] = useState(false);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const [showChatSearch, setShowChatSearch] = useState(false);
  const [chatSearchQuery, setChatSearchQuery] = useState("");
  const [slashIndex, setSlashIndex] = useState(0);
  const [showScrollToBottom, setShowScrollToBottom] = useState(false);
  const [inspectedSourceId, setInspectedSourceId] = useState<string | null>(null);
  const [editSourceTitle, setEditSourceTitle] = useState("");
  const [editSourceContent, setEditSourceContent] = useState("");

  const [showAddSource, setShowAddSource] = useState(false);
  const [showCloudPicker, setShowCloudPicker] = useState(false);
  const [cloudProviderDefault, setCloudProviderDefault] = useState<CloudProviderId>("google_drive");
  const [showCourseSourcesModal, setShowCourseSourcesModal] = useState(false);
  const [selectedCourseUploadIds, setSelectedCourseUploadIds] = useState<Record<string, boolean>>({});
  const [srcTitle, setSrcTitle] = useState("");
  const [srcKind, setSrcKind] =
    useState<NotebookSource["kind"]>("lecture_notes");
  const [srcContent, setSrcContent] = useState("");
  const [pdfReading, setPdfReading] = useState(false);

  // Chatbox File Dropbox & Drag-and-Drop State
  const [showChatDropbox, setShowChatDropbox] = useState(false);
  const [isChatDragOver, setIsChatDragOver] = useState(false);
  const [isDictating, setIsDictating] = useState(false);
  const [dictationNotice, setDictationNotice] = useState<string | null>(null);
  const recognitionRef = useRef<any>(null);

  const handleToggleDictation = () => {
    const SpeechRecognitionAPI =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognitionAPI) {
      setDictationNotice("Voice dictation is not supported in this browser. Try Chrome, Edge, or Safari.");
      window.setTimeout(() => setDictationNotice(null), 4500);
      return;
    }
    if (isDictating) {
      try {
        recognitionRef.current?.stop();
      } catch {}
      setIsDictating(false);
      return;
    }

    try {
      const recognition = new SpeechRecognitionAPI();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = "en-ZA";
      recognitionRef.current = recognition;

      recognition.onstart = () => setIsDictating(true);
      recognition.onresult = (event: any) => {
        let transcript = "";
        for (let i = event.resultIndex; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript;
        }
        if (transcript) {
          setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
        }
      };
      recognition.onerror = () => setIsDictating(false);
      recognition.onend = () => setIsDictating(false);
      recognition.start();
    } catch {
      setIsDictating(false);
    }
  };
  const [chatFileBusy, setChatFileBusy] = useState(false);
  const [saveDroppedToSources, setSaveDroppedToSources] = useState(true);
  const [isStudioDragOver, setIsStudioDragOver] = useState(false);

  // Persistent Notebook Studio Library + Active Output
  const [localStudioLibrary, setLocalStudioLibrary] = useState<SavedStudioEntry[]>(() => {
    try {
      const raw = localStorage.getItem(STUDIO_LIBRARY_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const studioLibrary = syncedStudioLibrary ?? localStudioLibrary;
  const updateStudioLibrary = (updater: (prev: SavedStudioEntry[]) => SavedStudioEntry[]) => {
    const next = updater(studioLibrary);
    if (onSaveStudioLibrary) {
      onSaveStudioLibrary(next);
    } else {
      setLocalStudioLibrary(next);
    }
  };
  const [activeStudioId, setActiveStudioId] = useState<string | null>(() =>
    studioLibrary[0]?.id ?? null
  );
  const [studioExpanded, setStudioExpanded] = useState(false);
  const [artifactOpen, setArtifactOpen] = useState(false);
  const [artifactItems, setArtifactItems] = useState<ArtifactItem[]>([]);
  const [activeArtifactId, setActiveArtifactId] = useState<string | null>(null);

  const [studioFocus, setStudioFocus] = useState("");
  const [studioLoadingLabel, setStudioLoadingLabel] = useState<string | null>(null);
  const [studioError, setStudioError] = useState<string | null>(null);
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});

  // Audio Overview playback controls
  const [isSpeakingAudio, setIsSpeakingAudio] = useState(false);
  const [audioTurnIndex, setAudioTurnIndex] = useState<number | null>(null);
  const [audioRate, setAudioRate] = useState<1 | 1.25 | 1.5>(1);

  const [slideIndex, setSlideIndex] = useState(0);
  const [showSpeakerNotes, setShowSpeakerNotes] = useState(false);
  const [videoSceneIndex, setVideoSceneIndex] = useState(0);
  const [isPlayingVideo, setIsPlayingVideo] = useState(false);
  const [activeGuideSourceId, setActiveGuideSourceId] = useState<string | null>(
    null
  );
  const [sourceGuides, setSourceGuides] = useState<
    Record<string, SourceGuideResult>
  >({});
  const [guideLoadingId, setGuideLoadingId] = useState<string | null>(null);

  const scrollEndRef = useRef<HTMLDivElement>(null);
  const chatScrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const chatFileInputRef = useRef<HTMLInputElement>(null);
  const videoCanvasRef = useRef<HTMLCanvasElement>(null);
  const audioCancelRef = useRef(false);

  const studioLoading = Boolean(studioLoadingLabel);
  const activeStudioEntry = useMemo(
    () => studioLibrary.find((e) => e.id === activeStudioId) || null,
    [studioLibrary, activeStudioId]
  );
  const studioOutput = activeStudioEntry?.output ?? null;

  const latestAudioEntry = useMemo(
    () =>
      studioLibrary.find((e) => e.output.kind === "audio_overview") || null,
    [studioLibrary]
  );

  useEffect(() => {
    if (onSaveStudioLibrary) return;
    try {
      localStorage.setItem(
        STUDIO_LIBRARY_KEY,
        JSON.stringify(studioLibrary.slice(0, 25))
      );
    } catch {
      /* ignore quota limits */
    }
  }, [studioLibrary, onSaveStudioLibrary]);

  const [sourceSearch, setSourceSearch] = useState("");

  const orderedSources = useMemo(() => {
    const pinned = sources.filter((s) => s.pinned);
    const unpinned = sources.filter((s) => !s.pinned);
    return [...pinned, ...unpinned];
  }, [sources]);

  const filteredOrderedSources = useMemo(() => {
    const q = sourceSearch.trim().toLowerCase();
    if (!q) return orderedSources;
    return orderedSources.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.kind.toLowerCase().includes(q) ||
        s.content.toLowerCase().includes(q)
    );
  }, [orderedSources, sourceSearch]);

  useEffect(() => {
    const el = chatScrollRef.current;
    if (!el) {
      scrollEndRef.current?.scrollIntoView({ behavior: "smooth" });
      return;
    }
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    if (distanceFromBottom < 180 || messages.length <= 2) {
      scrollEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [
    messages.length,
    messages[messages.length - 1]?.content,
    messages[messages.length - 1]?.reasoning,
  ]);

  const handleChatScroll = () => {
    const el = chatScrollRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    setShowScrollToBottom(distanceFromBottom > 240);
  };

  const slashMatch = input.startsWith("/") && !input.includes(" ") && !input.includes("\n");
  const filteredSlashCommands = useMemo(() => {
    if (!slashMatch) return [];
    const q = input.slice(1).toLowerCase();
    return SLASH_COMMANDS.filter(
      (item) =>
        item.cmd.slice(1).includes(q) ||
        item.label.toLowerCase().includes(q)
    );
  }, [slashMatch, input]);

  useEffect(() => {
    setSlashIndex(0);
  }, [input]);

  const inspectedSource = useMemo(
    () => (inspectedSourceId ? sources.find((s) => s.id === inspectedSourceId) || null : null),
    [inspectedSourceId, sources]
  );

  const openSourceInspector = (src: NotebookSource) => {
    setInspectedSourceId(src.id);
    setEditSourceTitle(src.title);
    setEditSourceContent(src.content);
  };

  useEffect(() => {
    return () => {
      audioCancelRef.current = true;
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  useEffect(() => {
    if (studioOutput?.kind !== "video_overview") return;
    const canvas = videoCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const scene =
      studioOutput.scenes[videoSceneIndex] || studioOutput.scenes[0];
    if (!scene) return;

    let rafId = 0;
    const startTime = performance.now();

    const wrapText = (
      text: string,
      x: number,
      y: number,
      maxWidth: number,
      lineHeight: number
    ): number => {
      const words = text.split(" ");
      let line = "";
      let curY = y;
      for (const w of words) {
        const test = line ? `${line} ${w}` : w;
        if (ctx.measureText(test).width > maxWidth && line) {
          ctx.fillText(line, x, curY);
          line = w;
          curY += lineHeight;
        } else {
          line = test;
        }
      }
      if (line) ctx.fillText(line, x, curY);
      return curY + lineHeight;
    };

    const drawFrame = (now: number) => {
      const elapsed = (now - startTime) / 1000;
      const w = canvas.width;
      const h = canvas.height;

      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, "#0F172A");
      grad.addColorStop(0.55, "#112240");
      grad.addColorStop(1, "#0B3B5B");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = "rgba(168, 199, 250, 0.16)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let x = 0; x <= w; x += 12) {
        const y =
          h - 38 + Math.sin(x * 0.025 + elapsed * (isPlayingVideo ? 2.4 : 0.8)) * 7;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      ctx.fillStyle = "rgba(168, 199, 250, 0.18)";
      ctx.fillRect(22, 18, 190, 24);
      ctx.fillStyle = "#A8C7FA";
      ctx.font = "600 11px 'Plus Jakarta Sans', sans-serif";
      ctx.fillText(
        `SCENE ${videoSceneIndex + 1}/${studioOutput.scenes.length} · ${scene.highlightTag.toUpperCase()}`,
        30,
        34
      );

      ctx.fillStyle = "#F8FAFC";
      ctx.font = "700 20px 'Outfit', sans-serif";
      let nextY = wrapText(scene.visualHeadline, 22, 72, w - 44, 26);
      nextY += 8;

      ctx.font = "500 13px 'Plus Jakarta Sans', sans-serif";
      scene.visualPoints.slice(0, 4).forEach((pt, idx) => {
        const fade = isPlayingVideo
          ? Math.min(1, Math.max(0.25, elapsed * 1.4 - idx * 0.35))
          : 1;
        ctx.fillStyle = `rgba(226, 232, 240, ${fade})`;
        ctx.fillText("•", 24, nextY);
        nextY = wrapText(pt, 38, nextY, w - 62, 18) + 4;
      });

      const pct = (videoSceneIndex + 1) / Math.max(1, studioOutput.scenes.length);
      ctx.fillStyle = "rgba(255,255,255,0.12)";
      ctx.fillRect(22, h - 14, w - 44, 4);
      ctx.fillStyle = "#60A5FA";
      ctx.fillRect(22, h - 14, (w - 44) * pct, 4);

      if (isPlayingVideo) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    rafId = requestAnimationFrame(drawFrame);
    return () => cancelAnimationFrame(rafId);
  }, [studioOutput, videoSceneIndex, isPlayingVideo, studioExpanded]);

  const selectedSources = sources.filter((s) => s.selected);
  const activeContextChars = selectedSources.reduce(
    (acc, s) => acc + s.content.length,
    0
  );
  const sentContextChars = selectedSources.reduce(
    (acc, s) => acc + Math.min(s.content.length, 14000),
    0
  );
  const truncatedSourceCount = selectedSources.filter(
    (s) => s.content.length > 14000
  ).length;
  const activeContextWords = selectedSources.reduce(
    (acc, s) => acc + (s.content.trim() ? s.content.trim().split(/\s+/).length : 0),
    0
  );
  const contextLoadPct = Math.min(
    100,
    Math.round((activeContextChars / 60000) * 100)
  );

  const sourcesTokensEst = Math.ceil(sentContextChars / 4);
  const historyChars = messages.reduce(
    (acc, m) => acc + (m.content?.length || 0),
    0
  );
  const historyTokensEst = Math.ceil(historyChars / 4);
  const draftTokensEst = Math.ceil(input.trim().length / 4);
  const systemBaseTokensEst = 1100;
  const lastAssistantUsage = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].role === "assistant" && messages[i].usage) {
        return messages[i].usage;
      }
    }
    return undefined;
  }, [messages]);
  const contextWindowMax = aiQuota?.contextWindowTokens || 1000000;
  const estimatedLiveTokens =
    sourcesTokensEst + historyTokensEst + draftTokensEst + systemBaseTokensEst;
  const sessionTokenCount = lastAssistantUsage?.totalTokens
    ? Math.max(lastAssistantUsage.totalTokens, estimatedLiveTokens)
    : estimatedLiveTokens;
  const sessionTokenPct = Math.min(
    100,
    Math.max(0.5, (sessionTokenCount / contextWindowMax) * 100)
  );
  const remainingContextTokens = Math.max(0, contextWindowMax - sessionTokenCount);
  const estimatedTurnsLeft = Math.max(0, Math.floor(remainingContextTokens / 2400));
  const dailyRemaining = aiQuota?.dayRemaining ?? 2500;
  const dailyLimit = aiQuota?.dayLimit ?? 2500;
  const dailyRemainingPct = Math.min(
    100,
    Math.max(0, Math.round((dailyRemaining / Math.max(1, dailyLimit)) * 100))
  );
  const formatCompactTokens = (n: number) =>
    n >= 1000000
      ? `${(n / 1000000).toFixed(1)}M`
      : n >= 1000
      ? `${(n / 1000).toFixed(1)}k`
      : `${n}`;

  const showToast = (msg: string) => {
    setNoticeBanner(msg);
    setTimeout(() => setNoticeBanner(null), 3200);
  };

  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const handleToggleSpeakMessage = (msgId: string, rawMarkdown: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      showToast("Text-to-speech is unavailable in this browser.");
      return;
    }
    if (speakingMsgId === msgId) {
      window.speechSynthesis.cancel();
      setSpeakingMsgId(null);
      return;
    }
    window.speechSynthesis.cancel();
    const spoken = cleanMedicalMarkdown(rawMarkdown)
      .replace(/```[\s\S]*?```/g, " ")
      .replace(/[#>*_`~|[\]]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (!spoken) return;
    const utter = new SpeechSynthesisUtterance(spoken.slice(0, 6000));
    utter.rate = 1.05;
    utter.onend = () => setSpeakingMsgId(null);
    utter.onerror = () => setSpeakingMsgId(null);
    setSpeakingMsgId(msgId);
    window.speechSynthesis.speak(utter);
  };

  const activeSourceScopeLabel =
    selectedSources.length === 0
      ? "0 active sources (general clinical knowledge)"
      : selectedSources.length === 1
      ? selectedSources[0].title
      : selectedSources.length === 2
      ? `${selectedSources[0].title} & ${selectedSources[1].title}`
      : `${selectedSources.length} active sources (${selectedSources[0].title} + ${
          selectedSources.length - 1
        } more)`;

  const handleExportChatMarkdown = () => {
    if (messages.length === 0) return;
    const lines: string[] = [
      `# Meridian Med Study Session`,
      `Date: ${new Date().toISOString().slice(0, 10)} | Track: ${getTrackLabel(track).short} | Active Sources: ${selectedSources.length}`,
      "",
    ];
    if (selectedSources.length > 0) {
      lines.push("## Grounded Sources");
      selectedSources.forEach((s) => lines.push(`- ${s.title}`));
      lines.push("");
    }
    messages.forEach((m) => {
      if (m.role === "user") {
        lines.push(`## Student Question`, "", m.content.trim(), "");
      } else if (m.content.trim()) {
        lines.push(`### AI Synthesis`, "", cleanMedicalMarkdown(m.content).trim(), "", "---", "");
      }
    });
    const blob = new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `Meridian_Session_${new Date().toISOString().slice(0, 10)}.md`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast("Exported study session as Markdown");
  };

  const handleConvertTextToFlashcards = (
    title: string,
    rawText: string,
    specialty = "Notebook Synthesis"
  ) => {
    const cleanSource = cleanMedicalMarkdown(rawText || "").trim();
    if (!cleanSource) {
      showToast("No readable clinical text found to convert.");
      return;
    }
    const generated = buildOfflineDeckFromNotes({
      rawText: cleanSource,
      deckTitle: title,
      specialty,
      maxCards: 12,
    });
    let cards = generated.cards.map((c) => ({
      front: c.front,
      back: c.back,
      clinicalPearl: c.clinicalPearl,
      highYieldTag: c.highYieldTag,
    }));
    if (cards.length === 0) {
      const blocks = cleanSource
        .split(/\n{2,}|(?=#{1,3}\s)/)
        .map((b) => b.replace(/^#+\s*/, "").trim())
        .filter((b) => b.length > 20)
        .slice(0, 6);
      cards =
        blocks.length > 0
          ? blocks.map((b, idx) => ({
              front: `${title} — Key Clinical Concept #${idx + 1}`,
              back: b.slice(0, 420),
              clinicalPearl: b.slice(0, 180),
              highYieldTag: specialty,
            }))
          : [
              {
                front: `Summarize key clinical takeaways: ${title}`,
                back: cleanSource.slice(0, 420),
                clinicalPearl: cleanSource.slice(0, 180),
                highYieldTag: specialty,
              },
            ];
    }
    onSaveCardsToRecall(title, specialty, cards, true);
    showToast(`Added ${cards.length} flashcard${cards.length === 1 ? "" : "s"} to Active Recall (${title})`);
  };

  const stopAllSpeech = () => {
    audioCancelRef.current = true;
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeakingAudio(false);
    setAudioTurnIndex(null);
    setIsPlayingVideo(false);
  };

  const openInteractiveArtifact = (item: ArtifactItem) => {
    setArtifactItems((prev) => {
      const exists = prev.find((a) => a.id === item.id);
      if (exists) return prev;
      return [item, ...prev].slice(0, 12);
    });
    setActiveArtifactId(item.id);
    setArtifactOpen(true);
  };

  const saveStudioEntry = (output: StudioOutput, focusLabel?: string) => {
    const entry: SavedStudioEntry = {
      id: `studio-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: Date.now(),
      focusLabel: focusLabel || undefined,
      output,
    };
    updateStudioLibrary((prev) => [entry, ...prev].slice(0, 25));
    setActiveStudioId(entry.id);
    setQuizAnswers({});
    setSlideIndex(0);
    setShowSpeakerNotes(false);
    setVideoSceneIndex(0);
    stopAllSpeech();
    if (output.kind === "interactive_artifact") {
      openInteractiveArtifact({
        id: entry.id,
        title: output.title,
        artifactType: output.artifactType,
        summary: output.summary,
        code: output.htmlCode,
        createdAt: entry.createdAt,
      });
    }
  };

  const handleSelectStudioEntry = (entry: SavedStudioEntry) => {
    setActiveStudioId(entry.id);
    setQuizAnswers({});
    setSlideIndex(0);
    setShowSpeakerNotes(false);
    setVideoSceneIndex(0);
    stopAllSpeech();
  };

  const handleDeleteStudioEntry = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    updateStudioLibrary((prev) => {
      const next = prev.filter((item) => item.id !== id);
      if (activeStudioId === id) {
        setActiveStudioId(next[0]?.id ?? null);
      }
      return next;
    });
  };

  const handleResizeTextarea = () => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  };

  const activeLensDirective =
    LEARNING_LENSES.find((l) => l.id === learningLens)?.directive;

  const runSlashCommand = (item: SlashCommandItem) => {
    if (isStreaming) return;
    if (item.lensId) setLearningLens(item.lensId);
    const lensDirective = item.lensId
      ? LEARNING_LENSES.find((l) => l.id === item.lensId)?.directive
      : activeLensDirective;
    setInput("");
    if (textareaRef.current) textareaRef.current.style.height = "auto";
    onSendMessage(item.prompt, attachment, item.mode, lensDirective);
    setAttachment(undefined);
  };

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = input.trim();
    if (slashMatch && filteredSlashCommands.length > 0) {
      const selected = filteredSlashCommands[slashIndex] || filteredSlashCommands[0];
      runSlashCommand(selected);
      return;
    }
    if ((!trimmed && !attachment) || isStreaming) return;
    onSendMessage(
      trimmed || "Explain this uploaded material clearly.",
      attachment,
      undefined,
      activeLensDirective
    );
    setInput("");
    setAttachment(undefined);
    if (textareaRef.current) textareaRef.current.style.height = "auto";
  };

 const handleChatFilesSelected = async (files: File[]) => {
    if (files.length === 0) return;
    setChatFileBusy(true);
    try {
      if (files.length === 1) {
        const file = files[0];
        if (file.type.startsWith("image/")) {
          await new Promise<void>((resolve) => {
            const reader = new FileReader();
            reader.onload = () => {
              const result = String(reader.result || "");
              setAttachment({
                name: file.name,
                mimeType: file.type,
                data: result.split(",")[1] || "",
                previewUrl: result,
              });
              resolve();
            };
            reader.onerror = () => resolve();
            reader.readAsDataURL(file);
          });
          setShowChatDropbox(false);
          return;
        }

        const parsed = await extractAnyFile(file, { maxPdfPages: 2500 });
        const extractedText = (parsed.fullText || parsed.previewText).trim();
        setAttachment({
          name: file.name,
          mimeType: "text/plain",
          data: extractedText.slice(0, 24000),
        });
        if (saveDroppedToSources && extractedText) {
          const vid = `nb-drop-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
          const stored = await saveVaultFilePayload(
            vid,
            file,
            parsed.fullText || extractedText,
            parsed.pageTexts
          );
          onAddSource({
            title: parsed.title || file.name.replace(/\.[^/.]+$/, ""),
            kind: "lecture_notes",
            systemTag: "all",
            vaultId: stored ? vid : undefined,
            pageCount: parsed.numPages,
            content: extractedText.slice(0, stored ? 8000 : 24000),
            selected: true,
          });
          showToast(`Attached "${file.name}" & saved to active Sources`);
        } else {
          showToast(`Attached "${file.name}" to chat`);
        }
        setShowChatDropbox(false);
        return;
      }

      // Multiple files dropped into Chatbox
      let addedCount = 0;
      const combinedSummaries: string[] = [];
      for (const file of files) {
        if (file.type.startsWith("image/")) {
          const reader = new FileReader();
          reader.onload = () => {
            const result = String(reader.result || "");
            setAttachment((prev) =>
              prev ?? {
                name: file.name,
                mimeType: file.type,
                data: result.split(",")[1] || "",
                previewUrl: result,
              }
            );
          };
          reader.readAsDataURL(file);
          continue;
        }
        const parsed = await extractAnyFile(file, { maxPdfPages: 2500 });
        const txt = (parsed.fullText || parsed.previewText).trim();
        if (txt) {
          combinedSummaries.push(`[${file.name}]\n${txt.slice(0, 6000)}`);
          if (saveDroppedToSources) {
            const vid = `nb-drop-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
            const stored = await saveVaultFilePayload(
              vid,
              file,
              parsed.fullText || txt,
              parsed.pageTexts
            );
            onAddSource({
              title: parsed.title || file.name.replace(/\.[^/.]+$/, ""),
              kind: "lecture_notes",
              systemTag: "all",
              vaultId: stored ? vid : undefined,
              pageCount: parsed.numPages,
              content: txt.slice(0, stored ? 8000 : 24000),
              selected: true,
            });
            addedCount += 1;
          }
        }
      }

      if (combinedSummaries.length > 0) {
        setAttachment({
          name: `${combinedSummaries.length} dropped files`,
          mimeType: "text/plain",
          data: combinedSummaries.join("\n\n").slice(0, 24000),
        });
      }
      if (addedCount > 0) {
        showToast(`Attached & saved ${addedCount} files to active Sources`);
      }
      setShowChatDropbox(false);
    } catch {
      showToast("Could not read dropped file(s).");
    } finally {
      setChatFileBusy(false);
    }
  };

  const handleChatFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files ? Array.from(e.target.files) : [];
    e.target.value = "";
    if (files.length > 0) {
      await handleChatFilesSelected(files);
    }
  };

  const handleChatPaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const pastedFiles = e.clipboardData?.files
      ? Array.from(e.clipboardData.files)
      : [];
    if (pastedFiles.length > 0) {
      e.preventDefault();
      void handleChatFilesSelected(pastedFiles);
    }
  };

  const ingestSourceFile = async (
    file: File
  ): Promise<{ title: string; text: string; vaultId?: string; pageCount?: number } | null> => {
    const parsed = await extractAnyFile(file, { maxPdfPages: 2500 });
    const text = (parsed.fullText || parsed.previewText).trim();
    if (!text) return null;
    const vid = `nb-src-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const stored = await saveVaultFilePayload(
      vid,
      file,
      parsed.fullText || text,
      parsed.pageTexts
    );
    return {
      title: parsed.title || file.name.replace(/\.[^/.]+$/, ""),
      text: text.slice(0, stored ? 8000 : 24000),
      vaultId: stored ? vid : undefined,
      pageCount: parsed.numPages,
    };
  };

  const handleDroppedFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;
    setPdfReading(true);
    let addedCount = 0;
    try {
      for (const file of files) {
        try {
          const parsed = await ingestSourceFile(file);
          if (parsed && parsed.text.trim()) {
            onAddSource({
              title: parsed.title,
              kind: "lecture_notes",
              systemTag: "all",
              vaultId: parsed.vaultId,
              pageCount: parsed.pageCount,
              content: parsed.text.trim(),
              selected: true,
            });
            addedCount += 1;
          }
        } catch {
          // continue
        }
      }
      if (addedCount > 0) {
        showToast(
          addedCount === 1
            ? "Added file to your active Sources."
            : `Added ${addedCount} files to your active Sources.`
        );
      } else {
        showToast("Could not extract readable content from those files.");
      }
    } finally {
      setPdfReading(false);
    }
  };

  const handleSourceModalFiles = async (files: File[]) => {
    if (files.length === 0) return;
    setPdfReading(true);
    try {
      const extracted = await Promise.all(
        files.map((file) => extractAnyFile(file, { maxPdfPages: 60 }))
      );
      if (extracted.length === 1) {
        const item = extracted[0];
        setSrcTitle((prev) => prev.trim() || item.title);
        setSrcContent((item.fullText || item.previewText).slice(0, 25000));
        if (item.numPages && item.numPages > 60) {
          showToast(
            `Extracted first 60 of ${item.numPages} PDF pages cleanly. Upload large books to Resources & Past Papers for full 220+ page indexing.`
          );
        }
      } else {
        setSrcTitle(
          (prev) =>
            prev.trim() ||
            `${extracted[0].title} (+${extracted.length - 1} more)`
        );
        const combined = extracted
          .map((item) => `=== ${item.fileName} ===\n${item.fullText || item.previewText}`)
          .join("\n\n");
        setSrcContent(combined.slice(0, 25000));
      }
    } catch {
      showToast("Could not extract text from those files.");
    } finally {
      setPdfReading(false);
    }
  };

  const handleSaveNewSource = (e: React.FormEvent) => {
    e.preventDefault();
    if (!srcTitle.trim() || !srcContent.trim()) return;
    onAddSource({
      title: srcTitle.trim(),
      kind: srcKind,
      systemTag: "all",
      content: srcContent.trim(),
      selected: true,
    });
    setSrcTitle("");
    setSrcContent("");
    setShowAddSource(false);
  };

  const handleSaveStudioToSources = () => {
    if (!studioOutput) return;
    const { title, content } = formatStudioOutputToMarkdown(studioOutput);
    onAddSource({
      title,
      kind: "studio_saved",
      systemTag: "all",
      content,
      selected: true,
      pinned: true,
    });
    showToast(`Saved "${title}" into your pinned Sources!`);
  };

  const handleGenerateStudio = async (
    action:
      | "study_guide"
      | "slides"
      | "video_overview"
      | "briefing"
      | "audio_overview"
      | "mind_map"
      | "quiz"
      | "faq"
      | "timeline"
      | "interactive_artifact",
    overrideSources?: NotebookSource[]
  ) => {
    const activeSrcs = overrideSources && overrideSources.length > 0
      ? overrideSources
      : selectedSources;
    if (activeSrcs.length === 0 && !studioFocus.trim()) {
      setStudioError("Select at least 1 Source on the left or enter a Focus topic above.");
      return;
    }
    const labelMap: Record<typeof action, string> = {
      study_guide: "Study Guide",
      slides: "Slide Deck",
      video_overview: "Video Explainer",
      briefing: "Briefing Doc",
      audio_overview: "Audio Overview",
      mind_map: "Mind Map",
      quiz: "MCQ Quiz",
      faq: "Viva FAQ",
      timeline: "Cascade Timeline",
      interactive_artifact: "Interactive Canvas",
    };

    setStudioLoadingLabel(labelMap[action]);
    setStudioError(null);
    stopAllSpeech();

    try {
      const resp = await fetch("/api/ai/notebook-studio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          sources: activeSrcs,
          topic: studioFocus.trim() || "Medical School Study Notebook",
          customFocus: studioFocus.trim(),
          track,
          profile,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || "Unable to generate studio output.");
      }
      saveStudioEntry(data, studioFocus.trim());
      setMobileTab("studio");
    } catch (err) {
      setStudioError(
        err instanceof Error ? err.message : "Failed to generate studio output."
      );
    } finally {
      setStudioLoadingLabel(null);
    }
  };

  const handleGenerateMatrixFromMessage = async (
    msgText: string,
    customTopic?: string
  ) => {
    setStudioLoadingLabel("Comparison Matrix");
    setStudioError(null);
    try {
      const resp = await fetch("/api/ai/clinical-matrix", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic: customTopic || "Notebook Comparison Matrix",
          contextText: msgText,
          track,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || "Matrix failed.");
      saveStudioEntry({ kind: "matrix", ...data }, customTopic);
      setMobileTab("studio");
    } catch (err) {
      setStudioError(err instanceof Error ? err.message : "Matrix failed.");
    } finally {
      setStudioLoadingLabel(null);
    }
  };

  const handleGenerateStudioMatrix = async () => {
    if (selectedSources.length === 0 && !studioFocus.trim()) {
      setStudioError("Select at least 1 Source on the left or enter a Focus topic above.");
      return;
    }
    const contextParts = selectedSources.map(
      (s) => `${s.title}: ${s.content}`
    );
    const contextText = [
      studioFocus.trim() ? `Focus: ${studioFocus.trim()}` : "",
      contextParts.join("\n\n"),
    ]
      .filter(Boolean)
      .join("\n")
      .slice(0, 6000);
    await handleGenerateMatrixFromMessage(
      contextText || "High-yield comparison matrix",
      studioFocus.trim() || "Notebook Sources Comparison Matrix"
    );
  };

  const handleLoadSourceGuide = async (src: NotebookSource) => {
    if (activeGuideSourceId === src.id) {
      setActiveGuideSourceId(null);
      return;
    }
    setActiveGuideSourceId(src.id);
    if (sourceGuides[src.id]) return;
    setGuideLoadingId(src.id);
    try {
      const resp = await fetch("/api/ai/source-guide", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ source: src, track, profile }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || "Failed to summarize source.");
      setSourceGuides((prev) => ({ ...prev, [src.id]: data }));
    } catch {
      setActiveGuideSourceId(null);
    } finally {
      setGuideLoadingId(null);
    }
  };

  const handleCopyStudioText = (key: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(key);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const handleExtractCardsFromMessage = async (msgText: string) => {
    setStudioLoadingLabel("Recall Flashcards");
    setStudioError(null);
    try {
      const resp = await fetch("/api/ai/flashcards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topicOrNotes: msgText.slice(0, 4000),
          track,
          count: 5,
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !Array.isArray(data.cards) || data.cards.length === 0) {
        throw new Error(data.error || "Card extraction failed.");
      }
      onSaveCardsToRecall(
        data.deckTitle || "Notebook Recall Deck",
        data.specialty || "Medicine",
        data.cards
      );
    } catch {
      const heading = /^#+\s+(.+)$/m.exec(msgText)?.[1]?.replace(/[*`]/g, "").trim();
      handleConvertTextToFlashcards(
        heading ? `Synthesis: ${heading.slice(0, 48)}` : "Study Buddy Synthesis",
        msgText,
        "Notebook Synthesis"
      );
    } finally {
      setStudioLoadingLabel(null);
    }
  };

  // Sequential Audio Overview player with live speaker highlighting & speed support
  const handleToggleAudioPlayback = (overrideOutput?: StudioOutput) => {
    const target =
      overrideOutput?.kind === "audio_overview"
        ? overrideOutput
        : studioOutput?.kind === "audio_overview"
        ? studioOutput
        : latestAudioEntry?.output.kind === "audio_overview"
        ? latestAudioEntry.output
        : null;

    if (
      !target ||
      target.kind !== "audio_overview" ||
      typeof window === "undefined" ||
      !("speechSynthesis" in window)
    ) {
      return;
    }

    if (isSpeakingAudio) {
      stopAllSpeech();
      return;
    }

    // Ensure the audio note is selected if started from top card
    if (latestAudioEntry && activeStudioEntry?.output.kind !== "audio_overview") {
      setActiveStudioId(latestAudioEntry.id);
    }

    window.speechSynthesis.cancel();
    audioCancelRef.current = false;
    setIsSpeakingAudio(true);

    const voices = window.speechSynthesis.getVoices();
    const turns = target.turns;

    const speakTurn = (idx: number) => {
      if (audioCancelRef.current || idx >= turns.length) {
        setIsSpeakingAudio(false);
        setAudioTurnIndex(null);
        return;
      }
      setAudioTurnIndex(idx);
      const turn = turns[idx];
      const utter = new SpeechSynthesisUtterance(turn.line);
      if (voices.length > 1) {
        utter.voice = turn.speaker.toLowerCase().includes("maya")
          ? voices[0]
          : voices[Math.min(1, voices.length - 1)];
      }
      utter.rate = audioRate;
      utter.onend = () => {
        if (!audioCancelRef.current) speakTurn(idx + 1);
      };
      utter.onerror = () => {
        setIsSpeakingAudio(false);
        setAudioTurnIndex(null);
      };
      window.speechSynthesis.speak(utter);
    };

    speakTurn(0);
  };

  const handleToggleVideoPlayback = () => {
    if (studioOutput?.kind !== "video_overview") return;
    if (isPlayingVideo) {
      stopAllSpeech();
      return;
    }

    setIsPlayingVideo(true);
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      return;
    }

    window.speechSynthesis.cancel();
    audioCancelRef.current = false;
    const scenes = studioOutput.scenes;
    const speakFrom = (idx: number) => {
      if (audioCancelRef.current || idx >= scenes.length) {
        setIsPlayingVideo(false);
        return;
      }
      setVideoSceneIndex(idx);
      const utter = new SpeechSynthesisUtterance(scenes[idx].narration);
      utter.rate = 1.03;
      utter.onend = () => {
        if (!audioCancelRef.current) speakFrom(idx + 1);
      };
      utter.onerror = () => {
        setIsPlayingVideo(false);
      };
      window.speechSynthesis.speak(utter);
    };
    speakFrom(videoSceneIndex);
  };

  const handleCopySlidesMarkdown = () => {
    if (studioOutput?.kind !== "slides") return;
    const md = [
      `# ${studioOutput.title}`,
      studioOutput.subtitle,
      "",
      ...studioOutput.slides.map(
        (sl, i) =>
          `## Slide ${i + 1}: ${sl.title}\n${sl.bullets.map((b) => `- ${b}`).join("\n")}\n\n> Clinical Callout: ${sl.clinicalCallout}\n\n*Speaker Notes:* ${sl.speakerNotes}\n`
      ),
    ].join("\n");
    navigator.clipboard.writeText(md);
    setCopiedId("slides-deck");
    setTimeout(() => setCopiedId(null), 1500);
  };

  const addressedStudent = `${profile.salutation ? `${profile.salutation} ` : ""}${profile.preferredName || "Doctor"}`;

  const showDesktopSources =
    notebookLayout !== "chat_studio" && notebookLayout !== "focus_chat";
  const showDesktopStudio =
    notebookLayout !== "sources_chat" && notebookLayout !== "focus_chat";
  const isSwapped = notebookLayout === "swapped_studio";

  const sourcesOrderCls = isSwapped ? "lg:order-3" : "lg:order-1";
  const chatOrderCls = "lg:order-2";
  const studioOrderCls = isSwapped ? "lg:order-1" : "lg:order-3";

  /* Reusable Studio Content Renderer (used in both Side Panel and Expanded Modal) */
  const renderStudioOutputBody = (out: StudioOutput) => {
    if (out.kind === "slides") {
      return (
        <div className="space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-semibold text-[var(--text-primary)]">
                {out.title}
              </h3>
              <p className="text-[11px] text-[var(--text-muted)]">
                {out.subtitle}
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                onClick={() =>
                  onSaveCardsToRecall(
                    out.title || "Slide Deck Recall",
                    "Notebook Slides",
                    out.slides.map((sl) => ({
                      front: sl.title,
                      back: sl.bullets.join("\n• "),
                      clinicalPearl: sl.clinicalCallout,
                      highYieldTag: "Slide Deck",
                    }))
                  )
                }
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[var(--color-accent-soft)] text-[11px] font-medium text-[var(--color-accent)] cursor-pointer"
              >
                <Layers className="w-3 h-3" />
                To Recall
              </button>
              <button
                onClick={handleCopySlidesMarkdown}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-dim)] text-[11px] font-medium text-[var(--text-primary)] cursor-pointer"
              >
                {copiedId === "slides-deck" ? (
                  <Check className="w-3 h-3 text-emerald-500" />
                ) : (
                  <Copy className="w-3 h-3" />
                )}
                {copiedId === "slides-deck" ? "Copied" : "Copy"}
              </button>
            </div>
          </div>

          {out.slides[slideIndex] && (
            <div className="p-4 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] space-y-3">
              <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                <span className="font-mono tabular-nums">
                  Slide {slideIndex + 1} / {out.slides.length}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setSlideIndex((i) => Math.max(0, i - 1))}
                    disabled={slideIndex === 0}
                    className="p-1 rounded-lg hover:bg-[var(--bg-surface)] disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() =>
                      setSlideIndex((i) =>
                        Math.min(out.slides.length - 1, i + 1)
                      )
                    }
                    disabled={slideIndex === out.slides.length - 1}
                    className="p-1 rounded-lg hover:bg-[var(--bg-surface)] disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <h4 className="font-display text-sm font-semibold text-[var(--color-accent)]">
                {out.slides[slideIndex].title}
              </h4>

              <ul className="list-disc pl-4 space-y-1.5 text-xs text-[var(--text-primary)] leading-relaxed">
                {out.slides[slideIndex].bullets.map((b, i) => (
                  <li key={i}>{b}</li>
                ))}
              </ul>

              <div className="p-2.5 rounded-xl bg-amber-50/80 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 text-[11px] text-amber-900 dark:text-amber-200">
                <span className="font-semibold">Clinical Callout: </span>
                {out.slides[slideIndex].clinicalCallout}
              </div>

              <div>
                <button
                  onClick={() => setShowSpeakerNotes((s) => !s)}
                  className="text-[11px] font-medium text-[var(--color-accent)] hover:underline cursor-pointer"
                >
                  {showSpeakerNotes ? "Hide Speaker Notes" : "Show Speaker Notes"}
                </button>
                {showSpeakerNotes && (
                  <p className="mt-1.5 text-[11px] text-[var(--text-muted)] leading-relaxed">
                    {out.slides[slideIndex].speakerNotes}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      );
    }

    if (out.kind === "video_overview") {
      return (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-semibold text-[var(--text-primary)]">
                {out.title}
              </h3>
              <p className="text-[11px] text-[var(--text-muted)]">
                {out.durationLabel} · Narrated Canvas Explainer
              </p>
            </div>
            <button
              onClick={handleToggleVideoPlayback}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--color-accent)] text-white text-xs font-medium shrink-0 cursor-pointer hover:brightness-110"
            >
              {isPlayingVideo ? (
                <>
                  <Pause className="w-3.5 h-3.5" />
                  Pause
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" />
                  Play
                </>
              )}
            </button>
          </div>

          <div className="rounded-2xl overflow-hidden border border-[var(--border-dim)] bg-[#0F172A]">
            <canvas
              ref={videoCanvasRef}
              width={460}
              height={250}
              className="w-full h-auto block"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {out.scenes.map((sc, idx) => (
              <button
                key={idx}
                onClick={() => {
                  stopAllSpeech();
                  setVideoSceneIndex(idx);
                }}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                  videoSceneIndex === idx
                    ? "bg-[var(--color-accent-soft)] text-[var(--color-accent)]"
                    : "bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                }`}
              >
                {idx + 1}. {sc.highlightTag}
              </button>
            ))}
          </div>

          {out.scenes[videoSceneIndex] && (
            <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] text-xs leading-relaxed">
              <p className="font-semibold text-[var(--color-accent)] mb-1">
                Narration Script — {out.scenes[videoSceneIndex].title}
              </p>
              <p className="text-[var(--text-muted)]">
                {out.scenes[videoSceneIndex].narration}
              </p>
            </div>
          )}
        </div>
      );
    }

    if (out.kind === "briefing") {
      return (
        <div className="space-y-3.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-semibold text-[var(--text-primary)]">
                {out.title}
              </h3>
              <p className="text-xs text-[var(--text-muted)] mt-1 leading-relaxed">
                {out.summary}
              </p>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                onClick={() =>
                  onSaveCardsToRecall(
                    out.title || "Clinical Briefing",
                    "SA Clinical",
                    [
                      {
                        front: `${out.title}: Core Diagnostics`,
                        back: out.diagnostics.join("\n• "),
                        clinicalPearl: out.redFlags[0] || "Escalate early",
                        highYieldTag: "Workup",
                      },
                      {
                        front: `${out.title}: SA STG Management`,
                        back: out.managementSA.join("\n• "),
                        clinicalPearl: out.redFlags.join("; "),
                        highYieldTag: "SA STG",
                      },
                    ]
                  )
                }
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[var(--color-accent-soft)] text-[11px] font-medium text-[var(--color-accent)] cursor-pointer"
              >
                <Layers className="w-3 h-3" />
                Recall
              </button>
              <button
                onClick={() =>
                  handleCopyStudioText(
                    "briefing",
                    formatStudioOutputToMarkdown(out).content
                  )
                }
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-dim)] text-[11px] font-medium text-[var(--text-primary)] cursor-pointer"
              >
                {copiedId === "briefing" ? (
                  <Check className="w-3 h-3 text-emerald-500" />
                ) : (
                  <Copy className="w-3 h-3" />
                )}
              </button>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] space-y-1.5">
            <p className="text-xs font-semibold text-[var(--color-accent)]">
              Diagnostics & Workup
            </p>
            <ul className="list-disc pl-4 space-y-1 text-xs text-[var(--text-primary)]">
              {out.diagnostics.map((d, i) => (
                <li key={i}>{d}</li>
              ))}
            </ul>
          </div>

          <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 space-y-1.5">
            <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
              South African STG / First-Line Management
            </p>
            <ul className="list-disc pl-4 space-y-1 text-xs text-[var(--text-primary)]">
              {out.managementSA.map((m, i) => (
                <li key={i}>{m}</li>
              ))}
            </ul>
          </div>

          <div className="p-3 rounded-xl bg-rose-50/70 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 space-y-1.5">
            <p className="text-xs font-semibold text-rose-700 dark:text-rose-300">
              Critical Red Flags & Traps
            </p>
            <ul className="list-disc pl-4 space-y-1 text-xs text-[var(--text-primary)]">
              {out.redFlags.map((rf, i) => (
                <li key={i}>{rf}</li>
              ))}
            </ul>
          </div>
        </div>
      );
    }

    if (out.kind === "study_guide") {
      return (
        <div className="space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-semibold text-[var(--text-primary)]">
                {out.title}
              </h3>
              <p className="text-xs text-[var(--text-muted)] mt-1 leading-relaxed">
                {out.overview}
              </p>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                onClick={() =>
                  onSaveCardsToRecall(
                    out.title || "Study Guide Recall",
                    "Study Guide",
                    out.keyConcepts.map((kc) => ({
                      front: kc.term,
                      back: kc.explanation,
                      clinicalPearl: out.examTraps[0] || "Check active sources",
                      highYieldTag: "Mechanism",
                    }))
                  )
                }
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[var(--color-accent-soft)] text-[11px] font-medium text-[var(--color-accent)] cursor-pointer"
              >
                <Layers className="w-3 h-3" />
                Recall
              </button>
              <button
                onClick={() =>
                  handleCopyStudioText(
                    "study_guide",
                    formatStudioOutputToMarkdown(out).content
                  )
                }
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-dim)] text-[11px] font-medium text-[var(--text-primary)] cursor-pointer"
              >
                {copiedId === "study_guide" ? (
                  <Check className="w-3 h-3 text-emerald-500" />
                ) : (
                  <Copy className="w-3 h-3" />
                )}
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold text-[var(--color-accent)]">
              Core Mechanisms & Concepts
            </p>
            {out.keyConcepts.map((kc, i) => (
              <div
                key={i}
                className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)]"
              >
                <p className="text-xs font-semibold text-[var(--text-primary)]">{kc.term}</p>
                <p className="text-xs text-[var(--text-muted)] mt-1 leading-relaxed">
                  {kc.explanation}
                </p>
              </div>
            ))}
          </div>

          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-amber-700 dark:text-amber-300">
              Exam Traps to Watch
            </p>
            <ul className="list-disc pl-4 space-y-1 text-xs text-[var(--text-muted)]">
              {out.examTraps.map((trap, i) => (
                <li key={i}>{trap}</li>
              ))}
            </ul>
          </div>
        </div>
      );
    }

    if (out.kind === "audio_overview") {
      return (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-semibold text-[var(--text-primary)]">
                {out.title}
              </h3>
              <p className="text-[11px] text-[var(--text-muted)]">
                ~{out.estimatedMinutes} min study conversation
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() =>
                  setAudioRate((r) => (r === 1 ? 1.25 : r === 1.25 ? 1.5 : 1))
                }
                className="px-2 py-1 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-dim)] text-[11px] font-mono tabular-nums font-semibold text-[var(--text-primary)] cursor-pointer"
                title="Playback Speed"
              >
                {audioRate}x
              </button>
              <button
                onClick={() => handleToggleAudioPlayback(out)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--color-accent)] text-white text-xs font-medium cursor-pointer hover:brightness-110"
              >
                {isSpeakingAudio ? (
                  <>
                    <Pause className="w-3.5 h-3.5" />
                    Stop
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5" />
                    Listen
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="space-y-2">
            {out.turns.map((t, i) => {
              const isSpeakingNow = isSpeakingAudio && audioTurnIndex === i;
              return (
                <div
                  key={i}
                  className={`p-3 rounded-xl border text-xs leading-relaxed transition-all ${
                    isSpeakingNow
                      ? "bg-[var(--color-accent-soft)] border-[var(--color-accent)] shadow-xs"
                      : "bg-[var(--bg-elevated)] border-[var(--border-dim)]"
                  }`}
                >
                  <span className="font-semibold text-[var(--color-accent)] flex items-center gap-1.5 mb-1">
                    <Volume2 className="w-3 h-3" />
                    {t.speaker}
                    {isSpeakingNow && (
                      <span className="text-[10px] font-mono text-[var(--color-accent)]">
                        · Speaking
                      </span>
                    )}
                  </span>
                  <p className="text-[var(--text-primary)]">{t.line}</p>
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    if (out.kind === "mind_map") {
      return (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2 p-3 rounded-xl bg-[var(--color-accent-soft)] border border-[var(--color-accent)]/25">
            <p className="font-display text-sm font-semibold text-[var(--color-accent)] truncate">
              {out.centralTopic}
            </p>
            {onOpenPathwayCanvas && (
              <button
                type="button"
                onClick={() => onOpenPathwayCanvas(out)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--color-accent)] text-white text-[11px] font-semibold hover:brightness-110 shrink-0 cursor-pointer"
              >
                Open in Interactive Canvas →
              </button>
            )}
          </div>

          <div className="space-y-2.5 pl-1">
            {out.branches.map((br, i) => (
              <div
                key={i}
                className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] space-y-1.5"
              >
                <p className="font-display text-xs font-semibold text-[var(--color-accent)]">
                  {br.title}
                </p>
                <ul className="list-disc pl-4 text-xs text-[var(--text-primary)] space-y-0.5">
                  {br.nodes.map((n, j) => (
                    <li key={j}>{n}</li>
                  ))}
                </ul>
                <p className="text-[11px] text-[var(--text-muted)] pt-1">
                  Clinical link: {br.clinicalLink}
                </p>
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (out.kind === "quiz") {
      const answeredCount = Object.keys(quizAnswers).length;
      const missedQuestions = out.questions.filter(
        (q, i) =>
          quizAnswers[i] !== undefined && quizAnswers[i] !== q.correctIndex
      );
      const correctCount = out.questions.reduce(
        (acc, q, i) => (quizAnswers[i] === q.correctIndex ? acc + 1 : acc),
        0
      );
      const pct = Math.round(
        (answeredCount / Math.max(1, out.questions.length)) * 100
      );

      return (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-semibold text-[var(--text-primary)]">
                {out.title}
              </h3>
              <p className="text-[11px] font-mono tabular-nums text-[var(--color-accent)]">
                {answeredCount > 0
                  ? `Score: ${correctCount}/${answeredCount} (${Math.round(
                      (correctCount / out.questions.length) * 100
                    )}%)`
                  : `${out.questions.length} clinical questions`}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {missedQuestions.length > 0 && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setQuizAnswers((prev) => {
                        const kept: Record<number, number> = {};
                        out.questions.forEach((q, i) => {
                          if (prev[i] === q.correctIndex) kept[i] = prev[i];
                        });
                        return kept;
                      });
                    }}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 text-[11px] font-medium cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Retry Missed
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSaveCardsToRecall(
                        `Weak Spots: ${out.title}`,
                        "Missed Quiz",
                        missedQuestions.map((q) => ({
                          front: q.stem,
                          back: q.options[q.correctIndex] || "",
                          clinicalPearl: q.explanation,
                          highYieldTag: "Missed MCQ",
                        })),
                        true
                      );
                      showToast(
                        `Sent ${missedQuestions.length} missed question(s) to Active Recall!`
                      );
                    }}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-100 dark:bg-rose-500/20 text-rose-800 dark:text-rose-300 text-[11px] font-medium cursor-pointer"
                  >
                    <Layers className="w-3 h-3" />
                    Missed → Recall ({missedQuestions.length})
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() =>
                  onSaveCardsToRecall(
                    out.title || "MCQ Recall Deck",
                    "Quiz Review",
                    out.questions.map((q) => ({
                      front: q.stem,
                      back: q.options[q.correctIndex] || "",
                      clinicalPearl: q.explanation,
                      highYieldTag: "MCQ Concept",
                    }))
                  )
                }
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[var(--color-accent-soft)] text-[11px] font-medium text-[var(--color-accent)] cursor-pointer"
              >
                <Layers className="w-3 h-3" />
                All → Recall
              </button>
            </div>
          </div>

          <div className="h-1.5 w-full rounded-full bg-[var(--bg-elevated)] overflow-hidden">
            <div
              className="h-full bg-[var(--color-accent)] transition-all duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>

          {out.questions.map((q, qIdx) => {
            const chosen = quizAnswers[qIdx];
            return (
              <div
                key={qIdx}
                className="p-3.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] space-y-2.5"
              >
                <p className="text-xs font-medium leading-relaxed text-[var(--text-primary)]">
                  {qIdx + 1}. {q.stem}
                </p>
                <div className="space-y-1.5">
                  {q.options.map((opt, oIdx) => {
                    const isPicked = chosen === oIdx;
                    const isCorrect = q.correctIndex === oIdx;
                    let cls =
                      "bg-[var(--bg-surface)] border-[var(--border-dim)] text-[var(--text-primary)] hover:border-[var(--color-accent)]/50";
                    if (chosen !== undefined) {
                      if (isCorrect) {
                        cls =
                          "bg-emerald-50 dark:bg-emerald-500/20 border-emerald-500 text-emerald-800 dark:text-emerald-200";
                      } else if (isPicked) {
                        cls =
                          "bg-red-50 dark:bg-rose-500/20 border-rose-500 text-red-700 dark:text-rose-200";
                      }
                    }
                    return (
                      <button
                        key={oIdx}
                        onClick={() => {
                          if (chosen === undefined && oIdx !== q.correctIndex) {
                            onLogWeakSpot?.(
                              out.title || "Studio Quiz Topic",
                              "quiz",
                              q.stem
                            );
                          }
                          setQuizAnswers((p) => ({ ...p, [qIdx]: oIdx }));
                        }}
                        className={`w-full text-left px-3 py-2 rounded-lg border text-xs transition-colors cursor-pointer ${cls}`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
                {chosen !== undefined && (
                  <p className="text-[11px] text-[var(--text-muted)] leading-relaxed pt-1">
                    {q.explanation}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      );
    }

    if (out.kind === "matrix") {
      return (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-sm font-semibold text-[var(--text-primary)]">
              {out.title}
            </h3>
            <button
              onClick={() =>
                handleCopyStudioText(
                  "matrix",
                  formatStudioOutputToMarkdown(out).content
                )
              }
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-dim)] text-[11px] font-medium text-[var(--text-primary)] cursor-pointer"
            >
              {copiedId === "matrix" ? (
                <Check className="w-3 h-3 text-emerald-500" />
              ) : (
                <Copy className="w-3 h-3" />
              )}
            </button>
          </div>
          <div className="overflow-x-auto rounded-xl border border-[var(--border-dim)]">
            <table className="w-full text-left text-[11px] border-collapse">
              <thead className="bg-[var(--bg-elevated)] text-[var(--text-primary)]">
                <tr>
                  {out.columns.map((c, i) => (
                    <th key={i} className="p-2 font-semibold">
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="text-[var(--text-muted)]">
                {out.rows.map((r, ri) => (
                  <tr
                    key={ri}
                    className="border-t border-[var(--border-dim)]"
                  >
                    {r.map((cell, ci) => (
                      <td key={ci} className="p-2 align-top">
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-[var(--color-accent)]">
            Takeaway: {out.keyTakeaway}
          </p>
        </div>
      );
    }

    if (out.kind === "faq") {
      return (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-sm font-semibold text-[var(--text-primary)]">
              {out.title}
            </h3>
            <button
              onClick={() =>
                onSaveCardsToRecall(
                  out.title || "Viva FAQ Deck",
                  "Viva Prep",
                  out.items.map((it) => ({
                    front: it.question,
                    back: it.answer,
                    clinicalPearl: it.examinerTip,
                    highYieldTag: "Viva FAQ",
                  }))
                )
              }
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--color-accent-soft)] text-[11px] font-medium text-[var(--color-accent)] shrink-0 cursor-pointer"
            >
              <Layers className="w-3 h-3" />
              To Cards
            </button>
          </div>

          <div className="space-y-2.5">
            {out.items.map((it, idx) => (
              <div
                key={idx}
                className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] space-y-1.5"
              >
                <p className="text-xs font-semibold text-[var(--color-accent)]">
                  Q{idx + 1}. {it.question}
                </p>
                <p className="text-xs text-[var(--text-primary)] leading-relaxed">
                  {it.answer}
                </p>
                <p className="text-[11px] text-amber-700 dark:text-amber-300">
                  Examiner Trap / Tip: {it.examinerTip}
                </p>
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (out.kind === "interactive_artifact") {
      return (
        <div className="space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="text-[11px] font-mono text-[var(--color-accent)] font-medium block mb-0.5">
                {out.artifactType}
              </span>
              <h3 className="font-display text-sm font-semibold text-[var(--text-primary)]">
                {out.title}
              </h3>
            </div>
            <button
              type="button"
              onClick={() =>
                openInteractiveArtifact({
                  id: activeStudioId || `art-${Date.now()}`,
                  title: out.title,
                  artifactType: out.artifactType,
                  summary: out.summary,
                  code: out.htmlCode,
                })
              }
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[var(--color-accent)] text-white text-[11px] font-semibold shrink-0 cursor-pointer hover:brightness-110"
            >
              <Code2 className="w-3.5 h-3.5" />
              Open Split Canvas
            </button>
          </div>
          <p className="text-xs text-[var(--text-muted)] leading-relaxed">
            {out.summary}
          </p>
        </div>
      );
    }

    return (
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="font-display text-sm font-semibold text-[var(--text-primary)]">
              {out.title}
            </h3>
            <p className="text-[11px] text-[var(--text-muted)]">
              {out.subtitle}
            </p>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              onClick={() =>
                onSaveCardsToRecall(
                  out.title || "Pathogenesis Cascade",
                  "Pathophysiology",
                  out.steps.map((st) => ({
                    front: `${out.title}: ${st.stage}`,
                    back: st.mechanism,
                    clinicalPearl: st.clinicalCorrelate,
                    highYieldTag: "Cascade",
                  }))
                )
              }
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[var(--color-accent-soft)] text-[11px] font-medium text-[var(--color-accent)] cursor-pointer"
            >
              <Layers className="w-3 h-3" />
              Recall
            </button>
            <button
              onClick={() =>
                handleCopyStudioText(
                  "timeline",
                  formatStudioOutputToMarkdown(out).content
                )
              }
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-dim)] text-[11px] font-medium text-[var(--text-primary)] cursor-pointer"
            >
              {copiedId === "timeline" ? (
                <Check className="w-3 h-3 text-emerald-500" />
              ) : (
                <Copy className="w-3 h-3" />
              )}
            </button>
          </div>
        </div>
        <div className="space-y-2.5 pl-1">
          {out.steps.map((st, idx) => (
            <div
              key={idx}
              className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] space-y-1"
            >
              <span className="text-[11px] font-mono font-semibold text-[var(--color-accent)] block">
                {st.stage}
              </span>
              <p className="text-xs font-medium text-[var(--text-primary)] leading-relaxed">
                {st.mechanism}
              </p>
              <p className="text-[11px] text-[var(--text-muted)]">
                Clinical Correlate: {st.clinicalCorrelate}
              </p>
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 min-w-0 w-full max-w-full overflow-x-hidden bg-[var(--bg-canvas)] text-[var(--text-primary)] transition-colors">
      {/* Sleek Mobile Segmented Control */}
      <div className="lg:hidden flex items-center justify-center p-2 border-b border-[var(--border-dim)] bg-[var(--bg-surface)] min-w-0">
        <div className="grid grid-cols-3 p-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] w-full max-w-sm min-w-0">
          {(
            [
              { id: "sources", label: `Sources (${selectedSources.length})` },
              { id: "chat", label: "Study Buddy" },
              { id: "studio", label: `Studio (${studioLibrary.length})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              onClick={() => setMobileTab(tab.id)}
              className={`py-1.5 px-1.5 sm:px-3 rounded-lg text-[11px] sm:text-xs font-semibold transition-all min-w-0 truncate cursor-pointer ${
                mobileTab === tab.id
                  ? "bg-[var(--bg-surface)] text-[var(--color-accent)] shadow-xs"
                  : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* 3-Pane Studio Workspace Grid */}
      <div className="flex-1 flex min-h-0 overflow-hidden gap-0 lg:gap-2.5 lg:p-2.5">
        {/* ===================== SOURCES PANE ===================== */}
        <section
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            if (e.dataTransfer.files?.length) {
              void handleDroppedFiles(e.dataTransfer.files);
            }
          }}
          className={`${
            mobileTab === "sources" ? "flex" : "hidden"
          } ${showDesktopSources ? "lg:flex" : "lg:hidden"} ${sourcesOrderCls} flex-col w-full lg:w-[285px] xl:w-[305px] shrink-0 bg-[var(--bg-surface)] lg:rounded-2xl border-r lg:border border-[var(--border-dim)] overflow-hidden transition-colors`}
        >
          <div className="px-4 py-3 border-b border-[var(--border-dim)] flex items-center justify-between">
            <div>
              <h2 className="font-display text-sm font-semibold text-[var(--text-primary)]">
                Sources
              </h2>
              <p className="text-[11px] text-[var(--text-muted)]">
                {selectedSources.length} of {sources.length} active · Pin/reorder
              </p>
            </div>
            <div className="flex items-center gap-1">
              {onRestoreAllLectureNotes && (
                <button
                  type="button"
                  onClick={onRestoreAllLectureNotes}
                  title="Sync all UCT lecture notes from Main Courses and Resources Vault into active Notebook sources"
                  className="inline-flex items-center gap-1 px-2 py-1.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] hover:border-[var(--color-accent)] text-[11px] font-semibold text-[var(--text-primary)] transition-colors whitespace-nowrap cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3 text-[var(--color-accent)]" />
                  Sync
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowAddSource(true)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[var(--color-accent-soft)] hover:opacity-90 text-xs font-semibold text-[var(--color-accent)] transition-opacity whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-3 pb-24 lg:pb-4 space-y-4">
            <div className="space-y-2">
              <FileDropzone
                compact
                multiple
                isBusy={pdfReading}
                busyLabel="Reading dropped files..."
                title="Drop any file here or browse"
                onFilesSelected={handleDroppedFiles}
              />

              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowAddSource(true)}
                  className="py-1.5 px-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] hover:border-[var(--color-accent)]/40 text-[11px] font-medium text-[var(--text-primary)] transition-colors cursor-pointer"
                >
                  Paste Text
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCloudProviderDefault("google_drive");
                    setShowCloudPicker(true);
                  }}
                  title="Import directly from Google Drive (0 AI usage)"
                  className="inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] hover:border-[var(--color-accent)]/50 text-[11px] font-medium text-[var(--color-accent)] transition-colors cursor-pointer"
                >
                  <Cloud className="w-3 h-3 shrink-0" />
                  <span className="truncate">G Drive</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCloudProviderDefault("onedrive");
                    setShowCloudPicker(true);
                  }}
                  title="Import directly from Microsoft OneDrive (0 AI usage)"
                  className="inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] hover:border-[#0078D4]/50 text-[11px] font-medium text-[#0078D4] transition-colors cursor-pointer"
                >
                  <Cloud className="w-3 h-3 shrink-0" />
                  <span className="truncate">OneDrive</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  const initial: Record<string, boolean> = {};
                  courseUploads.forEach((u) => { initial[u.id] = true; });
                  setSelectedCourseUploadIds(initial);
                  setShowCourseSourcesModal(true);
                }}
                className="w-full py-2 px-2.5 rounded-lg border border-[var(--border-bright)] bg-[var(--bg-elevated)] hover:border-[var(--color-accent)] text-[11px] font-medium text-[var(--text-primary)] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                  <GraduationCap className="w-3.5 h-3.5 shrink-0 text-[var(--color-accent)]" />
                  <span>Import from Courses &amp; Blocks</span>
                  {courseUploads.length > 0 && (
                    <span className="text-[10.5px] font-mono tabular-nums text-[var(--text-muted)]">
                      · {courseUploads.length}
                    </span>
                  )}
              </button>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between px-1">
                <span className="text-xs font-medium text-[var(--text-muted)]">
                  Notes, PDFs &amp; Saved Guides
                </span>
                {sourceSearch && (
                  <span className="text-[10.5px] font-mono tabular-nums text-[var(--color-accent)]">
                    {filteredOrderedSources.length} match{filteredOrderedSources.length === 1 ? "" : "es"}
                  </span>
                )}
              </div>

              {sources.length > 0 && (
                <div className="space-y-1.5">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-2.5" />
                    <input
                      type="text"
                      value={sourceSearch}
                      onChange={(e) => setSourceSearch(e.target.value)}
                      placeholder="Filter sources by topic or title..."
                      className="w-full pl-8 pr-7 py-1.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-[11px] text-[var(--text-primary)] outline-none focus:border-[var(--color-accent)]"
                    />
                    {sourceSearch && (
                      <button
                        type="button"
                        onClick={() => setSourceSearch("")}
                        aria-label="Clear source filter"
                        className="absolute right-2 top-2 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  {onBulkSelectSources && (
                    <div className="flex flex-wrap items-center justify-between gap-1 px-0.5 text-[10.5px]">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onBulkSelectSources("all")}
                          className="font-semibold text-[var(--color-accent)] hover:underline cursor-pointer whitespace-nowrap"
                        >
                          All On
                        </button>
                        <span className="text-[var(--text-muted)]">·</span>
                        <button
                          type="button"
                          onClick={() => onBulkSelectSources("none")}
                          className="font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:underline cursor-pointer whitespace-nowrap"
                        >
                          All Off
                        </button>
                      </div>
                      {sourceSearch.trim() && filteredOrderedSources.length > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            onBulkSelectSources(
                              "only_ids",
                              filteredOrderedSources.map((s) => s.id)
                            )
                          }
                          className="px-2 py-0.5 rounded-md bg-[var(--color-accent-soft)] text-[var(--color-accent)] font-semibold hover:brightness-95 cursor-pointer whitespace-nowrap"
                        >
                          Only Matching ({filteredOrderedSources.length})
                        </button>
                      )}
                    </div>
                  )}
                  <div className="px-2 py-1.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-dim)] space-y-1">
                    <div className="flex items-center justify-between text-[10px] font-mono tabular-nums">
                      <span className="text-[var(--text-muted)]">
                        Context: ~{activeContextWords.toLocaleString()}w (
                        {activeContextChars === 0
                          ? "0 KB"
                          : `${Math.max(1, Math.round(activeContextChars / 1024))} KB`}
                        )
                      </span>
                      <span
                        className={`font-semibold ${
                          contextLoadPct > 85
                            ? "text-rose-600 dark:text-rose-400"
                            : contextLoadPct > 60
                            ? "text-amber-600 dark:text-amber-400"
                            : "text-emerald-600 dark:text-emerald-400"
                        }`}
                      >
                        {contextLoadPct > 85
                          ? "Dense"
                          : contextLoadPct > 60
                          ? "Moderate"
                          : "Optimal"}
                      </span>
                    </div>
                    <div className="h-1 rounded-full bg-[var(--border-dim)] overflow-hidden">
                      <div
                        className={`h-full transition-all duration-300 ${
                          contextLoadPct > 85
                            ? "bg-rose-500"
                            : contextLoadPct > 60
                            ? "bg-amber-500"
                            : "bg-emerald-500"
                        }`}
                        style={{ width: `${Math.max(activeContextChars > 0 ? 6 : 0, contextLoadPct)}%` }}
                      />
                    </div>
                  </div>
                </div>
              )}

              {filteredOrderedSources.length === 0 ? (
                <div className="p-3 rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-center text-[11px] text-[var(--text-muted)]">
                  No sources match &ldquo;{sourceSearch}&rdquo;.
                </div>
              ) : (
                filteredOrderedSources.map((src) => {
                const guide = sourceGuides[src.id];
                const isGuideOpen = activeGuideSourceId === src.id;
                const isGuideLoading = guideLoadingId === src.id;

                return (
                  <div key={src.id} className="space-y-1.5 relative">
                    <div
                      onClick={() => onToggleSource(src.id)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          onToggleSource(src.id);
                        }
                      }}
                      className={`group p-2.5 rounded-xl border transition-colors cursor-pointer flex items-start gap-2 ${
                        src.selected
                          ? "bg-[var(--bg-elevated)] border-[var(--border-bright)]"
                          : "bg-[var(--bg-canvas)] border-[var(--border-dim)] opacity-70 hover:opacity-100"
                      }`}
                    >
                      <span className="mt-0.5 text-[var(--color-accent)] shrink-0">
                        {src.selected ? (
                          <CheckSquare className="w-4 h-4" />
                        ) : (
                          <Square className="w-4 h-4 text-[var(--text-muted)]" />
                        )}
                      </span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-1.5">
                          <p className="text-xs font-semibold text-[var(--text-primary)] leading-snug line-clamp-2">
                            {src.title}
                          </p>
                          {src.pinned && (
                            <Pin className="w-3 h-3 text-[var(--color-accent)] shrink-0 mt-0.5" fill="currentColor" />
                          )}
                        </div>
                        <div className="flex items-center justify-between gap-1.5 mt-1">
                          <p className="text-[10.5px] text-[var(--text-muted)] truncate">
                            {src.kind === "studio_saved"
                              ? "Saved Studio"
                              : src.kind.replace("_", " ")}{" "}
                            ·{" "}
                            <span className="font-mono tabular-nums">
                              {Math.max(1, Math.round(src.content.length / 1024))} KB
                            </span>
                          </p>
                          <div
                            className="flex items-center gap-0.5 shrink-0"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() => handleLoadSourceGuide(src)}
                              title="Summarize key concepts & questions from this source"
                              className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[10.5px] font-medium transition-colors cursor-pointer ${
                                isGuideOpen
                                  ? "bg-[var(--color-accent)] text-white"
                                  : "text-[var(--color-accent)] hover:bg-[var(--bg-surface)]"
                              }`}
                            >
                              {isGuideLoading ? (
                                <Loader2 className="w-2.5 h-2.5 animate-spin" />
                              ) : (
                                <Sparkles className="w-2.5 h-2.5" />
                              )}
                              Guide
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setOpenSourceMenuId((cur) => (cur === src.id ? null : src.id))
                              }
                              aria-label="Source actions"
                              className="p-1 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] transition-colors cursor-pointer"
                            >
                              <MoreHorizontal className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>

                    {openSourceMenuId === src.id && (
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="ml-6 p-1.5 rounded-xl border border-[var(--border-bright)] bg-[var(--bg-surface)] shadow-lg space-y-0.5 text-[11px] z-20 relative"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setOpenSourceMenuId(null);
                            openSourceInspector(src);
                          }}
                          className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer text-left"
                        >
                          <Eye className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                          Read &amp; Edit Text
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setOpenSourceMenuId(null);
                            handleConvertTextToFlashcards(
                              src.title,
                              src.content,
                              src.systemTag && src.systemTag !== "all" ? src.systemTag : "Notebook Sources"
                            );
                          }}
                          className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer text-left"
                        >
                          <Layers className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                          Convert to Flashcards
                        </button>
                        {onEnrichSource &&
                          (src.content.length < 350 ||
                            /\[(?:File Archived|Archived|Scanned)/i.test(src.content)) && (
                          <button
                            type="button"
                            onClick={() => {
                              setOpenSourceMenuId(null);
                              onEnrichSource(src.id);
                            }}
                            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-amber-700 dark:text-amber-300 hover:bg-amber-500/10 cursor-pointer text-left"
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                            Enrich Stub Notes
                          </button>
                        )}
                        {onTogglePinSource && (
                          <button
                            type="button"
                            onClick={() => {
                              setOpenSourceMenuId(null);
                              onTogglePinSource(src.id);
                            }}
                            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer text-left"
                          >
                            <Pin className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                            {src.pinned ? "Unpin Source" : "Pin to Top"}
                          </button>
                        )}
                        {onMoveSource && (
                          <div className="grid grid-cols-2 gap-1 pt-0.5">
                            <button
                              type="button"
                              onClick={() => onMoveSource(src.id, "up")}
                              className="flex items-center justify-center gap-1 px-2 py-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
                            >
                              <ArrowUp className="w-3 h-3" />
                              Up
                            </button>
                            <button
                              type="button"
                              onClick={() => onMoveSource(src.id, "down")}
                              className="flex items-center justify-center gap-1 px-2 py-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
                            >
                              <ArrowDown className="w-3 h-3" />
                              Down
                            </button>
                          </div>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setOpenSourceMenuId(null);
                            onDeleteSource(src.id);
                          }}
                          className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 cursor-pointer text-left"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Remove Source
                        </button>
                      </div>
                    )}

                    {isGuideOpen && (
                      <div className="ml-3 p-3 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] space-y-2.5">
                        {isGuideLoading ? (
                          <div className="flex items-center gap-2 text-[11px] text-[var(--text-muted)]">
                            <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--color-accent)]" />
                            <span>Summarizing source guide...</span>
                          </div>
                        ) : guide ? (
                          <>
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-semibold text-[var(--color-accent)]">
                                Source Guide
                              </span>
                              <button
                                type="button"
                                onClick={() => setActiveGuideSourceId(null)}
                                className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                            <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                              {guide.summary}
                            </p>
                            {guide.keyTopics.length > 0 && (
                              <p className="text-[10.5px] text-[var(--text-primary)] leading-relaxed">
                                {guide.keyTopics.join(" · ")}
                              </p>
                            )}
                            {guide.suggestedQuestions.length > 0 && (
                              <div className="space-y-1 pt-1 border-t border-[var(--border-dim)]">
                                <span className="text-[10px] font-medium text-[var(--text-muted)] block">
                                  Ask from this source:
                                </span>
                                {guide.suggestedQuestions.map((q, qi) => (
                                  <button
                                    key={qi}
                                    type="button"
                                    onClick={() => {
                                      onSendMessage(q, undefined, "synthesis");
                                      setMobileTab("chat");
                                    }}
                                    className="w-full text-left px-2 py-1.5 rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--color-accent-soft)] text-[11px] text-[var(--color-accent)] leading-snug transition-colors cursor-pointer"
                                  >
                                    {q}
                                  </button>
                                ))}
                              </div>
                            )}
                          </>
                        ) : null}
                      </div>
                    )}
                  </div>
                );
              }))}
            </div>
          </div>
        </section>

        {/* ===================== CENTER PANE: Study Buddy Chat ===================== */}
        <section
          onDragOver={(e) => {
            e.preventDefault();
            if (!isChatDragOver) setIsChatDragOver(true);
          }}
          onDragLeave={(e) => {
            e.preventDefault();
            if (e.currentTarget.contains(e.relatedTarget as Node)) return;
            setIsChatDragOver(false);
          }}
          onDrop={(e) => {
            if (e.dataTransfer?.files?.length) {
              e.preventDefault();
              setIsChatDragOver(false);
              void handleChatFilesSelected(Array.from(e.dataTransfer.files));
            }
          }}
          className={`${
            mobileTab === "chat" ? "flex" : "hidden"
          } lg:flex ${chatOrderCls} relative flex-1 flex-col min-w-0 w-full max-w-full bg-[var(--bg-surface)] lg:rounded-2xl lg:border overflow-hidden transition-colors ${
            isChatDragOver
              ? "border-[var(--color-accent)] ring-2 ring-[var(--color-accent)]/30"
              : "border-[var(--border-dim)]"
          }`}
        >
          {isChatDragOver && (
            <div className="absolute inset-0 z-30 bg-[var(--color-accent-soft)] backdrop-blur-xs flex items-center justify-center p-6 pointer-events-none">
              <div className="px-6 py-5 rounded-2xl bg-[var(--bg-surface)] border border-dashed border-[var(--color-accent)] shadow-xl text-center space-y-1.5 animate-in fade-in zoom-in-95 duration-150">
                <Upload className="w-8 h-8 text-[var(--color-accent)] mx-auto" />
                <p className="font-display text-sm font-bold text-[var(--text-primary)]">
                  Drop Files Straight Into Chat
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  PDFs, lecture slides, DOCX, notes, or clinical images (ECG/CXR) will attach to prompt
                </p>
              </div>
            </div>
          )}
          {onNotebookLayoutChange && (
            <div className="hidden lg:flex flex-col border-b border-[var(--border-dim)] bg-[var(--bg-canvas)]/40">
              <div className="flex items-center justify-between gap-2 px-4 py-2 text-[11px]">
                <button
                  type="button"
                  onClick={() => {
                    if (!showDesktopSources) {
                      onNotebookLayoutChange(
                        showDesktopStudio ? "three_pane" : "sources_chat"
                      );
                    }
                  }}
                  title="Checked sources currently sent to Study Buddy"
                  className="text-left text-[var(--text-muted)] hover:text-[var(--text-primary)] font-medium truncate min-w-0 cursor-pointer"
                >
                  <span className="text-[var(--color-accent)] font-semibold">
                    {selectedSources.length === 1
                      ? "1 active source:"
                      : `${selectedSources.length} active sources:`}
                  </span>{" "}
                  <span className="truncate">
                    {selectedSources.length > 0
                      ? activeSourceScopeLabel
                      : "None checked (check files in Sources)"}
                  </span>
                </button>
                <div className="flex items-center gap-1 shrink-0">
                  {messages.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowChatSearch((v) => !v);
                        if (showChatSearch) setChatSearchQuery("");
                      }}
                      title="Search within this conversation"
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                        showChatSearch
                          ? "bg-[var(--bg-elevated)] border border-[var(--border-bright)] text-[var(--text-primary)] font-medium"
                          : "text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                      }`}
                    >
                      <Search className="w-3 h-3" />
                      Find
                    </button>
                  )}
                  {messages.length > 0 && (
                    <button
                      type="button"
                      onClick={handleExportChatMarkdown}
                      title="Export full chat session as Markdown study guide"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Download className="w-3 h-3" />
                      Export
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      if (showDesktopSources) {
                        onNotebookLayoutChange(showDesktopStudio ? "chat_studio" : "focus_chat");
                      } else {
                        onNotebookLayoutChange(showDesktopStudio ? "three_pane" : "sources_chat");
                      }
                    }}
                    title="Toggle Sources Sidebar"
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                      showDesktopSources
                        ? "bg-[var(--bg-elevated)] border border-[var(--border-bright)] text-[var(--text-primary)] font-medium"
                        : "text-[var(--text-muted)] border border-transparent hover:bg-[var(--bg-elevated)]"
                    }`}
                  >
                    <PanelLeft className="w-3 h-3" />
                    Sources
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (showDesktopStudio) {
                        onNotebookLayoutChange(showDesktopSources ? "sources_chat" : "focus_chat");
                      } else {
                        onNotebookLayoutChange(showDesktopSources ? "three_pane" : "chat_studio");
                      }
                    }}
                    title={showDesktopStudio ? "Collapse Studio Panel" : "Expand Studio Panel"}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                      showDesktopStudio
                        ? "bg-[var(--bg-elevated)] border border-[var(--border-bright)] text-[var(--text-primary)] font-medium"
                        : "text-[var(--text-muted)] border border-transparent hover:bg-[var(--bg-elevated)]"
                    }`}
                  >
                    <PanelRight className="w-3 h-3" />
                    Studio
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onNotebookLayoutChange(
                        notebookLayout === "focus_chat" ? "three_pane" : "focus_chat"
                      )
                    }
                    title="True Focus Mode (Hide both sidebars)"
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                      notebookLayout === "focus_chat"
                        ? "bg-[var(--bg-elevated)] border border-[var(--border-bright)] text-[var(--text-primary)] font-medium"
                        : "text-[var(--text-muted)] border border-transparent hover:bg-[var(--bg-elevated)]"
                    }`}
                  >
                    <Maximize2 className="w-3 h-3" />
                    Focus
                  </button>
                </div>
              </div>
              {showChatSearch && (
                <div className="px-4 pb-2 flex items-center gap-2">
                  <div className="relative flex-1 max-w-sm">
                    <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={chatSearchQuery}
                      onChange={(e) => setChatSearchQuery(e.target.value)}
                      placeholder="Filter messages in this thread..."
                      autoFocus
                      className="w-full pl-8 pr-7 py-1 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none focus:border-[var(--color-accent)]"
                    />
                    {chatSearchQuery && (
                      <button
                        type="button"
                        onClick={() => setChatSearchQuery("")}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                  {chatSearchQuery.trim() && (
                    <span className="text-[11px] text-[var(--text-muted)] font-mono tabular-nums">
                      {
                        messages.filter((m) =>
                          m.content
                            .toLowerCase()
                            .includes(chatSearchQuery.trim().toLowerCase())
                        ).length
                      }{" "}
                      matches
                    </span>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Chat Stream */}
          <div
            ref={chatScrollRef}
            onScroll={handleChatScroll}
            className="flex-1 overflow-y-auto overflow-x-hidden px-3 sm:px-7 pt-4 sm:pt-6 pb-4 relative min-w-0"
          >
            <div className="max-w-2xl w-full min-w-0 mx-auto">
              {messages.length === 0 ? (
              <div className="pt-6 sm:pt-8 pb-10 space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                    <div
                      className="w-12 h-12 rounded-2xl bg-[var(--color-accent-soft)] border border-[var(--color-accent)]/25 flex items-center justify-center shrink-0 shadow-xs"
                      aria-hidden="true"
                    >
                      <svg
                        viewBox="0 0 36 36"
                        className="w-7 h-7 text-[var(--color-accent)]"
                        fill="none"
                      >
                        <path
                          d="M18 30C18 30 7 23.2 7 14.5C7 10.7 9.9 7.8 13.5 7.8C15.6 7.8 17.2 8.9 18 10.3C18.8 8.9 20.4 7.8 22.5 7.8C26.1 7.8 29 10.7 29 14.5C29 23.2 18 30 18 30Z"
                          fill="currentColor"
                          fillOpacity="0.18"
                          stroke="currentColor"
                          strokeWidth="1.9"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                        <path
                          d="M13 18C15.2 15.2 20.5 14 23.5 14.5C22.5 18.2 19.4 20.8 15.5 20.8"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                        />
                      </svg>
                    </div>
                    <div className="space-y-1">
                      <div className="inline-flex items-center gap-2 text-xs text-[var(--text-muted)]">
                        <GeminiSpark size={15} />
                        <span>
                          {getTrackLabel(track).short} · {selectedSources.length} active sources
                        </span>
                      </div>
                      <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--text-primary)] text-balance">
                        Hello, {addressedStudent}
                      </h1>
                      <p className="text-xs font-medium text-[var(--color-accent)]">
                        Take a deep breath... One concept at a time.
                      </p>
                    </div>
                  </div>
                  <p className="text-sm text-[var(--text-muted)] leading-relaxed max-w-xl">
                    Ask questions grounded in your checked notes, type <code className="px-1.5 py-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-dim)] font-mono text-xs">/</code> for instant clinical shortcuts, or turn any answer into Flashcards in one tap.
                  </p>

                  {/* Actionable Study Pulse Bar */}
                  {onOpenView &&
                    (dueCardCount > 0 || pendingTaskCount > 0 || activeWeakSpotCount > 0) && (
                      <div className="flex flex-wrap items-center gap-2">
                        {dueCardCount > 0 && (
                          <button
                            type="button"
                            onClick={() => onOpenView("recall")}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-bright)] bg-[var(--bg-elevated)] hover:border-[var(--color-accent)] text-xs font-medium text-[var(--text-primary)] transition-colors cursor-pointer"
                          >
                            <Layers className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                            <span className="font-mono tabular-nums font-semibold">
                              {dueCardCount}
                            </span>
                            <span>cards due</span>
                          </button>
                        )}
                        {activeWeakSpotCount > 0 && (
                          <button
                            type="button"
                            onClick={() => onOpenView("study_lab", "quiz")}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-bright)] bg-[var(--bg-elevated)] hover:border-amber-500/60 text-xs font-medium text-[var(--text-primary)] transition-colors cursor-pointer"
                          >
                            <Flame className="w-3.5 h-3.5 text-amber-500" />
                            <span className="font-mono tabular-nums font-semibold">
                              {activeWeakSpotCount}
                            </span>
                            <span>weak spots to drill</span>
                          </button>
                        )}
                        {pendingTaskCount > 0 && (
                          <button
                            type="button"
                            onClick={() => onOpenView("planner")}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-bright)] bg-[var(--bg-elevated)] hover:border-[var(--color-accent)] text-xs font-medium text-[var(--text-primary)] transition-colors cursor-pointer"
                          >
                            <CheckSquare className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                            <span className="font-mono tabular-nums font-semibold">
                              {pendingTaskCount}
                            </span>
                            <span>tasks pending</span>
                          </button>
                        )}
                      </div>
                    )}

                  {/* Cozy Headspace Check-In & 1-Click Focus Timer */}
                  <div className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[var(--text-primary)]">
                        How&apos;s your study energy right now?
                      </span>
                      <div className="flex items-center p-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] gap-1">
                        {(
                          [
                            { id: "steady", label: "Steady", icon: Coffee },
                            { id: "tired", label: "Tired / Overwhelmed", icon: Clock },
                            { id: "sprint", label: "Locked In", icon: Flame },
                          ] as const
                        ).map((m) => {
                          const Icon = m.icon;
                          const selected = studyMood === m.id;
                          return (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() => {
                                setStudyMood(m.id);
                                if (m.id === "tired") {
                                  setLearningLens("feynman");
                                } else if (m.id === "sprint") {
                                  setLearningLens("exam_traps");
                                } else {
                                  setLearningLens("standard");
                                }
                              }}
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                                selected
                                  ? "bg-[var(--bg-surface)] text-[var(--color-accent)] shadow-2xs font-semibold"
                                  : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                              }`}
                            >
                              <Icon className="w-3 h-3" />
                              <span>{m.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-1 border-t border-[var(--border-dim)]">
                      <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                        {studyMood === "tired"
                          ? "Deep breath. Even 5 quiet minutes counts—Feynman Simple mode is ready to keep things gentle and bite-sized."
                          : studyMood === "sprint"
                          ? "High-yield mode active—Examiner Traps lens is primed for quick ward pearls and crisp differentials."
                          : "Calm, steady pace—pick a prompt below or upload lecture slides to build grounded notes."}
                      </p>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            if (!isActiveSession) {
                              switchTimerMode(studyMood === "tired" ? "shortBreak" : "focus");
                            }
                            toggleTimerRunning();
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--color-accent)]/35 bg-[var(--color-accent-soft)] text-[var(--color-accent)] text-xs font-semibold hover:brightness-95 transition-all cursor-pointer whitespace-nowrap"
                        >
                          <Timer className="w-3.5 h-3.5" />
                          {isActiveSession
                            ? `${isTimerRunning ? "Pause" : "Resume"} · ${formatTimer(secondsRemaining)}`
                            : studyMood === "tired"
                            ? "Start 5m Gentle Reset"
                            : "Start 25m Focus"}
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {STARTER_PROMPTS.map((item) => (
                      <button
                        key={item.id}
                        onClick={() =>
                          onSendMessage(item.prompt, undefined, item.mode)
                        }
                        className="text-left p-4 rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-elevated)]/75 hover:bg-[var(--bg-elevated)] hover:border-[var(--color-accent)]/40 transition-all flex flex-col justify-between gap-2 cursor-pointer"
                      >
                        <div>
                          <p className="font-display text-sm font-semibold text-[var(--text-primary)]">
                            {item.title}
                          </p>
                          <p className="text-xs text-[var(--text-muted)] mt-1">
                            {item.subtitle}
                          </p>
                        </div>
                        <span className="text-[11px] font-semibold text-[var(--color-accent)]">
                          {MODE_META[item.mode].label}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="space-y-6">
                  {(chatSearchQuery.trim()
                    ? messages.filter((m) =>
                        m.content
                          .toLowerCase()
                          .includes(chatSearchQuery.trim().toLowerCase())
                      )
                    : messages
                  ).map((msg, msgIdx, visibleList) => {
                    if (msg.role === "user") {
                      return (
                        <div key={msg.id} className="flex justify-end min-w-0 w-full">
                          <div className="max-w-[88%] sm:max-w-[85%] min-w-0 space-y-2">
                            {msg.attachment && (
                              <div className="flex justify-end">
                                {msg.attachment.previewUrl ? (
                                  <img
                                    src={msg.attachment.previewUrl}
                                    alt={msg.attachment.name}
                                    referrerPolicy="no-referrer"
                                    className="max-h-48 max-w-full rounded-2xl border border-[var(--border-dim)] object-contain"
                                  />
                                ) : (
                                  <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] text-xs text-[var(--text-primary)] max-w-full">
                                    <FileText className="w-3.5 h-3.5 text-[var(--color-accent)] shrink-0" />
                                    <span className="truncate">{msg.attachment.name}</span>
                                  </div>
                                )}
                              </div>
                            )}
                            <div className="px-3.5 sm:px-4 py-2.5 rounded-2xl rounded-tr-sm bg-[var(--bg-elevated)] border border-[var(--border-bright)] text-[var(--text-primary)] text-sm sm:text-[14.5px] leading-relaxed whitespace-pre-wrap break-words">
                              {msg.content}
                            </div>
                          </div>
                        </div>
                      );
                    }

                    const isLatestCompletedAssistant =
                      msgIdx === visibleList.length - 1 &&
                      !msg.isStreaming &&
                      Boolean(msg.content);

                    return (
                      <div key={msg.id} className="flex items-start gap-2 sm:gap-3 min-w-0 w-full">
                        <div className="w-7 h-7 rounded-xl flex items-center justify-center shrink-0 mt-0.5 bg-[var(--color-accent-soft)] border border-[var(--color-accent)]/25">
                          <GeminiSpark size={15} />
                        </div>

                        <div className="flex-1 min-w-0 space-y-2.5">
                          <ThinkingProcessDrawer
                            msg={msg}
                            sourceCount={selectedSources.length}
                            expanded={expandedReasoning[msg.id]}
                            onToggle={() =>
                              setExpandedReasoning((p) => {
                                const current =
                                  p[msg.id] ??
                                  Boolean(msg.isStreaming && !msg.isReasoningComplete);
                                return { ...p, [msg.id]: !current };
                              })
                            }
                          />

                          {msg.error ? (
                            <div className="rounded-2xl border border-red-200 dark:border-red-500/30 bg-red-50/70 dark:bg-red-500/10 p-3.5 text-sm text-red-700 dark:text-red-300 flex items-center justify-between gap-3">
                              <span className="min-w-0 break-words">{msg.error}</span>
                              {msgIdx === visibleList.length - 1 && onRegenerateLastResponse && (
                                <button
                                  type="button"
                                  disabled={isStreaming}
                                  onClick={onRegenerateLastResponse}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700 transition-colors shrink-0 cursor-pointer"
                                >
                                  <RotateCcw className="w-3 h-3" />
                                  Retry
                                </button>
                              )}
                            </div>
                        ) : msg.content ? (
                            <div className="prose-medical w-full min-w-0 max-w-full text-[var(--text-primary)]">
                              <ReactMarkdown
                                remarkPlugins={[remarkGfm]}
                                components={MEDICAL_MARKDOWN_COMPONENTS}
                              >
                                {cleanMedicalMarkdown(msg.content)}
                              </ReactMarkdown>
                            </div>
                          ) : null}

                          {!msg.isStreaming && msg.content && (() => {
                            const embeddedArtifact = extractInteractiveArtifactFromMarkdown(
                              msg.content,
                              msg.id
                            );
                            const snippet = msg.content.slice(0, 700);
                            const isMoreOpen = Boolean(expandedMsgActions[msg.id]);
                            return (
                              <div className="space-y-2 pt-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <button
                                    onClick={() => {
                                      navigator.clipboard.writeText(msg.content);
                                      setCopiedId(msg.id);
                                      setTimeout(() => setCopiedId(null), 1500);
                                    }}
                                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium bg-[var(--bg-elevated)] hover:border-[var(--border-bright)] text-[var(--text-muted)] hover:text-[var(--text-primary)] border border-[var(--border-dim)] transition whitespace-nowrap shrink-0 cursor-pointer"
                                  >
                                    {copiedId === msg.id ? (
                                      <Check className="w-3.5 h-3.5 text-emerald-500" />
                                    ) : (
                                      <Copy className="w-3.5 h-3.5" />
                                    )}
                                    {copiedId === msg.id ? "Copied" : "Copy"}
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() =>
                                      void handleExtractCardsFromMessage(msg.content)
                                    }
                                    title="Save flashcards directly into Active Recall"
                                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium bg-[var(--bg-elevated)] hover:border-[var(--border-bright)] text-[var(--text-muted)] hover:text-[var(--text-primary)] border border-[var(--border-dim)] transition whitespace-nowrap shrink-0 cursor-pointer"
                                  >
                                    <Layers className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                                    Save Flashcards
                                  </button>

                                  <button
                                    type="button"
                                    disabled={isStreaming}
                                    onClick={() =>
                                      onSendMessage(
                                        `Test me with 3 rapid-fire clinical questions (single-best-answer) based on your last response. Wait for my answers before revealing keys.`,
                                        undefined,
                                        "drill",
                                        activeLensDirective
                                      )
                                    }
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-[var(--bg-elevated)] hover:border-[var(--border-bright)] text-[var(--text-muted)] hover:text-[var(--text-primary)] border border-[var(--border-dim)] transition whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                                  >
                                    <HelpCircle className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                                    Test Me
                                  </button>

                                  {isLatestCompletedAssistant && onRegenerateLastResponse && (
                                    <button
                                      type="button"
                                      disabled={isStreaming}
                                      onClick={onRegenerateLastResponse}
                                      title="Regenerate this response"
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-[var(--bg-elevated)] hover:border-[var(--border-bright)] text-[var(--text-muted)] hover:text-[var(--text-primary)] border border-[var(--border-dim)] transition whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                                    >
                                      <RotateCcw className="w-3.5 h-3.5" />
                                      Retry
                                    </button>
                                  )}

                                  {embeddedArtifact && (
                                    <button
                                      type="button"
                                      onClick={() => openInteractiveArtifact(embeddedArtifact)}
                                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold bg-[var(--color-accent)] hover:brightness-110 text-white transition whitespace-nowrap shrink-0 cursor-pointer"
                                    >
                                      <Code2 className="w-3.5 h-3.5" />
                                      Open Canvas
                                    </button>
                                  )}

                                  <button
                                    type="button"
                                    onClick={() =>
                                      setExpandedMsgActions((prev) => ({
                                        ...prev,
                                        [msg.id]: !prev[msg.id],
                                      }))
                                    }
                                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition whitespace-nowrap shrink-0 cursor-pointer"
                                  >
                                    <span>{isMoreOpen ? "Less" : "More"}</span>
                                    <ChevronDown
                                      className={`w-3.5 h-3.5 transition-transform ${
                                        isMoreOpen ? "rotate-180" : ""
                                      }`}
                                    />
                                  </button>
                                </div>

                                {isMoreOpen && (
                                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                                    <button
                                      type="button"
                                      onClick={() => handleToggleSpeakMessage(msg.id, msg.content)}
                                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-medium border transition whitespace-nowrap shrink-0 cursor-pointer ${
                                        speakingMsgId === msg.id
                                          ? "bg-[var(--color-accent-soft)] border-[var(--color-accent)]/40 text-[var(--color-accent)]"
                                          : "bg-[var(--bg-elevated)] hover:bg-[var(--border-dim)] text-[var(--text-primary)] border-[var(--border-dim)]"
                                      }`}
                                    >
                                      {speakingMsgId === msg.id ? (
                                        <>
                                          <VolumeX className="w-3.5 h-3.5" />
                                          Stop Voice
                                        </>
                                      ) : (
                                        <>
                                          <Volume2 className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                                          Listen
                                        </>
                                      )}
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() => {
                                        const blob = new Blob([cleanMedicalMarkdown(msg.content)], {
                                          type: "text/markdown;charset=utf-8",
                                        });
                                        const url = URL.createObjectURL(blob);
                                        const link = document.createElement("a");
                                        link.href = url;
                                        link.download = `meridian-note-${new Date().toISOString().slice(0, 10)}.md`;
                                        document.body.appendChild(link);
                                        link.click();
                                        link.remove();
                                        setTimeout(() => URL.revokeObjectURL(url), 1000);
                                      }}
                                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-medium bg-[var(--bg-elevated)] hover:bg-[var(--border-dim)] text-[var(--text-primary)] border border-[var(--border-dim)] transition whitespace-nowrap shrink-0 cursor-pointer"
                                    >
                                      <Download className="w-3.5 h-3.5" />
                                      Save .md
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() => {
                                        const cleanBody = cleanMedicalMarkdown(msg.content).trim();
                                        const firstLine =
                                          cleanBody
                                            .split("\n")
                                            .map((l) => l.replace(/^#+\s*/, "").replace(/\*\*/g, "").trim())
                                            .find((l) => l.length > 4) || "AI Synthesis Note";
                                        onAddSource({
                                          title: firstLine.slice(0, 56),
                                          kind: "studio_saved",
                                          systemTag: "all",
                                          content: cleanBody,
                                          selected: true,
                                        });
                                        showToast("Pinned AI explanation to Sources");
                                      }}
                                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-medium bg-[var(--bg-elevated)] hover:bg-[var(--border-dim)] text-[var(--text-primary)] border border-[var(--border-dim)] transition whitespace-nowrap shrink-0 cursor-pointer"
                                    >
                                      <BookmarkPlus className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                                      Pin to Sources
                                    </button>

                                    <button
                                      type="button"
                                      disabled={isStreaming}
                                      onClick={() =>
                                        onSendMessage(
                                          `Rewrite your previous explanation using the Feynman technique so it's crystal-clear and intuitive:\n\n"${snippet}..."`,
                                          undefined,
                                          "synthesis",
                                          LEARNING_LENSES.find((l) => l.id === "feynman")?.directive
                                        )
                                      }
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-medium bg-[var(--bg-elevated)] hover:bg-[var(--border-dim)] text-[var(--text-primary)] border border-[var(--border-dim)] transition whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                                    >
                                      Explain Simpler
                                    </button>

                                    <button
                                      type="button"
                                      disabled={isStreaming}
                                      onClick={() =>
                                        onSendMessage(
                                          `Condense your previous answer into a crisp 60-second Groote Schuur ward-round pitch with the essential SA STG plan.`,
                                          undefined,
                                          "synthesis",
                                          LEARNING_LENSES.find((l) => l.id === "ward_pitch")?.directive
                                        )
                                      }
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-medium bg-[var(--bg-elevated)] hover:bg-[var(--border-dim)] text-[var(--text-primary)] border border-[var(--border-dim)] transition whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                                    >
                                      60s Ward Pitch
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleGenerateMatrixFromMessage(msg.content)
                                      }
                                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-medium bg-[var(--bg-elevated)] hover:bg-[var(--border-dim)] text-[var(--color-accent)] border border-[var(--border-dim)] transition whitespace-nowrap shrink-0 cursor-pointer"
                                    >
                                      <BookOpen className="w-3.5 h-3.5" />
                                      Comparison Table
                                    </button>

                                    {!embeddedArtifact && (
                                      <button
                                        type="button"
                                        disabled={studioLoading}
                                        onClick={() => {
                                          setStudioFocus(msg.content.slice(0, 120));
                                          void handleGenerateStudio("interactive_artifact", [
                                            {
                                              id: `msg-${msg.id}`,
                                              title: "Study Buddy Answer",
                                              kind: "studio_saved",
                                              systemTag: "all",
                                              content: msg.content,
                                              selected: true,
                                              addedAt: Date.now(),
                                            },
                                          ]);
                                        }}
                                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-medium bg-[var(--color-accent-soft)] hover:brightness-95 text-[var(--color-accent)] border border-[var(--color-accent)]/25 transition whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                                      >
                                        <Code2 className="w-3.5 h-3.5" />
                                        Interactive Canvas
                                      </button>
                                    )}
                                  </div>
                                )}

                                {Array.isArray(msg.suggestedActions) &&
                                  msg.suggestedActions.length > 0 &&
                                  onTriggerAiAction && (
                                    <div className="pt-1.5 flex flex-col gap-1.5">
                                      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--color-accent)]">
                                        <Compass className="w-3.5 h-3.5" />
                                        <span>Recommended Launch</span>
                                      </div>
                                      <div className="flex flex-wrap gap-2">
                                        {msg.suggestedActions.map((act) => (
                                          <button
                                            key={act.id}
                                            type="button"
                                            onClick={() => onTriggerAiAction(act)}
                                            className="group/act inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-[var(--color-accent)]/30 bg-[var(--color-accent-soft)] hover:brightness-95 text-left transition-all cursor-pointer"
                                          >
                                            {act.action === "OPEN_ATLAS_STRUCTURE" ? (
                                              <Box className="w-3.5 h-3.5 text-[var(--color-accent)] shrink-0" />
                                            ) : (
                                              <Sparkles className="w-3.5 h-3.5 text-[var(--color-accent)] shrink-0" />
                                            )}
                                            <div className="min-w-0">
                                              <span className="block text-xs font-semibold text-[var(--text-primary)] leading-tight">
                                                {act.label}
                                              </span>
                                              {act.reason && (
                                                <span className="block text-[10.5px] text-[var(--text-muted)] leading-tight mt-0.5">
                                                  {act.reason}
                                                </span>
                                              )}
                                            </div>
                                            <ArrowRight className="w-3.5 h-3.5 text-[var(--color-accent)] shrink-0 group-hover/act:translate-x-0.5 transition-transform" />
                                          </button>
                                        ))}
                                      </div>
                                    </div>
                                  )}

                                {isLatestCompletedAssistant && (
                                  <div className="pt-1.5 flex items-center gap-1.5 overflow-x-auto sm:flex-wrap no-scrollbar pb-0.5">
                                    <span className="text-[11px] text-[var(--text-muted)] mr-1 shrink-0">
                                      Next:
                                    </span>
                                    {buildSmartFollowups(msg.content, track).map((sugg) => (
                                      <button
                                        key={sugg}
                                        type="button"
                                        disabled={isStreaming}
                                        onClick={() =>
                                          onSendMessage(sugg, undefined, "synthesis", activeLensDirective)
                                        }
                                        className="px-2.5 py-1 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] hover:border-[var(--color-accent)] text-[11px] text-[var(--color-accent)] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                                      >
                                        {sugg}
                                      </button>
                                    ))}
                                  </div>
                                )}
                              </div>
                            );
                          })()}
                        </div>
                      </div>
                    );
                  })}
                  <div ref={scrollEndRef} />
                </div>
              )}
            </div>

            {showScrollToBottom && messages.length > 0 && (
              <div className="sticky bottom-2 flex justify-center pointer-events-none">
                <button
                  type="button"
                  onClick={() =>
                    scrollEndRef.current?.scrollIntoView({ behavior: "smooth" })
                  }
                  className="pointer-events-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[var(--border-bright)] bg-[var(--bg-elevated)]/95 backdrop-blur-sm shadow-lg text-[11px] font-medium text-[var(--text-primary)] hover:border-[var(--color-accent)] transition-colors cursor-pointer"
                >
                  <ArrowDown className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                  Jump to latest
                </button>
              </div>
            )}
          </div>

          {/* ===================== STUDIO COMPOSER & TOKEN INDEX BAR ===================== */}
          <div className="shrink-0 px-2.5 sm:px-6 pb-2.5 sm:pb-3.5 pt-2 border-t border-[var(--border-dim)] bg-[var(--bg-surface)] min-w-0">
            <div className="max-w-2xl w-full min-w-0 mx-auto space-y-1.5 sm:space-y-2 relative">
              {/* Quick Slash Command Menu */}
              {slashMatch && filteredSlashCommands.length > 0 && (
                <div className="absolute bottom-full left-0 right-0 mb-2 z-30 rounded-xl border border-[var(--border-bright)] bg-[var(--bg-surface)] shadow-2xl overflow-hidden">
                  <div className="px-3 py-1.5 border-b border-[var(--border-dim)] bg-[var(--bg-elevated)] flex items-center justify-between text-[10.5px] text-[var(--text-muted)]">
                    <span className="font-medium text-[var(--text-primary)]">
                      Clinical Quick Commands
                    </span>
                    <span className="font-mono">↑↓ · Enter to run · Esc</span>
                  </div>
                  <div className="max-h-60 overflow-y-auto p-1.5 space-y-0.5">
                    {filteredSlashCommands.map((item, idx) => {
                      const active = idx === slashIndex;
                      return (
                        <button
                          key={item.cmd}
                          type="button"
                          onMouseEnter={() => setSlashIndex(idx)}
                          onClick={() => runSlashCommand(item)}
                          className={`w-full flex items-center justify-between gap-3 px-2.5 py-2 rounded-lg text-left transition-colors cursor-pointer ${
                            active
                              ? "bg-[var(--bg-elevated)] border border-[var(--border-bright)] text-[var(--text-primary)]"
                              : "border border-transparent hover:bg-[var(--bg-elevated)]/60"
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-xs font-semibold text-[var(--color-accent)]">
                                {item.cmd}
                              </span>
                              <span className="text-xs font-medium text-[var(--text-primary)] truncate">
                                {item.label}
                              </span>
                            </div>
                            <p className="text-[11px] text-[var(--text-muted)] truncate mt-0.5">
                              {item.description}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            <form
                onSubmit={handleSubmit}
                className="min-w-0 w-full rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-bright)] focus-within:border-[var(--color-accent)] px-2.5 py-2 sm:px-4 sm:py-3 transition-colors"
              >
                {showChatDropbox && (
                  <div className="mb-3 space-y-2">
                    <FileDropzone
                      compact
                      multiple
                      isBusy={chatFileBusy}
                      busyLabel="Reading files for chat..."
                      title="Drop PDFs, ECG/CXR images, DOCX, PPTX, or notes here"
                      subtitle="Or click to browse · You can also paste screenshots (Ctrl+V)"
                      onFilesSelected={handleChatFilesSelected}
                    />
                    <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)] px-1">
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={saveDroppedToSources}
                          onChange={(e) => setSaveDroppedToSources(e.target.checked)}
                          className="accent-[var(--color-accent)] rounded"
                        />
                        Also save dropped documents to Sources pane
                      </label>
                      <button
                        type="button"
                        onClick={() => setShowChatDropbox(false)}
                        className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        Hide
                      </button>
                    </div>
                  </div>
                )}

                {attachment && (
                  <div className="mb-2 flex items-center gap-2 bg-[var(--bg-surface)] px-2.5 py-1.5 rounded-xl border border-[var(--border-dim)] w-fit">
                    <FileText className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                    <span className="text-xs truncate max-w-[180px] text-[var(--text-primary)]">
                      {attachment.name}
                    </span>
                    <button
                      type="button"
                      onClick={() => setAttachment(undefined)}
                      className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

               <textarea
                  ref={textareaRef}
                  rows={1}
                  value={input}
                  onPaste={handleChatPaste}
                  onChange={(e) => {
                    setInput(e.target.value);
                    handleResizeTextarea();
                  }}
                  onKeyDown={(e) => {
                    if (slashMatch && filteredSlashCommands.length > 0) {
                      if (e.key === "ArrowDown") {
                        e.preventDefault();
                        setSlashIndex((i) => (i + 1) % filteredSlashCommands.length);
                        return;
                      }
                      if (e.key === "ArrowUp") {
                        e.preventDefault();
                        setSlashIndex(
                          (i) =>
                            (i - 1 + filteredSlashCommands.length) %
                            filteredSlashCommands.length
                        );
                        return;
                      }
                      if (e.key === "Escape") {
                        e.preventDefault();
                        setInput("");
                        return;
                      }
                      if ((e.key === "Enter" || e.key === "Tab") && !e.shiftKey) {
                        e.preventDefault();
                        runSlashCommand(
                          filteredSlashCommands[slashIndex] || filteredSlashCommands[0]
                        );
                        return;
                      }
                    }
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      handleSubmit();
                    }
                  }}
                  placeholder={
                    selectedSources.length === 1
                      ? `Ask about "${selectedSources[0].title}", type "/" for commands, or drop a file...`
                      : selectedSources.length > 1
                      ? `Ask about ${selectedSources.length} active sources, type "/" for commands, or drop a file...`
                      : `Ask any clinical question, type "/" for commands, or check Sources on the left...`
                  }
                  className="w-full resize-none bg-transparent text-sm sm:text-[15px] text-[var(--text-primary)] placeholder-[var(--text-muted)]/70 focus:outline-none leading-relaxed max-h-[140px]"
                />

                <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2 pt-2 border-t border-[var(--border-dim)] mt-1.5 relative">
                  <div className="flex flex-wrap items-center gap-1 sm:gap-1.5 min-w-0 flex-1">
                    <input
                      ref={chatFileInputRef}
                      type="file"
                      multiple
                      onChange={handleChatFilePick}
                      className="hidden"
                    />
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setShowAttachMenu((v) => !v)}
                        title="Attach local files, open dropzone, or pick from Cloud Drive"
                        className={`inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1 rounded-lg text-[11px] sm:text-xs border transition whitespace-nowrap shrink-0 cursor-pointer ${
                          showAttachMenu || showChatDropbox
                            ? "bg-[var(--color-accent-soft)] border-[var(--color-accent)]/40 text-[var(--color-accent)] font-medium"
                            : "bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] text-[var(--text-primary)] border-[var(--border-dim)]"
                        }`}
                      >
                        <Paperclip className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                        <span>Attach</span>
                        <ChevronDown className="w-3 h-3 opacity-60" />
                      </button>

                      {showAttachMenu && (
                        <div className="absolute bottom-full left-0 mb-2 w-52 p-1.5 rounded-xl border border-[var(--border-bright)] bg-[var(--bg-surface)] shadow-xl space-y-0.5 text-xs z-30">
                          <button
                            type="button"
                            onClick={() => {
                              setShowAttachMenu(false);
                              chatFileInputRef.current?.click();
                            }}
                            className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] text-left cursor-pointer"
                          >
                            <Paperclip className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                            Upload Local File(s)
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setShowAttachMenu(false);
                              setShowChatDropbox((v) => !v);
                            }}
                            className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] text-left cursor-pointer"
                          >
                            <Upload className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                            {showChatDropbox ? "Hide Dropzone" : "Show File Dropzone"}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setShowAttachMenu(false);
                              setCloudProviderDefault("google_drive");
                              setShowCloudPicker(true);
                            }}
                            className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] text-left cursor-pointer"
                          >
                            <Cloud className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                            Import from Google Drive
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setShowAttachMenu(false);
                              setCloudProviderDefault("onedrive");
                              setShowCloudPicker(true);
                            }}
                            className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] text-left cursor-pointer"
                          >
                            <Cloud className="w-3.5 h-3.5 text-[#0078D4]" />
                            Import from OneDrive
                          </button>
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={handleToggleDictation}
                      title={isDictating ? "Stop voice dictation" : "Start voice-to-text dictation"}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] sm:text-xs border transition whitespace-nowrap shrink-0 cursor-pointer ${
                        isDictating
                          ? "bg-rose-500/15 border-rose-500/40 text-rose-600 animate-pulse font-semibold"
                          : "bg-[var(--bg-surface)] border-[var(--border-dim)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      {isDictating ? <MicOff className="w-3.5 h-3.5 text-rose-500" /> : <Mic className="w-3.5 h-3.5 text-[var(--color-accent)]" />}
                      <span className="hidden sm:inline">{isDictating ? "Listening..." : "Voice"}</span>
                    </button>

                    {dictationNotice && (
                      <span
                        role="status"
                        className="text-[11px] text-amber-600 dark:text-amber-400 font-medium px-2 py-0.5 rounded bg-amber-500/10"
                      >
                        {dictationNotice}
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setShowAttachMenu(false);
                        setInput((prev) => (prev.startsWith("/") ? "" : "/"));
                        requestAnimationFrame(() => textareaRef.current?.focus());
                      }}
                      title="Insert quick clinical command (/outcomes, /ddx, /stg, /traps, /sba)"
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] sm:text-xs border transition whitespace-nowrap shrink-0 cursor-pointer ${
                        slashMatch
                          ? "bg-[var(--color-accent-soft)] border-[var(--color-accent)]/40 text-[var(--color-accent)] font-semibold"
                          : "bg-[var(--bg-surface)] border-[var(--border-dim)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      <span className="font-mono font-semibold">/</span>
                      <span className="hidden sm:inline">Commands</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowAttachMenu(false);
                        setShowTuneAiPopover((v) => !v);
                      }}
                      title="Customize Reply Style, Year Level, and Explanation Lens"
                      className={`inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1 rounded-lg text-[11px] border transition min-w-0 max-w-full cursor-pointer ${
                        showTuneAiPopover ||
                        mode !== "synthesis" ||
                        learningLens !== "standard"
                          ? "bg-[var(--color-accent-soft)] border-[var(--color-accent)]/35 text-[var(--color-accent)] font-medium"
                          : "bg-[var(--bg-surface)] border-[var(--border-dim)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      <SlidersHorizontal className="w-3 h-3 shrink-0" />
                      <span className="text-[var(--text-primary)] font-medium truncate max-w-[115px] sm:max-w-none">
                        {MODE_META[mode].label}
                      </span>
                      <span aria-hidden="true" className="hidden md:inline opacity-45">·</span>
                      <span className="hidden md:inline shrink-0">{getTrackLabel(track).short}</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-1 sm:gap-1.5 shrink-0 ml-auto">
                    <button
                      type="button"
                      onClick={() =>
                        onThinkingDepthChange(
                          thinkingDepth === "balanced" ? "deep" : "balanced"
                        )
                      }
                      title="Balanced: fast everyday answers · Deep reasoning: extra clinical verification steps"
                      className={`inline-flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded-lg text-[11px] border transition-colors whitespace-nowrap cursor-pointer ${
                        thinkingDepth === "deep"
                          ? "bg-[var(--color-accent-soft)] border-[var(--color-accent)]/35 text-[var(--color-accent)] font-semibold"
                          : "border-transparent text-[var(--text-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      <Brain className="w-3 h-3" />
                      <span className="hidden sm:inline">
                        {thinkingDepth === "deep" ? "Deep" : "Balanced"}
                      </span>
                    </button>

                    {isStreaming && onStopStreaming ? (
                      <button
                        type="button"
                        onClick={onStopStreaming}
                        aria-label="Stop generating"
                        title="Stop generating response"
                        className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 bg-rose-500/15 border border-rose-500/40 text-rose-500 hover:bg-rose-500 hover:text-white transition-all cursor-pointer"
                      >
                        <Square className="w-3.5 h-3.5 fill-current" />
                      </button>
                    ) : (
                      <button
                        type="submit"
                        disabled={(!input.trim() && !attachment) || isStreaming}
                        aria-label="Send message"
                        className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-all cursor-pointer ${
                          (!input.trim() && !attachment) || isStreaming
                            ? "bg-[var(--border-dim)] text-[var(--text-muted)]"
                            : "bg-[var(--color-accent)] text-white shadow-sm hover:brightness-110 active:scale-95"
                        }`}
                      >
                        <ArrowUp className="w-4 h-4 stroke-[2.5]" />
                      </button>
                    )}
                  </div>
                </div>
              </form>

              {showTuneAiPopover && (
                <div className="rounded-xl border border-[var(--border-bright)] bg-[var(--bg-elevated)] p-3.5 space-y-3 shadow-lg text-xs">
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--border-dim)]">
                    <div>
                      <p className="font-semibold text-[var(--text-primary)]">
                        Response Settings
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        Customize reply style, year level, lens &amp; context footprint
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          onModeChange("synthesis");
                          setLearningLens("standard");
                          onThinkingDepthChange("balanced");
                        }}
                        className="px-2 py-1 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-surface)] text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        Reset
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowTuneAiPopover(false)}
                        aria-label="Close response settings"
                        className="p-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="space-y-1.5">
                      <label className="block text-[11px] font-semibold text-[var(--text-primary)]">
                        1. Reply Style
                      </label>
                      <p className="text-[10.5px] text-[var(--text-muted)] leading-snug">
                        What role Study Buddy takes (summary vs. coaching vs. MCQ test).
                      </p>
                      <div className="space-y-1 pt-0.5">
                        {(Object.keys(MODE_META) as TutorMode[]).map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => onModeChange(m)}
                            className={`w-full text-left px-2.5 py-1.5 rounded-lg border text-[11px] transition-colors cursor-pointer ${
                              mode === m
                                ? "bg-[var(--color-accent-soft)] border-[var(--color-accent)]/45 text-[var(--color-accent)] font-semibold"
                                : "bg-[var(--bg-surface)] border-[var(--border-dim)] text-[var(--text-primary)] hover:border-[var(--border-bright)]"
                            }`}
                          >
                            {MODE_META[m].label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-[11px] font-semibold text-[var(--text-primary)]">
                        2. Year / Exam Level
                      </label>
                      <p className="text-[10.5px] text-[var(--text-muted)] leading-snug">
                        Calibrates basic science depth vs. Groote Schuur STG/EML ward detail.
                      </p>
                      <div className="space-y-1 pt-0.5">
                        {(Object.entries(TRACK_LABELS) as Array<[ExamTrack, { short: string; full: string }]>).map(([k, v]) => (
                          <button
                            key={k}
                            type="button"
                            onClick={() => onTrackChange(k)}
                            title={v.full}
                            className={`w-full text-left px-2.5 py-1.5 rounded-lg border text-[11px] transition-colors cursor-pointer ${
                              track === k
                                ? "bg-[var(--color-accent-soft)] border-[var(--color-accent)]/45 text-[var(--color-accent)] font-semibold"
                                : "bg-[var(--bg-surface)] border-[var(--border-dim)] text-[var(--text-primary)] hover:border-[var(--border-bright)]"
                            }`}
                          >
                            {v.short}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-[11px] font-semibold text-[var(--text-primary)]">
                        3. Explanation Lens
                      </label>
                      <p className="text-[10.5px] text-[var(--text-muted)] leading-snug">
                        Changes how ideas are framed (simple analogies, cellular depth, or exam traps).
                      </p>
                      <div className="space-y-1 pt-0.5">
                        {LEARNING_LENSES.map((lens) => (
                          <button
                            key={lens.id}
                            type="button"
                            onClick={() => setLearningLens(lens.id)}
                            title={lens.hint}
                            className={`w-full text-left px-2.5 py-1.5 rounded-lg border text-[11px] transition-colors cursor-pointer ${
                              learningLens === lens.id
                                ? "bg-[var(--color-accent-soft)] border-[var(--color-accent)]/45 text-[var(--color-accent)] font-semibold"
                                : "bg-[var(--bg-surface)] border-[var(--border-dim)] text-[var(--text-primary)] hover:border-[var(--border-bright)]"
                            }`}
                          >
                            {lens.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-[var(--border-dim)] flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-[var(--text-muted)] font-mono tabular-nums">
                    <span>
                      Context: ~{sourcesTokensEst.toLocaleString()} tok sources · {sessionTokenCount.toLocaleString()}/{formatCompactTokens(contextWindowMax)} window
                      {truncatedSourceCount > 0 ? ` (${truncatedSourceCount} trimmed)` : ""}
                    </span>
                    <span>
                      {dailyRemaining.toLocaleString()}/{dailyLimit.toLocaleString()} daily allowance ({dailyRemainingPct}%)
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

       {/* ===================== STUDIO PANE ===================== */}
        <section
          onDragOver={(e) => {
            if (e.dataTransfer?.types?.includes("Files")) {
              e.preventDefault();
              setIsStudioDragOver(true);
            }
          }}
          onDragLeave={(e) => {
            if (e.currentTarget.contains(e.relatedTarget as Node)) return;
            setIsStudioDragOver(false);
          }}
          onDrop={(e) => {
            if (e.dataTransfer?.files?.length) {
              e.preventDefault();
              setIsStudioDragOver(false);
              void handleDroppedFiles(Array.from(e.dataTransfer.files));
            }
          }}
         className={`${
            mobileTab === "studio" ? "flex" : "hidden"
          } ${showDesktopStudio ? "lg:flex" : "lg:hidden"} ${studioOrderCls} flex-col w-full lg:w-[315px] xl:w-[350px] shrink-0 bg-[var(--bg-surface)] lg:rounded-2xl lg:border overflow-hidden transition-colors ${
            isStudioDragOver
              ? "border-[var(--color-accent)] ring-2 ring-[var(--color-accent)]/30"
              : "border-[var(--border-dim)]"
          }`}
        >
          {isStudioDragOver && (
            <div className="absolute inset-0 z-30 bg-[var(--color-accent-soft)] backdrop-blur-xs flex items-center justify-center p-6 pointer-events-none">
              <div className="px-6 py-5 rounded-3xl bg-[var(--bg-surface)] border-2 border-dashed border-[var(--color-accent)] shadow-2xl text-center space-y-1.5 animate-in fade-in zoom-in-95 duration-150">
                <Upload className="w-8 h-8 text-[var(--color-accent)] mx-auto" />
                <p className="font-display text-sm font-bold text-[var(--text-primary)]">
                  Drop Documents Into Studio
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  Instant Study Guide, Flashcard extraction &amp; Audio Overview
                </p>
              </div>
            </div>
          )}
          <div className="px-4 py-3 border-b border-[var(--border-dim)] flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-sm font-semibold text-[var(--text-primary)]">
                Notebook Studio
              </h2>
              <p className="text-[11px] text-[var(--text-muted)]">
                {studioLibrary.length} saved · Study helpers
              </p>
            </div>
            <div className="flex items-center gap-1">
              {studioOutput && !studioLoading && (
                <>
                  <button
                    type="button"
                    onClick={() => setStudioExpanded(true)}
                    title="Expand Studio Reader"
                    className="p-1.5 rounded-lg bg-[var(--bg-elevated)] hover:border-[var(--border-bright)] border border-[var(--border-dim)] text-[var(--text-primary)] transition cursor-pointer"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveStudioToSources}
                    title="Pin this Studio note into Sources"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-bright)] text-[var(--color-accent)] text-[11px] font-medium whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <BookmarkPlus className="w-3.5 h-3.5" />
                    To Sources
                  </button>
                </>
              )}
              {onNotebookLayoutChange && (
                <button
                  type="button"
                  onClick={() =>
                    onNotebookLayoutChange(showDesktopSources ? "sources_chat" : "focus_chat")
                  }
                  title="Close Studio panel"
                  className="hidden lg:inline-flex p-1.5 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-3.5 pb-24 lg:pb-6 space-y-3.5">
            {/* Audio Overview Card */}
            <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-dim)] text-[var(--color-accent)] flex items-center justify-center shrink-0">
                    <Headphones className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-[var(--text-primary)]">
                      Audio Overview
                    </p>
                    <p className="text-[10.5px] text-[var(--text-muted)]">
                      Listen &amp; review
                    </p>
                  </div>
                </div>

                {latestAudioEntry ? (
                  <button
                    type="button"
                    onClick={() =>
                      handleToggleAudioPlayback(latestAudioEntry.output)
                    }
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[var(--color-accent)] text-white text-[11px] font-semibold shadow-sm cursor-pointer"
                  >
                    {isSpeakingAudio ? (
                      <>
                        <Pause className="w-3 h-3" />
                        Stop
                      </>
                    ) : (
                      <>
                        <Play className="w-3 h-3" />
                        Play
                      </>
                    )}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={studioLoading}
                    onClick={() => handleGenerateStudio("audio_overview")}
                    className="px-3 py-1 rounded-full bg-[var(--bg-surface)] border border-[var(--border-dim)] text-[11px] font-semibold text-[var(--color-accent)] hover:border-[var(--color-accent)] transition cursor-pointer disabled:opacity-50"
                  >
                    Generate
                  </button>
                )}
              </div>

              {latestAudioEntry && (
                <div className="flex items-center justify-between pt-1 border-t border-[var(--border-dim)] text-[10.5px]">
                  <button
                    type="button"
                    onClick={() => handleSelectStudioEntry(latestAudioEntry)}
                    className="truncate max-w-[180px] text-[var(--color-accent)] hover:underline cursor-pointer text-left"
                  >
                    {getStudioTitle(latestAudioEntry.output)}
                  </button>
                  <button
                    type="button"
                    disabled={studioLoading}
                    onClick={() => handleGenerateStudio("audio_overview")}
                    className="text-[var(--text-muted)] hover:text-[var(--color-accent)] transition cursor-pointer"
                  >
                    Regenerate
                  </button>
                </div>
              )}
            </div>

            {/* 4 Essential Studio Generators upfront */}
            <div className="grid grid-cols-2 gap-2">
              {[
                { id: "study_guide", label: "Study Guide", icon: BookOpen },
                { id: "quiz", label: "MCQ Quiz", icon: Layers },
                { id: "mind_map", label: "Mind Map", icon: Network },
                { id: "slides", label: "Slide Deck", icon: Presentation },
              ].map((tool) => {
                const Icon = tool.icon;
                return (
                  <button
                    key={tool.id}
                    onClick={() => handleGenerateStudio(tool.id as any)}
                    disabled={studioLoading}
                    className="p-2.5 rounded-xl bg-[var(--bg-elevated)] hover:border-[var(--border-bright)] border border-[var(--border-dim)] text-left space-y-1 transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    <Icon className="w-4 h-4 text-[var(--color-accent)]" />
                    <p className="font-display text-xs font-medium text-[var(--text-primary)]">
                      {tool.label}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Collapsible More Formats & Custom Focus Steering */}
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => setShowAllStudioTools((v) => !v)}
                className="w-full flex items-center justify-between px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)]/60 text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
              >
                <span>More formats &amp; focus steering</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform ${
                    showAllStudioTools ? "rotate-180" : ""
                  }`}
                />
              </button>

              {showAllStudioTools && (
                <div className="space-y-3 pt-1">
                  <div className="space-y-1.5">
                    <input
                      type="text"
                      value={studioFocus}
                      onChange={(e) => setStudioFocus(e.target.value)}
                      placeholder="Optional focus (e.g., exam traps, SA STG doses)..."
                      className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--color-accent)]"
                    />
                    <div className="flex flex-wrap gap-1">
                      {STUDIO_FOCUS_CHIPS.map((chip) => (
                        <button
                          key={chip}
                          type="button"
                          onClick={() => setStudioFocus(chip)}
                          className={`px-2 py-0.5 rounded-full text-[10px] font-medium border transition cursor-pointer ${
                            studioFocus === chip
                              ? "bg-[var(--color-accent-soft)] border-[var(--color-accent)]/40 text-[var(--color-accent)]"
                              : "bg-[var(--bg-elevated)] border-[var(--border-dim)] text-[var(--text-muted)] hover:text-[var(--color-accent)]"
                          }`}
                        >
                          {chip}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { id: "briefing", label: "Briefing Doc", icon: FileCheck2 },
                      { id: "faq", label: "Viva FAQ", icon: HelpCircle },
                      { id: "timeline", label: "Cascade", icon: Clock },
                      { id: "video_overview", label: "Video Explainer", icon: Film },
                    ].map((tool) => {
                      const Icon = tool.icon;
                      return (
                        <button
                          key={tool.id}
                          onClick={() => handleGenerateStudio(tool.id as any)}
                          disabled={studioLoading}
                          className="p-2.5 rounded-2xl bg-[var(--bg-elevated)] hover:bg-[var(--color-accent-soft)] border border-[var(--border-dim)] text-left space-y-1 transition-all disabled:opacity-50 cursor-pointer"
                        >
                          <Icon className="w-4 h-4 text-[var(--color-accent)]" />
                          <p className="font-display text-xs font-semibold text-[var(--text-primary)]">
                            {tool.label}
                          </p>
                        </button>
                      );
                    })}

                    <button
                      onClick={handleGenerateStudioMatrix}
                      disabled={studioLoading}
                      className="p-2.5 rounded-2xl bg-[var(--bg-elevated)] hover:bg-[var(--color-accent-soft)] border border-[var(--border-dim)] text-left space-y-1 transition-all disabled:opacity-50 cursor-pointer"
                    >
                      <Table2 className="w-4 h-4 text-[var(--color-accent)] shrink-0" />
                      <p className="font-display text-xs font-semibold text-[var(--text-primary)]">
                        Compare Matrix
                      </p>
                    </button>

                    <button
                      onClick={() => handleGenerateStudio("interactive_artifact")}
                      disabled={studioLoading}
                      className="p-2.5 rounded-2xl bg-[var(--color-accent-soft)] hover:brightness-95 border border-[var(--color-accent)]/25 text-left space-y-1 transition-all disabled:opacity-50 cursor-pointer"
                    >
                      <Code2 className="w-4 h-4 text-[var(--color-accent)] shrink-0" />
                      <p className="font-display text-xs font-semibold text-[var(--text-primary)]">
                        Interactive Canvas
                      </p>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {studioError && (
              <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-600 dark:text-rose-300">
                {studioError}
              </div>
            )}

            {/* Loading Card */}
            {studioLoading && (
              <div className="p-4 rounded-xl bg-[var(--bg-elevated)] border border-[var(--color-accent)]/30 space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-[var(--color-accent)]">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Building {studioLoadingLabel}...</span>
                </div>
                <div className="h-2.5 w-3/4 rounded skeleton-shimmer" />
                <div className="h-2.5 w-1/2 rounded skeleton-shimmer" />
              </div>
            )}

            {/* Persistent Studio Notes Library */}
            {studioLibrary.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-[var(--border-dim)]">
                <div className="flex items-center justify-between px-1">
                  <span className="text-[11px] font-medium text-[var(--text-muted)]">
                    Generated Studio Notes ({studioLibrary.length})
                  </span>
                </div>
                <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                  {studioLibrary.map((entry) => {
                    const meta = STUDIO_KIND_META[entry.output.kind];
                    const isSelected = entry.id === activeStudioId;
                    return (
                      <div
                        key={entry.id}
                        onClick={() => handleSelectStudioEntry(entry)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            handleSelectStudioEntry(entry);
                          }
                        }}
                        className={`group flex items-center justify-between gap-2 px-3 py-2 rounded-xl border transition-all cursor-pointer ${
                          isSelected
                            ? "bg-[var(--color-accent-soft)] border-[var(--color-accent)]/40"
                            : "bg-[var(--bg-canvas)] border-[var(--border-dim)] hover:border-[var(--color-accent)]/25"
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 text-[10px] text-[var(--color-accent)] font-semibold">
                            <span>{meta.label}</span>
                            {entry.focusLabel && (
                              <span className="text-[var(--text-muted)] font-normal truncate">
                                · {entry.focusLabel}
                              </span>
                            )}
                          </div>
                          <p className="text-xs font-medium text-[var(--text-primary)] truncate mt-0.5">
                            {getStudioTitle(entry.output)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => handleDeleteStudioEntry(entry.id, e)}
                          aria-label="Delete note"
                          className="opacity-0 group-hover:opacity-100 p-1 text-[var(--text-muted)] hover:text-rose-500 transition cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Active Studio Output Preview */}
            {studioOutput && !studioLoading ? (
              <div className="pt-3 border-t border-[var(--border-dim)]">
                {renderStudioOutputBody(studioOutput)}
              </div>
            ) : !studioLoading && studioLibrary.length === 0 ? (
              <div className="rounded-2xl bg-[var(--bg-elevated)]/70 border border-[var(--border-dim)] p-4 text-xs text-[var(--text-muted)] leading-relaxed">
                Pick a cozy helper above to gently turn your active notes into a Study Guide, Quiz, Mind Map, or calming Audio Overview.
              </div>
            ) : null}
          </div>
        </section>

        {/* ===================== INTERACTIVE ARTIFACT CANVAS ===================== */}
        {artifactOpen && artifactItems.length > 0 && (
          <div className="fixed inset-0 z-40 lg:static lg:z-auto flex bg-black/40 lg:bg-transparent p-3 lg:p-0">
            <ArtifactStudioPanel
              isOpen={artifactOpen}
              onClose={() => setArtifactOpen(false)}
              artifacts={artifactItems}
              activeId={activeArtifactId}
              onSelectArtifact={setActiveArtifactId}
              darkMode={darkMode}
            />
          </div>
        )}
      </div>

      {/* Expanded Fullscreen Studio Reader Modal */}
      {studioExpanded && studioOutput && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-md p-4">
          <div className="w-full max-w-4xl max-h-[88vh] flex flex-col rounded-3xl border border-[var(--border-bright)] bg-[var(--bg-surface)] shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[var(--border-dim)] flex items-center justify-between gap-3 bg-[var(--bg-elevated)]">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="text-[11px] font-semibold text-[var(--color-accent)] shrink-0">
                  {STUDIO_KIND_META[studioOutput.kind].label}
                </span>
                <span aria-hidden="true" className="text-[var(--text-muted)]">·</span>
                <h3 className="font-display text-sm font-bold text-[var(--text-primary)] truncate">
                  {getStudioTitle(studioOutput)}
                </h3>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleSaveStudioToSources}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--color-accent-soft)] text-[var(--color-accent)] text-xs font-semibold cursor-pointer"
                >
                  <BookmarkPlus className="w-3.5 h-3.5" />
                  Save to Sources
                </button>
                <button
                  type="button"
                  onClick={() => setStudioExpanded(false)}
                  className="p-1.5 rounded-xl hover:bg-[var(--bg-surface)] text-[var(--text-muted)] cursor-pointer"
                  title="Minimize"
                >
                  <Minimize2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-6">
              {renderStudioOutputBody(studioOutput)}
            </div>
          </div>
        </div>
      )}

      {/* Add Source Modal */}
      {showAddSource && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-4">
          <form
            onSubmit={handleSaveNewSource}
            className="w-full max-w-lg rounded-2xl border border-[var(--border-bright)] bg-[var(--bg-surface)] p-5 space-y-3.5 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-base font-semibold text-[var(--text-primary)]">
                  Add Material to Study Chat
                </h3>
                <p className="text-xs text-[var(--text-muted)]">
                  Drop a file or paste notes — ready to study right away.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddSource(false)}
                className="p-1.5 rounded-lg hover:bg-[var(--bg-elevated)] text-[var(--text-muted)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <FileDropzone
              compact
              multiple
              isBusy={pdfReading}
              busyLabel="Reading file..."
              title="Drop PDF, DOCX, PPTX, TXT, or Image here"
              onFilesSelected={handleSourceModalFiles}
            />

            <input
              type="text"
              required
              value={srcTitle}
              onChange={(e) => setSrcTitle(e.target.value)}
              placeholder="Title (auto-filled when you drop a file)"
              className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-xs text-[var(--text-primary)] outline-none focus:border-[var(--color-accent)]"
            />

            <textarea
              rows={4}
              required
              value={srcContent}
              onChange={(e) => setSrcContent(e.target.value)}
              placeholder="Or paste your lecture slides, learning objectives, or notes here..."
              className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-xs text-[var(--text-primary)] outline-none focus:border-[var(--color-accent)]"
            />

            <div className="flex items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
                <span>Type:</span>
                <select
                  value={srcKind}
                  onChange={(e) =>
                    setSrcKind(e.target.value as NotebookSource["kind"])
                  }
                  className="px-2 py-1 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-xs text-[var(--text-primary)]"
                >
                  <option value="lecture_notes">Lecture</option>
                  <option value="timetable">Timetable</option>
                  <option value="syllabus">Syllabus</option>
                  <option value="case_excerpt">Case</option>
                </select>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddSource(false)}
                  className="px-3.5 py-2 rounded-xl text-xs font-medium text-[var(--text-muted)] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={pdfReading}
                  className="px-4 py-2 rounded-xl bg-[var(--color-accent)] hover:brightness-110 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  Add to Notebook
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Cloud Drive & OneDrive Modal */}
      <CloudDrivePicker
        isOpen={showCloudPicker}
        onClose={() => setShowCloudPicker(false)}
        contextLabel="Study Chat Sources"
        supportedAiActions={[
          "none",
          "study_guide",
          "flashcards",
          "quiz",
          "clinical_synthesis",
        ]}
        defaultAiAction="none"
        defaultProvider={cloudProviderDefault}
        maxPdfPages={2500}
        onSelectFile={async (file) => {
          const vid = `nb-cloud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
          const blob =
            file.rawFile ||
            new Blob([file.content], { type: file.mimeType || "text/plain" });
          const stored = await saveVaultFilePayload(
            vid,
            blob,
            file.content,
            file.pageTexts
          );
          onAddSource({
            title: file.title,
            kind: file.kind as any,
            systemTag: "all",
            vaultId: stored ? vid : undefined,
            pageCount: file.numPages,
            content: file.content.slice(0, stored ? 8000 : 24000),
            selected: true,
          });
        }}
        onSelectFiles={async (
          pickedFiles: CloudPickedFile[],
          aiAction: CloudAiAction
        ) => {
          const addedNow: NotebookSource[] = [];
          for (let idx = 0; idx < pickedFiles.length; idx++) {
            const file = pickedFiles[idx];
            const vid = `nb-cloud-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`;
            const blob =
              file.rawFile ||
              new Blob([file.content], { type: file.mimeType || "text/plain" });
            const stored = await saveVaultFilePayload(
              vid,
              blob,
              file.content,
              file.pageTexts
            );
            const leanText = file.content.slice(0, stored ? 8000 : 24000);
            onAddSource({
              title: file.title,
              kind: file.kind as any,
              systemTag: "all",
              vaultId: stored ? vid : undefined,
              pageCount: file.numPages,
              content: leanText,
              selected: true,
            });
            addedNow.push({
              id: `cloud-${Date.now()}-${idx}`,
              title: file.title,
              kind: (file.kind as any) || "lecture_notes",
              systemTag: "all",
              vaultId: stored ? vid : undefined,
              pageCount: file.numPages,
              content: leanText,
              selected: true,
              addedAt: Date.now(),
            });
          }

          const combinedForAi = [...addedNow, ...selectedSources];
          if (aiAction === "study_guide" || aiAction === "quiz") {
            await handleGenerateStudio(aiAction, combinedForAi);
          } else if (aiAction === "flashcards") {
            const text = addedNow
              .map((s) => `${s.title}\n${s.content}`)
              .join("\n\n")
              .slice(0, 5000);
            await handleExtractCardsFromMessage(text);
          } else if (aiAction === "clinical_synthesis") {
            const titles = addedNow.map((s) => s.title).join(", ");
            onSendMessage(
              `Synthesize the high-yield pathophysiology, diagnostics, and SA STG management from: ${titles}`,
              undefined,
              "synthesis"
            );
          }
        }}
      />

      {/* Course Materials / Main Courses Sources Modal */}
      {showCourseSourcesModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
          onClick={() => setShowCourseSourcesModal(false)}
        >
          <div
            className="w-full max-w-lg rounded-3xl border border-[var(--border-dim)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-5 border-b border-[var(--border-dim)] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-[var(--color-accent-soft)] text-[var(--color-accent)]">
                  <GraduationCap className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display text-base font-semibold text-[var(--text-primary)]">
                    Import from Courses &amp; Blocks
                  </h3>
                  <p className="text-xs text-[var(--text-muted)]">
                    Select your uploaded course notes &amp; learning objectives
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowCourseSourcesModal(false)}
                className="p-1.5 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-3">
              {courseUploads.length === 0 ? (
                <div className="py-8 text-center text-xs text-[var(--text-muted)] space-y-2">
                  <p>No course uploads found yet.</p>
                  <p className="text-[11px]">
                    Go to <strong>Courses &amp; Blocks</strong> (e.g. Biomedical/PBL or IHS) and upload your lecture notes or LOs first.
                  </p>
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between text-xs pb-1">
                    <span className="text-[var(--text-muted)]">
                      {courseUploads.length} materials available
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const allSelected = courseUploads.every((u) => selectedCourseUploadIds[u.id]);
                        const next: Record<string, boolean> = {};
                        courseUploads.forEach((u) => { next[u.id] = !allSelected; });
                        setSelectedCourseUploadIds(next);
                      }}
                      className="text-xs font-semibold text-[var(--color-accent)] hover:underline cursor-pointer"
                    >
                      {courseUploads.every((u) => selectedCourseUploadIds[u.id])
                        ? "Deselect All"
                        : "Select All"}
                    </button>
                  </div>

                  <div className="space-y-2">
                    {courseUploads.map((u) => {
                      const checked = Boolean(selectedCourseUploadIds[u.id]);
                      return (
                        <div
                          key={u.id}
                          onClick={() =>
                            setSelectedCourseUploadIds((prev) => ({
                              ...prev,
                              [u.id]: !prev[u.id],
                            }))
                          }
                          className={`p-3 rounded-2xl border transition-all cursor-pointer flex items-start gap-3 ${
                            checked
                              ? "bg-[var(--color-accent-soft)] border-[var(--color-accent)]/40"
                              : "bg-[var(--bg-elevated)] border-[var(--border-dim)] opacity-75 hover:opacity-100"
                          }`}
                        >
                          <span className="mt-0.5 text-[var(--color-accent)] shrink-0">
                            {checked ? (
                              <CheckSquare className="w-4 h-4" />
                            ) : (
                              <Square className="w-4 h-4 text-[var(--text-muted)]" />
                            )}
                          </span>
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
                              {u.title}
                            </p>
                            <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                              {u.courseId.toUpperCase().replace("_", " ")} · {u.kind?.replace("_", " ") || "notes"} ·{" "}
                              <span className="font-mono">{u.content.length} chars</span>
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>

            {courseUploads.length > 0 && (
              <div className="p-4 border-t border-[var(--border-dim)] bg-[var(--bg-surface)] flex items-center justify-between gap-3">
                <span className="text-xs text-[var(--text-muted)]">
                  {Object.values(selectedCourseUploadIds).filter(Boolean).length} of {courseUploads.length} selected
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowCourseSourcesModal(false)}
                    className="px-3 py-1.5 rounded-xl text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={Object.values(selectedCourseUploadIds).filter(Boolean).length === 0}
                    onClick={() => {
                      const toAdd = courseUploads.filter((u) => selectedCourseUploadIds[u.id]);
                      if (onImportCourseUploads) {
                        onImportCourseUploads(toAdd);
                      }
                      setShowCourseSourcesModal(false);
                    }}
                    className="px-4 py-2 rounded-xl bg-[var(--color-accent)] hover:brightness-110 text-white text-xs font-semibold shadow-xs disabled:opacity-50 cursor-pointer"
                  >
                    Add to Active Sources
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Source Reader & Editor Modal */}
      {inspectedSource && (
        <div
          onClick={() => setInspectedSourceId(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl max-h-[86vh] flex flex-col rounded-2xl border border-[var(--border-bright)] bg-[var(--bg-surface)] shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-3.5 border-b border-[var(--border-dim)] bg-[var(--bg-elevated)] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <FileText className="w-4 h-4 text-[var(--color-accent)] shrink-0" />
                <input
                  type="text"
                  value={editSourceTitle}
                  onChange={(e) => setEditSourceTitle(e.target.value)}
                  disabled={!onUpdateSource}
                  className="w-full bg-transparent font-display text-sm font-semibold text-[var(--text-primary)] outline-none border-b border-transparent focus:border-[var(--color-accent)]"
                />
              </div>
              <button
                type="button"
                onClick={() => setInspectedSourceId(null)}
                aria-label="Close source reader"
                className="p-1.5 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-5 py-2 border-b border-[var(--border-dim)] bg-[var(--bg-canvas)]/60 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
              <span>
                {editSourceContent.length.toLocaleString()} chars ·{" "}
                {(editSourceContent.trim()
                  ? editSourceContent.trim().split(/\s+/).length
                  : 0
                ).toLocaleString()}{" "}
                words · ~{Math.ceil(editSourceContent.length / 4).toLocaleString()} tokens
              </span>
              <span
                className={
                  editSourceContent.length > 14000
                    ? "text-amber-500 font-medium"
                    : "text-emerald-500 font-medium"
                }
              >
                {editSourceContent.length > 14000
                  ? "First 14,000 chars sent to AI prompt per turn"
                  : "100% of text fits in AI prompt slice"}
              </span>
            </div>

            <div className="flex-1 min-h-0 p-4 overflow-hidden flex flex-col">
              <textarea
                value={editSourceContent}
                onChange={(e) => setEditSourceContent(e.target.value)}
                readOnly={!onUpdateSource}
                className="w-full flex-1 min-h-[300px] resize-none rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] p-3.5 text-xs sm:text-[13px] leading-relaxed font-sans text-[var(--text-primary)] outline-none focus:border-[var(--border-bright)]"
              />
            </div>

            <div className="px-5 py-3 border-t border-[var(--border-dim)] bg-[var(--bg-elevated)] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    handleConvertTextToFlashcards(
                      editSourceTitle || inspectedSource.title,
                      editSourceContent,
                      inspectedSource.systemTag && inspectedSource.systemTag !== "all"
                        ? inspectedSource.systemTag
                        : "Notebook Sources"
                    );
                    setInspectedSourceId(null);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-bright)] bg-[var(--bg-surface)] hover:border-[var(--color-accent)] text-xs font-medium text-[var(--text-primary)] cursor-pointer"
                >
                  <Layers className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                  Make Flashcards
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const title = editSourceTitle || inspectedSource.title;
                    if (!inspectedSource.selected) onToggleSource(inspectedSource.id);
                    setInspectedSourceId(null);
                    setMobileTab("chat");
                    onSendMessage(
                      `Break down the key points, mechanisms, and exam traps specifically from "${title}".`,
                      undefined,
                      "synthesis"
                    );
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-bright)] bg-[var(--bg-surface)] hover:border-[var(--color-accent)] text-xs font-medium text-[var(--color-accent)] cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Ask Study Buddy
                </button>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setInspectedSourceId(null)}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  Close
                </button>
                {onUpdateSource && (
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateSource(inspectedSource.id, {
                        title: editSourceTitle,
                        content: editSourceContent,
                      });
                      setInspectedSourceId(null);
                    }}
                    className="px-4 py-1.5 rounded-lg bg-[var(--color-accent)] hover:brightness-110 text-white text-xs font-semibold cursor-pointer"
                  >
                    Save Changes
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
