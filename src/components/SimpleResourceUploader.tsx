import React, { useMemo, useState } from "react";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cloud,
  FileText,
  FolderArchive,
  FolderKanban,
  GraduationCap,
  HardDrive,
  HelpCircle,
  Link2,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { FileDropzone } from "./FileDropzone";
import {
  extractAnyFile,
  formatBytes,
  saveVaultFilePayload,
  type PageTextChunk,
} from "../utils/fileVault";
import { COURSE_RESOURCE_KINDS, getAllCourses, getAllTerms, getCourseMeta } from "../data/seedData";
import type {
  ClinicalCase,
  CourseId,
  CourseResourceKind,
  ResourceCategory,
  SpecificTermPeriod,
  UserProfile,
} from "../types";

export interface ExtractedSimpleFile {
  localId: string;
  file: File;
  fileName: string;
  title: string;
  mimeType: string;
  sizeBytes: number;
  fullText: string;
  previewText: string;
  pageTexts?: PageTextChunk[];
  numPages?: number;
  bookmarks?: Array<{ title: string; pageNumber: number; depth?: number }>;
  isScannedPdf?: boolean;
  suggestedCategory: ResourceCategory;
  suggestedSubject: string;
  mcqBankDetected?: boolean;
}

export function looksLikeMcqBankFile(fileName: string, text: string): boolean {
  const lowName = fileName.toLowerCase();
  if (/\.(html|htm|json)$/i.test(lowName)) return true;
  if (/(?:^|[\s_-])(mcq|qbank|q-bank|question[\s_-]*bank|questions)(?:$|[\s_.-])/i.test(lowName)) {
    return true;
  }
  const sample = text.slice(0, 4000);
  if (/"options"\s*:\s*\[/i.test(sample) && (/"correctIndex"/i.test(sample) || /"answer"/i.test(sample))) {
    return true;
  }
  const qMatches = sample.match(/(?:^|\n)\s*(?:question|q)\s*#?\d+[.:)\s]/gim);
  const optMatches = sample.match(/(?:^|\n)\s*[A-E][).:\s]\s+\S+/gm);
  return Boolean(qMatches && qMatches.length >= 2 && optMatches && optMatches.length >= 4);
}

export function inferResourceCategoryFromText(
  fileName: string,
  text: string,
  fallback: ResourceCategory = "lecture_notes"
): ResourceCategory {
  const hay = `${fileName}\n${text.slice(0, 1200)}`.toLowerCase();
  if (/past\s*paper|exam\s*paper|mcq|saq|ospe|osce\s*station|202\d.*exam|question\s*paper|formative|assessment\s*\d/i.test(hay)) {
    return "past_paper";
  }
  if (/ashraaf|notes\s*for\s*years|summary\s*notes/i.test(hay)) {
    return "ashraaf_basic_science";
  }
  if (/stg|eml|guideline|protocol|who\s|nice\s|management\s*algorithm/i.test(hay)) {
    return "clinical_guideline";
  }
  if (/learning\s*objective|\blo\b|curriculum|timetable|syllabus/i.test(hay)) {
    return "lecture_notes";
  }
  return fallback;
}

export function inferSubjectTagFromText(fileName: string, text: string): string {
  const hay = `${fileName}\n${text.slice(0, 1500)}`.toLowerCase();
  if (/ihs|public\s*health|health\s*system|epidemiol|biostat/i.test(hay)) return "IHS & Public Health";
  if (/isixhosa|xhosa/i.test(hay)) return "Clinical isiXhosa";
  if (/afrikaans/i.test(hay)) return "Clinical Afrikaans";
  if (/family\s*med|badr|ethics|hpcsa|consultation/i.test(hay)) return "BaDR / Family Med";
  if (/clinical\s*skills|osce|examination/i.test(hay)) return "Clinical Skills";
  if (/pharm|drug|antibiotic|antimicrob|dose/i.test(hay)) return "Pharmacology";
  return "Basic Sciences (Integrated)";
}

export type SimpleMaterialKind = ResourceCategory | "mcq_bank";

interface SimpleResourceUploaderProps {
  title?: string;
  subtitle?: string;
  compact?: boolean;
  defaultCategory?: ResourceCategory;
  defaultSubject?: string;
  acceptImages?: boolean;
  primaryButtonLabel?: string;
  profile?: UserProfile;
  onSaveFiles: (
    files: ExtractedSimpleFile[],
    options: {
      category: ResourceCategory;
      subject: string;
      syncToNotebook: boolean;
      autoSmartTag: boolean;
    }
  ) => Promise<void> | void;
  onSaveMcqBankFiles?: (
    files: ExtractedSimpleFile[],
    manual: { title: string; content: string } | null,
    courseId: CourseId
  ) => Promise<void> | void;
  onSaveManualText?: (entry: {
    title: string;
    content: string;
    category: ResourceCategory;
    subject: string;
  }) => Promise<void> | void;
  onOpenCloudDrive?: () => void;
  onOpenCloudProvider?: (provider: "google_drive" | "onedrive" | "cloud_link") => void;
  extraOptionsSlot?: React.ReactNode;
  secondaryHeaderActions?: React.ReactNode;
}

const SIMPLE_CATEGORY_CHOICES: Array<{ id: SimpleMaterialKind; label: string }> = [
  { id: "lecture_notes", label: "Lecture Notes / Slides" },
  { id: "past_paper", label: "Past Paper" },
  { id: "past_paper_summary", label: "Exam Summary" },
  { id: "mcq_bank", label: "Interactive MCQ Bank (.html / .json / .txt)" },
  { id: "clinical_guideline", label: "Clinical Guideline" },
  { id: "ashraaf_basic_science", label: "Basic Science / Study Pack" },
];

export const SimpleResourceUploader: React.FC<SimpleResourceUploaderProps> = ({
  title = "Add Study Materials",
  subtitle = "Drop PDFs, lecture slides, Word docs, past papers, or MCQ banks (.html/.json/.txt) — automatically organized.",
  compact = false,
  defaultCategory = "lecture_notes",
  defaultSubject = "Basic Sciences (Integrated)",
  primaryButtonLabel = "Save to Library",
  profile,
  onSaveFiles,
  onSaveMcqBankFiles,
  onSaveManualText,
  onOpenCloudDrive,
  onOpenCloudProvider,
  extraOptionsSlot,
  secondaryHeaderActions,
}) => {
  const [extracting, setExtracting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [progressLabel, setProgressLabel] = useState("");
  const [stagedFiles, setStagedFiles] = useState<ExtractedSimpleFile[]>([]);
  const [showPasteBox, setShowPasteBox] = useState(false);
  const [showOptions, setShowOptions] = useState(false);

  const [manualTitle, setManualTitle] = useState("");
  const [manualContent, setManualContent] = useState("");
  const [categoryOverride, setCategoryOverride] = useState<SimpleMaterialKind | "auto">("auto");
  const [subjectOverride, setSubjectOverride] = useState<string>("auto");
  const [mcqCourseId, setMcqCourseId] = useState<CourseId>("biomedical");
  const [syncToNotebook, setSyncToNotebook] = useState(true);
  const [autoSmartTag, setAutoSmartTag] = useState(false);
  const courses = useMemo(() => (profile ? getAllCourses(profile) : []), [profile]);

  const handleFilesSelected = async (files: File[]) => {
    if (files.length === 0) return;
    const existingKeys = new Set(
      stagedFiles.map((sf) => `${sf.fileName.toLowerCase()}::${sf.sizeBytes}`)
    );
    const uniqueFiles: File[] = [];
    let skipped = 0;
    for (const f of files) {
      const sig = `${f.name.toLowerCase()}::${f.size}`;
      if (existingKeys.has(sig)) {
        skipped += 1;
        continue;
      }
      existingKeys.add(sig);
      uniqueFiles.push(f);
    }
    if (uniqueFiles.length === 0) {
      setProgressLabel(
        skipped > 0 ? `Skipped ${skipped} duplicate file${skipped === 1 ? "" : "s"} already queued.` : ""
      );
      window.setTimeout(() => setProgressLabel(""), 2600);
      return;
    }

    setExtracting(true);
    try {
      const next: ExtractedSimpleFile[] = [];
      for (let i = 0; i < uniqueFiles.length; i++) {
        const f = uniqueFiles[i];
        setProgressLabel(
          uniqueFiles.length > 1
            ? `Reading ${f.name} (${i + 1}/${uniqueFiles.length})...`
            : `Reading ${f.name}...`
        );
        const parsed = await extractAnyFile(f, {
          maxPdfPages: 2500,
          onProgress: (done: number, total: number) => {
            setProgressLabel(`Reading ${f.name}: page ${done} of ${total}...`);
          },
        });
        const textSample = parsed.fullText || parsed.previewText || "";
        const suggestedCategory = inferResourceCategoryFromText(
          f.name,
          textSample,
          defaultCategory
        );
        const suggestedSubject = inferSubjectTagFromText(f.name, textSample);
        const mcqBankDetected = Boolean(onSaveMcqBankFiles && looksLikeMcqBankFile(f.name, textSample));

        next.push({
          localId: `sf-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          file: f,
          fileName: f.name,
          title: parsed.title || f.name.replace(/\.[^/.]+$/, ""),
          mimeType: parsed.mimeType,
          sizeBytes: parsed.sizeBytes,
          fullText: parsed.fullText,
          previewText: parsed.previewText,
          pageTexts: parsed.pageTexts,
          numPages: parsed.numPages,
          bookmarks: parsed.bookmarks,
          isScannedPdf: parsed.isScannedPdf,
          suggestedCategory,
          suggestedSubject,
          mcqBankDetected,
        });
      }
      setStagedFiles((prev) => [...prev, ...next]);
    } finally {
      setExtracting(false);
      setProgressLabel(
        skipped > 0 ? `Skipped ${skipped} duplicate file${skipped === 1 ? "" : "s"}.` : ""
      );
      if (skipped > 0) {
        window.setTimeout(() => setProgressLabel(""), 2600);
      }
    }
  };

  const hasMcqStagedOrSelected =
    Boolean(onSaveMcqBankFiles) &&
    (categoryOverride === "mcq_bank" ||
      (categoryOverride === "auto" && stagedFiles.some((sf) => sf.mcqBankDetected)));

  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (saving || extracting) return;
    setSaving(true);
    try {
      if (stagedFiles.length > 0) {
        const mcqFiles = onSaveMcqBankFiles
          ? stagedFiles.filter(
              (sf) =>
                categoryOverride === "mcq_bank" ||
                (categoryOverride === "auto" && sf.mcqBankDetected)
            )
          : [];
        const docFiles = stagedFiles.filter((sf) => !mcqFiles.includes(sf));

        if (mcqFiles.length > 0 && onSaveMcqBankFiles) {
          await onSaveMcqBankFiles(mcqFiles, null, mcqCourseId);
        }
        if (docFiles.length > 0) {
          const resolvedCat: ResourceCategory =
            categoryOverride === "auto" || categoryOverride === "mcq_bank"
              ? docFiles[0].suggestedCategory || defaultCategory
              : categoryOverride;
          await onSaveFiles(docFiles, {
            category: resolvedCat,
            subject:
              subjectOverride === "auto"
                ? docFiles[0].suggestedSubject || defaultSubject
                : subjectOverride,
            syncToNotebook,
            autoSmartTag,
          });
        }
        setStagedFiles([]);
      } else if (showPasteBox && manualContent.trim()) {
        const cleanTitle =
          manualTitle.trim() ||
          manualContent.trim().split("\n")[0].slice(0, 60) ||
          "Pasted Study Note";
        if (categoryOverride === "mcq_bank" && onSaveMcqBankFiles) {
          await onSaveMcqBankFiles([], { title: cleanTitle, content: manualContent.trim() }, mcqCourseId);
        } else if (onSaveManualText) {
          await onSaveManualText({
            title: cleanTitle,
            content: manualContent.trim(),
            category:
              categoryOverride === "auto" || categoryOverride === "mcq_bank"
                ? inferResourceCategoryFromText(cleanTitle, manualContent, defaultCategory)
                : categoryOverride,
            subject:
              subjectOverride === "auto"
                ? inferSubjectTagFromText(cleanTitle, manualContent)
                : subjectOverride,
          });
        }
        setManualTitle("");
        setManualContent("");
        setShowPasteBox(false);
      }
    } finally {
      setSaving(false);
    }
  };

  const canSubmit =
    !extracting &&
    !saving &&
    (stagedFiles.length > 0 || (showPasteBox && manualContent.trim().length > 0));

  return (
    <div className="bg-[var(--bg-surface)] rounded-xl border border-[var(--border-dim)] p-4 sm:p-5 space-y-3.5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="font-display text-sm sm:text-base font-semibold text-[var(--text-primary)]">
            {title}
          </h2>
          {subtitle && (
            <p className="text-xs text-[var(--text-muted)] mt-0.5">{subtitle}</p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onSaveManualText && (
            <button
              type="button"
              onClick={() => setShowPasteBox((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                showPasteBox
                  ? "border-[var(--color-accent)] bg-[var(--color-accent-soft)] text-[var(--color-accent)]"
                  : "border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[var(--color-accent)]"
              }`}
            >
              <Plus className="w-3.5 h-3.5 text-[var(--color-accent)]" />
              <span>{showPasteBox ? "Upload File" : "Paste Notes"}</span>
            </button>
          )}
          {onOpenCloudProvider ? (
            <>
              <button
                type="button"
                onClick={() => onOpenCloudProvider("google_drive")}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-xs font-medium text-[var(--text-primary)] hover:border-[var(--color-accent)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <HardDrive className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                <span>Google Drive</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenCloudProvider("onedrive")}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-xs font-medium text-[var(--text-primary)] hover:border-[#0078D4] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Cloud className="w-3.5 h-3.5 text-[#0078D4]" />
                <span>OneDrive</span>
              </button>
            </>
          ) : (
            onOpenCloudDrive && (
              <button
                type="button"
                onClick={onOpenCloudDrive}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-xs font-medium text-[var(--text-primary)] hover:border-[var(--color-accent)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Cloud className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                <span>Drive / OneDrive</span>
              </button>
            )
          )}
          {secondaryHeaderActions}
        </div>
      </div>

      {!showPasteBox && (
        <FileDropzone
          compact={compact}
          multiple
          isBusy={extracting}
          busyLabel={progressLabel || "Reading files..."}
          title="Drop PDFs, lecture slides, Word docs, or images here — or click to browse"
          onFilesSelected={(files) => void handleFilesSelected(files)}
        />
      )}

      {showPasteBox && (
        <div className="space-y-2.5 p-3 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)]">
          <input
            type="text"
            value={manualTitle}
            onChange={(e) => setManualTitle(e.target.value)}
            placeholder="Title (optional — auto-filled if left blank)"
            className="w-full px-3 py-2 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)] outline-none focus:border-[var(--color-accent)]"
          />
          <textarea
            rows={5}
            value={manualContent}
            onChange={(e) => setManualContent(e.target.value)}
            placeholder="Paste lecture notes, learning objectives, or summaries here..."
            className="w-full px-3 py-2 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)] outline-none focus:border-[var(--color-accent)]"
          />
        </div>
      )}

      {stagedFiles.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span className="font-medium text-[var(--text-primary)]">
              Ready to save ({stagedFiles.length})
            </span>
            <button
              type="button"
              onClick={() => setStagedFiles([])}
              className="text-[11px] hover:text-rose-500 cursor-pointer"
            >
              Clear all
            </button>
          </div>
          <div className="space-y-1.5 max-h-52 overflow-y-auto pr-0.5">
            {stagedFiles.map((sf) => (
              <div
                key={sf.localId}
                className="flex items-center gap-2 px-3 py-2 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-elevated)]"
              >
                <FileText className="w-4 h-4 text-[var(--color-accent)] shrink-0" />
                <div className="flex-1 min-w-0">
                  <input
                    type="text"
                    value={sf.title}
                    onChange={(e) =>
                      setStagedFiles((prev) =>
                        prev.map((item) =>
                          item.localId === sf.localId
                            ? { ...item, title: e.target.value }
                            : item
                        )
                      )
                    }
                    aria-label={`Title for ${sf.fileName}`}
                    className="w-full bg-transparent text-xs font-medium text-[var(--text-primary)] outline-none border-b border-transparent focus:border-[var(--color-accent)]"
                  />
                  <p className="text-[10.5px] text-[var(--text-muted)] tabular-nums truncate">
                    {sf.numPages ? `${sf.numPages} pages · ` : ""}
                    {formatBytes(sf.sizeBytes)} ·{" "}
                    {categoryOverride === "mcq_bank" || (categoryOverride === "auto" && sf.mcqBankDetected)
                      ? "MCQ Q-Bank (Ready to Practice)"
                      : SIMPLE_CATEGORY_CHOICES.find((c) => c.id === sf.suggestedCategory)?.label ||
                        "Lecture Notes"}
                  </p>
                </div>
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                <button
                  type="button"
                  onClick={() =>
                    setStagedFiles((prev) =>
                      prev.filter((item) => item.localId !== sf.localId)
                    )
                  }
                  aria-label={`Remove ${sf.fileName}`}
                  className="p-1 rounded text-[var(--text-muted)] hover:text-rose-500 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
          {hasMcqStagedOrSelected && courses.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg border border-[var(--color-accent)]/35 bg-[var(--color-accent-soft)] text-xs">
              <span className="font-medium text-[var(--color-accent)]">
                MCQ Bank detected — link to course for Practice Q-Bank:
              </span>
              <select
                aria-label="Course for imported MCQ bank"
                value={mcqCourseId}
                onChange={(e) => setMcqCourseId(e.target.value as CourseId)}
                className="px-2 py-1 rounded-md border border-[var(--border-dim)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)]"
              >
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.shortTitle}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <button
          type="button"
          onClick={() => setShowOptions((v) => !v)}
          className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
        >
          {showOptions ? (
            <ChevronUp className="w-3.5 h-3.5" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5" />
          )}
          <span>Material type &amp; sync options</span>
        </button>

        {canSubmit && (
          <button
            type="button"
            disabled={!canSubmit}
            onClick={() => void handleSave()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--color-accent)] text-white text-xs font-semibold hover:brightness-110 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {saving ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Upload className="w-3.5 h-3.5" />
            )}
            <span>
              {saving
                ? "Saving..."
                : stagedFiles.length > 1
                ? `${primaryButtonLabel} (${stagedFiles.length})`
                : hasMcqStagedOrSelected && categoryOverride === "mcq_bank"
                ? "Import MCQ Bank"
                : primaryButtonLabel}
            </span>
          </button>
        )}
      </div>

      {showOptions && (
        <div className="p-3 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] space-y-2.5 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[10.5px] font-medium text-[var(--text-muted)] mb-1">
                Material Type
              </label>
              <select
                value={categoryOverride}
                onChange={(e) =>
                  setCategoryOverride(e.target.value as SimpleMaterialKind | "auto")
                }
                className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)]"
              >
                <option value="auto">Auto-detect from file</option>
                {SIMPLE_CATEGORY_CHOICES.filter(
                  (c) => c.id !== "mcq_bank" || Boolean(onSaveMcqBankFiles)
                ).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10.5px] font-medium text-[var(--text-muted)] mb-1">
                Course / Block Tag (Optional)
              </label>
              <input
                type="text"
                value={subjectOverride === "auto" ? "" : subjectOverride}
                onChange={(e) =>
                  setSubjectOverride(e.target.value.trim() ? e.target.value : "auto")
                }
                placeholder="e.g., Sem 5, IHS, Case 14 (optional)"
                className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-1">
            <label className="inline-flex items-center gap-1.5 text-[11px] text-[var(--text-primary)] cursor-pointer">
              <input
                type="checkbox"
                checked={syncToNotebook}
                onChange={(e) => setSyncToNotebook(e.target.checked)}
                className="accent-[var(--color-accent)]"
              />
              <span>Also use in Study Chat</span>
            </label>
            <label className="inline-flex items-center gap-1.5 text-[11px] text-[var(--text-primary)] cursor-pointer">
              <input
                type="checkbox"
                checked={autoSmartTag}
                onChange={(e) => setAutoSmartTag(e.target.checked)}
                className="accent-[var(--color-accent)]"
              />
              <span>AI Smart Tag &amp; auto-summary (uses AI)</span>
            </label>
          </div>
          {extraOptionsSlot}
        </div>
      )}
    </div>
  );
};

export interface QuickUploadCloudContext {
  destination: "course" | "cases" | "mcq" | "library";
  courseId: CourseId;
  termPeriod: SpecificTermPeriod;
  kind: CourseResourceKind;
  caseId?: string;
  newCaseTitle?: string;
  blockWeek?: string;
}

interface QuickUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  profile: UserProfile;
  cases?: ClinicalCase[];
  onSaveToResourcesAndNotebook: (
    files: ExtractedSimpleFile[],
    manual: { title: string; content: string } | null
  ) => Promise<void>;
  onSaveToCourse: (
    courseId: CourseId,
    termPeriod: SpecificTermPeriod,
    kind: CourseResourceKind,
    files: ExtractedSimpleFile[],
    manual: { title: string; content: string } | null,
    options?: { caseId?: string; newCaseTitle?: string; blockWeek?: string }
  ) => Promise<void>;
  onBuildCasesFromText: (
    combinedText: string,
    courseId: CourseId | "biomedical",
    termPeriod: SpecificTermPeriod
  ) => Promise<void>;
  onSaveMcqBank?: (
    courseId: CourseId,
    termPeriod: SpecificTermPeriod,
    files: ExtractedSimpleFile[],
    manual: { title: string; content: string } | null
  ) => Promise<void> | void;
  onOpenCloudProvider?: (
    provider: "google_drive" | "onedrive" | "cloud_link",
    context: QuickUploadCloudContext
  ) => void;
}

export const QuickUploadModal: React.FC<QuickUploadModalProps> = ({
  isOpen,
  onClose,
  profile,
  cases = [],
  onSaveToResourcesAndNotebook,
  onSaveToCourse,
  onBuildCasesFromText,
  onSaveMcqBank,
  onOpenCloudProvider,
}) => {
  const [destination, setDestination] = useState<"course" | "cases" | "mcq" | "library">("course");
  const [courseId, setCourseId] = useState<CourseId>("biomedical");
  const [termPeriod, setTermPeriod] = useState<string>("Sem 5");
  const [kind, setKind] = useState<CourseResourceKind>("lecture_notes");
  const [selectedCaseId, setSelectedCaseId] = useState<string>("");
  const [newCaseTitle, setNewCaseTitle] = useState<string>("");
  const [newCaseBlockWeek, setNewCaseBlockWeek] = useState<string>("Week 1");

  const [staged, setStaged] = useState<ExtractedSimpleFile[]>([]);
  const [pasteMode, setPasteMode] = useState(false);
  const [pasteTitle, setPasteTitle] = useState("");
  const [pasteContent, setPasteContent] = useState("");
  const [extracting, setExtracting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");

  const courses = useMemo(() => getAllCourses(profile), [profile]);
  const terms = useMemo(() => getAllTerms(profile), [profile]);

  const casesForSelectedCourse = useMemo(
    () =>
      cases.filter((c) => !c.courseId || c.courseId === courseId),
    [cases, courseId]
  );

  if (!isOpen) return null;

  const handleFiles = async (files: File[]) => {
    if (!files.length) return;
    const existingKeys = new Set(
      staged.map((sf) => `${sf.fileName.toLowerCase()}::${sf.sizeBytes}`)
    );
    const uniqueFiles: File[] = [];
    for (const f of files) {
      const sig = `${f.name.toLowerCase()}::${f.size}`;
      if (existingKeys.has(sig)) continue;
      existingKeys.add(sig);
      uniqueFiles.push(f);
    }
    if (uniqueFiles.length === 0) {
      setStatusMsg("Skipped duplicate file(s) already staged.");
      window.setTimeout(() => setStatusMsg(""), 2400);
      return;
    }

    setExtracting(true);
    try {
      const parsedList: ExtractedSimpleFile[] = [];
      for (let i = 0; i < uniqueFiles.length; i++) {
        const f = uniqueFiles[i];
        setStatusMsg(`Reading ${f.name}...`);
        const parsed = await extractAnyFile(f, {
          maxPdfPages: 2500,
          onProgress: (d: number, t: number) =>
            setStatusMsg(`Reading ${f.name}: ${d}/${t} pages...`),
        });
        const textSample = parsed.fullText || parsed.previewText || "";
        const mcqBankDetected = Boolean(onSaveMcqBank && looksLikeMcqBankFile(f.name, textSample));
        parsedList.push({
          localId: `qu-${Date.now()}-${i}`,
          file: f,
          fileName: f.name,
          title: parsed.title || f.name.replace(/\.[^/.]+$/, ""),
          mimeType: parsed.mimeType,
          sizeBytes: parsed.sizeBytes,
          fullText: parsed.fullText,
          previewText: parsed.previewText,
          pageTexts: parsed.pageTexts,
          numPages: parsed.numPages,
          bookmarks: parsed.bookmarks,
          isScannedPdf: parsed.isScannedPdf,
          suggestedCategory: inferResourceCategoryFromText(f.name, textSample),
          suggestedSubject: getCourseMeta(courseId, profile).shortTitle,
          mcqBankDetected,
        });
      }
      setStaged((prev) => [...prev, ...parsedList]);
      if (parsedList.some((p) => p.mcqBankDetected) && destination === "course" && kind !== "mcq_bank") {
        setKind("mcq_bank");
      }
    } finally {
      setExtracting(false);
      setStatusMsg("");
    }
  };

  const handleComplete = async () => {
    if (submitting || extracting) return;
    const manualPayload =
      pasteMode && pasteContent.trim()
        ? {
            title:
              pasteTitle.trim() ||
              pasteContent.trim().split("\n")[0].slice(0, 60) ||
              "Study Note",
            content: pasteContent.trim(),
          }
        : null;

    if (staged.length === 0 && !manualPayload) return;

    setSubmitting(true);
    try {
      const cleanTerm = termPeriod.trim() || "Sem 5";
      if (destination === "library") {
        await onSaveToResourcesAndNotebook(staged, manualPayload);
      } else if (destination === "course") {
        await onSaveToCourse(courseId, cleanTerm, kind, staged, manualPayload, {
          caseId:
            selectedCaseId && selectedCaseId !== "__new__"
              ? selectedCaseId
              : undefined,
          newCaseTitle:
            selectedCaseId === "__new__" && newCaseTitle.trim()
              ? newCaseTitle.trim()
              : undefined,
          blockWeek: newCaseBlockWeek.trim() || "Week 1",
        });
      } else if (destination === "mcq" && onSaveMcqBank) {
        await onSaveMcqBank(courseId, cleanTerm, staged, manualPayload);
      } else {
        const combined = [
          ...staged.map((s) => `=== ${s.title} ===\n${s.fullText || s.previewText}`),
          manualPayload ? `${manualPayload.title}\n${manualPayload.content}` : "",
        ]
          .filter(Boolean)
          .join("\n\n")
          .slice(0, 24000);
        await onBuildCasesFromText(combined, courseId, cleanTerm);
      }
      setStaged([]);
      setPasteTitle("");
      setPasteContent("");
      setPasteMode(false);
      setSelectedCaseId("");
      setNewCaseTitle("");
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const readyToSave =
    !extracting &&
    !submitting &&
    (staged.length > 0 || (pasteMode && pasteContent.trim().length > 0)) &&
    (destination !== "course" ||
      selectedCaseId !== "__new__" ||
      newCaseTitle.trim().length > 0);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-2xl border border-[var(--border-bright)] bg-[var(--bg-surface)] p-5 space-y-4 shadow-2xl max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-semibold text-[var(--text-primary)]">
              Upload Study Materials
            </h3>
            <p className="text-xs text-[var(--text-muted)]">
              Add lectures, LOs, case notes, past papers, or MCQ banks to any course, block, or case folder.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close upload modal"
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Step 1: Pick Destination */}
        <div className="space-y-2">
          <span className="text-xs font-semibold text-[var(--text-primary)] block">
            1. Choose where this goes
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {(
              [
                {
                  id: "course",
                  label: "Course / Block / Case",
                  icon: GraduationCap,
                },
                {
                  id: "cases",
                  label: "Extract Cases & LOs",
                  icon: FolderKanban,
                },
                ...(onSaveMcqBank
                  ? [
                      {
                        id: "mcq",
                        label: "Import MCQ Bank",
                        icon: HelpCircle,
                      } as const,
                    ]
                  : []),
                {
                  id: "library",
                  label: "General Library",
                  icon: FolderArchive,
                },
              ] as const
            ).map((opt) => {
              const Icon = opt.icon;
              const active = destination === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDestination(opt.id)}
                  className={`flex flex-col items-center justify-center gap-1 p-2.5 rounded-xl border text-center transition-colors cursor-pointer ${
                    active
                      ? "border-[var(--color-accent)] bg-[var(--color-accent-soft)] text-[var(--color-accent)]"
                      : "border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="text-[11px] font-medium leading-tight">
                    {opt.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Step 2: Course, Block & Case Folder Selection (No Body Systems!) */}
        {destination !== "library" && (
          <div className="p-3 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="text-[10.5px] font-medium text-[var(--text-muted)] block mb-1">
                  Course
                </label>
                <select
                  value={courseId}
                  onChange={(e) => {
                    setCourseId(e.target.value as CourseId);
                    setSelectedCaseId("");
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)]"
                >
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.shortTitle}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[10.5px] font-medium text-[var(--text-muted)] block mb-1">
                  Block / Semester
                </label>
                <input
                  type="text"
                  list="quick-upload-terms"
                  value={termPeriod}
                  onChange={(e) => setTermPeriod(e.target.value)}
                  placeholder="e.g. Sem 5, Block 2..."
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)]"
                />
                <datalist id="quick-upload-terms">
                  {terms.map((t) => (
                    <option key={t.id} value={t.short} />
                  ))}
                  <option value="Block 1" />
                  <option value="Block 2" />
                  <option value="Block 3" />
                </datalist>
              </div>
            </div>

            {destination === "course" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="text-[10.5px] font-medium text-[var(--text-muted)] block mb-1">
                    Material Type
                  </label>
                  <select
                    value={kind}
                    onChange={(e) => setKind(e.target.value as CourseResourceKind)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)]"
                  >
                    {COURSE_RESOURCE_KINDS.map((k) => (
                      <option key={k.id} value={k.id}>
                        {k.short}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[10.5px] font-medium text-[var(--text-muted)] block mb-1">
                    Save Into Case Folder
                  </label>
                  <select
                    value={selectedCaseId}
                    onChange={(e) => setSelectedCaseId(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)]"
                  >
                    <option value="">General Course Notes (No specific case)</option>
                    <option value="__new__">+ Create New Case Folder...</option>
                    {casesForSelectedCourse.length > 0 && (
                      <optgroup label={`${getCourseMeta(courseId, profile).shortTitle} Cases`}>
                        {casesForSelectedCourse.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.title}
                          </option>
                        ))}
                      </optgroup>
                    )}
                    {cases.some((c) => c.courseId && c.courseId !== courseId) && (
                      <optgroup label="Other Courses">
                        {cases
                          .filter((c) => c.courseId && c.courseId !== courseId)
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
            )}

            {destination === "course" && selectedCaseId === "__new__" && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                <input
                  type="text"
                  autoFocus
                  value={newCaseTitle}
                  onChange={(e) => setNewCaseTitle(e.target.value)}
                  placeholder="Case name (e.g., Case 15: Leukaemia)"
                  className="sm:col-span-2 px-2.5 py-1.5 rounded-lg border border-[var(--color-accent)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)]"
                />
                <input
                  type="text"
                  value={newCaseBlockWeek}
                  onChange={(e) => setNewCaseBlockWeek(e.target.value)}
                  placeholder="Week / Block (e.g. Week 2)"
                  className="px-2.5 py-1.5 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)]"
                />
              </div>
            )}

            {destination === "mcq" && (
              <p className="text-[11px] text-[var(--text-muted)]">
                Drop exported <code>.html</code>, <code>.txt</code>, <code>.json</code>, or <code>.md</code> MCQ files. The Q-Bank saves directly under <strong>{getCourseMeta(courseId, profile).shortTitle}</strong> AND in <strong>Exams &amp; Quizzes</strong>.
              </p>
            )}
          </div>
        )}

        {/* Step 3: Cloud Connectors, Drop or Paste */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[var(--text-primary)]">
              2. Connect Drive / OneDrive, drop files, or paste
            </span>
            <button
              type="button"
              onClick={() => setPasteMode((v) => !v)}
              className="text-xs font-medium text-[var(--color-accent)] hover:underline cursor-pointer shrink-0"
            >
              {pasteMode ? "Upload files instead" : "Paste text instead"}
            </button>
          </div>

          {onOpenCloudProvider && !pasteMode && (
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => {
                  onOpenCloudProvider("google_drive", {
                    destination,
                    courseId,
                    termPeriod: termPeriod.trim() || "Sem 5",
                    kind,
                    caseId: selectedCaseId && selectedCaseId !== "__new__" ? selectedCaseId : undefined,
                    newCaseTitle: selectedCaseId === "__new__" && newCaseTitle.trim() ? newCaseTitle.trim() : undefined,
                    blockWeek: newCaseBlockWeek.trim() || "Week 1",
                  });
                }}
                className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] hover:border-[var(--color-accent)] text-xs font-semibold text-[var(--text-primary)] transition-colors cursor-pointer"
              >
                <HardDrive className="w-3.5 h-3.5 text-[var(--color-accent)] shrink-0" />
                <span className="truncate">Google Drive</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onOpenCloudProvider("onedrive", {
                    destination,
                    courseId,
                    termPeriod: termPeriod.trim() || "Sem 5",
                    kind,
                    caseId: selectedCaseId && selectedCaseId !== "__new__" ? selectedCaseId : undefined,
                    newCaseTitle: selectedCaseId === "__new__" && newCaseTitle.trim() ? newCaseTitle.trim() : undefined,
                    blockWeek: newCaseBlockWeek.trim() || "Week 1",
                  });
                }}
                className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] hover:border-[#0078D4] text-xs font-semibold text-[var(--text-primary)] transition-colors cursor-pointer"
              >
                <Cloud className="w-3.5 h-3.5 text-[#0078D4] shrink-0" />
                <span className="truncate">OneDrive</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onOpenCloudProvider("cloud_link", {
                    destination,
                    courseId,
                    termPeriod: termPeriod.trim() || "Sem 5",
                    kind,
                    caseId: selectedCaseId && selectedCaseId !== "__new__" ? selectedCaseId : undefined,
                    newCaseTitle: selectedCaseId === "__new__" && newCaseTitle.trim() ? newCaseTitle.trim() : undefined,
                    blockWeek: newCaseBlockWeek.trim() || "Week 1",
                  });
                }}
                className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] hover:border-[var(--color-accent)] text-xs font-semibold text-[var(--text-primary)] transition-colors cursor-pointer"
              >
                <Link2 className="w-3.5 h-3.5 text-[var(--color-accent)] shrink-0" />
                <span className="truncate">Share Link</span>
              </button>
            </div>
          )}

          {!pasteMode ? (
            <FileDropzone
              compact
              multiple
              accept={
                destination === "mcq"
                  ? ".html,.htm,.txt,.json,.md"
                  : undefined
              }
              isBusy={extracting}
              busyLabel={statusMsg || "Reading files..."}
              title={
                destination === "mcq"
                  ? "Drop HTML, JSON, TXT, or Markdown MCQ bank files here"
                  : "Drop PDF, DOCX, PPTX, TXT, or Image files here"
              }
              onFilesSelected={(files) => void handleFiles(files)}
            />
          ) : (
            <div className="space-y-2">
              <input
                type="text"
                value={pasteTitle}
                onChange={(e) => setPasteTitle(e.target.value)}
                placeholder={
                  destination === "mcq"
                    ? "Q-Bank name (e.g., Sem 5 Neurology MCQs)"
                    : "Note title (optional)"
                }
                className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-xs text-[var(--text-primary)] outline-none focus:border-[var(--color-accent)]"
              />
              <textarea
                rows={4}
                value={pasteContent}
                onChange={(e) => setPasteContent(e.target.value)}
                placeholder={
                  destination === "mcq"
                    ? "Paste formatted MCQs (Question 1..., A., B., C., Answer: A)..."
                    : "Paste slides, LOs, or study summary..."
                }
                className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-xs text-[var(--text-primary)] outline-none focus:border-[var(--color-accent)]"
              />
            </div>
          )}

          {staged.length > 0 && (
            <div className="space-y-1.5">
              {onSaveMcqBank &&
                destination !== "mcq" &&
                !(destination === "course" && kind === "mcq_bank") &&
                staged.some((item) => item.mcqBankDetected) && (
                  <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg border border-[var(--color-accent)]/40 bg-[var(--color-accent-soft)] text-[11px]">
                    <span className="font-medium text-[var(--color-accent)]">
                      MCQ Bank file detected — import straight into Practice Q-Bank?
                    </span>
                    <button
                      type="button"
                      onClick={() => setDestination("mcq")}
                      className="px-2 py-0.5 rounded-md bg-[var(--color-accent)] text-white font-semibold hover:brightness-110 cursor-pointer"
                    >
                      Switch to Import MCQ Bank
                    </button>
                  </div>
                )}
              <div className="space-y-1 max-h-36 overflow-y-auto">
                {staged.map((item) => (
                  <div
                    key={item.localId}
                    className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-xs"
                  >
                    <span className="truncate font-medium text-[var(--text-primary)]">
                      {item.title}
                    </span>
                    <div className="flex items-center gap-2 shrink-0 text-[11px] text-[var(--text-muted)] tabular-nums">
                      <span>{item.numPages ? `${item.numPages}p` : formatBytes(item.sizeBytes)}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setStaged((p) => p.filter((x) => x.localId !== item.localId))
                        }
                        className="text-[var(--text-muted)] hover:text-rose-500 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 pt-1 border-t border-[var(--border-dim)]">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-lg text-xs font-medium text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!readyToSave}
            onClick={() => void handleComplete()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--color-accent)] text-white text-xs font-semibold hover:brightness-110 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {submitting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : destination === "cases" ? (
              <Sparkles className="w-3.5 h-3.5" />
            ) : (
              <Upload className="w-3.5 h-3.5" />
            )}
            <span>
              {submitting
                ? destination === "cases"
                  ? "Building Cases..."
                  : destination === "mcq"
                  ? "Importing..."
                  : "Saving..."
                : destination === "cases"
                ? "Extract Cases"
                : destination === "mcq"
                ? "Import MCQ Bank"
                : "Save Materials"}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};

export { saveVaultFilePayload };
