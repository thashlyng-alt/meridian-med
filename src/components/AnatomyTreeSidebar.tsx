import React, { useMemo, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  Crosshair,
  Eye,
  EyeOff,
  RotateCcw,
  Search,
  Target,
  X,
} from "lucide-react";
import { BODY_SYSTEMS } from "../data/seedData";
import { STRUCTURE_CATALOG, type AnatomicalStructureInfo } from "../data/anatomyCatalog";
import type { BodySystemId } from "../types";

export interface TreeGlbMeshEntry {
  displayName: string;
  structureId: string;
  system: Exclude<BodySystemId, "all">;
  systemLabel: string;
}

interface AnatomyTreeSidebarProps {
  isOpen: boolean;
  onClose: () => void;
  selectedStructureId?: string;
  selectedMeshName?: string | null;
  glbMeshEntries?: TreeGlbMeshEntry[];
  hiddenKeys?: string[];
  isolatedKey?: string | null;
  onSelectStructure: (
    struct: AnatomicalStructureInfo,
    meshName?: string | null
  ) => void;
  onIsolateStructure: (key: string) => void;
  onHideStructure: (key: string) => void;
  onUnhideStructure?: (key: string) => void;
  onRestoreAllHidden?: () => void;
  onFocusStructure?: (key: string) => void;
}

const DEFAULT_SYSTEM_LIMIT = 80;

