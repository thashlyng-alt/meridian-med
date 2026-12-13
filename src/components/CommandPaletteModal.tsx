import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  Box,
  Compass,
  FileText,
  FolderKanban,
  Layers,
  Moon,
  Palette,
  Pill,
  Plus,
  Search,
  SlidersHorizontal,
  Stethoscope,
  Sun,
  WifiOff,
  Wind,
  X,
} from "lucide-react";
import { STRUCTURE_CATALOG } from "../data/anatomyCatalog";
import { SA_CLINICAL_LEXICON } from "../data/saLexiconData";
import { SA_STG_FORMULARY } from "./WardLogView";
import type {
  BodySystemId,
  ClinicalCase,
  CourseUpload,
  ExamTrack,
  FlashcardDeck,
  NotebookSource,
  ResourceVaultItem,
  WorkspaceView,
} from "../types";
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
  onOpenStudyLabTab?: (tab: "quiz" | "exam_sim" | "teach_back" | "socratic" | "mnemonic" | "focus_stats") => void;
  onNewNotebookChat: () => void;
  onToggleDarkMode: () => void;
  onOpenThemes?: () => void;
  onOpenToolkit: () => void;
  onOpenBriefing?: () => void;
  onOpenProfile: () => void;
  onChangeTrack: (track: ExamTrack) => void;
  onOpenWardLexicon?: (term: string) => void;
  sources?: NotebookSource[];
  courseUploads?: CourseUpload[];
  resourceVault?: ResourceVaultItem[];
  cases?: ClinicalCase[];
  decks?: FlashcardDeck[];
  onOpenSourceInNotebook?: (item: {
    id?: string;
    title: string;
    content: string;
    kind: NotebookSource["kind"];
  }) => void;
  onOpenCaseItem?: (clinicalCase: ClinicalCase) => void;
  onOpenDeckItem?: (deckId: string) => void;
  pendingQueueCount?: number;
  onOpenOfflineQueue?: () => void;
  onOpenFormularyDrug?: (drugName: string) => void;
  onOpenDiagnosticsPreset?: (drugs: string[]) => void;
}

const INTERACTION_PALETTE_PRESETS: Array<{ label: string; subtitle: string; drugs: string[] }> = [
  {
    label: "Interaction Check: SA TB / HIV Co-therapy",
    subtitle: "Rifampicin + Dolutegravir + Tenofovir (TDF)",
    drugs: ["Rifampicin", "Dolutegravir", "Tenofovir (TDF)"],
  },
  {
    label: "Interaction Check: AKI 'Triple Whammy'",
    subtitle: "Enalapril (ACEi) + Ibuprofen (NSAID) + Furosemide",
    drugs: ["Enalapril (ACEi)", "Ibuprofen (NSAID)", "Furosemide"],
  },
  {
    label: "Interaction Check: CHF Quadruple Therapy",
    subtitle: "Enalapril (ACEi) + Spironolactone + Furosemide",
    drugs: ["Enalapril (ACEi)", "Spironolactone", "Furosemide"],
  },
  {
    label: "Interaction Check: Warfarin + Fluconazole",
    subtitle: "CYP2C9 bleeding risk & INR surge",
    drugs: ["Warfarin", "Fluconazole"],
  },
  {
    label: "Interaction Check: Dual Nephrotoxicity",
    subtitle: "Gentamicin + Vancomycin renal threshold check",
    drugs: ["Gentamicin", "Vancomycin"],
  },
  {
    label: "Interaction Check: ED + Nitrates Shock Risk",
    subtitle: "Sildenafil + Isosorbide Mononitrate / GTN",
    drugs: ["Sildenafil", "Isosorbide Mononitrate / GTN"],
  },
  {
    label: "Interaction Check: QT Prolongation",
    subtitle: "Amiodarone + Citalopram Torsades risk",
    drugs: ["Amiodarone", "Citalopram"],
  },
  {
    label: "Interaction Check: Methotrexate + Bactrim",
    subtitle: "Pancytopenia & folate antagonism alert",
    drugs: ["Methotrexate", "Bactrim (TMP-SMX)"],
  },
];

