import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  BookOpen,
  Box,
  CalendarPlus,
  CheckCircle2,
  Circle,
  Cloud,
  Filter,
  FolderKanban,
  Layers,
  Loader2,
  Paperclip,
  Pencil,
  Pin,
  Plus,
  Search,
  Sparkles,
  Stethoscope,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import type {
  BodySystemId,
  ClinicalCase,
  CourseId,
  CourseUpload,
  CustomUWorldBank,
  CustomUWorldQuestion,
  ExamTrack,
  NotebookSource,
  SpecificTermPeriod,
  StudyTask,
  TermPeriod,
  UserProfile,
} from "../types";
import { getAllCourses, getAllTerms, getCourseMeta, getTermMeta } from "../data/seedData";
import { extractAnyFile, saveVaultFilePayload } from "../utils/fileVault";
import { parseClaudeMcqBank } from "../utils/mcqBankParser";
import { FileDropzone } from "./FileDropzone";
import { CloudDrivePicker, type CloudProviderId } from "./CloudDrivePicker";

interface CaseOrganizerProps {
  cases: ClinicalCase[];
  sources: NotebookSource[];
  track: ExamTrack;
  profile: UserProfile;
  uploads?: CourseUpload[];
  customUWorldBanks?: CustomUWorldBank[];
  onSaveCustomUWorldBanks?: (banks: CustomUWorldBank[]) => void;
  onOpenMcqBank?: (bankTitle: string, courseId?: CourseId) => void;
  onAddCases: (newCases: ClinicalCase[]) => void;
  onToggleObjective: (caseId: string, objectiveId: string) => void;
  onAddObjectiveToCase: (caseId: string, text: string) => void;
  onUpdateCase?: (clinicalCase: ClinicalCase) => void;
  onTogglePinCase?: (caseId: string) => void;
  onMoveCase?: (caseId: string, dir: "up" | "down") => void;
  onDeleteCase: (caseId: string) => void;
  onAddUpload?: (u: Omit<CourseUpload, "id" | "addedAt">) => void;
  onUpdateUpload?: (id: string, patch: Partial<CourseUpload>) => void;
  onDeleteUpload?: (id: string) => void;
  onOpenCaseInNotebook: (clinicalCase: ClinicalCase) => void;
  onAddTasksToPlanner: (tasks: Omit<StudyTask, "id">[]) => void;
  onGenerateCardsFromCase: (clinicalCase: ClinicalCase) => Promise<boolean> | void;
  onOpenInAtlas: (payload: {
    id: string;
    title: string;
    text: string;
    systemTag?: BodySystemId;
  }) => void;
  focusedCaseJump?: { caseId: string; timestamp: number } | null;
}

type SortOption = "manual" | "priority" | "mastery_asc" | "newest";
type MasteryFilter = "all" | "needs_review" | "in_progress" | "mastered";

