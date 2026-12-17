import React, { useMemo, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  Activity,
  BarChart3,
  BookOpen,
  BookmarkPlus,
  Box,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  Cloud,
  Download,
  FileText,
  FolderKanban,
  Globe,
  Languages,
  Layers,
  Loader2,
  MessageSquare,
  Paperclip,
  Pencil,
  Plus,
  Scale,
  Search,
  Send,
  Sparkles,
  Stethoscope,
  Trash2,
  Volume2,
  X,
} from "lucide-react";
import {
  CloudDrivePicker,
  type CloudAiAction,
  type CloudPickedFile,
  type CloudProviderId,
} from "./CloudDrivePicker";
import type {
  BodySystemId,
  ClinicalCase,
  CourseId,
  CourseResourceKind,
  CourseUpload,
  CustomUWorldBank,
  CustomUWorldQuestion,
  ExamTrack,
  FlashcardDraftInput,
  SpecificTermPeriod,
  TermPeriod,
  UserProfile,
} from "../types";
import {
  COURSE_RESOURCE_KINDS,
  INITIAL_LANGUAGE_PHRASES,
  INITIAL_OSCE_STATIONS,
  getAllCourses,
  getAllTerms,
  getCourseMeta,
  getTermMeta,
} from "../data/seedData";
import {
  extractAnyFile,
  formatBytes,
  getVaultFilePayload,
  saveVaultFilePayload,
  type PageTextChunk,
  type VaultBookmark,
} from "../utils/fileVault";
import { parseClaudeMcqBank } from "../utils/mcqBankParser";
import { FileDropzone } from "./FileDropzone";
import { VisualDocumentViewerModal } from "./VisualDocumentViewerModal";

interface CoursesHubProps {
  profile: UserProfile;
  track: ExamTrack;
  uploads: CourseUpload[];
  cases: ClinicalCase[];
  customUWorldBanks?: CustomUWorldBank[];
  onSaveCustomUWorldBanks?: (banks: CustomUWorldBank[]) => void;
  onOpenMcqBank?: (bankTitle: string, courseId: CourseId) => void;
  onAddUpload: (u: Omit<CourseUpload, "id" | "addedAt">) => void;
  onRenameUpload?: (id: string, newTitle: string) => void;
  onUpdateUpload?: (
    id: string,
    patch: Partial<
      Pick<CourseUpload, "title" | "courseId" | "termPeriod" | "kind" | "caseId" | "content">
    >
  ) => void;
  onDeleteUpload: (id: string, removeEverywhere?: boolean) => void;
  onAddCases: (newCases: ClinicalCase[]) => void;
  onOpenCaseInNotebook: (clinicalCase: ClinicalCase) => void;
  onOpenInAtlas: (payload: {
    id: string;
    title: string;
    text: string;
    systemTag?: BodySystemId;
  }) => void;
  onSaveCardsToRecall: (
    title: string,
    specialty: string,
    cards: FlashcardDraftInput[]
  ) => void;
  onImportCourseUploads?: (uploads: CourseUpload[]) => void;
  onOpenUploadInNotebook?: (upload: CourseUpload) => void;
  onOpenView?: (view: "cases" | "resources_vault" | "study_lab") => void;
  renderCasesTab?: () => React.ReactNode;
  renderLibraryTab?: () => React.ReactNode;
  initialHubTab?: "courses" | "cases" | "library";
}

interface QueuedCourseFile {
  localId: string;
  rawFile?: File;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  title: string;
  content: string;
  fullText?: string;
  numPages?: number;
  bookmarks?: VaultBookmark[];
  pageTexts?: PageTextChunk[];
  kind: CourseResourceKind;
  suggestedCourseId?: CourseId;
  suggestedCaseId?: string;
  assignedCaseId?: string;
  customCaseName?: string;
  customTermPeriod?: string;
  aiSynopsis?: string;
  isDuplicate?: boolean;
  status: "pending" | "extracting" | "ready" | "error";
  progressDone?: number;
  progressTotal?: number;
  error?: string;
}

interface CourseQuizResult {
  mode: "quiz";
  title: string;
  questions: Array<{
    stem: string;
    options: string[];
    correctIndex: number;
    explanation: string;
  }>;
}

interface CourseBriefResult {
  mode: "brief";
  title: string;
  summary: string;
  keyCheckpoints: string[];
  practicalTips: string[];
}

interface OsceTurn {
  role: "student" | "patient";
  text: string;
  translation?: string;
  examinerTip?: string;
  suggestedNextPhrase?: string;
}

const PHRASE_CATEGORIES = [
  "all",
  "Greeting & Rapport",
  "Pain & Symptoms",
  "TB / Respiratory",
  "Exam & Consent",
] as const;

const BADR_ETHICS_CHECKLIST = [
  {
    id: "eth-1",
    title: "Children's Act 38 of 2005 (Consent >= 12 yrs)",
    rule: "Assess sufficient maturity & mental capacity; independent consent allowed for medical treatment, HIV test, and contraception; surgery requires guardian assent + child assent.",
  },
  {
    id: "eth-2",
    title: "HPCSA Confidentiality & Exceptions",
    rule: "Protect privacy (including HIV/STI status) unless explicit consent, statutory Notifiable Medical Condition, imminent harm to an identifiable third party, or court order.",
  },
  {
    id: "eth-3",
    title: "Capacity & Refusal of Treatment",
    rule: "4 pillars: Understand, Retain, Weigh risks/benefits, Communicate choice. A capacitated adult may refuse even life-saving care once fully informed.",
  },
];

