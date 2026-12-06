import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  Check,
  CheckCircle2,
  Eraser,
  Eye,
  Gamepad2,
  Grid3X3,
  Lightbulb,
  Loader2,
  Pill,
  RotateCcw,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  Wind,
  XCircle,
  Zap,
} from "lucide-react";
import type {
  ClinicalCase,
  NotebookSource,
  UserProfile,
  WeakSpotTopic,
} from "../types";
import {
  buildCrosswordLayout,
  DEFAULT_CROSSWORD_BANK,
  type BuiltCrossword,
  type PlacedClue,
} from "../utils/crosswordBuilder";

interface MedArcadeProps {
  profile: UserProfile;
  sources?: NotebookSource[];
  cases?: ClinicalCase[];
  onLogWeakSpot?: (
    topic: string,
    source: WeakSpotTopic["source"],
    detail: string
  ) => void;
}

type ArcadeActivity = "crossword" | "blitz" | "ecg" | "antibiotics" | "breathe";

interface BlitzCase {
  id: string;
  discipline: string;
  vignette: string;
  options: string[];
  correctIndex: number;
  pearl: string;
}

const BLITZ_CASES: BlitzCase[] = [
  {
    id: "b1",
    discipline: "Emergency Medicine",
    vignette:
      "A 56-year-old male with severe crushing chest pain has 3mm ST-elevation in leads II, III, and aVF with reciprocal I and aVL depression. Which coronary artery is occluded?",
    options: [
      "Right Coronary Artery (RCA)",
      "Left Anterior Descending (LAD)",
      "Left Circumflex (LCx)",
      "Left Main Stem",
    ],
    correctIndex: 0,
    pearl:
      "Inferior STEMI = RCA in 85–90% of cases (right dominant). Beware right ventricular involvement—avoid nitrates if RV infarcted!",
  },
  {
    id: "b2",
    discipline: "Renal & Electrolytes",
    vignette:
      "A patient with CKD Stage 5 presents with profound weakness. ECG shows tall peaked symmetrical T-waves and PR prolongation. What is the immediate first IV medication to administer?",
    options: [
      "10% Calcium Gluconate IV",
      "Actrapid Insulin + Dextrose",
      "Salbutamol Nebulization",
      "Sodium Polystyrene (Resonium)",
    ],
    correctIndex: 0,
    pearl:
      "Calcium gluconate does NOT lower serum potassium; it immediately stabilizes the myocardial membrane to prevent fatal ventricular arrhythmias.",
  },
  {
    id: "b3",
    discipline: "Neurology",
    vignette:
      "A patient presents with sudden severe vertigo, hoarseness, dysphagia, ipsilateral Horner syndrome, and loss of pain/temp on the left face and right body. Where is the lesion?",
    options: [
      "Lateral Medulla (PICA / Wallenberg)",
      "Medial Medulla (ASA)",
      "Midbrain (Weber syndrome)",
      "Lateral Pons (AICA)",
    ],
    correctIndex: 0,
    pearl:
      "Wallenberg syndrome: PICA occlusion affects nucleus ambiguus (CN IX/X - hoarseness/dysphagia), spinal trigeminal nucleus, and spinothalamic tract.",
  },
  {
    id: "b4",
    discipline: "Infectious Diseases / SA STG",
    vignette:
      "A 32-year-old HIV-positive patient (CD4 = 28) presents with subacute headache and fever. India ink on CSF reveals encapsulated budding yeasts. What is the induction regimen?",
    options: [
      "Amphotericin B IV + Flucytosine PO x 1 week",
      "Fluconazole 400mg PO daily x 6 weeks",
      "Ceftriaxone 2g IV + Dexamethasone",
      "Co-trimoxazole high dose IV",
    ],
    correctIndex: 0,
    pearl:
      "Cryptococcal meningitis induction per current SA STG: Amphotericin B deoxycholate 1 mg/kg/d IV + Flucytosine 100 mg/kg/d PO x 7 days, followed by Fluconazole.",
  },
];

interface EcgRhythm {
  title: string;
  description: string;
  rate: string;
  aclsAction: string;
  isShockable: boolean;
}

const ECG_RHYTHMS: EcgRhythm[] = [
  {
    title: "Ventricular Fibrillation (VF)",
    description:
      "Disorganized, chaotic polymorphic waveforms without identifiable QRS complexes or P waves.",
    rate: "Chaotic (> 300 bpm)",
    aclsAction:
      "Immediate unsynchronized defibrillation (200J biphasic) + CPR. SHOCKABLE.",
    isShockable: true,
  },
  {
    title: "Pulseless Electrical Activity (PEA)",
    description:
      "Organized electrical activity on monitor but no palpable central pulse.",
    rate: "Variable",
    aclsAction:
      "Continuous high-quality CPR + IV Adrenaline 1mg every 3-5 min. NOT shockable. Treat 5Hs & 5Ts.",
    isShockable: false,
  },
  {
    title: "Ventricular Tachycardia (Pulseless VT)",
    description:
      "Wide regular monomorphic QRS complexes (> 120ms) with AV dissociation.",
    rate: "150–250 bpm",
    aclsAction:
      "Defibrillate immediately (200J biphasic). If pulse present with stability: Amiodarone.",
    isShockable: true,
  },
  {
    title: "Complete 3rd Degree AV Block",
    description:
      "Complete dissociation between regular P-waves and independent, slow ventricular escape rhythm.",
    rate: "30–45 bpm",
    aclsAction:
      "Atropine 500µg (often ineffective), Transcutaneous / Transvenous pacing, Dopamine/Adrenaline.",
    isShockable: false,
  },
];

interface BugDrugPair {
  pathogen: string;
  setting: string;
  saTreatment: string;
}

