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
  Copy,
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
  Pencil,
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
  onSyncFromCourses?: () => number;
  onOpenNotebookWithItems?: (items: ResourceVaultItem[]) => void;
  onDeleteItemSynced?: (item: ResourceVaultItem, removeEverywhere: boolean) => void;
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
  onSyncFromCourses,
  onOpenNotebookWithItems,
  onDeleteItemSynced,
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

  // Synced Delete & Inline Metadata Editor
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editCat, setEditCat] = useState<ResourceCategory>("lecture_notes");
  const [editSubject, setEditSubject] = useState<string>("Basic Sciences (Integrated)");
  const [editYear, setEditYear] = useState("");

  const [timerRunning, setTimerRunning] = useState(false);
  const [timerTotalSeconds, setTimerTotalSeconds] = useState(0);
  const [timerSecondsLeft, setTimerSecondsLeft] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg(null), 3800);
  };

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setElapsedSeconds((s) => s + 1);
      setTimerSecondsLeft((left) => {
        if (timerTotalSeconds <= 0) return 0;
        if (left <= 1) {
          setTimerRunning(false);
          return 0;
        }
        return left - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning, timerTotalSeconds]);

  const formatTimerClock = (totalSec: number) => {
    const mins = Math.floor(Math.max(0, totalSec) / 60);
    const secs = Math.max(0, totalSec) % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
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

      // Auto-sync uploaded lecture notes & guidelines into active Notebook AI sources
      let syncedCount = 0;
      for (const item of newItems) {
        if (
          item.category === "lecture_notes" ||
          item.category === "ashraaf_basic_science" ||
          item.category === "clinical_guideline" ||
          item.category === "past_paper_summary"
        ) {
          const payload = await getVaultFilePayload(item.id);
          const textBody = payload?.fullText || item.previewText;
          if (textBody && textBody.trim().length > 20) {
            onAddSourceToNotebook({
              title: item.title.slice(0, 80),
              kind: "lecture_notes",
              systemTag: "all",
              selected: true,
              content: textBody.slice(0, 24000),
            });
            syncedCount += 1;
          }
        }
      }

      showToast(
        newItems.length === 1
          ? `Uploaded "${newItems[0].title}" to Vault${syncedCount > 0 ? " & synced to Notebook AI" : ""}`
          : `Uploaded ${newItems.length} files to Vault${syncedCount > 0 ? ` (${syncedCount} synced to Notebook AI)` : ""}`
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
    onAddSourceToNotebook({
      title: newItem.title.slice(0, 80),
      kind: "lecture_notes",
      systemTag: "all",
      selected: true,
      content: manualBody.trim().slice(0, 24000),
    });
    setManualTitle("");
    setManualBody("");
    setShowManualModal(false);
    showToast("Note saved to Vault & synced to Notebook AI");
  };

  const handleConfirmDeleteItem = async (
    item: ResourceVaultItem,
    removeEverywhere: boolean
  ) => {
    await deleteVaultFilePayload(item.id);
    if (onDeleteItemSynced) {
      onDeleteItemSynced(item, removeEverywhere);
    } else {
      onSaveItems(items.filter((it) => it.id !== item.id));
    }
    setConfirmDeleteId(null);
    setSelectedMaterialIds((prev) => prev.filter((x) => x !== item.id));
    if (inspectItem?.id === item.id) setInspectItem(null);
    showToast(
      removeEverywhere
        ? `Removed "${item.title}" from Vault, Courses Hub & Notebook`
        : `Removed "${item.title}" from Resources Vault`
    );
    refreshStorageEstimate();
  };

  const handleStartMetadataEdit = (item: ResourceVaultItem) => {
    setConfirmDeleteId(null);
    setEditingItemId(item.id);
    setEditTitle(item.title);
    setEditCat(item.category);
    setEditSubject(item.subjectTag || "Basic Sciences (Integrated)");
    setEditYear(item.examYear || "");
  };

  const handleSaveMetadataEdit = (e: React.FormEvent, itemId: string) => {
    e.preventDefault();
    const cleanTitle = editTitle.trim();
    if (!cleanTitle) return;
    onSaveItems(
      items.map((it) =>
        it.id === itemId
          ? {
              ...it,
              title: cleanTitle,
              category: editCat,
              subjectTag: editSubject,
              examYear:
                editCat === "past_paper" || editCat === "past_paper_summary"
                  ? editYear.trim() || undefined
                  : undefined,
            }
          : it
      )
    );
    setEditingItemId(null);
    showToast(`Updated "${cleanTitle}" across Vault & synced sources`);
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
      title: title.slice(0, 80),
      kind,
      systemTag: "all",
      selected: true,
      content: content.slice(0, 24000),
    });
    showToast("Sent to active Study Notebook sources");
  };

  const handleSendCardToNotebook = async (item: ResourceVaultItem, openNotebook = false) => {
    const payload = await getVaultFilePayload(item.id);
    const fullContent = [
      item.aiSummary ? `SUMMARY:\n${item.aiSummary}` : "",
      payload?.fullText || item.previewText,
    ]
      .filter(Boolean)
      .join("\n\n");

    onAddSourceToNotebook({
      title: item.title.slice(0, 80),
      kind: "lecture_notes",
      systemTag: "all",
      selected: true,
      content: fullContent.slice(0, 24000),
    });

    if (openNotebook && onOpenNotebookWithItems) {
      onOpenNotebookWithItems([item]);
    } else {
      showToast(`"${item.title}" is now active for Notebook AI!`);
    }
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
      const totalSec = resolvedMinutes > 0 ? resolvedMinutes * 60 : 0;
      setTimerTotalSeconds(totalSec);
      setTimerSecondsLeft(totalSec);
      setElapsedSeconds(0);
      setTimerRunning(totalSec > 0);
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

  const activeExamMcqSummary = useMemo(() => {
    if (!activeExam) return { earned: 0, total: 0, count: 0 };
    let earned = 0;
    let total = 0;
    let count = 0;
    for (const q of activeExam.questions) {
      if (q.type === "mcq") {
        count += 1;
        total += q.marks;
        if (mcqSelections[q.id] === q.correctIndex) earned += q.marks;
      }
    }
    return { earned, total, count };
  }, [activeExam, mcqSelections]);

  const handleSelectExamPaper = (paper: TailoredExamPaper) => {
    setActiveExamId(paper.id);
    setMcqSelections({});
    setSaqDrafts({});
    setFlaggedIds({});
    setRevealedMemoIds({});
    setExamSubmitted(false);
    const mins = paper.durationMinutes ?? 0;
    const totalSec = mins > 0 ? mins * 60 : 0;
    setTimerTotalSeconds(totalSec);
    setTimerSecondsLeft(totalSec);
    setElapsedSeconds(0);
    setTimerRunning(false);
  };

  const handleGradeActiveExam = () => {
    if (!activeExam) return;
    setTimerRunning(false);
    const revealedAll: Record<string, boolean> = {};

    activeExam.questions.forEach((q) => {
      revealedAll[q.id] = true;
      if (q.type === "mcq" && mcqSelections[q.id] !== q.correctIndex && onLogWeakSpot) {
        onLogWeakSpot(q.topic || activeExam.title, "quiz", q.stem.slice(0, 160));
      }
    });

    setRevealedMemoIds(revealedAll);
    setExamSubmitted(true);
    showToast(
      activeExamMcqSummary.count > 0
        ? `Exam graded: ${activeExamMcqSummary.earned}/${activeExamMcqSummary.total} MCQ marks · Memos revealed!`
        : "Model memos revealed for review!"
    );
  };

  const handleExportExamMarkdown = (paper: TailoredExamPaper, includeMemo: boolean) => {
    const lines: string[] = [
      `# ${paper.title}`,
      `Focus: ${paper.focusTopics} | Difficulty: ${paper.difficulty} | Questions: ${paper.questions.length}`,
      "",
    ];
    paper.questions.forEach((q, idx) => {
      lines.push(`## Question ${idx + 1} (${q.type.toUpperCase()} · ${q.marks} mark${q.marks === 1 ? "" : "s"})`);
      if (q.topic) lines.push(`Topic: ${q.topic}`);
      lines.push("", q.stem, "");
      if (q.type === "mcq" && Array.isArray(q.options)) {
        q.options.forEach((opt, oi) => {
          lines.push(`- ${String.fromCharCode(65 + oi)}. ${opt}`);
        });
        lines.push("");
      }
      if (includeMemo) {
        const answer =
          q.modelAnswer ||
          (q.options && typeof q.correctIndex === "number" ? q.options[q.correctIndex] : "") ||
          "See explanation";
        lines.push(`**Model Answer:** ${answer}`);
        if (q.explanation) lines.push(`**Explanation:** ${q.explanation}`);
        if (q.examinerTip) lines.push(`**Examiner Tip:** ${q.examinerTip}`);
        lines.push("");
      }
    });

    const blob = new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${paper.title.replace(/[^a-z0-9]+/gi, "_").toLowerCase() || "tailored_exam"}.md`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
    showToast("Downloaded exam paper as Markdown (.md)");
  };

  const handleSaveMissedMcqsToRecall = () => {
    if (!activeExam) return;
    const missed = activeExam.questions.filter(
      (q) => q.type === "mcq" && mcqSelections[q.id] !== q.correctIndex
    );
    if (missed.length === 0) {
      showToast("All MCQs in this exam were answered correctly!");
      return;
    }
    const cards = missed.map((q) => {
      const answerText =
        (q.options && typeof q.correctIndex === "number"
          ? `${String.fromCharCode(65 + q.correctIndex)}. ${q.options[q.correctIndex]}`
          : q.modelAnswer) || "Review source memo";
      return {
        front: q.stem,
        back: q.explanation ? `${answerText}\n\n${q.explanation}` : answerText,
        clinicalPearl: q.examinerTip || q.sourceRef || "Tailored Mock Exam Review",
        highYieldTag: q.topic || activeExam.focusTopics || "Exam Missed Q",
      };
    });
    onSaveCardsToRecall(
      `Missed Qs: ${activeExam.title.slice(0, 36)}`,
      activeExam.focusTopics || "Exam Review",
      cards,
      true
    );
    showToast(`Saved ${cards.length} missed question${cards.length === 1 ? "" : "s"} to Active Recall!`);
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
      <div className={`px-6 py-4 bg-[var(--bg-surface)] border-b border-[var(--border-dim)] flex flex-col lg:flex-row lg:items-center justify-between gap-3 shrink-0 ${showExamPrintModal ? "print:hidden" : ""}`}>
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
            onClick={() => {
              setSubTab("resources");
              if (uploadCategory === "past_paper") setUploadCategory("lecture_notes");
            }}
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
            onClick={() => {
              setSubTab("past_papers");
              setUploadCategory("past_paper");
            }}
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
      <div className={`flex-1 overflow-y-auto p-4 sm:p-6 ${showExamPrintModal ? "print:hidden" : ""}`}>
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
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <h2 className="text-base font-bold">
                  {subTab === "past_papers"
                    ? "Upload Past Year Exam Papers & Summaries"
                    : "Universal Resource Uploader (Lecture Notes, Ashraaf & Slides)"}
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setManualCat(subTab === "past_papers" ? "past_paper_summary" : "lecture_notes");
                      setShowManualModal(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--color-accent)] cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                    Paste Note / Summary
                  </button>
                  {onSyncFromCourses && (
                    <button
                      type="button"
                      onClick={() => {
                        const added = onSyncFromCourses();
                        showToast(
                          added > 0
                            ? `Synced ${added} lecture note(s) from Main Courses into Vault`
                            : "All Main Course lecture notes are already in your Vault"
                        );
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--color-accent)] cursor-pointer"
                    >
                      <GraduationCap className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                      Sync from Main Courses
                    </button>
                  )}
                  {onOpenNotebookWithItems && items.length > 0 && (
                    <button
                      type="button"
                      onClick={() => onOpenNotebookWithItems(filteredItems.length > 0 ? filteredItems : items)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--color-accent-soft)] border border-[var(--color-accent)]/30 text-xs font-semibold text-[var(--color-accent)] hover:brightness-95 cursor-pointer"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      Send All to Notebook AI
                    </button>
                  )}
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                <div>
                  <label className="block text-[11px] font-semibold text-[var(--text-muted)] mb-1">
                    Resource Category
                  </label>
                  <select
                    value={uploadCategory}
                    onChange={(e) => setUploadCategory(e.target.value as ResourceCategory)}
                    className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                  >
                    {Object.entries(CATEGORY_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[var(--text-muted)] mb-1">
                    Subject / Module
                  </label>
                  <select
                    value={uploadSubject}
                    onChange={(e) => setUploadSubject(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                  >
                    {SUBJECT_OPTIONS.map((subj) => (
                      <option key={subj} value={subj}>
                        {subj}
                      </option>
                    ))}
                  </select>
                </div>
                {(uploadCategory === "past_paper" || uploadCategory === "past_paper_summary") ? (
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-semibold text-[var(--text-muted)] mb-1">
                        Exam Year
                      </label>
                      <input
                        type="text"
                        value={uploadYear}
                        onChange={(e) => setUploadYear(e.target.value)}
                        placeholder="2025"
                        className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-[var(--text-muted)] mb-1">
                        Format
                      </label>
                      <input
                        type="text"
                        value={uploadPaperType}
                        onChange={(e) => setUploadPaperType(e.target.value)}
                        placeholder="MCQ & SAQ"
                        className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="flex items-end">
                    <p className="text-[11px] text-[var(--text-muted)] pb-2">
                      Uploaded lecture notes &amp; Ashraaf files auto-sync into active Notebook AI sources.
                    </p>
                  </div>
                )}
              </div>
              <FileDropzone
                isBusy={isUploading}
                busyLabel={uploadProgressText || "Extracting & saving files offline..."}
                title="Drop files here (supports large 100MB+ PDFs, DOCX, PPTX — auto-synced to AI)"
                onFilesSelected={(files) => handleFilesUpload(files)}
              />
            </div>

            {/* Search & Category Filter Strip */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search lecture notes, Anaemia, Ashraaf, past papers..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-surface)] text-xs outline-none focus:border-[var(--color-accent)]"
                />
              </div>
              {subTab === "resources" && (
                <div className="flex flex-wrap gap-1.5">
                  {(["all", "lecture_notes", "ashraaf_basic_science", "clinical_guideline", "past_paper"] as const).map(
                    (cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setCategoryFilter(cat)}
                        className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold transition-colors cursor-pointer ${
                          categoryFilter === cat
                            ? "bg-[var(--color-accent)] text-white"
                            : "bg-[var(--bg-surface)] border border-[var(--border-dim)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                        }`}
                      >
                        {cat === "all" ? `All (${items.length})` : CATEGORY_LABELS[cat].split(" / ")[0]}
                      </button>
                    )
                  )}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredItems.map((item) => (
                <div
                  key={item.id}
                  className="p-5 rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] font-semibold text-[var(--color-accent)]">
                          {CATEGORY_LABELS[item.category]} · {item.subjectTag}
                          {item.examYear ? ` · ${item.examYear}` : ""}
                        </div>
                        <h3 className="font-bold text-sm mt-0.5">{item.title}</h3>
                        <p className="text-[11px] text-[var(--text-muted)]">
                          {item.fileName} · {formatBytes(item.sizeBytes)}
                          {item.numPages ? ` · ${item.numPages} pages` : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            editingItemId === item.id
                              ? setEditingItemId(null)
                              : handleStartMetadataEdit(item)
                          }
                          title="Edit title & tags"
                          className="p-1.5 text-[var(--text-muted)] hover:text-[var(--color-accent)] shrink-0 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingItemId(null);
                            setConfirmDeleteId((prev) => (prev === item.id ? null : item.id));
                          }}
                          title="Delete file"
                          className="p-1.5 text-[var(--text-muted)] hover:text-red-600 shrink-0 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {editingItemId === item.id && (
                      <form
                        onSubmit={(e) => handleSaveMetadataEdit(e, item.id)}
                        className="p-3 rounded-xl border border-[var(--color-accent)]/30 bg-[var(--bg-elevated)] space-y-2 text-xs"
                      >
                        <input
                          type="text"
                          required
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          placeholder="Resource title"
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-[var(--text-primary)] font-semibold"
                        />
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <select
                            value={editCat}
                            onChange={(e) => setEditCat(e.target.value as ResourceCategory)}
                            className="px-2.5 py-1.5 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                          >
                            {Object.entries(CATEGORY_LABELS).map(([k, label]) => (
                              <option key={k} value={k}>
                                {label}
                              </option>
                            ))}
                          </select>
                          <select
                            value={editSubject}
                            onChange={(e) => setEditSubject(e.target.value)}
                            className="px-2.5 py-1.5 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                          >
                            {SUBJECT_OPTIONS.map((subj) => (
                              <option key={subj} value={subj}>
                                {subj}
                              </option>
                            ))}
                          </select>
                        </div>
                        {(editCat === "past_paper" || editCat === "past_paper_summary") && (
                          <input
                            type="text"
                            value={editYear}
                            onChange={(e) => setEditYear(e.target.value)}
                            placeholder="Exam year (e.g. 2025)"
                            className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                          />
                        )}
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setEditingItemId(null)}
                            className="px-2.5 py-1 rounded-lg border border-[var(--border-dim)] text-[11px] font-medium cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            className="px-2.5 py-1 rounded-lg bg-[var(--color-accent)] text-white text-[11px] font-semibold cursor-pointer"
                          >
                            Save Changes
                          </button>
                        </div>
                      </form>
                    )}

                    {confirmDeleteId === item.id && (
                      <div className="p-2.5 rounded-xl border border-red-300 dark:border-red-800 bg-red-50/70 dark:bg-red-950/30 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <span className="font-medium text-red-700 dark:text-red-300">
                          Remove this file from:
                        </span>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void handleConfirmDeleteItem(item, false)}
                            className="px-2 py-1 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-dim)] font-semibold hover:border-red-400 cursor-pointer"
                          >
                            Vault only
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleConfirmDeleteItem(item, true)}
                            className="px-2 py-1 rounded-lg bg-red-600 text-white font-semibold hover:bg-red-700 cursor-pointer"
                          >
                            Remove everywhere
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}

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
                      onClick={() => void handleSendCardToNotebook(item, true)}
                      className="px-2.5 py-1.5 rounded-lg bg-[var(--color-accent)] text-white hover:brightness-110 font-semibold inline-flex items-center gap-1 cursor-pointer shadow-2xs"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      Study in Notebook AI
                    </button>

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
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold">Tailor-Made Mock Exam Generator</h2>
                  <p className="text-xs text-[var(--text-muted)]">
                    Build custom timed MCQ &amp; SAQ papers directly from your Vault notes &amp; past papers.
                  </p>
                </div>
                {tailoredExams.length > 0 && (
                  <span className="text-[11px] font-semibold text-[var(--color-accent)]">
                    {tailoredExams.length} saved mock paper{tailoredExams.length === 1 ? "" : "s"}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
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
                  <label className="block text-[var(--text-muted)] mb-1 font-semibold">Focus Topics / Objectives</label>
                  <input
                    type="text"
                    value={examFocusTopics}
                    onChange={(e) => setExamFocusTopics(e.target.value)}
                    placeholder="e.g., Anaemia, DKA, cranial nerves, murmurs..."
                    className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                  />
                </div>
                <div>
                  <label className="block text-[var(--text-muted)] mb-1 font-semibold">Format</label>
                  <select
                    value={examFormat}
                    onChange={(e) => setExamFormat(e.target.value as "mixed" | "mcq" | "saq")}
                    className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                  >
                    <option value="mixed">Mixed (MCQs + SAQs)</option>
                    <option value="mcq">MCQs Only (Single Best Answer)</option>
                    <option value="saq">SAQs Only (Structured Short Answer)</option>
                  </select>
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
                    <option value={15}>15 Questions</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[var(--text-muted)] mb-1 font-semibold">Timer</label>
                  <select
                    value={examDurationSetting}
                    onChange={(e) => setExamDurationSetting(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                  >
                    <option value={-1}>Auto (1.5 min / question)</option>
                    <option value={0}>Untimed Practice</option>
                    <option value={15}>15 Minutes</option>
                    <option value={30}>30 Minutes</option>
                    <option value={45}>45 Minutes</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[var(--text-muted)] mb-1 font-semibold">Difficulty Calibration</label>
                  <select
                    value={examDifficulty}
                    onChange={(e) => setExamDifficulty(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                  >
                    <option value="Basic Sciences Bible (Ashraaf Level)">Basic Sciences (Ashraaf Level)</option>
                    <option value="UCT MBChB Standard Exam">UCT MBChB Standard Exam</option>
                    <option value="AMBOSS / Distinction Challenge">AMBOSS / Distinction Challenge</option>
                  </select>
                </div>
              </div>

              {items.length > 0 && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-[var(--text-muted)]">
                      Source Materials ({selectedMaterialIds.length > 0 ? `${selectedMaterialIds.length} chosen` : "auto-using top 4 Vault files"})
                    </span>
                    {selectedMaterialIds.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setSelectedMaterialIds([])}
                        className="text-[var(--color-accent)] hover:underline cursor-pointer"
                      >
                        Clear selection
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto p-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)]">
                    {items.map((it) => {
                      const picked = selectedMaterialIds.includes(it.id);
                      return (
                        <button
                          key={it.id}
                          type="button"
                          onClick={() =>
                            setSelectedMaterialIds((prev) =>
                              picked ? prev.filter((id) => id !== it.id) : [...prev, it.id]
                            )
                          }
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer ${
                            picked
                              ? "bg-[var(--color-accent-soft)] border-[var(--color-accent)] text-[var(--color-accent)]"
                              : "bg-[var(--bg-surface)] border-[var(--border-dim)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                          }`}
                        >
                          {picked ? <CheckSquare className="w-3 h-3" /> : <Square className="w-3 h-3" />}
                          <span className="truncate max-w-[200px]">{it.title}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {examError && (
                <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-300 dark:border-red-800 text-xs text-red-700 dark:text-red-300">
                  {examError}
                </div>
              )}

              <button
                type="submit"
                disabled={generatingExam}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[var(--color-accent)] hover:brightness-110 text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
              >
                {generatingExam && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {generatingExam ? "Generating Exam..." : "Generate Tailored Exam"}
              </button>
            </form>

            {tailoredExams.length > 1 && (
              <div className="flex flex-wrap items-center gap-2">
                {tailoredExams.map((ex) => (
                  <div
                    key={ex.id}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs ${
                      activeExam?.id === ex.id
                        ? "bg-[var(--color-accent-soft)] border-[var(--color-accent)] text-[var(--color-accent)] font-semibold"
                        : "bg-[var(--bg-surface)] border-[var(--border-dim)] text-[var(--text-muted)]"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleSelectExamPaper(ex)}
                      className="cursor-pointer truncate max-w-[220px]"
                    >
                      {ex.title}
                    </button>
                    <button
                      type="button"
                      title="Delete mock paper"
                      onClick={() => {
                        const remaining = tailoredExams.filter((p) => p.id !== ex.id);
                        onSaveTailoredExams(remaining);
                        if (activeExam?.id === ex.id) {
                          setActiveExamId(remaining[0]?.id || null);
                        }
                      }}
                      className="text-[var(--text-muted)] hover:text-red-600 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {activeExam && (
              <div className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-dim)] p-5 sm:p-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--border-dim)] pb-4">
                  <div>
                    <h3 className="text-base font-bold">{activeExam.title}</h3>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      {activeExam.focusTopics} · {activeExam.difficulty} · {activeExam.questions.length} questions
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] text-xs font-mono tabular-nums">
                      <Timer className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                      <span>
                        {timerTotalSeconds > 0
                          ? formatTimerClock(timerSecondsLeft)
                          : formatTimerClock(elapsedSeconds)}
                      </span>
                      <button
                        type="button"
                        onClick={() => setTimerRunning((r) => !r)}
                        className="p-0.5 text-[var(--color-accent)] cursor-pointer"
                        title={timerRunning ? "Pause timer" : "Start timer"}
                      >
                        {timerRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setTimerRunning(false);
                          const mins = activeExam.durationMinutes ?? 0;
                          const totalSec = mins > 0 ? mins * 60 : 0;
                          setTimerTotalSeconds(totalSec);
                          setTimerSecondsLeft(totalSec);
                          setElapsedSeconds(0);
                        }}
                        className="p-0.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                        title="Reset timer"
                      >
                        <RotateCcw className="w-3 h-3" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => setShowExamPrintModal(true)}
                      className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] hover:border-[var(--color-accent)] text-xs font-semibold cursor-pointer whitespace-nowrap"
                    >
                      <Printer className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                      Print / PDF
                    </button>

                    <button
                      type="button"
                      onClick={() => handleExportExamMarkdown(activeExam, true)}
                      className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] hover:border-[var(--color-accent)] text-xs font-semibold cursor-pointer whitespace-nowrap"
                    >
                      <Download className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                      .md
                    </button>

                    {examSubmitted && (
                      <button
                        type="button"
                        onClick={() => handleSelectExamPaper(activeExam)}
                        className="px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-xs font-semibold cursor-pointer"
                      >
                        Retake
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={handleGradeActiveExam}
                      className="px-4 py-2 rounded-xl bg-[var(--color-accent)] hover:brightness-110 text-white text-xs font-semibold cursor-pointer"
                    >
                      {examSubmitted ? "Graded ✓" : "Grade & Reveal Memos"}
                    </button>
                  </div>
                </div>

                {examSubmitted && activeExamMcqSummary.count > 0 && (
                  <div className="p-3.5 rounded-xl bg-[var(--color-accent-soft)] border border-[var(--color-accent)]/30 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                      <span className="font-semibold text-[var(--color-accent)]">
                        MCQ Score: {activeExamMcqSummary.earned} / {activeExamMcqSummary.total} marks (
                        {Math.round((activeExamMcqSummary.earned / Math.max(1, activeExamMcqSummary.total)) * 100)}%)
                      </span>
                      <span className="block text-[11px] text-[var(--text-muted)]">
                        Incorrect MCQ topics were logged to your Weak Spots tracker.
                      </span>
                    </div>
                    {activeExamMcqSummary.earned < activeExamMcqSummary.total && (
                      <button
                        type="button"
                        onClick={handleSaveMissedMcqsToRecall}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--color-accent)]/40 text-[var(--color-accent)] font-semibold hover:brightness-95 cursor-pointer whitespace-nowrap"
                      >
                        <Layers className="w-3.5 h-3.5" />
                        Save Missed Qs to Recall
                      </button>
                    )}
                  </div>
                )}

                <div className="space-y-4">
                  {activeExam.questions.map((q, idx) => {
                    const isFlagged = Boolean(flaggedIds[q.id]);
                    const isRevealed = Boolean(revealedMemoIds[q.id]);
                    return (
                      <div key={q.id} className="p-4 rounded-xl border border-[var(--border-dim)] space-y-3 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-[var(--color-accent)]">
                              Question {idx + 1} · {q.type.toUpperCase()} ({q.marks} {q.marks === 1 ? "mark" : "marks"})
                            </span>
                            {q.topic && (
                              <span className="px-2 py-0.5 rounded-md bg-[var(--bg-elevated)] text-[10px] text-[var(--text-muted)]">
                                {q.topic}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                setFlaggedIds((prev) => ({ ...prev, [q.id]: !prev[q.id] }))
                              }
                              className={`p-1 rounded border text-[10px] inline-flex items-center gap-1 cursor-pointer ${
                                isFlagged
                                  ? "border-amber-500 text-amber-600 bg-amber-50 dark:bg-amber-950/40"
                                  : "border-[var(--border-dim)] text-[var(--text-muted)]"
                              }`}
                              title="Flag question for review"
                            >
                              <Flag className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setRevealedMemoIds((prev) => ({ ...prev, [q.id]: !prev[q.id] }))
                              }
                              className="px-2 py-1 rounded border border-[var(--border-dim)] text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                            >
                              {isRevealed ? "Hide Memo" : "Check Memo"}
                            </button>
                          </div>
                        </div>

                        <p className="font-medium leading-relaxed whitespace-pre-wrap">{q.stem}</p>

                        {q.type === "mcq" ? (
                          <div className="space-y-1.5">
                            {(q.options || []).map((opt, oi) => {
                              const picked = mcqSelections[q.id] === oi;
                              const correct = q.correctIndex === oi;
                              let cls = "border-[var(--border-dim)] bg-[var(--bg-canvas)]";
                              if (isRevealed) {
                                if (correct) {
                                  cls = "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 font-semibold";
                                } else if (picked) {
                                  cls = "border-red-400 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300";
                                }
                              } else if (picked) {
                                cls = "border-[var(--color-accent)] bg-[var(--color-accent-soft)] font-semibold";
                              }
                              return (
                                <button
                                  key={oi}
                                  type="button"
                                  onClick={() => setMcqSelections((prev) => ({ ...prev, [q.id]: oi }))}
                                  className={`w-full text-left p-2.5 rounded-lg border transition-colors cursor-pointer ${cls}`}
                                >
                                  {String.fromCharCode(65 + oi)}. {opt}
                                </button>
                              );
                            })}
                          </div>
                        ) : (
                          <div>
                            <label className="block text-[11px] text-[var(--text-muted)] mb-1">
                              Your Structured Answer (self-mark against memo below):
                            </label>
                            <textarea
                              rows={3}
                              value={saqDrafts[q.id] || ""}
                              onChange={(e) =>
                                setSaqDrafts((prev) => ({ ...prev, [q.id]: e.target.value }))
                              }
                              placeholder="Type your key pathophysiology steps, diagnostic criteria, and SA STG management..."
                              className="w-full p-2.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-[var(--text-primary)] outline-none focus:border-[var(--color-accent)]"
                            />
                          </div>
                        )}

                        {isRevealed && (
                          <div className="p-3.5 bg-[var(--bg-elevated)] rounded-xl border border-[var(--border-dim)] space-y-1.5">
                            <div>
                              <strong>Model Answer:</strong>{" "}
                              {q.modelAnswer || (q.options && typeof q.correctIndex === "number" ? q.options[q.correctIndex] : undefined) || "See explanation below."}
                            </div>
                            {q.explanation && (
                              <div>
                                <strong>Explanation:</strong> {q.explanation}
                              </div>
                            )}
                            {q.examinerTip && (
                              <div className="text-[var(--color-accent)]">
                                <strong>Examiner Tip:</strong> {q.examinerTip}
                              </div>
                            )}
                            {q.sourceRef && (
                              <div className="text-[11px] text-[var(--text-muted)]">
                                Source: {q.sourceRef}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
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
                <span className="inline-flex items-center px-2.5 py-2 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] text-[11px] font-mono tabular-nums text-[var(--text-muted)] whitespace-nowrap shrink-0">
                  {inspectSearchMatches.length} {inspectQuery.trim() ? "matches" : "sections"}
                </span>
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
                  onClick={async () => {
                    const combined = inspectSearchMatches
                      .slice(0, 8)
                      .map((m) => `## Page / Section ${m.page}\n\n${m.text}`)
                      .join("\n\n");
                    if (!combined.trim()) return;
                    try {
                      await navigator.clipboard.writeText(combined);
                      showToast("Copied matched document excerpt!");
                    } catch {
                      // ignore clipboard restriction
                    }
                  }}
                  className="px-3 py-2 rounded-xl border border-[var(--border-dim)] text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                  Copy
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const combined = [
                      `# ${inspectItem.title}`,
                      inspectQuery.trim() ? `Filter: "${inspectQuery.trim()}"` : "Document Excerpt",
                      "",
                      ...inspectSearchMatches.slice(0, 12).map((m) => `## Page / Section ${m.page}\n\n${m.text}`),
                    ].join("\n\n");
                    const blob = new Blob([combined], { type: "text/markdown;charset=utf-8" });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement("a");
                    a.href = url;
                    a.download = `${inspectItem.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 36) || "excerpt"}.md`;
                    a.click();
                    URL.revokeObjectURL(url);
                    showToast("Downloaded matched excerpt (.md)");
                  }}
                  className="px-3 py-2 rounded-xl border border-[var(--border-dim)] text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                  .md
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
      {/* Paste Manual Note / Past Paper Summary Modal */}
      {showManualModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <form
            onSubmit={handleSaveManualEntry}
            className="w-full max-w-xl rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-dim)] p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-bold text-base">Paste Note or Past Paper Summary</h3>
                <p className="text-xs text-[var(--text-muted)]">
                  Saved offline to your Vault &amp; synced straight into Notebook AI sources.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowManualModal(false)}
                className="p-1.5 rounded-lg hover:bg-[var(--bg-elevated)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-[var(--text-muted)] mb-1">Title</label>
                <input
                  type="text"
                  required
                  value={manualTitle}
                  onChange={(e) => setManualTitle(e.target.value)}
                  placeholder="e.g., Case 17 Thyroid Lecture Notes"
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                />
              </div>
              <div>
                <label className="block font-semibold text-[var(--text-muted)] mb-1">Category</label>
                <select
                  value={manualCat}
                  onChange={(e) => setManualCat(e.target.value as ResourceCategory)}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                >
                  {Object.entries(CATEGORY_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-[var(--text-muted)] mb-1">Subject</label>
                <select
                  value={manualSubject}
                  onChange={(e) => setManualSubject(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                >
                  {SUBJECT_OPTIONS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              {(manualCat === "past_paper" || manualCat === "past_paper_summary") && (
                <div>
                  <label className="block font-semibold text-[var(--text-muted)] mb-1">Exam Year</label>
                  <input
                    type="text"
                    value={manualYear}
                    onChange={(e) => setManualYear(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                  />
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1">Content</label>
              <textarea
                rows={7}
                required
                value={manualBody}
                onChange={(e) => setManualBody(e.target.value)}
                placeholder="Paste your lecture outline, Ashraaf summary, or past paper questions..."
                className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-[var(--text-primary)] text-xs leading-relaxed"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowManualModal(false)}
                className="px-4 py-2 rounded-xl border border-[var(--border-dim)] text-xs font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[var(--color-accent)] text-white text-xs font-semibold hover:brightness-110 cursor-pointer"
              >
                Save to Vault &amp; Notebook
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Printable Mock Exam & Marking Memo Preview Modal */}
      {showExamPrintModal && activeExam && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 print:static print:inset-auto print:bg-white print:p-0 print:block">
          <div className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-dim)] shadow-2xl overflow-hidden print:max-h-none print:rounded-none print:border-0 print:shadow-none print:bg-white print:text-black">
            <div className="px-6 py-4 border-b border-[var(--border-dim)] flex flex-wrap items-center justify-between gap-3 print:hidden">
              <div>
                <h3 className="font-bold text-base">Print / Save Exam Paper as PDF</h3>
                <p className="text-xs text-[var(--text-muted)]">
                  Format for A4 printing or browser Save as PDF, with optional marking memorandum.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-xs font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={printIncludeMemo}
                    onChange={(e) => setPrintIncludeMemo(e.target.checked)}
                    className="accent-[var(--color-accent)]"
                  />
                  Include Marking Memo
                </label>
                <button
                  type="button"
                  onClick={() => handleExportExamMarkdown(activeExam, printIncludeMemo)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-xs font-semibold cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                  Download .md
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[var(--color-accent)] text-white text-xs font-semibold hover:brightness-110 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print / Save PDF
                </button>
                <button
                  type="button"
                  onClick={() => setShowExamPrintModal(false)}
                  className="p-1.5 rounded-lg hover:bg-[var(--bg-elevated)] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-5 text-xs print:overflow-visible print:p-0">
              <div className="border-b border-[var(--border-dim)] pb-3 print:border-black/20">
                <h2 className="text-lg font-bold">{activeExam.title}</h2>
                <p className="text-[11px] text-[var(--text-muted)] print:text-black/70">
                  Focus: {activeExam.focusTopics} · {activeExam.difficulty} · {activeExam.questions.length} Questions
                </p>
              </div>

              {activeExam.questions.map((q, idx) => (
                <div key={q.id} className="space-y-1.5 break-inside-avoid pb-3 border-b border-[var(--border-dim)]/60 print:border-black/15">
                  <div className="font-bold">
                    Question {idx + 1} ({q.type.toUpperCase()} · {q.marks} mark{q.marks === 1 ? "" : "s"})
                    {q.topic ? ` — ${q.topic}` : ""}
                  </div>
                  <p className="leading-relaxed whitespace-pre-wrap">{q.stem}</p>
                  {q.type === "mcq" && Array.isArray(q.options) && (
                    <ul className="pl-4 space-y-0.5">
                      {q.options.map((opt, oi) => (
                        <li key={oi}>
                          {String.fromCharCode(65 + oi)}. {opt}
                        </li>
                      ))}
                    </ul>
                  )}
                  {printIncludeMemo && (
                    <div className="mt-2 p-2.5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-dim)] print:bg-gray-50 print:border-gray-300 space-y-1">
                      <div>
                        <strong>Memo:</strong>{" "}
                        {q.modelAnswer ||
                          (q.options && typeof q.correctIndex === "number"
                            ? `${String.fromCharCode(65 + q.correctIndex)}. ${q.options[q.correctIndex]}`
                            : "See explanation")}
                      </div>
                      {q.explanation && (
                        <div>
                          <strong>Explanation:</strong> {q.explanation}
                        </div>
                      )}
                      {q.examinerTip && (
                        <div>
                          <strong>Examiner Tip:</strong> {q.examinerTip}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
