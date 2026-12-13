import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  Download,
  GitBranch,
  Layers,
  Loader2,
  Plus,
  RotateCcw,
  Save,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import type {
  ExamTrack,
  PathwayCanvasEdge,
  PathwayCanvasGraph,
  PathwayCanvasNode,
  PathwayNodeColor,
  PathwayNodeShape,
} from "../types";

interface PathwayCanvasViewProps {
  track?: ExamTrack;
  externalSeed?: {
    centralTopic: string;
    branches: Array<{ title: string; nodes: string[]; clinicalLink: string }>;
  } | null;
  onClearExternalSeed?: () => void;
}

const STORAGE_KEY = "meridian_pathway_canvases_v1";

const STARTER_PRESETS: PathwayCanvasGraph[] = [
  {
    id: "brachial-plexus",
    title: "Brachial Plexus (C5–T1) & Terminal Branches",
    subtitle: "Roots, Trunks, Divisions, Cords & Nerves with Lesion Localizations",
    updatedAt: Date.now(),
    nodes: [
      { id: "r1", label: "Roots: C5 & C6", detail: "Upper Trunk formation; Erb-Duchenne palsy ('waiter's tip' C5/C6 tear).", shape: "pill", color: "accent", x: 80, y: 120 },
      { id: "r2", label: "Roots: C7", detail: "Middle Trunk continuation; wrist drop & triceps weakness if injured.", shape: "pill", color: "accent", x: 80, y: 240 },
      { id: "r3", label: "Roots: C8 & T1", detail: "Lower Trunk formation; Klumpke palsy / Horner syndrome (T1 sympathetic).", shape: "pill", color: "accent", x: 80, y: 360 },
      { id: "c1", label: "Lateral Cord", detail: "Contributions from Anterior divisions of Upper & Middle trunks (Musculocutaneous & Lateral Median).", shape: "rect", color: "emerald", x: 380, y: 150 },
      { id: "c2", label: "Posterior Cord", detail: "Posterior divisions of all 3 trunks (Axillary & Radial nerves).", shape: "rect", color: "amber", x: 380, y: 260 },
      { id: "c3", label: "Medial Cord", detail: "Continuation of Anterior division of Lower trunk (Ulnar nerve & Medial Median).", shape: "rect", color: "violet", x: 380, y: 370 },
      { id: "n1", label: "Musculocutaneous (C5–7)", detail: "Innervates anterior arm (biceps, brachialis); sensory lateral forearm.", shape: "callout", color: "accent", x: 690, y: 100 },
      { id: "n2", label: "Radial Nerve (C5–T1)", detail: "Posterior arm/forearm extension; injury at spiral groove causes wrist drop.", shape: "callout", color: "amber", x: 690, y: 220 },
      { id: "n3", label: "Median Nerve (C6–T1)", detail: "Hand flexors & thenar eminence; 'hand of benediction' / carpal tunnel.", shape: "callout", color: "emerald", x: 690, y: 330 },
      { id: "n4", label: "Ulnar Nerve (C8–T1)", detail: "Intrinsic hand muscles; 'claw hand' (4th/5th digits) & ulnar paradox.", shape: "callout", color: "violet", x: 690, y: 450 },
    ],
    edges: [
      { id: "e1", from: "r1", to: "c1", label: "Upper/Middle" },
      { id: "e2", from: "r2", to: "c2", label: "Posterior" },
      { id: "e3", from: "r3", to: "c3", label: "Lower" },
      { id: "e4", from: "c1", to: "n1", label: "Terminal" },
      { id: "e5", from: "c1", to: "n3", label: "Lateral root" },
      { id: "e6", from: "c2", to: "n2", label: "Terminal" },
      { id: "e7", from: "c3", to: "n3", label: "Medial root" },
      { id: "e8", from: "c3", to: "n4", label: "Terminal" },
    ],
  },
  {
    id: "coagulation-cascade",
    title: "Coagulation Cascade & Hemostasis Pathways",
    subtitle: "Intrinsic, Extrinsic Pathways, Common Pathway & Anticoagulant Targets",
    updatedAt: Date.now(),
    nodes: [
      { id: "ext", label: "Extrinsic Pathway (Factor VII)", detail: "Triggered by tissue factor (TF / Factor III) exposed on traumatized tissue.", shape: "rect", color: "crimson", x: 100, y: 100 },
      { id: "int", label: "Intrinsic Pathway (XII, XI, IX, VIII)", detail: "Contact activation; measured by APTT (heparin monitoring).", shape: "rect", color: "amber", x: 100, y: 320 },
      { id: "x", label: "Factor X Activation (Common Pathway)", detail: "Converging point where Factor Xa converts Prothrombin (II) to Thrombin (IIa).", shape: "diamond", color: "accent", x: 410, y: 210 },
      { id: "fib", label: "Fibrinogen (I) -> Fibrin Mesh", detail: "Thrombin cleaves fibrinogen into fibrin monomers, crosslinked by Factor XIII.", shape: "pill", color: "emerald", x: 700, y: 210 },
      { id: "target", label: "Anticoagulant Targets", detail: "Warfarin inhibits Vitamin K epoxide reductase (II, VII, IX, X, C, S); DOACs inhibit Xa or IIa.", shape: "callout", color: "violet", x: 410, y: 410 },
    ],
    edges: [
      { id: "ce1", from: "ext", to: "x", label: "Factor VIIa + TF" },
      { id: "ce2", from: "int", to: "x", label: "Factor VIIIa + IXa" },
      { id: "ce3", from: "x", to: "fib", label: "Xa + Va (Prothrombinase)" },
      { id: "ce4", from: "target", to: "x", label: "DOAC / Warfarin site" },
    ],
  },
  {
    id: "raas-feedback",
    title: "RAAS & Cardiorenal Feedback Loop",
    subtitle: "Renin, Angiotensinogen, AT-II, Aldosterone & Diuretic Mechanisms",
    updatedAt: Date.now(),
    nodes: [
      { id: "r", label: "Juxtaglomerular Apparatus (Renin)", detail: "Released in response to low renal perfusion, sympathetic tone, or macula densa NaCl drop.", shape: "pill", color: "amber", x: 80, y: 200 },
      { id: "ag", label: "Angiotensinogen -> Angiotensin I", detail: "Produced by liver; cleaved by renin in circulation.", shape: "rect", color: "accent", x: 330, y: 200 },
      { id: "atii", label: "Angiotensin II (ACE Action)", detail: "Powerful vasoconstrictor; stimulates aldosterone release & thirst.", shape: "diamond", color: "crimson", x: 600, y: 200 },
      { id: "ald", label: "Aldosterone (Adrenal Cortex)", detail: "Acts on distal convoluted tubule & collecting duct (ENaC & Na+/K+ ATPase upregulation).", shape: "callout", color: "emerald", x: 600, y: 400 },
    ],
    edges: [
      { id: "re1", from: "r", to: "ag", label: "Cleaves" },
      { id: "re2", from: "ag", to: "atii", label: "ACE (lungs)" },
      { id: "re3", from: "atii", to: "ald", label: "Stimulates" },
    ],
  },
];

