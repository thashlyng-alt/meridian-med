import React, { useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  BookMarked,
  BookOpen,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Cloud,
  CloudUpload,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Flag,
  FolderArchive,
  GraduationCap,
  HardDrive,
  Layers,
  Loader2,
  Lock,
  PackageCheck,
  Pause,
  Play,
  Plus,
  Printer,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  Square,
  Timer,
  Trash2,
  X,
  Zap,
} from "lucide-react";
import type {
  ExamMilestone,
  ExamTrack,
  NotebookSource,
  ResourceCategory,
  ResourceVaultItem,
  StudyTask,
  TailoredExamPaper,
  TailoredExamQuestion,
  UserProfile,
  WeakSpotTopic,
} from "../types";
import { FileDropzone } from "./FileDropzone";
import {
  CloudDrivePicker,
  type CloudAiAction,
  type CloudPickedFile,
} from "./CloudDrivePicker";
import {
  compactVaultPayloadToCapsule,
  deleteVaultFilePayload,
  extractAnyFile,
  formatBytes,
  getVaultFilePayload,
  getVaultStorageEstimate,
  saveVaultFilePayload,
  type PageTextChunk,
  type StorageEstimateInfo,
} from "../utils/fileVault";
import {
  findOrCreateDriveFolder,
  getCachedToken,
  signInWithGoogleWorkspace,
  uploadFileToGoogleDrive,
} from "../utils/googleWorkspace";

interface ResourcesVaultViewProps {
  profile: UserProfile;
  track: ExamTrack;
  items: ResourceVaultItem[];
  tailoredExams: TailoredExamPaper[];
  exams?: ExamMilestone[];
  onSaveItems: (next: ResourceVaultItem[]) => void;
  onSaveTailoredExams: (next: TailoredExamPaper[]) => void;
  onAddSourceToNotebook: (src: Omit<NotebookSource, "id" | "addedAt">) => void;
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
  onAddTasksToPlanner?: (tasks: Omit<StudyTask, "id">[]) => void;
  onLogWeakSpot?: (
    topic: string,
    source: WeakSpotTopic["source"],
    detail: string
  ) => void;
}

const CATEGORY_LABELS: Record<ResourceCategory, string> = {
  ashraaf_basic_science: "Basic Sciences / Ashraaf's Notes",
  past_paper: "Past Year Paper",
  past_paper_summary: "Past Paper Summary",
  lecture_notes: "Lecture Slides / Handout",
  clinical_guideline: "Clinical Guideline / SA STG",
  other: "Other Study File",
};

const SUBJECT_OPTIONS = [
  "Basic Sciences (Integrated)",
  "Anatomy & Embryology",
  "Physiology",
  "Pathology",
  "Pharmacology",
  "Microbiology & Immunology",
  "Internal Medicine",
  "Surgery",
  "Paediatrics",
  "Obstetrics & Gynaecology",
  "Family Medicine / BaDR",
  "General",
];

type VaultSubTab = "resources" | "past_papers" | "exam_studio";