export const CaseOrganizer: React.FC<CaseOrganizerProps> = ({
  cases,
  sources,
  track,
  profile,
  uploads = [],
  customUWorldBanks = [],
  onSaveCustomUWorldBanks,
  onOpenMcqBank,
  onAddCases,
  onToggleObjective,
  onAddObjectiveToCase,
  onUpdateCase,
  onTogglePinCase,
  onMoveCase,
  onDeleteCase,
  onAddUpload,
  onUpdateUpload,
  onDeleteUpload,
  onOpenCaseInNotebook,
  onAddTasksToPlanner,
  onGenerateCardsFromCase,
  onOpenInAtlas,
  focusedCaseJump,
}) => {
  const [selectedCaseId, setSelectedCaseId] = useState<string>(
    cases[0]?.id || ""
  );
  const [mobileView, setMobileView] = useState<"list" | "detail">("list");

  useEffect(() => {
    if (focusedCaseJump?.caseId) {
      setSelectedCaseId(focusedCaseJump.caseId);
      setMobileView("detail");
    }
  }, [focusedCaseJump]);
  const [courseFilter, setCourseFilter] = useState<CourseId | "biomedical" | "all">("all");
  const [termFilter, setTermFilter] = useState<TermPeriod>("all");
  const [masteryFilter, setMasteryFilter] = useState<MasteryFilter>("all");
  const [sortBy, setSortBy] = useState<SortOption>("manual");
  const [searchQuery, setSearchQuery] = useState("");

  // Upload & Auto-Sort Modal
  const [showSorterModal, setShowSorterModal] = useState(false);
  const [cloudTargetField, setCloudTargetField] = useState<
    "slides" | "objectives" | "case_folder" | null
  >(null);
  const [cloudDefaultProvider, setCloudDefaultProvider] =
    useState<CloudProviderId>("google_drive");
  const [slidesText, setSlidesText] = useState("");
  const [objectivesText, setObjectivesText] = useState("");
  const [sorterCourse, setSorterCourse] = useState<CourseId | "biomedical">("biomedical");
  const [sorterTerm, setSorterTerm] = useState<SpecificTermPeriod>(
    () => getAllTerms(profile)[0]?.id || "term1"
  );
  const [sorting, setSorting] = useState(false);
  const [readingFiles, setReadingFiles] = useState(false);
  const [sortError, setSortError] = useState<string | null>(null);
  const [strategyBanner, setStrategyBanner] = useState<string | null>(null);

  const [newObjText, setNewObjText] = useState("");

  // Quick manual new case modal
  const [showManualModal, setShowManualModal] = useState(false);
  const [manualTitle, setManualTitle] = useState("");
  const [manualBlock, setManualBlock] = useState("Week 1");
  const [manualCourse, setManualCourse] = useState<CourseId | "biomedical">("biomedical");
  const [manualTerm, setManualTerm] = useState<SpecificTermPeriod>(
    () => getAllTerms(profile)[0]?.id || "term1"
  );
  const [manualVignette, setManualVignette] = useState("");
  const [manualObjectivesRaw, setManualObjectivesRaw] = useState("");
  const [manualPendingFiles, setManualPendingFiles] = useState<File[]>([]);

  // Inline note creation & editing inside Case Folder (no browser prompt())
  const [showInlineNoteForm, setShowInlineNoteForm] = useState(false);
  const [inlineNoteTitle, setInlineNoteTitle] = useState("");
  const [inlineNoteContent, setInlineNoteContent] = useState("");
  const [inlineNoteIsMcq, setInlineNoteIsMcq] = useState(false);
  const [editingUploadId, setEditingUploadId] = useState<string | null>(null);
  const [editingUploadTitle, setEditingUploadTitle] = useState("");
  const [editingUploadContent, setEditingUploadContent] = useState("");
  const [lastUploadedMcqBankTitle, setLastUploadedMcqBankTitle] = useState<string | null>(null);

  const [plannerToast, setPlannerToast] = useState<string | null>(null);
  const [generatingCardsCaseId, setGeneratingCardsCaseId] = useState<string | null>(null);

  // In-app Case Editor state
  const [editingCaseId, setEditingCaseId] = useState<string | null>(null);
  const [editCaseTitle, setEditCaseTitle] = useState("");
  const [editCaseBlock, setEditCaseBlock] = useState("");
  const [editCasePriority, setEditCasePriority] = useState<ClinicalCase["priority"]>("high");
  const [editCaseVignette, setEditCaseVignette] = useState("");

  const getMasteryPct = (c: ClinicalCase) => {
    if (c.learningObjectives.length === 0) return 0;
    const done = c.learningObjectives.filter((o) => o.mastered).length;
    return Math.round((done / c.learningObjectives.length) * 100);
  };

  const filteredCases = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = cases.filter((c) => {
      if (
        courseFilter !== "all" &&
        (c.courseId || "biomedical") !== courseFilter
      )
        return false;
      if (termFilter !== "all" && (c.termPeriod || "term1") !== termFilter)
        return false;
      const pct = getMasteryPct(c);
      if (masteryFilter === "needs_review" && pct > 0) return false;
      if (masteryFilter === "in_progress" && (pct === 0 || pct === 100))
        return false;
      if (masteryFilter === "mastered" && pct < 100) return false;

      if (q) {
        const hay = [
          c.title,
          c.blockWeek,
          c.patientVignette,
          c.uctContext,
          ...c.learningObjectives.map((o) => o.text),
          ...c.slideSummaries,
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const prioScore = (p: ClinicalCase["priority"]) =>
      p === "high" ? 0 : p === "medium" ? 1 : 2;

    return [...list].sort((a, b) => {
      // Pinned cases always float to top
      if (Boolean(a.pinned) !== Boolean(b.pinned)) {
        return a.pinned ? -1 : 1;
      }
      if (sortBy === "manual") return 0;
      if (sortBy === "priority") {
        const diff = prioScore(a.priority) - prioScore(b.priority);
        return diff !== 0 ? diff : getMasteryPct(a) - getMasteryPct(b);
      }
      if (sortBy === "mastery_asc") {
        return getMasteryPct(a) - getMasteryPct(b);
      }
      return b.createdAt - a.createdAt;
    });
  }, [
    cases,
    courseFilter,
    termFilter,
    masteryFilter,
    sortBy,
    searchQuery,
  ]);

  const activeCase = useMemo(
    () =>
      filteredCases.find((c) => c.id === selectedCaseId) ||
      filteredCases[0] ||
      cases[0] ||
      null,
    [filteredCases, cases, selectedCaseId]
  );

  const caseUploads = useMemo(
    () => uploads.filter((u) => u.caseId === activeCase?.id),
    [uploads, activeCase]
  );

  const caseFolderFileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadingToCase, setUploadingToCase] = useState(false);

  const showToastMessage = (msg: string, mcqBankTitle?: string | null) => {
    setLastUploadedMcqBankTitle(mcqBankTitle || null);
    setPlannerToast(msg);
    window.setTimeout(() => {
      setPlannerToast(null);
      setLastUploadedMcqBankTitle(null);
    }, 5500);
  };

  const handleCaseFolderFilesForTarget = async (
    targetCase: ClinicalCase,
    files: File[]
  ) => {
    if (!files || files.length === 0) return;
    setUploadingToCase(true);
    try {
      let noteCount = 0;
      let mcqQuestionsTotal = 0;
      let importedBankTitle: string | null = null;
      const updatedBanks = [...customUWorldBanks];
      const targetCourseId = targetCase.courseId || "biomedical";

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const parsed = await extractAnyFile(file, { maxPdfPages: 2500 });
        const rawTextForMcq =
          /\.(html?|json|txt|md)$/i.test(file.name)
            ? (await file.text().catch(() => "")) || parsed.fullText || parsed.previewText
            : parsed.fullText || parsed.previewText;

        const looksMcqCandidate =
          /\.(html?|json)$/i.test(file.name) ||
          /mcq|qbank|question\s*\d+|uworld/i.test(`${file.name}\n${rawTextForMcq.slice(0, 600)}`);
        const parsedMcq = looksMcqCandidate
          ? parseClaudeMcqBank(rawTextForMcq, file.name)
          : null;

        if (parsedMcq && parsedMcq.questions.length > 0 && onSaveCustomUWorldBanks) {
          const courseLabel = getCourseMeta(targetCourseId, profile).shortTitle;
          const bankTitle = parsedMcq.title || file.name.replace(/\.[^/.]+$/, "");
          const bankQuestions: CustomUWorldQuestion[] = parsedMcq.questions.map((q) => ({
            id: q.id,
            system: courseLabel,
            vignette: q.vignette,
            question: q.question,
            options: q.options,
            explanation: q.explanation,
            educationalObjective: q.educationalObjective,
          }));
          const nextBank: CustomUWorldBank = {
            title: bankTitle,
            system: courseLabel,
            courseId: targetCourseId,
            termPeriod: targetCase.termPeriod || "term1",
            createdAt: Date.now(),
            questions: bankQuestions,
          };
          const idx = updatedBanks.findIndex((b) => b.title === nextBank.title);
          if (idx >= 0) updatedBanks[idx] = nextBank;
          else updatedBanks.unshift(nextBank);
          mcqQuestionsTotal += bankQuestions.length;
          importedBankTitle = nextBank.title;

          if (onAddUpload) {
            onAddUpload({
              courseId: targetCourseId,
              kind: "mcq_bank",
              termPeriod: targetCase.termPeriod || "term1",
              caseId: targetCase.id,
              title: bankTitle,
              content: rawTextForMcq.slice(0, 20000),
              fileName: file.name,
              mimeType: file.type || "text/plain",
              sizeBytes: file.size,
            });
          }
          continue;
        }

        if (onAddUpload) {
          let vaultId: string | undefined;
          const candidateId = `case-v-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
          const saved = await saveVaultFilePayload(
            candidateId,
            file,
            parsed.fullText || parsed.previewText,
            parsed.pageTexts
          );
          if (saved) vaultId = candidateId;

          onAddUpload({
            courseId: targetCourseId,
            kind: "case_notes",
            termPeriod: targetCase.termPeriod || "term1",
            caseId: targetCase.id,
            title: parsed.title || file.name.replace(/\.[^/.]+$/, "") || file.name,
            content: (parsed.fullText || parsed.previewText || "").slice(
              0,
              vaultId ? 6000 : 24000
            ),
            vaultId,
            fileName: file.name,
            mimeType: file.type || "application/octet-stream",
            sizeBytes: file.size,
            numPages: parsed.numPages,
            bookmarks: parsed.bookmarks?.slice(0, 120),
          });
          noteCount += 1;
        }
      }

      if (mcqQuestionsTotal > 0 && onSaveCustomUWorldBanks) {
        onSaveCustomUWorldBanks(updatedBanks);
      }

      if (mcqQuestionsTotal > 0 && noteCount > 0) {
        showToastMessage(
          `Saved ${noteCount} note file(s) & imported ${mcqQuestionsTotal} MCQs into Practice Q-Bank!`,
          importedBankTitle
        );
      } else if (mcqQuestionsTotal > 0) {
        showToastMessage(
          `Imported ${mcqQuestionsTotal} MCQs into Practice Q-Bank & linked to ${targetCase.title}!`,
          importedBankTitle
        );
      } else if (noteCount > 0) {
        showToastMessage(
          `Uploaded ${noteCount} file${noteCount === 1 ? "" : "s"} into ${targetCase.title}!`
        );
      }
    } catch {
      showToastMessage("Failed to upload file to case folder.");
    } finally {
      setUploadingToCase(false);
      if (caseFolderFileInputRef.current) caseFolderFileInputRef.current.value = "";
    }
  };

  const handleCaseFolderUpload = async (files: FileList | null) => {
    if (!files || files.length === 0 || !activeCase) return;
    await handleCaseFolderFilesForTarget(activeCase, Array.from(files));
  };

  const handleDropCaseFiles = async (
    files: File[],
    setter: React.Dispatch<React.SetStateAction<string>>
  ) => {
    if (files.length === 0) return;
    setReadingFiles(true);
    try {
      const texts = await Promise.all(
        files.map(async (file) => {
          const parsed = await extractAnyFile(file, { maxPdfPages: 45 });
          return `=== ${file.name} ===\n${(parsed.fullText || parsed.previewText).slice(0, 10000)}`;
        })
      );
      setter((prev) =>
        [prev.trim(), ...texts].filter(Boolean).join("\n\n").slice(0, 22000)
      );
    } finally {
      setReadingFiles(false);
    }
  };

  const handleImportNotebookSources = () => {
    const selected = sources.filter((s) => s.selected);
    const combined = selected
      .map((s) => `=== ${s.title} (${s.kind}) ===\n${s.content}`)
      .join("\n\n");
    if (combined) {
      setSlidesText(combined.slice(0, 14000));
    }
  };

  const handleAutoSortIntoCases = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!slidesText.trim() && !objectivesText.trim()) return;
    setSorting(true);
    setSortError(null);
    try {
      const resp = await fetch("/api/ai/sort-cases", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slidesText,
          objectivesText,
          track,
          courseId: sorterCourse,
          termPeriod: sorterTerm,
          profile,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || "Could not sort materials into cases.");
      }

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
          id: `case-${now}-${idx}`,
          title: raw.title,
          blockWeek: raw.blockWeek || "UCT PBL Block",
          systemTag: validSystems.has(raw.systemTag)
            ? (raw.systemTag as Exclude<BodySystemId, "all">)
            : "cardiovascular",
          courseId: sorterCourse,
          termPeriod: sorterTerm,
          priority:
            raw.priority === "high" ||
            raw.priority === "medium" ||
            raw.priority === "standard"
              ? raw.priority
              : "high",
          patientVignette: raw.patientVignette,
          learningObjectives: (raw.learningObjectives || []).map((t, oi) => ({
            id: `obj-${now}-${idx}-${oi}`,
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
        setSelectedCaseId(formatted[0].id);
      }
      if (data.strategySummary) {
        setStrategyBanner(data.strategySummary);
      }
      setSlidesText("");
      setObjectivesText("");
      setShowSorterModal(false);
    } catch (err) {
      setSortError(
        err instanceof Error ? err.message : "Failed to sort slides into cases."
      );
    } finally {
      setSorting(false);
    }
  };

  const handleCreateManualCase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualTitle.trim()) return;
    const now = Date.now();
    const lines = manualObjectivesRaw
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    const created: ClinicalCase = {
      id: `case-manual-${now}`,
      title: manualTitle.trim(),
      blockWeek: manualBlock.trim() || "Custom Case",
      systemTag: "cardiovascular",
      courseId: manualCourse,
      termPeriod: manualTerm,
      priority: "high",
      pinned: true,
      patientVignette:
        manualVignette.trim() ||
        "Custom UCT PBL study case added by student.",
      learningObjectives:
        lines.length > 0
          ? lines.map((text, idx) => ({
              id: `obj-m-${now}-${idx}`,
              text,
              mastered: false,
            }))
          : [
              {
                id: `obj-m-${now}-0`,
                text: "Synthesize pathophysiology, diagnostics, and SA STG/EML management.",
                mastered: false,
              },
            ],
      slideSummaries: [],
      teachingPlan:
        "1. Review core mechanism in Study Notebook.\n2. Map structures in 3D Atlas / Virtual Microscope.\n3. Test recall with case flashcards.",
      examPrepStrategy:
        "Focus on differentiating top 3 mimics and memorizing first-line investigations + SA management.",
      ambossPearls: [],
      uctContext: "Customized for UCT MBChB revision.",
      createdAt: now,
    };
    const stagedFiles = [...manualPendingFiles];
    onAddCases([created]);
    // Ensure the new case isn't hidden by an active course/term/mastery/search filter
    if (courseFilter !== "all" && courseFilter !== created.courseId) {
      setCourseFilter("all");
    }
    if (termFilter !== "all" && termFilter !== created.termPeriod) {
      setTermFilter("all");
    }
    if (masteryFilter !== "all" && masteryFilter !== "needs_review") {
      setMasteryFilter("all");
    }
    if (searchQuery.trim()) {
      setSearchQuery("");
    }
    setSelectedCaseId(created.id);
    setMobileView("detail");
    setManualTitle("");
    setManualVignette("");
    setManualObjectivesRaw("");
    setManualPendingFiles([]);
    setShowManualModal(false);

    if (stagedFiles.length > 0) {
      await handleCaseFolderFilesForTarget(created, stagedFiles);
    } else {
      showToastMessage(
        `Created "${created.title}"! Drop files or add notes right inside its Case Folder.`
      );
    }
  };

  const handleScheduleCasePlan = (c: ClinicalCase) => {
    const tasksToAdd: Omit<StudyTask, "id">[] = [
      {
        title: `Case Study & Teaching Plan: ${c.title}`,
        category: "lecture_review",
        dayLabel: "Today",
        suggestedTime: "16:30",
        durationMinutes: 35,
        completed: false,
        gentleTip: c.teachingPlan.split("\n")[0] || c.examPrepStrategy,
      },
      {
        title: `Active Recall & Objective Check: ${c.title}`,
        category: "recall",
        dayLabel: "Tomorrow",
        suggestedTime: "18:00",
        durationMinutes: 25,
        completed: false,
        gentleTip: `Check off all ${c.learningObjectives.length} learning objectives without notes.`,
      },
    ];
    onAddTasksToPlanner(tasksToAdd);
    setPlannerToast(`Added 2 focused study sessions for "${c.title}" to your Planner!`);
    setTimeout(() => setPlannerToast(null), 3500);
  };

  const { totalObjectives, masteredObjectives, overallMasteryPct } = useMemo(() => {
    let total = 0;
    let mastered = 0;
    cases.forEach((c) => {
      total += c.learningObjectives.length;
      mastered += c.learningObjectives.filter((lo) => lo.mastered).length;
    });
    return {
      totalObjectives: total,
      masteredObjectives: mastered,
      overallMasteryPct: total > 0 ? Math.round((mastered / total) * 100) : 0,
    };
  }, [cases]);

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Top Action & Filter Strip */}
      <div className="px-3 sm:px-6 py-3 border-b border-[var(--border-dim)] bg-[var(--bg-surface)] space-y-2.5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
          <div className="flex flex-col sm:flex-row sm:items-baseline gap-2">
            <h1 className="font-display text-base sm:text-lg lg:text-xl font-semibold text-[var(--text-primary)] flex items-center gap-2 leading-snug">
              <FolderKanban className="w-4 h-4 text-[var(--color-accent)] shrink-0" />
              <span className="break-words">Cases &amp; Learning Objectives</span>
            </h1>
            {totalObjectives > 0 && (
              <div className="flex items-center gap-2 text-[11px] text-[var(--text-muted)]">
                <span>Block Mastery</span>
                <div className="w-16 sm:w-20 h-1.5 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-dim)] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[var(--color-accent)] transition-all duration-300"
                    style={{ width: `${overallMasteryPct}%` }}
                  />
                </div>
                <span className="font-mono tabular-nums text-[var(--text-primary)] font-semibold">
                  {masteredObjectives}/{totalObjectives} ({overallMasteryPct}%)
                </span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              onClick={() => setShowManualModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-xs font-medium text-[var(--text-primary)] hover:border-[var(--color-accent)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              New Case
            </button>
            <button
              onClick={() => setShowSorterModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[var(--color-accent)] text-white text-xs font-medium hover:brightness-110 transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Upload PDF / Slides &amp; LOs
            </button>
          </div>
        </div>

        {strategyBanner && (
          <div className="rounded-xl bg-[var(--color-accent-soft)] border border-[var(--color-accent)]/25 px-3 py-2 text-xs text-[var(--text-primary)] flex items-center justify-between gap-3">
            <span>
              <strong className="text-[var(--color-accent)]">
                Curriculum Strategy:{" "}
              </strong>
              {strategyBanner}
            </span>
            <button
              onClick={() => setStrategyBanner(null)}
              className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Search, Sort & System Filter Controls */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search cases, learning objectives, drugs, or symptoms..."
              className="w-full pl-8 pr-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-xs outline-none focus:border-[var(--color-accent)]"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 sm:pb-0">
            <Filter className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0 hidden sm:inline" />
            <select
              aria-label="Filter by course"
              value={courseFilter}
              onChange={(e) =>
                setCourseFilter(e.target.value as CourseId | "biomedical" | "all")
              }
              className="px-2.5 py-1.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-[var(--text-primary)] text-xs shrink-0"
            >
              <option value="all">All Courses</option>
              <option value="biomedical">Biomedical Blocks</option>
              {getAllCourses(profile).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.shortTitle}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by term or exam"
              value={termFilter}
              onChange={(e) => setTermFilter(e.target.value as TermPeriod)}
              className="px-2.5 py-1.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-[var(--text-primary)] text-xs shrink-0"
            >
              <option value="all">All Terms</option>
              {getAllTerms(profile).map((t) => (
                <option key={t.id} value={t.id}>
                  {t.short}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by mastery"
              value={masteryFilter}
              onChange={(e) =>
                setMasteryFilter(e.target.value as MasteryFilter)
              }
              className="px-2.5 py-1.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-[var(--text-primary)] text-xs shrink-0"
            >
              <option value="all">All Status</option>
              <option value="needs_review">Needs Review (0%)</option>
              <option value="in_progress">In Progress</option>
              <option value="mastered">Mastered (100%)</option>
            </select>

            <select
              aria-label="Sort cases"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="px-2.5 py-1.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-[var(--text-primary)] text-xs shrink-0"
            >
              <option value="manual">Sort: Custom</option>
              <option value="priority">Sort: High-Yield</option>
              <option value="mastery_asc">Sort: Least Mastered</option>
              <option value="newest">Sort: Newest</option>
            </select>

            {(courseFilter !== "all" ||
              termFilter !== "all" ||
              masteryFilter !== "all" ||
              searchQuery.trim() !== "") && (
              <button
                type="button"
                onClick={() => {
                  setCourseFilter("all");
                  setTermFilter("all");
                  setMasteryFilter("all");
                  setSearchQuery("");
                }}
                className="px-2.5 py-1.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-xs font-medium text-[var(--color-accent)] hover:border-[var(--color-accent)] whitespace-nowrap shrink-0 cursor-pointer"
              >
                Reset
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden relative">
        {/* Left List: Sorted & Rearrangeable Cases */}
        <aside
          className={`w-full lg:w-[340px] xl:w-[370px] shrink-0 border-b lg:border-b-0 lg:border-r border-[var(--border-dim)] bg-[var(--bg-surface)] overflow-y-auto p-3 space-y-2 ${
            mobileView === "list" ? "block" : "hidden lg:block"
          }`}
        >
          {/* Case Knowledge Gap & Weak-Spot Heatmap Card */}
          <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] space-y-1.5">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="flex items-center gap-1.5 text-[var(--color-accent)]">
                <Sparkles className="w-3.5 h-3.5" />
                Case Knowledge Gap Heatmap
              </span>
              <span className="font-mono text-[10px] tabular-nums text-[var(--text-muted)]">
                {cases.length} Cases
              </span>
            </div>
            <p className="text-[11px] text-[var(--text-muted)] leading-snug">
              Automatically tracks your case mastery and surfaces high-priority study blocks for weak clinical topics.
            </p>
          </div>

          {filteredCases.length === 0 ? (
            <div className="p-6 text-center text-xs text-[var(--text-muted)]">
              No cases match your filters. Try clearing filters or upload slides to auto-sort!
            </div>
          ) : (
            filteredCases.map((c) => {
              const isSelected = activeCase?.id === c.id;
              const pct = getMasteryPct(c);
              const courseLabel = c.courseId
                ? getCourseMeta(c.courseId, profile).shortTitle
                : "Course";
              const termShort = c.termPeriod
                ? getTermMeta(c.termPeriod, profile).short
                : "";
              return (
                <div
                  key={c.id}
                  onClick={() => {
                    setSelectedCaseId(c.id);
                    setMobileView("detail");
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setSelectedCaseId(c.id);
                      setMobileView("detail");
                    }
                  }}
                  className={`group p-3 rounded-xl border cursor-pointer transition-colors space-y-1.5 ${
                    isSelected
                      ? "bg-[var(--color-accent-soft)] border-[var(--color-accent)]"
                      : "bg-[var(--bg-elevated)] border-[var(--border-dim)] hover:border-[var(--color-accent)]/40"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-[11px] font-semibold text-[var(--color-accent)] shrink-0">
                        {courseLabel}
                      </span>
                      <span className="text-[11px] text-[var(--text-muted)]">·</span>
                      <span className="text-[11px] font-medium text-[var(--text-muted)] truncate">
                        {termShort ? `${termShort} · ` : ""}{c.blockWeek} ·{" "}
                        <span
                          className={
                            c.priority === "high"
                              ? "text-rose-600 dark:text-rose-400 font-semibold"
                              : c.priority === "medium"
                              ? "text-amber-700 dark:text-amber-400 font-medium"
                              : "text-[var(--text-muted)]"
                          }
                        >
                          {c.priority === "high"
                            ? "High priority"
                            : c.priority === "medium"
                            ? "Medium"
                            : "Low"}
                        </span>
                      </span>
                    </div>
                    <div
                      className="flex items-center gap-1 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {onTogglePinCase && (
                        <button
                          onClick={() => onTogglePinCase(c.id)}
                          title={c.pinned ? "Unpin case" : "Pin case to top"}
                          className={`p-0.5 rounded ${
                            c.pinned
                              ? "text-[var(--color-accent)]"
                              : "opacity-60 sm:opacity-0 sm:group-hover:opacity-100 text-[var(--text-muted)] hover:text-[var(--color-accent)]"
                          }`}
                        >
                          <Pin
                            className="w-3.5 h-3.5"
                            fill={c.pinned ? "currentColor" : "none"}
                          />
                        </button>
                      )}
                      {onMoveCase && sortBy === "manual" && (
                        <>
                          <button
                            onClick={() => onMoveCase(c.id, "up")}
                            title="Move up"
                            className="opacity-60 sm:opacity-0 sm:group-hover:opacity-100 p-0.5 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button
                            onClick={() => onMoveCase(c.id, "down")}
                            title="Move down"
                            className="opacity-60 sm:opacity-0 sm:group-hover:opacity-100 p-0.5 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                          >
                            <ArrowDown className="w-3 h-3" />
                          </button>
                        </>
                      )}
                      <button
                        onClick={() => onDeleteCase(c.id)}
                        aria-label="Delete case"
                        className="opacity-60 sm:opacity-0 sm:group-hover:opacity-100 p-0.5 text-[var(--text-muted)] hover:text-red-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <h3 className="font-display text-sm font-semibold text-[var(--text-primary)] leading-snug">
                    {c.title}
                  </h3>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                      <span>
                        {c.learningObjectives.filter((o) => o.mastered).length}/
                        {c.learningObjectives.length} LOs mastered
                      </span>
                      <span className="font-mono tabular-nums">{pct}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[var(--bg-surface)] overflow-hidden">
                      <div
                        className="h-full bg-[var(--color-accent)] transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </aside>

        {/* Right Detail */}
        <section
          className={`flex-1 overflow-y-auto p-4 sm:p-6 ${
            mobileView === "detail" ? "block" : "hidden lg:block"
          }`}
        >
          {/* Mobile Back Button */}
          <div className="lg:hidden mb-4">
            <button
              onClick={() => setMobileView("list")}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-xs font-medium text-[var(--text-primary)] cursor-pointer"
            >
              ← Back to Case List
            </button>
          </div>
          {activeCase ? (
            <div className="max-w-4xl mx-auto space-y-5">
              <div className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-medium">
                    <span className="font-semibold text-[var(--color-accent)]">
                      {activeCase.courseId
                        ? getCourseMeta(activeCase.courseId, profile).shortTitle
                        : "Course Case"}
                    </span>
                    <span className="text-[var(--text-muted)]">·</span>
                    <span className="text-[var(--text-muted)]">
                      {activeCase.termPeriod
                        ? `${getTermMeta(activeCase.termPeriod, profile).short} · `
                        : ""}
                      {activeCase.blockWeek}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                    <button
                      onClick={() => onOpenCaseInNotebook(activeCase)}
                      className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-[var(--color-accent)] text-white text-[11px] sm:text-xs font-medium hover:brightness-110 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      Study Chat
                    </button>
                    <button
                      onClick={() =>
                        onOpenInAtlas({
                          id: activeCase.id,
                          title: activeCase.title,
                          systemTag: activeCase.systemTag,
                          text: `${activeCase.title}\n${activeCase.patientVignette}\nLearning Objectives:\n${activeCase.learningObjectives.map((o) => o.text).join("\n")}\nSlides:\n${activeCase.slideSummaries.join("\n")}`,
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-[var(--color-accent-soft)] hover:brightness-95 text-[11px] sm:text-xs font-medium text-[var(--color-accent)] whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Box className="w-3.5 h-3.5" />
                      3D Atlas
                    </button>
                    <button
                      onClick={() => handleScheduleCasePlan(activeCase)}
                      className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-[var(--bg-elevated)] hover:bg-[var(--color-accent-soft)] text-[11px] sm:text-xs font-medium text-[var(--color-accent)] whitespace-nowrap cursor-pointer"
                    >
                      <CalendarPlus className="w-3.5 h-3.5" />
                      Planner
                    </button>
                    <button
                      disabled={generatingCardsCaseId === activeCase.id}
                      onClick={async () => {
                        setGeneratingCardsCaseId(activeCase.id);
                        try {
                          const ok = await onGenerateCardsFromCase(activeCase);
                          if (ok === false) {
                            setPlannerToast("Could not create flashcards from this case yet. Try adding more objectives or slide points.");
                            setTimeout(() => setPlannerToast(null), 4000);
                          }
                        } finally {
                          setGeneratingCardsCaseId(null);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-[var(--bg-elevated)] hover:bg-[var(--color-accent-soft)] text-[11px] sm:text-xs font-medium text-[var(--color-accent)] whitespace-nowrap disabled:opacity-60 cursor-pointer"
                    >
                      {generatingCardsCaseId === activeCase.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Layers className="w-3.5 h-3.5" />
                      )}
                      {generatingCardsCaseId === activeCase.id ? "Creating..." : "Recall"}
                    </button>
                    {onUpdateCase && (
                      <button
                        type="button"
                        onClick={() => {
                          if (editingCaseId === activeCase.id) {
                            setEditingCaseId(null);
                          } else {
                            setEditingCaseId(activeCase.id);
                            setEditCaseTitle(activeCase.title);
                            setEditCaseBlock(activeCase.blockWeek);
                            setEditCasePriority(activeCase.priority);
                            setEditCaseVignette(activeCase.patientVignette);
                          }
                        }}
                        className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] hover:border-[var(--color-accent)] text-[11px] sm:text-xs font-medium text-[var(--text-primary)] whitespace-nowrap cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                        {editingCaseId === activeCase.id ? "Close" : "Edit"}
                      </button>
                    )}
                  </div>
                </div>

                {editingCaseId === activeCase.id && onUpdateCase ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!editCaseTitle.trim()) return;
                      onUpdateCase({
                        ...activeCase,
                        title: editCaseTitle.trim(),
                        blockWeek: editCaseBlock.trim() || activeCase.blockWeek,
                        priority: editCasePriority,
                        patientVignette: editCaseVignette.trim() || activeCase.patientVignette,
                      });
                      setEditingCaseId(null);
                      setPlannerToast("Saved updated clinical case details");
                      setTimeout(() => setPlannerToast(null), 3200);
                    }}
                    className="rounded-2xl bg-[var(--bg-elevated)] border border-[var(--color-accent)]/30 p-4 space-y-3 text-xs"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <div className="sm:col-span-2">
                        <label className="block font-semibold text-[var(--text-muted)] mb-1">
                          Case Title
                        </label>
                        <input
                          type="text"
                          required
                          value={editCaseTitle}
                          onChange={(e) => setEditCaseTitle(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-[var(--text-primary)] font-semibold"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-[var(--text-muted)] mb-1">
                          Priority
                        </label>
                        <select
                          value={editCasePriority}
                          onChange={(e) =>
                            setEditCasePriority(e.target.value as ClinicalCase["priority"])
                          }
                          className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                        >
                          <option value="high">High Priority</option>
                          <option value="medium">Medium Priority</option>
                          <option value="standard">Low / Standard</option>
                        </select>
                      </div>
                    </div>
                    <div>
                      <label className="block font-semibold text-[var(--text-muted)] mb-1">
                        Block / Week
                      </label>
                      <input
                        type="text"
                        value={editCaseBlock}
                        onChange={(e) => setEditCaseBlock(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[var(--text-muted)] mb-1">
                        Clinical Vignette
                      </label>
                      <textarea
                        rows={4}
                        value={editCaseVignette}
                        onChange={(e) => setEditCaseVignette(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-[var(--text-primary)] leading-relaxed"
                      />
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingCaseId(null)}
                        className="px-3 py-1.5 rounded-xl border border-[var(--border-dim)] font-medium cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="px-3.5 py-1.5 rounded-xl bg-[var(--color-accent)] text-white font-semibold hover:brightness-110 cursor-pointer"
                      >
                        Save Case
                      </button>
                    </div>
                  </form>
                ) : (
                  <>
                    <h2 className="font-display text-xl sm:text-2xl font-semibold text-[var(--text-primary)]">
                      {activeCase.title}
                    </h2>

                    <div className="rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] p-4 space-y-1">
                      <p className="text-xs font-semibold text-[var(--color-accent)] flex items-center gap-1.5">
                        <Stethoscope className="w-3.5 h-3.5" />
                        Clinical Case Presentation
                      </p>
                      <p className="text-sm text-[var(--text-primary)] leading-relaxed">
                        {activeCase.patientVignette}
                      </p>
                    </div>
                  </>
                )}

                {activeCase.uctContext && (
                  <div className="rounded-2xl bg-[var(--color-accent-soft)] px-4 py-3 text-xs leading-relaxed text-[var(--text-primary)]">
                    <strong className="text-[var(--color-accent)]">
                      UCT / South African Clinical Context:{" "}
                    </strong>
                    {activeCase.uctContext}
                  </div>
                )}
              </div>

              {/* Dedicated Case Notes, Files & MCQ Banks Folder */}
              <div className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-dim)] pb-3">
                  <div className="flex items-center gap-2">
                    <FolderKanban className="w-4 h-4 text-[var(--color-accent)] shrink-0" />
                    <div>
                      <h3 className="font-display text-sm font-semibold">
                        Case Folder, Notes &amp; MCQ Banks ({caseUploads.length})
                      </h3>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        Drop PDFs, slides, DOCX, notes, or MCQ banks (.html/.txt/.json) directly into this case.
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <input
                      ref={caseFolderFileInputRef}
                      type="file"
                      multiple
                      accept=".pdf,.pptx,.ppt,.docx,.doc,.txt,.md,.html,.htm,.json,.png,.jpg,.jpeg"
                      onChange={(e) => void handleCaseFolderUpload(e.target.files)}
                      className="hidden"
                    />
                    {onAddUpload && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setCloudDefaultProvider("google_drive");
                            setCloudTargetField("case_folder");
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] hover:border-[var(--color-accent)] text-xs font-medium text-[var(--text-primary)] cursor-pointer whitespace-nowrap"
                        >
                          <Cloud className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                          Drive
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setCloudDefaultProvider("onedrive");
                            setCloudTargetField("case_folder");
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] hover:border-[#0078D4] text-xs font-medium text-[var(--text-primary)] cursor-pointer whitespace-nowrap"
                        >
                          <Cloud className="w-3.5 h-3.5 text-[#0078D4]" />
                          OneDrive
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setInlineNoteTitle(`${activeCase.title} - Notes`);
                            setInlineNoteContent("");
                            setInlineNoteIsMcq(false);
                            setShowInlineNoteForm((v) => !v);
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[var(--color-accent)] text-white text-xs font-semibold hover:brightness-110 cursor-pointer whitespace-nowrap"
                        >
                          <Plus className="w-3.5 h-3.5" /> {showInlineNoteForm ? "Close Form" : "Write / Paste Note"}
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {onAddUpload && (
                  <FileDropzone
                    compact
                    multiple
                    isBusy={uploadingToCase}
                    busyLabel={`Saving into ${activeCase.title}...`}
                    title="Drop PDF, slides, DOCX, notes, or MCQ banks (.html/.txt/.json) here — or click to browse"
                    onFilesSelected={(files) => void handleCaseFolderFilesForTarget(activeCase, files)}
                  />
                )}

                {showInlineNoteForm && onAddUpload && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const cleanTitle = inlineNoteTitle.trim() || `${activeCase.title} - Notes`;
                      const cleanBody =
                        inlineNoteContent.trim() ||
                        `Study notes and clinical pearls for ${activeCase.title}.`;

                      if (inlineNoteIsMcq && onSaveCustomUWorldBanks) {
                        const parsed = parseClaudeMcqBank(cleanBody, cleanTitle);
                        if (parsed.questions.length === 0) {
                          showToastMessage("No structured MCQs detected in pasted text (needs Q + A/B/C/D + Answer).");
                          return;
                        }
                        const targetCourseId = activeCase.courseId || "biomedical";
                        const courseLabel = getCourseMeta(targetCourseId, profile).shortTitle;
                        const bankTitle = cleanTitle || parsed.title;
                        const nextBank: CustomUWorldBank = {
                          title: bankTitle,
                          system: courseLabel,
                          courseId: targetCourseId,
                          termPeriod: activeCase.termPeriod || "term1",
                          createdAt: Date.now(),
                          questions: parsed.questions.map((q) => ({
                            id: q.id,
                            system: courseLabel,
                            vignette: q.vignette,
                            question: q.question,
                            options: q.options,
                            explanation: q.explanation,
                            educationalObjective: q.educationalObjective,
                          })),
                        };
                        const updated = [nextBank, ...customUWorldBanks.filter((b) => b.title !== bankTitle)];
                        onSaveCustomUWorldBanks(updated);
                        onAddUpload({
                          courseId: targetCourseId,
                          kind: "mcq_bank",
                          termPeriod: activeCase.termPeriod || "term1",
                          caseId: activeCase.id,
                          title: bankTitle,
                          content: cleanBody.slice(0, 20000),
                        });
                        showToastMessage(
                          `Imported ${parsed.questions.length} MCQs into Practice Q-Bank!`,
                          bankTitle
                        );
                      } else {
                        onAddUpload({
                          courseId: activeCase.courseId || "biomedical",
                          kind: "case_notes",
                          termPeriod: activeCase.termPeriod || "term1",
                          caseId: activeCase.id,
                          title: cleanTitle,
                          content: cleanBody,
                        });
                        showToastMessage(`Saved "${cleanTitle}" into ${activeCase.title}!`);
                      }

                      setShowInlineNoteForm(false);
                      setInlineNoteTitle("");
                      setInlineNoteContent("");
                      setInlineNoteIsMcq(false);
                    }}
                    className="p-3.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--color-accent)]/40 space-y-2.5 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-[var(--text-primary)]">
                        Add Note or MCQ Bank to {activeCase.title}
                      </span>
                      {onSaveCustomUWorldBanks && (
                        <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--color-accent)] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={inlineNoteIsMcq}
                            onChange={(e) => setInlineNoteIsMcq(e.target.checked)}
                            className="accent-[var(--color-accent)]"
                          />
                          <span>Save as interactive MCQ Q-Bank</span>
                        </label>
                      )}
                    </div>
                    <input
                      type="text"
                      value={inlineNoteTitle}
                      onChange={(e) => setInlineNoteTitle(e.target.value)}
                      placeholder={
                        inlineNoteIsMcq
                          ? "MCQ Bank title (e.g., Case 14 Anaemia MCQs)"
                          : "Note title (e.g., Case 14 Pathology Summary)"
                      }
                      className="w-full px-3 py-2 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)] outline-none focus:border-[var(--color-accent)]"
                    />
                    <textarea
                      rows={4}
                      value={inlineNoteContent}
                      onChange={(e) => setInlineNoteContent(e.target.value)}
                      placeholder={
                        inlineNoteIsMcq
                          ? "Paste MCQs here (Question 1... A. ... B. ... Answer: A)..."
                          : "Type or paste lecture summaries, LOs, or clinical pearls for this case..."
                      }
                      className="w-full px-3 py-2 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)] outline-none focus:border-[var(--color-accent)]"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setShowInlineNoteForm(false)}
                        className="px-3 py-1.5 rounded-lg border border-[var(--border-dim)] text-[var(--text-muted)] cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="px-3.5 py-1.5 rounded-lg bg-[var(--color-accent)] text-white font-semibold hover:brightness-110 cursor-pointer"
                      >
                        {inlineNoteIsMcq ? "Import MCQ Bank" : "Save Note"}
                      </button>
                    </div>
                  </form>
                )}

                {caseUploads.length === 0 ? (
                  <p className="text-xs text-[var(--text-muted)] py-2 text-center">
                    No files or notes in this case folder yet. Drop files above, import from Drive/OneDrive, or click &ldquo;Write / Paste Note&rdquo;!
                  </p>
                ) : (
                  <div className="space-y-2">
                    {caseUploads.map((u) => (
                      <div
                        key={u.id}
                        className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] text-xs space-y-2"
                      >
                        {editingUploadId === u.id ? (
                          <div className="space-y-2">
                            <input
                              type="text"
                              autoFocus
                              value={editingUploadTitle}
                              onChange={(e) => setEditingUploadTitle(e.target.value)}
                              className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--color-accent)] bg-[var(--bg-surface)] text-xs font-semibold outline-none"
                              aria-label="Edit note title"
                            />
                            <textarea
                              rows={3}
                              value={editingUploadContent}
                              onChange={(e) => setEditingUploadContent(e.target.value)}
                              className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-surface)] text-xs outline-none focus:border-[var(--color-accent)]"
                              aria-label="Edit note content"
                            />
                            <div className="flex justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => setEditingUploadId(null)}
                                className="px-2.5 py-1 rounded-lg border border-[var(--border-dim)] text-[11px] text-[var(--text-muted)] cursor-pointer"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  if (editingUploadTitle.trim() && onUpdateUpload) {
                                    onUpdateUpload(u.id, {
                                      title: editingUploadTitle.trim(),
                                      content: editingUploadContent,
                                    });
                                    showToastMessage(`Updated "${editingUploadTitle.trim()}"`);
                                  }
                                  setEditingUploadId(null);
                                }}
                                className="px-3 py-1 rounded-lg bg-[var(--color-accent)] text-white text-[11px] font-semibold cursor-pointer"
                              >
                                Save
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-center justify-between gap-3">
                            <div className="min-w-0 flex-1">
                              <p className="font-semibold truncate text-[var(--text-primary)]">
                                {u.title}
                              </p>
                              <p className="text-[11px] text-[var(--text-muted)]">
                                {u.kind === "mcq_bank" ? "MCQ Bank" : u.kind} ·{" "}
                                <span className="font-mono">{u.content.length} chars</span>
                                {u.fileName ? ` · ${u.fileName}` : ""}
                              </p>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              {u.kind === "mcq_bank" && onOpenMcqBank && (
                                <button
                                  type="button"
                                  onClick={() => onOpenMcqBank(u.title, activeCase.courseId)}
                                  className="inline-flex items-center gap-1 text-[10px] px-2 py-1 rounded-lg bg-[var(--color-accent)] text-white font-semibold hover:brightness-110 cursor-pointer"
                                >
                                  Practice Q-Bank
                                </button>
                              )}
                              <button
                                type="button"
                                title="Study this case with AI Study Buddy"
                                onClick={() => onOpenCaseInNotebook(activeCase)}
                                className="inline-flex items-center gap-1 text-[10px] px-2 py-1 rounded-lg bg-[var(--color-accent-soft)] text-[var(--color-accent)] font-semibold hover:brightness-105 cursor-pointer"
                              >
                                <BookOpen className="w-3 h-3" /> Study
                              </button>
                              {onUpdateUpload && (
                                <button
                                  type="button"
                                  title="Edit note title & content"
                                  onClick={() => {
                                    setEditingUploadId(u.id);
                                    setEditingUploadTitle(u.title);
                                    setEditingUploadContent(u.content);
                                  }}
                                  className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] cursor-pointer"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                              )}
                              {onDeleteUpload && (
                                <button
                                  type="button"
                                  title="Remove note from case folder"
                                  onClick={() => onDeleteUpload(u.id)}
                                  className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Learning Objectives Checklist */}
              <div className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-5 sm:p-6 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-base font-semibold">
                    Mapped Learning Objectives
                  </h3>
                  <span className="text-xs font-mono tabular-nums text-[var(--color-accent)]">
                    {getMasteryPct(activeCase)}% mastered
                  </span>
                </div>

                <div className="space-y-2">
                  {activeCase.learningObjectives.map((obj) => (
                    <button
                      key={obj.id}
                      onClick={() => onToggleObjective(activeCase.id, obj.id)}
                      className="w-full text-left flex items-start gap-3 p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] hover:border-[var(--color-accent)]/50 transition-colors"
                    >
                      {obj.mastered ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      ) : (
                        <Circle className="w-4 h-4 text-[var(--text-muted)] shrink-0 mt-0.5" />
                      )}
                      <span
                        className={`text-sm leading-relaxed ${
                          obj.mastered
                            ? "line-through opacity-70"
                            : "text-[var(--text-primary)]"
                        }`}
                      >
                        {obj.text}
                      </span>
                    </button>
                  ))}
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!newObjText.trim()) return;
                    onAddObjectiveToCase(activeCase.id, newObjText.trim());
                    setNewObjText("");
                  }}
                  className="flex gap-2 pt-1"
                >
                  <input
                    type="text"
                    value={newObjText}
                    onChange={(e) => setNewObjText(e.target.value)}
                    placeholder="Add custom learning objective to this case..."
                    className="flex-1 px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-[var(--text-primary)] text-xs"
                  />
                  <button
                    type="submit"
                    className="px-3 py-2 rounded-xl bg-[var(--color-accent-soft)] text-xs font-medium text-[var(--color-accent)] whitespace-nowrap"
                  >
                    + Add LO
                  </button>
                </form>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-5 space-y-2.5">
                  <h3 className="font-display text-sm font-semibold text-[var(--color-accent)]">
                    Efficient Teaching &amp; Learning Plan
                  </h3>
                  <div className="text-xs sm:text-sm text-[var(--text-muted)] leading-relaxed whitespace-pre-line">
                    {activeCase.teachingPlan}
                  </div>
                </div>

                <div className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-5 space-y-2.5">
                  <h3 className="font-display text-sm font-semibold text-amber-700 dark:text-amber-300">
                    Exam Prep Strategy (UCT &amp; Board Standards)
                  </h3>
                  <p className="text-xs sm:text-sm text-[var(--text-muted)] leading-relaxed">
                    {activeCase.examPrepStrategy}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-5 space-y-2.5">
                  <h3 className="font-display text-sm font-semibold">
                    Sorted Slide Takeaways
                  </h3>
                  {activeCase.slideSummaries.length === 0 ? (
                    <p className="text-xs text-[var(--text-muted)]">
                      No slide summaries mapped yet.
                    </p>
                  ) : (
                    <ul className="list-disc pl-4 space-y-1.5 text-xs sm:text-sm text-[var(--text-muted)]">
                      {activeCase.slideSummaries.map((s, i) => (
                        <li key={i}>{s}</li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-5 space-y-2.5">
                  <h3 className="font-display text-sm font-semibold text-emerald-700 dark:text-emerald-300">
                    High-Yield Clinical Pearls
                  </h3>
                  {activeCase.ambossPearls.length === 0 ? (
                    <p className="text-xs text-[var(--text-muted)]">
                      Ask Study Buddy to extract pearls for this case.
                    </p>
                  ) : (
                    <ul className="list-disc pl-4 space-y-1.5 text-xs sm:text-sm text-[var(--text-muted)]">
                      {activeCase.ambossPearls.map((p, i) => (
                        <li key={i}>{p}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="h-full flex items-center justify-center text-sm text-[var(--text-muted)]">
              Select or upload slides to create your first UCT Case!
            </div>
          )}
        </section>
      </div>

      {/* Auto-Sort Slides & Objectives Modal (Now accepts PDFs!) */}
      {showSorterModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <form
            onSubmit={handleAutoSortIntoCases}
            className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-5 space-y-3.5 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-base font-semibold">
                  Build Cases from Slides &amp; LOs
                </h3>
                <p className="text-xs text-[var(--text-muted)]">
                  Drop your slides, handouts, or learning objectives — we&apos;ll extract structured PBL cases automatically.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowSorterModal(false)}
                className="p-1.5 rounded-lg hover:bg-[var(--bg-elevated)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[var(--text-primary)]">
                  Upload Slides, PDFs, or Learning Objectives
                </span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setCloudTargetField("slides")}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--color-accent)] hover:underline cursor-pointer"
                  >
                    <Cloud className="w-3 h-3" /> Cloud Drive
                  </button>
                  <button
                    type="button"
                    onClick={handleImportNotebookSources}
                    className="text-[11px] font-medium text-[var(--color-accent)] hover:underline cursor-pointer"
                  >
                    Use Notebook Sources
                  </button>
                </div>
              </div>
              <FileDropzone
                compact
                multiple
                isBusy={readingFiles}
                busyLabel="Reading files..."
                title="Drop PDFs, slides, DOCX, or LOs here — or click to browse"
                onFilesSelected={(files) =>
                  void handleDropCaseFiles(files, setSlidesText)
                }
              />
              <textarea
                rows={4}
                value={slidesText}
                onChange={(e) => setSlidesText(e.target.value)}
                placeholder="Or paste slide text and learning objectives directly..."
                className="w-full rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] p-3 text-xs outline-none focus:border-[var(--color-accent)]"
              />
            </div>

            <details className="rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] px-3 py-2 text-xs">
              <summary className="cursor-pointer select-none font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)]">
                Optional: Course ({sorterCourse === "biomedical" ? "Organ Blocks" : getAllCourses(profile).find((c) => c.id === sorterCourse)?.shortTitle || sorterCourse}) · Separate LOs
              </summary>
              <div className="pt-2.5 space-y-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-medium mb-1">
                      Course
                    </label>
                    <select
                      value={sorterCourse}
                      onChange={(e) =>
                        setSorterCourse(e.target.value as CourseId | "biomedical")
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-surface)] text-xs"
                    >
                      <option value="biomedical">Biomedical Organ Blocks</option>
                      {getAllCourses(profile).map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.shortTitle}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium mb-1">
                      Term / Exam Period
                    </label>
                    <select
                      value={sorterTerm}
                      onChange={(e) =>
                        setSorterTerm(e.target.value as SpecificTermPeriod)
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-surface)] text-xs"
                    >
                      {getAllTerms(profile).map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <textarea
                  rows={3}
                  value={objectivesText}
                  onChange={(e) => setObjectivesText(e.target.value)}
                  placeholder="Optional: paste dedicated Learning Objectives list here..."
                  className="w-full rounded-lg border border-[var(--border-dim)] bg-[var(--bg-surface)] p-2.5 text-xs"
                />
              </div>
            </details>

            {sortError && (
              <p className="text-xs text-red-600 dark:text-red-400">
                {sortError}
              </p>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowSorterModal(false)}
                className="px-4 py-2 rounded-xl text-xs font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={
                  sorting ||
                  readingFiles ||
                  (!slidesText.trim() && !objectivesText.trim())
                }
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--color-accent)] text-white text-xs font-medium disabled:opacity-60 hover:brightness-110 cursor-pointer"
              >
                {sorting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                {sorting ? "Building Cases..." : "Extract Cases"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Manual Custom Case Modal */}
      {showManualModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <form
            onSubmit={(e) => void handleCreateManualCase(e)}
            className="w-full max-w-lg rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-6 space-y-4 shadow-xl max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold">
                Add Custom Case
              </h3>
              <button
                type="button"
                onClick={() => setShowManualModal(false)}
                className="p-1.5 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">
                  Case Title
                </label>
                <input
                  type="text"
                  required
                  value={manualTitle}
                  onChange={(e) => setManualTitle(e.target.value)}
                  placeholder="e.g., Community-Acquired Pneumonia"
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">
                  Block / Week
                </label>
                <input
                  type="text"
                  value={manualBlock}
                  onChange={(e) => setManualBlock(e.target.value)}
                  placeholder="e.g., Week 1, Block 3"
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">
                  Course
                </label>
                <select
                  value={manualCourse}
                  onChange={(e) =>
                    setManualCourse(e.target.value as CourseId | "biomedical")
                  }
                  className="w-full px-2.5 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-xs"
                >
                  <option value="biomedical">Biomedical Organ Blocks</option>
                  {getAllCourses(profile).map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.shortTitle}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">
                  Term / Exam Period
                </label>
                <select
                  value={manualTerm}
                  onChange={(e) =>
                    setManualTerm(e.target.value as SpecificTermPeriod)
                  }
                  className="w-full px-2.5 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-xs"
                >
                  {getAllTerms(profile).map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">
                Vignette / Summary
              </label>
              <textarea
                rows={2}
                value={manualVignette}
                onChange={(e) => setManualVignette(e.target.value)}
                placeholder="Patient presentation or case stem..."
                className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">
                Learning Objectives (one per line)
              </label>
              <textarea
                rows={2}
                value={manualObjectivesRaw}
                onChange={(e) => setManualObjectivesRaw(e.target.value)}
                placeholder="Objective 1&#10;Objective 2"
                className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-xs"
              />
            </div>

            {onAddUpload && (
              <div className="space-y-2">
                <label className="block text-xs font-medium">
                  Attach Case Notes, Slides, or MCQ Bank (Optional — you can also add files after creating)
                </label>
                <FileDropzone
                  compact
                  multiple
                  title="Drop PDFs, slides, DOCX, notes, or MCQ banks here"
                  onFilesSelected={(files) =>
                    setManualPendingFiles((prev) => [...prev, ...files])
                  }
                />
                {manualPendingFiles.length > 0 && (
                  <div className="space-y-1 max-h-28 overflow-y-auto">
                    {manualPendingFiles.map((f, idx) => (
                      <div
                        key={`${f.name}-${idx}`}
                        className="flex items-center justify-between gap-2 px-2.5 py-1 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-dim)] text-[11px]"
                      >
                        <span className="truncate font-medium">{f.name}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setManualPendingFiles((prev) =>
                              prev.filter((_, i) => i !== idx)
                            )
                          }
                          className="text-[var(--text-muted)] hover:text-red-500 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setManualPendingFiles([]);
                  setShowManualModal(false);
                }}
                className="px-4 py-2 rounded-xl text-xs font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[var(--color-accent)] text-white text-xs font-medium hover:brightness-110 cursor-pointer"
              >
                {manualPendingFiles.length > 0
                  ? `Create Case & Attach (${manualPendingFiles.length})`
                  : "Create Case"}
              </button>
            </div>
          </form>
        </div>
      )}

      <CloudDrivePicker
        isOpen={cloudTargetField !== null}
        onClose={() => setCloudTargetField(null)}
        defaultProvider={cloudDefaultProvider}
        contextLabel={
          cloudTargetField === "case_folder" && activeCase
            ? `Case Folder: ${activeCase.title}`
            : "Clinical Case Sorter"
        }
        supportedAiActions={
          cloudTargetField === "case_folder" ? ["none"] : ["none", "sort_cases"]
        }
        defaultAiAction="none"
        onSelectFile={async (file) => {
          if (cloudTargetField === "case_folder" && activeCase && onAddUpload) {
            const rawText = file.content || file.previewText || "";
            if (file.rawFile) {
              await handleCaseFolderFilesForTarget(activeCase, [file.rawFile]);
            } else {
              onAddUpload({
                courseId: activeCase.courseId || "biomedical",
                kind: "case_notes",
                termPeriod: activeCase.termPeriod || "term1",
                caseId: activeCase.id,
                title: file.title || file.fileName || "Cloud Note",
                content: rawText.slice(0, 24000),
                fileName: file.fileName,
                mimeType: file.mimeType,
                sizeBytes: file.sizeBytes,
                numPages: file.numPages,
                bookmarks: file.bookmarks?.slice(0, 120),
              });
              showToastMessage(`Imported "${file.title}" into ${activeCase.title}!`);
            }
            return;
          }
          const formatted = `=== ${file.fileName || file.title} ===\n${file.content.slice(
            0,
            12000
          )}`;
          if (cloudTargetField === "objectives") {
            setObjectivesText((prev) =>
              [prev.trim(), formatted].filter(Boolean).join("\n\n").slice(0, 22000)
            );
          } else {
            setSlidesText((prev) =>
              [prev.trim(), formatted].filter(Boolean).join("\n\n").slice(0, 22000)
            );
          }
        }}
        onSelectFiles={async (pickedFiles, aiAction) => {
          if (cloudTargetField === "case_folder" && activeCase && onAddUpload) {
            const rawFiles = pickedFiles.map((f) => f.rawFile).filter((rf): rf is File => Boolean(rf));
            if (rawFiles.length > 0) {
              await handleCaseFolderFilesForTarget(activeCase, rawFiles);
            }
            for (const f of pickedFiles) {
              if (!f.rawFile) {
                onAddUpload({
                  courseId: activeCase.courseId || "biomedical",
                  kind: "case_notes",
                  termPeriod: activeCase.termPeriod || "term1",
                  caseId: activeCase.id,
                  title: f.title || f.fileName || "Cloud Note",
                  content: (f.content || f.previewText || "").slice(0, 24000),
                  fileName: f.fileName,
                  mimeType: f.mimeType,
                  sizeBytes: f.sizeBytes,
                  numPages: f.numPages,
                  bookmarks: f.bookmarks?.slice(0, 120),
                });
              }
            }
            if (rawFiles.length === 0) {
              showToastMessage(`Imported ${pickedFiles.length} cloud file(s) into ${activeCase.title}!`);
            }
            return;
          }
          const texts = pickedFiles.map(
            (f) => `=== ${f.fileName || f.title} ===\n${f.content.slice(0, 10000)}`
          );
          const merged = texts.join("\n\n");
          let nextSlides = slidesText;
          let nextObjectives = objectivesText;
          if (cloudTargetField === "objectives") {
            nextObjectives = [objectivesText.trim(), merged]
              .filter(Boolean)
              .join("\n\n")
              .slice(0, 22000);
            setObjectivesText(nextObjectives);
          } else {
            nextSlides = [slidesText.trim(), merged]
              .filter(Boolean)
              .join("\n\n")
              .slice(0, 22000);
            setSlidesText(nextSlides);
          }
          if (aiAction === "sort_cases" && (nextSlides.trim() || nextObjectives.trim())) {
            setSorting(true);
            setSortError(null);
            try {
              const resp = await fetch("/api/ai/sort-cases", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  slidesText: nextSlides,
                  objectivesText: nextObjectives,
                  track,
                  courseId: sorterCourse,
                  termPeriod: sorterTerm,
                  profile,
                }),
              });
              const data = await resp.json();
              if (resp.ok && Array.isArray(data.cases)) {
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
                const formatted: ClinicalCase[] = data.cases.map(
                  (raw: any, idx: number) => ({
                    id: `case-${now}-${idx}`,
                    title: raw.title,
                    blockWeek: raw.blockWeek || "UCT PBL Block",
                    systemTag: validSystems.has(raw.systemTag)
                      ? (raw.systemTag as Exclude<BodySystemId, "all">)
                      : "cardiovascular",
                    courseId: sorterCourse,
                    termPeriod: sorterTerm,
                    priority:
                      raw.priority === "high" ||
                      raw.priority === "medium" ||
                      raw.priority === "standard"
                        ? raw.priority
                        : "high",
                    patientVignette: raw.patientVignette,
                    learningObjectives: (raw.learningObjectives || []).map(
                      (t: string, oi: number) => ({
                        id: `obj-${now}-${idx}-${oi}`,
                        text: t,
                        mastered: false,
                      })
                    ),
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
                  setSelectedCaseId(formatted[0].id);
                }
                if (data.strategySummary) setStrategyBanner(data.strategySummary);
                setSlidesText("");
                setObjectivesText("");
                setShowSorterModal(false);
              }
            } finally {
              setSorting(false);
            }
          }
        }}
      />

      {plannerToast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-40 flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-[var(--bg-elevated)] border border-emerald-500/40 shadow-lg text-xs font-medium text-[var(--text-primary)] animate-fadeIn"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
          <span className="max-w-[280px] truncate">{plannerToast}</span>
          {lastUploadedMcqBankTitle && onOpenMcqBank && activeCase && (
            <button
              type="button"
              onClick={() => {
                onOpenMcqBank(lastUploadedMcqBankTitle, activeCase.courseId);
                setPlannerToast(null);
              }}
              className="px-2 py-1 rounded-lg bg-[var(--color-accent)] text-white text-[11px] font-semibold hover:brightness-110 cursor-pointer shrink-0"
            >
              Practice Q-Bank →
            </button>
          )}
          <button
            type="button"
            onClick={() => setPlannerToast(null)}
            className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};