export const PathwayCanvasView: React.FC<PathwayCanvasViewProps> = ({
  track = "uct_clinical",
  externalSeed = null,
  onClearExternalSeed,
}) => {
  const [graphs, setGraphs] = useState<PathwayCanvasGraph[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return STARTER_PRESETS;
  });

  const [activeGraphId, setActiveGraphId] = useState<string>(() => graphs[0]?.id || "brachial-plexus");
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [connectingSourceId, setConnectingSourceId] = useState<string | null>(null);

  // AI Generator state
  const [aiTopicInput, setAiTopicInput] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [showAiModal, setShowAiModal] = useState(false);

  // Dragging node state
  const draggingNodeRef = useRef<{ id: string; startX: number; startY: number; origX: number; origY: number } | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(graphs));
    } catch {
      // ignore
    }
  }, [graphs]);

  // Handle external seed import from NotebookWorkspace mind map
  useEffect(() => {
    if (!externalSeed) return;
    const now = Date.now();
    const newNodes: PathwayCanvasNode[] = [
      {
        id: "root-central",
        label: externalSeed.centralTopic,
        detail: "Central topic generated from study session.",
        shape: "pill",
        color: "accent",
        x: 100,
        y: 220,
      },
    ];
    const newEdges: PathwayCanvasEdge[] = [];
    externalSeed.branches.forEach((branch, bIdx) => {
      const bNodeId = `branch-${bIdx}`;
      const angle = (bIdx / Math.max(1, externalSeed.branches.length)) * Math.PI * 0.9 - Math.PI * 0.45;
      const bx = Math.round(420 + Math.cos(angle) * 240);
      const by = Math.round(220 + Math.sin(angle) * 180);

      newNodes.push({
        id: bNodeId,
        label: branch.title,
        detail: branch.clinicalLink || branch.nodes.join(" · "),
        shape: "rect",
        color: bIdx % 2 === 0 ? "emerald" : "violet",
        x: Math.max(60, Math.min(840, bx)),
        y: Math.max(60, Math.min(520, by)),
      });
      newEdges.push({
        id: `e-root-${bNodeId}`,
        from: "root-central",
        to: bNodeId,
        label: "Branch",
      });
    });

    const importedGraph: PathwayCanvasGraph = {
      id: `imported-${now}`,
      title: externalSeed.centralTopic,
      subtitle: "Imported from Notebook Studio Mind Map",
      updatedAt: now,
      nodes: newNodes,
      edges: newEdges,
    };

    setGraphs((prev) => [importedGraph, ...prev]);
    setActiveGraphId(importedGraph.id);
    if (onClearExternalSeed) onClearExternalSeed();
  }, [externalSeed, onClearExternalSeed]);

  const activeGraph = useMemo(
    () => graphs.find((g) => g.id === activeGraphId) || graphs[0] || STARTER_PRESETS[0],
    [graphs, activeGraphId]
  );

  const activeNode = useMemo(
    () => activeGraph.nodes.find((n: PathwayCanvasNode) => n.id === selectedNodeId) || null,
    [activeGraph, selectedNodeId]
  );

  const handleUpdateActiveGraph = (patch: Partial<PathwayCanvasGraph>) => {
    setGraphs((prev) =>
      prev.map((g) => (g.id === activeGraph.id ? { ...g, ...patch, updatedAt: Date.now() } : g))
    );
  };

  const handleAddNode = () => {
    const nowId = `node-${Date.now()}`;
    const newNode: PathwayCanvasNode = {
      id: nowId,
      label: "New Step / Structure",
      detail: "Add clinical details, mechanism, or exam pearl here.",
      shape: "rect",
      color: "accent",
      x: 350,
      y: 240,
    };
    handleUpdateActiveGraph({ nodes: [...activeGraph.nodes, newNode] });
    setSelectedNodeId(nowId);
  };

  const handleDeleteNode = (nodeId: string) => {
    handleUpdateActiveGraph({
      nodes: activeGraph.nodes.filter((n: PathwayCanvasNode) => n.id !== nodeId),
      edges: activeGraph.edges.filter((e: PathwayCanvasEdge) => e.from !== nodeId && e.to !== nodeId),
    });
    if (selectedNodeId === nodeId) setSelectedNodeId(null);
    if (connectingSourceId === nodeId) setConnectingSourceId(null);
  };

  const handleConnectOrSelect = (nodeId: string) => {
    if (!connectingSourceId) {
      setSelectedNodeId(nodeId);
    } else if (connectingSourceId === nodeId) {
      setConnectingSourceId(null);
    } else {
      // Create edge
      const exists = activeGraph.edges.some(
        (e: PathwayCanvasEdge) => (e.from === connectingSourceId && e.to === nodeId) || (e.from === nodeId && e.to === connectingSourceId)
      );
      if (!exists) {
        const newEdge: PathwayCanvasEdge = {
          id: `edge-${Date.now()}`,
          from: connectingSourceId,
          to: nodeId,
        };
        handleUpdateActiveGraph({ edges: [...activeGraph.edges, newEdge] });
      }
      setConnectingSourceId(null);
    }
  };

  const handleGenerateAiPathway = async (e: React.FormEvent) => {
    e.preventDefault();
    const topic = aiTopicInput.trim();
    if (!topic || aiLoading) return;
    setAiLoading(true);
    setAiError(null);
    try {
      const resp = await fetch("/api/ai/pathway-canvas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic, track }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || "Could not generate pathway canvas.");

      const now = Date.now();
      const newGraph: PathwayCanvasGraph = {
        id: `ai-graph-${now}`,
        title: data.title || topic,
        subtitle: data.subtitle || "AI Generated Pathway Canvas",
        updatedAt: now,
        nodes: Array.isArray(data.nodes) ? data.nodes : [],
        edges: Array.isArray(data.edges) ? data.edges : [],
      };
      setGraphs((prev) => [newGraph, ...prev]);
      setActiveGraphId(newGraph.id);
      setShowAiModal(false);
      setAiTopicInput("");
    } catch (err) {
      setAiError(err instanceof Error ? err.message : "Generation failed.");
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col min-w-0 h-full bg-[var(--bg-canvas)] overflow-hidden">
      {/* Top Header Bar */}
      <div className="px-4 py-3 border-b border-[var(--border-dim)] bg-[var(--bg-surface)] flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-[var(--color-accent-soft)] border border-[var(--color-accent)]/30 text-[var(--color-accent)] flex items-center justify-center shrink-0">
            <GitBranch className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h2 className="font-display text-sm font-bold text-[var(--text-primary)] truncate">
              {activeGraph.title}
            </h2>
            <p className="text-[11px] text-[var(--text-muted)] truncate">
              {activeGraph.subtitle}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <select
            value={activeGraphId}
            onChange={(e) => setActiveGraphId(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-xs font-medium text-[var(--text-primary)] cursor-pointer outline-none"
          >
            {graphs.map((g) => (
              <option key={g.id} value={g.id}>
                {g.title}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleAddNode}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-xs font-semibold hover:border-[var(--color-accent)] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-[var(--color-accent)]" />
            Add Node
          </button>

          <button
            type="button"
            onClick={() => setShowAiModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[var(--color-accent)] text-white text-xs font-semibold hover:brightness-110 cursor-pointer shadow-sm"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Generate with Gemini AI
          </button>
        </div>
      </div>

      {/* Main Canvas + Inspector Split */}
      <div className="flex-1 flex min-h-0 relative overflow-hidden">
        {/* Interactive SVG & HTML Node Canvas */}
        <div
          className="flex-1 relative overflow-auto bg-[var(--bg-canvas)] select-none"
          style={{
            backgroundImage: "radial-gradient(var(--border-dim) 1px, transparent 1px)",
            backgroundSize: "28px 28px",
          }}
        >
          <svg className="absolute inset-0 w-[1400px] h-[900px] pointer-events-none">
            {activeGraph.edges.map((edge: PathwayCanvasEdge) => {
              const src = activeGraph.nodes.find((n: PathwayCanvasNode) => n.id === edge.from);
              const tgt = activeGraph.nodes.find((n: PathwayCanvasNode) => n.id === edge.to);
              if (!src || !tgt) return null;
              const x1 = src.x + 90;
              const y1 = src.y + 36;
              const x2 = tgt.x + 90;
              const y2 = tgt.y + 36;
              const mx = (x1 + x2) / 2;
              const my = (y1 + y2) / 2;
              return (
                <g key={edge.id}>
                  <path
                    d={`M ${x1} ${y1} Q ${mx} ${y1} ${mx} ${my} T ${x2} ${y2}`}
                    fill="none"
                    stroke="var(--border-bright)"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                  />
                  {edge.label && (
                    <text
                      x={mx}
                      y={my - 8}
                      fill="var(--text-muted)"
                      fontSize="10"
                      fontFamily="sans-serif"
                      textAnchor="middle"
                      className="bg-[var(--bg-surface)] px-1"
                    >
                      {edge.label}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>

          {/* Nodes */}
          <div className="relative w-[1400px] h-[900px] p-6">
            {activeGraph.nodes.map((node: PathwayCanvasNode) => {
              const isSelected = selectedNodeId === node.id;
              const isConnecting = connectingSourceId === node.id;
              const colorCls =
                node.color === "emerald"
                  ? "bg-emerald-500/15 border-emerald-500/60 text-emerald-900 dark:text-emerald-200"
                  : node.color === "amber"
                  ? "bg-amber-500/15 border-amber-500/60 text-amber-900 dark:text-amber-200"
                  : node.color === "violet"
                  ? "bg-violet-500/15 border-violet-500/60 text-violet-900 dark:text-violet-200"
                  : node.color === "crimson"
                  ? "bg-rose-500/15 border-rose-500/60 text-rose-900 dark:text-rose-200"
                  : "bg-[var(--bg-surface)] border-[var(--color-accent)]/50 text-[var(--text-primary)]";

              const shapeCls =
                node.shape === "pill"
                  ? "rounded-full px-5 py-2.5 text-center"
                  : node.shape === "diamond"
                  ? "rounded-xl p-3 text-center rotate-0"
                  : node.shape === "callout"
                  ? "rounded-2xl p-3.5 border-l-4 border-l-[var(--color-accent)]"
                  : "rounded-xl p-3.5";

              return (
                <div
                  key={node.id}
                  onPointerDown={(e) => {
                    if ((e.target as HTMLElement).closest("button")) return;
                    e.currentTarget.setPointerCapture(e.pointerId);
                    draggingNodeRef.current = {
                      id: node.id,
                      startX: e.clientX,
                      startY: e.clientY,
                      origX: node.x,
                      origY: node.y,
                    };
                  }}
                  onPointerMove={(e) => {
                    if (!draggingNodeRef.current || draggingNodeRef.current.id !== node.id) return;
                    const dx = e.clientX - draggingNodeRef.current.startX;
                    const dy = e.clientY - draggingNodeRef.current.startY;
                    const nx = Math.max(16, Math.min(1220, draggingNodeRef.current.origX + dx));
                    const ny = Math.max(16, Math.min(780, draggingNodeRef.current.origY + dy));
                    handleUpdateActiveGraph({
                      nodes: activeGraph.nodes.map((n: PathwayCanvasNode) => (n.id === node.id ? { ...n, x: nx, y: ny } : n)),
                    });
                  }}
                  onPointerUp={(e) => {
                    if (!draggingNodeRef.current) return;
                    try {
                      e.currentTarget.releasePointerCapture(e.pointerId);
                    } catch {
                      // ignore
                    }
                    draggingNodeRef.current = null;
                  }}
                  style={{ left: node.x, top: node.y, width: 210, touchAction: "none" }}
                  onClick={() => handleConnectOrSelect(node.id)}
                  className={`absolute z-10 border shadow-lg cursor-grab active:cursor-grabbing transition-shadow ${colorCls} ${shapeCls} ${
                    isSelected ? "ring-2 ring-[var(--color-accent)] shadow-xl" : ""
                  } ${isConnecting ? "ring-2 ring-amber-500 animate-pulse" : ""}`}
                >
                  <div className="flex items-start justify-between gap-1.5">
                    <span className="font-display text-xs font-bold truncate">{node.label}</span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setConnectingSourceId(isConnecting ? null : node.id);
                      }}
                      title="Connect node to another"
                      className="p-0.5 rounded text-[var(--text-muted)] hover:text-[var(--color-accent)] cursor-pointer"
                    >
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                  <p className="text-[11px] text-[var(--text-muted)] line-clamp-2 mt-1">
                    {node.detail}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Inspector Sidebar for Selected Node */}
        {activeNode && (
          <div className="w-[320px] shrink-0 border-l border-[var(--border-dim)] bg-[var(--bg-surface)] p-4 flex flex-col gap-4 overflow-y-auto z-20">
            <div className="flex items-center justify-between gap-2 border-b border-[var(--border-dim)] pb-3">
              <span className="text-xs font-bold text-[var(--color-accent)] uppercase tracking-wider">
                Node Inspector
              </span>
              <button
                type="button"
                onClick={() => setSelectedNodeId(null)}
                className="p-1 rounded-lg hover:bg-[var(--bg-elevated)] text-[var(--text-muted)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-[11px] font-medium text-[var(--text-muted)] mb-1">
                  Node Title / Label
                </label>
                <input
                  type="text"
                  value={activeNode.label}
                  onChange={(e) => {
                    const val = e.target.value;
                    handleUpdateActiveGraph({
                      nodes: activeGraph.nodes.map((n: PathwayCanvasNode) => (n.id === activeNode.id ? { ...n, label: val } : n)),
                    });
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-xs font-medium text-[var(--text-primary)] outline-none focus:border-[var(--color-accent)]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[var(--text-muted)] mb-1">
                  Clinical Detail &amp; Pearls
                </label>
                <textarea
                  rows={4}
                  value={activeNode.detail}
                  onChange={(e) => {
                    const val = e.target.value;
                    handleUpdateActiveGraph({
                      nodes: activeGraph.nodes.map((n: PathwayCanvasNode) => (n.id === activeNode.id ? { ...n, detail: val } : n)),
                    });
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)] outline-none focus:border-[var(--color-accent)] resize-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10.5px] font-medium text-[var(--text-muted)] mb-1">
                    Shape
                  </label>
                  <select
                    value={activeNode.shape}
                    onChange={(e) => {
                      const shape = e.target.value as PathwayNodeShape;
                      handleUpdateActiveGraph({
                        nodes: activeGraph.nodes.map((n: PathwayCanvasNode) => (n.id === activeNode.id ? { ...n, shape } : n)),
                      });
                    }}
                    className="w-full px-2 py-1.5 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-xs cursor-pointer"
                  >
                    <option value="rect">Rectangle</option>
                    <option value="pill">Pill</option>
                    <option value="callout">Callout</option>
                    <option value="diamond">Diamond</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10.5px] font-medium text-[var(--text-muted)] mb-1">
                    Theme Color
                  </label>
                  <select
                    value={activeNode.color}
                    onChange={(e) => {
                      const color = e.target.value as PathwayNodeColor;
                      handleUpdateActiveGraph({
                        nodes: activeGraph.nodes.map((n: PathwayCanvasNode) => (n.id === activeNode.id ? { ...n, color } : n)),
                      });
                    }}
                    className="w-full px-2 py-1.5 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-xs cursor-pointer"
                  >
                    <option value="accent">Blue Accent</option>
                    <option value="emerald">Emerald Green</option>
                    <option value="amber">Amber Gold</option>
                    <option value="violet">Violet Purple</option>
                    <option value="crimson">Crimson Red</option>
                  </select>
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleDeleteNode(activeNode.id)}
                className="w-full mt-4 py-2 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-400 text-xs font-semibold hover:bg-rose-500/20 cursor-pointer flex items-center justify-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete Node
              </button>
            </div>
          </div>
        )}
      </div>

      {/* AI Generator Modal */}
      {showAiModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-[var(--bg-surface)] rounded-3xl border border-[var(--border-dim)] p-6 max-w-md w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-10 h-10 rounded-2xl bg-[var(--color-accent-soft)] text-[var(--color-accent)] flex items-center justify-center">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display text-sm font-bold text-[var(--text-primary)]">
                    Generate Pathway with Gemini AI
                  </h3>
                  <p className="text-xs text-[var(--text-muted)]">
                    Enter any medical topic, pathway, or pathophysiology loop
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAiModal(false)}
                className="p-1.5 rounded-lg hover:bg-[var(--bg-elevated)] text-[var(--text-muted)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleGenerateAiPathway} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                  Topic or Clinical Process
                </label>
                <input
                  type="text"
                  autoFocus
                  value={aiTopicInput}
                  onChange={(e) => setAiTopicInput(e.target.value)}
                  placeholder="e.g., Heart Failure pathophysiology, Nephron Na reabsorption..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)] outline-none focus:border-[var(--color-accent)]"
                />
              </div>

              {aiError && (
                <p className="text-xs text-rose-600 dark:text-rose-400">{aiError}</p>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAiModal(false)}
                  className="px-4 py-2 rounded-xl border border-[var(--border-dim)] text-xs font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={aiLoading || !aiTopicInput.trim()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--color-accent)] text-white text-xs font-semibold hover:brightness-110 disabled:opacity-50 cursor-pointer shadow-sm"
                >
                  {aiLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                  {aiLoading ? "Generating Canvas..." : "Generate Pathway"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