interface PaletteCommand {
  id: string;
  group:
    | "Workspaces"
    | "My Notes & Vault"
    | "Clinical Cases"
    | "Flashcard Decks"
    | "3D Anatomy Structures"
    | "SA STG Formulary"
    | "Drug Interactions"
    | "SA Ward Lexicon"
    | "Quick Actions"
    | "Exam Tracks";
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
  onOpenThemes,
  onOpenToolkit,
  onOpenBriefing,
  onOpenProfile,
  onChangeTrack,
  onOpenWardLexicon,
  sources = [],
  courseUploads = [],
  resourceVault = [],
  cases = [],
  decks = [],
  onOpenSourceInNotebook,
  onOpenCaseItem,
  onOpenDeckItem,
  pendingQueueCount = 0,
  onOpenOfflineQueue,
  onOpenFormularyDrug,
  onOpenDiagnosticsPreset,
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
        keywords: "calculator curb65 wells map shock index toolkit osce clinical",
        icon: Stethoscope,
        run: () => {
          onOpenToolkit();
          onClose();
        },
      },
      ...(onOpenBriefing
        ? ([
            {
              id: "act-readiness-briefing",
              group: "Quick Actions" as const,
              title: "Morning Rounds: Study Readiness Briefing",
              subtitle: "Due flashcards, exam countdown, tasks & weak spots at a glance",
              keywords: "briefing morning rounds readiness dashboard due exam weak spots",
              icon: Compass,
              run: () => {
                onOpenBriefing();
                onClose();
              },
            },
          ] as PaletteCommand[])
        : []),
      ...(onOpenThemes
        ? ([
            {
              id: "act-cozy-themes",
              group: "Quick Actions" as const,
              title: "Cozy Themes & Accent Colors",
              subtitle: "Switch between Matcha, Rose Oat, Lavender Mist, Warm Ivory & Night themes",
              keywords: "theme color palette matcha rose lavender ivory cozy accent",
              icon: Palette,
              run: () => {
                onOpenThemes();
                onClose();
              },
            },
          ] as PaletteCommand[])
        : []),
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
              id: "act-studylab-exam",
              group: "Quick Actions" as const,
              title: "Study Lab: Timed Q-Bank / Exam Simulator",
              subtitle: "Build and take timed SBA exam blocks",
              keywords: "exam simulator timed test qbank board",
              icon: Search,
              run: () => {
                onOpenStudyLabTab("exam_sim");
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
        : []),
      ...(onOpenOfflineQueue
        ? ([
            {
              id: "act-offline-queue",
              group: "Quick Actions" as const,
              title: "Open Offline Queue & Sync Hub",
              subtitle:
                pendingQueueCount > 0
                  ? `${pendingQueueCount} queued AI task${pendingQueueCount === 1 ? "" : "s"} waiting for sync`
                  : "Manage zero-signal downloads, 3D cache & backup",
              keywords: "offline sync queue ask later backup cache storage",
              icon: WifiOff,
              run: () => {
                onOpenOfflineQueue();
                onClose();
              },
            },
          ] as PaletteCommand[])
        : []),
      {
        id: "act-calm-breathe",
        group: "Quick Actions",
        title: "Take a Calm 4-7-8 Breathing Reset",
        subtitle: "Open MedArcade de-stress & guided breathing break",
        keywords: "breathe calm stress break relax arcade",
        icon: Wind,
        run: () => {
          onSelectView("arcade");
          onClose();
        },
      }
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

    if (onOpenWardLexicon) {
      SA_CLINICAL_LEXICON.forEach((entry) => {
        list.push({
          id: `lex-${entry.term}`,
          group: "SA Ward Lexicon",
          title: `${entry.term} · ${entry.expansion}`,
          subtitle: entry.wardTip,
          keywords: `${entry.term} ${entry.expansion} ${entry.context} ${entry.wardTip} lexicon sa abbreviation`,
          icon: BookOpen,
          run: () => {
            onOpenWardLexicon(entry.term);
            onClose();
          },
        });
      });
    }

    if (onOpenSourceInNotebook) {
      const seenTitles = new Set<string>();
      sources.forEach((src) => {
        const key = src.title.trim().toLowerCase();
        seenTitles.add(key);
        list.push({
          id: `src-${src.id}`,
          group: "My Notes & Vault",
          title: src.title,
          subtitle: `Notebook Source · ${src.selected ? "Active" : "Inactive"}`,
          keywords: `${src.title} ${src.kind} ${src.content} notebook note lecture`,
          icon: FileText,
          run: () => {
            onOpenSourceInNotebook({
              id: src.id,
              title: src.title,
              content: src.content,
              kind: src.kind,
            });
            onClose();
          },
        });
      });

      courseUploads.forEach((u) => {
        const key = u.title.trim().toLowerCase();
        if (seenTitles.has(key)) return;
        seenTitles.add(key);
        list.push({
          id: `course-${u.id}`,
          group: "My Notes & Vault",
          title: u.title,
          subtitle: `Main Course Upload · ${u.courseId}`,
          keywords: `${u.title} ${u.kind || ""} ${u.content} course upload lecture`,
          icon: FileText,
          run: () => {
            onOpenSourceInNotebook({
              title: u.title,
              content: u.content,
              kind: "lecture_notes",
            });
            onClose();
          },
        });
      });

      resourceVault.forEach((v) => {
        const key = v.title.trim().toLowerCase();
        if (seenTitles.has(key)) return;
        seenTitles.add(key);
        list.push({
          id: `vault-${v.id}`,
          group: "My Notes & Vault",
          title: v.title,
          subtitle: `Resources Vault · ${v.subjectTag}`,
          keywords: `${v.title} ${v.subjectTag} ${v.fileName} ${v.aiSummary || v.previewText} vault past paper`,
          icon: FileText,
          run: () => {
            onOpenSourceInNotebook({
              title: v.title,
              content: v.aiSummary || v.previewText,
              kind: "lecture_notes",
            });
            onClose();
          },
        });
      });
    }

    cases.forEach((c) => {
      list.push({
        id: `case-${c.id}`,
        group: "Clinical Cases",
        title: c.title,
        subtitle: `${c.blockWeek} · ${c.learningObjectives.length} LOs`,
        keywords: `${c.title} ${c.blockWeek} ${c.systemTag} ${c.patientVignette.slice(0, 220)} case pbl`,
        icon: FolderKanban,
        run: () => {
          if (onOpenCaseItem) {
            onOpenCaseItem(c);
          } else {
            onSelectView("cases");
          }
          onClose();
        },
      });
    });

    decks.forEach((d) => {
      const cardsCombined = d.cards
        .map((c) => `${c.front} ${c.back} ${c.clinicalPearl}`)
        .join(" ");
      list.push({
        id: `deck-${d.id}`,
        group: "Flashcard Decks",
        title: d.title,
        subtitle: `${d.specialty} · ${d.cards.length} cards`,
        keywords: `${d.title} ${d.specialty} ${cardsCombined} flashcard deck active recall`,
        icon: Layers,
        run: () => {
          if (onOpenDeckItem) {
            onOpenDeckItem(d.id);
          } else {
            onSelectView("recall");
          }
          onClose();
        },
      });
    });

    if (onOpenFormularyDrug) {
      SA_STG_FORMULARY.forEach((drug) => {
        list.push({
          id: `stg-${drug.name}`,
          group: "SA STG Formulary",
          title: `${drug.name} · ${drug.drugClass}`,
          subtitle: drug.adultDose,
          keywords: `${drug.name} ${drug.drugClass} ${drug.adultDose} ${drug.renalNote} ${drug.saPearl} stg formulary drug dose`,
          icon: Pill,
          run: () => {
            onOpenFormularyDrug(drug.name);
            onClose();
          },
        });
      });
    }

    if (onOpenDiagnosticsPreset) {
      INTERACTION_PALETTE_PRESETS.forEach((preset, idx) => {
        list.push({
          id: `ddi-${idx}`,
          group: "Drug Interactions",
          title: preset.label,
          subtitle: preset.subtitle,
          keywords: `${preset.label} ${preset.subtitle} ${preset.drugs.join(" ")} interaction rx safety`,
          icon: AlertTriangle,
          run: () => {
            onOpenDiagnosticsPreset(preset.drugs);
            onClose();
          },
        });
      });
    }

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
    onOpenThemes,
    onOpenToolkit,
    onOpenBriefing,
    onOpenProfile,
    onChangeTrack,
    onOpenWardLexicon,
    sources,
    courseUploads,
    resourceVault,
    cases,
    decks,
    onOpenSourceInNotebook,
    onOpenCaseItem,
    onOpenDeckItem,
    pendingQueueCount,
    onOpenOfflineQueue,
    onOpenFormularyDrug,
    onOpenDiagnosticsPreset,
    onClose,
  ]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return commands
        .filter(
          (c) =>
            c.group !== "3D Anatomy Structures" &&
            c.group !== "SA STG Formulary" &&
            c.group !== "Drug Interactions" &&
            c.group !== "SA Ward Lexicon" &&
            c.group !== "My Notes & Vault" &&
            c.group !== "Clinical Cases" &&
            c.group !== "Flashcard Decks"
        )
        .slice(0, 14);
    }
    return commands
      .filter(
        (c) =>
          c.title.toLowerCase().includes(q) ||
          c.subtitle.toLowerCase().includes(q) ||
          c.keywords.toLowerCase().includes(q)
      )
      .slice(0, 18);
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
      className="fixed inset-0 z-[60] flex items-start justify-center pt-[12vh] px-4 bg-black/50 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
        className="w-full max-w-xl rounded-2xl border border-[var(--border-bright)] bg-[var(--bg-surface)]/95 backdrop-blur-xl shadow-2xl overflow-hidden"
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-[var(--border-dim)]">
          <Search className="w-4 h-4 text-[var(--color-accent)] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to workspace, anatomy, SA abbreviation (TTO, WBOT), or setting..."
            className="flex-1 bg-transparent text-sm text-[var(--text-primary)] placeholder-[var(--text-muted)] outline-none"
          />
          <kbd className="hidden sm:inline-block px-1.5 py-0.5 rounded border border-[var(--border-dim)] text-[10px] font-mono text-[var(--text-muted)]">
            ESC
          </kbd>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-[var(--bg-elevated)] text-[var(--text-muted)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[55vh] overflow-y-auto p-2 space-y-1">
          {filtered.length === 0 ? (
            <div className="py-8 text-center text-xs text-[var(--text-muted)]">
              No matching command, note, or anatomical structure.
            </div>
          ) : (
            filtered.map((cmd, idx) => {
              const Icon = cmd.icon;
              const isSelected = idx === selectedIndex;
              const showGroupHeader =
                idx === 0 || filtered[idx - 1].group !== cmd.group;
              return (
                <React.Fragment key={cmd.id}>
                  {showGroupHeader && (
                    <div className="px-2.5 pt-2 pb-1 text-[10.5px] font-medium text-[var(--text-muted)]">
                      {cmd.group}
                    </div>
                  )}
                  <button
                    type="button"
                    onMouseEnter={() => setSelectedIndex(idx)}
                    onClick={cmd.run}
                    className={`w-full flex items-center justify-between gap-3 px-3 py-2 rounded-lg text-left transition-colors cursor-pointer ${
                      isSelected
                        ? "bg-[var(--bg-elevated)] border border-[var(--border-bright)] text-[var(--text-primary)]"
                        : "border border-transparent text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/60"
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 border ${
                          isSelected
                            ? "bg-[var(--bg-surface)] border-[var(--border-bright)] text-[var(--color-accent)]"
                            : "bg-[var(--bg-elevated)] border-[var(--border-dim)] text-[var(--text-muted)]"
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-medium truncate">{cmd.title}</div>
                        <div className="text-[11px] text-[var(--text-muted)] truncate">
                          {cmd.subtitle}
                        </div>
                      </div>
                    </div>
                  </button>
                </React.Fragment>
              );
            })
          )}
        </div>

        <div className="px-4 py-2 border-t border-[var(--border-dim)] bg-[var(--bg-elevated)]/60 flex items-center justify-between text-[10.5px] text-[var(--text-muted)]">
          <span>Search workspaces, notes, cases, decks, 3D anatomy &amp; SA lexicon</span>
          <span className="font-mono hidden sm:inline">↑↓ Navigate · ↵ Open</span>
        </div>
      </div>
    </div>
  );
};