export const AnatomyTreeSidebar: React.FC<AnatomyTreeSidebarProps> = ({
  isOpen,
  onClose,
  selectedStructureId,
  selectedMeshName,
  glbMeshEntries = [],
  hiddenKeys = [],
  isolatedKey = null,
  onSelectStructure,
  onIsolateStructure,
  onHideStructure,
  onUnhideStructure,
  onRestoreAllHidden,
  onFocusStructure,
}) => {
  const [filterQuery, setFilterQuery] = useState("");
  const [treeViewMode, setTreeViewMode] = useState<"glb" | "catalog">(
    () => (glbMeshEntries.length > 0 ? "glb" : "catalog")
  );
  const [collapsedSystems, setCollapsedSystems] = useState<
    Record<string, boolean>
  >({
    skeletal: false,
    muscular: true,
    cardiovascular: true,
    respiratory: true,
    nervous: true,
    digestive: true,
    renal: true,
  });
  const [systemLimits, setSystemLimits] = useState<Record<string, number>>({});

  const toggleSystemCollapse = (sysId: string) => {
    setCollapsedSystems((prev) => ({ ...prev, [sysId]: !prev[sysId] }));
  };

  const catalogList = useMemo(() => Object.values(STRUCTURE_CATALOG), []);
  const hasGlb = glbMeshEntries.length > 0;
  const activeMode = hasGlb && treeViewMode === "glb" ? "glb" : "catalog";

  const systemsTree = useMemo(() => {
    const q = filterQuery.trim().toLowerCase();
    return BODY_SYSTEMS.map((sys) => {
      if (activeMode === "glb") {
        const meshes = glbMeshEntries.filter((m) => {
          if (m.system !== sys.id) return false;
          if (!q) return true;
          return (
            m.displayName.toLowerCase().includes(q) ||
            m.systemLabel.toLowerCase().includes(q)
          );
        });
        return {
          ...sys,
          meshes,
          structures: [] as AnatomicalStructureInfo[],
          totalCount: meshes.length,
        };
      }

      const structures = catalogList.filter((s) => {
        if (s.system !== sys.id) return false;
        if (!q) return true;
        return (
          s.name.toLowerCase().includes(q) ||
          s.pinLabel.toLowerCase().includes(q) ||
          s.relations.toLowerCase().includes(q)
        );
      });
      return {
        ...sys,
        meshes: [] as TreeGlbMeshEntry[],
        structures,
        totalCount: structures.length,
      };
    }).filter((sys) => {
      if (sys.id === "integumentary" && sys.meshes.length === 0) return false;
      return q === "" || sys.totalCount > 0;
    });
  }, [activeMode, catalogList, filterQuery, glbMeshEntries]);

  if (!isOpen) return null;

  const isSearching = filterQuery.trim().length > 0;

  return (
    <div className="absolute top-16 left-3.5 bottom-24 z-30 w-80 max-w-[90vw] rounded-2xl bg-[var(--bg-surface)]/95 border border-[var(--border-dim)] shadow-2xl backdrop-blur-md flex flex-col overflow-hidden pointer-events-auto">
      {/* Header */}
      <div className="px-4 py-3 border-b border-[var(--border-dim)] flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-display text-xs font-semibold text-[var(--text-primary)] truncate">
            Z-Anatomy Structure Hierarchy
          </h3>
          <p className="text-[10px] text-[var(--text-muted)]">
            {hasGlb
              ? `${glbMeshEntries.length.toLocaleString()} live 3D parts across 8 systems`
              : "Hierarchical system and regional catalog"}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg hover:bg-[var(--bg-elevated)] text-[var(--text-muted)]"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Mode Switch + Search Filter */}
      <div className="p-3 border-b border-[var(--border-dim)] bg-[var(--bg-elevated)] space-y-2">
        {hasGlb && (
          <div className="grid grid-cols-2 gap-1 p-0.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-dim)]">
            <button
              type="button"
              onClick={() => setTreeViewMode("glb")}
              className={`py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                activeMode === "glb"
                  ? "bg-[var(--bg-surface)] text-[var(--color-accent)] shadow-2xs"
                  : "text-[var(--text-muted)]"
              }`}
            >
              3D Meshes ({glbMeshEntries.length})
            </button>
            <button
              type="button"
              onClick={() => setTreeViewMode("catalog")}
              className={`py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                activeMode === "catalog"
                  ? "bg-[var(--bg-surface)] text-[var(--color-accent)] shadow-2xs"
                  : "text-[var(--text-muted)]"
              }`}
            >
              Atlas Groups ({catalogList.length})
            </button>
          </div>
        )}

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={filterQuery}
            onChange={(e) => setFilterQuery(e.target.value)}
            placeholder="Filter bone, muscle, nerve, vessel..."
            className="w-full pl-8 pr-7 py-1.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none focus:border-[var(--color-accent)]"
          />
          {filterQuery && (
            <button
              type="button"
              onClick={() => setFilterQuery("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>

        {(hiddenKeys.length > 0 || isolatedKey) && (
          <div className="flex items-center justify-between gap-2 px-2 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/40 text-[10px] text-amber-800 dark:text-amber-200">
            <span className="truncate">
              {isolatedKey
                ? `Isolated: ${isolatedKey}`
                : `${hiddenKeys.length} hidden`}
            </span>
            {onRestoreAllHidden && (
              <button
                type="button"
                onClick={onRestoreAllHidden}
                className="inline-flex items-center gap-1 font-semibold underline shrink-0"
              >
                <RotateCcw className="w-2.5 h-2.5" />
                Restore
              </button>
            )}
          </div>
        )}
      </div>

      {/* Tree View Body */}
      <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
        {systemsTree.map((sys) => {
          const isCollapsed = !isSearching && Boolean(collapsedSystems[sys.id]);
          const limit = systemLimits[sys.id] || DEFAULT_SYSTEM_LIMIT;
          const visibleMeshes = isSearching
            ? sys.meshes.slice(0, 150)
            : sys.meshes.slice(0, limit);
          const remainingMeshes = sys.meshes.length - visibleMeshes.length;

          return (
            <div
              key={sys.id}
              className="rounded-xl border border-[var(--border-dim)] overflow-hidden"
            >
              <button
                type="button"
                onClick={() => toggleSystemCollapse(sys.id)}
                className="w-full px-3 py-2 bg-[var(--bg-elevated)] hover:brightness-95 flex items-center justify-between text-xs font-semibold text-[var(--text-primary)] transition-colors"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: sys.swatchHex }}
                  />
                  <span className="truncate">{sys.name}</span>
                  <span className="text-[10px] font-mono text-[var(--text-muted)] shrink-0">
                    ({sys.totalCount})
                  </span>
                </div>
                {isCollapsed ? (
                  <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                )}
              </button>

              {!isCollapsed && activeMode === "glb" && visibleMeshes.length > 0 && (
                <div className="p-1 space-y-0.5 bg-[var(--bg-surface)]">
                  {visibleMeshes.map((entry) => {
                    const isSelected = selectedMeshName === entry.displayName;
                    const isHidden = hiddenKeys.includes(entry.displayName);
                    const isIsolated = isolatedKey === entry.displayName;
                    const meta =
                      STRUCTURE_CATALOG[entry.structureId] ||
                      STRUCTURE_CATALOG.skeleton;

                    return (
                      <div
                        key={entry.displayName}
                        className={`group flex items-center justify-between gap-1 px-2 py-1.5 rounded-lg text-[11px] transition-colors ${
                          isSelected
                            ? "bg-[var(--color-accent-soft)] text-[var(--color-accent)] font-medium"
                            : isHidden
                            ? "opacity-45 text-[var(--text-muted)]"
                            : "hover:bg-[var(--bg-elevated)] text-[var(--text-primary)]"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => onSelectStructure(meta, entry.displayName)}
                          className="flex-1 text-left truncate"
                          title={entry.displayName}
                        >
                          {entry.displayName}
                        </button>
                        <div className="flex items-center gap-0.5 opacity-80 group-hover:opacity-100 shrink-0">
                          {onFocusStructure && (
                            <button
                              type="button"
                              onClick={() => {
                                onSelectStructure(meta, entry.displayName);
                                onFocusStructure(entry.displayName);
                              }}
                              title="Focus camera"
                              className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10"
                            >
                              <Crosshair className="w-3 h-3 text-[var(--text-muted)] hover:text-[var(--color-accent)]" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onIsolateStructure(entry.displayName)}
                            title={isIsolated ? "Un-isolate" : "Isolate structure"}
                            className={`p-1 rounded hover:bg-black/10 dark:hover:bg-white/10 ${
                              isIsolated ? "bg-[var(--color-accent-soft)]" : ""
                            }`}
                          >
                            <Target className="w-3 h-3 text-[var(--color-accent)]" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              isHidden && onUnhideStructure
                                ? onUnhideStructure(entry.displayName)
                                : onHideStructure(entry.displayName)
                            }
                            title={isHidden ? "Show structure" : "Hide structure"}
                            className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10"
                          >
                            {isHidden ? (
                              <Eye className="w-3 h-3 text-emerald-500" />
                            ) : (
                              <EyeOff className="w-3 h-3 text-rose-500" />
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })}

                  {remainingMeshes > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setSystemLimits((prev) => ({
                          ...prev,
                          [sys.id]: limit + 150,
                        }))
                      }
                      className="w-full py-1.5 text-[11px] font-medium text-[var(--color-accent)] hover:bg-[var(--bg-elevated)] rounded-lg"
                    >
                      Show more ({remainingMeshes} remaining)
                    </button>
                  )}
                </div>
              )}

              {!isCollapsed &&
                activeMode === "catalog" &&
                sys.structures.length > 0 && (
                  <div className="p-1 space-y-0.5 bg-[var(--bg-surface)]">
                    {sys.structures.map((struct) => {
                      const isSelected =
                        selectedStructureId === struct.id && !selectedMeshName;
                      const isHidden = hiddenKeys.includes(struct.id);
                      const isIsolated = isolatedKey === struct.id;
                      return (
                        <div
                          key={struct.id}
                          className={`group flex items-center justify-between gap-1 px-2.5 py-1.5 rounded-lg text-xs transition-colors ${
                            isSelected
                              ? "bg-[var(--color-accent-soft)] text-[var(--color-accent)] font-medium"
                              : isHidden
                              ? "opacity-45 text-[var(--text-muted)]"
                              : "hover:bg-[var(--bg-elevated)] text-[var(--text-primary)]"
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => onSelectStructure(struct)}
                            className="flex-1 text-left truncate"
                          >
                            {struct.name}
                          </button>
                          <div className="flex items-center gap-0.5 opacity-80 group-hover:opacity-100 shrink-0">
                            <button
                              type="button"
                              onClick={() => onIsolateStructure(struct.id)}
                              title={isIsolated ? "Un-isolate" : "Isolate structure"}
                              className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10"
                            >
                              <Target className="w-3 h-3 text-[var(--color-accent)]" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                isHidden && onUnhideStructure
                                  ? onUnhideStructure(struct.id)
                                  : onHideStructure(struct.id)
                              }
                              title={isHidden ? "Show structure" : "Hide structure"}
                              className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10"
                            >
                              {isHidden ? (
                                <Eye className="w-3 h-3 text-emerald-500" />
                              ) : (
                                <EyeOff className="w-3 h-3 text-rose-500" />
                              )}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
            </div>
          );
        })}
        {systemsTree.length === 0 && (
          <p className="text-xs text-[var(--text-muted)] text-center py-6">
            No matching anatomical structures found.
          </p>
        )}
      </div>
    </div>
  );
};
