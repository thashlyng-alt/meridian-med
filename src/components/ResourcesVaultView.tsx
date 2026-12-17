import React, { useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  BookMarked,
  BookOpen,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  ChevronRight,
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
  Folder,
  FolderArchive,
  FolderOpen,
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
  CourseId,
  CustomUWorldBank,
  CustomUWorldQuestion,
  ExamMilestone,
  ExamTrack,
  FlashcardDraftInput,
  NotebookSource,
  ResourceCategory,
  ResourceVaultItem,
  StudyTask,
  TailoredExamPaper,
  TailoredExamQuestion,
  UserProfile,
  WeakSpotTopic,
} from "../types";
import { getCourseMeta } from "../data/seedData";
import { parseClaudeMcqBank } from "../utils/mcqBankParser";
import { FileDropzone } from "./FileDropzone";
import {
  SimpleResourceUploader,
  type ExtractedSimpleFile,
} from "./SimpleResourceUploader";
import { VisualDocumentViewerModal } from "./VisualDocumentViewerModal";
import {
  CloudDrivePicker,
  type CloudAiAction,
  type CloudPickedFile,
  type CloudProviderId,
} from "./CloudDrivePicker";
import {
  compactVaultPayloadToCapsule,
  deleteVaultFilePayload,
  extractAnyFile,
  formatBytes,
  getStoredVaultIds,
  getVaultFilePayload,
  getVaultStorageEstimate,
  pruneOrphanedVaultPayloads,
  renderPdfPagesForOcr,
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
import {
  getOneDriveStatus,
  signInWithOneDrive,
  uploadTextToOneDrive,
} from "../utils/oneDriveWorkspace";

interface ResourcesVaultViewProps {
  profile: UserProfile;
  track: ExamTrack;
  items: ResourceVaultItem[];
  tailoredExams: TailoredExamPaper[];
  exams?: ExamMilestone[];
  customUWorldBanks?: CustomUWorldBank[];
  onSaveCustomUWorldBanks?: (banks: CustomUWorldBank[]) => void;
  onOpenMcqBank?: (bankTitle: string, courseId?: CourseId) => void;
  onSaveItems: (next: ResourceVaultItem[]) => void;
  onSaveTailoredExams: (next: TailoredExamPaper[]) => void;
  onAddSourceToNotebook: (src: Omit<NotebookSource, "id" | "addedAt">) => void;
  onSaveCardsToRecall: (
    title: string,
    specialty: string,
    cards: FlashcardDraftInput[],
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
  embedded?: boolean;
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
  "Biomedical / PBL",
  "IHS (Integrated Health Systems)",
  "Clinical Skills",
  "Family Medicine",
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
  "General",
];

type VaultSubTab = "resources" | "past_papers" | "exam_studio";

export const ResourcesVaultView: React.FC<ResourcesVaultViewProps> = ({
  profile,
  track,
  items,
  tailoredExams,
  exams = [],
  customUWorldBanks = [],
  onSaveCustomUWorldBanks,
  onOpenMcqBank,
  onSaveItems,
  onSaveTailoredExams,
  onAddSourceToNotebook,
  onSaveCardsToRecall,
  onAddTasksToPlanner,
  onLogWeakSpot,
  onSyncFromCourses,
  onOpenNotebookWithItems,
  onDeleteItemSynced,
  embedded = false,
}) => {
  const [subTab, setSubTab] = useState<VaultSubTab>("resources");
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [lastImportedBank, setLastImportedBank] = useState<{ title: string; courseId?: CourseId } | null>(null);
  const [openFolders, setOpenFolders] = useState<Record<string, boolean>>({});

  // Upload Settings & Smart Ingest
  const [uploadCategory, setUploadCategory] =
    useState<ResourceCategory>("ashraaf_basic_science");
  const [uploadSubject, setUploadSubject] = useState<string>(
    "Basic Sciences (Integrated)"
  );
  const [uploadYear, setUploadYear] = useState<string>("2025");
  const [uploadPaperType, setUploadPaperType] = useState<string>("MCQ & SAQ");
  const [smartIngestEnabled, setSmartIngestEnabled] = useState<boolean>(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgressText, setUploadProgressText] = useState<string>("");

  // Google Drive & OneDrive Live Picker & Backup Confirmation Modal
  const [showDrivePicker, setShowDrivePicker] = useState(false);
  const [cloudProviderDefault, setCloudProviderDefault] = useState<CloudProviderId>("google_drive");
  const [backupConfirmItem, setBackupConfirmItem] =
    useState<ResourceVaultItem | null>(null);
  const [backingUpToDrive, setBackingUpToDrive] = useState(false);
  const [backingUpToOneDrive, setBackingUpToOneDrive] = useState(false);

  // Device Storage & Knowledge Capsule State
  const [storageInfo, setStorageInfo] = useState<StorageEstimateInfo | null>(null);
  const [localVaultIds, setLocalVaultIds] = useState<Set<string> | null>(null);
  const [cleaningCache, setCleaningCache] = useState(false);
  const [showStorageGuide, setShowStorageGuide] = useState(false);
  const [compactingId, setCompactingId] = useState<string | null>(null);
  const [ocrLoadingId, setOcrLoadingId] = useState<string | null>(null);

  const refreshStorageEstimate = () => {
    void getVaultStorageEstimate().then(setStorageInfo);
    void getStoredVaultIds().then(setLocalVaultIds);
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

  // Split-Pane Reader / TOC Explorer Modal
  const [inspectItem, setInspectItem] = useState<ResourceVaultItem | null>(null);
  const [inspectPages, setInspectPages] = useState<PageTextChunk[]>([]);
  const [inspectFullText, setInspectFullText] = useState<string>("");
  const [inspectQuery, setInspectQuery] = useState<string>("");
  const [inspectPageStart, setInspectPageStart] = useState<number>(1);
  const [inspectPageEnd, setInspectPageEnd] = useState<number>(9999);
  const [activeBookmarkIdx, setActiveBookmarkIdx] = useState<number | null>(null);
  const [inspectLoading, setInspectLoading] = useState(false);
  const [makingModalFlashcards, setMakingModalFlashcards] = useState(false);
  const [visualInspectItem, setVisualInspectItem] = useState<ResourceVaultItem | null>(null);

  // Past Paper Cross-Analyzer Heatmap State
  const [heatmapLoading, setHeatmapLoading] = useState(false);
  const [heatmapError, setHeatmapError] = useState<string | null>(null);
  const [heatmapResult, setHeatmapResult] = useState<{
    papersAnalyzed: number;
    recurringTopics: Array<{
      topic: string;
      paperCount: number;
      papersCited: string[];
      examWeight: string;
      focusTip: string;
    }>;
    lectureVsExamGaps: Array<{
      gapTitle: string;
      whyItMatters: string;
      recommendedAction: string;
    }>;
    topThreePriorities: string[];
  } | null>(null);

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

  const getEffectiveVaultId = (item: ResourceVaultItem) => item.vaultId || item.id;

  const classifyUploadWithAi = async (
    fileName: string,
    sampleText: string,
    outlineTitles: string[]
  ): Promise<{
    cleanTitle?: string;
    suggestedCategory?: ResourceCategory;
    suggestedSubject?: string;
    examYear?: string;
    synopsis?: string;
  } | null> => {
    if (!smartIngestEnabled || !navigator.onLine) return null;
    try {
      const resp = await fetch("/api/ai/classify-upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fileName,
          sampleText: sampleText.slice(0, 4500),
          outlineTitles,
          subjects: SUBJECT_OPTIONS,
        }),
      });
      if (!resp.ok) return null;
      return await resp.json();
    } catch {
      return null;
    }
  };

  const handleFilesUpload = async (
    files: File[],
    defaultCategoryOverride?: ResourceCategory
  ) => {
    if (files.length === 0) return;
    setIsUploading(true);
    const chosenCat = defaultCategoryOverride ?? uploadCategory;
    const newItems: ResourceVaultItem[] = [];
    const seenSignatures = new Set(
      items
        .filter((ex) => ex.fileName && ex.sizeBytes > 0)
        .map((ex) => `${ex.fileName.toLowerCase()}::${ex.sizeBytes}`)
    );
    let skippedDupes = 0;
    let failedStorageCount = 0;

    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const sig = `${file.name.toLowerCase()}::${file.size}`;
        if (seenSignatures.has(sig)) {
          skippedDupes += 1;
          continue;
        }
        seenSignatures.add(sig);

        setUploadProgressText(`Processing ${file.name} (${i + 1}/${files.length})...`);
        const extracted = await extractAnyFile(file, {
          maxPdfPages: 2500, // Supports full 100MB+ textbooks without truncation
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
        if (!storedOk) failedStorageCount += 1;

        let finalTitle = extracted.title;
        let finalCat = chosenCat;
        let finalSubject = uploadSubject;
        let finalYear =
          chosenCat === "past_paper" || chosenCat === "past_paper_summary"
            ? uploadYear
            : undefined;
        let aiSynopsis: string | undefined;

        if (smartIngestEnabled && navigator.onLine && extracted.fullText.length > 40) {
          setUploadProgressText(`Smart Ingest tagging "${extracted.title}"...`);
          const aiMeta = await classifyUploadWithAi(
            file.name,
            extracted.previewText || extracted.fullText,
            (extracted.bookmarks || []).slice(0, 20).map((b) => b.title)
          );
          if (aiMeta) {
            if (aiMeta.cleanTitle?.trim()) finalTitle = aiMeta.cleanTitle.trim();
            if (
              !defaultCategoryOverride &&
              aiMeta.suggestedCategory &&
              aiMeta.suggestedCategory in CATEGORY_LABELS
            ) {
              finalCat = aiMeta.suggestedCategory;
            }
            if (
              aiMeta.suggestedSubject &&
              SUBJECT_OPTIONS.includes(aiMeta.suggestedSubject)
            ) {
              finalSubject = aiMeta.suggestedSubject;
            }
            if (
              (finalCat === "past_paper" || finalCat === "past_paper_summary") &&
              aiMeta.examYear?.trim()
            ) {
              finalYear = aiMeta.examYear.trim();
            }
            if (aiMeta.synopsis?.trim()) aiSynopsis = aiMeta.synopsis.trim();
          }
        }

        newItems.push({
          id,
          vaultId: storedOk ? id : undefined,
          title: finalTitle,
          fileName: file.name,
          mimeType: extracted.mimeType,
          sizeBytes: extracted.sizeBytes,
          category: finalCat,
          subjectTag: finalSubject,
          examYear: finalYear,
          paperType:
            finalCat === "past_paper" || finalCat === "past_paper_summary"
              ? uploadPaperType
              : undefined,
          numPages: extracted.numPages,
          bookmarks: storedOk ? extracted.bookmarks?.slice(0, 120) : extracted.bookmarks,
          previewText: storedOk
            ? extracted.previewText.slice(0, 2000)
            : extracted.previewText.slice(0, 10000),
          aiSummary: aiSynopsis,
          hasIndexedDbBlob: storedOk,
          isScannedPdf: extracted.isScannedPdf,
          addedAt: Date.now(),
        });
      }

      if (newItems.length > 0) {
        onSaveItems([...newItems, ...items]);
      }

      // Auto-sync uploaded lecture notes & guidelines into active Notebook AI sources with shared vaultId
      let syncedCount = 0;
      for (const item of newItems) {
        if (
          item.category === "lecture_notes" ||
          item.category === "ashraaf_basic_science" ||
          item.category === "clinical_guideline" ||
          item.category === "past_paper_summary"
        ) {
          const payload = item.hasIndexedDbBlob
            ? await getVaultFilePayload(getEffectiveVaultId(item))
            : null;
          const textBody = payload?.fullText || item.previewText;
          if (textBody && textBody.trim().length > 20) {
            onAddSourceToNotebook({
              title: item.title.slice(0, 80),
              kind: "lecture_notes",
              systemTag: "all",
              vaultId: item.hasIndexedDbBlob ? getEffectiveVaultId(item) : undefined,
              pageCount: item.numPages,
              selected: true,
              content: textBody.slice(0, item.hasIndexedDbBlob ? 8000 : 24000),
            });
            syncedCount += 1;
          }
        }
      }

      refreshStorageEstimate();
      if (newItems.length === 0 && skippedDupes > 0) {
        showToast(
          `Skipped ${skippedDupes} duplicate file${skippedDupes === 1 ? "" : "s"} already in Library.`
        );
      } else {
        showToast(
          newItems.length === 1
            ? `Uploaded "${newItems[0].title}" to Vault${syncedCount > 0 ? " & synced to Notebook AI" : ""}${skippedDupes > 0 ? ` · Skipped ${skippedDupes} duplicate` : ""}${failedStorageCount > 0 ? " · Low disk space for raw PDF" : ""}`
            : `Uploaded ${newItems.length} files to Vault${syncedCount > 0 ? ` (${syncedCount} synced to Notebook AI)` : ""}${skippedDupes > 0 ? ` · Skipped ${skippedDupes} duplicate(s)` : ""}${failedStorageCount > 0 ? " · Low disk space for raw PDF" : ""}`
        );
      }
    } catch {
      showToast("Error reading one of the files.");
    } finally {
      setIsUploading(false);
      setUploadProgressText("");
    }
  };

  const handleSimpleUploadFiles = async (
    stagedFiles: ExtractedSimpleFile[],
    opts: {
      category: ResourceCategory;
      subject: string;
      syncToNotebook: boolean;
      autoSmartTag: boolean;
    }
  ) => {
    if (stagedFiles.length === 0) return;
    setIsUploading(true);
    const newItems: ResourceVaultItem[] = [];
    const seenSignatures = new Set(
      items
        .filter((ex) => ex.fileName && ex.sizeBytes > 0)
        .map((ex) => `${ex.fileName.toLowerCase()}::${ex.sizeBytes}`)
    );
    const seenTitles = new Set(items.map((ex) => ex.title.toLowerCase().trim()));
    let skippedDupes = 0;
    let failedStorageCount = 0;

    try {
      for (let i = 0; i < stagedFiles.length; i++) {
        const sf = stagedFiles[i];
        const sig = `${sf.fileName.toLowerCase()}::${sf.sizeBytes}`;
        const normTitle = sf.title.toLowerCase().trim();
        if (seenSignatures.has(sig) || seenTitles.has(normTitle)) {
          skippedDupes += 1;
          continue;
        }
        seenSignatures.add(sig);
        seenTitles.add(normTitle);

        const id = `res-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const storedOk = await saveVaultFilePayload(
          id,
          sf.file,
          sf.fullText,
          sf.pageTexts
        );
        if (!storedOk) failedStorageCount += 1;

        let finalTitle = sf.title;
        let finalCat =
          subTab === "past_papers"
            ? "past_paper"
            : opts.category || sf.suggestedCategory;
        let finalSubject = opts.subject || sf.suggestedSubject;
        let finalYear =
          finalCat === "past_paper" || finalCat === "past_paper_summary"
            ? uploadYear
            : undefined;
        let aiSynopsis: string | undefined;

        if (opts.autoSmartTag && navigator.onLine && sf.fullText.length > 40) {
          const aiMeta = await classifyUploadWithAi(
            sf.fileName,
            sf.previewText || sf.fullText,
            (sf.bookmarks || []).slice(0, 20).map((b) => b.title)
          );
          if (aiMeta) {
            if (aiMeta.cleanTitle?.trim()) finalTitle = aiMeta.cleanTitle.trim();
            if (
              subTab !== "past_papers" &&
              aiMeta.suggestedCategory &&
              aiMeta.suggestedCategory in CATEGORY_LABELS
            ) {
              finalCat = aiMeta.suggestedCategory;
            }
            if (aiMeta.suggestedSubject && SUBJECT_OPTIONS.includes(aiMeta.suggestedSubject)) {
              finalSubject = aiMeta.suggestedSubject;
            }
            if (aiMeta.examYear?.trim()) finalYear = aiMeta.examYear.trim();
            if (aiMeta.synopsis?.trim()) aiSynopsis = aiMeta.synopsis.trim();
          }
        }

        newItems.push({
          id,
          vaultId: storedOk ? id : undefined,
          title: finalTitle,
          fileName: sf.fileName,
          mimeType: sf.mimeType,
          sizeBytes: sf.sizeBytes,
          category: finalCat,
          subjectTag: finalSubject,
          examYear: finalYear,
          paperType:
            finalCat === "past_paper" || finalCat === "past_paper_summary"
              ? uploadPaperType
              : undefined,
          numPages: sf.numPages,
          bookmarks: storedOk ? sf.bookmarks?.slice(0, 120) : sf.bookmarks,
          previewText: storedOk
            ? sf.previewText.slice(0, 2000)
            : sf.previewText.slice(0, 10000),
          aiSummary: aiSynopsis,
          hasIndexedDbBlob: storedOk,
          isScannedPdf: sf.isScannedPdf,
          addedAt: Date.now(),
        });
      }

      if (newItems.length > 0) {
        onSaveItems([...newItems, ...items]);
      }

      let syncedCount = 0;
      if (opts.syncToNotebook) {
        for (const item of newItems) {
          const payload = item.hasIndexedDbBlob
            ? await getVaultFilePayload(getEffectiveVaultId(item))
            : null;
          const textBody = payload?.fullText || item.previewText;
          if (textBody && textBody.trim().length > 20) {
            onAddSourceToNotebook({
              title: item.title.slice(0, 80),
              kind: "lecture_notes",
              systemTag: "all",
              vaultId: item.hasIndexedDbBlob ? getEffectiveVaultId(item) : undefined,
              pageCount: item.numPages,
              selected: true,
              content: textBody.slice(0, item.hasIndexedDbBlob ? 8000 : 24000),
            });
            syncedCount += 1;
          }
        }
      }

      refreshStorageEstimate();
      if (newItems.length === 0 && skippedDupes > 0) {
        showToast(
          `Skipped ${skippedDupes} duplicate file${skippedDupes === 1 ? "" : "s"} already in Library.`
        );
      } else {
        showToast(
          newItems.length === 1
            ? `Saved "${newItems[0].title}"${syncedCount > 0 ? " & synced to Notebook" : ""}${skippedDupes > 0 ? ` · Skipped ${skippedDupes} duplicate` : ""}${failedStorageCount > 0 ? " · Low disk space for raw PDF" : ""}`
            : `Saved ${newItems.length} files${syncedCount > 0 ? " & synced to Notebook" : ""}${skippedDupes > 0 ? ` · Skipped ${skippedDupes} duplicate(s)` : ""}${failedStorageCount > 0 ? " · Low disk space for raw PDF" : ""}`
        );
      }
    } finally {
      setIsUploading(false);
    }
  };

  const handleSaveMcqBanksFromUploader = async (
    files: ExtractedSimpleFile[],
    manual: { title: string; content: string } | null,
    courseId: CourseId
  ) => {
    if (!onSaveCustomUWorldBanks) return;
    const updated = [...customUWorldBanks];
    let totalQuestions = 0;
    let firstTitle: string | null = null;
    const courseLabel = getCourseMeta(courseId, profile).shortTitle;

    for (const sf of files) {
      const rawText = (await sf.file.text().catch(() => "")) || sf.fullText || sf.previewText;
      const parsed = parseClaudeMcqBank(rawText, sf.fileName || sf.title);
      if (parsed.questions.length > 0) {
        const nextBank: CustomUWorldBank = {
          title: parsed.title || sf.title,
          system: courseLabel,
          courseId,
          createdAt: Date.now(),
          questions: parsed.questions.map((q): CustomUWorldQuestion => ({
            id: q.id,
            system: courseLabel,
            vignette: q.vignette,
            question: q.question,
            options: q.options,
            explanation: q.explanation,
            educationalObjective: q.educationalObjective,
          })),
        };
        const idx = updated.findIndex((b) => b.title === nextBank.title);
        if (idx >= 0) updated[idx] = nextBank;
        else updated.unshift(nextBank);
        if (!firstTitle) firstTitle = nextBank.title;
        totalQuestions += parsed.questions.length;
      }
    }

    if (manual && manual.content.trim()) {
      const parsed = parseClaudeMcqBank(manual.content, manual.title);
      if (parsed.questions.length > 0) {
        const nextBank: CustomUWorldBank = {
          title: manual.title || parsed.title,
          system: courseLabel,
          courseId,
          createdAt: Date.now(),
          questions: parsed.questions.map((q): CustomUWorldQuestion => ({
            id: q.id,
            system: courseLabel,
            vignette: q.vignette,
            question: q.question,
            options: q.options,
            explanation: q.explanation,
            educationalObjective: q.educationalObjective,
          })),
        };
        const idx = updated.findIndex((b) => b.title === nextBank.title);
        if (idx >= 0) updated[idx] = nextBank;
        else updated.unshift(nextBank);
        if (!firstTitle) firstTitle = nextBank.title;
        totalQuestions += parsed.questions.length;
      }
    }

    if (totalQuestions > 0) {
      onSaveCustomUWorldBanks(updated);
      setLastImportedBank(firstTitle ? { title: firstTitle, courseId } : null);
      showToast(`Imported ${totalQuestions} MCQs into ${courseLabel} Practice Q-Bank!`);
    } else {
      setLastImportedBank(null);
      showToast("No structured MCQ questions found in that file or pasted text.");
    }
  };

  const handleSimpleManualSave = (entry: {
    title: string;
    content: string;
    category: ResourceCategory;
    subject: string;
  }) => {
    const newItem: ResourceVaultItem = {
      id: `res-${Date.now()}`,
      title: entry.title,
      fileName: `${entry.title.slice(0, 30)}.txt`,
      mimeType: "text/plain",
      sizeBytes: entry.content.length,
      category: subTab === "past_papers" ? "past_paper_summary" : entry.category,
      subjectTag: entry.subject,
      previewText: entry.content.slice(0, 3000),
      aiSummary: entry.content,
      hasIndexedDbBlob: false,
      addedAt: Date.now(),
    };
    onSaveItems([newItem, ...items]);
    onAddSourceToNotebook({
      title: newItem.title,
      kind: "lecture_notes",
      systemTag: "all",
      selected: true,
      content: entry.content,
    });
    showToast(`Saved "${newItem.title}" to Resources & Notebook`);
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
    if (onDeleteItemSynced) {
      onDeleteItemSynced(item, removeEverywhere);
    } else {
      await deleteVaultFilePayload(getEffectiveVaultId(item));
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
    const ok = await compactVaultPayloadToCapsule(getEffectiveVaultId(item));
    setCompactingId(null);
    if (ok) {
      onSaveItems(
        items.map((it) => (it.id === item.id ? { ...it, isCompacted: true } : it))
      );
      showToast(
        `Compacted "${item.title}" to Knowledge Capsule! Heavy binary freed; text, outline & AI search remain 100% intact.`
      );
      refreshStorageEstimate();
    } else {
      showToast("No large offline binary found to compact.");
    }
  };

  const handleRunOcrOnItem = async (item: ResourceVaultItem, startPage = 1) => {
    if (!navigator.onLine) {
      showToast("Connect to the internet to run AI OCR on scanned pages.");
      return;
    }
    const vid = getEffectiveVaultId(item);
    setOcrLoadingId(item.id);
    try {
      const payload = await getVaultFilePayload(vid);
      if (!payload?.blob) {
        throw new Error("Original offline PDF/image file is not in local storage.");
      }

      let ocrPagesPayload: Array<{ page: number; mimeType: string; base64Data: string }> = [];
      if (item.mimeType.startsWith("image/") || payload.blob.type.startsWith("image/")) {
        const dataUrl = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ""));
          reader.onerror = () => resolve("");
          reader.readAsDataURL(payload.blob);
        });
        const base64Data = dataUrl.split(",")[1] || "";
        if (base64Data) {
          ocrPagesPayload = [
            { page: 1, mimeType: payload.blob.type || "image/jpeg", base64Data },
          ];
        }
      } else {
        const rendered = await renderPdfPagesForOcr(payload.blob, startPage, 6);
        ocrPagesPayload = rendered.images;
      }

      if (ocrPagesPayload.length === 0) {
        throw new Error("Could not render pages for OCR.");
      }

      const resp = await fetch("/api/ai/ocr-extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: item.title,
          pages: ocrPagesPayload,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data?.error || "OCR extraction failed.");

      const newChunks: PageTextChunk[] = Array.isArray(data.pages)
        ? data.pages.map((p: any) => ({
            page: Number(p.page) || startPage,
            text: String(p.extractedText || "").trim(),
          }))
        : [{ page: startPage, text: String(data.combinedNotes || "").trim() }];

      const existingMap = new Map<number, string>();
      for (const c of payload.pageTexts || []) {
        existingMap.set(c.page, c.text);
      }
      for (const nc of newChunks) {
        if (nc.text) existingMap.set(nc.page, nc.text);
      }
      const mergedPages = Array.from(existingMap.entries())
        .sort((a, b) => a[0] - b[0])
        .map(([page, text]) => ({ page, text }));
      const mergedFullText = mergedPages
        .map((c) => `[Page ${c.page}]\n${c.text}`)
        .join("\n\n");

      await saveVaultFilePayload(vid, payload.blob, mergedFullText, mergedPages);

      const previewSnippet = (data.combinedNotes || mergedFullText).slice(0, 1800);
      const updatedItem: ResourceVaultItem = {
        ...item,
        previewText: previewSnippet,
        aiSummary: item.aiSummary || String(data.combinedNotes || "").slice(0, 800),
        isScannedPdf: false,
      };
      onSaveItems(items.map((it) => (it.id === item.id ? updatedItem : it)));

      if (inspectItem?.id === item.id) {
        setInspectItem(updatedItem);
        setInspectPages(mergedPages);
        setInspectFullText(mergedFullText);
      }

      onAddSourceToNotebook({
        title: item.title.slice(0, 80),
        kind: "lecture_notes",
        systemTag: "all",
        vaultId: vid,
        pageCount: item.numPages,
        selected: true,
        content: mergedFullText.slice(0, 24000),
      });

      showToast(
        `AI OCR transcribed ${newChunks.length} page(s) of "${item.title}" into searchable notes!`
      );
    } catch (err: any) {
      showToast(err?.message || "Failed to transcribe pages via OCR.");
    } finally {
      setOcrLoadingId(null);
    }
  };

  const handleBackupItemToDrive = async (item: ResourceVaultItem) => {
    if (!navigator.onLine) {
      showToast("Connect to the internet to back up notes to Google Drive.");
      return;
    }
    setBackingUpToDrive(true);
    try {
      let token = getCachedToken();
      if (!token) {
        const authRes = await signInWithGoogleWorkspace();
        token = authRes?.accessToken || null;
      }
      if (!token) {
        throw new Error("Google Drive sign-in was cancelled or returned no access token.");
      }
      const folderId = await findOrCreateDriveFolder(token, "Meridian Med Vault");
      const payload = await getVaultFilePayload(getEffectiveVaultId(item));
      const exportBody = [
        `# ${item.title}`,
        `Category: ${CATEGORY_LABELS[item.category]} · Subject: ${item.subjectTag}`,
        item.examYear ? `Exam Year: ${item.examYear}` : "",
        "",
        item.aiSummary ? `## AI Summary & Exam Blueprint\n${item.aiSummary}\n` : "",
        `## Full Extracted Content\n${payload?.fullText || item.previewText}`,
      ]
        .filter(Boolean)
        .join("\n");

      const safeFileName = `${item.title.replace(/[^a-zA-Z0-9 _-]/g, "").slice(0, 50).trim() || "meridian_note"}.md`;
      const exportBlob = new Blob([exportBody], { type: "text/markdown;charset=utf-8" });
      const uploaded = await uploadFileToGoogleDrive(
        token,
        exportBlob,
        safeFileName,
        "text/markdown",
        folderId
      );
      onSaveItems(
        items.map((it) =>
          it.id === item.id
            ? {
                ...it,
                googleDriveFileId: uploaded.id,
                googleDriveWebLink: uploaded.webViewLink,
              }
            : it
        )
      );
      setBackupConfirmItem(null);
      showToast(`Backed up "${item.title}" to Google Drive!`);
    } catch (err: any) {
      showToast(err?.message || "Google Drive backup failed.");
    } finally {
      setBackingUpToDrive(false);
    }
  };

  const handleBackupItemToOneDrive = async (item: ResourceVaultItem) => {
    if (!navigator.onLine) {
      showToast("Connect to the internet to back up notes to OneDrive.");
      return;
    }
    setBackingUpToOneDrive(true);
    try {
      const status = await getOneDriveStatus();
      if (!status.configured) {
        throw new Error("OneDrive OAuth secrets are not configured yet — use Google Drive or local export.");
      }
      if (!status.connected) {
        await signInWithOneDrive();
      }
      const payload = await getVaultFilePayload(getEffectiveVaultId(item));
      const exportBody = [
        `# ${item.title}`,
        `Category: ${CATEGORY_LABELS[item.category]} · Subject: ${item.subjectTag}`,
        item.examYear ? `Exam Year: ${item.examYear}` : "",
        "",
        item.aiSummary ? `## AI Summary & Exam Blueprint\n${item.aiSummary}\n` : "",
        `## Full Extracted Content\n${payload?.fullText || item.previewText}`,
      ]
        .filter(Boolean)
        .join("\n");

      const safeFileName = `${item.title.replace(/[^a-zA-Z0-9 _-]/g, "").slice(0, 50).trim() || "meridian_note"}.md`;
      await uploadTextToOneDrive(exportBody, safeFileName, "text/markdown;charset=utf-8", "Meridian Med Vault");
      setBackupConfirmItem(null);
      showToast(`Backed up "${item.title}" to OneDrive!`);
    } catch (err: any) {
      showToast(err?.message || "OneDrive backup failed.");
    } finally {
      setBackingUpToOneDrive(false);
    }
  };

  const handleAnalyzePastPapersHeatmap = async () => {
    const pastPaperItems = items.filter(
      (it) => it.category === "past_paper" || it.category === "past_paper_summary"
    );
    if (pastPaperItems.length === 0) {
      setHeatmapError("Upload or paste at least one Past Paper or Past Paper Summary first.");
      return;
    }
    if (!navigator.onLine) {
      setHeatmapError("Connect to the internet to run cross-paper exam trend analysis.");
      return;
    }
    setHeatmapLoading(true);
    setHeatmapError(null);
    try {
      const papersPayload = await Promise.all(
        pastPaperItems.slice(0, 10).map(async (it) => {
          const payload = await getVaultFilePayload(getEffectiveVaultId(it));
          const text = [it.aiSummary, payload?.fullText || it.previewText]
            .filter(Boolean)
            .join("\n\n");
          return {
            title: it.title,
            year: it.examYear || "Unknown",
            subjectTag: it.subjectTag,
            content: text.slice(0, 5000),
          };
        })
      );
      const lectureCoverage = items
        .filter((it) => it.category === "lecture_notes" || it.category === "ashraaf_basic_science")
        .slice(0, 8)
        .map((it) => `${it.title}: ${(it.aiSummary || it.previewText).slice(0, 400)}`)
        .join("\n");

      const resp = await fetch("/api/ai/past-paper-heatmap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          papers: papersPayload,
          lectureNotesSummary: lectureCoverage,
          track,
          profile,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data?.error || "Failed to analyze past papers.");
      setHeatmapResult(data);
    } catch (err: any) {
      setHeatmapError(err?.message || "Could not generate past paper heatmap.");
    } finally {
      setHeatmapLoading(false);
    }
  };

  const handleDownloadOriginal = async (item: ResourceVaultItem) => {
    const payload = await getVaultFilePayload(getEffectiveVaultId(item));
    const blob =
      payload?.blob && !item.isCompacted
        ? payload.blob
        : new Blob([item.aiSummary || payload?.fullText || item.previewText], {
            type: "text/plain;charset=utf-8",
          });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download =
      payload?.blob && !item.isCompacted
        ? item.fileName || `${item.title}.pdf`
        : `${item.title}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
  };

  const handleOpenInspector = async (item: ResourceVaultItem) => {
    setInspectItem(item);
    setInspectQuery("");
    setActiveBookmarkIdx(null);
    setInspectPageStart(1);
    setInspectPageEnd(item.numPages || 9999);
    setInspectLoading(true);
    try {
      const payload = await getVaultFilePayload(getEffectiveVaultId(item));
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
      const inRange = inspectPages.filter(
        (p) => p.page >= inspectPageStart && p.page <= inspectPageEnd
      );
      if (!q) return inRange.slice(0, 18);
      return inspectPages
        .filter((p) => p.text.toLowerCase().includes(q))
        .slice(0, 24);
    }
    if (!inspectFullText) return [];
    if (!q) return [{ page: 1, text: inspectFullText.slice(0, 7000) }];
    const paragraphs = inspectFullText.split(/\n{2,}/);
    const matched = paragraphs.filter((para) => para.toLowerCase().includes(q));
    return matched.slice(0, 18).map((t, idx) => ({ page: idx + 1, text: t }));
  }, [inspectItem, inspectPages, inspectFullText, inspectQuery, inspectPageStart, inspectPageEnd]);

  const handleSendExcerptToNotebook = (
    title: string,
    content: string,
    kind: NotebookSource["kind"] = "lecture_notes",
    vaultId?: string,
    pageCount?: number
  ) => {
    onAddSourceToNotebook({
      title: title.slice(0, 80),
      kind,
      systemTag: "all",
      vaultId,
      pageCount,
      selected: true,
      content: content.slice(0, 24000),
    });
    showToast("Sent to active Study Notebook sources");
  };

  const handleSendCardToNotebook = async (item: ResourceVaultItem, openNotebook = false) => {
    const vid = getEffectiveVaultId(item);
    const payload = await getVaultFilePayload(vid);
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
      vaultId: vid,
      pageCount: item.numPages,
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
      const payload = await getVaultFilePayload(getEffectiveVaultId(item));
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
      const payload = await getVaultFilePayload(getEffectiveVaultId(item));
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
          const payload = await getVaultFilePayload(getEffectiveVaultId(it));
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

  const folderGroups = useMemo(() => {
    const getFolderInfo = (
      it: ResourceVaultItem
    ): { id: string; label: string; isExam: boolean; sortRank: number } => {
      const hay = `${it.title} ${it.fileName}`.toLowerCase();
      if (it.category === "past_paper_summary") {
        return {
          id: "exam-summaries",
          label: "Exam Summaries & Memoranda",
          isExam: true,
          sortRank: 15,
        };
      }
      if (it.category === "past_paper") {
        if (/\b(osce|ospe)\b/.test(hay)) {
          return {
            id: "exam-osce-ospe",
            label: "OSCE & OSPE Exam Papers",
            isExam: true,
            sortRank: 12,
          };
        }
        const yearMatch =
          (it.examYear && it.examYear.match(/20\d{2}/)?.[0]) ||
          hay.match(/\b(202[0-9]|201[5-9])\b/)?.[0];
        if (yearMatch) {
          const yrNum = Number(yearMatch) || 2020;
          return {
            id: `exam-year-${yearMatch}`,
            label: `${yearMatch} Past Exam Papers`,
            isExam: true,
            sortRank: 2050 - yrNum, // newer years first
          };
        }
        if (/formative|assessment|test|quiz|mcq/.test(hay)) {
          return {
            id: "exam-formative",
            label: "Formative & Block Assessments",
            isExam: true,
            sortRank: 14,
          };
        }
        return {
          id: "exam-general",
          label: "Past Exam Papers",
          isExam: true,
          sortRank: 16,
        };
      }
      if (it.category === "lecture_notes") {
        return {
          id: "res-lectures",
          label: "Lecture Notes & Slides",
          isExam: false,
          sortRank: 1,
        };
      }
      if (it.category === "ashraaf_basic_science") {
        return {
          id: "res-basic-sci",
          label: "Basic Sciences & Study Packs",
          isExam: false,
          sortRank: 2,
        };
      }
      if (it.category === "clinical_guideline") {
        return {
          id: "res-guidelines",
          label: "Clinical Guidelines (SA STG / EML)",
          isExam: false,
          sortRank: 3,
        };
      }
      return {
        id: "res-other",
        label: "Other Study Files",
        isExam: false,
        sortRank: 4,
      };
    };

    const map = new Map<
      string,
      {
        id: string;
        label: string;
        isExam: boolean;
        sortRank: number;
        totalBytes: number;
        items: ResourceVaultItem[];
      }
    >();

    for (const item of filteredItems) {
      const info = getFolderInfo(item);
      const existing = map.get(info.id);
      if (existing) {
        existing.items.push(item);
        existing.totalBytes += item.sizeBytes || 0;
      } else {
        map.set(info.id, {
          ...info,
          totalBytes: item.sizeBytes || 0,
          items: [item],
        });
      }
    }

    return Array.from(map.values()).sort((a, b) => {
      if (a.isExam !== b.isExam) {
        if (subTab === "past_papers") return a.isExam ? -1 : 1;
        return a.isExam ? 1 : -1;
      }
      if (a.sortRank !== b.sortRank) return a.sortRank - b.sortRank;
      return a.label.localeCompare(b.label);
    });
  }, [filteredItems, subTab]);

  const isFolderOpen = (folderId: string, isExam: boolean, index: number) => {
    if (searchQuery.trim().length > 0) return true;
    if (folderId in openFolders) return openFolders[folderId];
    // On Past Papers tab, expand the first folder; on Resources tab, expand non-exam first folder and keep exam folders neatly collapsed
    if (subTab === "past_papers") return index === 0;
    return !isExam && index === 0;
  };

  const toggleFolderOpen = (folderId: string, currentOpen: boolean) => {
    setOpenFolders((prev) => ({ ...prev, [folderId]: !currentOpen }));
  };

  const setAllFoldersOpen = (open: boolean) => {
    const next: Record<string, boolean> = {};
    for (const g of folderGroups) next[g.id] = open;
    setOpenFolders(next);
  };

  return (
    <div className="flex-1 flex flex-col h-full bg-[var(--bg-canvas)] text-[var(--text-primary)] overflow-hidden relative">
      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl bg-[var(--color-accent)] text-white text-xs font-semibold shadow-lg flex items-center gap-2.5">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toastMsg}</span>
          {lastImportedBank && onOpenMcqBank && (
            <button
              type="button"
              onClick={() => {
                const target = lastImportedBank;
                setToastMsg(null);
                setLastImportedBank(null);
                onOpenMcqBank(target.title, target.courseId);
              }}
              className="px-2 py-0.5 rounded-md bg-white/20 hover:bg-white/30 text-white font-semibold whitespace-nowrap cursor-pointer"
            >
              Practice Q-Bank →
            </button>
          )}
        </div>
      )}

      {/* Header */}
      <div className={`${embedded ? "px-4 sm:px-6 py-3" : "px-6 py-4"} bg-[var(--bg-surface)] border-b border-[var(--border-dim)] flex flex-col lg:flex-row lg:items-center justify-between gap-3 shrink-0 ${showExamPrintModal ? "print:hidden" : ""}`}>
        {!embedded ? (
          <div>
            <div className="flex items-center gap-2 text-xs text-[var(--text-muted)] mb-0.5">
              <FolderArchive className="w-3.5 h-3.5 text-[var(--color-accent)]" />
              <span>Library &amp; Past Papers</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{items.length} saved files</span>
            </div>
            <h1 className="font-display text-xl font-bold tracking-tight">
              Library, Lecture Notes &amp; Past Papers
            </h1>
          </div>
        ) : (
          <div className="text-xs text-[var(--text-muted)] tabular-nums">
            <span className="font-semibold text-[var(--text-primary)]">Past Papers &amp; Library Folders</span>
            {" · "}
            {items.length} saved files organized into exam &amp; study folders
          </div>
        )}

        <div className="flex items-center p-1 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] overflow-x-auto max-w-full shrink-0">
          <button
            onClick={() => {
              setSubTab("resources");
              if (uploadCategory === "past_paper") setUploadCategory("lecture_notes");
            }}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              subTab === "resources"
                ? "bg-[var(--bg-surface)] text-[var(--color-accent)]"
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
                ? "bg-[var(--bg-surface)] text-[var(--color-accent)]"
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
                ? "bg-[var(--bg-surface)] text-[var(--color-accent)]"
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
            {/* Compact Private Storage Strip */}
            <div className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-dim)] px-4 py-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 text-[var(--text-muted)]">
                  <Lock className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  <span>
                    Saved privately on your device ·{" "}
                    {storageInfo ? `${formatBytes(storageInfo.usageBytes)} used` : "Offline ready"}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    disabled={cleaningCache}
                    onClick={() => {
                      setCleaningCache(true);
                      const keepIds = new Set<string>();
                      items.forEach((it) => {
                        keepIds.add(it.id);
                        if (it.vaultId) keepIds.add(it.vaultId);
                      });
                      void pruneOrphanedVaultPayloads(keepIds)
                        .then((removed) => {
                          refreshStorageEstimate();
                          showToast(
                            removed > 0
                              ? `Cleaned ${removed} orphaned local cache file${removed === 1 ? "" : "s"}.`
                              : "Local file cache is already clean."
                          );
                        })
                        .finally(() => setCleaningCache(false));
                    }}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--color-accent)] cursor-pointer disabled:opacity-50"
                    title="Remove leftover offline file copies no longer referenced by your library"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>{cleaningCache ? "Cleaning..." : "Clean cache"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowStorageGuide((v) => !v)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[var(--color-accent)] hover:underline cursor-pointer"
                  >
                    <span>{showStorageGuide ? "Hide storage info" : "Storage & IP info"}</span>
                    {showStorageGuide ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>

              {showStorageGuide && (
                <div className="mt-3 pt-3 border-t border-[var(--border-dim)] grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                  <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] space-y-1">
                    <div className="font-semibold text-[var(--color-accent)] flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5" /> Private &amp; Offline
                    </div>
                    <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">
                      Materials stay in your browser&apos;s local storage and are never shared publicly.
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] space-y-1">
                    <div className="font-semibold text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
                      <Zap className="w-3.5 h-3.5" /> Knowledge Capsule
                    </div>
                    <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">
                      Use Compact (Capsule) on huge PDFs to keep all searchable text while freeing 95% space.
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] space-y-1">
                    <div className="font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                      <Cloud className="w-3.5 h-3.5" /> Full Device Space
                    </div>
                    <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">
                      Uses your phone or laptop storage directly without consuming Drive quotas.
                    </p>
                  </div>
                </div>
              )}
            </div>

            <SimpleResourceUploader
              title={
                subTab === "past_papers"
                  ? "Add Past Papers & MCQ Banks"
                  : "Add Study Resources & MCQ Banks"
              }
              subtitle={
                subTab === "past_papers"
                  ? "Drop exam PDFs or interactive MCQ banks (.html/.json/.txt) — organized for Practice Q-Bank & Exam Studio."
                  : "Drop lecture PDFs, slides, Word docs, or MCQ banks (.html/.json/.txt) — saved locally for Study Chat & Practice Q-Bank."
              }
              defaultCategory={subTab === "past_papers" ? "past_paper" : "lecture_notes"}
              primaryButtonLabel={subTab === "past_papers" ? "Save Past Paper" : "Save to Library"}
              profile={profile}
              onSaveFiles={handleSimpleUploadFiles}
              onSaveMcqBankFiles={
                onSaveCustomUWorldBanks ? handleSaveMcqBanksFromUploader : undefined
              }
              onSaveManualText={handleSimpleManualSave}
              onOpenCloudProvider={(p) => {
                setCloudProviderDefault(p);
                setShowDrivePicker(true);
              }}
              onOpenCloudDrive={() => {
                setCloudProviderDefault("google_drive");
                setShowDrivePicker(true);
              }}
              secondaryHeaderActions={
                <>
                  {onSyncFromCourses && (
                    <button
                      type="button"
                      onClick={() => {
                        const added = onSyncFromCourses();
                        showToast(
                          added > 0
                            ? `Synced ${added} course note(s) into Library`
                            : "All course notes are already in Library"
                        );
                      }}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-xs font-medium text-[var(--text-primary)] hover:border-[var(--color-accent)] cursor-pointer"
                    >
                      <GraduationCap className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                      <span>Sync Courses</span>
                    </button>
                  )}
                  {onOpenNotebookWithItems && items.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        onOpenNotebookWithItems(filteredItems.length > 0 ? filteredItems : items)
                      }
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[var(--color-accent-soft)] text-xs font-medium text-[var(--color-accent)] hover:brightness-95 cursor-pointer"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>Study Chat</span>
                    </button>
                  )}
                </>
              }
            />

            {subTab === "past_papers" && (
              <div className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-dim)] p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--color-accent)]">
                      <BarChart3 className="w-4 h-4" />
                      <span>Past Paper Cross-Analyzer &amp; Exam Gap Heatmap</span>
                    </div>
                    <p className="text-xs text-[var(--text-muted)] mt-0.5">
                      Scan across all uploaded past papers to surface recurring topics, exam weightings, and gaps against your lecture notes.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={heatmapLoading}
                    onClick={() => void handleAnalyzePastPapersHeatmap()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--color-accent)] text-white text-xs font-semibold hover:brightness-110 disabled:opacity-60 cursor-pointer shrink-0"
                  >
                    {heatmapLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                    {heatmapLoading ? "Analyzing Papers..." : "Analyze Exam Trends"}
                  </button>
                </div>

                {heatmapError && (
                  <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/35 border border-red-300 dark:border-red-800 text-xs text-red-700 dark:text-red-300">
                    {heatmapError}
                  </div>
                )}

                {heatmapResult && (
                  <div className="space-y-4 pt-2 border-t border-[var(--border-dim)] text-xs">
                    {heatmapResult.topThreePriorities?.length > 0 && (
                      <div className="p-3.5 rounded-xl bg-[var(--color-accent-soft)] border border-[var(--color-accent)]/30 space-y-1.5">
                        <div className="font-bold text-[var(--color-accent)]">
                          Top Revision Priorities ({heatmapResult.papersAnalyzed} paper{heatmapResult.papersAnalyzed === 1 ? "" : "s"} analyzed)
                        </div>
                        <ul className="space-y-1 list-disc pl-4 text-[var(--text-primary)]">
                          {heatmapResult.topThreePriorities.map((p, idx) => (
                            <li key={idx}>{p}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <div className="font-bold text-[var(--text-primary)]">
                          Recurring Topic Frequency
                        </div>
                        <div className="space-y-2">
                          {heatmapResult.recurringTopics.map((rt, idx) => (
                            <div
                              key={idx}
                              className="p-3 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] space-y-1"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-semibold text-[var(--text-primary)]">{rt.topic}</span>
                                <span className="font-mono tabular-nums text-[11px] font-semibold text-[var(--color-accent)]">
                                  {rt.paperCount}/{heatmapResult.papersAnalyzed} papers · {rt.examWeight}
                                </span>
                              </div>
                              <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">{rt.focusTip}</p>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-2">
                        <div className="font-bold text-[var(--text-primary)]">
                          Lecture vs. Exam Blind-Spot Gaps
                        </div>
                        <div className="space-y-2">
                          {heatmapResult.lectureVsExamGaps.map((gap, idx) => (
                            <div
                              key={idx}
                              className="p-3 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] space-y-1"
                            >
                              <div className="font-semibold text-amber-700 dark:text-amber-300">
                                {gap.gapTitle}
                              </div>
                              <p className="text-[11px] text-[var(--text-muted)]">{gap.whyItMatters}</p>
                              <p className="text-[11px] font-medium text-[var(--text-primary)]">
                                Action: {gap.recommendedAction}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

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
              <div className="flex flex-wrap items-center gap-2">
                {folderGroups.length > 1 && (
                  <div className="flex items-center gap-2 text-[11px] font-medium text-[var(--text-muted)]">
                    <button
                      type="button"
                      onClick={() => setAllFoldersOpen(true)}
                      className="hover:text-[var(--color-accent)] cursor-pointer"
                    >
                      Expand all
                    </button>
                    <span aria-hidden="true">/</span>
                    <button
                      type="button"
                      onClick={() => setAllFoldersOpen(false)}
                      className="hover:text-[var(--color-accent)] cursor-pointer"
                    >
                      Collapse all
                    </button>
                  </div>
                )}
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
            </div>

            {customUWorldBanks.length > 0 && (
              <div className="rounded-2xl border border-[var(--color-accent)]/30 bg-[var(--bg-surface)] overflow-hidden">
                <button
                  type="button"
                  onClick={() =>
                    toggleFolderOpen("__mcq_qbanks__", Boolean(openFolders["__mcq_qbanks__"]))
                  }
                  className="w-full px-4 py-3 flex items-center justify-between gap-3 hover:bg-[var(--bg-elevated)]/70 transition-colors cursor-pointer text-left"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {openFolders["__mcq_qbanks__"] ? (
                      <FolderOpen className="w-4 h-4 text-[var(--color-accent)] shrink-0" />
                    ) : (
                      <Folder className="w-4 h-4 text-[var(--color-accent)] shrink-0" />
                    )}
                    <div className="min-w-0">
                      <span className="font-display text-sm font-semibold text-[var(--text-primary)] truncate block">
                        Interactive MCQ Q-Banks (Ready to Practice)
                      </span>
                      <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
                        {customUWorldBanks.length} bank{customUWorldBanks.length === 1 ? "" : "s"} · Practice in Exams &amp; Quizzes → Practice Q-Bank
                      </span>
                    </div>
                  </div>
                  {openFolders["__mcq_qbanks__"] ? (
                    <ChevronDown className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                  ) : (
                    <ChevronRight className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                  )}
                </button>
                {openFolders["__mcq_qbanks__"] && (
                  <div className="p-4 pt-3 border-t border-[var(--border-dim)] bg-[var(--bg-canvas)]/45 grid grid-cols-1 md:grid-cols-2 gap-3">
                    {customUWorldBanks.map((bank) => (
                      <div
                        key={bank.title}
                        className="p-3.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-surface)] flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
                            {bank.title}
                          </p>
                          <p className="text-[11px] text-[var(--text-muted)] tabular-nums mt-0.5">
                            {bank.questions.length} MCQs
                            {bank.courseId
                              ? ` · ${getCourseMeta(bank.courseId, profile).shortTitle}`
                              : bank.system
                              ? ` · ${bank.system}`
                              : ""}
                          </p>
                        </div>
                        {onOpenMcqBank && (
                          <button
                            type="button"
                            onClick={() => onOpenMcqBank(bank.title, bank.courseId)}
                            className="px-3 py-1.5 rounded-lg bg-[var(--color-accent)] text-white text-xs font-semibold hover:brightness-110 whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            Practice →
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {folderGroups.length === 0 ? (
              <div className="p-8 rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] text-center text-xs text-[var(--text-muted)]">
                No files match your filter yet. Upload lecture notes or past papers above.
              </div>
            ) : (
              <div className="space-y-3">
                {folderGroups.map((folder, folderIdx) => {
                  const isOpen = isFolderOpen(folder.id, folder.isExam, folderIdx);
                  return (
                    <div
                      key={folder.id}
                      className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() => toggleFolderOpen(folder.id, isOpen)}
                        className="w-full px-4 py-3 flex items-center justify-between gap-3 hover:bg-[var(--bg-elevated)]/70 transition-colors cursor-pointer text-left"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          {isOpen ? (
                            <FolderOpen className="w-4 h-4 text-[var(--color-accent)] shrink-0" />
                          ) : (
                            <Folder className={`w-4 h-4 shrink-0 ${folder.isExam ? "text-amber-500" : "text-[var(--text-muted)]"}`} />
                          )}
                          <div className="min-w-0">
                            <span className="font-display text-sm font-semibold text-[var(--text-primary)] truncate block">
                              {folder.label}
                            </span>
                            <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
                              {folder.items.length} file{folder.items.length === 1 ? "" : "s"} · {formatBytes(folder.totalBytes)}
                              {folder.isExam ? " · Exam Folder" : ""}
                            </span>
                          </div>
                        </div>
                        {isOpen ? (
                          <ChevronDown className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                        ) : (
                          <ChevronRight className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                        )}
                      </button>

                      {isOpen && (
                        <div className="p-4 pt-3 border-t border-[var(--border-dim)] bg-[var(--bg-canvas)]/45 grid grid-cols-1 md:grid-cols-2 gap-3.5">
                          {folder.items.map((item) => (
                            <div
                              key={item.id}
                              className="p-4 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-surface)] flex flex-col justify-between gap-3"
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
                          {item.hasIndexedDbBlob && localVaultIds
                            ? localVaultIds.has(item.vaultId || item.id)
                              ? " · Offline ready"
                              : " · Cloud synced (re-import on this device for full PDF)"
                            : ""}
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
                      className="px-2.5 py-1.5 rounded-lg bg-[var(--color-accent)] text-white hover:brightness-110 font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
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
                      disabled={compactingId === item.id || item.isCompacted}
                      onClick={() => void handleCompactFile(item)}
                      className="px-2.5 py-1.5 rounded-lg border border-[var(--border-dim)] hover:bg-[var(--bg-elevated)] font-medium inline-flex items-center gap-1 text-[11px] cursor-pointer disabled:opacity-60"
                      title="Prune the heavy binary PDF/PPTX from offline disk while retaining 100% of searchable text, page indices, and AI capabilities"
                    >
                      <Zap className="w-3 h-3 text-amber-500" />
                      {compactingId === item.id
                        ? "Compacting..."
                        : item.isCompacted
                        ? "Capsule Compacted"
                        : "Compact (Capsule)"}
                    </button>

                    {(item.isScannedPdf ||
                      item.mimeType.startsWith("image/") ||
                      /^\[Scanned \/ Image-based PDF/i.test(item.previewText)) && (
                      <button
                        type="button"
                        disabled={ocrLoadingId === item.id}
                        onClick={() => void handleRunOcrOnItem(item, 1)}
                        className="px-2.5 py-1.5 rounded-lg border border-amber-500/40 bg-amber-50 dark:bg-amber-950/35 text-amber-800 dark:text-amber-300 font-semibold inline-flex items-center gap-1 text-[11px] cursor-pointer"
                        title="Use multimodal AI OCR to transcribe scanned pages or image notes into searchable text"
                      >
                        {ocrLoadingId === item.id ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <Sparkles className="w-3 h-3" />
                        )}
                        {ocrLoadingId === item.id ? "Transcribing..." : "Run AI OCR"}
                      </button>
                    )}

                    <div className="flex items-center gap-1 ml-auto">
                      {item.googleDriveWebLink ? (
                        <a
                          href={item.googleDriveWebLink}
                          target="_blank"
                          rel="noreferrer"
                          className="p-1.5 rounded-lg border border-emerald-500/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/30"
                          title="Open backed up note in Google Drive"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setBackupConfirmItem(item)}
                          className="p-1.5 rounded-lg border border-[var(--border-dim)] hover:border-[var(--color-accent)] cursor-pointer"
                          title="Back up extracted notes & summary to Google Drive"
                        >
                          <CloudUpload className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleDownloadOriginal(item)}
                        className="p-1.5 rounded-lg border border-[var(--border-dim)] hover:border-[var(--color-accent)] cursor-pointer"
                        title="Download original file"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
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
                    <option value="Distinction / Board Challenge">Distinction / Board Challenge</option>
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

      {/* Split-Pane Reader / Chapter TOC Explorer Modal */}
      {inspectItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 sm:p-5">
          <div className="w-full max-w-6xl h-[88vh] flex flex-col rounded-2xl bg-[var(--bg-surface)] shadow-2xl border border-[var(--border-dim)] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[var(--border-dim)] flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <h3 className="font-bold text-base truncate">{inspectItem.title}</h3>
                <p className="text-xs text-[var(--text-muted)] tabular-nums">
                  {inspectItem.fileName}
                  {inspectItem.numPages ? ` · ${inspectItem.numPages} pages/slides` : ""}
                  {inspectItem.bookmarks?.length ? ` · ${inspectItem.bookmarks.length} chapters/sections` : ""}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setVisualInspectItem(inspectItem)}
                  className="px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-700 dark:text-amber-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:bg-amber-500/25"
                >
                  <Layers className="w-3.5 h-3.5" />
                  Slide / Occlusion Tape
                </button>
                {(inspectItem.isScannedPdf || inspectPages.length === 0) && (
                  <button
                    type="button"
                    disabled={ocrLoadingId === inspectItem.id}
                    onClick={() => void handleRunOcrOnItem(inspectItem, inspectPageStart || 1)}
                    className="px-3 py-1.5 rounded-xl bg-amber-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    {ocrLoadingId === inspectItem.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5" />
                    )}
                    {ocrLoadingId === inspectItem.id
                      ? "Transcribing..."
                      : `Run AI OCR (pp. ${inspectPageStart}–${inspectPageStart + 5})`}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setInspectItem(null)}
                  className="p-1.5 rounded-lg hover:bg-[var(--bg-elevated)] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[260px_minmax(0,1fr)] overflow-hidden">
              {/* Left Split-Pane: Dynamic TOC / Bookmarks + Page Range */}
              <aside className="border-b lg:border-b-0 lg:border-r border-[var(--border-dim)] bg-[var(--bg-elevated)] flex flex-col min-h-0 max-h-48 lg:max-h-none overflow-hidden">
                <div className="p-3 border-b border-[var(--border-dim)] space-y-2 shrink-0">
                  <div className="text-[11px] font-semibold text-[var(--text-muted)]">
                    Page Range Filter
                  </div>
                  <div className="flex items-center gap-1.5 text-xs">
                    <input
                      type="number"
                      min={1}
                      max={inspectItem.numPages || 9999}
                      value={inspectPageStart}
                      onChange={(e) => setInspectPageStart(Math.max(1, Number(e.target.value) || 1))}
                      className="w-16 px-2 py-1 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-surface)] text-xs font-mono tabular-nums"
                      aria-label="Start page"
                    />
                    <span className="text-[var(--text-muted)]">to</span>
                    <input
                      type="number"
                      min={1}
                      max={inspectItem.numPages || 9999}
                      value={inspectPageEnd}
                      onChange={(e) => setInspectPageEnd(Math.max(1, Number(e.target.value) || 9999))}
                      className="w-16 px-2 py-1 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-surface)] text-xs font-mono tabular-nums"
                      aria-label="End page"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setActiveBookmarkIdx(null);
                        setInspectPageStart(1);
                        setInspectPageEnd(inspectItem.numPages || 9999);
                      }}
                      className="px-2 py-1 rounded-lg border border-[var(--border-dim)] text-[11px] hover:bg-[var(--bg-surface)] cursor-pointer ml-auto"
                    >
                      All
                    </button>
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto p-2 space-y-0.5">
                  <div className="px-2 py-1 text-[11px] font-semibold text-[var(--text-muted)]">
                    {inspectItem.bookmarks?.length ? "Document Outline" : "Quick Navigation"}
                  </div>
                  {inspectItem.bookmarks && inspectItem.bookmarks.length > 0 ? (
                    inspectItem.bookmarks.map((bm, idx) => {
                      const nextBm = inspectItem.bookmarks?.[idx + 1];
                      const endPg = nextBm && nextBm.pageNumber > bm.pageNumber
                        ? nextBm.pageNumber - 1
                        : bm.pageNumber + 15;
                      const isActive = activeBookmarkIdx === idx;
                      const indentPx = Math.min(3, bm.depth || 0) * 10;
                      return (
                        <button
                          key={`${bm.title}-${bm.pageNumber}-${idx}`}
                          type="button"
                          onClick={() => {
                            setActiveBookmarkIdx(idx);
                            setInspectQuery("");
                            setInspectPageStart(bm.pageNumber);
                            setInspectPageEnd(endPg);
                          }}
                          style={{ paddingLeft: `${8 + indentPx}px` }}
                          className={`w-full text-left pr-2 py-1.5 rounded-lg text-[11.5px] flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                            isActive
                              ? "bg-[var(--color-accent-soft)] text-[var(--color-accent)] font-semibold"
                              : "text-[var(--text-primary)] hover:bg-[var(--bg-surface)]"
                          }`}
                        >
                          <span className="truncate">{bm.title}</span>
                          <span className="text-[10px] font-mono tabular-nums text-[var(--text-muted)] shrink-0">
                            p.{bm.pageNumber}
                          </span>
                        </button>
                      );
                    })
                  ) : (
                    <p className="px-2 py-2 text-[11px] text-[var(--text-muted)] leading-relaxed">
                      No embedded PDF bookmarks found. Use the page range above or search keywords on the right to jump straight to any section.
                    </p>
                  )}
                </div>
              </aside>

              {/* Right Split-Pane: Search, Study Actions & Extracted Pages */}
              <div className="flex flex-col min-h-0 overflow-hidden">
                <div className="p-4 border-b border-[var(--border-dim)] flex flex-col sm:flex-row gap-2 shrink-0">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-2.5" />
                    <input
                      type="text"
                      value={inspectQuery}
                      onChange={(e) => setInspectQuery(e.target.value)}
                      placeholder="Search keywords across ALL pages of this document..."
                      className="w-full pl-9 pr-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-[var(--text-primary)] text-xs outline-none focus:border-[var(--color-accent)]"
                    />
                  </div>
                  <span className="inline-flex items-center px-2.5 py-2 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] text-[11px] font-mono tabular-nums text-[var(--text-muted)] whitespace-nowrap shrink-0">
                    {inspectSearchMatches.length} {inspectQuery.trim() ? "matches" : "pages shown"}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const combined = inspectSearchMatches
                        .slice(0, 8)
                        .map((m) => `[Page ${m.page}]\n${m.text}`)
                        .join("\n\n");
                      handleSendExcerptToNotebook(
                        `${inspectItem.title} (${activeBookmarkIdx !== null && inspectItem.bookmarks?.[activeBookmarkIdx] ? inspectItem.bookmarks[activeBookmarkIdx].title : `pp. ${inspectPageStart}-${inspectPageEnd}`})`,
                        combined,
                        "lecture_notes",
                        getEffectiveVaultId(inspectItem),
                        inspectItem.numPages
                      );
                    }}
                    className="px-3.5 py-2 rounded-xl bg-[var(--color-accent)] text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                  >
                    Send Selection to Notebook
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
                        // ignore
                      }
                    }}
                    className="px-3 py-2 rounded-xl border border-[var(--border-dim)] text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                    Copy
                  </button>
                  <button
                    type="button"
                    disabled={makingModalFlashcards}
                    onClick={async () => {
                      const combined = inspectSearchMatches.slice(0, 5).map((m) => m.text).join("\n\n");
                      if (!combined.trim() || makingModalFlashcards) return;
                      setMakingModalFlashcards(true);
                      try {
                        const resp = await fetch("/api/ai/flashcards", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ topicOrNotes: combined.slice(0, 4500), track, count: 6 }),
                        });
                        const data = await resp.json();
                        if (resp.ok && Array.isArray(data.cards)) {
                          onSaveCardsToRecall(
                            data.deckTitle || inspectItem.title,
                            inspectItem.subjectTag,
                            data.cards
                          );
                          setInspectItem(null);
                        }
                      } finally {
                        setMakingModalFlashcards(false);
                      }
                    }}
                    className="px-3 py-2 rounded-xl border border-[var(--border-dim)] text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                  >
                    <Layers className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                    {makingModalFlashcards ? "Creating..." : "Make Flashcards"}
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto p-5 space-y-4">
                  {inspectLoading ? (
                    <div className="py-12 text-center text-xs text-[var(--text-muted)] flex items-center justify-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Loading document text...
                    </div>
                  ) : inspectSearchMatches.length === 0 ? (
                    <p className="text-xs text-[var(--text-muted)] text-center py-8">
                      No pages matched &ldquo;{inspectQuery}&rdquo; in this range.
                    </p>
                  ) : (
                    inspectSearchMatches.map((m, idx) => (
                      <div
                        key={idx}
                        className="p-4 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] space-y-2 text-xs"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono font-bold tabular-nums text-[var(--color-accent)]">
                            Page / Slide {m.page}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              handleSendExcerptToNotebook(
                                `${inspectItem.title} · p.${m.page}`,
                                `[Page ${m.page}]\n${m.text}`,
                                "lecture_notes"
                              )
                            }
                            className="text-[11px] font-semibold text-[var(--color-accent)] hover:underline cursor-pointer"
                          >
                            + Add p.{m.page} to Notebook
                          </button>
                        </div>
                        <p className="leading-relaxed whitespace-pre-wrap">{m.text}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* Paste Manual Note / Past Paper Summary Modal */}
      {showManualModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <form
            onSubmit={handleSaveManualEntry}
            className="w-full max-w-xl rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-dim)] p-6 space-y-4 shadow-2xl"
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
          <div className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-dim)] shadow-2xl overflow-hidden print:max-h-none print:rounded-none print:border-0 print:shadow-none print:bg-white print:text-black">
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

      {/* Google Drive & OneDrive Backup Confirmation Modal */}
      {backupConfirmItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <div className="w-full max-w-md rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-dim)] p-6 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-bold text-base">Back Up Notes to Cloud Drive</h3>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  Exports a lightweight Markdown copy of &ldquo;{backupConfirmItem.title}&rdquo; (summary + extracted text) into your private <strong>Meridian Med Vault</strong> folder.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBackupConfirmItem(null)}
                className="p-1.5 rounded-lg hover:bg-[var(--bg-elevated)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setBackupConfirmItem(null)}
                className="px-4 py-2 rounded-xl border border-[var(--border-dim)] text-xs font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={backingUpToDrive || backingUpToOneDrive}
                onClick={() => void handleBackupItemToOneDrive(backupConfirmItem)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0078D4] text-white text-xs font-semibold hover:brightness-110 disabled:opacity-60 cursor-pointer"
              >
                {backingUpToOneDrive ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CloudUpload className="w-3.5 h-3.5" />}
                {backingUpToOneDrive ? "Uploading..." : "Save to OneDrive"}
              </button>
              <button
                type="button"
                disabled={backingUpToDrive || backingUpToOneDrive}
                onClick={() => void handleBackupItemToDrive(backupConfirmItem)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--color-accent)] text-white text-xs font-semibold hover:brightness-110 disabled:opacity-60 cursor-pointer"
              >
                {backingUpToDrive ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CloudUpload className="w-3.5 h-3.5" />}
                {backingUpToDrive ? "Uploading..." : "Save to Google Drive"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cloud Drive Live Picker */}
      <CloudDrivePicker
        isOpen={showDrivePicker}
        onClose={() => setShowDrivePicker(false)}
        contextLabel="Resources & Exam Vault"
        supportedAiActions={["none", "study_pack", "flashcards", "study_guide"]}
        defaultAiAction="none"
        defaultProvider={cloudProviderDefault}
        maxPdfPages={2500}
        onSelectFile={async (file: CloudPickedFile) => {
          const dup = items.some(
            (ex) =>
              (file.fileName &&
                ex.fileName.toLowerCase() === file.fileName.toLowerCase() &&
                (!file.sizeBytes || ex.sizeBytes === file.sizeBytes)) ||
              ex.title.toLowerCase().trim() === file.title.toLowerCase().trim()
          );
          if (dup) {
            showToast(`"${file.title}" is already in your Library.`);
            return;
          }
          const id = `res-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
          const blob =
            file.rawFile ||
            new Blob([file.content], { type: file.mimeType || "text/plain" });
          const storedOk = await saveVaultFilePayload(
            id,
            blob,
            file.content,
            file.pageTexts
          );
          const created: ResourceVaultItem = {
            id,
            vaultId: storedOk ? id : undefined,
            title: file.title,
            fileName: file.fileName || `${file.title}.pdf`,
            mimeType: file.mimeType || "application/pdf",
            sizeBytes: file.sizeBytes || blob.size,
            category: uploadCategory,
            subjectTag: uploadSubject,
            numPages: file.numPages,
            bookmarks: storedOk ? file.bookmarks?.slice(0, 120) : file.bookmarks,
            previewText: storedOk ? file.content.slice(0, 2000) : file.content.slice(0, 10000),
            hasIndexedDbBlob: storedOk,
            googleDriveFileId: file.driveFileId,
            googleDriveWebLink: file.webViewLink,
            addedAt: Date.now(),
          };
          onSaveItems([created, ...items]);
          onAddSourceToNotebook({
            title: created.title.slice(0, 80),
            kind: "lecture_notes",
            systemTag: "all",
            vaultId: storedOk ? id : undefined,
            pageCount: created.numPages,
            selected: true,
            content: file.content.slice(0, storedOk ? 8000 : 24000),
          });
          refreshStorageEstimate();
          showToast(`Imported "${created.title}" from Cloud Drive!`);
        }}
        onSelectFiles={async (
          pickedFiles: CloudPickedFile[],
          aiAction: CloudAiAction
        ) => {
          const createdItems: ResourceVaultItem[] = [];
          const seenSigs = new Set(
            items
              .filter((ex) => ex.fileName && ex.sizeBytes > 0)
              .map((ex) => `${ex.fileName.toLowerCase()}::${ex.sizeBytes}`)
          );
          const seenTitles = new Set(items.map((ex) => ex.title.toLowerCase().trim()));
          let skippedDupes = 0;

          for (const file of pickedFiles) {
            const sig =
              file.fileName && file.sizeBytes
                ? `${file.fileName.toLowerCase()}::${file.sizeBytes}`
                : "";
            const normTitle = file.title.toLowerCase().trim();
            if ((sig && seenSigs.has(sig)) || seenTitles.has(normTitle)) {
              skippedDupes += 1;
              continue;
            }
            if (sig) seenSigs.add(sig);
            seenTitles.add(normTitle);

            const id = `res-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
            const blob =
              file.rawFile ||
              new Blob([file.content], { type: file.mimeType || "text/plain" });
            const storedOk = await saveVaultFilePayload(
              id,
              blob,
              file.content,
              file.pageTexts
            );
            const created: ResourceVaultItem = {
              id,
              vaultId: storedOk ? id : undefined,
              title: file.title,
              fileName: file.fileName || `${file.title}.pdf`,
              mimeType: file.mimeType || "application/pdf",
              sizeBytes: file.sizeBytes || blob.size,
              category: uploadCategory,
              subjectTag: uploadSubject,
              numPages: file.numPages,
              bookmarks: storedOk ? file.bookmarks?.slice(0, 120) : file.bookmarks,
              previewText: storedOk ? file.content.slice(0, 2000) : file.content.slice(0, 10000),
              hasIndexedDbBlob: storedOk,
              googleDriveFileId: file.driveFileId,
              googleDriveWebLink: file.webViewLink,
              addedAt: Date.now(),
            };
            createdItems.push(created);
            onAddSourceToNotebook({
              title: created.title.slice(0, 80),
              kind: "lecture_notes",
              systemTag: "all",
              vaultId: storedOk ? id : undefined,
              pageCount: created.numPages,
              selected: true,
              content: file.content.slice(0, storedOk ? 8000 : 24000),
            });
          }
          if (createdItems.length > 0) {
            onSaveItems([...createdItems, ...items]);
            refreshStorageEstimate();
            showToast(
              `Imported ${createdItems.length} file(s) from Cloud Drive${skippedDupes > 0 ? ` (${skippedDupes} duplicate skipped)` : ""}!`
            );
          } else if (skippedDupes > 0) {
            showToast(`All ${skippedDupes} selected file(s) are already in Library.`);
          }

          if (createdItems[0] && aiAction === "study_guide") {
            await handleGenerateAiSummary(createdItems[0]);
          } else if (createdItems[0] && aiAction === "study_pack") {
            await handleGenerateStudyPack(createdItems[0]);
          } else if (aiAction === "flashcards" && pickedFiles[0]?.content) {
            const resp = await fetch("/api/ai/flashcards", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                topicOrNotes: pickedFiles.map((f) => f.content).join("\n\n").slice(0, 4500),
                track,
                count: 8,
              }),
            });
            const data = await resp.json().catch(() => null);
            if (resp.ok && Array.isArray(data?.cards)) {
              onSaveCardsToRecall(
                data.deckTitle || pickedFiles[0].title,
                uploadSubject,
                data.cards,
                true
              );
              showToast(`Created ${data.cards.length} Recall flashcards from Cloud files!`);
            }
          }
        }}
      />

      {visualInspectItem && (
        <VisualDocumentViewerModal
          title={visualInspectItem.title}
          fileName={visualInspectItem.fileName}
          vaultId={getEffectiveVaultId(visualInspectItem)}
          specialty={visualInspectItem.subjectTag}
          numPages={visualInspectItem.numPages}
          initialPage={inspectItem?.id === visualInspectItem.id ? inspectPageStart : 1}
          onClose={() => setVisualInspectItem(null)}
          onSaveCardsToRecall={(title, specialty, cards) => {
            onSaveCardsToRecall(title, specialty, cards, false);
            setVisualInspectItem(null);
            setInspectItem(null);
          }}
          onOcrExtracted={async (extractedText) => {
            const vid = getEffectiveVaultId(visualInspectItem);
            const updatedPayload = await getVaultFilePayload(vid);
            if (updatedPayload?.pageTexts) {
              setInspectPages(updatedPayload.pageTexts);
              setInspectFullText(updatedPayload.fullText);
            }
            const updatedItem: ResourceVaultItem = {
              ...visualInspectItem,
              previewText: extractedText.slice(0, 1800),
              isScannedPdf: false,
            };
            onSaveItems(items.map((it) => (it.id === visualInspectItem.id ? updatedItem : it)));
            if (inspectItem?.id === visualInspectItem.id) {
              setInspectItem(updatedItem);
            }
            showToast(`Updated searchable OCR text for "${visualInspectItem.title}"`);
          }}
        />
      )}
    </div>
  );
};