const BUG_DRUG_PAIRS: BugDrugPair[] = [
  {
    pathogen: "Pseudomonas aeruginosa",
    setting: "Hospital-Acquired Pneumonia",
    saTreatment: "Piperacillin-Tazobactam (Tazocin) or Meropenem",
  },
  {
    pathogen: "Methicillin-Resistant S. aureus (MRSA)",
    setting: "Severe skin/sepsis",
    saTreatment: "Vancomycin IV (trough target 15-20 mcg/mL)",
  },
  {
    pathogen: "Clostridioides difficile",
    setting: "Post-antibiotic colitis",
    saTreatment: "Vancomycin 125 mg PO 6-hourly (or Oral Metronidazole)",
  },
  {
    pathogen: "Mycoplasma pneumoniae",
    setting: "Atypical Community Pneumonia",
    saTreatment:
      "Azithromycin 500 mg PO daily (covers cell-wall-deficient bug)",
  },
  {
    pathogen: "Listeria monocytogenes",
    setting: "Meningitis in neonates / >50yo",
    saTreatment:
      "Ampicillin 2 g IV 4-hourly (Ceftriaxone lacks Listeria coverage)",
  },
];

const cellKey = (r: number, c: number) => `${r},${c}`;
const clueId = (dir: "across" | "down", num: number) => `${dir}-${num}`;

function clueContainsCell(clue: PlacedClue, row: number, col: number): boolean {
  if (clue.direction === "across") {
    return (
      row === clue.row && col >= clue.col && col < clue.col + clue.word.length
    );
  }
  return (
    col === clue.col && row >= clue.row && row < clue.row + clue.word.length
  );
}

function playArcadeChime(kind: "word" | "victory") {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = kind === "victory" ? [523.25, 659.25, 783.99, 1046.5] : [587.33, 880];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      const start = ctx.currentTime + idx * 0.08;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.07, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.26);
    });
    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 800);
  } catch {
    // Audio playback unavailable
  }
}

