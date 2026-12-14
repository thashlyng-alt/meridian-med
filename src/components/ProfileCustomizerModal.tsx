import React, { useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  CheckSquare,
  Download,
  FolderKanban,
  Layout,
  Palette,
  Plus,
  Sparkles,
  Square,
  Star,
  Trash2,
  Upload,
  User,
  X,
} from "lucide-react";
import type {
  CourseId,
  CustomQuickPrompt,
  ExamTrack,
  NotebookLayoutMode,
  TutorPersona,
  UserProfile,
  WorkspaceView,
} from "../types";
import {
  COURSE_META,
  DEFAULT_USER_PROFILE,
  PERSONA_META,
  WORKSPACE_PRESETS,
  getAllCourses,
  getAllTerms,
  getCourseMeta,
} from "../data/seedData";

interface ProfileCustomizerModalProps {
  profile: UserProfile;
  track?: ExamTrack;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onOpenThemes?: () => void;
  onUpdateProfile: (next: UserProfile) => void;
  onUpdateTrack?: (next: ExamTrack) => void;
  onExportWorkspace: () => void;
  onImportWorkspace: (jsonText: string) => void;
  onClose: () => void;
}

const ALL_VIEW_OPTIONS: Array<{ id: WorkspaceView; label: string }> = [
  { id: "notebook", label: "Study Notebook" },
  { id: "anatomy", label: "3D Anatomy Atlas" },
  { id: "cases", label: "Cases & LOs" },
  { id: "recall", label: "Active Recall Flashcards" },
  { id: "study_lab", label: "Study Lab & Timed Exam" },
  { id: "planner", label: "Planner & Tasks" },
  { id: "courses", label: "Main Courses (IHS & BaDR)" },
  { id: "resources_vault", label: "Resources Vault & Past Papers" },
  { id: "diagnostics_lab", label: "Diagnostics & Imaging Lab" },
  { id: "osce_sim", label: "OSCE Simulator" },
  { id: "ward_log", label: "WardLog & Competencies" },
  { id: "pathway_canvas", label: "Interactive Pathway Canvas" },
  { id: "arcade", label: "MedArcade & De-Stress" },
  { id: "offline_backup", label: "Offline & Backup Hub" },
  { id: "biochem_pathways", label: "Biochemistry & Metabolism" },
  { id: "histology_atlas", label: "Histology & Pathology Slides" },
  { id: "physiology_autonomics", label: "Physiology & Autonomics" },
  { id: "medical_genetics", label: "Medical Genetics & Chromosomes" },
  { id: "immunology_lab", label: "Immunology & Hypersensitivity Lab" },
  { id: "renal_physiology", label: "Renal Physiology & Diuretics" },
  { id: "antimicrobial_guide", label: "Antimicrobial Compass" },
  { id: "neuro_localizer", label: "Neurology Localizer" },
  { id: "toxicology_antidotes", label: "Toxicology & Antidotes" },
  { id: "abg_wizard", label: "ABG & Acid-Base Wizard" },
  { id: "ward_lexicon", label: "Ward Acronyms Lexicon" },
  { id: "pharmacology_matrix", label: "Pharmacology Matrix" },
  { id: "ecg_lab", label: "ECG Rhythm Lab" },
  { id: "radiology_pacs", label: "Radiology PACS Viewer" },
  { id: "pediatric_pals", label: "Pediatrics & PALS Toolkit" },
  { id: "obgyn_ctg", label: "Obstetrics & CTG Lab" },
  { id: "surgical_masterclass", label: "Surgical Masterclass" },
  { id: "atls_resus", label: "ATLS Trauma Resus" },
  { id: "ai_vignettes", label: "AI Clinical Vignettes" },
  { id: "mastery_analytics", label: "Mastery Analytics" },
  { id: "podcast_mode", label: "Ward Podcast Audio" },
  { id: "peer_discussion", label: "Peer Case Board" },
];


