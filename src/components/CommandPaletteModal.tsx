import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Box,
  Compass,
  Moon,
  Plus,
  Search,
  SlidersHorizontal,
  Stethoscope,
  Sun,
  X,
} from "lucide-react";
import { STRUCTURE_CATALOG } from "../data/anatomyCatalog";
import type { BodySystemId, ExamTrack, WorkspaceView } from "../types";
import { TRACK_LABELS } from "../data/seedData";

export interface CommandPaletteNavItem {
  id: WorkspaceView;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
}

interface CommandPaletteModalProps {
  isOpen: boolean;
  onClose: () => void;
  navItems: CommandPaletteNavItem[];
  activeView: WorkspaceView;
  darkMode: boolean;
  track: ExamTrack;
  onSelectView: (view: WorkspaceView) => void;
  onOpenAnatomySystem: (sys: BodySystemId, structureId?: string) => void;
  onOpenStudyLabTab?: (tab: "quiz" | "teach_back" | "socratic" | "mnemonic" | "focus_stats") => void;
  onNewNotebookChat: () => void;
  onToggleDarkMode: () => void;
  onOpenToolkit: () => void;
  onOpenProfile: () => void;
  onChangeTrack: (track: ExamTrack) => void;
}

interface PaletteCommand {
  id: string;
  group: "Workspaces" | "3D Anatomy Structures" | "Quick Actions" | "Exam Tracks";
  title: string;
  subtitle: string;
  keywords: string;
  icon: React.ComponentType<{ className?: string }>;
  run: () => void;
}