export const MedArcade: React.FC<MedArcadeProps> = ({
  profile,
  sources = [],
  cases = [],
  onLogWeakSpot,
}) => {
  const [activity, setActivity] = useState<ArcadeActivity>("crossword");
  const [muted, setMuted] = useState(false);

  // Crossword State
  const [activeBankId, setActiveBankId] = useState<string>(
    DEFAULT_CROSSWORD_BANK[0].id
  );
  const [puzzle, setPuzzle] = useState<BuiltCrossword>(() =>
    buildCrosswordLayout(
      DEFAULT_CROSSWORD_BANK[0].title,
      DEFAULT_CROSSWORD_BANK[0].entries
    )
  );
  const [userGrid, setUserGrid] = useState<Record<string, string>>({});
  const [checkedWrong, setCheckedWrong] = useState<Record<string, boolean>>({});
  const [revealedCells, setRevealedCells] = useState<Record<string, boolean>>(
    {}
  );
  const [selectedCell, setSelectedCell] = useState<{
    row: number;
    col: number;
  } | null>(() => {
    const first = puzzle.across[0] || puzzle.down[0];
    return first ? { row: first.row, col: first.col } : null;
  });
  const [activeDirection, setActiveDirection] = useState<"across" | "down">(
    () => (puzzle.across.length > 0 ? "across" : "down")
  );
  const [topicInput, setTopicInput] = useState("");
  const [generatingCrossword, setGeneratingCrossword] = useState(false);
  const [crosswordError, setCrosswordError] = useState<string | null>(null);
  const inputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const prevSolvedCountRef = useRef(0);

  // Blitz State
  const [blitzIdx, setBlitzIdx] = useState(0);
  const [selectedOpt, setSelectedOpt] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);

  // ECG Rush State
  const [ecgIdx, setEcgIdx] = useState(0);
  const [ecgAnswered, setEcgAnswered] = useState<boolean | null>(null);

  // Bug-Drug State
  const [bugIdx, setBugIdx] = useState(0);
  const [revealedDrug, setRevealedDrug] = useState(false);

  // 4-7-8 Breathing
  const [breathing, setBreathing] = useState(false);
  const [breathState, setBreathState] = useState<{
    phase: "Inhale" | "Hold" | "Exhale";
    seconds: number;
  }>({ phase: "Inhale", seconds: 4 });

  useEffect(() => {
    if (!breathing) return;
    const interval = setInterval(() => {
      setBreathState((prev) => {
        if (prev.seconds > 1) {
          return { ...prev, seconds: prev.seconds - 1 };
        }
        if (prev.phase === "Inhale") return { phase: "Hold", seconds: 7 };
        if (prev.phase === "Hold") return { phase: "Exhale", seconds: 8 };
        return { phase: "Inhale", seconds: 4 };
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [breathing]);

  const selectedSources = useMemo(
    () => sources.filter((s) => s.selected),
    [sources]
  );

  const allClues = useMemo(
    () => [...puzzle.across, ...puzzle.down],
    [puzzle]
  );

  const activeClue = useMemo<PlacedClue | null>(() => {
    if (!selectedCell) return puzzle.across[0] || puzzle.down[0] || null;
    const primaryList =
      activeDirection === "across" ? puzzle.across : puzzle.down;
    const secondaryList =
      activeDirection === "across" ? puzzle.down : puzzle.across;
    return (
      primaryList.find((c) =>
        clueContainsCell(c, selectedCell.row, selectedCell.col)
      ) ||
      secondaryList.find((c) =>
        clueContainsCell(c, selectedCell.row, selectedCell.col)
      ) ||
      null
    );
  }, [selectedCell, activeDirection, puzzle]);

  const solvedClueIds = useMemo(() => {
    const solved = new Set<string>();
    for (const clue of allClues) {
      let ok = true;
      for (let i = 0; i < clue.word.length; i++) {
        const r = clue.row + (clue.direction === "down" ? i : 0);
        const c = clue.col + (clue.direction === "across" ? i : 0);
        if ((userGrid[cellKey(r, c)] || "") !== clue.word[i]) {
          ok = false;
          break;
        }
      }
      if (ok) solved.add(clueId(clue.direction, clue.number));
    }
    return solved;
  }, [allClues, userGrid]);

  const totalLetters = useMemo(() => {
    let count = 0;
    for (const row of puzzle.grid) {
      for (const cell of row) {
        if (cell.letter) count += 1;
      }
    }
    return count;
  }, [puzzle.grid]);

  const filledCorrectCount = useMemo(() => {
    let count = 0;
    for (const row of puzzle.grid) {
      for (const cell of row) {
        if (
          cell.letter &&
          (userGrid[cellKey(cell.row, cell.col)] || "") === cell.letter
        ) {
          count += 1;
        }
      }
    }
    return count;
  }, [puzzle.grid, userGrid]);

  const isPuzzleComplete =
    totalLetters > 0 && filledCorrectCount === totalLetters;

  useEffect(() => {
    if (solvedClueIds.size > prevSolvedCountRef.current && !muted) {
      playArcadeChime(isPuzzleComplete ? "victory" : "word");
    }
    prevSolvedCountRef.current = solvedClueIds.size;
  }, [solvedClueIds.size, isPuzzleComplete, muted]);

  const focusCell = (row: number, col: number) => {
    setSelectedCell({ row, col });
    requestAnimationFrame(() => {
      inputRefs.current[cellKey(row, col)]?.focus({ preventScroll: true });
    });
  };

  const applyNewPuzzle = (next: BuiltCrossword, bankId: string) => {
    setPuzzle(next);
    setActiveBankId(bankId);
    setUserGrid({});
    setCheckedWrong({});
    setRevealedCells({});
    prevSolvedCountRef.current = 0;
    const first = next.across[0] || next.down[0];
    if (first) {
      setSelectedCell({ row: first.row, col: first.col });
      setActiveDirection(first.direction);
      requestAnimationFrame(() => {
        inputRefs.current[cellKey(first.row, first.col)]?.focus({
          preventScroll: true,
        });
      });
    } else {
      setSelectedCell(null);
    }
  };

  const loadPresetBank = (bankId: string) => {
    const bank =
      DEFAULT_CROSSWORD_BANK.find((b) => b.id === bankId) ||
      DEFAULT_CROSSWORD_BANK[0];
    setCrosswordError(null);
    applyNewPuzzle(buildCrosswordLayout(bank.title, bank.entries), bank.id);
  };

  const generateFromNotes = async () => {
    setGeneratingCrossword(true);
    setCrosswordError(null);
    try {
      const res = await fetch("/api/ai/crossword", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sources: selectedSources.map((s) => ({
            title: s.title,
            content: s.content,
          })),
          cases: cases.slice(0, 4).map((c) => ({
            title: c.title,
            learningObjectives: c.learningObjectives,
          })),
          topic: topicInput.trim(),
          track: profile.yearLabel || "uct_clinical",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Could not generate crossword.");
      }
      const built = buildCrosswordLayout(
        data.title || "Custom Study Crossword",
        Array.isArray(data.entries) ? data.entries : []
      );
      if (built.across.length + built.down.length < 3) {
        throw new Error(
          "Generated words did not intersect enough to form a grid. Try again or enter a narrower topic."
        );
      }
      applyNewPuzzle(built, "custom");
    } catch (err) {
      setCrosswordError(
        err instanceof Error ? err.message : "Crossword generation failed."
      );
    } finally {
      setGeneratingCrossword(false);
    }
  };

  const selectClue = (clue: PlacedClue) => {
    setActiveDirection(clue.direction);
    // Jump to first empty letter in clue, or start cell if already filled
    for (let i = 0; i < clue.word.length; i++) {
      const r = clue.row + (clue.direction === "down" ? i : 0);
      const c = clue.col + (clue.direction === "across" ? i : 0);
      if (!userGrid[cellKey(r, c)]) {
        focusCell(r, c);
        return;
      }
    }
    focusCell(clue.row, clue.col);
  };

  const handleCellSelect = (row: number, col: number) => {
    const hasAcross = puzzle.across.some((c) => clueContainsCell(c, row, col));
    const hasDown = puzzle.down.some((c) => clueContainsCell(c, row, col));
    if (
      selectedCell &&
      selectedCell.row === row &&
      selectedCell.col === col &&
      hasAcross &&
      hasDown
    ) {
      setActiveDirection((d) => (d === "across" ? "down" : "across"));
    } else if (activeDirection === "across" && !hasAcross && hasDown) {
      setActiveDirection("down");
    } else if (activeDirection === "down" && !hasDown && hasAcross) {
      setActiveDirection("across");
    }
    setSelectedCell({ row, col });
  };

  const stepWithinActiveClue = (row: number, col: number, delta: 1 | -1) => {
    const dir = activeClue?.direction || activeDirection;
    const nextR = row + (dir === "down" ? delta : 0);
    const nextC = col + (dir === "across" ? delta : 0);
    if (
      nextR >= 0 &&
      nextR < puzzle.rows &&
      nextC >= 0 &&
      nextC < puzzle.cols &&
      puzzle.grid[nextR]?.[nextC]?.letter
    ) {
      focusCell(nextR, nextC);
    }
  };

  const setCellLetter = (row: number, col: number, raw: string) => {
    const cleaned = raw.toUpperCase().replace(/[^A-Z]/g, "");
    const letter = cleaned ? cleaned[cleaned.length - 1] : "";
    const k = cellKey(row, col);
    setUserGrid((prev) => ({ ...prev, [k]: letter }));
    setCheckedWrong((prev) => {
      if (!prev[k]) return prev;
      const next = { ...prev };
      delete next[k];
      return next;
    });
    if (letter) {
      stepWithinActiveClue(row, col, 1);
    }
  };

  const moveNearestCell = (
    row: number,
    col: number,
    dr: number,
    dc: number
  ) => {
    let r = row + dr;
    let c = col + dc;
    while (r >= 0 && r < puzzle.rows && c >= 0 && c < puzzle.cols) {
      if (puzzle.grid[r]?.[c]?.letter) {
        if (dr !== 0) {
          const hasDown = puzzle.down.some((cl) => clueContainsCell(cl, r, c));
          if (hasDown) setActiveDirection("down");
        } else if (dc !== 0) {
          const hasAcross = puzzle.across.some((cl) =>
            clueContainsCell(cl, r, c)
          );
          if (hasAcross) setActiveDirection("across");
        }
        focusCell(r, c);
        return;
      }
      r += dr;
      c += dc;
    }
  };

  const handleCellKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    row: number,
    col: number
  ) => {
    if (e.key === "Backspace") {
      e.preventDefault();
      const k = cellKey(row, col);
      if (userGrid[k]) {
        setUserGrid((prev) => ({ ...prev, [k]: "" }));
        setCheckedWrong((prev) => {
          if (!prev[k]) return prev;
          const next = { ...prev };
          delete next[k];
          return next;
        });
      } else {
        const dir = activeClue?.direction || activeDirection;
        const prevR = row - (dir === "down" ? 1 : 0);
        const prevC = col - (dir === "across" ? 1 : 0);
        if (
          prevR >= 0 &&
          prevC >= 0 &&
          puzzle.grid[prevR]?.[prevC]?.letter
        ) {
          const pk = cellKey(prevR, prevC);
          setUserGrid((prev) => ({ ...prev, [pk]: "" }));
          focusCell(prevR, prevC);
        }
      }
      return;
    }

    if (e.key === "ArrowRight") {
      e.preventDefault();
      moveNearestCell(row, col, 0, 1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      moveNearestCell(row, col, 0, -1);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      moveNearestCell(row, col, 1, 0);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      moveNearestCell(row, col, -1, 0);
    } else if (e.key === " ") {
      e.preventDefault();
      const hasAcross = puzzle.across.some((c) => clueContainsCell(c, row, col));
      const hasDown = puzzle.down.some((c) => clueContainsCell(c, row, col));
      if (hasAcross && hasDown) {
        setActiveDirection((d) => (d === "across" ? "down" : "across"));
      }
    } else if (e.key === "Enter") {
      e.preventDefault();
      const unsolved = allClues.find(
        (c) => !solvedClueIds.has(clueId(c.direction, c.number))
      );
      if (unsolved) selectClue(unsolved);
    }
  };

  const handleCheckPuzzle = () => {
    const wrong: Record<string, boolean> = {};
    for (const row of puzzle.grid) {
      for (const cell of row) {
        if (!cell.letter) continue;
        const k = cellKey(cell.row, cell.col);
        const val = userGrid[k] || "";
        if (val && val !== cell.letter) {
          wrong[k] = true;
        }
      }
    }
    setCheckedWrong(wrong);
  };

  const handleHintLetter = () => {
    const target = selectedCell
      ? puzzle.grid[selectedCell.row]?.[selectedCell.col]
      : null;
    if (target && target.letter) {
      const k = cellKey(target.row, target.col);
      setUserGrid((prev) => ({ ...prev, [k]: target.letter! }));
      setRevealedCells((prev) => ({ ...prev, [k]: true }));
      setCheckedWrong((prev) => {
        const next = { ...prev };
        delete next[k];
        return next;
      });
      stepWithinActiveClue(target.row, target.col, 1);
      return;
    }
    if (activeClue) {
      for (let i = 0; i < activeClue.word.length; i++) {
        const r = activeClue.row + (activeClue.direction === "down" ? i : 0);
        const c = activeClue.col + (activeClue.direction === "across" ? i : 0);
        const k = cellKey(r, c);
        if ((userGrid[k] || "") !== activeClue.word[i]) {
          setUserGrid((prev) => ({ ...prev, [k]: activeClue.word[i] }));
          setRevealedCells((prev) => ({ ...prev, [k]: true }));
          focusCell(r, c);
          return;
        }
      }
    }
  };

  const handleRevealWord = () => {
    if (!activeClue) return;
    const updates: Record<string, string> = {};
    const revUpdates: Record<string, boolean> = {};
    for (let i = 0; i < activeClue.word.length; i++) {
      const r = activeClue.row + (activeClue.direction === "down" ? i : 0);
      const c = activeClue.col + (activeClue.direction === "across" ? i : 0);
      const k = cellKey(r, c);
      updates[k] = activeClue.word[i];
      revUpdates[k] = true;
    }
    setUserGrid((prev) => ({ ...prev, ...updates }));
    setRevealedCells((prev) => ({ ...prev, ...revUpdates }));
    setCheckedWrong((prev) => {
      const next = { ...prev };
      Object.keys(updates).forEach((k) => delete next[k]);
      return next;
    });
    onLogWeakSpot?.(
      activeClue.word,
      "crossword",
      `${activeClue.clue}${activeClue.pearl ? ` (${activeClue.pearl})` : ""}`
    );
  };

  const handleClearPuzzle = () => {
    setUserGrid({});
    setCheckedWrong({});
    setRevealedCells({});
    prevSolvedCountRef.current = 0;
  };

  const wrongCount = Object.keys(checkedWrong).length;
  const compactCellSize =
    puzzle.cols >= 14
      ? "w-7 h-7 sm:w-8 sm:h-8 text-xs sm:text-sm"
      : "w-8 h-8 sm:w-10 sm:h-10 text-sm sm:text-base";

  return (
    <div className="flex-1 overflow-y-auto bg-[#F8FAFD] dark:bg-[#131314] px-4 sm:px-8 py-6">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-4 border-b border-[#DDE3EA] dark:border-[#282A2C]">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-[#1A73E8] dark:text-[#8AB4F8]">
              <Gamepad2 className="w-4 h-4" />
              MedArcade & Clinical Reflex Studio
            </div>
            <h1 className="font-display text-2xl font-bold mt-1">
              Sharpen Reflexes, De-Stress & Recharge
            </h1>
            <p className="text-xs sm:text-sm text-[#444746] dark:text-[#C4C7C5]">
              Designed for {profile.preferredName || "Doctor"}: crosswords from your study notes, rapid clinical challenges, and vagal breathing.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 p-1 rounded-2xl bg-[#E9EEF6] dark:bg-[#1E1F20] overflow-x-auto">
              {[
                { id: "crossword", label: "Crossword", icon: Grid3X3 },
                { id: "blitz", label: "Ward Blitz", icon: Zap },
                { id: "ecg", label: "ECG Rush", icon: Activity },
                { id: "antibiotics", label: "Bug & Drug", icon: Pill },
                { id: "breathe", label: "4-7-8 Reset", icon: Wind },
              ].map((tab) => {
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActivity(tab.id as ArcadeActivity)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                      activity === tab.id
                        ? "bg-white dark:bg-[#282A2C] text-[#1A73E8] dark:text-[#8AB4F8] shadow-xs"
                        : "text-[#5F6368] dark:text-[#9AA0A6] hover:text-[#1F1F1F] dark:hover:text-[#E3E3E3]"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              title={muted ? "Unmute arcade chimes" : "Mute arcade chimes"}
              aria-label={muted ? "Unmute arcade chimes" : "Mute arcade chimes"}
              className="p-2 rounded-xl border border-[#DDE3EA] dark:border-[#282A2C] bg-white dark:bg-[#1E1F20] text-[#5F6368] dark:text-[#9AA0A6] hover:text-[#1F1F1F] dark:hover:text-[#E3E3E3] shrink-0"
            >
              {muted ? (
                <VolumeX className="w-4 h-4" />
              ) : (
                <Volume2 className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>

        {/* ========================================================= */}
        {/* 0. MEDICAL CROSSWORD                                      */}
        {/* ========================================================= */}
        {activity === "crossword" && (
          <div className="space-y-5">
            {/* Generator & Bank Bar */}
            <div className="rounded-2xl border border-[#DDE3EA] dark:border-[#282A2C] bg-white dark:bg-[#1E1F20] p-4 sm:p-5 space-y-3">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <h2 className="font-display text-lg font-bold text-[#1F1F1F] dark:text-[#E3E3E3]">
                    {puzzle.title}
                  </h2>
                  <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6]">
                    {selectedSources.length > 0 || cases.length > 0
                      ? `Ready to generate from ${selectedSources.length} active notebook ${selectedSources.length === 1 ? "source" : "sources"} and ${cases.length} clinical ${cases.length === 1 ? "case" : "cases"}.`
                      : "Play a built-in medical bank or enter any topic to generate a custom crossword."}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {DEFAULT_CROSSWORD_BANK.map((bank) => (
                    <button
                      key={bank.id}
                      type="button"
                      onClick={() => loadPresetBank(bank.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
                        activeBankId === bank.id
                          ? "bg-[#E8F0FE] dark:bg-[#172A46] border-[#1A73E8] text-[#1A73E8] dark:text-[#8AB4F8]"
                          : "bg-[#F8FAFD] dark:bg-[#131314] border-[#DDE3EA] dark:border-[#282A2C] text-[#444746] dark:text-[#C4C7C5] hover:border-[#1A73E8]"
                      }`}
                    >
                      {bank.id === "cardio_renal"
                        ? "Cardio & Renal"
                        : "Wards & Pharm"}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-2 pt-1">
                <input
                  type="text"
                  value={topicInput}
                  onChange={(e) => setTopicInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !generatingCrossword) {
                      generateFromNotes();
                    }
                  }}
                  placeholder="Optional focus topic (e.g., Nephrotic syndrome, Cranial nerves, TB drugs)..."
                  className="flex-1 rounded-xl border border-[#DDE3EA] dark:border-[#282A2C] bg-[#F8FAFD] dark:bg-[#131314] px-3.5 py-2 text-xs sm:text-sm text-[#1F1F1F] dark:text-[#E3E3E3] placeholder:text-[#747775] focus:outline-none focus:border-[#1A73E8]"
                />
                <button
                  type="button"
                  onClick={generateFromNotes}
                  disabled={generatingCrossword}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#1A73E8] hover:bg-[#1557B0] disabled:opacity-60 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                >
                  {generatingCrossword ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Building Puzzle...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      Generate from My Notes
                    </>
                  )}
                </button>
              </div>

              {crosswordError && (
                <div className="flex items-center gap-2 text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-xl px-3 py-2">
                  <XCircle className="w-4 h-4 shrink-0" />
                  <span>{crosswordError}</span>
                </div>
              )}
            </div>

            {/* Active Victory Banner */}
            {isPuzzleComplete && (
              <div className="rounded-2xl border border-emerald-400 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                    <Trophy className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-display text-base font-bold text-emerald-950 dark:text-emerald-100">
                      Crossword Solved!
                    </h3>
                    <p className="text-xs text-emerald-800 dark:text-emerald-300">
                      All {allClues.length} clues completed and clinical pearls unlocked below.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleClearPuzzle}
                    className="px-3 py-1.5 rounded-lg border border-emerald-400 dark:border-emerald-700 text-xs font-semibold text-emerald-900 dark:text-emerald-100 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 whitespace-nowrap"
                  >
                    Play Again
                  </button>
                  <button
                    type="button"
                    onClick={generateFromNotes}
                    disabled={generatingCrossword}
                    className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap"
                  >
                    Generate New
                  </button>
                </div>
              </div>
            )}

            {/* Main Grid + Clues Layout */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
              {/* Left: Board + Controls */}
              <div className="xl:col-span-7 rounded-2xl border border-[#DDE3EA] dark:border-[#282A2C] bg-white dark:bg-[#1E1F20] p-4 sm:p-5 space-y-4">
                {/* Active Clue Prompt & Progress */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#E9EEF6] dark:border-[#282A2C]">
                  <div className="min-w-0">
                    {activeClue ? (
                      <p className="text-xs sm:text-sm text-[#1F1F1F] dark:text-[#E3E3E3]">
                        <span className="font-bold text-[#1A73E8] dark:text-[#8AB4F8] uppercase mr-1.5">
                          {activeClue.number} {activeClue.direction} ({activeClue.word.length})
                        </span>
                        {activeClue.clue}
                      </p>
                    ) : (
                      <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6]">
                        Click any grid square or clue to start solving.
                      </p>
                    )}
                  </div>
                  <span className="text-xs font-mono font-semibold tabular-nums text-[#5F6368] dark:text-[#9AA0A6] whitespace-nowrap shrink-0">
                    {solvedClueIds.size}/{allClues.length} clues
                  </span>
                </div>

                {/* Crossword Grid */}
                <div className="overflow-x-auto pb-1 flex justify-center">
                  <div
                    className="inline-grid gap-1 p-2.5 rounded-xl bg-[#EEF2F6] dark:bg-[#131314] border border-[#DDE3EA] dark:border-[#282A2C]"
                    style={{
                      gridTemplateColumns: `repeat(${puzzle.cols}, minmax(0, 1fr))`,
                    }}
                  >
                    {puzzle.grid.map((row) =>
                      row.map((cell) => {
                        const k = cellKey(cell.row, cell.col);
                        if (!cell.letter) {
                          return (
                            <div
                              key={k}
                              aria-hidden="true"
                              className={`${compactCellSize} rounded-sm bg-[#1F242B] dark:bg-[#0B0C0E]`}
                            />
                          );
                        }

                        const isSelected =
                          selectedCell?.row === cell.row &&
                          selectedCell?.col === cell.col;
                        const isInActiveWord =
                          activeClue !== null &&
                          clueContainsCell(activeClue, cell.row, cell.col);
                        const isWrong = Boolean(checkedWrong[k]);
                        const isRevealed = Boolean(revealedCells[k]);
                        const val = userGrid[k] || "";

                        let cellColors =
                          "bg-white dark:bg-[#1E1F20] border-[#CBD5E1] dark:border-[#3C4043] text-[#1F1F1F] dark:text-[#E3E3E3]";
                        if (isWrong) {
                          cellColors =
                            "bg-red-50 dark:bg-red-950/60 border-red-500 text-red-700 dark:text-red-200 ring-1 ring-red-400";
                        } else if (isSelected) {
                          cellColors =
                            "bg-[#D2E3FC] dark:bg-[#1D3B6B] border-[#1A73E8] text-[#0B2E59] dark:text-white ring-2 ring-[#1A73E8]/50";
                        } else if (isInActiveWord) {
                          cellColors =
                            "bg-[#EEF4FE] dark:bg-[#232F44] border-[#8AB4F8] dark:border-[#4B6EA8] text-[#1F1F1F] dark:text-[#E3E3E3]";
                        } else if (isRevealed) {
                          cellColors =
                            "bg-amber-50/70 dark:bg-amber-950/30 border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200";
                        }

                        return (
                          <div key={k} className="relative">
                            {cell.number !== null && (
                              <span className="pointer-events-none absolute top-0.5 left-1 text-[9px] leading-none font-bold text-[#5F6368] dark:text-[#9AA0A6] select-none">
                                {cell.number}
                              </span>
                            )}
                            {isWrong && (
                              <span
                                aria-hidden="true"
                                className="pointer-events-none absolute bottom-0.5 right-0.5 w-1.5 h-1.5 rounded-full bg-red-500"
                              />
                            )}
                            <input
                              ref={(el) => {
                                inputRefs.current[k] = el;
                              }}
                              type="text"
                              inputMode="text"
                              maxLength={2}
                              autoCapitalize="characters"
                              autoComplete="off"
                              spellCheck={false}
                              aria-label={`Row ${cell.row + 1} Column ${cell.col + 1}${cell.number ? `, Clue ${cell.number}` : ""}`}
                              value={val}
                              onFocus={() =>
                                handleCellSelect(cell.row, cell.col)
                              }
                              onClick={() =>
                                handleCellSelect(cell.row, cell.col)
                              }
                              onChange={(e) =>
                                setCellLetter(
                                  cell.row,
                                  cell.col,
                                  e.target.value
                                )
                              }
                              onKeyDown={(e) =>
                                handleCellKeyDown(e, cell.row, cell.col)
                              }
                              className={`${compactCellSize} rounded-sm border text-center font-mono font-bold uppercase focus:outline-none transition-colors caret-transparent cursor-pointer select-none ${cellColors}`}
                            />
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

                {/* Action Toolbar */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E9EEF6] dark:border-[#282A2C]">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleCheckPuzzle}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#DDE3EA] dark:border-[#282A2C] bg-[#F8FAFD] dark:bg-[#131314] hover:border-[#1A73E8] text-xs font-semibold text-[#1F1F1F] dark:text-[#E3E3E3] whitespace-nowrap"
                    >
                      <Check className="w-3.5 h-3.5 text-[#1A73E8]" />
                      Check Grid
                    </button>
                    <button
                      type="button"
                      onClick={handleHintLetter}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#DDE3EA] dark:border-[#282A2C] bg-[#F8FAFD] dark:bg-[#131314] hover:border-amber-500 text-xs font-semibold text-[#1F1F1F] dark:text-[#E3E3E3] whitespace-nowrap"
                    >
                      <Lightbulb className="w-3.5 h-3.5 text-amber-500" />
                      Hint Letter
                    </button>
                    <button
                      type="button"
                      onClick={handleRevealWord}
                      disabled={!activeClue}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#DDE3EA] dark:border-[#282A2C] bg-[#F8FAFD] dark:bg-[#131314] hover:border-[#1A73E8] disabled:opacity-50 text-xs font-semibold text-[#1F1F1F] dark:text-[#E3E3E3] whitespace-nowrap"
                    >
                      <Eye className="w-3.5 h-3.5 text-[#5F6368]" />
                      Reveal Word
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    {wrongCount > 0 && (
                      <span className="text-xs font-semibold text-red-600 dark:text-red-400">
                        {wrongCount} incorrect {wrongCount === 1 ? "letter" : "letters"}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={handleClearPuzzle}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-[#5F6368] dark:text-[#9AA0A6] hover:text-[#1F1F1F] dark:hover:text-[#E3E3E3] whitespace-nowrap"
                    >
                      <Eraser className="w-3.5 h-3.5" />
                      Clear
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        activeBankId === "custom"
                          ? generateFromNotes()
                          : loadPresetBank(activeBankId)
                      }
                      disabled={generatingCrossword}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-[#1A73E8] dark:text-[#8AB4F8] hover:underline whitespace-nowrap"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Reset
                    </button>
                  </div>
                </div>
              </div>

              {/* Right: Across & Down Clues + Clinical Pearls */}
              <div className="xl:col-span-5 rounded-2xl border border-[#DDE3EA] dark:border-[#282A2C] bg-white dark:bg-[#1E1F20] p-4 sm:p-5 space-y-5 max-h-[680px] overflow-y-auto">
                {[
                  { heading: "Across", list: puzzle.across },
                  { heading: "Down", list: puzzle.down },
                ].map((section) => (
                  <div key={section.heading} className="space-y-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#5F6368] dark:text-[#9AA0A6]">
                      {section.heading} ({section.list.length})
                    </h3>
                    <div className="space-y-1.5">
                      {section.list.map((clue) => {
                        const id = clueId(clue.direction, clue.number);
                        const isActive =
                          activeClue?.direction === clue.direction &&
                          activeClue?.number === clue.number;
                        const isSolved = solvedClueIds.has(id);
                        return (
                          <button
                            key={id}
                            type="button"
                            onClick={() => selectClue(clue)}
                            className={`w-full text-left rounded-xl p-2.5 border transition-colors ${
                              isActive
                                ? "bg-[#EEF4FE] dark:bg-[#232F44] border-[#1A73E8]"
                                : isSolved
                                ? "bg-emerald-50/70 dark:bg-emerald-950/25 border-emerald-300 dark:border-emerald-800/70"
                                : "bg-[#F8FAFD] dark:bg-[#131314] border-transparent hover:border-[#DDE3EA] dark:hover:border-[#282A2C]"
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <span className="text-xs leading-relaxed text-[#1F1F1F] dark:text-[#E3E3E3]">
                                <strong className="font-mono text-[#1A73E8] dark:text-[#8AB4F8] mr-1.5">
                                  {clue.number}.
                                </strong>
                                {clue.clue}
                              </span>
                              <span className="flex items-center gap-1 shrink-0 text-[11px] font-mono text-[#747775] dark:text-[#9AA0A6]">
                                ({clue.word.length})
                                {isSolved && (
                                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                                )}
                              </span>
                            </div>
                            {isSolved && clue.pearl && (
                              <p className="mt-1.5 pt-1.5 border-t border-emerald-200 dark:border-emerald-800/60 text-[11px] leading-relaxed text-emerald-900 dark:text-emerald-200">
                                <strong>Pearl:</strong> {clue.pearl}
                              </p>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* 1. WARD BLITZ                                             */}
        {/* ========================================================= */}
        {activity === "blitz" && (
          <div className="rounded-3xl border border-[#DDE3EA] dark:border-[#282A2C] bg-white dark:bg-[#1E1F20] p-6 sm:p-8 space-y-6 shadow-xs">
            <div className="flex items-center justify-between text-xs pb-3 border-b border-[#E9EEF6] dark:border-[#282A2C]">
              <span className="font-bold text-[#1A73E8] dark:text-[#8AB4F8]">
                Case {blitzIdx + 1} of {BLITZ_CASES.length} ·{" "}
                {BLITZ_CASES[blitzIdx].discipline}
              </span>
              <div className="flex items-center gap-4 font-mono font-bold tabular-nums">
                <span>Streak: {streak}</span>
                <span className="text-[#1A73E8] dark:text-[#8AB4F8]">
                  Score: {score} pts
                </span>
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-[#F8FAFD] dark:bg-[#131314] border border-[#E9EEF6] dark:border-[#282A2C]">
              <p className="text-sm sm:text-base font-medium leading-relaxed">
                {BLITZ_CASES[blitzIdx].vignette}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {BLITZ_CASES[blitzIdx].options.map((opt, i) => {
                const picked = selectedOpt === i;
                const correct = BLITZ_CASES[blitzIdx].correctIndex === i;
                let btnCls =
                  "bg-white dark:bg-[#131314] border-[#DDE3EA] dark:border-[#282A2C]";
                if (selectedOpt !== null) {
                  if (correct)
                    btnCls =
                      "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 text-emerald-800 dark:text-emerald-200";
                  else if (picked)
                    btnCls =
                      "bg-red-50 dark:bg-red-950/40 border-red-400 text-red-700 dark:text-red-300";
                }
                return (
                  <button
                    key={i}
                    onClick={() => {
                      if (selectedOpt !== null) return;
                      setSelectedOpt(i);
                      if (correct) {
                        setScore((s) => s + 100 + streak * 20);
                        setStreak((st) => st + 1);
                      } else {
                        setStreak(0);
                        onLogWeakSpot?.(
                          BLITZ_CASES[blitzIdx].discipline,
                          "arcade",
                          BLITZ_CASES[blitzIdx].pearl
                        );
                      }
                    }}
                    className={`text-left p-4 rounded-2xl border text-xs sm:text-sm font-semibold transition-all ${btnCls}`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>

            {selectedOpt !== null && (
              <div className="p-4 rounded-2xl bg-[#F0F4F9] dark:bg-[#282A2C] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs leading-relaxed text-[#1F1F1F] dark:text-[#E3E3E3]">
                  <strong className="text-[#1A73E8] dark:text-[#8AB4F8]">
                    Clinical Pearl:{" "}
                  </strong>
                  {BLITZ_CASES[blitzIdx].pearl}
                </p>
                <button
                  onClick={() => {
                    setBlitzIdx((idx) => (idx + 1) % BLITZ_CASES.length);
                    setSelectedOpt(null);
                  }}
                  className="px-4 py-2 rounded-xl bg-[#1A73E8] text-white text-xs font-bold shrink-0"
                >
                  Next Case →
                </button>
              </div>
            )}
          </div>
        )}

        {/* ========================================================= */}
        {/* 2. ECG & RHYTHM RUSH                                      */}
        {/* ========================================================= */}
        {activity === "ecg" && (
          <div className="rounded-3xl border border-[#DDE3EA] dark:border-[#282A2C] bg-white dark:bg-[#1E1F20] p-6 sm:p-8 space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs font-mono text-slate-500">
                  ACLS / Resus Scenario {ecgIdx + 1} of {ECG_RHYTHMS.length}
                </span>
                <h2 className="font-display text-xl font-bold mt-0.5">
                  {ECG_RHYTHMS[ecgIdx].title}
                </h2>
              </div>
              <button
                onClick={() => {
                  setEcgIdx((i) => (i + 1) % ECG_RHYTHMS.length);
                  setEcgAnswered(null);
                }}
                className="text-xs text-[#1A73E8] hover:underline"
              >
                Skip / Next Rhythm →
              </button>
            </div>

            <div className="p-5 rounded-2xl bg-slate-950 text-emerald-400 font-mono text-xs space-y-2 border border-slate-800">
              <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                <span>LEAD II MONITOR (Continuous Rhythm Strip)</span>
                <span>Rate: {ECG_RHYTHMS[ecgIdx].rate}</span>
              </div>
              <p className="text-slate-200 text-sm leading-relaxed py-2">
                {ECG_RHYTHMS[ecgIdx].description}
              </p>
            </div>

            <div className="space-y-3">
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Is this rhythm SHOCKABLE (Defibrillation) in Cardiac Arrest?
              </p>
              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => {
                    setEcgAnswered(true);
                    if (!ECG_RHYTHMS[ecgIdx].isShockable) {
                      onLogWeakSpot?.(
                        ECG_RHYTHMS[ecgIdx].title,
                        "arcade",
                        ECG_RHYTHMS[ecgIdx].aclsAction
                      );
                    }
                  }}
                  className={`p-4 rounded-2xl border text-sm font-bold transition-all ${
                    ecgAnswered === null
                      ? "bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-blue-500"
                      : ECG_RHYTHMS[ecgIdx].isShockable
                      ? "bg-emerald-50 dark:bg-emerald-950/60 border-emerald-500 text-emerald-800 dark:text-emerald-200"
                      : "bg-red-50 dark:bg-red-950/60 border-red-400 text-red-700 dark:text-red-200"
                  }`}
                >
                  YES — Shockable (VF / Pulseless VT)
                </button>
                <button
                  onClick={() => {
                    setEcgAnswered(false);
                    if (ECG_RHYTHMS[ecgIdx].isShockable) {
                      onLogWeakSpot?.(
                        ECG_RHYTHMS[ecgIdx].title,
                        "arcade",
                        ECG_RHYTHMS[ecgIdx].aclsAction
                      );
                    }
                  }}
                  className={`p-4 rounded-2xl border text-sm font-bold transition-all ${
                    ecgAnswered === null
                      ? "bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-blue-500"
                      : !ECG_RHYTHMS[ecgIdx].isShockable
                      ? "bg-emerald-50 dark:bg-emerald-950/60 border-emerald-500 text-emerald-800 dark:text-emerald-200"
                      : "bg-red-50 dark:bg-red-950/60 border-red-400 text-red-700 dark:text-red-200"
                  }`}
                >
                  NO — Non-Shockable (Asystole / PEA)
                </button>
              </div>

              {ecgAnswered !== null && (
                <div className="p-4 rounded-2xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900/40 text-xs space-y-1">
                  <span className="font-bold text-blue-800 dark:text-blue-300">
                    ACLS Guideline Action:
                  </span>
                  <p className="text-slate-800 dark:text-slate-200">
                    {ECG_RHYTHMS[ecgIdx].aclsAction}
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* 3. ANTIBIOTIC BUG-TO-DRUG MATCH                           */}
        {/* ========================================================= */}
        {activity === "antibiotics" && (
          <div className="rounded-3xl border border-[#DDE3EA] dark:border-[#282A2C] bg-white dark:bg-[#1E1F20] p-6 sm:p-8 space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs font-mono text-slate-500">
                  Antimicrobial Stewardship Flashcard
                </span>
                <h2 className="font-display text-xl font-bold mt-0.5">
                  {BUG_DRUG_PAIRS[bugIdx].pathogen}
                </h2>
                <p className="text-xs text-slate-500">
                  Clinical Setting: {BUG_DRUG_PAIRS[bugIdx].setting}
                </p>
              </div>
              <button
                onClick={() => {
                  setBugIdx((i) => (i + 1) % BUG_DRUG_PAIRS.length);
                  setRevealedDrug(false);
                }}
                className="text-xs text-[#1A73E8] hover:underline"
              >
                Next Bug →
              </button>
            </div>

            <div className="p-6 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center space-y-3">
              <span className="text-xs text-slate-400">Target Pathogen:</span>
              <div className="text-2xl font-bold text-slate-900 dark:text-slate-100 font-display">
                {BUG_DRUG_PAIRS[bugIdx].pathogen}
              </div>

              {!revealedDrug ? (
                <button
                  onClick={() => setRevealedDrug(true)}
                  className="px-5 py-2.5 rounded-full bg-[#1A73E8] text-white text-xs font-bold"
                >
                  Reveal SA STG First-Line Choice
                </button>
              ) : (
                <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 text-sm font-semibold animate-in fade-in">
                  {BUG_DRUG_PAIRS[bugIdx].saTreatment}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* 4. 4-7-8 PARASYMPATHETIC RESET                            */}
        {/* ========================================================= */}
        {activity === "breathe" && (
          <div className="rounded-3xl border border-[#DDE3EA] dark:border-[#282A2C] bg-white dark:bg-[#1E1F20] p-8 flex flex-col items-center text-center space-y-6">
            <div className="space-y-1 max-w-md">
              <h2 className="font-display text-2xl font-bold">
                4-7-8 Parasympathetic Vagal Reset
              </h2>
              <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6] leading-relaxed">
                Slows heart rate, drops cortical adrenaline, and resets memory
                consolidation between heavy study rounds.
              </p>
            </div>

            <div className="py-8">
              <div
                className={`w-48 h-48 rounded-full flex flex-col items-center justify-center transition-all duration-1000 ease-in-out ${
                  breathState.phase === "Inhale"
                    ? "scale-125 bg-blue-100 dark:bg-blue-900/40 border-4 border-blue-500"
                    : breathState.phase === "Hold"
                    ? "scale-125 bg-purple-100 dark:bg-purple-900/40 border-4 border-purple-500"
                    : "scale-95 bg-emerald-100 dark:bg-emerald-900/40 border-4 border-emerald-500"
                }`}
              >
                <span className="font-bold text-sm text-slate-800 dark:text-slate-200">
                  {breathing ? breathState.phase : "Ready"}
                </span>
                <span className="text-3xl font-extrabold text-[#1A73E8] dark:text-[#8AB4F8] mt-1 font-mono">
                  {breathing ? `${breathState.seconds}s` : "4·7·8"}
                </span>
              </div>
            </div>

            <button
              onClick={() => {
                setBreathing((b) => !b);
                setBreathState({ phase: "Inhale", seconds: 4 });
              }}
              className="px-6 py-2.5 rounded-full bg-[#1A73E8] text-white text-xs font-bold"
            >
              {breathing ? "Pause Breather" : "Begin Guided Cycle"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