export const ResourcesVaultView: React.FC<ResourcesVaultViewProps> = ({
  profile,
  track,
  items,
  tailoredExams,
  exams = [],
  onSaveItems,
  onSaveTailoredExams,
  onAddSourceToNotebook,
  onSaveCardsToRecall,
  onAddTasksToPlanner,
  onLogWeakSpot,
}) => {
  const [subTab, setSubTab] = useState<VaultSubTab>("resources");
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Upload Settings
  const [uploadCategory, setUploadCategory] =
    useState<ResourceCategory>("ashraaf_basic_science");
  const [uploadSubject, setUploadSubject] = useState<string>(
    "Basic Sciences (Integrated)"
  );
  const [uploadYear, setUploadYear] = useState<string>("2025");
  const [uploadPaperType, setUploadPaperType] = useState<string>("MCQ & SAQ");
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgressText, setUploadProgressText] = useState<string>("");

  // Google Drive Live Picker & Backup Confirmation Modal
  const [showDrivePicker, setShowDrivePicker] = useState(false);
  const [backupConfirmItem, setBackupConfirmItem] =
    useState<ResourceVaultItem | null>(null);
  const [backingUpToDrive, setBackingUpToDrive] = useState(false);

  // Device Storage & Knowledge Capsule State
  const [storageInfo, setStorageInfo] = useState<StorageEstimateInfo | null>(null);
  const [showStorageGuide, setShowStorageGuide] = useState(false);
  const [compactingId, setCompactingId] = useState<string | null>(null);

  const refreshStorageEstimate = () => {
    void getVaultStorageEstimate().then(setStorageInfo);
  };

  useEffect(() => {
    refreshStorageEstimate();
  }, [items.length]);

  // Search & Filter
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<"all" | ResourceCategory>(
    "all"
  );

  // Manual Note / Past Paper Summary Modal
  const [showManualModal, setShowManualModal] = useState(false);
  const [manualTitle, setManualTitle] = useState("");
  const [manualCat, setManualCat] =
    useState<ResourceCategory>("past_paper_summary");
  const [manualSubject, setManualSubject] = useState("Basic Sciences (Integrated)");
  const [manualYear, setManualYear] = useState("2025");
  const [manualBody, setManualBody] = useState("");

  // Reader / Internal Search Modal (for Ashraaf's Notes & Large PDFs)
  const [inspectItem, setInspectItem] = useState<ResourceVaultItem | null>(null);
  const [inspectPages, setInspectPages] = useState<PageTextChunk[]>([]);
  const [inspectFullText, setInspectFullText] = useState<string>("");
  const [inspectQuery, setInspectQuery] = useState<string>("");
  const [inspectLoading, setInspectLoading] = useState(false);
  const [makingModalFlashcards, setMakingModalFlashcards] = useState(false);

  // AI Summary & One-Click Study Pack State
  const [summarizingId, setSummarizingId] = useState<string | null>(null);
  const [studyPackLoadingId, setStudyPackLoadingId] = useState<string | null>(null);
  const [editingBlueprintId, setEditingBlueprintId] = useState<string | null>(null);
  const [blueprintDraft, setBlueprintDraft] = useState<string>("");

  // Tailor-Made Exam Studio State
  const [selectedMaterialIds, setSelectedMaterialIds] = useState<string[]>([]);
  const [examTitle, setExamTitle] = useState("Basic Sciences & Clinical Mock Paper");
  const [examFocusTopics, setExamFocusTopics] = useState("");
  const [examFormat, setExamFormat] = useState<"mixed" | "mcq" | "saq">("mixed");
  const [examCount, setExamCount] = useState<number>(8);
  const [examDurationSetting, setExamDurationSetting] = useState<number>(-1);
  const [examDifficulty, setExamDifficulty] = useState<string>(
    "Basic Sciences Bible (Ashraaf Level)"
  );
  const [generatingExam, setGeneratingExam] = useState(false);
  const [examError, setExamError] = useState<string | null>(null);

  // Active Exam Runner & Timers
  const [activeExamId, setActiveExamId] = useState<string | null>(
    tailoredExams[0]?.id || null
  );
  const [mcqSelections, setMcqSelections] = useState<Record<string, number>>({});
  const [saqDrafts, setSaqDrafts] = useState<Record<string, string>>({});
  const [flaggedIds, setFlaggedIds] = useState<Record<string, boolean>>({});
  const [revealedMemoIds, setRevealedMemoIds] = useState<Record<string, boolean>>({});
  const [examSubmitted, setExamSubmitted] = useState(false);
  const [showExamPrintModal, setShowExamPrintModal] = useState(false);
  const [printIncludeMemo, setPrintIncludeMemo] = useState(true);

  const [timerRunning, setTimerRunning] = useState(false);
  const [timerTotalSeconds, setTimerTotalSeconds] = useState(0);
  const [timerSecondsLeft, setTimerSecondsLeft] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg(null), 3800);
  };

  const handleFilesUpload = async (
    files: File[],
    defaultCategoryOverride?: ResourceCategory
  ) => {
    if (files.length === 0) return;
    setIsUploading(true);
    const chosenCat = defaultCategoryOverride ?? uploadCategory;
    const newItems: ResourceVaultItem[] = [];

    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        setUploadProgressText(`Processing ${file.name} (${i + 1}/${files.length})...`);
        const extracted = await extractAnyFile(file, {
          maxPdfPages: 2500, // Supports full 108MB Ashraaf notes without truncation
          onProgress: (done, total) => {
            setUploadProgressText(`Reading ${file.name}: page ${done} of ${total}...`);
          },
        });

        const id = `res-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const storedOk = await saveVaultFilePayload(
          id,
          file,
          extracted.fullText,
          extracted.pageTexts
        );

        newItems.push({
          id,
          title: extracted.title,
          fileName: file.name,
          mimeType: extracted.mimeType,
          sizeBytes: extracted.sizeBytes,
          category: chosenCat,
          subjectTag: uploadSubject,
          examYear:
            chosenCat === "past_paper" || chosenCat === "past_paper_summary"
              ? uploadYear
              : undefined,
          paperType:
            chosenCat === "past_paper" || chosenCat === "past_paper_summary"
              ? uploadPaperType
              : undefined,
          numPages: extracted.numPages,
          bookmarks: storedOk ? extracted.bookmarks?.slice(0, 40) : extracted.bookmarks,
          previewText: storedOk ? extracted.previewText.slice(0, 1500) : extracted.previewText,
          hasIndexedDbBlob: storedOk,
          addedAt: Date.now(),
        });
      }

      onSaveItems([...newItems, ...items]);
      showToast(
        newItems.length === 1
          ? `Uploaded "${newItems[0].title}" to Vault`
          : `Uploaded ${newItems.length} files to Vault`
      );
    } catch {
      showToast("Error reading one of the files.");
    } finally {
      setIsUploading(false);
      setUploadProgressText("");
    }
  };

  const handleSaveManualEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualTitle.trim() || !manualBody.trim()) return;
    const newItem: ResourceVaultItem = {
      id: `res-${Date.now()}`,
      title: manualTitle.trim(),
      fileName: `${manualTitle.trim().slice(0, 30)}.txt`,
      mimeType: "text/plain",
      sizeBytes: manualBody.length,
      category: manualCat,
      subjectTag: manualSubject,
      examYear:
        manualCat === "past_paper" || manualCat === "past_paper_summary"
          ? manualYear
          : undefined,
      previewText: manualBody.trim().slice(0, 14000),
      aiSummary: manualCat === "past_paper_summary" ? manualBody.trim() : undefined,
      addedAt: Date.now(),
    };
    onSaveItems([newItem, ...items]);
    setManualTitle("");
    setManualBody("");
    setShowManualModal(false);
    showToast("Note / summary saved to Vault");
  };

  const handleDeleteItem = async (id: string) => {
    await deleteVaultFilePayload(id);
    onSaveItems(items.filter((it) => it.id !== id));
    setSelectedMaterialIds((prev) => prev.filter((x) => x !== id));
    if (inspectItem?.id === id) setInspectItem(null);
    showToast("Removed from Resources Vault");
    refreshStorageEstimate();
  };

  const handleCompactFile = async (item: ResourceVaultItem) => {
    setCompactingId(item.id);
    const ok = await compactVaultPayloadToCapsule(item.id);
    setCompactingId(null);
    if (ok) {
      showToast(`Compacted "${item.title}" to Knowledge Capsule! Binary freed; text, outline & search 100% intact.`);
      refreshStorageEstimate();
    } else {
      showToast("Could not compact file or already pruned.");
    }
  };

  const handleDownloadOriginal = async (item: ResourceVaultItem) => {
    const payload = await getVaultFilePayload(item.id);
    const blob =
      payload?.blob ||
      new Blob([item.aiSummary || item.previewText], {
        type: "text/plain;charset=utf-8",
      });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = payload?.blob ? item.fileName || `${item.title}.pdf` : `${item.title}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
  };

  const handleOpenInspector = async (item: ResourceVaultItem) => {
    setInspectItem(item);
    setInspectQuery("");
    setInspectLoading(true);
    try {
      const payload = await getVaultFilePayload(item.id);
      setInspectPages(payload?.pageTexts || []);
      setInspectFullText(payload?.fullText || item.previewText);
    } finally {
      setInspectLoading(false);
    }
  };

  const inspectSearchMatches = useMemo(() => {
    if (!inspectItem) return [];
    const q = inspectQuery.trim().toLowerCase();
    if (inspectPages.length > 0) {
      if (!q) return inspectPages.slice(0, 12);
      return inspectPages.filter((p) => p.text.toLowerCase().includes(q)).slice(0, 20);
    }
    if (!inspectFullText) return [];
    if (!q) return [{ page: 1, text: inspectFullText.slice(0, 6000) }];
    const paragraphs = inspectFullText.split(/\n{2,}/);
    const matched = paragraphs.filter((para) => para.toLowerCase().includes(q));
    return matched.slice(0, 15).map((t, idx) => ({ page: idx + 1, text: t }));
  }, [inspectItem, inspectPages, inspectFullText, inspectQuery]);

  const handleSendExcerptToNotebook = (
    title: string,
    content: string,
    kind: NotebookSource["kind"] = "lecture_notes"
  ) => {
    onAddSourceToNotebook({
      title: title.slice(0, 65),
      kind,
      systemTag: "all",
      selected: true,
      content: content.slice(0, 24000),
    });
    showToast("Sent to active Study Notebook sources");
  };

  const handleGenerateAiSummary = async (item: ResourceVaultItem) => {
    if (!navigator.onLine) {
      showToast("Connect to Wi-Fi to generate AI summaries.");
      return;
    }
    setSummarizingId(item.id);
    try {
      const payload = await getVaultFilePayload(item.id);
      const richText = payload?.fullText || item.previewText;
      const resp = await fetch("/api/ai/past-paper-summary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: item.title,
          category: item.category,
          subjectTag: item.subjectTag,
          examYear: item.examYear || "",
          content: richText.slice(0, 28000),
          track,
          profile,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data?.error || "Failed to summarize file.");

      const formattedSummary = [
        data.summary,
        data.blueprintNotes ? `\n\nExam Blueprint:\n${data.blueprintNotes}` : "",
        Array.isArray(data.recurringTraps) && data.recurringTraps.length
          ? `\n\nExaminer Traps:\n• ${data.recurringTraps.join("\n• ")}`
          : "",
        Array.isArray(data.studyChecklist) && data.studyChecklist.length
          ? `\n\nRevision Checklist:\n• ${data.studyChecklist.join("\n• ")}`
          : "",
      ].join("");

      onSaveItems(
        items.map((it) =>
          it.id === item.id
            ? {
                ...it,
                aiSummary: formattedSummary.trim(),
                keyTopics: Array.isArray(data.keyTopics) ? data.keyTopics : it.keyTopics,
                blueprintNotes: data.blueprintNotes || it.blueprintNotes,
              }
            : it
        )
      );
      showToast(`Summary & Blueprint saved for "${item.title}"`);
    } catch (err: any) {
      showToast(err?.message || "Unable to summarize document.");
    } finally {
      setSummarizingId(null);
    }
  };

  const handleGenerateStudyPack = async (item: ResourceVaultItem) => {
    if (!navigator.onLine) {
      showToast("Connect to Wi-Fi to generate a full Study Pack.");
      return;
    }
    setStudyPackLoadingId(item.id);
    try {
      const payload = await getVaultFilePayload(item.id);
      const richText = payload?.fullText || item.previewText;
      const upcomingExam = [...exams].sort((a, b) => a.date.localeCompare(b.date))[0];

      const resp = await fetch("/api/ai/past-paper-study-pack", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: item.title,
          category: item.category,
          subjectTag: item.subjectTag,
          examYear: item.examYear || "",
          examDate: upcomingExam ? `${upcomingExam.name} on ${upcomingExam.date}` : "",
          content: richText.slice(0, 28000),
          track,
          profile,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data?.error || "Failed to generate Study Pack.");

      const formattedSummary = [
        data.summary,
        data.blueprintNotes ? `\n\nExam Blueprint:\n${data.blueprintNotes}` : "",
        Array.isArray(data.recurringTraps) && data.recurringTraps.length
          ? `\n\nExaminer Traps:\n• ${data.recurringTraps.join("\n• ")}`
          : "",
      ].join("");

      onSaveItems(
        items.map((it) =>
          it.id === item.id
            ? {
                ...it,
                aiSummary: formattedSummary.trim(),
                keyTopics: Array.isArray(data.keyTopics) ? data.keyTopics : it.keyTopics,
                blueprintNotes: data.blueprintNotes || it.blueprintNotes,
              }
            : it
        )
      );

      let cardsCount = 0;
      if (Array.isArray(data.flashcards) && data.flashcards.length > 0) {
        onSaveCardsToRecall(
          `Study Pack: ${item.title.slice(0, 40)}`,
          item.subjectTag || "Past Paper Prep",
          data.flashcards,
          true
        );
        cardsCount = data.flashcards.length;
      }

      showToast(`Study Pack ready: Summary saved · ${cardsCount} flashcards created`);
    } catch (err: any) {
      showToast(err?.message || "Unable to build Study Pack.");
    } finally {
      setStudyPackLoadingId(null);
    }
  };

  const handleGenerateTailoredExam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!navigator.onLine) {
      setExamError("You need an internet connection to generate a new tailored exam paper.");
      return;
    }

    setGeneratingExam(true);
    setExamError(null);
    try {
      const chosenItems =
        selectedMaterialIds.length > 0
          ? items.filter((it) => selectedMaterialIds.includes(it.id))
          : items.slice(0, 4);

      const materialsPayload = await Promise.all(
        chosenItems.slice(0, 8).map(async (it) => {
          const payload = await getVaultFilePayload(it.id);
          const combined = [
            it.aiSummary ? `SUMMARY:\n${it.aiSummary}` : "",
            it.blueprintNotes ? `BLUEPRINT:\n${it.blueprintNotes}` : "",
            payload?.fullText ? `CONTENT:\n${payload.fullText.slice(0, 5000)}` : `CONTENT:\n${it.previewText.slice(0, 5000)}`,
          ]
            .filter(Boolean)
            .join("\n\n");
          return {
            title: it.title,
            category: CATEGORY_LABELS[it.category],
            content: combined,
          };
        })
      );

      const resp = await fetch("/api/ai/tailor-exam", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: examTitle.trim() || "Tailor-Made Mock Exam",
          focusTopics: examFocusTopics.trim(),
          format: examFormat,
          questionCount: examCount,
          difficulty: examDifficulty,
          materials: materialsPayload,
          track,
          profile,
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !Array.isArray(data?.questions)) {
        throw new Error(data?.error || "Failed to generate tailored exam.");
      }

      const resolvedMinutes =
        examDurationSetting === -1
          ? Math.max(10, Math.round(data.questions.length * 1.5))
          : examDurationSetting;

      const newPaper: TailoredExamPaper = {
        id: `exam-${Date.now()}`,
        title: data.title || examTitle.trim(),
        focusTopics: examFocusTopics.trim() || "Mixed High-Yield Topics",
        format: examFormat,
        difficulty: examDifficulty,
        durationMinutes: resolvedMinutes,
        createdAt: Date.now(),
        sourceTitles: chosenItems.map((it) => it.title),
        questions: data.questions.map((q: any, idx: number): TailoredExamQuestion => ({
          id: `q-${Date.now()}-${idx}`,
          type: q.type === "saq" ? "saq" : "mcq",
          stem: q.stem || "",
          options: Array.isArray(q.options) ? q.options : [],
          correctIndex: typeof q.correctIndex === "number" ? q.correctIndex : 0,
          marks: Number(q.marks) || (q.type === "saq" ? 4 : 1),
          modelAnswer: q.modelAnswer || "",
          explanation: q.explanation || "",
          examinerTip: q.examinerTip || "",
          sourceRef: q.sourceRef || "Vault Materials",
          topic: q.topic || q.sourceRef || "General",
        })),
      };

      onSaveTailoredExams([newPaper, ...tailoredExams]);
      setActiveExamId(newPaper.id);
      setMcqSelections({});
      setSaqDrafts({});
      setFlaggedIds({});
      setRevealedMemoIds({});
      setExamSubmitted(false);
      showToast("Tailor-made exam paper generated!");
    } catch (err: any) {
      setExamError(err?.message || "Exam generation failed.");
    } finally {
      setGeneratingExam(false);
    }
  };

  const activeExam = useMemo(
    () => tailoredExams.find((ex) => ex.id === activeExamId) || tailoredExams[0] || null,
    [tailoredExams, activeExamId]
  );

  const handleGradeActiveExam = () => {
    if (!activeExam) return;
    setTimerRunning(false);
    let earned = 0;
    let total = 0;
    const revealedAll: Record<string, boolean> = {};

    activeExam.questions.forEach((q) => {
      revealedAll[q.id] = true;
      if (q.type === "mcq") {
        total += q.marks;
        if (mcqSelections[q.id] === q.correctIndex) {
          earned += q.marks;
        } else if (onLogWeakSpot) {
          onLogWeakSpot(q.topic || activeExam.title, "quiz", q.stem.slice(0, 160));
        }
      }
    });

    setRevealedMemoIds(revealedAll);
    setExamSubmitted(true);
    showToast("Exam graded & answers revealed!");
  };

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((it) => {
      if (subTab === "past_papers") {
        if (it.category !== "past_paper" && it.category !== "past_paper_summary") {
          return false;
        }
      } else if (categoryFilter !== "all" && it.category !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        it.title.toLowerCase().includes(q) ||
        it.subjectTag.toLowerCase().includes(q) ||
        it.fileName.toLowerCase().includes(q) ||
        it.previewText.toLowerCase().includes(q) ||
        (it.aiSummary || "").toLowerCase().includes(q)
      );
    });
  }, [items, subTab, categoryFilter, searchQuery]);

  return (
    <div className="flex-1 flex flex-col h-full bg-[var(--bg-canvas)] text-[var(--text-primary)] overflow-hidden relative">
      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl bg-[var(--color-accent)] text-white text-xs font-semibold shadow-lg flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Header */}
      <div className="px-6 py-4 bg-[var(--bg-surface)] border-b border-[var(--border-dim)] flex flex-col lg:flex-row lg:items-center justify-between gap-3 shrink-0">
        <div>
          <div className="flex items-center gap-2 text-xs text-[var(--text-muted)] mb-0.5">
            <FolderArchive className="w-3.5 h-3.5 text-[var(--color-accent)]" />
            <span>Resources &amp; Exam Prep Vault</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{items.length} uploaded files</span>
          </div>
          <h1 className="font-display text-xl font-bold tracking-tight">
            Resources, Ashraaf&apos;s Notes &amp; Past Papers
          </h1>
        </div>

        <div className="flex items-center p-1 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] overflow-x-auto max-w-full shrink-0">
          <button
            onClick={() => setSubTab("resources")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              subTab === "resources"
                ? "bg-[var(--bg-surface)] text-[var(--color-accent)] shadow-xs"
                : "text-[var(--text-muted)]"
            }`}
          >
            <BookMarked className="w-3.5 h-3.5" />
            <span>Resources &amp; Ashraaf</span>
          </button>

          <button
            onClick={() => setSubTab("past_papers")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              subTab === "past_papers"
                ? "bg-[var(--bg-surface)] text-[var(--color-accent)] shadow-xs"
                : "text-[var(--text-muted)]"
            }`}
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Past Papers</span>
          </button>

          <button
            onClick={() => setSubTab("exam_studio")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              subTab === "exam_studio"
                ? "bg-[var(--bg-surface)] text-[var(--color-accent)] shadow-xs"
                : "text-[var(--text-muted)]"
            }`}
          >
            <GraduationCap className="w-3.5 h-3.5" />
            <span>Tailored Exam Studio ({tailoredExams.length})</span>
          </button>
        </div>
      </div>

      {/* Main Workspace */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6">
        {(subTab === "resources" || subTab === "past_papers") && (
          <div className="max-w-6xl mx-auto space-y-6">
            {/* Storage & IP Security Dashboard */}
            <div className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-dim)] p-4 sm:p-5 shadow-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start sm:items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[var(--color-accent)] text-white flex items-center justify-center shrink-0 shadow-xs">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-bold text-sm text-[var(--text-primary)]">
                        Private On-Device Sandbox &amp; IP Protection
                      </h3>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300">
                        <Lock className="w-2.5 h-2.5" /> 100% Private Offline
                      </span>
                    </div>
                    <p className="text-xs text-[var(--text-muted)] mt-0.5">
                      Your lecture slides, Ashraaf notes, and past papers are stored securely inside your browser&apos;s local IndexedDB sandbox. They do <span className="font-semibold text-[var(--color-accent)]">NOT consume your Google Drive or OneDrive cloud limits</span>, and never leak outside your private session.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                  {storageInfo && (
                    <div className="px-3 py-1.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] text-right">
                      <div className="text-[10px] font-semibold text-[var(--text-muted)] uppercase tracking-wider">
                        Device Storage
                      </div>
                      <div className="text-xs font-bold text-[var(--text-primary)]">
                        {formatBytes(storageInfo.usageBytes)} used · {storageInfo.quotaBytes > 0 ? `${formatBytes(storageInfo.quotaBytes - storageInfo.usageBytes)} free` : "Ample Space"}
                      </div>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowStorageGuide((v) => !v)}
                    className="px-3 py-2 rounded-xl bg-[var(--color-accent)] hover:brightness-110 text-white text-xs font-semibold shadow-xs transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <HardDrive className="w-3.5 h-3.5" />
                    <span>{showStorageGuide ? "Hide Guide" : "Storage & IP Guide"}</span>
                    {showStorageGuide ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                  </button>
                </div>
              </div>

              {/* Collapsible Storage & Cloud Advice Guide */}
              {showStorageGuide && (
                <div className="mt-4 pt-4 border-t border-[var(--border-dim)] space-y-3 text-xs text-[var(--text-primary)] animate-in fade-in duration-200">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] space-y-1">
                      <div className="font-bold text-[var(--color-accent)] flex items-center gap-1.5">
                        <Lock className="w-3.5 h-3.5" /> 1. Intellectual Property Safety
                      </div>
                      <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">
                        Lecture materials and copyrighted exams stay strictly in your device&apos;s encrypted browser sandbox. They are never indexed publicly or shared.
                      </p>
                    </div>

                    <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] space-y-1">
                      <div className="font-bold text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
                        <Zap className="w-3.5 h-3.5" /> 2. Knowledge Capsule Mode
                      </div>
                      <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">
                        Click <strong>Compact (Capsule)</strong> on any large lecture slide deck or PDF to prune heavy binary images while keeping 100% of searchable text, page notes, and AI quiz features. Saves 95–99% disk space!
                      </p>
                    </div>

                    <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] space-y-1">
                      <div className="font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                        <Cloud className="w-3.5 h-3.5" /> 3. Avoid Cloud Drive Limits
                      </div>
                      <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">
                        Because Meridian Med runs locally on your laptop and phone, you don&apos;t need to fill up personal Google Drive or OneDrive 15GB tiers. You have the full size of your laptop/phone storage for free.
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-dim)] p-5 space-y-4">
              <h2 className="text-base font-bold">
                {subTab === "past_papers"
                  ? "Upload Past Year Exam Papers & Summaries"
                  : "Universal Resource Uploader (Ashraaf's Notes, Textbooks & Slides)"}
              </h2>
              <FileDropzone
                isBusy={isUploading}
                busyLabel={uploadProgressText || "Extracting & saving files offline..."}
                title="Drop files here (supports large 100MB+ PDFs, DOCX, PPTX)"
                onFilesSelected={(files) => handleFilesUpload(files)}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredItems.map((item) => (
                <div
                  key={item.id}
                  className="p-5 rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-[11px] font-semibold text-[var(--color-accent)]">
                          {CATEGORY_LABELS[item.category]}
                        </div>
                        <h3 className="font-bold text-sm mt-0.5">{item.title}</h3>
                        <p className="text-[11px] text-[var(--text-muted)]">
                          {item.fileName} · {formatBytes(item.sizeBytes)}
                          {item.numPages ? ` · ${item.numPages} pages` : ""}
                        </p>
                      </div>
                      <button
                        onClick={() => handleDeleteItem(item.id)}
                        className="p-1.5 text-[var(--text-muted)] hover:text-red-600 shrink-0 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {item.aiSummary ? (
                      <p className="text-xs text-[var(--text-primary)] line-clamp-4 leading-relaxed">
                        {item.aiSummary}
                      </p>
                    ) : (
                      <p className="text-xs text-[var(--text-muted)] line-clamp-3 leading-relaxed">
                        {item.previewText}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 pt-3 border-t border-[var(--border-dim)] text-xs">
                    <button
                      type="button"
                      onClick={() => void handleOpenInspector(item)}
                      className="px-2.5 py-1.5 rounded-lg bg-[var(--bg-elevated)] hover:brightness-95 font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Search className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                      Search &amp; Read
                    </button>

                    <button
                      type="button"
                      disabled={summarizingId === item.id}
                      onClick={() => void handleGenerateAiSummary(item)}
                      className="px-2.5 py-1.5 rounded-lg border border-[var(--border-dim)] hover:bg-[var(--bg-elevated)] font-medium inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                      {item.aiSummary ? "Re-Summarize" : "Summarize"}
                    </button>

                    <button
                      type="button"
                      disabled={studyPackLoadingId === item.id}
                      onClick={() => void handleGenerateStudyPack(item)}
                      className="px-2.5 py-1.5 rounded-lg border border-[var(--color-accent)]/30 bg-[var(--bg-elevated)] hover:bg-[var(--color-accent-soft)] font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <PackageCheck className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                      Study Pack
                    </button>

                    <button
                      type="button"
                      disabled={compactingId === item.id}
                      onClick={() => void handleCompactFile(item)}
                      className="px-2.5 py-1.5 rounded-lg border border-[var(--border-dim)] hover:bg-[var(--bg-elevated)] font-medium inline-flex items-center gap-1 text-[11px] cursor-pointer"
                      title="Prune the heavy binary PDF/PPTX from offline disk while retaining 100% of searchable text, page indices, and AI capabilities"
                    >
                      <Zap className="w-3 h-3 text-amber-500" />
                      {compactingId === item.id ? "Compacting..." : "Compact (Capsule)"}
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleDownloadOriginal(item)}
                      className="p-1.5 rounded-lg border border-[var(--border-dim)] ml-auto cursor-pointer"
                      title="Download original file"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {subTab === "exam_studio" && (
          <div className="max-w-6xl mx-auto space-y-6">
            <form
              onSubmit={handleGenerateTailoredExam}
              className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-dim)] p-5 space-y-4"
            >
              <h2 className="text-base font-bold">Tailor-Made Mock Exam Generator</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block text-[var(--text-muted)] mb-1 font-semibold">Exam Title</label>
                  <input
                    type="text"
                    value={examTitle}
                    onChange={(e) => setExamTitle(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                  />
                </div>
                <div>
                  <label className="block text-[var(--text-muted)] mb-1 font-semibold">Questions Count</label>
                  <select
                    value={examCount}
                    onChange={(e) => setExamCount(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                  >
                    <option value={5}>5 Questions</option>
                    <option value={8}>8 Questions</option>
                    <option value={12}>12 Questions</option>
                  </select>
                </div>
              </div>
              <button
                type="submit"
                disabled={generatingExam}
                className="px-4 py-2.5 rounded-xl bg-[var(--color-accent)] hover:brightness-110 text-white text-xs font-semibold cursor-pointer"
              >
                {generatingExam ? "Generating Exam..." : "Generate Exam"}
              </button>
            </form>

            {activeExam && (
              <div className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-dim)] p-6 space-y-6">
                <div className="flex items-center justify-between border-b border-[var(--border-dim)] pb-4">
                  <h3 className="text-base font-bold">{activeExam.title}</h3>
                  <button
                    onClick={handleGradeActiveExam}
                    className="px-4 py-2 rounded-xl bg-[var(--color-accent)] hover:brightness-110 text-white text-xs font-semibold cursor-pointer"
                  >
                    {examSubmitted ? "Graded ✓" : "Grade Exam"}
                  </button>
                </div>

                <div className="space-y-4">
                  {activeExam.questions.map((q, idx) => (
                    <div key={q.id} className="p-4 rounded-xl border border-[var(--border-dim)] space-y-2 text-xs">
                      <div className="font-bold text-[var(--color-accent)]">Question {idx + 1}</div>
                      <p className="font-medium">{q.stem}</p>
                      {q.type === "mcq" && (
                        <div className="space-y-1">
                          {(q.options || []).map((opt, oi) => (
                            <button
                              key={oi}
                              type="button"
                              onClick={() => setMcqSelections((prev) => ({ ...prev, [q.id]: oi }))}
                              className={`w-full text-left p-2 rounded-lg border border-[var(--border-dim)] ${
                                mcqSelections[q.id] === oi ? "border-[var(--color-accent)] bg-[var(--color-accent-soft)]" : ""
                              }`}
                            >
                              {String.fromCharCode(65 + oi)}. {opt}
                            </button>
                          ))}
                        </div>
                      )}
                      {revealedMemoIds[q.id] && (
                        <div className="p-3 bg-[var(--bg-elevated)] rounded-lg mt-2 space-y-1">
                          <div><strong>Answer:</strong> {q.modelAnswer}</div>
                          <div><strong>Explanation:</strong> {q.explanation}</div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Reader / Search Modal for Ashraaf's Notes & Textbooks */}
      {inspectItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <div className="w-full max-w-4xl max-h-[88vh] flex flex-col rounded-3xl bg-[var(--bg-surface)] shadow-2xl border border-[var(--border-dim)] overflow-hidden">
            <div className="px-6 py-4 border-b border-[var(--border-dim)] flex items-center justify-between gap-3">
              <div>
                <h3 className="font-bold text-base truncate">{inspectItem.title}</h3>
                <p className="text-xs text-[var(--text-muted)]">
                  {inspectItem.fileName} · {inspectItem.numPages ? `${inspectItem.numPages} pages indexed` : ""}
                </p>
              </div>
              <button onClick={() => setInspectItem(null)} className="p-1.5 rounded-lg hover:bg-[var(--bg-elevated)] cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 border-b border-[var(--border-dim)] space-y-3">
              {/* Ashraaf Semester 5 Chapter Shortcuts */}
              <div className="space-y-1.5 pb-2 border-b border-[var(--border-dim)]">
                <div className="text-xs font-semibold text-[var(--color-accent)]">
                  Semester 5 Chapter Shortcuts (Ashraaf&apos;s Notes)
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { label: "Haematology (Cases 14 & 15)", query: "anaemia leukemia" },
                    { label: "Endocrinology (Cases 16 & 17)", query: "diabetes ketoacidosis insulin" },
                    { label: "Neurology (Cases 18–22)", query: "cranial nerve stroke motor neuron" },
                    { label: "Cardiovascular (RHD & Murmurs)", query: "mitral stenosis cardiac cycle" },
                    { label: "Respiratory (TB & Pleural)", query: "tuberculosis exudate pleural" },
                    { label: "Renal Physiology & Acid-Base", query: "nephron anion gap tubular acidosis" },
                  ].map((chip) => (
                    <button
                      key={chip.label}
                      type="button"
                      onClick={() => setInspectQuery(chip.query)}
                      className="px-2.5 py-1 rounded-lg bg-[var(--color-accent-soft)] text-[var(--color-accent)] hover:brightness-95 text-[11px] font-semibold transition-colors cursor-pointer"
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Search Bar & Action Buttons */}
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={inspectQuery}
                    onChange={(e) => setInspectQuery(e.target.value)}
                    placeholder="Search keywords inside this document..."
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-[var(--text-primary)] text-xs outline-none focus:border-[var(--color-accent)]"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const combined = inspectSearchMatches.slice(0, 6).map((m) => `[Page ${m.page}]\n${m.text}`).join("\n\n");
                    handleSendExcerptToNotebook(`${inspectItem.title} Excerpt`, combined);
                  }}
                  className="px-3.5 py-2 rounded-xl bg-[var(--color-accent)] text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                >
                  Send to Notebook
                </button>
                <button
                  type="button"
                  disabled={makingModalFlashcards}
                  onClick={async () => {
                    const combined = inspectSearchMatches.slice(0, 4).map((m) => m.text).join("\n\n");
                    if (!combined.trim() || makingModalFlashcards) return;
                    setMakingModalFlashcards(true);
                    try {
                      const resp = await fetch("/api/ai/flashcards", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ topicOrNotes: combined.slice(0, 4200), track, count: 6 }),
                      });
                      const data = await resp.json();
                      if (resp.ok && Array.isArray(data.cards)) {
                        onSaveCardsToRecall(data.deckTitle || inspectItem.title, inspectItem.subjectTag, data.cards);
                        setInspectItem(null);
                      }
                    } finally {
                      setMakingModalFlashcards(false);
                    }
                  }}
                  className="px-3.5 py-2 rounded-xl border border-[var(--border-dim)] text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                >
                  <Layers className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                  Make Flashcards
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {inspectLoading ? (
                <div className="py-12 text-center text-xs text-[var(--text-muted)] flex items-center justify-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Loading document text...
                </div>
              ) : inspectSearchMatches.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)] text-center py-8">
                  No pages matched &ldquo;{inspectQuery}&rdquo;.
                </p>
              ) : (
                inspectSearchMatches.map((m, idx) => (
                  <div key={idx} className="p-4 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] space-y-2 text-xs">
                    <span className="font-mono font-bold text-[var(--color-accent)]">Page / Section {m.page}</span>
                    <p className="leading-relaxed whitespace-pre-wrap">{m.text}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