const NOTEBOOK_LAYOUT_OPTIONS: Array<{
  id: NotebookLayoutMode;
  label: string;
  hint: string;
}> = [
  { id: "three_pane", label: "3-Pane Studio", hint: "Sources | Buddy | Studio" },
  { id: "sources_chat", label: "Notes + Buddy", hint: "Sources | Buddy (wider)" },
  { id: "chat_studio", label: "Buddy + Studio", hint: "Buddy | Studio (wider)" },
  { id: "focus_chat", label: "Focus Reader", hint: "Full-width Study Buddy" },
  { id: "swapped_studio", label: "Studio Left", hint: "Studio | Buddy | Sources" },
];

export const ProfileCustomizerModal: React.FC<ProfileCustomizerModalProps> = ({
  profile,
  darkMode,
  onToggleDarkMode,
  onOpenThemes,
  onUpdateProfile,
  onUpdateTrack,
  onExportWorkspace,
  onImportWorkspace,
  onClose,
}) => {
  const [tab, setTab] = useState<"profile" | "layout" | "customize" | "courses_terms">("layout");
  const [draft, setDraft] = useState<UserProfile>({
    ...DEFAULT_USER_PROFILE,
    ...profile,
    courseOrder:
      profile.courseOrder && profile.courseOrder.length > 0
        ? profile.courseOrder
        : DEFAULT_USER_PROFILE.courseOrder,
    defaultView: profile.defaultView || "notebook",
    notebookLayout: profile.notebookLayout || "three_pane",
    activeWorkspacePreset: profile.activeWorkspacePreset || "custom",
  });
  const [newPromptLabel, setNewPromptLabel] = useState("");
  const [newPromptBody, setNewPromptBody] = useState("");
  const [importFeedback, setImportFeedback] = useState<string | null>(null);
  const importInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // Custom courses & terms state
  const [newCourseTitle, setNewCourseTitle] = useState("");
  const [newCourseShort, setNewCourseShort] = useState("");
  const [newCourseSubtitle, setNewCourseSubtitle] = useState("");
  const [newCourseCode, setNewCourseCode] = useState("");

  const [newTermId, setNewTermId] = useState("");
  const [newTermShort, setNewTermShort] = useState("");
  const [newTermLabel, setNewTermLabel] = useState("");

  const orderedAllViews: Array<{ id: WorkspaceView; label: string }> = [
    ...draft.visibleViews
      .map((id) => ALL_VIEW_OPTIONS.find((v) => v.id === id))
      .filter((v): v is { id: WorkspaceView; label: string } => Boolean(v)),
    ...ALL_VIEW_OPTIONS.filter((v) => !draft.visibleViews.includes(v.id)),
  ];

  const allAvailableCourses = getAllCourses(draft).map((c) => c.id);
  const currentCourseOrder: CourseId[] =
    draft.courseOrder && draft.courseOrder.length > 0
      ? Array.from(new Set([...draft.courseOrder, ...allAvailableCourses]))
      : allAvailableCourses;

  const handleAddCustomCourse = () => {
    if (!newCourseTitle.trim() || !newCourseShort.trim()) return;
    const id = `custom_course_${Date.now()}`;
    const newCourse = {
      id,
      title: newCourseTitle.trim(),
      shortTitle: newCourseShort.trim(),
      subtitle: newCourseSubtitle.trim() || "Custom degree course",
      code: newCourseCode.trim() || "CUSTOM",
    };
    const nextCustom = [...(draft.customCourses || []), newCourse];
    const nextOrder = [...currentCourseOrder, id];
    setDraft({
      ...draft,
      customCourses: nextCustom,
      courseOrder: nextOrder,
      activeWorkspacePreset: "custom",
    });
    setNewCourseTitle("");
    setNewCourseShort("");
    setNewCourseSubtitle("");
    setNewCourseCode("");
  };

  const handleDeleteCustomCourse = (id: string) => {
    const nextCustom = (draft.customCourses || []).filter((c) => c.id !== id);
    const nextOrder = currentCourseOrder.filter((cid) => cid !== id);
    setDraft({
      ...draft,
      customCourses: nextCustom,
      courseOrder: nextOrder,
      activeWorkspacePreset: "custom",
    });
  };

  const handleAddCustomTerm = () => {
    if (!newTermId.trim() || !newTermShort.trim() || !newTermLabel.trim()) return;
    const termKey = newTermId.trim().toLowerCase().replace(/\s+/g, "_");
    const newTerm = {
      id: termKey,
      short: newTermShort.trim(),
      label: newTermLabel.trim(),
    };
    const nextTerms = [...(draft.customTerms || []), newTerm];
    setDraft({
      ...draft,
      customTerms: nextTerms,
    });
    setNewTermId("");
    setNewTermShort("");
    setNewTermLabel("");
  };

  const handleDeleteCustomTerm = (id: string) => {
    const nextTerms = (draft.customTerms || []).filter((t) => t.id !== id);
    setDraft({
      ...draft,
      customTerms: nextTerms,
    });
  };

  const handleApplyPreset = (presetId: (typeof WORKSPACE_PRESETS)[number]["id"]) => {
    const preset = WORKSPACE_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setDraft((prev) => ({
      ...prev,
      activeWorkspacePreset: preset.id,
      visibleViews: [...preset.visibleViews],
      defaultView: preset.defaultView,
      courseOrder: [...preset.courseOrder],
      tutorPersona: preset.tutorPersona,
    }));
    onUpdateTrack?.(preset.track);
  };

  const handleToggleView = (viewId: WorkspaceView) => {
    const exists = draft.visibleViews.includes(viewId);
    if (exists && draft.visibleViews.length <= 2) return;
    const nextViews = exists
      ? draft.visibleViews.filter((v) => v !== viewId)
      : [...draft.visibleViews, viewId];
    const nextDefault =
      draft.defaultView === viewId && exists ? nextViews[0] : draft.defaultView;
    setDraft({
      ...draft,
      activeWorkspacePreset: "custom",
      visibleViews: nextViews,
      defaultView: nextDefault,
    });
  };

  const handleMoveView = (viewId: WorkspaceView, dir: "up" | "down") => {
    const idx = draft.visibleViews.indexOf(viewId);
    if (idx === -1) return;
    const swapIdx = dir === "up" ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= draft.visibleViews.length) return;
    const copy = [...draft.visibleViews];
    [copy[idx], copy[swapIdx]] = [copy[swapIdx], copy[idx]];
    setDraft({
      ...draft,
      activeWorkspacePreset: "custom",
      visibleViews: copy,
    });
  };

  const handleMoveCourse = (cid: CourseId, dir: "up" | "down") => {
    const idx = currentCourseOrder.indexOf(cid);
    if (idx === -1) return;
    const swapIdx = dir === "up" ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= currentCourseOrder.length) return;
    const copy = [...currentCourseOrder];
    [copy[idx], copy[swapIdx]] = [copy[swapIdx], copy[idx]];
    setDraft({
      ...draft,
      activeWorkspacePreset: "custom",
      courseOrder: copy,
    });
  };

  const handleAddQuickPrompt = () => {
    if (!newPromptLabel.trim() || !newPromptBody.trim()) return;
    const item: CustomQuickPrompt = {
      id: `qp-${Date.now()}`,
      label: newPromptLabel.trim(),
      prompt: newPromptBody.trim(),
    };
    setDraft({
      ...draft,
      quickPrompts: [...draft.quickPrompts, item],
    });
    setNewPromptLabel("");
    setNewPromptBody("");
  };

  const handleImportPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        onImportWorkspace(String(reader.result || ""));
        setImportFeedback("Workspace backup restored!");
      } catch {
        setImportFeedback("Invalid backup JSON file.");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateProfile({
      ...draft,
      preferredName: draft.preferredName.trim() || "Student",
      institution: draft.institution.trim() || "University of Cape Town (UCT)",
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-2 sm:p-4">
      <form
        onSubmit={handleSave}
        className="w-full max-w-2xl max-h-[92dvh] sm:max-h-[90vh] flex flex-col rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="shrink-0 px-4 sm:px-6 py-3.5 sm:py-4 border-b border-[var(--border-dim)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <User className="w-5 h-5 text-[var(--color-accent)] shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-semibold truncate">
                Personalize Your Meridian Med
              </h2>
              <p className="text-xs text-[var(--text-muted)] line-clamp-2 sm:line-clamp-none">
                Switch course layouts, rearrange tabs &amp; courses, and customize your AI study partner
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-[var(--bg-elevated)] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Sub-Tabs */}
        <div className="shrink-0 px-4 sm:px-6 pt-2.5 flex items-center gap-2 sm:gap-3 border-b border-[var(--border-dim)] overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => setTab("layout")}
            className={`shrink-0 pb-2.5 px-2 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
              tab === "layout"
                ? "border-[var(--color-accent)] text-[var(--color-accent)]"
                : "border-transparent text-[var(--text-muted)]"
            }`}
          >
            <span className="inline-flex items-center gap-1.5">
              <Layout className="w-3.5 h-3.5" />
              Course Modes &amp; Layout
            </span>
          </button>
          <button
            type="button"
            onClick={() => setTab("profile")}
            className={`shrink-0 pb-2.5 px-2 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
              tab === "profile"
                ? "border-[var(--color-accent)] text-[var(--color-accent)]"
                : "border-transparent text-[var(--text-muted)]"
            }`}
          >
            <span className="inline-flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              Profile &amp; AI Persona
            </span>
          </button>
          <button
            type="button"
            onClick={() => setTab("customize")}
            className={`shrink-0 pb-2.5 px-2 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
              tab === "customize"
                ? "border-[var(--color-accent)] text-[var(--color-accent)]"
                : "border-transparent text-[var(--text-muted)]"
            }`}
          >
            <span className="inline-flex items-center gap-1.5">
              <Palette className="w-3.5 h-3.5" />
              Theme, Prompts &amp; Backup
            </span>
          </button>
          <button
            type="button"
            onClick={() => setTab("courses_terms")}
            className={`shrink-0 pb-2.5 px-2 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
              tab === "courses_terms"
                ? "border-[var(--color-accent)] text-[var(--color-accent)]"
                : "border-transparent text-[var(--text-muted)]"
            }`}
          >
            <span className="inline-flex items-center gap-1.5">
              <FolderKanban className="w-3.5 h-3.5" />
              Custom Courses &amp; Semesters
            </span>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 space-y-5">
          {tab === "layout" ? (
            <>
              {/* 1-Click Course / Block Workspace Presets */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-xs font-semibold">
                    1-Click Course / Block Workspace Mode
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setDraft((prev) => ({
                        ...prev,
                        activeWorkspacePreset: "custom",
                        visibleViews: [...DEFAULT_USER_PROFILE.visibleViews],
                      }))
                    }
                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer ${
                      draft.activeWorkspacePreset === "custom" &&
                      draft.visibleViews.length >= DEFAULT_USER_PROFILE.visibleViews.length
                        ? "border-[var(--color-accent)] bg-[var(--color-accent-soft)] text-[var(--color-accent)]"
                        : "border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[var(--color-accent)]"
                    }`}
                  >
                    🌐 Full Medical Suite (All {DEFAULT_USER_PROFILE.visibleViews.length} Tools)
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {WORKSPACE_PRESETS.map((preset) => {
                    const active = draft.activeWorkspacePreset === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => handleApplyPreset(preset.id)}
                        className={`text-left p-3 rounded-2xl border transition-colors cursor-pointer ${
                          active
                            ? "border-[var(--color-accent)] bg-[var(--color-accent-soft)]"
                            : "border-[var(--border-dim)] bg-[var(--bg-elevated)] hover:border-[var(--color-accent)]/50"
                        }`}
                      >
                        <p className="font-display text-xs font-semibold text-[var(--color-accent)]">
                          {preset.label}
                        </p>
                        <p className="text-[11px] text-[var(--text-muted)] mt-0.5 leading-snug">
                          {preset.description}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Rearrange Navigation Tabs & Set Landing View */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold">
                    Rearrange Top Tabs & Choose Opening Tab
                  </span>
                  <span className="text-[11px] text-[var(--text-muted)]">
                    Star ★ = opens on launch
                  </span>
                </div>
                <div className="space-y-1.5">
                  {orderedAllViews.map((v) => {
                    const enabled = draft.visibleViews.includes(v.id);
                    const idx = draft.visibleViews.indexOf(v.id);
                    const isDefault = (draft.defaultView || "notebook") === v.id;
                    return (
                      <div
                        key={v.id}
                        className={`px-3 py-2 rounded-xl border flex items-center justify-between gap-2 text-xs ${
                          enabled
                            ? "border-[var(--border-dim)] bg-[var(--bg-elevated)]"
                            : "border-[var(--border-dim)] opacity-55"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleToggleView(v.id)}
                          className="flex items-center gap-2.5 flex-1 text-left font-medium cursor-pointer"
                        >
                          {enabled ? (
                            <CheckSquare className="w-4 h-4 text-[var(--color-accent)] shrink-0" />
                          ) : (
                            <Square className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                          )}
                          <span>{v.label}</span>
                        </button>

                        {enabled && (
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              title="Set as opening tab"
                              onClick={() =>
                                setDraft({ ...draft, defaultView: v.id })
                              }
                              className={`p-1 rounded-lg cursor-pointer ${
                                isDefault
                                  ? "text-amber-500 bg-amber-50 dark:bg-amber-950/40"
                                  : "text-[var(--text-muted)] hover:text-amber-500"
                              }`}
                            >
                              <Star
                                className="w-3.5 h-3.5"
                                fill={isDefault ? "currentColor" : "none"}
                              />
                            </button>
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => handleMoveView(v.id, "up")}
                              className="p-1 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-surface)] disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === draft.visibleViews.length - 1}
                              onClick={() => handleMoveView(v.id, "down")}
                              className="p-1 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-surface)] disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Notebook Pane Layout */}
              <div className="space-y-2">
                <span className="text-xs font-semibold block">
                  Study Notebook Desktop Pane Layout
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {NOTEBOOK_LAYOUT_OPTIONS.map((opt) => {
                    const active = (draft.notebookLayout || "three_pane") === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          setDraft({ ...draft, notebookLayout: opt.id })
                        }
                        className={`p-2.5 rounded-xl border text-left cursor-pointer ${
                          active
                            ? "border-[var(--color-accent)] bg-[var(--color-accent-soft)]"
                            : "border-[var(--border-dim)] bg-[var(--bg-elevated)]"
                        }`}
                      >
                        <p className="text-xs font-semibold">{opt.label}</p>
                        <p className="text-[10px] text-[var(--text-muted)]">
                          {opt.hint}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Rearrange Main Courses Order */}
              <div className="space-y-2">
                <span className="text-xs font-semibold block">
                  Main Courses Priority Order (Courses Hub)
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {currentCourseOrder.map((cid, idx) => {
                    const meta = getCourseMeta(cid, draft);
                    if (!meta) return null;
                    return (
                      <div
                        key={cid}
                        className="px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] flex items-center justify-between gap-2 text-xs"
                      >
                        <span className="font-medium truncate">
                          <span className="font-mono text-[10px] text-[var(--text-muted)] mr-1.5">
                            {idx + 1}.
                          </span>
                          {meta.shortTitle}
                        </span>
                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => handleMoveCourse(cid, "up")}
                            className="p-1 rounded hover:bg-[var(--bg-surface)] disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === currentCourseOrder.length - 1}
                            onClick={() => handleMoveCourse(cid, "down")}
                            className="p-1 rounded hover:bg-[var(--bg-surface)] disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowDown className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          ) : tab === "courses_terms" ? (
            <div className="space-y-6">
              {/* Custom Courses Section */}
              <div className="space-y-3">
                <div>
                  <h3 className="font-display text-sm font-semibold text-[var(--text-primary)]">Custom Courses</h3>
                  <p className="text-xs text-[var(--text-muted)]">
                    Add your own modules, clerkships, or years (e.g. Year 4 Paediatrics, Year 5 Surgery, Elective).
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder="Full Course Title (e.g. Paediatrics & Child Health)"
                    value={newCourseTitle}
                    onChange={(e) => setNewCourseTitle(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[var(--text-primary)] text-xs focus:outline-none focus:border-[var(--color-accent)]"
                  />
                  <input
                    type="text"
                    placeholder="Short Title (e.g. Paeds)"
                    value={newCourseShort}
                    onChange={(e) => setNewCourseShort(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[var(--text-primary)] text-xs focus:outline-none focus:border-[var(--color-accent)]"
                  />
                  <input
                    type="text"
                    placeholder="Subtitle / Department description"
                    value={newCourseSubtitle}
                    onChange={(e) => setNewCourseSubtitle(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[var(--text-primary)] text-xs focus:outline-none focus:border-[var(--color-accent)]"
                  />
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Code (e.g. PAED 401)"
                      value={newCourseCode}
                      onChange={(e) => setNewCourseCode(e.target.value)}
                      className="flex-1 px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[var(--text-primary)] text-xs focus:outline-none focus:border-[var(--color-accent)]"
                    />
                    <button
                      type="button"
                      onClick={handleAddCustomCourse}
                      className="px-4 py-2 rounded-xl bg-[var(--color-accent)] hover:brightness-110 text-white text-xs font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add Course
                    </button>
                  </div>
                </div>

                {draft.customCourses && draft.customCourses.length > 0 && (
                  <div className="space-y-1.5 pt-2">
                    <span className="text-[11px] font-medium text-[var(--text-muted)]">Your Added Custom Courses:</span>
                    <div className="space-y-1.5">
                      {draft.customCourses.map((c) => (
                        <div
                          key={c.id}
                          className="px-3 py-2.5 rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] flex items-center justify-between gap-3 text-xs"
                        >
                          <div>
                            <p className="font-semibold text-[var(--color-accent)]">
                              {c.title} <span className="text-[10px] font-mono text-[var(--text-muted)] ml-1">({c.code})</span>
                            </p>
                            <p className="text-[11px] text-[var(--text-muted)]">{c.subtitle}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDeleteCustomCourse(c.id)}
                            className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Custom Terms & Semesters Section */}
              <div className="space-y-3 pt-4 border-t border-[var(--border-dim)]">
                <div>
                  <h3 className="font-display text-sm font-semibold text-[var(--text-primary)]">Custom Terms & Semesters</h3>
                  <p className="text-xs text-[var(--text-muted)]">
                    Add custom periods (e.g. Year 4 Term 1, Year 5 Block A, Elective Rotation).
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    placeholder="Term Key (e.g. yr4_term1)"
                    value={newTermId}
                    onChange={(e) => setNewTermId(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[var(--text-primary)] text-xs font-mono focus:outline-none focus:border-[var(--color-accent)]"
                  />
                  <input
                    type="text"
                    placeholder="Short Label (e.g. Yr4 T1)"
                    value={newTermShort}
                    onChange={(e) => setNewTermShort(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[var(--text-primary)] text-xs focus:outline-none focus:border-[var(--color-accent)]"
                  />
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Full Label (e.g. Year 4 · Term 1 Rotation)"
                      value={newTermLabel}
                      onChange={(e) => setNewTermLabel(e.target.value)}
                      className="flex-1 px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[var(--text-primary)] text-xs focus:outline-none focus:border-[var(--color-accent)]"
                    />
                    <button
                      type="button"
                      onClick={handleAddCustomTerm}
                      className="px-4 py-2 rounded-xl bg-[var(--color-accent)] hover:brightness-110 text-white text-xs font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add Term
                    </button>
                  </div>
                </div>

                {draft.customTerms && draft.customTerms.length > 0 && (
                  <div className="space-y-1.5 pt-2">
                    <span className="text-[11px] font-medium text-[var(--text-muted)]">Your Added Custom Terms:</span>
                    <div className="space-y-1.5">
                      {draft.customTerms.map((t) => (
                        <div
                          key={t.id}
                          className="px-3 py-2 rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] flex items-center justify-between gap-3 text-xs"
                        >
                          <div>
                            <span className="font-mono text-[10px] bg-[var(--bg-surface)] border border-[var(--border-dim)] px-1.5 py-0.5 rounded mr-2 text-[var(--text-primary)]">
                              {t.short}
                            </span>
                            <span className="font-medium text-[var(--text-primary)]">{t.label}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDeleteCustomTerm(t.id)}
                            className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : tab === "profile" ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1 text-[var(--text-primary)]">
                    Preferred Salutation
                  </label>
                  <select
                    value={draft.salutation}
                    onChange={(e) =>
                      setDraft({ ...draft, salutation: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[var(--text-primary)] text-sm focus:outline-none focus:border-[var(--color-accent)]"
                  >
                    <option value="">First Name Only</option>
                    <option value="Dr.">Dr.</option>
                    <option value="Future Dr.">Future Dr.</option>
                    <option value="Doc">Doc</option>
                    <option value="Student">Student</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium mb-1 text-[var(--text-primary)]">
                    How Should Meridian Med Address You?
                  </label>
                  <input
                    type="text"
                    required
                    value={draft.preferredName}
                    onChange={(e) =>
                      setDraft({ ...draft, preferredName: e.target.value })
                    }
                    placeholder="e.g., Thashlyn"
                    className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[var(--text-primary)] text-sm focus:outline-none focus:border-[var(--color-accent)]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1 text-[var(--text-primary)]">
                    Medical School / Hospital
                  </label>
                  <input
                    type="text"
                    value={draft.institution}
                    onChange={(e) =>
                      setDraft({ ...draft, institution: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[var(--text-primary)] text-sm focus:outline-none focus:border-[var(--color-accent)]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1 text-[var(--text-primary)]">
                    Year / Block Focus
                  </label>
                  <input
                    type="text"
                    value={draft.yearLabel}
                    onChange={(e) =>
                      setDraft({ ...draft, yearLabel: e.target.value })
                    }
                    placeholder="e.g., MBChB Year 4 · Medicine & Paeds"
                    className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[var(--text-primary)] text-sm focus:outline-none focus:border-[var(--color-accent)]"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-medium text-[var(--text-primary)]">
                  AI Teaching Personality
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {(Object.keys(PERSONA_META) as TutorPersona[]).map((pKey) => {
                    const active = draft.tutorPersona === pKey;
                    return (
                      <button
                        key={pKey}
                        type="button"
                        onClick={() =>
                          setDraft({ ...draft, tutorPersona: pKey })
                        }
                        className={`text-left p-3 rounded-2xl border transition-colors cursor-pointer ${
                          active
                            ? "border-[var(--color-accent)] bg-[var(--color-accent-soft)]"
                            : "border-[var(--border-dim)] bg-[var(--bg-elevated)] hover:border-[var(--color-accent)]/50"
                        }`}
                      >
                        <p className="font-display text-xs font-semibold text-[var(--text-primary)]">
                          {PERSONA_META[pKey].label}
                        </p>
                        <p className="text-[11px] text-[var(--text-muted)] mt-0.5 leading-snug">
                          {PERSONA_META[pKey].description}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1 text-[var(--text-primary)]">
                  Custom Teaching Instructions (Always Applied)
                </label>
                <textarea
                  rows={3}
                  value={draft.customInstructions}
                  onChange={(e) =>
                    setDraft({ ...draft, customInstructions: e.target.value })
                  }
                  placeholder="Tell Meridian Med how you learn best—e.g. compare SA STG/EML vs international guidelines, give OSCE checklists, use concise bullet tables..."
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[var(--text-primary)] text-xs leading-relaxed focus:outline-none focus:border-[var(--color-accent)]"
                />
              </div>
            </>
          ) : (
            <>
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-semibold block text-[var(--text-primary)]">
                      Cozy Themes &amp; Appearance
                    </span>
                    <span className="text-[11px] text-[var(--text-muted)]">
                      Customize Matcha, Rose Oat, Lavender Mist, Warm Ivory &amp; Night themes
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={onToggleDarkMode}
                      className="px-3 py-1.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] text-[var(--text-primary)] text-xs font-medium cursor-pointer hover:border-[var(--color-accent)]/40"
                    >
                      {darkMode ? "Switch to Light Mode" : "Switch to Dark Mode"}
                    </button>
                    {onOpenThemes && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenThemes();
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--color-accent)] hover:brightness-110 text-white text-xs font-medium cursor-pointer"
                      >
                        <Palette className="w-3.5 h-3.5" />
                        Open Cozy Themes
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="space-y-2.5">
                <span className="text-xs font-semibold block text-[var(--text-primary)]">
                  Custom Quick-Access Chat Prompts
                </span>
                <div className="space-y-1.5">
                  {draft.quickPrompts.map((qp) => (
                    <div
                      key={qp.id}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-dim)]"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold truncate text-[var(--text-primary)]">
                          {qp.label}
                        </p>
                        <p className="text-[11px] text-[var(--text-muted)] truncate">
                          {qp.prompt}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setDraft({
                            ...draft,
                            quickPrompts: draft.quickPrompts.filter(
                              (x) => x.id !== qp.id
                            ),
                          })
                        }
                        className="p-1 text-[var(--text-muted)] hover:text-red-600 shrink-0 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                <div className="p-3 rounded-xl border border-dashed border-[var(--border-dim)] space-y-2">
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={newPromptLabel}
                      onChange={(e) => setNewPromptLabel(e.target.value)}
                      placeholder="Button label (e.g., GSH Drug Dose)"
                      className="sm:w-44 px-2.5 py-1.5 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[var(--text-primary)] text-xs focus:outline-none focus:border-[var(--color-accent)]"
                    />
                    <input
                      type="text"
                      value={newPromptBody}
                      onChange={(e) => setNewPromptBody(e.target.value)}
                      placeholder="Prompt sent to Study Buddy when clicked..."
                      className="flex-1 px-2.5 py-1.5 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[var(--text-primary)] text-xs focus:outline-none focus:border-[var(--color-accent)]"
                    />
                    <button
                      type="button"
                      onClick={handleAddQuickPrompt}
                      className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg bg-[var(--color-accent)] hover:brightness-110 text-white text-xs font-medium cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add
                    </button>
                  </div>
                </div>
              </div>

              <div className="pt-2 border-t border-[var(--border-dim)] flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-[var(--text-muted)]">
                  Export or restore all notes, cases, decks, and settings
                </span>
                <div className="flex items-center gap-2">
                  <input
                    ref={importInputRef}
                    type="file"
                    accept=".json"
                    onChange={handleImportPick}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => importInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[var(--text-primary)] text-xs font-medium cursor-pointer hover:border-[var(--color-accent)]/40"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    Import JSON
                  </button>
                  <button
                    type="button"
                    onClick={onExportWorkspace}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--color-accent-soft)] text-xs font-medium text-[var(--color-accent)] cursor-pointer hover:brightness-95"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Export Backup
                  </button>
                </div>
                {importFeedback && (
                  <p className="w-full text-xs text-emerald-600 dark:text-emerald-400">
                    {importFeedback}
                  </p>
                )}
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="shrink-0 px-4 sm:px-6 py-3.5 sm:py-4 border-t border-[var(--border-dim)] flex justify-end gap-2 bg-[var(--bg-elevated)]">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 sm:px-4 py-2 rounded-xl text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-4 sm:px-5 py-2 rounded-xl bg-[var(--color-accent)] hover:brightness-110 text-white text-xs font-medium cursor-pointer whitespace-nowrap shrink-0"
          >
            Save Layout &amp; Settings
          </button>
        </div>
      </form>
    </div>
  );
};
