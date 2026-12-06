import React, { useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  CheckSquare,
  Download,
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
  AccentTheme,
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
} from "../data/seedData";

interface ProfileCustomizerModalProps {
  profile: UserProfile;
  track?: ExamTrack;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onUpdateProfile: (next: UserProfile) => void;
  onUpdateTrack?: (next: ExamTrack) => void;
  onExportWorkspace: () => void;
  onImportWorkspace: (jsonText: string) => void;
  onClose: () => void;
}

const ACCENT_OPTIONS: Array<{
  id: AccentTheme;
  label: string;
  swatch: string;
}> = [
  { id: "gemini", label: "Gemini Blue", swatch: "#1A73E8" },
  { id: "uct_navy", label: "UCT Navy & Gold", swatch: "#003B73" },
  { id: "sage", label: "Clinical Sage", swatch: "#1E8E68" },
  { id: "coral", label: "Warm Coral", swatch: "#D95D5B" },
];

const ALL_VIEW_OPTIONS: Array<{ id: WorkspaceView; label: string }> = [
  { id: "notebook", label: "Study Notebook" },
  { id: "cases", label: "Cases & LOs" },
  { id: "courses", label: "Main Courses (IHS & BaDR)" },
  { id: "resources_vault", label: "Resources, Ashraaf & Past Papers" },
  { id: "anatomy", label: "3D Anatomy Atlas" },
  { id: "planner", label: "Planner & Tasks" },
  { id: "recall", label: "Active Recall" },
  { id: "arcade", label: "MedArcade & De-Stress" },
  { id: "diagnostics_lab", label: "Diagnostics, ECG & CXR Lab" },
  { id: "ward_log", label: "WardLog & Procedural Competencies" },
  { id: "study_lab", label: "Study Lab (Quiz, Teach-back, Socratic, Focus)" },
  { id: "offline_hub", label: "Offline & Backup" },
  { id: "audio_briefing", label: "Audio Briefings" },
  { id: "osce_sim", label: "OSCE Simulator" },
  { id: "study_lab", label: "Study Lab (Quiz, Teach-Back, Socratic, Mnemonics)" },
  { id: "offline_backup", label: "Offline & Backup Hub" },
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
  onUpdateProfile,
  onUpdateTrack,
  onExportWorkspace,
  onImportWorkspace,
  onClose,
}) => {
  const [tab, setTab] = useState<"profile" | "layout" | "customize">("layout");
  const [draft, setDraft] = useState<UserProfile>({
    ...DEFAULT_USER_PROFILE,
    ...profile,
    courseOrder:
      profile.courseOrder && profile.courseOrder.length === 6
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

  const orderedAllViews: Array<{ id: WorkspaceView; label: string }> = [
    ...draft.visibleViews
      .map((id) => ALL_VIEW_OPTIONS.find((v) => v.id === id))
      .filter((v): v is { id: WorkspaceView; label: string } => Boolean(v)),
    ...ALL_VIEW_OPTIONS.filter((v) => !draft.visibleViews.includes(v.id)),
  ];

  const currentCourseOrder: CourseId[] =
    draft.courseOrder && draft.courseOrder.length > 0
      ? draft.courseOrder
      : (DEFAULT_USER_PROFILE.courseOrder as CourseId[]);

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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <form
        onSubmit={handleSave}
        className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-3xl border border-[#DDE3EA] dark:border-[#333537] bg-white dark:bg-[#1E1F20] shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#E9EEF6] dark:border-[#282A2C] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <User className="w-5 h-5 text-[#0B57D0] dark:text-[#A8C7FA]" />
            <div>
              <h2 className="font-display text-lg font-semibold">
                Personalize Your Meridian Med
              </h2>
              <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6]">
                Switch course layouts, rearrange tabs & courses, and customize your AI study partner
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-[#F0F4F9] dark:hover:bg-[#282A2C]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Sub-Tabs */}
        <div className="px-6 pt-3 flex gap-3 border-b border-[#E9EEF6] dark:border-[#282A2C] overflow-x-auto">
          <button
            type="button"
            onClick={() => setTab("layout")}
            className={`pb-2.5 px-2 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap ${
              tab === "layout"
                ? "border-[#0B57D0] dark:border-[#A8C7FA] text-[#0B57D0] dark:text-[#A8C7FA]"
                : "border-transparent text-[#5F6368]"
            }`}
          >
            <span className="inline-flex items-center gap-1.5">
              <Layout className="w-3.5 h-3.5" />
              Course Modes & Layout
            </span>
          </button>
          <button
            type="button"
            onClick={() => setTab("profile")}
            className={`pb-2.5 px-2 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap ${
              tab === "profile"
                ? "border-[#0B57D0] dark:border-[#A8C7FA] text-[#0B57D0] dark:text-[#A8C7FA]"
                : "border-transparent text-[#5F6368]"
            }`}
          >
            <span className="inline-flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              Profile & AI Persona
            </span>
          </button>
          <button
            type="button"
            onClick={() => setTab("customize")}
            className={`pb-2.5 px-2 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap ${
              tab === "customize"
                ? "border-[#0B57D0] dark:border-[#A8C7FA] text-[#0B57D0] dark:text-[#A8C7FA]"
                : "border-transparent text-[#5F6368]"
            }`}
          >
            <span className="inline-flex items-center gap-1.5">
              <Palette className="w-3.5 h-3.5" />
              Theme, Prompts & Backup
            </span>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {tab === "layout" ? (
            <>
              {/* 1-Click Course / Block Workspace Presets */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold">
                    1-Click Course / Block Workspace Mode
                  </span>
                  <span className="text-[11px] text-[#5F6368] dark:text-[#9AA0A6]">
                    Rearranges tabs, courses & AI focus together
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {WORKSPACE_PRESETS.map((preset) => {
                    const active = draft.activeWorkspacePreset === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => handleApplyPreset(preset.id)}
                        className={`text-left p-3 rounded-2xl border transition-colors ${
                          active
                            ? "border-[#0B57D0] dark:border-[#A8C7FA] bg-[#F0F4F9] dark:bg-[#282A2C]"
                            : "border-[#E9EEF6] dark:border-[#282A2C] bg-[#F8FAFD] dark:bg-[#18191B] hover:border-[#0B57D0]/40"
                        }`}
                      >
                        <p className="font-display text-xs font-semibold text-[#0B57D0] dark:text-[#A8C7FA]">
                          {preset.label}
                        </p>
                        <p className="text-[11px] text-[#5F6368] dark:text-[#9AA0A6] mt-0.5 leading-snug">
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
                  <span className="text-[11px] text-[#5F6368] dark:text-[#9AA0A6]">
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
                            ? "border-[#DDE3EA] dark:border-[#333537] bg-[#F8FAFD] dark:bg-[#18191B]"
                            : "border-[#E9EEF6] dark:border-[#282A2C] opacity-55"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleToggleView(v.id)}
                          className="flex items-center gap-2.5 flex-1 text-left font-medium"
                        >
                          {enabled ? (
                            <CheckSquare className="w-4 h-4 text-[#0B57D0] dark:text-[#A8C7FA] shrink-0" />
                          ) : (
                            <Square className="w-4 h-4 text-[#80868B] shrink-0" />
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
                              className={`p-1 rounded-lg ${
                                isDefault
                                  ? "text-amber-500 bg-amber-50 dark:bg-amber-950/40"
                                  : "text-[#80868B] hover:text-amber-500"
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
                              className="p-1 rounded-lg text-[#5F6368] hover:bg-[#E4EBF5] dark:hover:bg-[#282A2C] disabled:opacity-30"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === draft.visibleViews.length - 1}
                              onClick={() => handleMoveView(v.id, "down")}
                              className="p-1 rounded-lg text-[#5F6368] hover:bg-[#E4EBF5] dark:hover:bg-[#282A2C] disabled:opacity-30"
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
                        className={`p-2.5 rounded-xl border text-left ${
                          active
                            ? "border-[#0B57D0] dark:border-[#A8C7FA] bg-[#F0F4F9] dark:bg-[#282A2C]"
                            : "border-[#E9EEF6] dark:border-[#282A2C] bg-[#F8FAFD] dark:bg-[#18191B]"
                        }`}
                      >
                        <p className="text-xs font-semibold">{opt.label}</p>
                        <p className="text-[10px] text-[#5F6368] dark:text-[#9AA0A6]">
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
                    const meta = COURSE_META[cid];
                    if (!meta) return null;
                    return (
                      <div
                        key={cid}
                        className="px-3 py-2 rounded-xl border border-[#DDE3EA] dark:border-[#333537] bg-[#F8FAFD] dark:bg-[#18191B] flex items-center justify-between gap-2 text-xs"
                      >
                        <span className="font-medium truncate">
                          <span className="font-mono text-[10px] text-[#5F6368] mr-1.5">
                            {idx + 1}.
                          </span>
                          {meta.shortTitle}
                        </span>
                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => handleMoveCourse(cid, "up")}
                            className="p-1 rounded hover:bg-[#E4EBF5] dark:hover:bg-[#282A2C] disabled:opacity-30"
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === currentCourseOrder.length - 1}
                            onClick={() => handleMoveCourse(cid, "down")}
                            className="p-1 rounded hover:bg-[#E4EBF5] dark:hover:bg-[#282A2C] disabled:opacity-30"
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
          ) : tab === "profile" ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Preferred Salutation
                  </label>
                  <select
                    value={draft.salutation}
                    onChange={(e) =>
                      setDraft({ ...draft, salutation: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-[#DDE3EA] dark:border-[#333537] bg-[#F8FAFD] dark:bg-[#131314] text-sm"
                  >
                    <option value="">First Name Only</option>
                    <option value="Dr.">Dr.</option>
                    <option value="Future Dr.">Future Dr.</option>
                    <option value="Doc">Doc</option>
                    <option value="Student">Student</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium mb-1">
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
                    className="w-full px-3 py-2 rounded-xl border border-[#DDE3EA] dark:border-[#333537] bg-[#F8FAFD] dark:bg-[#131314] text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Medical School / Hospital
                  </label>
                  <input
                    type="text"
                    value={draft.institution}
                    onChange={(e) =>
                      setDraft({ ...draft, institution: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-[#DDE3EA] dark:border-[#333537] bg-[#F8FAFD] dark:bg-[#131314] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Year / Block Focus
                  </label>
                  <input
                    type="text"
                    value={draft.yearLabel}
                    onChange={(e) =>
                      setDraft({ ...draft, yearLabel: e.target.value })
                    }
                    placeholder="e.g., MBChB Year 4 · Medicine & Paeds"
                    className="w-full px-3 py-2 rounded-xl border border-[#DDE3EA] dark:border-[#333537] bg-[#F8FAFD] dark:bg-[#131314] text-sm"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-medium">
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
                        className={`text-left p-3 rounded-2xl border transition-colors ${
                          active
                            ? "border-[#0B57D0] dark:border-[#A8C7FA] bg-[#F0F4F9] dark:bg-[#282A2C]"
                            : "border-[#E9EEF6] dark:border-[#282A2C] bg-[#F8FAFD] dark:bg-[#18191B]"
                        }`}
                      >
                        <p className="font-display text-xs font-semibold">
                          {PERSONA_META[pKey].label}
                        </p>
                        <p className="text-[11px] text-[#5F6368] dark:text-[#9AA0A6] mt-0.5 leading-snug">
                          {PERSONA_META[pKey].description}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">
                  Custom Teaching Instructions (Always Applied)
                </label>
                <textarea
                  rows={3}
                  value={draft.customInstructions}
                  onChange={(e) =>
                    setDraft({ ...draft, customInstructions: e.target.value })
                  }
                  placeholder="Tell Meridian Med how you learn best—e.g. compare SA STG/EML vs international guidelines, give OSCE checklists, use concise bullet tables..."
                  className="w-full px-3 py-2 rounded-xl border border-[#DDE3EA] dark:border-[#333537] bg-[#F8FAFD] dark:bg-[#131314] text-xs leading-relaxed"
                />
              </div>
            </>
          ) : (
            <>
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold">
                    Theme & Appearance
                  </span>
                  <button
                    type="button"
                    onClick={onToggleDarkMode}
                    className="px-3 py-1.5 rounded-xl bg-[#F0F4F9] dark:bg-[#282A2C] text-xs font-medium"
                  >
                    {darkMode ? "Switch to Light Mode" : "Switch to Dark Mode"}
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {ACCENT_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        setDraft({ ...draft, accentTheme: opt.id })
                      }
                      className={`p-2.5 rounded-xl border flex items-center gap-2 text-xs font-medium ${
                        draft.accentTheme === opt.id
                          ? "border-[#0B57D0] dark:border-[#A8C7FA] bg-[#F0F4F9] dark:bg-[#282A2C]"
                          : "border-[#E9EEF6] dark:border-[#282A2C]"
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full shrink-0"
                        style={{ backgroundColor: opt.swatch }}
                      />
                      <span className="truncate">{opt.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2.5">
                <span className="text-xs font-semibold block">
                  Custom Quick-Access Chat Prompts
                </span>
                <div className="space-y-1.5">
                  {draft.quickPrompts.map((qp) => (
                    <div
                      key={qp.id}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#F8FAFD] dark:bg-[#18191B] border border-[#E9EEF6] dark:border-[#282A2C]"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold truncate">
                          {qp.label}
                        </p>
                        <p className="text-[11px] text-[#5F6368] truncate">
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
                        className="p-1 text-[#5F6368] hover:text-red-600 shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                <div className="p-3 rounded-xl border border-dashed border-[#DDE3EA] dark:border-[#3C4043] space-y-2">
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={newPromptLabel}
                      onChange={(e) => setNewPromptLabel(e.target.value)}
                      placeholder="Button label (e.g., GSH Drug Dose)"
                      className="sm:w-44 px-2.5 py-1.5 rounded-lg border border-[#DDE3EA] dark:border-[#333537] bg-[#F8FAFD] dark:bg-[#131314] text-xs"
                    />
                    <input
                      type="text"
                      value={newPromptBody}
                      onChange={(e) => setNewPromptBody(e.target.value)}
                      placeholder="Prompt sent to Study Buddy when clicked..."
                      className="flex-1 px-2.5 py-1.5 rounded-lg border border-[#DDE3EA] dark:border-[#333537] bg-[#F8FAFD] dark:bg-[#131314] text-xs"
                    />
                    <button
                      type="button"
                      onClick={handleAddQuickPrompt}
                      className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg bg-[#0B57D0] dark:bg-[#A8C7FA] text-white dark:text-[#041E49] text-xs font-medium"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add
                    </button>
                  </div>
                </div>
              </div>

              <div className="pt-2 border-t border-[#E9EEF6] dark:border-[#282A2C] flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-[#5F6368] dark:text-[#9AA0A6]">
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
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#DDE3EA] dark:border-[#333537] text-xs font-medium"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    Import JSON
                  </button>
                  <button
                    type="button"
                    onClick={onExportWorkspace}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F0F4F9] dark:bg-[#282A2C] text-xs font-medium text-[#0B57D0] dark:text-[#A8C7FA]"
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
        <div className="px-6 py-4 border-t border-[#E9EEF6] dark:border-[#282A2C] flex justify-end gap-2 bg-[#F8FAFD] dark:bg-[#18191B]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-medium text-[#444746] dark:text-[#C4C7C5]"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-5 py-2 rounded-xl bg-[#0B57D0] dark:bg-[#A8C7FA] text-white dark:text-[#041E49] text-xs font-medium"
          >
            Save Layout & Settings
          </button>
        </div>
      </form>
    </div>
  );
};