export const CommandPaletteModal: React.FC<CommandPaletteModalProps> = ({
  isOpen,
  onClose,
  navItems,
  activeView,
  darkMode,
  track,
  onSelectView,
  onOpenAnatomySystem,
  onOpenStudyLabTab,
  onNewNotebookChat,
  onToggleDarkMode,
  onOpenToolkit,
  onOpenProfile,
  onChangeTrack,
}) => {
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setQuery("");
      setSelectedIndex(0);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [isOpen]);

  const commands = useMemo<PaletteCommand[]>(() => {
    const list: PaletteCommand[] = [];

    navItems.forEach((item) => {
      list.push({
        id: `nav-${item.id}`,
        group: "Workspaces",
        title: item.label,
        subtitle: activeView === item.id ? "Currently active workspace" : "Switch workspace",
        keywords: `${item.label} ${item.shortLabel} ${item.id} workspace`,
        icon: item.icon,
        run: () => {
          onSelectView(item.id);
          onClose();
        },
      });
    });

    list.push(
      {
        id: "act-new-chat",
        group: "Quick Actions",
        title: "New Notebook Chat",
        subtitle: "Start a fresh grounded study conversation",
        keywords: "new chat notebook ask ai study buddy",
        icon: Plus,
        run: () => {
          onNewNotebookChat();
          onClose();
        },
      },
      {
        id: "act-toolkit",
        group: "Quick Actions",
        title: "Open Clinical Toolkit & Calculators",
        subtitle: "OSCE stations, scores, vitals & quick tools",
        keywords: "calculator curb65 gcs toolkit osce clinical",
        icon: Stethoscope,
        run: () => {
          onOpenToolkit();
          onClose();
        },
      },
      {
        id: "act-theme",
        group: "Quick Actions",
        title: darkMode ? "Switch to Light Appearance" : "Switch to Dark Appearance",
        subtitle: "Toggle Meridian Med light/dark theme",
        keywords: "theme dark light mode appearance",
        icon: darkMode ? Sun : Moon,
        run: () => {
          onToggleDarkMode();
          onClose();
        },
      },
      {
        id: "act-profile",
        group: "Quick Actions",
        title: "Workspace Settings & Customizer",
        subtitle: "Sidebar apps, preset profiles, backup & sync",
        keywords: "settings profile preset sidebar backup",
        icon: SlidersHorizontal,
        run: () => {
          onOpenProfile();
          onClose();
        },
      },
      ...(onOpenStudyLabTab
        ? ([
            {
              id: "act-studylab-quiz",
              group: "Quick Actions" as const,
              title: "Study Lab: Generate or Practice Quiz",
              subtitle: "SBA MCQs, weak spots & offline quiz library",
              keywords: "quiz mcq study lab test weak spots",
              icon: Search,
              run: () => {
                onOpenStudyLabTab("quiz");
                onClose();
              },
            },
            {
              id: "act-studylab-teach",
              group: "Quick Actions" as const,
              title: "Study Lab: Teach-Back Memory Test",
              subtitle: "Explain from memory & get graded out of 100",
              keywords: "teach back memory explain recall study lab",
              icon: Search,
              run: () => {
                onOpenStudyLabTab("teach_back");
                onClose();
              },
            },
            {
              id: "act-studylab-pomo",
              group: "Quick Actions" as const,
              title: "Study Lab: Pomodoro Timer & 7-Day Stats",
              subtitle: "25-minute focus timer, streak & weak spots",
              keywords: "pomodoro timer focus stats streak study lab",
              icon: Search,
              run: () => {
                onOpenStudyLabTab("focus_stats");
                onClose();
              },
            },
          ] as PaletteCommand[])
        : [])
    );

    (Object.keys(TRACK_LABELS) as ExamTrack[]).forEach((tKey) => {
      const meta = TRACK_LABELS[tKey];
      list.push({
        id: `track-${tKey}`,
        group: "Exam Tracks",
        title: `Set Track: ${meta.short}`,
        subtitle: track === tKey ? "Active exam track" : meta.full,
        keywords: `track exam ${meta.short} ${meta.full}`,
        icon: Compass,
        run: () => {
          onChangeTrack(tKey);
          onClose();
        },
      });
    });

    Object.values(STRUCTURE_CATALOG).forEach((s) => {
      list.push({
        id: `anat-${s.id}`,
        group: "3D Anatomy Structures",
        title: s.name,
        subtitle: `${s.systemLabel} · ${s.graysChapter}`,
        keywords: `${s.name} ${s.pinLabel} ${s.systemLabel} ${s.graysRegion} anatomy 3d`,
        icon: Box,
        run: () => {
          onOpenAnatomySystem(s.system, s.id);
          onClose();
        },
      });
    });

    return list;
  }, [
    navItems,
    activeView,
    darkMode,
    track,
    onSelectView,
    onOpenAnatomySystem,
    onOpenStudyLabTab,
    onNewNotebookChat,
    onToggleDarkMode,
    onOpenToolkit,
    onOpenProfile,
    onChangeTrack,
    onClose,
  ]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return commands.filter((c) => c.group !== "3D Anatomy Structures").slice(0, 14);
    }
    return commands
      .filter(
        (c) =>
          c.title.toLowerCase().includes(q) ||
          c.subtitle.toLowerCase().includes(q) ||
          c.keywords.toLowerCase().includes(q)
      )
      .slice(0, 16);
  }, [commands, query]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  if (!isOpen) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((i) => (filtered.length > 0 ? (i + 1) % filtered.length : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex((i) =>
        filtered.length > 0 ? (i - 1 + filtered.length) % filtered.length : 0
      );
    } else if (e.key === "Enter" && filtered[selectedIndex]) {
      e.preventDefault();
      filtered[selectedIndex].run();
    } else if (e.key === "Escape") {
      e.preventDefault();
      onClose();
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4 bg-black/50 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
        className="w-full max-w-xl rounded-2xl border border-[#DDE3EA] dark:border-[#2E323B] bg-white/95 dark:bg-[#161922]/95 backdrop-blur-xl shadow-2xl overflow-hidden"
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-[#E6EBF3] dark:border-[#262A34]">
          <Search className="w-4 h-4 text-[#0B57D0] dark:text-cyan-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to workspace, anatomy structure, clinical tool, or setting..."
            className="flex-1 bg-transparent text-sm text-[#1F242B] dark:text-[#E5E7EB] placeholder-[#80868B] dark:placeholder-slate-500 outline-none"
          />
          <kbd className="hidden sm:inline-block px-1.5 py-0.5 rounded border border-[#DDE3EA] dark:border-[#323642] text-[10px] font-mono text-[#5F6368] dark:text-slate-400">
            ESC
          </kbd>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-[#F0F4F9] dark:hover:bg-white/10 text-[#5F6368] dark:text-slate-400"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[55vh] overflow-y-auto p-2 space-y-1">
          {filtered.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#5F6368] dark:text-slate-400">
              No matching command or anatomical structure.
            </div>
          ) : (
            filtered.map((cmd, idx) => {
              const Icon = cmd.icon;
              const isSelected = idx === selectedIndex;
              return (
                <button
                  key={cmd.id}
                  type="button"
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={cmd.run}
                  className={`w-full flex items-center justify-between gap-3 px-3 py-2 rounded-xl text-left transition-colors cursor-pointer ${
                    isSelected
                      ? "bg-[#E8F0FE] dark:bg-[#1F293D] text-[#0B57D0] dark:text-cyan-300"
                      : "text-[#1F242B] dark:text-[#E5E7EB] hover:bg-[#F3F6FA] dark:hover:bg-white/5"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                        isSelected
                          ? "bg-[#0B57D0] text-white dark:bg-cyan-500 dark:text-[#0F131A]"
                          : "bg-[#F0F4F9] dark:bg-white/5 text-[#5F6368] dark:text-slate-400"
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">{cmd.title}</div>
                      <div className="text-[11px] text-[#5F6368] dark:text-slate-400 truncate">
                        {cmd.subtitle}
                      </div>
                    </div>
                  </div>
                  <span className="shrink-0 text-[10px] font-medium text-[#6B7280] dark:text-slate-500">
                    {cmd.group}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
