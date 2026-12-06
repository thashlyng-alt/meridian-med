import React, { useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  BookMarked,
  BookOpen,
  CheckCircle2,
  CheckSquare,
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
  Layers,
  Loader2,
  PackageCheck,
  Pause,
  Play,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Sparkles,
  Square,
  Timer,
  Trash2,
  X,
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
  deleteVaultFilePayload,
  extractAnyFile,
  formatBytes,
  getVaultFilePayload,
  saveVaultFilePayload,
  type PageTextChunk,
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
  const [studyPackLoadingId, setStudyPackLoadingId] = useState<string | null>(
    null
  );
  const [editingBlueprintId, setEditingBlueprintId] = useState<string | null>(
    null
  );
  const [blueprintDraft, setBlueprintDraft] = useState<string>("");

  // Tailor-Made Exam Studio State
  const [selectedMaterialIds, setSelectedMaterialIds] = useState<string[]>([]);
  const [examTitle, setExamTitle] = useState("Basic Sciences & Clinical Mock Paper");
  const [examFocusTopics, setExamFocusTopics] = useState("");
  const [examFormat, setExamFormat] = useState<"mixed" | "mcq" | "saq">("mixed");
  const [examCount, setExamCount] = useState<number>(8);
  const [examDurationSetting, setExamDurationSetting] = useState<number>(-1); // -1 = auto 1.5m/Q, 0 = untimed
  const [examDifficulty, setExamDifficulty] = useState<string>(
    "Basic Sciences Bible (Ashraaf Level)"
  );
  const [generatingExam, setGeneratingExam] = useState(false);
  const [examError, setExamError] = useState<string | null>(null);

  // Active Exam Runner, Timer, Flagging & Print State
  const [activeExamId, setActiveExamId] = useState<string | null>(
    tailoredExams[0]?.id || null
  );
  const [mcqSelections, setMcqSelections] = useState<Record<string, number>>({});
  const [saqDrafts, setSaqDrafts] = useState<Record<string, string>>({});
  const [flaggedIds, setFlaggedIds] = useState<Record<string, boolean>>({});
  const [revealedMemoIds, setRevealedMemoIds] = useState<Record<string, boolean>>(
    {}
  );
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

  // =========================================================================
  // 1. UNIVERSAL FILE UPLOAD (ALL FILE TYPES + LARGE PDF INDEXEDDB)
  // =========================================================================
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
        setUploadProgressText(
          `Processing ${file.name} (${i + 1}/${files.length})...`
        );
        const extracted = await extractAnyFile(file, {
          maxPdfPages: 260,
          onProgress: (done, total) => {
            setUploadProgressText(
              `Reading ${file.name}: page ${done} of ${total}...`
            );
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
          fileName: extracted.fileName,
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
          bookmarks: storedOk
            ? extracted.bookmarks?.slice(0, 40)
            : extracted.bookmarks,
          previewText: storedOk
            ? extracted.previewText.slice(0, 1500)
            : extracted.previewText,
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
      aiSummary:
        manualCat === "past_paper_summary" ? manualBody.trim() : undefined,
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
    a.download = payload?.blob
      ? item.fileName || `${item.title}.pdf`
      : `${item.title}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
  };

  // =========================================================================
  // 2. INSPECT / SEARCH INSIDE LARGE PDFs (ASHRAAF'S NOTES READER)
  // =========================================================================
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

  // =========================================================================
  // 3. AI SUMMARIZE PAST PAPER OR RESOURCE BIBLE
  // =========================================================================
  const handleGenerateAiSummary = async (item: ResourceVaultItem) => {
    if (!navigator.onLine) {
      showToast("Connect to Wi-Fi to generate AI summaries (offline search still works!).");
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

  // =========================================================================
  // 3B. ONE-CLICK STUDY PACK (SUMMARY + FLASHCARDS + STUDY PLANNER TASKS)
  // =========================================================================
  const handleGenerateStudyPack = async (item: ResourceVaultItem) => {
    if (!navigator.onLine) {
      showToast("Connect to Wi-Fi to generate a full Study Pack.");
      return;
    }
    setStudyPackLoadingId(item.id);
    try {
      const payload = await getVaultFilePayload(item.id);
      const richText = payload?.fullText || item.previewText;
      const upcomingExam = [...exams].sort((a, b) =>
        a.date.localeCompare(b.date)
      )[0];

      const resp = await fetch("/api/ai/past-paper-study-pack", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: item.title,
          category: item.category,
          subjectTag: item.subjectTag,
          examYear: item.examYear || "",
          examDate: upcomingExam
            ? `${upcomingExam.name} on ${upcomingExam.date}`
            : "",
          content: richText.slice(0, 28000),
          track,
          profile,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data?.error || "Failed to generate Study Pack.");
      }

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
                keyTopics: Array.isArray(data.keyTopics)
                  ? data.keyTopics
                  : it.keyTopics,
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

      let tasksCount = 0;
      if (
        onAddTasksToPlanner &&
        Array.isArray(data.studyTasks) &&
        data.studyTasks.length > 0
      ) {
        const validCats: StudyTask["category"][] = [
          "lecture_review",
          "recall",
          "qbank",
          "anatomy_lab",
          "rest",
        ];
        const mappedTasks: Omit<StudyTask, "id">[] = data.studyTasks.map(
          (t: any) => ({
            title: String(t.title || `Review ${item.title}`).slice(0, 90),
            category: validCats.includes(t.category)
              ? (t.category as StudyTask["category"])
              : "qbank",
            dayLabel: String(t.dayLabel || "Today"),
            suggestedTime: String(t.suggestedTime || "16:30"),
            durationMinutes: Math.max(
              20,
              Math.min(120, Number(t.durationMinutes) || 45)
            ),
            completed: false,
            gentleTip: String(t.gentleTip || ""),
          })
        );
        onAddTasksToPlanner(mappedTasks);
        tasksCount = mappedTasks.length;
      }

      showToast(
        `Study Pack ready: Summary saved · ${cardsCount} flashcards · ${tasksCount} planner tasks`
      );
    } catch (err: any) {
      showToast(err?.message || "Unable to build Study Pack.");
    } finally {
      setStudyPackLoadingId(null);
    }
  };

  // =========================================================================
  // 3C. GOOGLE DRIVE LIVE IMPORT & EXPLICIT-CONFIRMED BACKUP
  // =========================================================================
  const handleGenerateAiSummaryWithList = async (
    item: ResourceVaultItem,
    baseList: ResourceVaultItem[],
    overrideFullText?: string
  ) => {
    if (!navigator.onLine) {
      showToast("Connect to Wi-Fi to generate AI summaries.");
      return;
    }
    setSummarizingId(item.id);
    try {
      const payload = overrideFullText
        ? { fullText: overrideFullText }
        : await getVaultFilePayload(item.id);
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
        baseList.map((it) =>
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

  const handleGenerateStudyPackWithList = async (
    item: ResourceVaultItem,
    baseList: ResourceVaultItem[],
    overrideFullText?: string
  ) => {
    if (!navigator.onLine) {
      showToast("Connect to Wi-Fi to generate a full Study Pack.");
      return;
    }
    setStudyPackLoadingId(item.id);
    try {
      const payload = overrideFullText
        ? { fullText: overrideFullText }
        : await getVaultFilePayload(item.id);
      const richText = payload?.fullText || item.previewText;
      const upcomingExam = [...exams].sort((a, b) =>
        a.date.localeCompare(b.date)
      )[0];

      const resp = await fetch("/api/ai/past-paper-study-pack", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: item.title,
          category: item.category,
          subjectTag: item.subjectTag,
          examYear: item.examYear || "",
          examDate: upcomingExam
            ? `${upcomingExam.name} on ${upcomingExam.date}`
            : "",
          content: richText.slice(0, 28000),
          track,
          profile,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data?.error || "Failed to generate Study Pack.");
      }

      const formattedSummary = [
        data.summary,
        data.blueprintNotes ? `\n\nExam Blueprint:\n${data.blueprintNotes}` : "",
        Array.isArray(data.recurringTraps) && data.recurringTraps.length
          ? `\n\nExaminer Traps:\n• ${data.recurringTraps.join("\n• ")}`
          : "",
      ].join("");

      onSaveItems(
        baseList.map((it) =>
          it.id === item.id
            ? {
                ...it,
                aiSummary: formattedSummary.trim(),
                keyTopics: Array.isArray(data.keyTopics)
                  ? data.keyTopics
                  : it.keyTopics,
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

      let tasksCount = 0;
      if (
        onAddTasksToPlanner &&
        Array.isArray(data.studyTasks) &&
        data.studyTasks.length > 0
      ) {
        const validCats: StudyTask["category"][] = [
          "lecture_review",
          "recall",
          "qbank",
          "anatomy_lab",
          "rest",
        ];
        const mappedTasks: Omit<StudyTask, "id">[] = data.studyTasks.map(
          (t: any) => ({
            title: String(t.title || `Review ${item.title}`).slice(0, 90),
            category: validCats.includes(t.category)
              ? (t.category as StudyTask["category"])
              : "qbank",
            dayLabel: String(t.dayLabel || "Today"),
            suggestedTime: String(t.suggestedTime || "16:30"),
            durationMinutes: Math.max(
              20,
              Math.min(120, Number(t.durationMinutes) || 45)
            ),
            completed: false,
            gentleTip: String(t.gentleTip || ""),
          })
        );
        onAddTasksToPlanner(mappedTasks);
        tasksCount = mappedTasks.length;
      }

      showToast(
        `Study Pack ready: Summary saved · ${cardsCount} flashcards · ${tasksCount} planner tasks`
      );
    } catch (err: any) {
      showToast(err?.message || "Unable to build Study Pack.");
    } finally {
      setStudyPackLoadingId(null);
    }
  };

  const buildVaultItemFromPicked = async (
    picked: CloudPickedFile
  ): Promise<ResourceVaultItem> => {
    const chosenCat: ResourceCategory =
      subTab === "past_papers" &&
      uploadCategory !== "past_paper" &&
      uploadCategory !== "past_paper_summary"
        ? "past_paper"
        : uploadCategory;

    const id = `res-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    let storedOk = false;
    if (picked.rawFile) {
      storedOk = await saveVaultFilePayload(
        id,
        picked.rawFile,
        picked.content,
        picked.pageTexts
      );
    } else {
      storedOk = await saveVaultFilePayload(
        id,
        new Blob([picked.content], { type: "text/plain;charset=utf-8" }),
        picked.content,
        picked.pageTexts
      );
    }

    return {
      id,
      title: picked.title,
      fileName: picked.fileName || `${picked.title}.txt`,
      mimeType: picked.mimeType || "text/plain",
      sizeBytes: picked.sizeBytes || picked.content.length,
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
      numPages: picked.numPages,
      bookmarks: storedOk
        ? picked.bookmarks?.slice(0, 40)
        : picked.bookmarks,
      previewText: (picked.previewText || picked.content).slice(
        0,
        storedOk ? 1500 : 14000
      ),
      hasIndexedDbBlob: storedOk,
      googleDriveFileId: picked.driveFileId,
      googleDriveWebLink: picked.webViewLink,
      addedAt: Date.now(),
    };
  };

  const handleImportedFromDrive = async (picked: CloudPickedFile) => {
    const newItem = await buildVaultItemFromPicked(picked);
    onSaveItems([newItem, ...items]);
    showToast(`Imported "${newItem.title}" from cloud`);
  };

  const handleImportedBatchFromCloud = async (
    pickedFiles: CloudPickedFile[],
    aiAction: CloudAiAction
  ) => {
    if (pickedFiles.length === 0) return;
    const builtItems: ResourceVaultItem[] = [];
    for (const p of pickedFiles) {
      builtItems.push(await buildVaultItemFromPicked(p));
    }
    const nextList = [...builtItems, ...items];
    onSaveItems(nextList);

    const primary = builtItems[0];
    const combinedText = pickedFiles
      .map((p) => `=== ${p.title} ===\n${p.content}`)
      .join("\n\n")
      .slice(0, 28000);

    if (aiAction === "study_guide") {
      await handleGenerateAiSummaryWithList(primary, nextList, combinedText);
    } else if (aiAction === "study_pack") {
      await handleGenerateStudyPackWithList(primary, nextList, combinedText);
    } else if (aiAction === "flashcards") {
      try {
        const resp = await fetch("/api/ai/flashcards", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            topicOrNotes: combinedText.slice(0, 5000),
            track,
            count: 6,
          }),
        });
        const data = await resp.json();
        if (resp.ok && Array.isArray(data.cards)) {
          onSaveCardsToRecall(
            data.deckTitle || `Cloud: ${primary.title.slice(0, 36)}`,
            primary.subjectTag || "Medicine",
            data.cards,
            true
          );
          showToast(
            `Imported ${builtItems.length} file(s) & created ${data.cards.length} flashcards`
          );
          return;
        }
      } catch {
        // Fallback toast below
      }
      showToast(`Imported ${builtItems.length} file(s) from cloud`);
    } else {
      showToast(`Imported ${builtItems.length} file(s) from cloud`);
    }
  };

  const handleConfirmDriveBackup = async () => {
    if (!backupConfirmItem) return;
    setBackingUpToDrive(true);
    try {
      let token = getCachedToken();
      if (!token) {
        const authRes = await signInWithGoogleWorkspace();
        token = authRes?.accessToken || null;
      }
      if (!token) {
        throw new Error("Google Drive sign-in is required to back up files.");
      }

      const folderId = await findOrCreateDriveFolder(token, "Meridian Med Vault");
      const payload = await getVaultFilePayload(backupConfirmItem.id);
      const blob =
        payload?.blob ||
        new Blob(
          [
            backupConfirmItem.aiSummary ||
              payload?.fullText ||
              backupConfirmItem.previewText,
          ],
          { type: "text/plain;charset=utf-8" }
        );
      const fileName =
        backupConfirmItem.fileName || `${backupConfirmItem.title}.txt`;
      const uploaded = await uploadFileToGoogleDrive(
        token,
        blob,
        fileName,
        backupConfirmItem.mimeType || "application/octet-stream",
        folderId
      );

      onSaveItems(
        items.map((it) =>
          it.id === backupConfirmItem.id
            ? {
                ...it,
                googleDriveFileId: uploaded.id,
                googleDriveWebLink: uploaded.webViewLink,
              }
            : it
        )
      );
      showToast(`Backed up "${backupConfirmItem.title}" to Google Drive`);
      setBackupConfirmItem(null);
    } catch (err: any) {
      showToast(err?.message || "Failed to back up file to Google Drive.");
    } finally {
      setBackingUpToDrive(false);
    }
  };

  // =========================================================================
  // 4. TAILOR-MADE EXAM PAPER GENERATOR & TIMED EXAM STUDIO
  // =========================================================================
  const toggleSelectedMaterial = (id: string) => {
    setSelectedMaterialIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleBuildTailoredFromItem = (id: string) => {
    setSelectedMaterialIds((prev) => (prev.includes(id) ? prev : [id, ...prev]));
    setSubTab("exam_studio");
  };

  const handleGenerateTailoredExam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!navigator.onLine) {
      setExamError("You need an internet connection to generate a new tailored exam paper. Saved papers below remain accessible offline.");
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
            payload?.fullText
              ? `CONTENT:\n${payload.fullText.slice(0, 5000)}`
              : `CONTENT:\n${it.previewText.slice(0, 5000)}`,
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
      const secs = resolvedMinutes * 60;
      setTimerTotalSeconds(secs);
      setTimerSecondsLeft(secs);
      setElapsedSeconds(0);
      setTimerRunning(resolvedMinutes > 0);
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

  // Sync timer when switching exams
  useEffect(() => {
    if (!activeExam) {
      setTimerRunning(false);
      setTimerTotalSeconds(0);
      setTimerSecondsLeft(0);
      setElapsedSeconds(0);
      return;
    }
    const mins = activeExam.durationMinutes ?? 0;
    const secs = mins > 0 ? mins * 60 : 0;
    setTimerTotalSeconds(secs);
    setTimerSecondsLeft(secs);
    setElapsedSeconds(0);
    setTimerRunning(false);
  }, [activeExam?.id]);

  const handleGradeActiveExam = () => {
    if (!activeExam) return;
    setTimerRunning(false);
    let earned = 0;
    let total = 0;
    const revealedAll: Record<string, boolean> = {};
    const topicMap = new Map<string, { earned: number; total: number }>();

    activeExam.questions.forEach((q) => {
      revealedAll[q.id] = true;
      const topicName = (q.topic || q.sourceRef || "General").trim();
      if (q.type === "mcq") {
        total += q.marks;
        const bucket = topicMap.get(topicName) || { earned: 0, total: 0 };
        bucket.total += q.marks;
        if (mcqSelections[q.id] === q.correctIndex) {
          earned += q.marks;
          bucket.earned += q.marks;
        } else if (onLogWeakSpot) {
          onLogWeakSpot(topicName || activeExam.title, "quiz", q.stem.slice(0, 160));
        }
        topicMap.set(topicName, bucket);
      }
    });

    const topicBreakdown = Array.from(topicMap.entries()).map(
      ([topic, stats]) => ({
        topic,
        earned: stats.earned,
        total: stats.total,
      })
    );
    const flaggedCount = Object.values(flaggedIds).filter(Boolean).length;

    setRevealedMemoIds(revealedAll);
    setExamSubmitted(true);
    onSaveTailoredExams(
      tailoredExams.map((ex) =>
        ex.id === activeExam.id
          ? {
              ...ex,
              lastScore: {
                earned,
                total,
                attemptedAt: Date.now(),
                durationSeconds: elapsedSeconds,
                flaggedCount,
                topicBreakdown,
              },
            }
          : ex
      )
    );
    showToast("Exam graded & analytics saved!");
  };

// Countdown tick effect
  useEffect(() => {
    if (!timerRunning || examSubmitted) return;
    const interval = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
      if (timerTotalSeconds > 0) {
        setTimerSecondsLeft((prev) => Math.max(0, prev - 1));
      }
    }, 1000);
    return () => window.clearInterval(interval);
  }, [timerRunning, examSubmitted, timerTotalSeconds]);

  useEffect(() => {
    if (
      timerTotalSeconds > 0 &&
      timerSecondsLeft === 0 &&
      elapsedSeconds > 0 &&
      !examSubmitted &&
      activeExam
    ) {
      setTimerRunning(false);
      handleGradeActiveExam();
    }
  }, [timerSecondsLeft, timerTotalSeconds, elapsedSeconds, examSubmitted, activeExam]);
  const handleMakeFlashcardsFromMissedOrFlagged = () => {
    if (!activeExam) return;
    const targetQuestions = activeExam.questions.filter((q) => {
      const isFlagged = Boolean(flaggedIds[q.id]);
      const isMissedMcq =
        q.type === "mcq" &&
        mcqSelections[q.id] !== undefined &&
        mcqSelections[q.id] !== q.correctIndex;
      const isUnansweredMcq =
        examSubmitted && q.type === "mcq" && mcqSelections[q.id] === undefined;
      return isFlagged || isMissedMcq || isUnansweredMcq;
    });

    const sourceList =
      targetQuestions.length > 0 ? targetQuestions : activeExam.questions.slice(0, 6);

    const cards = sourceList.map((q) => {
      const correctOptionText =
        q.type === "mcq" &&
        Array.isArray(q.options) &&
        typeof q.correctIndex === "number" &&
        q.options[q.correctIndex]
          ? `${String.fromCharCode(65 + q.correctIndex)}. ${q.options[q.correctIndex]}\n\n`
          : "";
      return {
        front: q.stem,
        back: `${correctOptionText}${q.modelAnswer || q.explanation}`.trim(),
        clinicalPearl: q.examinerTip || q.explanation.slice(0, 140),
        highYieldTag: q.topic || q.sourceRef || "Exam Review",
      };
    });

    onSaveCardsToRecall(
      `Exam Review: ${activeExam.title.slice(0, 38)}`,
      activeExam.focusTopics || "Tailored Mock Review",
      cards,
      true
    );
    showToast(
      `Saved ${cards.length} ${
        targetQuestions.length > 0 ? "missed/flagged" : "exam"
      } flashcards to Active Recall!`
    );
  };

  const formatTimerClock = (totalSec: number) => {
    const mins = Math.floor(Math.max(0, totalSec) / 60);
    const secs = Math.max(0, totalSec) % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  };

  // Filtered Lists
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
        (it.aiSummary || "").toLowerCase().includes(q) ||
        (it.keyTopics || []).some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [items, subTab, categoryFilter, searchQuery]);

  const pastPapersCount = useMemo(
    () =>
      items.filter(
        (i) => i.category === "past_paper" || i.category === "past_paper_summary"
      ).length,
    [items]
  );

  return (
    <div className="flex-1 flex flex-col h-full bg-[#F8F9FA] dark:bg-[#131314] text-[#1F1F1F] dark:text-[#E3E3E3] overflow-hidden relative print:h-auto print:overflow-visible print:block print:bg-white print:text-black">
      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl bg-[#0B57D0] dark:bg-[#A8C7FA] text-white dark:text-[#041E49] text-xs font-semibold shadow-lg flex items-center gap-2 print:hidden">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Header */}
      <div
        className={`px-6 py-4 bg-white dark:bg-[#1E1F20] border-b border-[#E0E2E5] dark:border-[#333537] flex flex-col lg:flex-row lg:items-center justify-between gap-3 shrink-0 ${
          showExamPrintModal ? "print:hidden" : ""
        }`}
      >
        <div>
          <div className="flex items-center gap-2 text-xs text-[#5F6368] dark:text-[#9AA0A6] mb-0.5">
            <FolderArchive className="w-3.5 h-3.5 text-[#0B57D0] dark:text-[#A8C7FA]" />
            <span>Resources &amp; Exam Prep Vault</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{items.length} uploaded files</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{pastPapersCount} past papers &amp; summaries</span>
          </div>
          <h1 className="font-display text-xl font-bold tracking-tight">
            Resources, Ashraaf&apos;s Notes &amp; Past Papers
          </h1>
        </div>

        {/* Sub-Tab Switcher */}
        <div className="flex items-center p-1 rounded-2xl bg-[#F0F4F9] dark:bg-[#282A2C] border border-[#DDE3EA] dark:border-[#333537] overflow-x-auto max-w-full shrink-0">
          <button
            onClick={() => setSubTab("resources")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              subTab === "resources"
                ? "bg-white dark:bg-[#1E1F20] text-[#0B57D0] dark:text-[#A8C7FA] shadow-xs"
                : "text-[#5F6368] dark:text-[#9AA0A6] hover:text-[#1F1F1F] dark:hover:text-[#E3E3E3]"
            }`}
          >
            <BookMarked className="w-3.5 h-3.5" />
            <span>Resources &amp; Ashraaf&apos;s Notes</span>
          </button>

          <button
            onClick={() => setSubTab("past_papers")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              subTab === "past_papers"
                ? "bg-white dark:bg-[#1E1F20] text-[#0B57D0] dark:text-[#A8C7FA] shadow-xs"
                : "text-[#5F6368] dark:text-[#9AA0A6] hover:text-[#1F1F1F] dark:hover:text-[#E3E3E3]"
            }`}
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Past Papers &amp; Summaries</span>
          </button>

          <button
            onClick={() => setSubTab("exam_studio")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              subTab === "exam_studio"
                ? "bg-white dark:bg-[#1E1F20] text-[#0B57D0] dark:text-[#A8C7FA] shadow-xs"
                : "text-[#5F6368] dark:text-[#9AA0A6] hover:text-[#1F1F1F] dark:hover:text-[#E3E3E3]"
            }`}
          >
            <GraduationCap className="w-3.5 h-3.5" />
            <span>Tailor-Made Exam Studio ({tailoredExams.length})</span>
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div
        className={`flex-1 overflow-y-auto p-4 sm:p-6 ${
          showExamPrintModal ? "print:hidden" : ""
        }`}
      >
        {/* ================================================================= */}
        {/* TAB 1 & TAB 2: RESOURCES VAULT + PAST YEAR PAPERS & SUMMARIES     */}
        {/* ================================================================= */}
        {(subTab === "resources" || subTab === "past_papers") && (
          <div className="max-w-6xl mx-auto space-y-6">
            {/* Upload Dropbox Card */}
            <div className="bg-white dark:bg-[#1E1F20] rounded-2xl border border-[#DDE3EA] dark:border-[#333537] p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold">
                    {subTab === "past_papers"
                      ? "Upload Past Year Exam Papers & Summaries"
                      : "Universal Resource Uploader (Ashraaf's Notes, Textbooks & Slides)"}
                  </h2>
                  <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6]">
                    Drop any file type below — large multi-hundred-page PDFs are indexed locally offline for instant keyword search, AI summaries &amp; tailored mock exams.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 self-start">
                  <button
                    type="button"
                    onClick={() => setShowDrivePicker(true)}
                    className="px-3.5 py-2 rounded-xl border border-[#DDE3EA] dark:border-[#333537] hover:bg-[#F0F4F9] dark:hover:bg-[#282A2C] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Cloud className="w-3.5 h-3.5 text-[#0B57D0] dark:text-[#A8C7FA]" />
                    Import from Google Drive
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setManualCat(
                        subTab === "past_papers"
                          ? "past_paper_summary"
                          : "ashraaf_basic_science"
                      );
                      setShowManualModal(true);
                    }}
                    className="px-3.5 py-2 rounded-xl border border-[#DDE3EA] dark:border-[#333537] hover:bg-[#F0F4F9] dark:hover:bg-[#282A2C] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Paste Summary / Notes
                  </button>
                </div>
              </div>

              {/* Tagging Row before dropping */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                <div>
                  <label className="block text-[#5F6368] dark:text-[#9AA0A6] mb-1 font-semibold">
                    Resource Category
                  </label>
                  <select
                    value={
                      subTab === "past_papers" &&
                      uploadCategory !== "past_paper" &&
                      uploadCategory !== "past_paper_summary"
                        ? "past_paper"
                        : uploadCategory
                    }
                    onChange={(e) =>
                      setUploadCategory(e.target.value as ResourceCategory)
                    }
                    className="w-full px-3 py-2 rounded-xl border border-[#DDE3EA] dark:border-[#333537] bg-[#F8F9FA] dark:bg-[#131314] font-medium"
                  >
                    {(Object.keys(CATEGORY_LABELS) as ResourceCategory[]).map(
                      (cat) => (
                        <option key={cat} value={cat}>
                          {CATEGORY_LABELS[cat]}
                        </option>
                      )
                    )}
                  </select>
                </div>

                <div>
                  <label className="block text-[#5F6368] dark:text-[#9AA0A6] mb-1 font-semibold">
                    Subject / Discipline
                  </label>
                  <select
                    value={uploadSubject}
                    onChange={(e) => setUploadSubject(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#DDE3EA] dark:border-[#333537] bg-[#F8F9FA] dark:bg-[#131314] font-medium"
                  >
                    {SUBJECT_OPTIONS.map((subj) => (
                      <option key={subj} value={subj}>
                        {subj}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[#5F6368] dark:text-[#9AA0A6] mb-1 font-semibold">
                    Exam Year (if Past Paper)
                  </label>
                  <input
                    type="text"
                    value={uploadYear}
                    onChange={(e) => setUploadYear(e.target.value)}
                    placeholder="e.g. 2024"
                    className="w-full px-3 py-2 rounded-xl border border-[#DDE3EA] dark:border-[#333537] bg-[#F8F9FA] dark:bg-[#131314] font-mono tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-[#5F6368] dark:text-[#9AA0A6] mb-1 font-semibold">
                    Paper Format
                  </label>
                  <select
                    value={uploadPaperType}
                    onChange={(e) => setUploadPaperType(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#DDE3EA] dark:border-[#333537] bg-[#F8F9FA] dark:bg-[#131314] font-medium"
                  >
                    <option value="MCQ & SAQ">MCQ &amp; SAQ</option>
                    <option value="MCQ / SBA Only">MCQ / SBA Only</option>
                    <option value="SAQ / Long Essay">SAQ / Long Essay</option>
                    <option value="OSCE / Practical Spotter">
                      OSCE / Practical Spotter
                    </option>
                  </select>
                </div>
              </div>

              <FileDropzone
                isBusy={isUploading}
                busyLabel={uploadProgressText || "Extracting & saving files offline..."}
                title={
                  subTab === "past_papers"
                    ? "Drop Past Year Papers or Summaries here (or click to browse)"
                    : "Drop Ashraaf's Notes PDF, Textbooks, DOCX, PPTX, or ANY file here"
                }
                subtitle="Accepts ALL file types · Multi-file upload supported · Stored offline on your device"
                onFilesSelected={(files) =>
                  handleFilesUpload(
                    files,
                    subTab === "past_papers" &&
                      uploadCategory !== "past_paper" &&
                      uploadCategory !== "past_paper_summary"
                      ? "past_paper"
                      : uploadCategory
                  )
                }
              />
            </div>

            {/* Search & Filter Controls */}
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#5F6368] absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search uploaded resources, Ashraaf's notes, past paper topics, or summaries..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#DDE3EA] dark:border-[#333537] bg-white dark:bg-[#1E1F20] text-xs outline-none focus:border-[#0B57D0]"
                />
              </div>

              {subTab === "resources" && (
                <select
                  value={categoryFilter}
                  onChange={(e) =>
                    setCategoryFilter(e.target.value as "all" | ResourceCategory)
                  }
                  className="px-3 py-2 rounded-xl border border-[#DDE3EA] dark:border-[#333537] bg-white dark:bg-[#1E1F20] text-xs font-semibold"
                >
                  <option value="all">All Categories ({items.length})</option>
                  {(Object.keys(CATEGORY_LABELS) as ResourceCategory[]).map(
                    (cat) => (
                      <option key={cat} value={cat}>
                        {CATEGORY_LABELS[cat]}
                      </option>
                    )
                  )}
                </select>
              )}
            </div>

            {/* Uploaded Items Grid */}
            {filteredItems.length === 0 ? (
              <div className="bg-white dark:bg-[#1E1F20] rounded-2xl border border-[#DDE3EA] dark:border-[#333537] p-10 text-center space-y-2">
                <BookOpen className="w-7 h-7 text-[#0B57D0] dark:text-[#A8C7FA] mx-auto" />
                <h3 className="text-sm font-bold">
                  {subTab === "past_papers"
                    ? "No Past Year Papers Uploaded Yet"
                    : "Your Medical Resource Vault is Ready"}
                </h3>
                <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6] max-w-md mx-auto">
                  {subTab === "past_papers"
                    ? "Drop past test/exam PDFs or summaries above to extract recurring topics and build custom mock papers."
                    : "Drop Ashraaf's Notes, basic science PDFs, lecture slides, or Word/PowerPoint files into the dropbox above."}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredItems.map((item) => {
                  const isSummarizing = summarizingId === item.id;
                  const isBuildingPack = studyPackLoadingId === item.id;
                  const isEditingBp = editingBlueprintId === item.id;
                  return (
                    <div
                      key={item.id}
                      className="p-5 rounded-2xl border border-[#DDE3EA] dark:border-[#333537] bg-white dark:bg-[#1E1F20] flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-[11px] text-[#5F6368] dark:text-[#9AA0A6] flex flex-wrap items-center gap-1.5">
                              <span className="font-semibold text-[#0B57D0] dark:text-[#A8C7FA]">
                                {CATEGORY_LABELS[item.category]}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{item.subjectTag}</span>
                              {item.examYear && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-mono tabular-nums">{item.examYear}</span>
                                </>
                              )}
                              {item.googleDriveFileId && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="text-emerald-600 dark:text-emerald-400 font-medium inline-flex items-center gap-1">
                                    <Cloud className="w-3 h-3" />
                                    In Google Drive
                                  </span>
                                </>
                              )}
                            </div>
                            <h3 className="font-bold text-sm mt-1 truncate">
                              {item.title}
                            </h3>
                            <p className="text-[11px] font-mono tabular-nums text-[#5F6368] dark:text-[#9AA0A6]">
                              {item.fileName} · {formatBytes(item.sizeBytes)}
                              {item.numPages ? ` · ${item.numPages} pages` : ""}
                            </p>
                          </div>

                          <button
                            onClick={() => handleDeleteItem(item.id)}
                            aria-label={`Delete ${item.title}`}
                            className="p-1.5 rounded-lg text-[#5F6368] hover:text-red-600 shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {/* AI Summary / Blueprint Preview or Raw Excerpt */}
                        {item.aiSummary ? (
                          <div className="p-3 rounded-xl bg-[#F8FAFD] dark:bg-[#131314] border border-[#E0E2E5] dark:border-[#333537] text-xs leading-relaxed space-y-1.5">
                            <div className="font-semibold text-[#0B57D0] dark:text-[#A8C7FA] flex items-center gap-1">
                              <Sparkles className="w-3 h-3" />
                              Summary &amp; Exam Blueprint
                            </div>
                            <p className="line-clamp-5 whitespace-pre-wrap text-[#1F1F1F] dark:text-[#E3E3E3]">
                              {item.aiSummary}
                            </p>
                          </div>
                        ) : (
                          <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6] line-clamp-3 leading-relaxed">
                            {item.previewText}
                          </p>
                        )}

                        {item.keyTopics && item.keyTopics.length > 0 && (
                          <div className="text-[11px] text-[#5F6368] dark:text-[#9AA0A6]">
                            <span className="font-semibold">Key Topics:</span>{" "}
                            {item.keyTopics.slice(0, 6).join(" · ")}
                          </div>
                        )}

                        {/* Editable Past Paper / Study Notes */}
                        {isEditingBp ? (
                          <div className="space-y-2 pt-1">
                            <textarea
                              rows={4}
                              value={blueprintDraft}
                              onChange={(e) => setBlueprintDraft(e.target.value)}
                              placeholder="Add your own summary, recurring questions, or Ashraaf's high-yield notes..."
                              className="w-full p-2.5 rounded-xl border border-[#DDE3EA] dark:border-[#333537] bg-[#F8F9FA] dark:bg-[#131314] text-xs"
                            />
                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setEditingBlueprintId(null)}
                                className="px-3 py-1 rounded-lg text-xs text-[#5F6368]"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  onSaveItems(
                                    items.map((it) =>
                                      it.id === item.id
                                        ? {
                                            ...it,
                                            aiSummary: blueprintDraft.trim(),
                                            blueprintNotes: blueprintDraft.trim(),
                                          }
                                        : it
                                    )
                                  );
                                  setEditingBlueprintId(null);
                                  showToast("Summary notes updated");
                                }}
                                className="px-3 py-1 rounded-lg bg-[#0B57D0] text-white text-xs font-semibold"
                              >
                                Save Summary
                              </button>
                            </div>
                          </div>
                        ) : null}
                      </div>

                      {/* Action Footer */}
                      <div className="flex flex-wrap items-center gap-1.5 pt-3 border-t border-[#F0F4F9] dark:border-[#282A2C] text-xs">
                        <button
                          type="button"
                          onClick={() => void handleOpenInspector(item)}
                          className="px-2.5 py-1.5 rounded-lg bg-[#F0F4F9] dark:bg-[#282A2C] hover:bg-[#E4EBF5] font-semibold inline-flex items-center gap-1"
                        >
                          <Search className="w-3.5 h-3.5 text-[#0B57D0] dark:text-[#A8C7FA]" />
                          Search &amp; Read
                        </button>

                        <button
                          type="button"
                          disabled={isBuildingPack || isSummarizing}
                          onClick={() => void handleGenerateStudyPack(item)}
                          title="Generate AI Summary, Active Recall Deck, and Planner Revision Tasks in one click"
                          className="px-2.5 py-1.5 rounded-lg border border-[#0B57D0]/30 dark:border-[#A8C7FA]/30 bg-[#F8FAFD] dark:bg-[#18191B] hover:bg-[#E8F0FE] dark:hover:bg-[#282A2C] font-semibold inline-flex items-center gap-1 disabled:opacity-50"
                        >
                          {isBuildingPack ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#0B57D0]" />
                          ) : (
                            <PackageCheck className="w-3.5 h-3.5 text-[#0B57D0] dark:text-[#A8C7FA]" />
                          )}
                          Study Pack
                        </button>

                        <button
                          type="button"
                          disabled={isSummarizing || isBuildingPack}
                          onClick={() => void handleGenerateAiSummary(item)}
                          className="px-2.5 py-1.5 rounded-lg border border-[#DDE3EA] dark:border-[#333537] hover:bg-[#F0F4F9] dark:hover:bg-[#282A2C] font-medium inline-flex items-center gap-1 disabled:opacity-50"
                        >
                          {isSummarizing ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Sparkles className="w-3.5 h-3.5 text-[#0B57D0] dark:text-[#A8C7FA]" />
                          )}
                          {item.aiSummary ? "Re-Summarize" : "Summarize"}
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setEditingBlueprintId(item.id);
                            setBlueprintDraft(item.aiSummary || item.blueprintNotes || "");
                          }}
                          className="px-2.5 py-1.5 rounded-lg border border-[#DDE3EA] dark:border-[#333537] hover:bg-[#F0F4F9] dark:hover:bg-[#282A2C] font-medium"
                        >
                          Edit Notes
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            handleSendExcerptToNotebook(
                              item.title,
                              item.aiSummary || item.previewText,
                              item.category === "past_paper"
                                ? "case_excerpt"
                                : "lecture_notes"
                            )
                          }
                          className="px-2.5 py-1.5 rounded-lg border border-[#DDE3EA] dark:border-[#333537] hover:bg-[#F0F4F9] dark:hover:bg-[#282A2C] font-medium"
                        >
                          To Notebook
                        </button>

                        <button
                          type="button"
                          onClick={() => setBackupConfirmItem(item)}
                          title="Back up original file to Google Drive (Meridian Med Vault)"
                          className="px-2.5 py-1.5 rounded-lg border border-[#DDE3EA] dark:border-[#333537] hover:bg-[#F0F4F9] dark:hover:bg-[#282A2C] font-medium inline-flex items-center gap-1"
                        >
                          <CloudUpload className="w-3.5 h-3.5 text-[#0B57D0] dark:text-[#A8C7FA]" />
                          {item.googleDriveFileId ? "Drive Synced" : "Drive Backup"}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleBuildTailoredFromItem(item.id)}
                          className="px-2.5 py-1.5 rounded-lg bg-[#0B57D0] dark:bg-[#A8C7FA] text-white dark:text-[#041E49] font-semibold ml-auto"
                        >
                          Build Exam
                        </button>

                        <button
                          type="button"
                          onClick={() => void handleDownloadOriginal(item)}
                          title="Download original file"
                          className="p-1.5 rounded-lg border border-[#DDE3EA] dark:border-[#333537] hover:bg-[#F0F4F9] dark:hover:bg-[#282A2C]"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ================================================================= */}
        {/* TAB 3: TAILOR-MADE EXAM PAPER STUDIO                              */}
        {/* ================================================================= */}
        {subTab === "exam_studio" && (
          <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left Column: Configurator + Saved Papers */}
            <div className="lg:col-span-5 space-y-5">
              <form
                onSubmit={handleGenerateTailoredExam}
                className="bg-white dark:bg-[#1E1F20] rounded-2xl border border-[#DDE3EA] dark:border-[#333537] p-5 space-y-4"
              >
                <div>
                  <h2 className="text-base font-bold">Tailor-Make Your Exam Paper</h2>
                  <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6]">
                    Ground custom mock papers in your uploaded Past Papers, Summaries &amp; Ashraaf&apos;s Notes.
                  </p>
                </div>

                {/* Source Selection Checklist */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold">
                      Select Vault Materials ({selectedMaterialIds.length} selected)
                    </span>
                    {items.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedMaterialIds(
                            selectedMaterialIds.length === items.length
                              ? []
                              : items.map((i) => i.id)
                          )
                        }
                        className="text-[11px] font-semibold text-[#0B57D0] dark:text-[#A8C7FA] hover:underline"
                      >
                        {selectedMaterialIds.length === items.length
                          ? "Clear All"
                          : "Select All"}
                      </button>
                    )}
                  </div>
                  <div className="max-h-40 overflow-y-auto space-y-1 pr-1">
                    {items.length === 0 ? (
                      <p className="text-[11px] text-[#5F6368] dark:text-[#9AA0A6] p-2 rounded-xl bg-[#F8F9FA] dark:bg-[#131314]">
                        No files uploaded yet — exam will generate from {track} curriculum, or upload Ashraaf&apos;s Notes / Past Papers first.
                      </p>
                    ) : (
                      items.map((it) => {
                        const checked = selectedMaterialIds.includes(it.id);
                        return (
                          <button
                            key={it.id}
                            type="button"
                            onClick={() => toggleSelectedMaterial(it.id)}
                            className={`w-full px-2.5 py-2 rounded-xl border text-left text-xs flex items-center gap-2 transition-colors ${
                              checked
                                ? "border-[#0B57D0] dark:border-[#A8C7FA] bg-[#F0F4F9] dark:bg-[#282A2C]"
                                : "border-[#E0E2E5] dark:border-[#333537]"
                            }`}
                          >
                            {checked ? (
                              <CheckSquare className="w-4 h-4 text-[#0B57D0] dark:text-[#A8C7FA] shrink-0" />
                            ) : (
                              <Square className="w-4 h-4 text-[#80868B] shrink-0" />
                            )}
                            <span className="truncate font-medium flex-1">
                              {it.title}
                            </span>
                            <span className="text-[10px] text-[#5F6368] shrink-0">
                              {it.category === "past_paper" ||
                              it.category === "past_paper_summary"
                                ? "Past Paper"
                                : "Resource"}
                            </span>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>

                <div className="space-y-3 text-xs">
                  <div>
                    <label className="block text-[#5F6368] dark:text-[#9AA0A6] mb-1 font-semibold">
                      Exam Title
                    </label>
                    <input
                      type="text"
                      required
                      value={examTitle}
                      onChange={(e) => setExamTitle(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-[#DDE3EA] dark:border-[#333537] bg-[#F8F9FA] dark:bg-[#131314]"
                    />
                  </div>

                  <div>
                    <label className="block text-[#5F6368] dark:text-[#9AA0A6] mb-1 font-semibold">
                      Focus Topics / Chapters (Optional)
                    </label>
                    <input
                      type="text"
                      value={examFocusTopics}
                      onChange={(e) => setExamFocusTopics(e.target.value)}
                      placeholder="e.g. Autonomic pharmacology, Nephrotic syndrome, ABGs"
                      className="w-full px-3 py-2 rounded-xl border border-[#DDE3EA] dark:border-[#333537] bg-[#F8F9FA] dark:bg-[#131314]"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[#5F6368] dark:text-[#9AA0A6] mb-1 font-semibold">
                        Format
                      </label>
                      <select
                        value={examFormat}
                        onChange={(e) =>
                          setExamFormat(e.target.value as "mixed" | "mcq" | "saq")
                        }
                        className="w-full px-3 py-2 rounded-xl border border-[#DDE3EA] dark:border-[#333537] bg-[#F8F9FA] dark:bg-[#131314]"
                      >
                        <option value="mixed">Mixed (MCQ + SAQ)</option>
                        <option value="mcq">MCQ / SBA Only</option>
                        <option value="saq">Short Answer (SAQ)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[#5F6368] dark:text-[#9AA0A6] mb-1 font-semibold">
                        Questions
                      </label>
                      <select
                        value={examCount}
                        onChange={(e) => setExamCount(Number(e.target.value))}
                        className="w-full px-3 py-2 rounded-xl border border-[#DDE3EA] dark:border-[#333537] bg-[#F8F9FA] dark:bg-[#131314] font-mono tabular-nums"
                      >
                        <option value={5}>5 Questions</option>
                        <option value={8}>8 Questions</option>
                        <option value={12}>12 Questions</option>
                        <option value={15}>15 Questions</option>
                        <option value={20}>20 Questions</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[#5F6368] dark:text-[#9AA0A6] mb-1 font-semibold">
                        Difficulty &amp; Style
                      </label>
                      <select
                        value={examDifficulty}
                        onChange={(e) => setExamDifficulty(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-[#DDE3EA] dark:border-[#333537] bg-[#F8F9FA] dark:bg-[#131314]"
                      >
                        <option value="Basic Sciences Bible (Ashraaf Level)">
                          Basic Sciences Bible (Ashraaf Level)
                        </option>
                        <option value="UCT Clinical Clerkship & SA STG">
                          UCT Clinical Clerkship &amp; SA STG
                        </option>
                        <option value="Final MBChB / Honours Distinction">
                          Final MBChB / Honours Distinction
                        </option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[#5F6368] dark:text-[#9AA0A6] mb-1 font-semibold">
                        Exam Timer Mode
                      </label>
                      <select
                        value={examDurationSetting}
                        onChange={(e) =>
                          setExamDurationSetting(Number(e.target.value))
                        }
                        className="w-full px-3 py-2 rounded-xl border border-[#DDE3EA] dark:border-[#333537] bg-[#F8F9FA] dark:bg-[#131314]"
                      >
                        <option value={-1}>
                          Timed · Auto (~{Math.max(10, Math.round(examCount * 1.5))} min)
                        </option>
                        <option value={15}>Timed · 15 min</option>
                        <option value={30}>Timed · 30 min</option>
                        <option value={45}>Timed · 45 min</option>
                        <option value={60}>Timed · 60 min</option>
                        <option value={0}>Untimed Study Mode</option>
                      </select>
                    </div>
                  </div>
                </div>

                {examError && (
                  <p className="text-xs text-red-600 dark:text-red-400">
                    {examError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={generatingExam}
                  className="w-full py-2.5 rounded-xl bg-[#0B57D0] dark:bg-[#A8C7FA] text-white dark:text-[#041E49] text-xs font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  {generatingExam ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Crafting Exam Paper &amp; Memo...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      Generate Tailor-Made Exam Paper
                    </>
                  )}
                </button>
              </form>

              {/* Saved Tailored Exams List */}
              <div className="bg-white dark:bg-[#1E1F20] rounded-2xl border border-[#DDE3EA] dark:border-[#333537] p-4 space-y-2.5">
                <h3 className="text-xs font-bold">
                  Saved Mock Papers ({tailoredExams.length})
                </h3>
                {tailoredExams.length === 0 ? (
                  <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6]">
                    Generated exam papers will appear here for offline revision &amp; PDF printing.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {tailoredExams.map((ex) => (
                      <div
                        key={ex.id}
                        className={`p-3 rounded-xl border flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                          activeExam?.id === ex.id
                            ? "border-[#0B57D0] dark:border-[#A8C7FA] bg-[#F0F4F9] dark:bg-[#282A2C]"
                            : "border-[#E0E2E5] dark:border-[#333537]"
                        }`}
                        onClick={() => {
                          setActiveExamId(ex.id);
                          setMcqSelections({});
                          setSaqDrafts({});
                          setFlaggedIds({});
                          setRevealedMemoIds({});
                          setExamSubmitted(false);
                        }}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold truncate">
                            {ex.title}
                          </div>
                          <div className="text-[11px] text-[#5F6368] dark:text-[#9AA0A6] tabular-nums">
                            {ex.questions.length} Qs · {ex.format.toUpperCase()}
                            {ex.durationMinutes ? ` · ${ex.durationMinutes}m` : ""}
                            {ex.lastScore && ex.lastScore.total > 0
                              ? ` · ${Math.round(
                                  (ex.lastScore.earned / ex.lastScore.total) * 100
                                )}%`
                              : ""}
                          </div>
                        </div>
                 <button
                type="button"
                disabled={makingModalFlashcards}
                onClick={async () => {
                  const combined = inspectSearchMatches
                    .slice(0, 4)
                    .map((m) => m.text)
                    .join("\n\n");
                  if (!combined.trim() || makingModalFlashcards) return;
                  setMakingModalFlashcards(true);
                  try {
                    const resp = await fetch("/api/ai/flashcards", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        topicOrNotes: combined.slice(0, 4200),
                        track,
                        count: 6,
                      }),
                    });
                    const data = await resp.json();
                    if (!resp.ok || !Array.isArray(data.cards)) {
                      throw new Error(data?.error || "Failed to generate flashcards.");
                    }
                    onSaveCardsToRecall(
                      data.deckTitle || inspectItem?.title || "Deck",
                      data.specialty || inspectItem?.subjectTag || "General",
                      data.cards
                    );
                    setInspectItem(null);
                  } catch (err: any) {
                    showToast(
                      err?.message || "Connect to internet to auto-generate flashcards."
                    );
                  } finally {
                    setMakingModalFlashcards(false);
                  }
                }}
                className="px-3.5 py-2 rounded-xl border border-[#DDE3EA] dark:border-[#333537] text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap disabled:opacity-50"
              >
                {makingModalFlashcards ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#0B57D0] dark:text-[#A8C7FA]" />
                ) : (
                  <Layers className="w-3.5 h-3.5 text-[#0B57D0] dark:text-[#A8C7FA]" />
                )}
                {makingModalFlashcards ? "Creating..." : "Make Flashcards"}
              </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Right Column: Interactive Timed Exam Runner & Analytics */}
            <div className="lg:col-span-7">
              {!activeExam ? (
                <div className="bg-white dark:bg-[#1E1F20] rounded-2xl border border-[#DDE3EA] dark:border-[#333537] p-10 text-center space-y-2">
                  <ClipboardCheck className="w-8 h-8 text-[#0B57D0] dark:text-[#A8C7FA] mx-auto" />
                  <h3 className="text-sm font-bold">
                    No Tailor-Made Exam Selected
                  </h3>
                  <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6] max-w-md mx-auto">
                    Select your Past Papers, Summaries, or Ashraaf&apos;s Notes on the left and click Generate to build a custom mock test with a full marking memorandum.
                  </p>
                </div>
              ) : (
                <div className="bg-white dark:bg-[#1E1F20] rounded-2xl border border-[#DDE3EA] dark:border-[#333537] p-5 space-y-5">
                  {/* Exam Header Bar + Live Countdown Timer */}
                  <div className="flex flex-col gap-3 pb-4 border-b border-[#E0E2E5] dark:border-[#333537]">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <h2 className="text-base font-bold">{activeExam.title}</h2>
                        <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6]">
                          {activeExam.difficulty} · Grounded in:{" "}
                          {activeExam.sourceTitles.slice(0, 3).join(", ") || "Curriculum"}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setShowExamPrintModal(true)}
                          className="px-3 py-1.5 rounded-xl border border-[#DDE3EA] dark:border-[#333537] hover:bg-[#F0F4F9] dark:hover:bg-[#282A2C] text-xs font-semibold inline-flex items-center gap-1.5"
                        >
                          <Printer className="w-3.5 h-3.5 text-[#0B57D0] dark:text-[#A8C7FA]" />
                          Print / Save PDF
                        </button>
                        <button
                          type="button"
                          onClick={handleGradeActiveExam}
                          className="px-3.5 py-1.5 rounded-xl bg-[#0B57D0] dark:bg-[#A8C7FA] text-white dark:text-[#041E49] text-xs font-semibold"
                        >
                          {examSubmitted ? "Graded ✓" : "Submit & Grade Exam"}
                        </button>
                      </div>
                    </div>

                    {/* Timer Controls & Quick Question Navigator */}
                    <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-[#F8FAFD] dark:bg-[#131314] border border-[#E0E2E5] dark:border-[#333537]">
                      <div className="flex items-center gap-2 text-xs">
                        <Timer
                          className={`w-4 h-4 ${
                            timerTotalSeconds > 0 && timerSecondsLeft <= 120
                              ? "text-red-500 animate-pulse"
                              : "text-[#0B57D0] dark:text-[#A8C7FA]"
                          }`}
                        />
                        <span className="font-mono tabular-nums font-bold text-sm">
                          {timerTotalSeconds > 0
                            ? formatTimerClock(timerSecondsLeft)
                            : formatTimerClock(elapsedSeconds)}
                        </span>
                        <span className="text-[11px] text-[#5F6368] dark:text-[#9AA0A6]">
                          {timerTotalSeconds > 0 ? "remaining" : "elapsed (untimed)"}
                        </span>
                        <button
                          type="button"
                          onClick={() => setTimerRunning((r) => !r)}
                          className="px-2 py-1 rounded-lg border border-[#DDE3EA] dark:border-[#333537] bg-white dark:bg-[#1E1F20] hover:bg-[#F0F4F9] font-semibold inline-flex items-center gap-1 text-[11px]"
                        >
                          {timerRunning ? (
                            <>
                              <Pause className="w-3 h-3" /> Pause
                            </>
                          ) : (
                            <>
                              <Play className="w-3 h-3" /> Start
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setTimerRunning(false);
                            setTimerSecondsLeft(timerTotalSeconds);
                            setElapsedSeconds(0);
                          }}
                          title="Reset exam timer"
                          className="p-1.5 rounded-lg border border-[#DDE3EA] dark:border-[#333537] bg-white dark:bg-[#1E1F20] hover:bg-[#F0F4F9]"
                        >
                          <RotateCcw className="w-3 h-3" />
                        </button>
                      </div>

                      {/* Question Navigator Dots */}
                      <div className="flex flex-wrap items-center gap-1">
                        {activeExam.questions.map((q, idx) => {
                          const isFlagged = Boolean(flaggedIds[q.id]);
                          const isAnswered =
                            q.type === "mcq"
                              ? mcqSelections[q.id] !== undefined
                              : Boolean((saqDrafts[q.id] || "").trim());
                          const isCorrect =
                            examSubmitted &&
                            q.type === "mcq" &&
                            mcqSelections[q.id] === q.correctIndex;
                          const isWrong =
                            examSubmitted &&
                            q.type === "mcq" &&
                            mcqSelections[q.id] !== q.correctIndex;

                          let dotClass =
                            "bg-white dark:bg-[#1E1F20] border-[#DDE3EA] dark:border-[#333537] text-[#5F6368]";
                          if (isCorrect) {
                            dotClass =
                              "bg-emerald-500 border-emerald-600 text-white";
                          } else if (isWrong) {
                            dotClass = "bg-red-500 border-red-600 text-white";
                          } else if (isFlagged) {
                            dotClass =
                              "bg-amber-100 dark:bg-amber-900/50 border-amber-500 text-amber-800 dark:text-amber-200";
                          } else if (isAnswered) {
                            dotClass =
                              "bg-[#E8F0FE] dark:bg-[#004A77] border-[#0B57D0] text-[#0B57D0] dark:text-[#A8C7FA]";
                          }

                          return (
                            <button
                              key={q.id}
                              type="button"
                              onClick={() => {
                                const el = document.getElementById(`exam-q-${q.id}`);
                                el?.scrollIntoView({
                                  behavior: "smooth",
                                  block: "center",
                                });
                              }}
                              title={`Jump to Question ${idx + 1}${
                                isFlagged ? " (Flagged)" : ""
                              }`}
                              className={`w-7 h-7 rounded-lg border text-[11px] font-mono font-bold transition-colors ${dotClass}`}
                            >
                              {idx + 1}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* UCT Score Analytics Dashboard (Shown once graded or attempted) */}
                  {(examSubmitted || activeExam.lastScore) && activeExam.lastScore && (
                    <div className="p-4 rounded-2xl border border-[#DDE3EA] dark:border-[#333537] bg-[#F8FAFD] dark:bg-[#131314] space-y-3">
                      {(() => {
                        const sc = activeExam.lastScore!;
                        const pct =
                          sc.total > 0 ? Math.round((sc.earned / sc.total) * 100) : 0;
                        const band =
                          sc.total === 0
                            ? "SAQ Self-Marked Paper"
                            : pct >= 75
                            ? "Honours / First Class (≥75%)"
                            : pct >= 50
                            ? "Pass (50–74%)"
                            : "Needs Review (<50%)";
                        const bandColor =
                          sc.total === 0
                            ? "text-[#0B57D0] dark:text-[#A8C7FA]"
                            : pct >= 75
                            ? "text-emerald-600 dark:text-emerald-400"
                            : pct >= 50
                            ? "text-[#0B57D0] dark:text-[#A8C7FA]"
                            : "text-amber-600 dark:text-amber-400";

                        return (
                          <>
                            <div className="flex flex-wrap items-center justify-between gap-3">
                              <div className="flex items-center gap-2.5">
                                <BarChart3 className="w-5 h-5 text-[#0B57D0] dark:text-[#A8C7FA]" />
                                <div>
                                  <div className="text-xs font-bold flex items-center gap-2">
                                    <span>Exam Score Analytics</span>
                                    <span className={`font-semibold ${bandColor}`}>
                                      · {band}
                                    </span>
                                  </div>
                                  <div className="text-[11px] font-mono tabular-nums text-[#5F6368] dark:text-[#9AA0A6]">
                                    {sc.total > 0
                                      ? `MCQ Score: ${sc.earned}/${sc.total} (${pct}%)`
                                      : "SAQ Rubric Ready"}
                                    {typeof sc.durationSeconds === "number" &&
                                    sc.durationSeconds > 0
                                      ? ` · Time: ${formatTimerClock(sc.durationSeconds)}`
                                      : ""}
                                    {typeof sc.flaggedCount === "number" &&
                                    sc.flaggedCount > 0
                                      ? ` · ${sc.flaggedCount} flagged`
                                      : ""}
                                  </div>
                                </div>
                              </div>

                              <button
                                type="button"
                                onClick={handleMakeFlashcardsFromMissedOrFlagged}
                                className="px-3 py-1.5 rounded-xl bg-[#0B57D0] dark:bg-[#A8C7FA] text-white dark:text-[#041E49] text-xs font-semibold inline-flex items-center gap-1.5"
                              >
                                <Layers className="w-3.5 h-3.5" />
                                Make Flashcards from Missed / Flagged
                              </button>
                            </div>

                            {sc.topicBreakdown && sc.topicBreakdown.length > 0 && (
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                                {sc.topicBreakdown.map((tb) => {
                                  const tPct =
                                    tb.total > 0
                                      ? Math.round((tb.earned / tb.total) * 100)
                                      : 0;
                                  return (
                                    <div key={tb.topic} className="space-y-1 text-[11px]">
                                      <div className="flex justify-between font-medium">
                                        <span className="truncate">{tb.topic}</span>
                                        <span className="font-mono tabular-nums">
                                          {tb.earned}/{tb.total} ({tPct}%)
                                        </span>
                                      </div>
                                      <div className="h-1.5 rounded-full bg-[#E0E2E5] dark:bg-[#282A2C] overflow-hidden">
                                        <div
                                          className={`h-full rounded-full ${
                                            tPct >= 75
                                              ? "bg-emerald-500"
                                              : tPct >= 50
                                              ? "bg-[#0B57D0]"
                                              : "bg-amber-500"
                                          }`}
                                          style={{ width: `${tPct}%` }}
                                        />
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </>
                        );
                      })()}
                    </div>
                  )}

                  {/* Questions List */}
                  <div className="space-y-5">
                    {activeExam.questions.map((q, idx) => {
                      const showMemo = revealedMemoIds[q.id] || examSubmitted;
                      const picked = mcqSelections[q.id];
                      const isFlagged = Boolean(flaggedIds[q.id]);
                      return (
                        <div
                          id={`exam-q-${q.id}`}
                          key={q.id}
                          className={`p-4 rounded-2xl border space-y-3 transition-colors ${
                            isFlagged
                              ? "border-amber-400 dark:border-amber-600 bg-amber-50/40 dark:bg-amber-950/15"
                              : "border-[#E0E2E5] dark:border-[#333537] bg-[#F8FAFD] dark:bg-[#18191B]"
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-[#0B57D0] dark:text-[#A8C7FA] font-mono tabular-nums">
                                Question {idx + 1} · {q.type.toUpperCase()} ({q.marks}{" "}
                                {q.marks === 1 ? "mark" : "marks"})
                              </span>
                              {q.topic && (
                                <span className="px-2 py-0.5 rounded-md bg-[#E8F0FE] dark:bg-[#282A2C] text-[10px] font-semibold text-[#0B57D0] dark:text-[#A8C7FA]">
                                  {q.topic}
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-2">
                              <span className="text-[11px] text-[#5F6368] dark:text-[#9AA0A6]">
                                Ref: {q.sourceRef}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  setFlaggedIds((prev) => ({
                                    ...prev,
                                    [q.id]: !prev[q.id],
                                  }))
                                }
                                className={`px-2 py-1 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 transition-colors ${
                                  isFlagged
                                    ? "border-amber-500 bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-200"
                                    : "border-[#DDE3EA] dark:border-[#333537] text-[#5F6368] hover:text-amber-600"
                                }`}
                              >
                                <Flag className="w-3 h-3" />
                                {isFlagged ? "Flagged" : "Flag"}
                              </button>
                            </div>
                          </div>

                          <p className="text-xs sm:text-sm font-medium leading-relaxed">
                            {q.stem}
                          </p>

                          {q.type === "mcq" && Array.isArray(q.options) && q.options.length > 0 ? (
                            <div className="space-y-1.5">
                              {q.options.map((opt, optIdx) => {
                                const isPicked = picked === optIdx;
                                const isCorrect = q.correctIndex === optIdx;
                                let style =
                                  "border-[#DDE3EA] dark:border-[#333537] bg-white dark:bg-[#131314]";
                                if (showMemo) {
                                  if (isCorrect) {
                                    style =
                                      "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200";
                                  } else if (isPicked) {
                                    style =
                                      "border-red-500 bg-red-50 dark:bg-red-950/40 text-red-900 dark:text-red-200";
                                  }
                                } else if (isPicked) {
                                  style =
                                    "border-[#0B57D0] dark:border-[#A8C7FA] bg-[#E8F0FE] dark:bg-[#004A77]/40";
                                }
                                return (
                                  <button
                                    key={optIdx}
                                    type="button"
                                    onClick={() =>
                                      setMcqSelections((prev) => ({
                                        ...prev,
                                        [q.id]: optIdx,
                                      }))
                                    }
                                    className={`w-full text-left px-3 py-2 rounded-xl border text-xs flex items-start gap-2 transition-colors ${style}`}
                                  >
                                    <span className="font-mono font-bold shrink-0">
                                      {String.fromCharCode(65 + optIdx)}.
                                    </span>
                                    <span>{opt}</span>
                                  </button>
                                );
                              })}
                            </div>
                          ) : (
                            <textarea
                              rows={3}
                              value={saqDrafts[q.id] || ""}
                              onChange={(e) =>
                                setSaqDrafts((prev) => ({
                                  ...prev,
                                  [q.id]: e.target.value,
                                }))
                              }
                              placeholder="Type your structured answer here before revealing the marking memo..."
                              className="w-full p-2.5 rounded-xl border border-[#DDE3EA] dark:border-[#333537] bg-white dark:bg-[#131314] text-xs"
                            />
                          )}

                          <div className="flex justify-end">
                            <button
                              type="button"
                              onClick={() =>
                                setRevealedMemoIds((prev) => ({
                                  ...prev,
                                  [q.id]: !prev[q.id],
                                }))
                              }
                              className="text-xs font-semibold text-[#0B57D0] dark:text-[#A8C7FA] hover:underline"
                            >
                              {showMemo ? "Hide Marking Memo" : "Check Marking Memo"}
                            </button>
                          </div>

                          {showMemo && (
                            <div className="p-3.5 rounded-xl bg-white dark:bg-[#131314] border border-[#DDE3EA] dark:border-[#333537] text-xs space-y-1.5 leading-relaxed">
                              <div>
                                <strong>Marking Memo:</strong>{" "}
                                <span className="whitespace-pre-wrap">{q.modelAnswer}</span>
                              </div>
                              <div>
                                <strong>Explanation:</strong> {q.explanation}
                              </div>
                              {q.examinerTip && (
                                <div className="text-[#0B57D0] dark:text-[#A8C7FA]">
                                  <strong>Examiner Tip:</strong> {q.examinerTip}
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
          </div>
        )}
      </div>

      {/* ================================================================= */}
      {/* MODAL 1: SEARCH & READ INSIDE RESOURCE (ASHRAAF'S NOTES READER)   */}
      {/* ================================================================= */}
      {inspectItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 print:hidden">
          <div className="w-full max-w-4xl max-h-[88vh] flex flex-col rounded-3xl bg-white dark:bg-[#1E1F20] shadow-2xl border border-[#DDE3EA] dark:border-[#333537] overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E0E2E5] dark:border-[#333537] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="font-bold text-base truncate">{inspectItem.title}</h3>
                <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6]">
                  {inspectItem.fileName}
                  {inspectItem.numPages ? ` · ${inspectItem.numPages} pages indexed offline` : ""}
                </p>
              </div>
              <button
                onClick={() => setInspectItem(null)}
                className="p-1.5 rounded-lg hover:bg-[#F0F4F9] dark:hover:bg-[#282A2C]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 border-b border-[#E0E2E5] dark:border-[#333537] flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#5F6368] absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={inspectQuery}
                  onChange={(e) => setInspectQuery(e.target.value)}
                  placeholder="Search keywords inside this document (e.g. Frank-Starling, cranial nerve VII, loop diuretic)..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#DDE3EA] dark:border-[#333537] bg-[#F8F9FA] dark:bg-[#131314] text-xs outline-none focus:border-[#0B57D0]"
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  const combined = inspectSearchMatches
                    .slice(0, 6)
                    .map((m) => `[Page ${m.page}]\n${m.text}`)
                    .join("\n\n");
                  if (!combined.trim()) return;
                  handleSendExcerptToNotebook(
                    `${inspectItem.title}${inspectQuery ? ` (${inspectQuery})` : ""}`,
                    combined
                  );
                }}
                className="px-3.5 py-2 rounded-xl bg-[#0B57D0] text-white text-xs font-semibold whitespace-nowrap"
              >
                Send Matches to Notebook
              </button>
              <button
                type="button"
                onClick={async () => {
                  const combined = inspectSearchMatches
                    .slice(0, 4)
                    .map((m) => m.text)
                    .join("\n\n");
                  if (!combined.trim()) return;
                  try {
                    const resp = await fetch("/api/ai/flashcards", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        topicOrNotes: combined.slice(0, 4200),
                        track,
                        count: 6,
                      }),
                    });
                    const data = await resp.json();
                    if (resp.ok && Array.isArray(data.cards)) {
                      onSaveCardsToRecall(
                        data.deckTitle || inspectItem.title,
                        data.specialty || inspectItem.subjectTag,
                        data.cards
                      );
                      setInspectItem(null);
                    }
                  } catch {
                    showToast("Connect to internet to auto-generate flashcards.");
                  }
                }}
                className="px-3.5 py-2 rounded-xl border border-[#DDE3EA] dark:border-[#333537] text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap"
              >
                <Layers className="w-3.5 h-3.5 text-[#0B57D0] dark:text-[#A8C7FA]" />
                Make Flashcards
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {inspectItem.bookmarks && inspectItem.bookmarks.length > 0 && !inspectQuery && (
                <div className="space-y-1.5">
                  <div className="text-xs font-semibold text-[#5F6368] dark:text-[#9AA0A6]">
                    Detected PDF Chapters / Sections
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {inspectItem.bookmarks.slice(0, 18).map((b, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => setInspectQuery(b.title.split(" ").slice(0, 2).join(" "))}
                        className="px-2.5 py-1 rounded-lg bg-[#F0F4F9] dark:bg-[#282A2C] text-[11px] font-medium hover:text-[#0B57D0]"
                      >
                        p.{b.pageNumber} · {b.title.slice(0, 32)}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {inspectLoading ? (
                <div className="py-12 text-center text-xs text-[#5F6368] flex items-center justify-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Loading offline document index...
                </div>
              ) : inspectSearchMatches.length === 0 ? (
                <p className="text-xs text-[#5F6368] text-center py-8">
                  No pages matched &ldquo;{inspectQuery}&rdquo;. Try a broader medical keyword.
                </p>
              ) : (
                inspectSearchMatches.map((m, idx) => (
                  <div
                    key={idx}
                    className="p-4 rounded-2xl border border-[#E0E2E5] dark:border-[#333537] bg-[#F8FAFD] dark:bg-[#131314] space-y-2"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono font-bold text-[#0B57D0] dark:text-[#A8C7FA]">
                        Page / Section {m.page}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          handleSendExcerptToNotebook(
                            `${inspectItem.title} (p.${m.page})`,
                            m.text
                          )
                        }
                        className="text-[11px] font-semibold text-[#0B57D0] dark:text-[#A8C7FA] hover:underline"
                      >
                        Send Page to Notebook
                      </button>
                    </div>
                    <p className="text-xs leading-relaxed whitespace-pre-wrap">
                      {m.text}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* MODAL 2: MANUAL PASTE RESOURCE OR PAST PAPER SUMMARY              */}
      {/* ================================================================= */}
      {showManualModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 print:hidden">
          <div className="w-full max-w-lg rounded-3xl bg-white dark:bg-[#1E1F20] p-6 space-y-4 shadow-2xl border border-[#DDE3EA] dark:border-[#333537]">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base">
                Add Notes or Past Paper Summary
              </h3>
              <button
                onClick={() => setShowManualModal(false)}
                className="p-1 rounded-lg hover:bg-[#F0F4F9] dark:hover:bg-[#282A2C]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveManualEntry} className="space-y-3 text-xs">
              <div>
                <label className="block text-[#5F6368] dark:text-[#9AA0A6] mb-1 font-semibold">
                  Title
                </label>
                <input
                  type="text"
                  required
                  value={manualTitle}
                  onChange={(e) => setManualTitle(e.target.value)}
                  placeholder="e.g. UCT 2024 Renal Block Test Summary"
                  className="w-full px-3 py-2 rounded-xl border border-[#DDE3EA] dark:border-[#333537] bg-[#F8F9FA] dark:bg-[#131314]"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <select
                  value={manualCat}
                  onChange={(e) => setManualCat(e.target.value as ResourceCategory)}
                  className="px-2.5 py-2 rounded-xl border border-[#DDE3EA] dark:border-[#333537] bg-[#F8F9FA] dark:bg-[#131314]"
                >
                  {(Object.keys(CATEGORY_LABELS) as ResourceCategory[]).map((c) => (
                    <option key={c} value={c}>
                      {CATEGORY_LABELS[c]}
                    </option>
                  ))}
                </select>
                <select
                  value={manualSubject}
                  onChange={(e) => setManualSubject(e.target.value)}
                  className="px-2.5 py-2 rounded-xl border border-[#DDE3EA] dark:border-[#333537] bg-[#F8F9FA] dark:bg-[#131314]"
                >
                  {SUBJECT_OPTIONS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={manualYear}
                  onChange={(e) => setManualYear(e.target.value)}
                  placeholder="Year (2024)"
                  className="px-2.5 py-2 rounded-xl border border-[#DDE3EA] dark:border-[#333537] bg-[#F8F9FA] dark:bg-[#131314] font-mono"
                />
              </div>
              <textarea
                required
                rows={7}
                value={manualBody}
                onChange={(e) => setManualBody(e.target.value)}
                placeholder="Paste past paper questions, recurring topics, or personal high-yield summaries..."
                className="w-full p-3 rounded-xl border border-[#DDE3EA] dark:border-[#333537] bg-[#F8F9FA] dark:bg-[#131314]"
              />
              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowManualModal(false)}
                  className="flex-1 py-2 rounded-xl border border-[#DDE3EA] dark:border-[#333537] font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2 rounded-xl bg-[#0B57D0] text-white font-semibold"
                >
                  Save to Vault
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* MODAL 3: PRINTABLE / PDF EXAM PAPER & MEMORANDUM                  */}
      {/* ================================================================= */}
      {showExamPrintModal && activeExam && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 print:static print:bg-white print:p-0 print:block">
          <div className="w-full max-w-4xl max-h-[92vh] flex flex-col rounded-3xl bg-white dark:bg-[#1E1F20] shadow-2xl border border-[#DDE3EA] dark:border-[#333537] overflow-hidden print:max-w-none print:max-h-none print:rounded-none print:shadow-none print:border-none print:overflow-visible print:bg-white print:text-black">
            <div className="px-6 py-4 border-b border-[#E0E2E5] dark:border-[#333537] flex flex-wrap items-center justify-between gap-3 bg-[#F8FAFD] dark:bg-[#18191B] print:hidden">
              <div>
                <h3 className="font-bold text-base">
                  Print / Export Tailor-Made Exam Paper
                </h3>
                <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6]">
                  Choose whether to include the Marking Memorandum before printing or saving as PDF.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#DDE3EA] dark:border-[#333537] text-xs font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={printIncludeMemo}
                    onChange={(e) => setPrintIncludeMemo(e.target.checked)}
                  />
                  Include Marking Memorandum
                </label>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-4 py-1.5 rounded-xl bg-[#0B57D0] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print / Save PDF
                </button>
                <button
                  type="button"
                  onClick={() => setShowExamPrintModal(false)}
                  className="p-1.5 rounded-lg hover:bg-[#E4EBF5] dark:hover:bg-[#282A2C]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-6 sm:p-8 bg-white text-[#111827] space-y-6 print:overflow-visible print:p-0">
              <div className="border-b-2 border-[#111827] pb-4 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[#4B5563]">
                    {profile.institution} · Custom Exam Prep Paper
                  </div>
                  <h2 className="text-xl font-bold">{activeExam.title}</h2>
                  <p className="text-xs text-[#374151] mt-1">
                    Candidate: {profile.salutation ? `${profile.salutation} ` : ""}
                    {profile.preferredName} · {activeExam.difficulty}
                  </p>
                </div>
                <div className="text-xs text-right font-mono tabular-nums">
                  <div>
                    Total Marks:{" "}
                    {activeExam.questions.reduce((s, q) => s + q.marks, 0)}
                  </div>
                  <div>{activeExam.questions.length} Questions</div>
                </div>
              </div>

              <div className="space-y-5">
                {activeExam.questions.map((q, i) => (
                  <div key={q.id} className="space-y-2 break-inside-avoid">
                    <div className="text-xs font-bold">
                      Question {i + 1} [{q.marks}{" "}
                      {q.marks === 1 ? "mark" : "marks"}]
                    </div>
                    <p className="text-xs leading-relaxed">{q.stem}</p>
                    {q.type === "mcq" && Array.isArray(q.options) && q.options.length > 0 ? (
                      <div className="pl-4 space-y-1 text-xs">
                        {q.options.map((opt, oi) => (
                          <div key={oi}>
                            <strong>{String.fromCharCode(65 + oi)}.</strong> {opt}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="border border-dashed border-[#9CA3AF] rounded-lg h-20" />
                    )}
                  </div>
                ))}
              </div>

              {printIncludeMemo && (
                <div className="pt-6 border-t-2 border-[#111827] space-y-4">
                  <h3 className="text-sm font-bold uppercase tracking-wider">
                    Official Marking Memorandum
                  </h3>
                  {activeExam.questions.map((q, i) => (
                    <div key={q.id} className="text-xs space-y-1 border-b border-[#E5E7EB] pb-3">
                      <div className="font-bold">
                        Q{i + 1} Answer:{" "}
                        {q.type === "mcq" && typeof q.correctIndex === "number"
                          ? `${String.fromCharCode(65 + q.correctIndex)} — `
                          : ""}
                        <span className="font-normal whitespace-pre-wrap">
                          {q.modelAnswer}
                        </span>
                      </div>
                      <div className="text-[#374151]">
                        <strong>Rationale:</strong> {q.explanation}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* MODAL 4: GOOGLE DRIVE, ONEDRIVE & CLOUD LINK BROWSER              */}
      {/* ================================================================= */}
      <CloudDrivePicker
        isOpen={showDrivePicker}
        onClose={() => setShowDrivePicker(false)}
        contextLabel="Resources Vault"
        supportedAiActions={["none", "study_guide", "study_pack", "flashcards"]}
        defaultAiAction="study_guide"
        onSelectFile={(picked) => {
          void handleImportedFromDrive(picked);
        }}
        onSelectFiles={(pickedFiles, aiAction) =>
          handleImportedBatchFromCloud(pickedFiles, aiAction)
        }
      />

      {/* ================================================================= */}
      {/* MODAL 5: EXPLICIT GOOGLE DRIVE BACKUP CONFIRMATION DIALOG         */}
      {/* ================================================================= */}
      {backupConfirmItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 print:hidden">
          <div className="w-full max-w-md rounded-3xl bg-white dark:bg-[#1E1F20] p-6 space-y-4 shadow-2xl border border-[#DDE3EA] dark:border-[#333537]">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-blue-50 dark:bg-blue-900/30 text-[#0B57D0] dark:text-[#A8C7FA]">
                  <CloudUpload className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-base">Back up file to Google Drive?</h3>
                  <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6]">
                    Confirmation required before uploading
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setBackupConfirmItem(null)}
                className="p-1 rounded-lg hover:bg-[#F0F4F9] dark:hover:bg-[#282A2C]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3.5 rounded-2xl bg-[#F8FAFD] dark:bg-[#131314] border border-[#E0E2E5] dark:border-[#333537] text-xs space-y-1.5">
              <div>
                <strong>File:</strong> {backupConfirmItem.fileName} (
                {formatBytes(backupConfirmItem.sizeBytes)})
              </div>
              <div>
                <strong>Destination Folder:</strong> Google Drive /{" "}
                <span className="font-semibold text-[#0B57D0] dark:text-[#A8C7FA]">
                  Meridian Med Vault
                </span>
              </div>
              <p className="text-[#5F6368] dark:text-[#9AA0A6] pt-1">
                This will create the &ldquo;Meridian Med Vault&rdquo; folder (if needed) and
                upload a copy of your file to your Google Drive.
              </p>
              {backupConfirmItem.googleDriveWebLink && (
                <div className="pt-1">
                  <a
                    href={backupConfirmItem.googleDriveWebLink}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[#0B57D0] dark:text-[#A8C7FA] font-semibold hover:underline"
                  >
                    <ExternalLink className="w-3 h-3" />
                    Open existing Drive copy
                  </a>
                </div>
              )}
            </div>

            <div className="flex gap-2 pt-1 text-xs">
              <button
                type="button"
                disabled={backingUpToDrive}
                onClick={() => setBackupConfirmItem(null)}
                className="flex-1 py-2 rounded-xl border border-[#DDE3EA] dark:border-[#333537] font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={backingUpToDrive}
                onClick={() => void handleConfirmDriveBackup()}
                className="flex-1 py-2 rounded-xl bg-[#0B57D0] dark:bg-[#A8C7FA] text-white dark:text-[#041E49] font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
              >
                {backingUpToDrive ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Uploading...
                  </>
                ) : (
                  <>
                    <CloudUpload className="w-3.5 h-3.5" />
                    Confirm Backup
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