export const CoursesHub: React.FC<CoursesHubProps> = ({
  profile,
  track,
  uploads,
  cases,
  customUWorldBanks = [],
  onSaveCustomUWorldBanks,
  onOpenMcqBank,
  onAddUpload,
  onRenameUpload,
  onUpdateUpload,
  onDeleteUpload,
  onAddCases,
  onOpenCaseInNotebook,
  onOpenInAtlas,
  onSaveCardsToRecall,
  onImportCourseUploads,
  onOpenUploadInNotebook,
  onOpenView,
  renderCasesTab,
  renderLibraryTab,
  initialHubTab = "courses",
}) => {
  const [hubTab, setHubTab] = useState<"courses" | "cases" | "library">(initialHubTab);
  const [activeCourse, setActiveCourse] = useState<CourseId>("biomedical");
  const [termFilter, setTermFilter] = useState<TermPeriod>("all");
  const [kindFilter, setKindFilter] = useState<CourseResourceKind | "all">(
    "all"
  );
  const [caseFilter, setCaseFilter] = useState<string>("all");
  const [deselectedIds, setDeselectedIds] = useState<Record<string, boolean>>(
    {}
  );
  const [editingUploadId, setEditingUploadId] = useState<string | null>(null);
  const [editingUploadTitle, setEditingUploadTitle] = useState("");
  const [editingUploadCourse, setEditingUploadCourse] = useState<CourseId>("biomedical");
  const [editingUploadTerm, setEditingUploadTerm] = useState<SpecificTermPeriod>("Sem 5");
  const [editingUploadKind, setEditingUploadKind] = useState<CourseResourceKind>("lecture_notes");
  const [editingUploadCaseId, setEditingUploadCaseId] = useState<string>("");
  const [confirmingDeleteId, setConfirmingDeleteId] = useState<string | null>(null);
  const [courseSearch, setCourseSearch] = useState("");
  const [visualUpload, setVisualUpload] = useState<CourseUpload | null>(null);

  // Upload form & Cloud Picker
  const uploadFormRef = React.useRef<HTMLFormElement | null>(null);
  const mcqFileInputRef = React.useRef<HTMLInputElement | null>(null);
  const [showUploadBox, setShowUploadBox] = useState(false);
  const [showCloudPicker, setShowCloudPicker] = useState(false);
  const [cloudProviderDefault, setCloudProviderDefault] = useState<CloudProviderId>("google_drive");
  const [upCourse, setUpCourse] = useState<CourseId>("biomedical");
  const [upTitle, setUpTitle] = useState("");
  const [upKind, setUpKind] = useState<CourseResourceKind>("lecture_notes");
  const [upTerm, setUpTerm] = useState<string>("Sem 5");
  const [upCaseId, setUpCaseId] = useState<string>("");
  const [upContent, setUpContent] = useState("");
  const [queuedFiles, setQueuedFiles] = useState<QueuedCourseFile[]>([]);
  const [fileReading, setFileReading] = useState(false);
  const [smartOrganizingQueue, setSmartOrganizingQueue] = useState(false);

  // Inline Case Folder Creation on Upload (Zero body systems!)
  const [isCreatingNewCase, setIsCreatingNewCase] = useState(false);
  const [newCaseTitle, setNewCaseTitle] = useState("");
  const [newCaseBlockWeek, setNewCaseBlockWeek] = useState("Week 1");

  // Inline Case Folder Creation when Editing Upload
  const [editingIsCreatingCase, setEditingIsCreatingCase] = useState(false);
  const [editingNewCaseTitle, setEditingNewCaseTitle] = useState("");

  // Course Studio AI (Quiz / Brief / Flashcards / Sort Into Cases)
  const [studioLoading, setStudioLoading] = useState(false);
  const [sortingCases, setSortingCases] = useState(false);
  const [sortToast, setSortToast] = useState<string | null>(null);
  const [lastImportedBankTitle, setLastImportedBankTitle] = useState<string | null>(null);
  const [studioResult, setStudioResult] = useState<
    CourseQuizResult | CourseBriefResult | null
  >(null);
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [studioActionMsg, setStudioActionMsg] = useState<string | null>(null);
  const [studioError, setStudioError] = useState<string | null>(null);

  // IHS Biostatistics & Journal Club Evidence Appraisal State
  const [biostatTab, setBiostatTab] = useState<"screening" | "rct" | "fagan">("screening");
  const [tp, setTp] = useState(85);
  const [fp, setFp] = useState(15);
  const [fn, setFn] = useState(10);
  const [tn, setTn] = useState(890);

  // RCT Therapy Calculator (Control vs Experimental)
  const [ctrlEvents, setCtrlEvents] = useState(40);
  const [ctrlTotal, setCtrlTotal] = useState(200);
  const [expEvents, setExpEvents] = useState(24);
  const [expTotal, setExpTotal] = useState(200);

  // Fagan Nomogram Post-Test Probability
  const [faganPreProbPct, setFaganPreProbPct] = useState(20);
  const [faganLr, setFaganLr] = useState(5.2);

  // OSCE Checklist State (BaDR Clinical / Family / Core)
  const [selectedStationId, setSelectedStationId] = useState(
    INITIAL_OSCE_STATIONS[0].id
  );
  const [checkedSteps, setCheckedSteps] = useState<Record<string, boolean>>({});

  // Language Phrase Filter (isiXhosa / Afrikaans)
  const [phraseSearch, setPhraseSearch] = useState("");
  const [phraseCat, setPhraseCat] = useState<string>("all");

  // Simulated Patient / Examiner Chat
  const [osceHistory, setOsceHistory] = useState<OsceTurn[]>([]);
  const [osceInput, setOsceInput] = useState("");
  const [osceLoading, setOsceLoading] = useState(false);

  const courseMeta = getCourseMeta(activeCourse, profile);

  const allUploadsForCourse = useMemo(
    () => uploads.filter((u) => u.courseId === activeCourse),
    [uploads, activeCourse]
  );

  const distinctCourseTerms = useMemo(() => {
    const termSet = new Set<string>();
    allUploadsForCourse.forEach((u) => {
      if (u.termPeriod && u.termPeriod.trim()) {
        termSet.add(u.termPeriod.trim());
      }
    });
    cases.forEach((c) => {
      if ((!c.courseId || c.courseId === activeCourse) && c.termPeriod && c.termPeriod.trim()) {
        termSet.add(c.termPeriod.trim());
      }
    });
    if (termFilter !== "all" && termFilter.trim()) {
      termSet.add(termFilter.trim());
    }
    if (termSet.size === 0) {
      termSet.add("Sem 5");
      termSet.add("Sem 6");
    }
    return Array.from(termSet);
  }, [allUploadsForCourse, cases, activeCourse, termFilter]);

  const courseUploads = useMemo(() => {
    const q = courseSearch.trim().toLowerCase();
    return allUploadsForCourse.filter((u) => {
      const uTerm = (u.termPeriod || "Sem 5").toLowerCase();
      const uKind = u.kind || "lecture_notes";
      if (termFilter !== "all" && uTerm !== termFilter.toLowerCase()) return false;
      if (kindFilter !== "all" && uKind !== kindFilter) return false;
      if (caseFilter === "__general__" && u.caseId) return false;
      if (caseFilter !== "all" && caseFilter !== "__general__" && u.caseId !== caseFilter) {
        return false;
      }
      if (
        q &&
        !u.title.toLowerCase().includes(q) &&
        !u.content.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [allUploadsForCourse, termFilter, kindFilter, caseFilter, courseSearch]);

  const activeCourseUploads = useMemo(
    () => courseUploads.filter((u) => !deselectedIds[u.id]),
    [courseUploads, deselectedIds]
  );

  const courseCases = useMemo(() => {
    const targetNorm = termFilter.toLowerCase();
    const targetShort =
      termFilter !== "all" ? getTermMeta(termFilter, profile).short.toLowerCase() : "";
    return cases.filter((c) => {
      if (c.courseId !== activeCourse) return false;
      if (termFilter !== "all" && c.termPeriod) {
        const cTerm = c.termPeriod.toLowerCase();
        const cShort = getTermMeta(c.termPeriod, profile).short.toLowerCase();
        if (cTerm !== targetNorm && cShort !== targetShort) {
          return false;
        }
      }
      return true;
    });
  }, [cases, activeCourse, termFilter, profile]);

  const courseMcqBanks = useMemo(
    () => customUWorldBanks.filter((b) => b.courseId === activeCourse),
    [customUWorldBanks, activeCourse]
  );

  const unassignedMcqBanks = useMemo(
    () => customUWorldBanks.filter((b) => !b.courseId),
    [customUWorldBanks]
  );

  // Epi & Journal Club Evidence metrics
  const epiStats = useMemo(() => {
    const sens = tp + fn > 0 ? (tp / (tp + fn)) * 100 : 0;
    const spec = tn + fp > 0 ? (tn / (tn + fp)) * 100 : 0;
    const ppv = tp + fp > 0 ? (tp / (tp + fp)) * 100 : 0;
    const npv = tn + fn > 0 ? (tn / (tn + fn)) * 100 : 0;
    const total = tp + fp + fn + tn;
    const prev = total > 0 ? ((tp + fn) / total) * 100 : 0;
    const lrPos = 100 - spec > 0 ? sens / (100 - spec) : 0;
    const lrNeg = spec > 0 ? (100 - sens) / spec : 0;
    const oddsRatio = fp * fn > 0 ? (tp * tn) / (fp * fn) : 0;
    return { sens, spec, ppv, npv, prev, lrPos, lrNeg, oddsRatio };
  }, [tp, fp, fn, tn]);

  const rctStats = useMemo(() => {
    const safeCtrlTotal = Math.max(1, ctrlTotal);
    const safeExpTotal = Math.max(1, expTotal);
    const cer = Math.min(1, Math.max(0, ctrlEvents / safeCtrlTotal));
    const eer = Math.min(1, Math.max(0, expEvents / safeExpTotal));
    const diff = cer - eer;
    const rr = cer > 0 ? eer / cer : 0;
    const rrr = cer > 0 ? (diff / cer) * 100 : 0;
    const absDiffPct = Math.abs(diff) * 100;
    const isBenefit = diff > 0.0001;
    const isHarm = diff < -0.0001;
    const nntOrNnh = absDiffPct > 0.01 ? Math.ceil(100 / absDiffPct) : null;
    return {
      cerPct: cer * 100,
      eerPct: eer * 100,
      rr,
      rrrPct: rrr,
      absDiffPct,
      isBenefit,
      isHarm,
      nntOrNnh,
    };
  }, [ctrlEvents, ctrlTotal, expEvents, expTotal]);

  const faganStats = useMemo(() => {
    const p = Math.min(0.99, Math.max(0.01, faganPreProbPct / 100));
    const preOdds = p / (1 - p);
    const postOdds = preOdds * Math.max(0.01, faganLr);
    const postProbPct = (postOdds / (1 + postOdds)) * 100;
    const shiftPct = postProbPct - faganPreProbPct;
    return { preOdds, postOdds, postProbPct, shiftPct };
  }, [faganPreProbPct, faganLr]);

  const filteredPhrases = useMemo(() => {
    if (activeCourse !== "badr_isixhosa" && activeCourse !== "badr_afrikaans") {
      return [];
    }
    const targetLang =
      activeCourse === "badr_isixhosa" ? "isixhosa" : "afrikaans";
    return INITIAL_LANGUAGE_PHRASES.filter((p) => {
      if (p.language !== targetLang) return false;
      if (phraseCat !== "all" && p.category !== phraseCat) return false;
      if (!phraseSearch.trim()) return true;
      const q = phraseSearch.toLowerCase();
      return (
        p.phrase.toLowerCase().includes(q) ||
        p.english.toLowerCase().includes(q)
      );
    });
  }, [activeCourse, phraseCat, phraseSearch]);

  const visibleStations = useMemo(() => {
    if (activeCourse === "badr_family") {
      return INITIAL_OSCE_STATIONS.filter((s) => s.courseId === "badr_family");
    }
    if (activeCourse === "badr_clinical") {
      return INITIAL_OSCE_STATIONS.filter(
        (s) => s.courseId === "badr_clinical"
      );
    }
    return INITIAL_OSCE_STATIONS;
  }, [activeCourse]);

  const activeStation =
    visibleStations.find((s) => s.id === selectedStationId) ||
    visibleStations[0];

  const handleCourseChange = (cid: CourseId) => {
    setActiveCourse(cid);
    setUpCourse(cid);
    setUpCaseId("");
    setKindFilter("all");
    setCaseFilter("all");
    setStudioResult(null);
    setStudioError(null);
    setOsceHistory([]);
    setPhraseCat("all");
    setPhraseSearch("");
    setSortToast(null);
    const firstStation = INITIAL_OSCE_STATIONS.find((s) => s.courseId === cid);
    if (firstStation) setSelectedStationId(firstStation.id);
  };

  const handleToggleSelectUpload = (id: string) => {
    setDeselectedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const guessKindFromName = (name: string, fallbackKind: CourseResourceKind): CourseResourceKind => {
    const low = name.toLowerCase();
    if (
      /\.(html|htm|json)$/i.test(low) ||
      low.includes("mcq") ||
      low.includes("qbank") ||
      low.includes("q-bank") ||
      low.includes("question bank")
    ) {
      return "mcq_bank";
    }
    if (low.includes("objective") || /\blo[s]?\b/.test(low)) return "learning_objectives";
    if (low.includes("case") || low.includes("pbl") || low.includes("tutorial")) return "case_notes";
    if (
      low.includes("guideline") ||
      low.includes("stg") ||
      low.includes("past") ||
      low.includes("paper") ||
      low.includes("exam")
    ) {
      return "resource";
    }
    return fallbackKind;
  };

  const handleCourseFilesSelected = async (files: File[]) => {
    if (files.length === 0) return;
    setStudioError(null);
    setFileReading(true);

    const baseId = Date.now();
    const initialEntries: QueuedCourseFile[] = files.map((file, idx) => {
      const isDuplicate = uploads.some(
        (u) =>
          (u.fileName && u.fileName.toLowerCase() === file.name.toLowerCase() && u.sizeBytes === file.size) ||
          u.title.toLowerCase().trim() === file.name.replace(/\.[^/.]+$/, "").toLowerCase().trim()
      );
      return {
        localId: `qf-${baseId}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        rawFile: file,
        fileName: file.name,
        mimeType: file.type || "application/octet-stream",
        sizeBytes: file.size,
        title: file.name.replace(/\.[^/.]+$/, "") || file.name,
        content: "",
        kind: guessKindFromName(file.name, upKind),
        isDuplicate,
        status: "pending",
      };
    });

    setQueuedFiles((prev) => [...prev, ...initialEntries]);

    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const entry = initialEntries[i];
        setQueuedFiles((prev) =>
          prev.map((q) =>
            q.localId === entry.localId ? { ...q, status: "extracting" } : q
          )
        );

        try {
          const parsed = await extractAnyFile(file, {
            maxPdfPages: 2500,
            onProgress: (done, total) => {
              setQueuedFiles((prev) =>
                prev.map((q) =>
                  q.localId === entry.localId
                    ? { ...q, progressDone: done, progressTotal: total }
                    : q
                )
              );
            },
          });
          const extractedText = (parsed.fullText || parsed.previewText || "").slice(0, 40000);
          setQueuedFiles((prev) =>
            prev.map((q) =>
              q.localId === entry.localId
                ? {
                    ...q,
                    title: parsed.title || q.title,
                    mimeType: parsed.mimeType || q.mimeType,
                    content: extractedText,
                    fullText: parsed.fullText,
                    numPages: parsed.numPages,
                    bookmarks: parsed.bookmarks,
                    pageTexts: parsed.pageTexts,
                    status: "ready",
                    progressDone: parsed.numPages || q.progressTotal || 1,
                    progressTotal: parsed.numPages || q.progressTotal || 1,
                  }
                : q
            )
          );
        } catch (fileErr) {
          setQueuedFiles((prev) =>
            prev.map((q) =>
              q.localId === entry.localId
                ? {
                    ...q,
                    status: "error",
                    error:
                      fileErr instanceof Error
                        ? fileErr.message
                        : "Failed to extract text.",
                  }
                : q
            )
          );
        }
      }
    } finally {
      setFileReading(false);
    }
  };

  const handleSmartOrganizeQueued = async () => {
    const ready = queuedFiles.filter((q) => q.status === "ready");
    if (ready.length === 0 || !navigator.onLine) return;
    setSmartOrganizingQueue(true);
    try {
      const courseDefs = allCourses.map((c) => ({
        id: c.id,
        title: c.title,
        shortTitle: c.shortTitle,
      }));
      const caseDefs = cases.slice(0, 40).map((c) => ({ id: c.id, title: c.title }));

      for (const item of ready) {
        const resp = await fetch("/api/ai/classify-upload", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            fileName: item.fileName,
            sampleText: item.content.slice(0, 4500),
            outlineTitles: (item.bookmarks || []).slice(0, 20).map((b) => b.title),
            courses: courseDefs,
            cases: caseDefs,
          }),
        });
        if (!resp.ok) continue;
        const data = await resp.json();
        setQueuedFiles((prev) =>
          prev.map((q) =>
            q.localId === item.localId
              ? {
                  ...q,
                  title: data.cleanTitle?.trim() || q.title,
                  kind: (["lecture_notes", "learning_objectives", "resource", "case_notes"].includes(
                    data.suggestedKind
                  )
                    ? data.suggestedKind
                    : q.kind) as CourseResourceKind,
                  suggestedCourseId: data.suggestedCourseId || undefined,
                  suggestedCaseId: data.suggestedCaseId || undefined,
                  aiSynopsis: data.synopsis || undefined,
                }
              : q
          )
        );
      }
      setSortToast("Smart Ingest tagged your queued files!");
    } catch {
      setStudioError("Could not auto-tag queued files.");
    } finally {
      setSmartOrganizingQueue(false);
    }
  };

  const handleDownloadCourseUpload = async (u: CourseUpload) => {
    if (u.vaultId) {
      const payload = await getVaultFilePayload(u.vaultId);
      if (payload?.blob) {
        const url = URL.createObjectURL(payload.blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = u.fileName || `${u.title}.pdf`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
        return;
      }
    }
    const blob = new Blob([u.content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${u.title.replace(/[^a-zA-Z0-9 _-]/g, "").slice(0, 40) || "notes"}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
  };

  const findExplicitCaseMatch = (
    uploadTitle: string,
    courseId: CourseId,
    pool: ClinicalCase[]
  ): string | undefined => {
    const lowerTitle = (uploadTitle || "").trim().toLowerCase();
    if (!lowerTitle) return undefined;
    const caseNumMatch = lowerTitle.match(/\bcase\s*#?\s*0*(\d+)\b/i);
    if (caseNumMatch) {
      const num = caseNumMatch[1];
      const numRegex = new RegExp(`\\bcase\\s*#?\\s*0*${num}\\b`, "i");
      const numMatched =
        pool.find((c) => (!c.courseId || c.courseId === courseId) && numRegex.test(c.title)) ||
        pool.find((c) => numRegex.test(c.title));
      if (numMatched) return numMatched.id;
    }
    const exactMatch = pool.find((c) => {
      const cTitle = c.title.trim().toLowerCase();
      return (
        cTitle.length >= 6 &&
        (!c.courseId || c.courseId === courseId) &&
        (lowerTitle.includes(cTitle) || (cTitle.includes(lowerTitle) && lowerTitle.length >= 6))
      );
    });
    return exactMatch?.id;
  };

  const handleCourseMcqImport = async (files: FileList | null) => {
    if (!files || files.length === 0 || !onSaveCustomUWorldBanks) return;
    setStudioError(null);
    let totalImported = 0;
    let firstBankTitle: string | null = null;
    const updated = [...customUWorldBanks];
    const targetTerm = termFilter !== "all" ? termFilter : upTerm;

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const text = await file.text();
      const parsed = parseClaudeMcqBank(text, file.name);
      if (parsed.questions.length > 0) {
        const bankQuestions: CustomUWorldQuestion[] = parsed.questions.map((q) => ({
          id: q.id,
          system: parsed.system,
          vignette: q.vignette,
          question: q.question,
          options: q.options,
          explanation: q.explanation,
          educationalObjective: q.educationalObjective,
        }));
        const nextBank: CustomUWorldBank = {
          title: parsed.title,
          system: parsed.system,
          courseId: activeCourse,
          termPeriod: targetTerm,
          createdAt: Date.now(),
          questions: bankQuestions,
        };
        const idx = updated.findIndex((b) => b.title === parsed.title);
        if (idx >= 0) updated[idx] = nextBank;
        else updated.unshift(nextBank);
        if (!firstBankTitle) firstBankTitle = parsed.title;
        totalImported += bankQuestions.length;
      }
    }

    if (totalImported > 0) {
      onSaveCustomUWorldBanks(updated);
      setLastImportedBankTitle(firstBankTitle);
      setSortToast(
        `Imported ${totalImported} MCQs into ${courseMeta.shortTitle} Q-Bank!`
      );
    } else {
      setStudioError("No multiple-choice questions found in that file (.html, .txt, .json, or .md).");
    }
    if (mcqFileInputRef.current) mcqFileInputRef.current.value = "";
  };

  const handleSaveUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    setStudioError(null);
    const readyQueued = queuedFiles.filter(
      (q) => q.status === "ready" && q.title.trim() && q.content.trim()
    );

    const newCasesToCreate: ClinicalCase[] = [];
    const customCaseMap = new Map<string, string>();
    const updatedBanks = [...customUWorldBanks];
    let importedMcqQuestions = 0;
    let firstImportedBank: string | null = null;

    const tryImportMcqPayload = (
      rawText: string,
      fileNameOrTitle: string,
      courseId: CourseId,
      termPeriod: string
    ): number => {
      if (!onSaveCustomUWorldBanks || !rawText.trim()) return 0;
      const parsed = parseClaudeMcqBank(rawText, fileNameOrTitle);
      if (parsed.questions.length === 0) return 0;
      const bankTitle = parsed.title || fileNameOrTitle;
      const nextBank: CustomUWorldBank = {
        title: bankTitle,
        system: parsed.system || getCourseMeta(courseId, profile).shortTitle,
        courseId,
        termPeriod,
        createdAt: Date.now(),
        questions: parsed.questions.map((q) => ({
          id: q.id,
          system: parsed.system || getCourseMeta(courseId, profile).shortTitle,
          vignette: q.vignette,
          question: q.question,
          options: q.options,
          explanation: q.explanation,
          educationalObjective: q.educationalObjective,
        })),
      };
      const idx = updatedBanks.findIndex((b) => b.title === nextBank.title);
      if (idx >= 0) updatedBanks[idx] = nextBank;
      else updatedBanks.unshift(nextBank);
      if (!firstImportedBank) firstImportedBank = nextBank.title;
      importedMcqQuestions += parsed.questions.length;
      return parsed.questions.length;
    };

    const createCaseFolderHelper = (
      caseTitle: string,
      courseId: CourseId,
      weekOverride?: string,
      termOverride?: string
    ): ClinicalCase => {
      const cleanTitle = caseTitle.trim();
      const newId = `case-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      return {
        id: newId,
        title: cleanTitle,
        blockWeek: weekOverride || "Week 1",
        systemTag: "cardiovascular",
        courseId,
        termPeriod: termOverride || upTerm || "Sem 5",
        priority: "high",
        patientVignette: `Case notes and clinical summary for ${cleanTitle}. Dedicated case folder created from course uploads.`,
        learningObjectives: [
          {
            id: `lo-${Date.now()}-1`,
            text: `Master pathophysiology, clinical presentation, and diagnostic workup for ${cleanTitle}`,
            mastered: false,
          },
          {
            id: `lo-${Date.now()}-2`,
            text: `Formulate evidence-based management plan and SA STG/EML guidelines for ${cleanTitle}`,
            mastered: false,
          },
        ],
        slideSummaries: [`Uploaded notes & lecture materials compiled for ${cleanTitle}`],
        teachingPlan: `1. Review uploaded lecture notes.\n2. Synthesize key learning objectives.\n3. Complete case vignettes and recall drills.`,
        examPrepStrategy: `High-yield topic for ${getCourseMeta(courseId, profile).shortTitle} semester exams and OSCE evaluations.`,
        ambossPearls: [
          `Structure clinical differential diagnosis logically for ${cleanTitle}.`,
          `Pay attention to South African epidemiology and primary care referral triggers.`,
        ],
        uctContext: `${getCourseMeta(courseId, profile).title} · Dedicated Case Folder`,
        createdAt: Date.now(),
      };
    };

    let batchNewCaseId: string | undefined;
    if (isCreatingNewCase && newCaseTitle.trim()) {
      const batchCase = createCaseFolderHelper(
        newCaseTitle,
        upCourse,
        newCaseBlockWeek,
        upTerm
      );
      newCasesToCreate.push(batchCase);
      batchNewCaseId = batchCase.id;
    }

    const effectiveSelectedCaseId =
      upCaseId && upCaseId !== "__new__" ? upCaseId : "";

    // Allow creating a new empty case folder immediately and staying inside it to upload files
    if (
      readyQueued.length === 0 &&
      !upTitle.trim() &&
      !upContent.trim() &&
      newCasesToCreate.length > 0
    ) {
      onAddCases(newCasesToCreate);
      setUpCaseId(newCasesToCreate[0].id);
      setCaseFilter("all");
      setIsCreatingNewCase(false);
      setNewCaseTitle("");
      setLastImportedBankTitle(null);
      setSortToast(
        `Created Case Folder "${newCasesToCreate[0].title}" — drop notes or MCQ banks below!`
      );
      return;
    }

    if (readyQueued.length > 0) {
      for (const item of readyQueued) {
        const targetCourse = item.suggestedCourseId || upCourse;
        const targetTerm = item.customTermPeriod || upTerm;
        let targetCaseId: string | undefined;

        if (item.assignedCaseId === "__custom_new__" && item.customCaseName?.trim()) {
          const cName = item.customCaseName.trim();
          if (customCaseMap.has(cName)) {
            targetCaseId = customCaseMap.get(cName);
          } else {
            const indCase = createCaseFolderHelper(
              cName,
              targetCourse,
              undefined,
              targetTerm
            );
            newCasesToCreate.push(indCase);
            customCaseMap.set(cName, indCase.id);
            targetCaseId = indCase.id;
          }
        } else if (item.assignedCaseId === "__batch_new__" && batchNewCaseId) {
          targetCaseId = batchNewCaseId;
        } else if (item.assignedCaseId !== undefined) {
          targetCaseId = item.assignedCaseId || undefined;
        } else if (batchNewCaseId) {
          targetCaseId = batchNewCaseId;
        } else if (effectiveSelectedCaseId) {
          targetCaseId = effectiveSelectedCaseId;
        } else {
          targetCaseId =
            item.suggestedCaseId ||
            findExplicitCaseMatch(item.title, targetCourse, [...cases, ...newCasesToCreate]);
        }

        const isMcqCandidate =
          item.kind === "mcq_bank" ||
          upKind === "mcq_bank" ||
          /\.(html|htm|json)$/i.test(item.fileName);
        if (isMcqCandidate) {
          const rawForMcq = item.rawFile
            ? await item.rawFile.text().catch(() => item.fullText || item.content)
            : item.fullText || item.content;
          tryImportMcqPayload(rawForMcq, item.fileName || item.title, targetCourse, targetTerm);
        }

        let vaultId: string | undefined;
        if (item.rawFile) {
          const candidateId = `cu-v-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
          const saved = await saveVaultFilePayload(
            candidateId,
            item.rawFile,
            item.fullText || item.content,
            item.pageTexts
          );
          if (saved) vaultId = candidateId;
        }

        onAddUpload({
          courseId: targetCourse,
          kind: item.kind,
          termPeriod: targetTerm,
          caseId: targetCaseId,
          title: item.title.trim(),
          content: item.content.trim().slice(0, vaultId ? 6000 : 24000),
          vaultId,
          fileName: item.fileName,
          mimeType: item.mimeType,
          sizeBytes: item.sizeBytes,
          numPages: item.numPages,
          bookmarks: item.bookmarks?.slice(0, 120),
        });
      }

      if (upTitle.trim() && upContent.trim()) {
        const singleCaseId = batchNewCaseId || effectiveSelectedCaseId || undefined;
        if (upKind === "mcq_bank") {
          tryImportMcqPayload(upContent, upTitle.trim(), upCourse, upTerm);
        }
        onAddUpload({
          courseId: upCourse,
          kind: upKind,
          termPeriod: upTerm,
          caseId: singleCaseId,
          title: upTitle.trim(),
          content: upContent.trim().slice(0, 40000),
        });
      }

      if (importedMcqQuestions > 0 && onSaveCustomUWorldBanks) {
        onSaveCustomUWorldBanks(updatedBanks);
        setLastImportedBankTitle(firstImportedBank);
      } else {
        setLastImportedBankTitle(null);
      }

      if (newCasesToCreate.length > 0) {
        onAddCases(newCasesToCreate);
        setUpCaseId(newCasesToCreate[0].id);
        setCaseFilter("all");
        setSortToast(
          importedMcqQuestions > 0
            ? `Created "${newCasesToCreate[0].title}" & imported ${importedMcqQuestions} MCQs + ${readyQueued.length} file(s)!`
            : `Created Case Folder "${newCasesToCreate[0].title}" & saved ${readyQueued.length} file(s)!`
        );
      } else {
        setSortToast(
          importedMcqQuestions > 0
            ? `Saved ${readyQueued.length} file(s) & imported ${importedMcqQuestions} MCQs to Practice Q-Bank!`
            : `Saved ${readyQueued.length} file(s) to ${getCourseMeta(upCourse, profile).shortTitle}!`
        );
      }

      setQueuedFiles((prev) => prev.filter((q) => q.status !== "ready"));
      setUpTitle("");
      setUpContent("");
      setIsCreatingNewCase(false);
      setNewCaseTitle("");
      if (queuedFiles.every((q) => q.status === "ready")) {
        setShowUploadBox(false);
      }
      return;
    }

    if (!upTitle.trim() || !upContent.trim()) return;

    const singleCaseId =
      batchNewCaseId ||
      effectiveSelectedCaseId ||
      findExplicitCaseMatch(upTitle, upCourse, [...cases, ...newCasesToCreate]);

    if (upKind === "mcq_bank") {
      tryImportMcqPayload(upContent, upTitle.trim(), upCourse, upTerm);
      if (importedMcqQuestions > 0 && onSaveCustomUWorldBanks) {
        onSaveCustomUWorldBanks(updatedBanks);
        setLastImportedBankTitle(firstImportedBank);
      }
    } else {
      setLastImportedBankTitle(null);
    }

    if (newCasesToCreate.length > 0) {
      onAddCases(newCasesToCreate);
      setUpCaseId(newCasesToCreate[0].id);
      setCaseFilter("all");
      setSortToast(
        importedMcqQuestions > 0
          ? `Created "${newCasesToCreate[0].title}" & imported ${importedMcqQuestions} MCQs!`
          : `Created Case Folder "${newCasesToCreate[0].title}" & saved notes!`
      );
    } else if (importedMcqQuestions > 0) {
      setSortToast(`Imported ${importedMcqQuestions} MCQs into Practice Q-Bank!`);
    }

    onAddUpload({
      courseId: upCourse,
      kind: upKind,
      termPeriod: upTerm,
      caseId: singleCaseId,
      title: upTitle.trim(),
      content: upContent.trim().slice(0, 40000),
    });
    setUpTitle("");
    setUpContent("");
    setIsCreatingNewCase(false);
    setNewCaseTitle("");
    setShowUploadBox(false);
  };

  const handleRunCourseStudio = async (
    mode: "quiz" | "brief",
    overrideText?: string
  ) => {
    setStudioLoading(true);
    setStudioError(null);
    setQuizAnswers({});
    const notesText =
      overrideText ||
      activeCourseUploads
        .map(
          (u) =>
            `### ${u.title} [${u.kind || "notes"} · ${u.termPeriod || "term1"}]\n${u.content}`
        )
        .join("\n\n");

    try {
      const resp = await fetch("/api/ai/course-studio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          courseId: activeCourse,
          courseTitle: courseMeta.title,
          termPeriod: termFilter,
          notesText:
            notesText || `${courseMeta.title}: ${courseMeta.subtitle}`,
          mode,
          profile,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || "Unable to run course AI.");
      setStudioResult(data);
    } catch (err) {
      setStudioError(
        err instanceof Error ? err.message : "Failed to generate course module."
      );
    } finally {
      setStudioLoading(false);
    }
  };

  const handleSendCourseToRecall = async (overrideText?: string) => {
    setStudioLoading(true);
    setStudioError(null);
    const notesText =
      overrideText ||
      activeCourseUploads.map((u) => `${u.title}\n${u.content}`).join("\n\n");
    try {
      const resp = await fetch("/api/ai/flashcards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topicOrNotes:
            notesText || `${courseMeta.title}: ${courseMeta.subtitle}`,
          track,
          count: 5,
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !Array.isArray(data.cards)) {
        throw new Error(data?.error || "Unable to generate flashcards from course notes.");
      }
      onSaveCardsToRecall(
        data.deckTitle || `${courseMeta.shortTitle} Recall`,
        courseMeta.shortTitle,
        data.cards
      );
    } catch (err) {
      setStudioError(
        err instanceof Error ? err.message : "Unable to generate flashcards right now."
      );
    } finally {
      setStudioLoading(false);
    }
  };

  const handleSortCourseIntoCases = async (overrideUploads?: Array<{ title: string; content: string; kind?: string; termPeriod?: SpecificTermPeriod }>) => {
    const sourceItems =
      overrideUploads && overrideUploads.length > 0
        ? overrideUploads
        : activeCourseUploads;
    if (sourceItems.length === 0) {
      setStudioError(
        `Select or upload lecture notes or LOs in ${courseMeta.shortTitle} first.`
      );
      return;
    }
    setSortingCases(true);
    setStudioError(null);
    setSortToast(null);

    const slidesText = sourceItems
      .filter((u) => (u.kind || "lecture_notes") !== "learning_objectives")
      .map((u) => `=== ${u.title} ===\n${u.content}`)
      .join("\n\n");
    const objectivesText = sourceItems
      .filter((u) => u.kind === "learning_objectives")
      .map((u) => `=== ${u.title} ===\n${u.content}`)
      .join("\n\n");

    const fallbackAll = sourceItems
      .map((u) => `=== ${u.title} ===\n${u.content}`)
      .join("\n\n");

    const assignedTerm: SpecificTermPeriod =
      termFilter === "all"
        ? sourceItems[0]?.termPeriod || "term1"
        : termFilter;

    try {
      const resp = await fetch("/api/ai/sort-cases", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slidesText: (slidesText || fallbackAll).slice(0, 14000),
          objectivesText: objectivesText.slice(0, 8000),
          track,
          courseId: activeCourse,
          termPeriod: assignedTerm,
          profile,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || "Failed to sort cases.");

      const now = Date.now();
      const validSystems = new Set([
        "cardiovascular",
        "respiratory",
        "nervous",
        "digestive",
        "renal",
        "skeletal",
        "muscular",
        "lymphatic",
        "integumentary",
      ]);

      const formatted: ClinicalCase[] = (data.cases || []).map(
        (
          raw: {
            title: string;
            blockWeek: string;
            systemTag: string;
            priority: string;
            patientVignette: string;
            learningObjectives: string[];
            slideSummaries: string[];
            teachingPlan: string;
            examPrepStrategy: string;
            ambossPearls: string[];
            uctContext: string;
          },
          idx: number
        ) => ({
          id: `case-cu-${now}-${idx}`,
          title: raw.title,
          blockWeek: `${courseMeta.shortTitle} · ${getTermMeta(assignedTerm, profile).short}`,
          systemTag: validSystems.has(raw.systemTag)
            ? (raw.systemTag as Exclude<BodySystemId, "all">)
            : "cardiovascular",
          courseId: activeCourse,
          termPeriod: assignedTerm,
          priority:
            raw.priority === "high" ||
            raw.priority === "medium" ||
            raw.priority === "standard"
              ? raw.priority
              : "high",
          patientVignette: raw.patientVignette,
          learningObjectives: (raw.learningObjectives || []).map((t, oi) => ({
            id: `obj-cu-${now}-${idx}-${oi}`,
            text: t,
            mastered: false,
          })),
          slideSummaries: raw.slideSummaries || [],
          teachingPlan: raw.teachingPlan || "",
          examPrepStrategy: raw.examPrepStrategy || "",
          ambossPearls: raw.ambossPearls || [],
          uctContext: raw.uctContext || "",
          createdAt: now + idx,
        })
      );

      if (formatted.length > 0) {
        onAddCases(formatted);
        setSortToast(
          `Sorted ${formatted.length} ${courseMeta.shortTitle} cases into ${getTermMeta(assignedTerm, profile).short} & Cases Bank!`
        );
      }
    } catch (err) {
      setStudioError(
        err instanceof Error ? err.message : "Could not sort course materials."
      );
    } finally {
      setSortingCases(false);
    }
  };

  const handleSendOsceMessage = async (
    e?: React.FormEvent,
    presetMsg?: string
  ) => {
    e?.preventDefault();
    const msg = (presetMsg ?? osceInput).trim();
    if (!msg || osceLoading) return;

    const nextHistory: OsceTurn[] = [
      ...osceHistory,
      { role: "student", text: msg },
    ];
    setOsceHistory(nextHistory);
    if (!presetMsg) setOsceInput("");
    setOsceLoading(true);

    try {
      const resp = await fetch("/api/ai/badr-osce", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          courseId: activeCourse,
          stationTitle:
            activeCourse === "badr_isixhosa"
              ? "Clinical isiXhosa Consultation (UCT BaDR)"
              : activeCourse === "badr_afrikaans"
              ? "Clinical Afrikaans Consultation (UCT BaDR)"
              : activeCourse === "ihs"
              ? "IHS District Health & Epidemiology Viva"
              : activeCourse === "badr_core"
              ? "BaDR Bioethics, HPCSA & Professionalism Viva"
              : activeStation?.title || courseMeta.title,
          studentMessage: msg,
          history: nextHistory.map((h) => ({
            role: h.role,
            content: h.text,
          })),
          uploadedNotes: activeCourseUploads
            .map((u) => u.content)
            .join("\n")
            .slice(0, 3500),
          profile,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || "OSCE tutor failed.");
      setOsceHistory((prev) => [
        ...prev,
        {
          role: "patient",
          text: data.patientReply,
          translation: data.translation,
          examinerTip: data.examinerTip,
          suggestedNextPhrase: data.suggestedNextPhrase,
        },
      ]);
    } catch {
      setOsceHistory((prev) => [
        ...prev,
        {
          role: "patient",
          text: "Could not reach simulated consultation engine. Please try again.",
        },
      ]);
    } finally {
      setOsceLoading(false);
    }
  };

  const speakPhrase = (text: string, langCode: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = langCode;
    utter.rate = 0.88;
    window.speechSynthesis.speak(utter);
  };

  const allCourses = getAllCourses(profile);
  const courseOrder: CourseId[] =
    profile.courseOrder && profile.courseOrder.length > 0
      ? Array.from(new Set([...profile.courseOrder, ...allCourses.map((c) => c.id)]))
      : allCourses.map((c) => c.id);

  const renderCourseIcon = (cid: CourseId) => {
    if (cid === "biomedical") return <BookOpen className="w-4 h-4" />;
    if (cid === "ihs") return <BarChart3 className="w-4 h-4" />;
    if (cid === "badr_core") return <Scale className="w-4 h-4" />;
    if (cid === "badr_clinical") return <Stethoscope className="w-4 h-4" />;
    if (cid === "badr_family") return <Activity className="w-4 h-4" />;
    if (cid === "badr_isixhosa") return <Languages className="w-4 h-4" />;
    return <Globe className="w-4 h-4" />;
  };

  const kindLabel = (k?: CourseResourceKind) =>
    COURSE_RESOURCE_KINDS.find((x) => x.id === (k || "lecture_notes"))?.short ||
    "Lecture Notes";

  const termLabel = (t?: SpecificTermPeriod) =>
    getTermMeta(t || "term1", profile).short;

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Unified Courses, Cases & Past Papers Top Sub-Nav */}
      <div className="shrink-0 border-b border-[var(--border-dim)] bg-[var(--bg-surface)]/45 px-4 sm:px-6 py-2">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center p-0.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] overflow-x-auto no-scrollbar max-w-full">
            <button
              type="button"
              onClick={() => setHubTab("courses")}
              className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                hubTab === "courses"
                  ? "bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-bright)] shadow-sm"
                  : "text-[var(--text-muted)] hover:text-[var(--text-primary)] border border-transparent"
              }`}
            >
              Courses &amp; Notes
            </button>
            <button
              type="button"
              onClick={() => {
                if (renderCasesTab) {
                  setHubTab("cases");
                } else {
                  onOpenView?.("cases");
                }
              }}
              className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer inline-flex items-center gap-1.5 ${
                hubTab === "cases"
                  ? "bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-bright)] shadow-sm"
                  : "text-[var(--text-muted)] hover:text-[var(--text-primary)] border border-transparent"
              }`}
            >
              <span>Case Details &amp; LOs</span>
              {cases.length > 0 && (
                <span className="font-mono text-[10.5px] tabular-nums text-[var(--text-muted)]">
                  {cases.length}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                if (renderLibraryTab) {
                  setHubTab("library");
                } else {
                  onOpenView?.("resources_vault");
                }
              }}
              className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                hubTab === "library"
                  ? "bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-bright)] shadow-sm"
                  : "text-[var(--text-muted)] hover:text-[var(--text-primary)] border border-transparent"
              }`}
            >
              Past Papers &amp; Library
            </button>
          </div>

          {onOpenView && (
            <button
              type="button"
              onClick={() => onOpenView("study_lab")}
              className="text-xs font-medium text-[var(--text-muted)] hover:text-[var(--color-accent)] transition-colors cursor-pointer whitespace-nowrap"
            >
              Exams &amp; MCQs
            </button>
          )}
        </div>
      </div>

      {hubTab === "cases" && renderCasesTab ? (
        <div className="flex-1 min-h-0 flex flex-col">{renderCasesTab()}</div>
      ) : hubTab === "library" && renderLibraryTab ? (
        <div className="flex-1 min-h-0 flex flex-col">{renderLibraryTab()}</div>
      ) : (
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4">
          <div className="max-w-6xl mx-auto space-y-4">
            {/* Compact Course Hub Header & Switcher Strip */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h1 className="font-display text-lg sm:text-xl font-semibold text-[var(--text-primary)]">
                    {courseMeta.title}
                  </h1>
                  <p className="text-xs text-[var(--text-muted)]">
                    {courseMeta.subtitle}
                  </p>
                </div>
                <span className="text-[11px] font-medium text-[var(--text-muted)] whitespace-nowrap">
                  {courseMeta.code || "Courses & Blocks"}
                </span>
              </div>

          {/* Horizontal Compact Course Switcher */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {courseOrder.map((cid) => {
              const meta = getCourseMeta(cid, profile);
              const active = activeCourse === cid;
              const upCount = uploads.filter((u) => u.courseId === cid).length;
              const caseCount = cases.filter((c) => c.courseId === cid).length;
              const bankCount = customUWorldBanks.filter((b) => b.courseId === cid).length;
              return (
                <button
                  key={cid}
                  onClick={() => handleCourseChange(cid)}
                  className={`flex items-center gap-2 px-3 py-2 rounded-xl border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? "bg-[var(--color-accent-soft)] border-[var(--color-accent)] text-[var(--text-primary)]"
                      : "bg-[var(--bg-surface)] border-[var(--border-dim)] text-[var(--text-muted)] hover:border-[var(--border-bright)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <span className={active ? "text-[var(--color-accent)]" : ""}>
                    {renderCourseIcon(cid)}
                  </span>
                  <span className="font-display text-xs font-semibold text-[var(--text-primary)]">
                    {meta.shortTitle}
                  </span>
                  <span className="text-[10.5px] font-mono tabular-nums text-[var(--text-muted)]">
                    {upCount}n·{caseCount}c{bankCount > 0 ? `·${bankCount}q` : ""}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Term / Exam Period Filter Bar */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-2.5 border-b border-[var(--border-dim)]">
            <span className="text-[11px] font-medium text-[var(--text-muted)] mr-1 whitespace-nowrap shrink-0">
              Period / Semester:
            </span>
            <button
              onClick={() => setTermFilter("all")}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                termFilter === "all"
                  ? "bg-[var(--bg-elevated)] border border-[var(--border-bright)] text-[var(--text-primary)] font-semibold"
                  : "bg-transparent border border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              }`}
            >
              All Periods ({allUploadsForCourse.length})
            </button>
            {distinctCourseTerms.map((tpName) => {
              const meta = getTermMeta(tpName, profile);
              const countInTerm = allUploadsForCourse.filter(
                (u) => (u.termPeriod || "").toLowerCase() === tpName.toLowerCase()
              ).length;
              const isSelected = termFilter.toLowerCase() === tpName.toLowerCase();
              return (
                <button
                  key={tpName}
                  onClick={() => setTermFilter(isSelected ? "all" : tpName)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isSelected
                      ? "bg-[var(--color-accent-soft)] border border-[var(--color-accent)] text-[var(--color-accent)] font-semibold"
                      : "bg-transparent border border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {meta.short} {countInTerm > 0 ? `(${countInTerm})` : ""}
                </button>
              );
            })}
          </div>
        </div>

        {/* Main Two-Column Hub */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* LEFT 5 cols: Organized Course Vault + AI Prep / Auto-Sorter */}
          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-4 sm:p-5 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-sm font-semibold">
                    {courseMeta.shortTitle} Materials &amp; Notes
                  </h2>
                  <p className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
                    {activeCourseUploads.length} of {courseUploads.length} selected
                    {termFilter !== "all"
                      ? ` · ${getTermMeta(termFilter, profile).short}`
                      : ""}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  {onImportCourseUploads && courseUploads.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        const toSend = activeCourseUploads.length > 0 ? activeCourseUploads : courseUploads;
                        onImportCourseUploads(toSend);
                        if (onOpenUploadInNotebook) {
                          onOpenUploadInNotebook(toSend[0]);
                        }
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--border-bright)] bg-[var(--bg-elevated)] text-xs font-medium text-[var(--text-primary)] hover:border-[var(--color-accent)] whitespace-nowrap cursor-pointer transition-colors"
                      title="Send selected notes directly into Study Chat as active sources"
                    >
                      <BookOpen className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                      Study Chat
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setUpCourse(activeCourse);
                      if (termFilter !== "all") setUpTerm(termFilter);
                      setCloudProviderDefault("google_drive");
                      setShowCloudPicker(true);
                    }}
                    title="Import notes or slides directly from Google Drive (0 AI usage)"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-xs font-medium text-[var(--text-primary)] hover:border-[var(--color-accent)] whitespace-nowrap cursor-pointer transition-colors"
                  >
                    <Cloud className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                    Google Drive
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setUpCourse(activeCourse);
                      if (termFilter !== "all") setUpTerm(termFilter);
                      setCloudProviderDefault("onedrive");
                      setShowCloudPicker(true);
                    }}
                    title="Import notes or slides directly from Microsoft OneDrive (0 AI usage)"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-xs font-medium text-[var(--text-primary)] hover:border-[#0078D4] whitespace-nowrap cursor-pointer transition-colors"
                  >
                    <Cloud className="w-3.5 h-3.5 text-[#0078D4]" />
                    OneDrive
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setUpCourse(activeCourse);
                      if (termFilter !== "all") setUpTerm(termFilter);
                      setShowUploadBox((v) => !v);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[var(--color-accent)] text-xs font-medium text-white hover:brightness-110 whitespace-nowrap cursor-pointer transition-all"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Upload Notes / LOs
                  </button>
                </div>
              </div>

              {/* Resource Kind & Case Folder Filter */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1">
                  <button
                    type="button"
                    onClick={() => setKindFilter("all")}
                    className={`px-2 py-1 rounded-lg text-[11px] font-medium cursor-pointer ${
                      kindFilter === "all"
                        ? "bg-[var(--color-accent-soft)] text-[var(--color-accent)]"
                        : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    All
                  </button>
                  {COURSE_RESOURCE_KINDS.map((rk) => (
                    <button
                      type="button"
                      key={rk.id}
                      onClick={() => setKindFilter(rk.id)}
                      className={`px-2 py-1 rounded-lg text-[11px] font-medium cursor-pointer ${
                        kindFilter === rk.id
                          ? "bg-[var(--color-accent-soft)] text-[var(--color-accent)]"
                          : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      {rk.short}
                    </button>
                  ))}
                </div>

                {courseCases.length > 0 && (
                  <select
                    aria-label="Filter materials by case folder"
                    value={caseFilter}
                    onChange={(e) => setCaseFilter(e.target.value)}
                    className="px-2 py-1 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[11px] text-[var(--text-primary)] max-w-[180px]"
                  >
                    <option value="all">All Case Folders</option>
                    <option value="__general__">General Course Notes</option>
                    {courseCases.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {allUploadsForCourse.length > 0 && (
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-2.5" />
                  <input
                    type="text"
                    value={courseSearch}
                    onChange={(e) => setCourseSearch(e.target.value)}
                    placeholder={`Search ${courseMeta.shortTitle} notes or keywords...`}
                    className="w-full pl-8 pr-7 py-1.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-xs outline-none focus:border-[var(--color-accent)]"
                  />
                  {courseSearch && (
                    <button
                      type="button"
                      onClick={() => setCourseSearch("")}
                      aria-label="Clear course search"
                      className="absolute right-2 top-2 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              )}

              {showUploadBox && (
                <form
                  ref={uploadFormRef}
                  onSubmit={handleSaveUpload}
                  className="p-3.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-xs font-semibold block text-[var(--text-primary)]">
                        Add Material to {getCourseMeta(upCourse, profile).shortTitle}
                      </span>
                      <span className="text-[11px] text-[var(--text-muted)]">
                        {upTerm || "Sem 5"} · {COURSE_RESOURCE_KINDS.find((k) => k.id === upKind)?.short || "Notes"}
                        {upCaseId && cases.find((c) => c.id === upCaseId)
                          ? ` · ${cases.find((c) => c.id === upCaseId)?.title}`
                          : ""}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setCloudProviderDefault("google_drive");
                          setShowCloudPicker(true);
                        }}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-surface)] text-[11px] font-medium text-[var(--color-accent)] hover:border-[var(--color-accent)] cursor-pointer shrink-0"
                      >
                        <Cloud className="w-3 h-3" />
                        <span>Google Drive</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setCloudProviderDefault("onedrive");
                          setShowCloudPicker(true);
                        }}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-surface)] text-[11px] font-medium text-[#0078D4] hover:border-[#0078D4] cursor-pointer shrink-0"
                      >
                        <Cloud className="w-3 h-3" />
                        <span>OneDrive</span>
                      </button>
                    </div>
                  </div>

                  {/* Datalist for fast term / semester autocomplete */}
                  <datalist id="common-term-suggestions">
                    <option value="Sem 5" />
                    <option value="Sem 6" />
                    <option value="Semester 1" />
                    <option value="Semester 2" />
                    <option value="Block Exam" />
                    <option value="Mid-Year" />
                    <option value="Year-End" />
                  </datalist>

                  {/* Clear 2x2 destination grid — zero hidden accordions or body systems */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 p-2.5 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-surface)]">
                    <div className="space-y-1">
                      <label className="text-[10.5px] font-medium text-[var(--text-muted)] block">
                        1. Course
                      </label>
                      <select
                        aria-label="Destination course"
                        value={upCourse}
                        onChange={(e) => {
                          const nextC = e.target.value as CourseId;
                          setUpCourse(nextC);
                          setUpCaseId("");
                        }}
                        className="w-full px-2 py-1.5 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-xs"
                      >
                        {allCourses.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.shortTitle}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10.5px] font-medium text-[var(--text-muted)] block">
                        2. Block / Semester
                      </label>
                      <input
                        type="text"
                        list="common-term-suggestions"
                        value={upTerm}
                        onChange={(e) => setUpTerm(e.target.value)}
                        placeholder="e.g. Sem 5, Block 3..."
                        className="w-full px-2 py-1.5 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-xs"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10.5px] font-medium text-[var(--text-muted)] block">
                        3. Material Type
                      </label>
                      <select
                        aria-label="Material type"
                        value={upKind}
                        onChange={(e) =>
                          setUpKind(e.target.value as CourseResourceKind)
                        }
                        className="w-full px-2 py-1.5 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-xs"
                      >
                        {COURSE_RESOURCE_KINDS.map((k) => (
                          <option key={k.id} value={k.id}>
                            {k.short}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-1">
                        <label className="text-[10.5px] font-medium text-[var(--text-muted)] block">
                          4. Case Folder
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            setIsCreatingNewCase((prev) => !prev);
                            if (!isCreatingNewCase) {
                              setUpCaseId("__new__");
                            } else {
                              setUpCaseId("");
                            }
                          }}
                          className="text-[10.5px] font-semibold text-[var(--color-accent)] hover:underline cursor-pointer"
                        >
                          {isCreatingNewCase ? "Choose existing" : "+ New Case"}
                        </button>
                      </div>

                      {isCreatingNewCase ? (
                        <div className="space-y-1.5">
                          <input
                            type="text"
                            autoFocus
                            value={newCaseTitle}
                            onChange={(e) => setNewCaseTitle(e.target.value)}
                            placeholder="Case Folder Name (e.g. Case 14: Anaemia)"
                            className="w-full px-2 py-1.5 rounded-lg border border-[var(--color-accent)] bg-[var(--bg-elevated)] text-xs font-medium outline-none"
                          />
                          <input
                            type="text"
                            value={newCaseBlockWeek}
                            onChange={(e) => setNewCaseBlockWeek(e.target.value)}
                            placeholder="Block / Week (e.g. Week 1)"
                            className="w-full px-2 py-1 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[11px]"
                          />
                        </div>
                      ) : (
                        <select
                          aria-label="Clinical Case"
                          value={upCaseId}
                          onChange={(e) => {
                            if (e.target.value === "__new__") {
                              setIsCreatingNewCase(true);
                            } else {
                              setUpCaseId(e.target.value);
                            }
                          }}
                          className="w-full px-2 py-1.5 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-xs"
                        >
                          <option value="">General course notes (no case)</option>
                          <option value="__new__">+ Create New Case Folder...</option>
                          {cases.some((c) => !c.courseId || c.courseId === upCourse) && (
                            <optgroup label={`${getCourseMeta(upCourse, profile).shortTitle} Cases`}>
                              {cases
                                .filter((c) => !c.courseId || c.courseId === upCourse)
                                .map((c) => (
                                  <option key={c.id} value={c.id}>
                                    {c.title}
                                  </option>
                                ))}
                            </optgroup>
                          )}
                          {cases.some((c) => c.courseId && c.courseId !== upCourse) && (
                            <optgroup label="Other Courses' Cases">
                              {cases
                                .filter((c) => c.courseId && c.courseId !== upCourse)
                                .map((c) => (
                                  <option key={c.id} value={c.id}>
                                    {c.title} ({getCourseMeta(c.courseId!, profile).shortTitle})
                                  </option>
                                ))}
                            </optgroup>
                          )}
                        </select>
                      )}
                    </div>
                  </div>

                  <FileDropzone
                    compact
                    multiple
                    isBusy={fileReading}
                    busyLabel="Extracting queued file(s)..."
                    title="Drop PDF, DOCX, PPTX, TXT, HTML/JSON MCQ Banks, or Image files here"
                    onFilesSelected={handleCourseFilesSelected}
                  />

                  {queuedFiles.length > 0 && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-[var(--text-muted)]">
                          Queued Files ({queuedFiles.length})
                        </span>
                        <button
                          type="button"
                          disabled={smartOrganizingQueue || !queuedFiles.some((q) => q.status === "ready")}
                          onClick={() => void handleSmartOrganizeQueued()}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--color-accent-soft)] text-[var(--color-accent)] text-[11px] font-semibold hover:brightness-95 disabled:opacity-50 cursor-pointer"
                        >
                          {smartOrganizingQueue ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <Sparkles className="w-3 h-3" />
                          )}
                          {smartOrganizingQueue ? "Auto-Tagging..." : "AI Smart Organize"}
                        </button>
                      </div>
                      <div className="space-y-1.5 max-h-56 overflow-y-auto pr-0.5">
                        {queuedFiles.map((qf) => (
                          <div
                            key={qf.localId}
                            className="p-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-dim)] space-y-1.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5 min-w-0 flex-1">
                                <FileText className="w-3.5 h-3.5 text-[var(--color-accent)] shrink-0" />
                                <input
                                  type="text"
                                  value={qf.title}
                                  onChange={(e) =>
                                    setQueuedFiles((prev) =>
                                      prev.map((item) =>
                                        item.localId === qf.localId
                                          ? { ...item, title: e.target.value }
                                          : item
                                      )
                                    )
                                  }
                                  className="flex-1 min-w-0 px-1.5 py-0.5 rounded border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[11px] font-medium"
                                  aria-label={`Title for ${qf.fileName}`}
                                />
                              </div>
                              <select
                                aria-label={`Material type for ${qf.fileName}`}
                                value={qf.kind}
                                onChange={(e) =>
                                  setQueuedFiles((prev) =>
                                    prev.map((item) =>
                                      item.localId === qf.localId
                                        ? {
                                            ...item,
                                            kind: e.target.value as CourseResourceKind,
                                          }
                                        : item
                                    )
                                  )
                                }
                                className="px-1.5 py-0.5 rounded border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[10px]"
                              >
                                {COURSE_RESOURCE_KINDS.map((k) => (
                                  <option key={k.id} value={k.id}>
                                    {k.short}
                                  </option>
                                ))}
                              </select>
                              <button
                                type="button"
                                onClick={() =>
                                  setQueuedFiles((prev) =>
                                    prev.filter((item) => item.localId !== qf.localId)
                                  )
                                }
                                aria-label={`Remove ${qf.fileName}`}
                                className="p-0.5 text-[var(--text-muted)] hover:text-red-600 cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            {/* Optional Case Folder & Type override */}
                            <details className="text-[10.5px] text-[var(--text-muted)]">
                              <summary className="cursor-pointer select-none hover:text-[var(--text-primary)]">
                                {COURSE_RESOURCE_KINDS.find((k) => k.id === qf.kind)?.short || "Notes"}
                                {qf.assignedCaseId && cases.find((c) => c.id === qf.assignedCaseId)
                                  ? ` · ${cases.find((c) => c.id === qf.assignedCaseId)?.title}`
                                  : ""}
                                {" · Change folder/type"}
                              </summary>
                              <div className="flex items-center gap-1.5 flex-wrap pt-1.5">
                                <select
                                  aria-label={`Case folder for ${qf.fileName}`}
                                  value={
                                    qf.assignedCaseId ??
                                    (isCreatingNewCase && newCaseTitle.trim()
                                      ? "__batch_new__"
                                      : upCaseId || "")
                                  }
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    setQueuedFiles((prev) =>
                                      prev.map((item) =>
                                        item.localId === qf.localId
                                          ? { ...item, assignedCaseId: val }
                                          : item
                                      )
                                    );
                                  }}
                                  className="px-1.5 py-0.5 rounded border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[10px] max-w-[200px] truncate"
                                >
                                  {isCreatingNewCase && newCaseTitle.trim() && (
                                    <option value="__batch_new__">
                                      {newCaseTitle.trim()} (New Folder)
                                    </option>
                                  )}
                                  {upCaseId && (
                                    <option value={upCaseId}>
                                      {cases.find((c) => c.id === upCaseId)?.title || "Selected Case"}
                                    </option>
                                  )}
                                  <option value="">No specific case</option>
                                  <option value="__custom_new__">+ New Folder for this note...</option>
                                  <optgroup label="Existing Cases">
                                    {cases.map((c) => (
                                      <option key={c.id} value={c.id}>
                                        {c.title}
                                      </option>
                                    ))}
                                  </optgroup>
                                </select>

                                {qf.assignedCaseId === "__custom_new__" && (
                                  <input
                                    type="text"
                                    value={qf.customCaseName || ""}
                                    onChange={(e) =>
                                      setQueuedFiles((prev) =>
                                        prev.map((item) =>
                                          item.localId === qf.localId
                                            ? { ...item, customCaseName: e.target.value }
                                            : item
                                        )
                                      )
                                    }
                                    placeholder="Folder name (e.g. Case 14)..."
                                    className="px-1.5 py-0.5 rounded border border-[var(--color-accent)] bg-[var(--bg-canvas)] text-[10px] flex-1 min-w-[140px]"
                                  />
                                )}
                              </div>
                            </details>
                            <div className="flex items-center justify-between gap-2 text-[10px] text-[var(--text-muted)] tabular-nums">
                              <span className="truncate">
                                {qf.fileName} · {formatBytes(qf.sizeBytes)}
                                {qf.isDuplicate ? " · Duplicate in course" : ""}
                                {qf.suggestedCourseId
                                  ? ` · AI Course: ${getCourseMeta(qf.suggestedCourseId, profile).shortTitle}`
                                  : ""}
                              </span>
                              {qf.status === "extracting" ? (
                                <span className="inline-flex items-center gap-1 text-[var(--color-accent)] font-medium shrink-0">
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                  {qf.progressTotal
                                    ? `Extracting ${qf.progressDone || 0}/${qf.progressTotal}`
                                    : "Extracting..."}
                                </span>
                              ) : qf.status === "ready" ? (
                                <span className="text-emerald-600 dark:text-emerald-400 font-medium shrink-0">
                                  Ready · {qf.numPages ? `${qf.numPages}p · ` : ""}{qf.content.length.toLocaleString()}c
                                </span>
                              ) : qf.status === "error" ? (
                                <span className="text-red-600 shrink-0">
                                  {qf.error || "Extraction failed"}
                                </span>
                              ) : (
                                <span className="shrink-0">Queued...</span>
                              )}
                            </div>
                            {qf.aiSynopsis && (
                              <p className="text-[10.5px] text-[var(--text-muted)] line-clamp-2">
                                {qf.aiSynopsis}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {queuedFiles.length === 0 && (
                    <>
                      <input
                        type="text"
                        required={!isCreatingNewCase}
                        value={upTitle}
                        onChange={(e) => setUpTitle(e.target.value)}
                        placeholder={
                          upKind === "mcq_bank"
                            ? "MCQ Bank title (e.g., Sem 5 Anaemia Q-Bank)"
                            : "Note title (or leave blank when creating an empty case folder)"
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-surface)] text-xs"
                      />
                      <textarea
                        rows={4}
                        required={!isCreatingNewCase}
                        value={upContent}
                        onChange={(e) => setUpContent(e.target.value)}
                        placeholder={
                          upKind === "mcq_bank"
                            ? "Paste formatted MCQs (Q1..., A., B., C., Answer: A) or drop an HTML/JSON/TXT bank above..."
                            : `Paste ${getCourseMeta(upCourse, profile).shortTitle} lecture notes, learning objectives, cases, or guidelines...`
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-surface)] text-xs leading-relaxed"
                      />
                    </>
                  )}
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setQueuedFiles([]);
                        setShowUploadBox(false);
                      }}
                      className="px-3 py-1 text-xs"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={
                        fileReading ||
                        (queuedFiles.length > 0 &&
                          !queuedFiles.some((q) => q.status === "ready")) ||
                        (queuedFiles.length === 0 &&
                          !upTitle.trim() &&
                          !upContent.trim() &&
                          (!isCreatingNewCase || !newCaseTitle.trim()))
                      }
                      className="px-3.5 py-1.5 rounded-lg bg-[var(--color-accent)] text-white text-xs font-medium hover:brightness-110 disabled:opacity-50"
                    >
                      {queuedFiles.length > 0
                        ? `Save ${queuedFiles.filter((q) => q.status === "ready").length} Queued File${
                            queuedFiles.filter((q) => q.status === "ready").length === 1
                              ? ""
                              : "s"
                          }`
                        : isCreatingNewCase && newCaseTitle.trim() && !upTitle.trim() && !upContent.trim()
                        ? "Create Case Folder"
                        : "Save to Vault"}
                    </button>
                  </div>
                </form>
              )}

              <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
                {courseUploads.length === 0 ? (
                  <p className="text-xs text-[var(--text-muted)] py-3">
                    No {kindFilter === "all" ? "materials" : kindLabel(kindFilter)} found for{" "}
                    {courseMeta.shortTitle}
                    {termFilter !== "all"
                      ? ` in ${getTermMeta(termFilter, profile).short}`
                      : ""}
                    . Click Upload Notes / LOs above to add yours!
                  </p>
                ) : (
                  courseUploads.map((u) => {
                    const isSelected = !deselectedIds[u.id];
                    const linkedCase = u.caseId
                      ? cases.find((c) => c.id === u.caseId)
                      : undefined;
                    return (
                      <div
                        key={u.id}
                        onClick={() => handleToggleSelectUpload(u.id)}
                        className={`group p-3 rounded-lg border cursor-pointer transition-colors space-y-1.5 ${
                          isSelected
                            ? "bg-[var(--bg-elevated)] border-[var(--border-bright)]"
                            : "bg-[var(--bg-canvas)] border-[var(--border-dim)] opacity-70 hover:opacity-100"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-start gap-2 min-w-0 flex-1">
                            {isSelected ? (
                              <CheckCircle2 className="w-4 h-4 text-[var(--color-accent)] shrink-0 mt-0.5" />
                            ) : (
                              <Circle className="w-4 h-4 text-[var(--text-muted)] shrink-0 mt-0.5" />
                            )}
                            <div className="min-w-0 flex-1">
                              {editingUploadId === u.id ? (
                                <div
                                  className="space-y-1.5 p-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--color-accent)]/50"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <input
                                    type="text"
                                    autoFocus
                                    value={editingUploadTitle}
                                    onChange={(e) => setEditingUploadTitle(e.target.value)}
                                    onKeyDown={(e) => {
                                      if (e.key === "Escape") {
                                        setEditingUploadId(null);
                                      }
                                    }}
                                    className="w-full px-2 py-1 rounded border border-[var(--color-accent)] bg-[var(--bg-elevated)] text-xs outline-none"
                                    aria-label="Edit resource title"
                                  />
                                  <div className="grid grid-cols-2 gap-1.5">
                                    <select
                                      aria-label="Move to course"
                                      value={editingUploadCourse}
                                      onChange={(e) => {
                                        setEditingUploadCourse(e.target.value as CourseId);
                                      }}
                                      className="px-1.5 py-1 rounded border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[10.5px]"
                                    >
                                      {allCourses.map((c) => (
                                        <option key={c.id} value={c.id}>
                                          {c.shortTitle}
                                        </option>
                                      ))}
                                    </select>
                                    <input
                                      type="text"
                                      list="common-term-suggestions"
                                      value={editingUploadTerm}
                                      onChange={(e) => setEditingUploadTerm(e.target.value)}
                                      placeholder="Semester / Period (e.g. Sem 5)"
                                      className="px-1.5 py-1 rounded border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[10.5px]"
                                      aria-label="Edit semester or term"
                                    />
                                    <select
                                      aria-label="Change material type"
                                      value={editingUploadKind}
                                      onChange={(e) =>
                                        setEditingUploadKind(
                                          e.target.value as CourseResourceKind
                                        )
                                      }
                                      className="px-1.5 py-1 rounded border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[10.5px]"
                                    >
                                      {COURSE_RESOURCE_KINDS.map((k) => (
                                        <option key={k.id} value={k.id}>
                                          {k.short}
                                        </option>
                                      ))}
                                    </select>
                                    <select
                                      aria-label="Assign to clinical case"
                                      value={editingIsCreatingCase ? "__new__" : editingUploadCaseId}
                                      onChange={(e) => {
                                        const nextCaseId = e.target.value;
                                        if (nextCaseId === "__new__") {
                                          setEditingIsCreatingCase(true);
                                        } else {
                                          setEditingIsCreatingCase(false);
                                          setEditingUploadCaseId(nextCaseId);
                                          const pickedCase = cases.find((c) => c.id === nextCaseId);
                                          if (pickedCase?.courseId) {
                                            setEditingUploadCourse(pickedCase.courseId);
                                          }
                                          if (pickedCase?.termPeriod) {
                                            setEditingUploadTerm(pickedCase.termPeriod);
                                          }
                                        }
                                      }}
                                      className="px-1.5 py-1 rounded border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[10.5px]"
                                    >
                                      <option value="">No specific case</option>
                                      <option value="__new__">✨ + Create New Case Folder...</option>
                                      {cases.some((c) => !c.courseId || c.courseId === editingUploadCourse) && (
                                        <optgroup label={`${getCourseMeta(editingUploadCourse, profile).shortTitle} Cases`}>
                                          {cases
                                            .filter((c) => !c.courseId || c.courseId === editingUploadCourse)
                                            .map((c) => (
                                              <option key={c.id} value={c.id}>
                                                📁 {c.title}
                                              </option>
                                            ))}
                                        </optgroup>
                                      )}
                                      {cases.some((c) => c.courseId && c.courseId !== editingUploadCourse) && (
                                        <optgroup label="All Other Clinical Cases">
                                          {cases
                                            .filter((c) => c.courseId && c.courseId !== editingUploadCourse)
                                            .map((c) => (
                                              <option key={c.id} value={c.id}>
                                                📁 {c.title} ({getCourseMeta(c.courseId!, profile).shortTitle})
                                              </option>
                                            ))}
                                        </optgroup>
                                      )}
                                    </select>
                                  </div>

                                  {editingIsCreatingCase && (
                                    <div className="p-1.5 rounded bg-[var(--bg-canvas)] border border-[var(--color-accent)]/40 space-y-1">
                                      <input
                                        type="text"
                                        autoFocus
                                        value={editingNewCaseTitle}
                                        onChange={(e) => setEditingNewCaseTitle(e.target.value)}
                                        placeholder="New Case Folder Name (e.g. Case 14: Anaemia)"
                                        className="w-full px-1.5 py-0.5 rounded border border-[var(--border-dim)] bg-[var(--bg-surface)] text-[10.5px] font-medium"
                                      />
                                      <p className="text-[9px] text-[var(--text-muted)]">
                                        Will create this case folder in Cases &amp; LOs and move note into it.
                                      </p>
                                    </div>
                                  )}

                                  <div className="flex justify-end gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingUploadId(null);
                                        setEditingIsCreatingCase(false);
                                        setEditingNewCaseTitle("");
                                      }}
                                      className="text-[10px] px-2 py-0.5 rounded border border-[var(--border-dim)] text-[var(--text-muted)] cursor-pointer"
                                    >
                                      Cancel
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const trimmed = editingUploadTitle.trim();
                                        if (trimmed) {
                                          let targetCaseId = editingUploadCaseId || undefined;
                                          if (editingIsCreatingCase && editingNewCaseTitle.trim()) {
                                            const cleanCaseTitle = editingNewCaseTitle.trim();
                                            const newCaseId = `case-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
                                            const newCase: ClinicalCase = {
                                              id: newCaseId,
                                              title: cleanCaseTitle,
                                              blockWeek: "Week 1",
                                              systemTag: "cardiovascular",
                                              courseId: editingUploadCourse,
                                              termPeriod: editingUploadTerm || "Sem 5",
                                              priority: "high",
                                              patientVignette: `Clinical notes and teaching plan for ${cleanCaseTitle}.`,
                                              learningObjectives: [
                                                {
                                                  id: `lo-${Date.now()}-1`,
                                                  text: `Master clinical approach, pathophysiology, and diagnosis for ${cleanCaseTitle}`,
                                                  mastered: false,
                                                },
                                              ],
                                              slideSummaries: [`Notes compiled for ${cleanCaseTitle}`],
                                              teachingPlan: `Study notes and clinical application for ${cleanCaseTitle}.`,
                                              examPrepStrategy: `High-yield topic for ${getCourseMeta(editingUploadCourse, profile).shortTitle} examinations.`,
                                              ambossPearls: [`Review guideline differentials for ${cleanCaseTitle}.`],
                                              uctContext: `${getCourseMeta(editingUploadCourse, profile).title} Case Folder`,
                                              createdAt: Date.now(),
                                            };
                                            onAddCases([newCase]);
                                            targetCaseId = newCase.id;
                                            setSortToast(`Created Case Folder "${newCase.title}" and assigned note to it!`);
                                          }

                                          if (onUpdateUpload) {
                                            onUpdateUpload(u.id, {
                                              title: trimmed,
                                              courseId: editingUploadCourse,
                                              termPeriod: editingUploadTerm,
                                              kind: editingUploadKind,
                                              caseId: targetCaseId,
                                            });
                                          } else if (onRenameUpload) {
                                            onRenameUpload(u.id, trimmed);
                                          }
                                        }
                                        setEditingUploadId(null);
                                        setEditingIsCreatingCase(false);
                                        setEditingNewCaseTitle("");
                                      }}
                                      className="text-[10px] px-2.5 py-0.5 rounded bg-[var(--color-accent)] text-white font-semibold cursor-pointer"
                                    >
                                      Save Changes
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <p className="text-xs font-semibold truncate flex-1">
                                    {u.title}
                                  </p>
                                  {(onUpdateUpload || onRenameUpload) && (
                                    <button
                                      type="button"
                                      title="Edit / Move upload"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setEditingUploadId(u.id);
                                        setEditingUploadTitle(u.title);
                                        setEditingUploadCourse(u.courseId);
                                        setEditingUploadTerm(u.termPeriod || "Sem 5");
                                        setEditingUploadKind(u.kind || "lecture_notes");
                                        setEditingUploadCaseId(u.caseId || "");
                                      }}
                                      className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-dim)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer shrink-0"
                                    >
                                      <Pencil className="w-2.5 h-2.5" />
                                      Edit / Move
                                    </button>
                                  )}
                                </div>
                              )}
                              <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                                {kindLabel(u.kind)} · {termLabel(u.termPeriod)}
                                {linkedCase ? ` · Case: ${linkedCase.title}` : ""}
                                {u.numPages ? ` · ${u.numPages}p` : ""}
                                {u.sizeBytes ? ` · ${formatBytes(u.sizeBytes)}` : ""} ·{" "}
                                <span className="font-mono">{u.content.length}c</span>
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-0.5 shrink-0">
                            {onOpenUploadInNotebook && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onOpenUploadInNotebook(u);
                                }}
                                title="Study in Notebook AI"
                                className="opacity-70 sm:opacity-0 sm:group-hover:opacity-100 p-1 text-[var(--text-muted)] hover:text-[var(--color-accent)] cursor-pointer"
                              >
                                <BookOpen className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                void handleDownloadCourseUpload(u);
                              }}
                              title="Download file"
                              className="opacity-70 sm:opacity-0 sm:group-hover:opacity-100 p-1 text-[var(--text-muted)] hover:text-[var(--color-accent)] cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setConfirmingDeleteId((cur) => (cur === u.id ? null : u.id));
                              }}
                              aria-label={`Delete ${u.title}`}
                              className="opacity-65 sm:opacity-0 sm:group-hover:opacity-100 p-1 text-[var(--text-muted)] hover:text-red-600 shrink-0 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {confirmingDeleteId === u.id && (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="flex flex-wrap items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-lg bg-red-50 dark:bg-red-950/35 border border-red-200 dark:border-red-900 text-[10.5px]"
                          >
                            <span className="font-medium text-red-700 dark:text-red-300">
                              Delete note?
                            </span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setConfirmingDeleteId(null);
                                  onDeleteUpload(u.id, false);
                                }}
                                className="px-2 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-dim)] font-medium text-[var(--text-primary)] cursor-pointer"
                              >
                                Course only
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setConfirmingDeleteId(null);
                                  onDeleteUpload(u.id, true);
                                }}
                                className="px-2 py-0.5 rounded bg-red-600 text-white font-semibold cursor-pointer"
                              >
                                Remove everywhere
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmingDeleteId(null)}
                                className="px-1.5 py-0.5 text-[var(--text-muted)] cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        )}

                        <div
                          className="flex items-center gap-3 pl-6 text-[11px]"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() =>
                              onOpenInAtlas({
                                id: u.id,
                                title: u.title,
                                text: `${u.title}\n${u.content}`,
                              })
                            }
                            className="inline-flex items-center gap-1 font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
                          >
                            <Box className="w-3 h-3" />
                            3D Atlas
                          </button>
                          {onOpenUploadInNotebook && (
                            <button
                              type="button"
                              onClick={() => onOpenUploadInNotebook(u)}
                              className="inline-flex items-center gap-1 font-medium text-[var(--text-muted)] hover:text-[var(--color-accent)] cursor-pointer transition-colors"
                            >
                              <BookOpen className="w-3 h-3" />
                              Study in Notebook
                            </button>
                          )}
                          {u.vaultId && (
                            <button
                              type="button"
                              onClick={() => setVisualUpload(u)}
                              className="inline-flex items-center gap-1 font-medium text-amber-600 dark:text-amber-400 hover:underline cursor-pointer transition-colors"
                            >
                              <Layers className="w-3 h-3" />
                              Occlude / OCR
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={studioLoading}
                            onClick={() =>
                              void handleRunCourseStudio(
                                "quiz",
                                `### ${u.title}\n${u.content}`
                              )
                            }
                            className="inline-flex items-center gap-1 font-medium text-[var(--text-muted)] hover:text-[var(--color-accent)] cursor-pointer disabled:opacity-50 transition-colors"
                          >
                            <Sparkles className="w-3 h-3" />
                            Quiz Note
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Action Buttons for Course Notes */}
              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[var(--border-dim)]">
                <button
                  onClick={() => handleRunCourseStudio("quiz")}
                  disabled={studioLoading || sortingCases}
                  className="py-2 px-2.5 rounded-xl bg-[var(--color-accent)] text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 disabled:opacity-60 hover:brightness-110"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Test Me
                </button>
                <button
                  onClick={() => handleRunCourseStudio("brief")}
                  disabled={studioLoading || sortingCases}
                  className="py-2 px-2.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] text-xs font-medium inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
                >
                  <BookOpen className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                  Prep Brief
                </button>
                <button
                  onClick={() => void handleSendCourseToRecall()}
                  disabled={studioLoading || sortingCases}
                  className="py-2 px-2.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] text-xs font-medium inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
                >
                  <Layers className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                  Flashcards
                </button>
                <button
                  onClick={() => void handleSortCourseIntoCases()}
                  disabled={studioLoading || sortingCases}
                  className="py-2 px-2.5 rounded-xl bg-[var(--color-accent-soft)] text-[var(--color-accent)] text-xs font-medium inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
                >
                  {sortingCases ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <FolderKanban className="w-3.5 h-3.5" />
                  )}
                  Sort Into Cases
                </button>
              </div>
            </div>

            {/* Generated Quiz / Prep Brief Panel */}
            {(studioLoading || studioError || studioResult) && (
              <div className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-5 space-y-3">
                {studioLoading ? (
                  <div className="py-8 flex flex-col items-center gap-2 text-xs text-[var(--text-muted)]">
                    <Loader2 className="w-5 h-5 animate-spin text-[var(--color-accent)]" />
                    <span>Building {courseMeta.shortTitle} assessment...</span>
                  </div>
                ) : studioError ? (
                  <p className="text-xs text-red-600">{studioError}</p>
                ) : studioResult?.mode === "quiz" ? (
                  <div className="space-y-3">
                    {(() => {
                      const totalQ = studioResult.questions.length;
                      const answeredQ = Object.keys(quizAnswers).length;
                      const correctQ = studioResult.questions.filter(
                        (q, i) => quizAnswers[i] === q.correctIndex
                      ).length;
                      return (
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
                          <div>
                            <h3 className="font-display text-sm font-semibold">
                              {studioResult.title}
                            </h3>
                            <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                              {answeredQ}/{totalQ} answered · {correctQ} correct
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {onSaveCustomUWorldBanks && (
                              <button
                                type="button"
                                onClick={() => {
                                  const bankQuestions: CustomUWorldQuestion[] =
                                    studioResult.questions.map((q, idx) => ({
                                      id: `cqb-${Date.now()}-${idx}`,
                                      system: courseMeta.shortTitle,
                                      vignette: "",
                                      question: q.stem,
                                      options: q.options.map((opt, oi) => ({
                                        id: String.fromCharCode(65 + oi),
                                        text: opt,
                                        isCorrect: oi === q.correctIndex,
                                      })),
                                      explanation: q.explanation,
                                      educationalObjective: `${courseMeta.shortTitle} · ${studioResult.title}`,
                                    }));
                                  const nextBank: CustomUWorldBank = {
                                    title: studioResult.title,
                                    system: courseMeta.shortTitle,
                                    courseId: activeCourse,
                                    termPeriod: termFilter === "all" ? upTerm : termFilter,
                                    createdAt: Date.now(),
                                    questions: bankQuestions,
                                  };
                                  onSaveCustomUWorldBanks([
                                    nextBank,
                                    ...customUWorldBanks.filter((b) => b.title !== nextBank.title),
                                  ]);
                                  setStudioActionMsg(
                                    `Saved ${totalQ} MCQs to ${courseMeta.shortTitle} Q-Bank!`
                                  );
                                  window.setTimeout(() => setStudioActionMsg(null), 2600);
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[11px] font-medium text-[var(--text-primary)] hover:border-[var(--color-accent)] whitespace-nowrap cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                                Save to Q-Bank
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                onSaveCardsToRecall(
                                  `${courseMeta.shortTitle} Quiz Pearls`,
                                  courseMeta.title,
                                  studioResult.questions.map((q) => ({
                                    front: `${courseMeta.shortTitle} Quiz: ${q.stem}`,
                                    back: `Answer: ${q.options[q.correctIndex] || ""}\n\n${q.explanation}`,
                                    clinicalPearl: q.explanation,
                                    highYieldTag: `${courseMeta.shortTitle} Practice`,
                                  }))
                                );
                                setStudioActionMsg(`Saved ${totalQ} quiz cards to Recall!`);
                                window.setTimeout(() => setStudioActionMsg(null), 2600);
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[11px] font-medium text-[var(--color-accent)] hover:border-[var(--color-accent)] whitespace-nowrap cursor-pointer"
                            >
                              <BookmarkPlus className="w-3.5 h-3.5" />
                              Save to Recall
                            </button>
                          </div>
                        </div>
                      );
                    })()}
                    {studioActionMsg && (
                      <p className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                        {studioActionMsg}
                      </p>
                    )}
                    {studioResult.questions.map((q, qIdx) => {
                      const chosen = quizAnswers[qIdx];
                      return (
                        <div
                          key={qIdx}
                          className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] space-y-2"
                        >
                          <p className="text-xs font-medium leading-relaxed">
                            {qIdx + 1}. {q.stem}
                          </p>
                          <div className="space-y-1">
                            {q.options.map((opt, oIdx) => {
                              const picked = chosen === oIdx;
                              const correct = q.correctIndex === oIdx;
                              let cls =
                                "bg-[var(--bg-surface)] border-[var(--border-dim)]";
                              if (chosen !== undefined) {
                                if (correct)
                                  cls =
                                    "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 text-emerald-800 dark:text-emerald-200";
                                else if (picked)
                                  cls =
                                    "bg-red-50 dark:bg-red-950/40 border-red-400 text-red-700 dark:text-red-300";
                              }
                              return (
                                <button
                                  key={oIdx}
                                  onClick={() =>
                                    setQuizAnswers((p) => ({
                                      ...p,
                                      [qIdx]: oIdx,
                                    }))
                                  }
                                  className={`w-full text-left px-3 py-1.5 rounded-lg border text-xs ${cls}`}
                                >
                                  {opt}
                                </button>
                              );
                            })}
                          </div>
                          {chosen !== undefined && (
                            <p className="text-[11px] text-[var(--text-muted)]">
                              {q.explanation}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : studioResult?.mode === "brief" ? (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-display text-sm font-semibold">
                        {studioResult.title}
                      </h3>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            const md = [
                              `# ${studioResult.title}`,
                              "",
                              studioResult.summary,
                              "",
                              "## Key Examiner Checkpoints",
                              ...studioResult.keyCheckpoints.map((k) => `- ${k}`),
                              "",
                              "## Practical / Clinic Tips",
                              ...studioResult.practicalTips.map((t) => `- ${t}`),
                            ].join("\n");
                            const blob = new Blob([md], {
                              type: "text/markdown;charset=utf-8",
                            });
                            const url = URL.createObjectURL(blob);
                            const a = document.createElement("a");
                            a.href = url;
                            a.download = `${studioResult.title
                              .toLowerCase()
                              .replace(/[^a-z0-9]+/g, "-")
                              .slice(0, 40)}.md`;
                            a.click();
                            URL.revokeObjectURL(url);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[11px] font-medium text-[var(--text-primary)] hover:border-[var(--color-accent)] whitespace-nowrap"
                        >
                          <Download className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                          Download .md
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const content = [
                              studioResult.summary,
                              "",
                              "Key Examiner Checkpoints:",
                              ...studioResult.keyCheckpoints.map((k) => `- ${k}`),
                              "",
                              "Practical / Clinic Tips:",
                              ...studioResult.practicalTips.map((t) => `- ${t}`),
                            ].join("\n");
                            onAddUpload({
                              courseId: activeCourse,
                              kind: "lecture_notes",
                              termPeriod:
                                termFilter === "all"
                                  ? upTerm
                                  : (termFilter as SpecificTermPeriod),
                              title: `Prep Brief: ${studioResult.title}`,
                              content,
                            });
                            setStudioActionMsg("Saved brief into Course Notes!");
                            window.setTimeout(() => setStudioActionMsg(null), 2600);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[11px] font-medium text-[var(--color-accent)] hover:border-[var(--color-accent)] whitespace-nowrap"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Save as Note
                        </button>
                      </div>
                    </div>
                    {studioActionMsg && (
                      <p className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                        {studioActionMsg}
                      </p>
                    )}
                    <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                      {studioResult.summary}
                    </p>
                    <div className="space-y-1">
                      <p className="text-[11px] font-semibold text-[var(--color-accent)]">
                        Key Examiner Checkpoints
                      </p>
                      <ul className="list-disc pl-4 text-xs space-y-1">
                        {studioResult.keyCheckpoints.map((k, i) => (
                          <li key={i}>{k}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="space-y-1">
                      <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                        Practical / Clinic Tips
                      </p>
                      <ul className="list-disc pl-4 text-xs space-y-1">
                        {studioResult.practicalTips.map((t, i) => (
                          <li key={i}>{t}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                ) : null}
              </div>
            )}

            {/* Course MCQ Banks & Quizzes */}
            <div className="rounded-xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-sm font-semibold">
                    {courseMeta.shortTitle} MCQ Banks &amp; Quizzes
                  </h2>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Practice questions saved or imported for this course
                  </p>
                </div>
                {onSaveCustomUWorldBanks && (
                  <>
                    <input
                      ref={mcqFileInputRef}
                      type="file"
                      multiple
                      accept=".html,.htm,.txt,.json,.md"
                      onChange={(e) => void handleCourseMcqImport(e.target.files)}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => mcqFileInputRef.current?.click()}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-xs font-medium text-[var(--text-primary)] hover:border-[var(--color-accent)] whitespace-nowrap cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                      Import MCQ Bank
                    </button>
                  </>
                )}
              </div>

              {courseMcqBanks.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)]">
                  No MCQ banks assigned to {courseMeta.shortTitle} yet. Import an HTML/TXT/JSON MCQ file or generate a quiz above and click &ldquo;Save to Q-Bank&rdquo;.
                </p>
              ) : (
                <div className="space-y-2">
                  {courseMcqBanks.map((bank) => (
                    <div
                      key={bank.title}
                      className="p-3 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-dim)] flex flex-wrap items-center justify-between gap-2"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold truncate text-[var(--text-primary)]">
                          {bank.title}
                        </p>
                        <p className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
                          {bank.questions.length} MCQs
                          {bank.termPeriod ? ` · ${getTermMeta(bank.termPeriod, profile).short}` : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {onSaveCustomUWorldBanks && (
                          <select
                            aria-label={`Assign course for ${bank.title}`}
                            value={bank.courseId || activeCourse}
                            onChange={(e) => {
                              const nextCid = e.target.value as CourseId;
                              onSaveCustomUWorldBanks(
                                customUWorldBanks.map((b) =>
                                  b.title === bank.title ? { ...b, courseId: nextCid } : b
                                )
                              );
                              setSortToast(`Moved "${bank.title}" to ${getCourseMeta(nextCid, profile).shortTitle}`);
                            }}
                            className="px-1.5 py-1 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-surface)] text-[10.5px]"
                          >
                            {allCourses.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.shortTitle}
                              </option>
                            ))}
                          </select>
                        )}
                        {onOpenMcqBank && (
                          <button
                            type="button"
                            onClick={() => onOpenMcqBank(bank.title, activeCourse)}
                            className="px-2.5 py-1 rounded-lg bg-[var(--color-accent)] text-white text-[11px] font-medium hover:brightness-110 whitespace-nowrap cursor-pointer"
                          >
                            Practice
                          </button>
                        )}
                        {onSaveCustomUWorldBanks && (
                          <button
                            type="button"
                            aria-label={`Delete ${bank.title}`}
                            onClick={() =>
                              onSaveCustomUWorldBanks(
                                customUWorldBanks.filter((b) => b.title !== bank.title)
                              )
                            }
                            className="p-1 text-[var(--text-muted)] hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {unassignedMcqBanks.length > 0 && onSaveCustomUWorldBanks && (
                <div className="pt-2 border-t border-[var(--border-dim)] space-y-1.5">
                  <p className="text-[11px] font-medium text-[var(--text-muted)]">
                    Unassigned MCQ Banks ({unassignedMcqBanks.length}) — link to {courseMeta.shortTitle}:
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {unassignedMcqBanks.slice(0, 6).map((b) => (
                      <button
                        key={b.title}
                        type="button"
                        onClick={() => {
                          onSaveCustomUWorldBanks(
                            customUWorldBanks.map((item) =>
                              item.title === b.title
                                ? { ...item, courseId: activeCourse }
                                : item
                            )
                          );
                          setSortToast(`Linked "${b.title}" to ${courseMeta.shortTitle}`);
                        }}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[11px] text-[var(--text-primary)] hover:border-[var(--color-accent)] cursor-pointer"
                      >
                        <Plus className="w-3 h-3 text-[var(--color-accent)]" />
                        <span className="truncate max-w-[160px]">{b.title}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* RIGHT 7 cols: Course Cases for Term + Interactive Practical Lab + Roleplay */}
          <div className="lg:col-span-7 space-y-5">
            {/* Course-Relevant Cases Card */}
            <div className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-sm font-semibold">
                    {courseMeta.shortTitle} Cases
                    {termFilter !== "all"
                      ? ` · ${getTermMeta(termFilter, profile).short}`
                      : ""}
                  </h2>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Jump straight into Notebook Synthesis, Case-Tailored 3D Anatomy, or Histology Microscope
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs text-[var(--color-accent)]">
                    {courseCases.length} linked
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setUpCourse(activeCourse);
                      if (termFilter !== "all") setUpTerm(termFilter);
                      setIsCreatingNewCase(true);
                      setUpCaseId("__new__");
                      setShowUploadBox(true);
                      window.setTimeout(() => {
                        uploadFormRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
                      }, 60);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--color-accent-soft)] text-[var(--color-accent)] text-[11px] font-semibold hover:brightness-95 cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-3 h-3" />
                    New Case
                  </button>
                </div>
              </div>

              {courseCases.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)] py-2">
                  No cases tagged to {courseMeta.shortTitle}
                  {termFilter !== "all"
                    ? ` for ${getTermMeta(termFilter, profile).short}`
                    : ""}{" "}
                  yet. Select notes in the vault and click &ldquo;Sort Into Cases&rdquo;!
                </p>
              ) : (
                <div className="space-y-2.5">
                  {courseCases.map((c) => {
                    const done = c.learningObjectives.filter(
                      (o) => o.mastered
                    ).length;
                    const total = c.learningObjectives.length;
                    const attachedUploads = uploads.filter(
                      (u) => u.caseId === c.id
                    );
                    return (
                      <div
                        key={c.id}
                        className="p-3.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] space-y-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="text-[11px] text-[var(--text-muted)]">
                              {c.blockWeek} · {termLabel(c.termPeriod)}
                            </p>
                            <h3 className="font-display text-sm font-semibold">
                              {c.title}
                            </h3>
                          </div>
                          <span className="font-mono tabular-nums text-[11px] text-[var(--color-accent)]">
                            {done}/{total} LOs
                            {attachedUploads.length > 0
                              ? ` · ${attachedUploads.length} file${
                                  attachedUploads.length === 1 ? "" : "s"
                                }`
                              : ""}
                          </span>
                        </div>

                        <p className="text-xs text-[var(--text-muted)] line-clamp-2">
                          {c.patientVignette}
                        </p>

                        {attachedUploads.length > 0 && (
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-0.5 text-[11px] text-[var(--text-muted)]">
                            {attachedUploads.slice(0, 6).map((au) => (
                              <span
                                key={au.id}
                                className="inline-flex items-center gap-1 truncate max-w-[200px]"
                              >
                                <Paperclip className="w-3 h-3 text-[var(--color-accent)] shrink-0" />
                                <span className="truncate">{au.title}</span>
                              </span>
                            ))}
                            {attachedUploads.length > 6 && (
                              <span className="font-mono text-[10.5px] text-[var(--color-accent)]">
                                +{attachedUploads.length - 6} more
                              </span>
                            )}
                          </div>
                        )}

                        <div className="flex flex-wrap gap-1.5 pt-1">
                          <button
                            type="button"
                            onClick={() => onOpenCaseInNotebook(c)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--color-accent)] text-white text-[11px] font-medium hover:brightness-110 whitespace-nowrap cursor-pointer"
                          >
                            <BookOpen className="w-3 h-3" />
                            Study Chat
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onOpenInAtlas({
                                id: c.id,
                                title: c.title,
                                systemTag: c.systemTag,
                                text: `${c.title}\n${c.patientVignette}\nLOs:\n${c.learningObjectives.map((o) => o.text).join("\n")}\nSlides:\n${c.slideSummaries.join("\n")}`,
                              })
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--color-accent-soft)] text-[11px] font-medium text-[var(--color-accent)] whitespace-nowrap cursor-pointer"
                          >
                            <Box className="w-3 h-3" />
                            3D Atlas
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setUpCourse(c.courseId || activeCourse);
                              setUpTerm(c.termPeriod || "Sem 5");
                              setUpCaseId(c.id);
                              setShowUploadBox(true);
                              requestAnimationFrame(() => {
                                uploadFormRef.current?.scrollIntoView({
                                  behavior: "smooth",
                                  block: "center",
                                });
                              });
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-dim)] text-[11px] font-medium text-[var(--text-primary)] hover:border-[var(--color-accent)] whitespace-nowrap cursor-pointer"
                          >
                            <Paperclip className="w-3 h-3 text-[var(--color-accent)]" />
                            Attach File
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 1. IHS: Journal Club Biostatistics & Evidence Appraisal Calculator */}
            {activeCourse === "ihs" && (
              <div className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div>
                    <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
                      Biostatistics &amp; Journal Club Toolkit
                    </h2>
                    <p className="text-xs text-[var(--text-muted)]">
                      Diagnostic 2×2 accuracy, RCT treatment NNT/NNH, and Fagan post-test probability.
                    </p>
                  </div>

                  <div className="flex items-center p-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] shrink-0 gap-1">
                    {(
                      [
                        { id: "screening", label: "2×2 & LRs" },
                        { id: "rct", label: "NNT / NNH" },
                        { id: "fagan", label: "Fagan" },
                      ] as const
                    ).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setBiostatTab(t.id)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap ${
                          biostatTab === t.id
                            ? "bg-[var(--bg-surface)] text-[var(--color-accent)] shadow-xs"
                            : "text-[var(--text-muted)]"
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>

                {biostatTab === "screening" && (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setTp(92);
                            setFp(12);
                            setFn(8);
                            setTn(888);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-dim)] text-[11px] font-medium hover:border-[var(--color-accent)]"
                        >
                          SA TB Clinic (10% Prev)
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setTp(9);
                            setFp(49);
                            setFn(1);
                            setTn(941);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-dim)] text-[11px] font-medium hover:border-[var(--color-accent)]"
                        >
                          Community Screen (1% Prev)
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setFaganPreProbPct(Math.max(1, Math.min(99, Math.round(epiStats.prev))));
                          setFaganLr(Number(epiStats.lrPos.toFixed(2)) || 1);
                          setBiostatTab("fagan");
                        }}
                        className="px-2.5 py-1 rounded-lg bg-[var(--color-accent-soft)] text-[var(--color-accent)] text-[11px] font-semibold whitespace-nowrap"
                      >
                        Apply LR+ to Fagan →
                      </button>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {[
                        { label: "True Pos (TP)", val: tp, set: setTp, max: 500 },
                        { label: "False Pos (FP)", val: fp, set: setFp, max: 500 },
                        { label: "False Neg (FN)", val: fn, set: setFn, max: 500 },
                        { label: "True Neg (TN)", val: tn, set: setTn, max: 1500 },
                      ].map((cell) => (
                        <div
                          key={cell.label}
                          className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] space-y-1.5"
                        >
                          <span className="text-[11px] font-medium text-[var(--text-muted)] block">
                            {cell.label}
                          </span>
                          <span className="font-mono tabular-nums text-lg font-semibold block">
                            {cell.val}
                          </span>
                          <input
                            type="range"
                            min={1}
                            max={cell.max}
                            value={cell.val}
                            onChange={(e) => cell.set(Number(e.target.value))}
                            className="w-full accent-[var(--color-accent)]"
                          />
                        </div>
                      ))}
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-1">
                      {[
                        {
                          label: "Sensitivity (TP/[TP+FN])",
                          val: `${epiStats.sens.toFixed(1)}%`,
                          hint: "SnOUT: Rules OUT when negative",
                        },
                        {
                          label: "Specificity (TN/[TN+FP])",
                          val: `${epiStats.spec.toFixed(1)}%`,
                          hint: "SpIN: Rules IN when positive",
                        },
                        {
                          label: "PPV · NPV",
                          val: `${epiStats.ppv.toFixed(1)}% · ${epiStats.npv.toFixed(1)}%`,
                          hint: `At ${epiStats.prev.toFixed(1)}% prevalence`,
                        },
                        {
                          label: "Likelihood Ratio (+)",
                          val: epiStats.lrPos.toFixed(2),
                          hint: "Sens / (1 - Spec) (>10 strong rule-in)",
                        },
                        {
                          label: "Likelihood Ratio (−)",
                          val: epiStats.lrNeg.toFixed(2),
                          hint: "(1 - Sens) / Spec (<0.1 strong rule-out)",
                        },
                        {
                          label: "Diagnostic Odds Ratio",
                          val: epiStats.oddsRatio.toFixed(1),
                          hint: "(TP×TN)/(FP×FN)",
                        },
                      ].map((m) => (
                        <div
                          key={m.label}
                          className="p-3 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)]"
                        >
                          <p className="text-[11px] text-[var(--text-muted)]">{m.label}</p>
                          <p className="font-mono tabular-nums text-base font-semibold text-[var(--color-accent)] mt-0.5">
                            {m.val}
                          </p>
                          <p className="text-[10px] text-[var(--text-muted)]">{m.hint}</p>
                        </div>
                      ))}
                    </div>
                  </>
                )}

                {biostatTab === "rct" && (
                  <>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setCtrlEvents(45);
                          setCtrlTotal(180);
                          setExpEvents(27);
                          setExpTotal(180);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-dim)] text-[11px] font-medium hover:border-[var(--color-accent)]"
                      >
                        Steroids in TB Meningitis (Benefit)
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setCtrlEvents(12);
                          setCtrlTotal(400);
                          setExpEvents(24);
                          setExpTotal(400);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-dim)] text-[11px] font-medium hover:border-[var(--color-accent)]"
                      >
                        NSAID GI Bleed Harm (NNH)
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="p-3.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] space-y-2">
                        <p className="text-xs font-semibold text-[var(--text-primary)]">
                          Control Arm (Standard / Placebo)
                        </p>
                        <div className="grid grid-cols-2 gap-2 text-xs">
                          <label className="space-y-1">
                            <span className="text-[11px] text-[var(--text-muted)]">Events</span>
                            <input
                              type="number"
                              min={0}
                              max={ctrlTotal}
                              value={ctrlEvents}
                              onChange={(e) => setCtrlEvents(Math.max(0, Number(e.target.value)))}
                              className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-surface)] font-mono tabular-nums"
                            />
                          </label>
                          <label className="space-y-1">
                            <span className="text-[11px] text-[var(--text-muted)]">Total N</span>
                            <input
                              type="number"
                              min={1}
                              value={ctrlTotal}
                              onChange={(e) => setCtrlTotal(Math.max(1, Number(e.target.value)))}
                              className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-surface)] font-mono tabular-nums"
                            />
                          </label>
                        </div>
                        <p className="text-[11px] text-[var(--text-muted)] font-mono tabular-nums">
                          CER = {rctStats.cerPct.toFixed(1)}%
                        </p>
                      </div>

                      <div className="p-3.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] space-y-2">
                        <p className="text-xs font-semibold text-[var(--text-primary)]">
                          Experimental Arm (Intervention)
                        </p>
                        <div className="grid grid-cols-2 gap-2 text-xs">
                          <label className="space-y-1">
                            <span className="text-[11px] text-[var(--text-muted)]">Events</span>
                            <input
                              type="number"
                              min={0}
                              max={expTotal}
                              value={expEvents}
                              onChange={(e) => setExpEvents(Math.max(0, Number(e.target.value)))}
                              className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-surface)] font-mono tabular-nums"
                            />
                          </label>
                          <label className="space-y-1">
                            <span className="text-[11px] text-[var(--text-muted)]">Total N</span>
                            <input
                              type="number"
                              min={1}
                              value={expTotal}
                              onChange={(e) => setExpTotal(Math.max(1, Number(e.target.value)))}
                              className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-surface)] font-mono tabular-nums"
                            />
                          </label>
                        </div>
                        <p className="text-[11px] text-[var(--text-muted)] font-mono tabular-nums">
                          EER = {rctStats.eerPct.toFixed(1)}%
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div className="p-3 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)]">
                        <p className="text-[11px] text-[var(--text-muted)]">Relative Risk (RR)</p>
                        <p className="font-mono tabular-nums text-base font-semibold text-[var(--color-accent)] mt-0.5">
                          {rctStats.rr.toFixed(2)}
                        </p>
                        <p className="text-[10px] text-[var(--text-muted)]">EER / CER</p>
                      </div>
                      <div className="p-3 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)]">
                        <p className="text-[11px] text-[var(--text-muted)]">RRR / RRI</p>
                        <p className="font-mono tabular-nums text-base font-semibold text-[var(--color-accent)] mt-0.5">
                          {rctStats.rrrPct >= 0 ? `${rctStats.rrrPct.toFixed(1)}% ↓` : `${Math.abs(rctStats.rrrPct).toFixed(1)}% ↑`}
                        </p>
                        <p className="text-[10px] text-[var(--text-muted)]">(CER - EER) / CER</p>
                      </div>
                      <div className="p-3 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)]">
                        <p className="text-[11px] text-[var(--text-muted)]">
                          {rctStats.isHarm ? "ARI (Absolute Harm)" : "ARR (Absolute Benefit)"}
                        </p>
                        <p className="font-mono tabular-nums text-base font-semibold text-[var(--color-accent)] mt-0.5">
                          {rctStats.absDiffPct.toFixed(1)}%
                        </p>
                        <p className="text-[10px] text-[var(--text-muted)]">|CER - EER|</p>
                      </div>
                      <div className="p-3 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)]">
                        <p className="text-[11px] text-[var(--text-muted)]">
                          {rctStats.isHarm ? "NNH (To Harm)" : "NNT (To Treat)"}
                        </p>
                        <p
                          className={`font-mono tabular-nums text-base font-semibold mt-0.5 ${
                            rctStats.isHarm
                              ? "text-rose-600 dark:text-rose-400"
                              : "text-emerald-600 dark:text-emerald-400"
                          }`}
                        >
                          {rctStats.nntOrNnh !== null ? rctStats.nntOrNnh : "∞"}
                        </p>
                        <p className="text-[10px] text-[var(--text-muted)]">Rounded up (1 / ARR)</p>
                      </div>
                    </div>
                  </>
                )}

                {biostatTab === "fagan" && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => setFaganLr(Number(epiStats.lrPos.toFixed(2)) || 1)}
                        className="px-2.5 py-1 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-dim)] text-[11px] font-medium hover:border-[var(--color-accent)]"
                      >
                        Use 2×2 LR+ ({epiStats.lrPos.toFixed(2)})
                      </button>
                      <button
                        type="button"
                        onClick={() => setFaganLr(Math.max(0.02, Number(epiStats.lrNeg.toFixed(2))))}
                        className="px-2.5 py-1 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-dim)] text-[11px] font-medium hover:border-[var(--color-accent)]"
                      >
                        Use 2×2 LR− ({epiStats.lrNeg.toFixed(2)})
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setFaganPreProbPct(15);
                          setFaganLr(10);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-dim)] text-[11px] font-medium hover:border-[var(--color-accent)]"
                      >
                        Strong Rule-In (LR 10)
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="p-3.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] space-y-2">
                        <div className="flex justify-between text-xs">
                          <span className="font-medium text-[var(--text-muted)]">
                            Pre-Test Probability
                          </span>
                          <span className="font-mono tabular-nums font-bold text-[var(--color-accent)]">
                            {faganPreProbPct}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={1}
                          max={99}
                          value={faganPreProbPct}
                          onChange={(e) => setFaganPreProbPct(Number(e.target.value))}
                          className="w-full accent-[var(--color-accent)]"
                        />
                        <p className="text-[10.5px] text-[var(--text-muted)] font-mono tabular-nums">
                          Pre-test Odds = {faganStats.preOdds.toFixed(2)}
                        </p>
                      </div>

                      <div className="p-3.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] space-y-2">
                        <div className="flex justify-between text-xs">
                          <span className="font-medium text-[var(--text-muted)]">
                            Likelihood Ratio (LR)
                          </span>
                          <span className="font-mono tabular-nums font-bold text-[var(--color-accent)]">
                            {faganLr.toFixed(2)}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.05}
                          max={20}
                          step={0.05}
                          value={faganLr}
                          onChange={(e) => setFaganLr(Number(e.target.value))}
                          className="w-full accent-[var(--color-accent)]"
                        />
                        <p className="text-[10.5px] text-[var(--text-muted)] font-mono tabular-nums">
                          Post-test Odds = {faganStats.postOdds.toFixed(2)}
                        </p>
                      </div>
                    </div>

                    <div className="p-4 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] space-y-2.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[var(--text-primary)]">
                          Post-Test Probability Shift
                        </span>
                        <span className="font-mono tabular-nums font-bold text-base text-[var(--color-accent)]">
                          {faganStats.postProbPct.toFixed(1)}%{" "}
                          <span className="text-xs font-medium text-[var(--text-muted)]">
                            ({faganStats.shiftPct >= 0 ? "+" : ""}
                            {faganStats.shiftPct.toFixed(1)}%)
                          </span>
                        </span>
                      </div>
                      <div className="space-y-1.5 text-[10.5px] text-[var(--text-muted)]">
                        <div className="flex items-center gap-2">
                          <span className="w-16 shrink-0">Pre-test</span>
                          <div className="flex-1 h-2 rounded-full bg-[var(--bg-surface)] overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[var(--text-muted)]/50 transition-all"
                              style={{ width: `${faganPreProbPct}%` }}
                            />
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="w-16 shrink-0 font-semibold text-[var(--text-primary)]">
                            Post-test
                          </span>
                          <div className="flex-1 h-2.5 rounded-full bg-[var(--bg-surface)] overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[var(--color-accent)] transition-all"
                              style={{ width: `${Math.min(100, faganStats.postProbPct)}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 1B. BaDR Core: Bioethics & HPCSA Law Quick Anchors */}
            {activeCourse === "badr_core" && (
              <div className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-5 space-y-3">
                <div>
                  <h2 className="font-display text-base font-semibold">
                    UCT BaDR Bioethics & HPCSA Decision Anchors
                  </h2>
                  <p className="text-xs text-[var(--text-muted)]">
                    Drill core South African medical law & reflection rubrics, or practice a bioethics viva below
                  </p>
                </div>
                <div className="space-y-2">
                  {BADR_ETHICS_CHECKLIST.map((item) => (
                    <div
                      key={item.id}
                      className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] space-y-1"
                    >
                      <p className="text-xs font-semibold text-[var(--color-accent)]">
                        {item.title}
                      </p>
                      <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                        {item.rule}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 2. BaDR Clinical Skills & Family Med: Interactive OSCE Checklists */}
            {(activeCourse === "badr_clinical" ||
              activeCourse === "badr_family") &&
              activeStation && (
                <div className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-[11px] font-medium text-[var(--color-accent)]">
                        UCT OSCE Station Rubric ({activeStation.durationMinutes} min)
                      </span>
                      <h2 className="font-display text-base font-semibold">
                        {activeStation.title}
                      </h2>
                    </div>

                    <div className="flex gap-1.5">
                      {visibleStations.map((st) => (
                        <button
                          key={st.id}
                          onClick={() => setSelectedStationId(st.id)}
                          className={`px-2.5 py-1.5 rounded-xl text-xs font-medium ${
                            st.id === activeStation.id
                              ? "bg-[var(--color-accent)] text-white"
                              : "bg-[var(--bg-elevated)] text-[var(--text-primary)]"
                          }`}
                        >
                          {st.title.split(" (")[0]}
                        </button>
                      ))}
                    </div>
                  </div>

                  <p className="text-xs text-[var(--text-muted)] p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)]">
                    <strong className="font-medium text-[var(--text-primary)]">
                      Candidate Brief:{" "}
                    </strong>
                    {activeStation.scenario}
                  </p>

                  <div className="space-y-2">
                    {activeStation.steps.map((step, idx) => {
                      const key = `${activeStation.id}-${idx}`;
                      const done = !!checkedSteps[key];
                      return (
                        <button
                          key={key}
                          onClick={() =>
                            setCheckedSteps((p) => ({ ...p, [key]: !p[key] }))
                          }
                          className={`w-full text-left p-2.5 rounded-xl border flex items-start gap-2.5 text-xs transition-colors ${
                            done
                              ? "bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-400"
                              : "bg-[var(--bg-elevated)] border-[var(--border-dim)]"
                          }`}
                        >
                          {done ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                          ) : (
                            <Circle className="w-4 h-4 text-[var(--text-muted)] shrink-0 mt-0.5" />
                          )}
                          <span className={done ? "line-through opacity-80" : ""}>
                            {step}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <p className="text-xs font-mono tabular-nums text-[var(--color-accent)]">
                    OSCE Progress:{" "}
                    {
                      activeStation.steps.filter(
                        (_, i) => checkedSteps[`${activeStation.id}-${i}`]
                      ).length
                    }{" "}
                    / {activeStation.steps.length} marks scored
                  </p>
                </div>
              )}

            {/* 3. BaDR isiXhosa & Afrikaans: Searchable Clinical Phrasebank + Audio Pronunciation */}
            {(activeCourse === "badr_isixhosa" ||
              activeCourse === "badr_afrikaans") && (
              <div className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-5 space-y-4">
                <div>
                  <h2 className="font-display text-base font-semibold">
                    {activeCourse === "badr_isixhosa"
                      ? "Clinical isiXhosa Consultation Phrasebank"
                      : "Clinical Afrikaans Consultation Phrasebank"}
                  </h2>
                  <p className="text-xs text-[var(--text-muted)]">
                    Tap Listen to hear pronunciation, or click Practice to roleplay
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={phraseSearch}
                    onChange={(e) => setPhraseSearch(e.target.value)}
                    placeholder="Search English or phrase..."
                    className="flex-1 min-w-[160px] px-3 py-1.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-xs"
                  />
                  <div className="flex flex-wrap gap-1">
                    {PHRASE_CATEGORIES.map((cat) => (
                      <button
                        key={cat}
                        onClick={() => setPhraseCat(cat)}
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium whitespace-nowrap ${
                          phraseCat === cat
                            ? "bg-[var(--color-accent)] text-white"
                            : "bg-[var(--bg-elevated)] text-[var(--text-primary)]"
                        }`}
                      >
                        {cat === "all" ? "All" : cat}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2 max-h-[290px] overflow-y-auto pr-1">
                  {filteredPhrases.map((ph) => (
                    <div
                      key={ph.id}
                      className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] flex items-start justify-between gap-3"
                    >
                      <div className="space-y-0.5">
                        <p className="font-display text-sm font-semibold text-[var(--color-accent)]">
                          {ph.phrase}
                        </p>
                        <p className="text-xs font-medium text-[var(--text-primary)]">
                          {ph.english}
                        </p>
                        <p className="text-[11px] font-mono text-[var(--text-muted)]">
                          Pronunciation: {ph.phoneticGuide}
                        </p>
                        <p className="text-[11px] text-[var(--text-muted)]">
                          {ph.clinicalTip}
                        </p>
                      </div>
                      <div className="flex flex-col gap-1 shrink-0">
                        <button
                          onClick={() =>
                            speakPhrase(
                              ph.phrase,
                              activeCourse === "badr_afrikaans"
                                ? "af-ZA"
                                : "xh-ZA"
                            )
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-dim)] text-[11px] font-medium"
                        >
                          <Volume2 className="w-3 h-3" />
                          Listen
                        </button>
                        <button
                          onClick={() =>
                            handleSendOsceMessage(undefined, ph.phrase)
                          }
                          className="px-2.5 py-1 rounded-lg bg-[var(--color-accent-soft)] text-[var(--color-accent)] text-[11px] font-medium"
                        >
                          Practice
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Shared Interactive AI Consultation / Viva Simulator */}
            <div className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-5 space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-[var(--color-accent)]" />
                  <h2 className="font-display text-sm font-semibold">
                    {activeCourse === "ihs"
                      ? "IHS Viva & District Health Case Simulator"
                      : activeCourse === "badr_core"
                      ? "BaDR Bioethics & HPCSA Viva Simulator"
                      : activeCourse === "badr_isixhosa"
                      ? "Bilingual isiXhosa Patient & OSCE Examiner"
                      : activeCourse === "badr_afrikaans"
                      ? "Bilingual Afrikaans Patient & OSCE Examiner"
                      : "Simulated Patient & BaDR OSCE Grader"}
                  </h2>
                </div>
                {osceHistory.length === 0 && (
                  <button
                    onClick={() =>
                      handleSendOsceMessage(
                        undefined,
                        activeCourse === "badr_isixhosa"
                          ? "Molo mama, ndingugqirha waseUCT. Unjani namhlanje, yintoni ikhathazo lakho?"
                          : activeCourse === "badr_afrikaans"
                          ? "Goeie môre mevrou, ek is 'n UCT mediese student. Waarmee kan ek u vandag help?"
                          : activeCourse === "ihs"
                          ? "Walk me through an IHS SA District Health viva question on sensitivity vs PPV and primary healthcare referral pathways."
                          : activeCourse === "badr_core"
                          ? "Give me a BaDR bioethics viva scenario involving a 14-year-old requesting HIV/contraception confidentiality under the Children's Act."
                          : `Good morning, I'm a UCT student here to do ${activeStation?.title}. May I confirm your name and begin?`
                      )
                    }
                    className="px-3 py-1 rounded-xl bg-[var(--color-accent-soft)] text-xs font-medium text-[var(--color-accent)]"
                  >
                    Start Roleplay
                  </button>
                )}
              </div>

              <div className="space-y-2.5 max-h-[280px] overflow-y-auto pr-1">
                {osceHistory.length === 0 ? (
                  <p className="text-xs text-[var(--text-muted)] py-3">
                    Practice taking a history, breaking down 3-stage assessment, HPCSA ethics vivas, or consulting in isiXhosa / Afrikaans.
                  </p>
                ) : (
                  osceHistory.map((turn, idx) => (
                    <div
                      key={idx}
                      className={`p-3 rounded-xl text-xs space-y-1.5 ${
                        turn.role === "student"
                          ? "bg-[var(--color-accent-soft)] ml-8"
                          : "bg-[var(--bg-elevated)] border border-[var(--border-dim)] mr-4"
                      }`}
                    >
                      <span className="text-[11px] font-semibold text-[var(--color-accent)] block">
                        {turn.role === "student"
                          ? profile.preferredName || "You"
                          : activeCourse === "ihs" || activeCourse === "badr_core"
                          ? "UCT Examiner"
                          : "Western Cape Patient"}
                      </span>
                      <div className="prose-medical">
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>
                          {turn.text}
                        </ReactMarkdown>
                      </div>
                      {turn.translation && (
                        <p className="text-[11px] text-[var(--text-muted)] pt-1 border-t border-[var(--border-dim)]">
                          Translation: {turn.translation}
                        </p>
                      )}
                      {turn.examinerTip && (
                        <p className="text-[11px] text-emerald-700 dark:text-emerald-300">
                          Examiner Tip: {turn.examinerTip}
                        </p>
                      )}
                      {turn.suggestedNextPhrase && (
                        <button
                          type="button"
                          onClick={() =>
                            handleSendOsceMessage(
                              undefined,
                              turn.suggestedNextPhrase
                            )
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--color-accent-soft)] text-[var(--color-accent)] text-[11px] font-medium mt-1"
                        >
                          Try next: {turn.suggestedNextPhrase}
                        </button>
                      )}
                    </div>
                  ))
                )}
                {osceLoading && (
                  <div className="flex items-center gap-2 text-xs text-[var(--text-muted)] py-1">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--color-accent)]" />
                    Patient / examiner responding...
                  </div>
                )}
              </div>

              <form
                onSubmit={(e) => handleSendOsceMessage(e)}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={osceInput}
                  onChange={(e) => setOsceInput(e.target.value)}
                  placeholder={
                    activeCourse === "badr_isixhosa"
                      ? "Type your isiXhosa question (e.g., Kubuhlungu phi?)..."
                      : activeCourse === "badr_afrikaans"
                      ? "Type your Afrikaans question (e.g., Hoe lank het u die pyn?)..."
                      : "Ask the patient or answer the examiner..."
                  }
                  className="flex-1 px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-xs"
                />
                <button
                  type="submit"
                  disabled={osceLoading || !osceInput.trim()}
                  className="px-3.5 py-2 rounded-xl bg-[var(--color-accent)] text-white disabled:opacity-60 hover:brightness-110"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
      </div>
      )}

      <CloudDrivePicker
        isOpen={showCloudPicker}
        onClose={() => setShowCloudPicker(false)}
        contextLabel={`${getCourseMeta(upCourse, profile).shortTitle} Courses Hub`}
        supportedAiActions={["none", "quiz", "study_guide", "flashcards", "sort_cases"]}
        defaultAiAction="none"
        defaultProvider={cloudProviderDefault}
        maxPdfPages={2500}
        headerSlot={
          <div className="space-y-1.5">
            <span className="text-[11px] font-semibold text-[var(--text-primary)] block">
              Import Destination &amp; Organization
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div className="space-y-0.5">
                <label className="text-[10px] text-[var(--text-muted)] block">
                  Course
                </label>
                <select
                  aria-label="Cloud import course"
                  value={upCourse}
                  onChange={(e) => {
                    setUpCourse(e.target.value as CourseId);
                    setUpCaseId("");
                  }}
                  className="w-full px-2 py-1 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-surface)] text-[11px]"
                >
                  {allCourses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.shortTitle}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-0.5">
                <label className="text-[10px] text-[var(--text-muted)] block">
                  Semester / Period
                </label>
                <input
                  type="text"
                  list="common-term-suggestions"
                  value={upTerm}
                  onChange={(e) => setUpTerm(e.target.value)}
                  placeholder="e.g. Sem 5, Semester 1"
                  className="w-full px-2 py-1 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-surface)] text-[11px]"
                />
              </div>
              <div className="space-y-0.5">
                <label className="text-[10px] text-[var(--text-muted)] block">
                  Material Type
                </label>
                <select
                  aria-label="Cloud import material type"
                  value={upKind}
                  onChange={(e) =>
                    setUpKind(e.target.value as CourseResourceKind)
                  }
                  className="w-full px-2 py-1 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-surface)] text-[11px]"
                >
                  {COURSE_RESOURCE_KINDS.map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.short}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-0.5">
                <label className="text-[10px] text-[var(--text-muted)] block">
                  Clinical Case
                </label>
                <select
                  aria-label="Cloud import clinical case"
                  value={upCaseId}
                  onChange={(e) => setUpCaseId(e.target.value)}
                  className="w-full px-2 py-1 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-surface)] text-[11px]"
                >
                  <option value="">No specific case</option>
                  {cases.some((c) => !c.courseId || c.courseId === upCourse) && (
                    <optgroup label={`${getCourseMeta(upCourse, profile).shortTitle} Cases`}>
                      {cases
                        .filter((c) => !c.courseId || c.courseId === upCourse)
                        .map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.title}
                          </option>
                        ))}
                    </optgroup>
                  )}
                  {cases.some((c) => c.courseId && c.courseId !== upCourse) && (
                    <optgroup label="All Other Clinical Cases">
                      {cases
                        .filter((c) => c.courseId && c.courseId !== upCourse)
                        .map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.title} ({getCourseMeta(c.courseId!, profile).shortTitle})
                          </option>
                        ))}
                    </optgroup>
                  )}
                </select>
              </div>
            </div>
          </div>
        }
        onSelectFile={async (file) => {
          let vaultId: string | undefined;
          const candidateId = `cu-v-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
          const blob =
            file.rawFile ||
            new Blob([file.content], { type: file.mimeType || "text/plain" });
          const saved = await saveVaultFilePayload(
            candidateId,
            blob,
            file.content,
            file.pageTexts
          );
          if (saved) vaultId = candidateId;

          onAddUpload({
            courseId: upCourse,
            kind: upKind,
            termPeriod: upTerm,
            caseId: upCaseId || undefined,
            title: file.title,
            content: file.content.slice(0, vaultId ? 6000 : 24000),
            vaultId,
            fileName: file.fileName,
            mimeType: file.mimeType,
            sizeBytes: file.sizeBytes || blob.size,
            numPages: file.numPages,
            bookmarks: file.bookmarks,
          });
        }}
        onSelectFiles={async (
          pickedFiles: CloudPickedFile[],
          aiAction: CloudAiAction
        ) => {
          const addedUploads = [];
          for (const file of pickedFiles) {
            const kindGuess = guessKindFromName(file.title, upKind);
            let vaultId: string | undefined;
            const candidateId = `cu-v-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
            const blob =
              file.rawFile ||
              new Blob([file.content], { type: file.mimeType || "text/plain" });
            const saved = await saveVaultFilePayload(
              candidateId,
              blob,
              file.content,
              file.pageTexts
            );
            if (saved) vaultId = candidateId;

            onAddUpload({
              courseId: upCourse,
              kind: kindGuess,
              termPeriod: upTerm,
              caseId: upCaseId || undefined,
              title: file.title,
              content: file.content.slice(0, vaultId ? 6000 : 24000),
              vaultId,
              fileName: file.fileName,
              mimeType: file.mimeType,
              sizeBytes: file.sizeBytes || blob.size,
              numPages: file.numPages,
              bookmarks: file.bookmarks,
            });
            addedUploads.push({
              title: file.title,
              content: file.content.slice(0, 40000),
              kind: kindGuess,
              termPeriod: upTerm,
            });
          }

          const combinedText = addedUploads
            .map((u) => `=== ${u.title} ===\n${u.content}`)
            .join("\n\n");

          if (aiAction === "quiz") {
            await handleRunCourseStudio("quiz", combinedText);
          } else if (aiAction === "study_guide") {
            await handleRunCourseStudio("brief", combinedText);
          } else if (aiAction === "flashcards") {
            await handleSendCourseToRecall(combinedText);
          } else if (aiAction === "sort_cases") {
            await handleSortCourseIntoCases(addedUploads);
          }
        }}
      />

      {sortToast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-40 flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-[var(--bg-elevated)] border border-emerald-500/40 shadow-lg text-xs font-medium text-[var(--text-primary)] animate-fadeIn"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
          <span className="max-w-[280px] truncate">{sortToast}</span>
          {lastImportedBankTitle && onOpenMcqBank && (
            <button
              type="button"
              onClick={() => {
                const target = lastImportedBankTitle;
                setSortToast(null);
                setLastImportedBankTitle(null);
                onOpenMcqBank(target, activeCourse);
              }}
              className="px-2 py-0.5 rounded-md bg-[var(--color-accent)] text-white text-[11px] font-semibold hover:brightness-110 whitespace-nowrap cursor-pointer"
            >
              Practice Q-Bank →
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setSortToast(null);
              setLastImportedBankTitle(null);
            }}
            className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
      {visualUpload && (
        <VisualDocumentViewerModal
          title={visualUpload.title}
          fileName={visualUpload.fileName || `${visualUpload.title}.pdf`}
          vaultId={visualUpload.vaultId}
          specialty={getCourseMeta(visualUpload.courseId).title}
          numPages={visualUpload.numPages}
          onClose={() => setVisualUpload(null)}
          onSaveCardsToRecall={(title, specialty, cards) => {
            onSaveCardsToRecall(title, specialty, cards);
            setVisualUpload(null);
          }}
          onOcrExtracted={(extractedText) => {
            if (onUpdateUpload) {
              onUpdateUpload(visualUpload.id, { content: extractedText.slice(0, 60000) });
            }
            setSortToast(`OCR indexed text for "${visualUpload.title}"!`);
          }}
        />
      )}
    </div>
  );
};

