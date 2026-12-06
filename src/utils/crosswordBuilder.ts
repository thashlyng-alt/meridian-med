export interface CrosswordInputEntry {
  word: string;
  clue: string;
  pearl: string;
}

export interface PlacedClue {
  number: number;
  direction: "across" | "down";
  word: string;
  clue: string;
  pearl: string;
  row: number;
  col: number;
}

export interface CrosswordCell {
  row: number;
  col: number;
  letter: string | null;
  number: number | null;
}

export interface BuiltCrossword {
  title: string;
  rows: number;
  cols: number;
  grid: CrosswordCell[][];
  across: PlacedClue[];
  down: PlacedClue[];
}

interface Placement {
  word: string;
  clue: string;
  pearl: string;
  row: number;
  col: number;
  direction: "across" | "down";
}

export const DEFAULT_CROSSWORD_BANK: Array<{
  id: string;
  title: string;
  entries: CrosswordInputEntry[];
}> = [
  {
    id: "cardio_renal",
    title: "Cardiopulmonary & Renal High-Yield",
    entries: [
      {
        word: "FUROSEMIDE",
        clue: "Loop diuretic inhibiting the NKCC2 cotransporter in the thick ascending limb",
        pearl: "Inhibits paracellular Ca2+ and Mg2+ reabsorption ('Loops Lose Calcium').",
      },
      {
        word: "ALDOSTERONE",
        clue: "Adrenal mineralocorticoid increasing ENaC and K+ secretion in principal cells",
        pearl: "Blocked by spironolactone, which reduces mortality in HFrEF.",
      },
      {
        word: "STENOTIC",
        clue: "Describing a narrowed cardiac valve such as rheumatic mitral valve disease",
        pearl: "Shorter S2-to-opening-snap interval indicates higher LA pressure and worse MS.",
      },
      {
        word: "TROPO",
        clue: "Short prefix for cardiac structural protein I/T released in myocyte necrosis",
        pearl: "High-sensitivity cardiac troponin rises within 1–3 hours of myocardial injury.",
      },
      {
        word: "NEPHRON",
        clue: "Functional filtration and tubular reabsorption unit of the kidney",
        pearl: "Each human kidney contains roughly 1 million nephrons.",
      },
      {
        word: "EDEMA",
        clue: "Fluid accumulation in interstitial tissue or alveoli due to Starling imbalance",
        pearl: "Pitting pedal edema + elevated JVP points to elevated right-sided filling pressures.",
      },
      {
        word: "RENIN",
        clue: "Enzyme secreted by juxtaglomerular cells in response to low renal perfusion",
        pearl: "Cleaves angiotensinogen to angiotensin I to initiate RAAS activation.",
      },
      {
        word: "ATRIA",
        clue: "Upper cardiac chambers receiving venous return before ventricular filling",
        pearl: "Atrial contraction ('atrial kick') provides ~20% of LV preload in normal sinus rhythm.",
      },
      {
        word: "VALSALVA",
        clue: "Forced expiration against closed glottis that decreases venous return (preload)",
        pearl: "Classic bedside maneuver that makes a HOCM murmur louder and AS murmur softer.",
      },
      {
        word: "NITRATE",
        clue: "Venodilator class relieving angina by lowering preload; contraindicated in RV MI",
        pearl: "Never combine with PDE-5 inhibitors (sildenafil) due to profound hypotension.",
      },
    ],
  },
  {
    id: "id_pharm",
    title: "SA Wards, Pharmacology & Micro",
    entries: [
      {
        word: "ISONIAZID",
        clue: "First-line TB drug inhibiting mycolic acid synthesis; co-prescribe pyridoxine",
        pearl: "Vitamin B6 (pyridoxine) prevents INH-induced peripheral neuropathy.",
      },
      {
        word: "RIFAMPICIN",
        clue: "Potent CYP450 inducer in RHZE that turns body fluids orange-red",
        pearl: "Inhibits bacterial DNA-dependent RNA polymerase; watch ART drug interactions.",
      },
      {
        word: "PENICILLIN",
        clue: "Beta-lactam antibiotic used IM every 28 days for rheumatic fever prophylaxis",
        pearl: "Benzathine penicillin G remains first-line in SA STG for Group A Strep prophylaxis.",
      },
      {
        word: "NALOXONE",
        clue: "Competitive opioid mu-receptor antagonist used in respiratory depression",
        pearl: "Short half-life (~30–60 min); monitor for renarcotization after long-acting opioids.",
      },
      {
        word: "ATROPINE",
        clue: "Antimuscarinic antidote for organophosphate poisoning and symptomatic bradycardia",
        pearl: "Titrate until bronchial secretions dry (clearing chest crackles), not just pupil size.",
      },
      {
        word: "SEPSIS",
        clue: "Life-threatening organ dysfunction caused by a dysregulated host response to infection",
        pearl: "Prioritize blood cultures, prompt empiric IV antibiotics, and crystalloid resuscitation.",
      },
      {
        word: "ANION",
        clue: "With 'gap', elevated above 12 mmol/L in DKA, lactic acidosis, and uremia",
        pearl: "MUDPILES / GOLDMARK helps recall high-anion-gap metabolic acidosis causes.",
      },
      {
        word: "INSULIN",
        clue: "Anabolic hormone shifting K+ intracellularly via Na+/K+ ATPase activation",
        pearl: "Always pair with dextrose in hyperkalemia unless serum glucose is already high.",
      },
      {
        word: "CORTISOL",
        clue: "Glucocorticoid stress hormone deficient in primary adrenal insufficiency (Addison)",
        pearl: "High ACTH + low cortisol causes hyperpigmentation in palmar creases and buccal mucosa.",
      },
      {
        word: "ASTHMA",
        clue: "Reversible obstructive airway disease with eosinophilic inflammation and wheeze",
        pearl: "Silent chest and rising PaCO2 in acute severe asthma signal impending respiratory arrest.",
      },
    ],
  },
];

export function buildCrosswordLayout(
  title: string,
  rawEntries: CrosswordInputEntry[]
): BuiltCrossword {
  const cleaned = rawEntries
    .map((e) => ({
      word: (e.word || "").toUpperCase().replace(/[^A-Z]/g, ""),
      clue: (e.clue || "").trim(),
      pearl: (e.pearl || "").trim(),
    }))
    .filter((e) => e.word.length >= 3 && e.word.length <= 13 && e.clue.length > 0);

  // Deduplicate by word and sort longest-first for strong backbone intersections
  const uniqueMap = new Map<string, CrosswordInputEntry>();
  for (const item of cleaned) {
    if (!uniqueMap.has(item.word)) uniqueMap.set(item.word, item);
  }
  const candidates = Array.from(uniqueMap.values()).sort(
    (a, b) => b.word.length - a.word.length
  );

  const board = new Map<string, string>();
  const key = (r: number, c: number) => `${r},${c}`;
  const placements: Placement[] = [];

  if (candidates.length === 0) {
    return { title, rows: 0, cols: 0, grid: [], across: [], down: [] };
  }

  // Place first longest word horizontally at (0, 0)
  const first = candidates[0];
  for (let i = 0; i < first.word.length; i++) {
    board.set(key(0, i), first.word[i]);
  }
  placements.push({
    ...first,
    row: 0,
    col: 0,
    direction: "across",
  });

  const canPlace = (
    word: string,
    row: number,
    col: number,
    dir: "across" | "down"
  ): number => {
    const dr = dir === "down" ? 1 : 0;
    const dc = dir === "across" ? 1 : 0;
    const pr = dir === "across" ? 1 : 0;
    const pc = dir === "down" ? 1 : 0;

    // Cell immediately before and after word must be empty
    if (board.has(key(row - dr, col - dc))) return -1;
    if (board.has(key(row + dr * word.length, col + dc * word.length))) return -1;

    let intersections = 0;

    for (let i = 0; i < word.length; i++) {
      const r = row + dr * i;
      const c = col + dc * i;
      const existing = board.get(key(r, c));

      if (existing) {
        if (existing !== word[i]) return -1;
        intersections += 1;
      } else {
        // Ensure no adjacent parallel letters touch side-by-side
        if (board.has(key(r + pr, c + pc)) || board.has(key(r - pr, c - pc))) {
          return -1;
        }
      }
    }

    // Must intersect at least once with existing board
    return intersections > 0 ? intersections : -1;
  };

  // Multi-pass greedy placement so later words can hook onto newly placed words
  let remaining = candidates.slice(1);
  for (let pass = 0; pass < 3 && remaining.length > 0; pass++) {
    const nextRemaining: CrosswordInputEntry[] = [];
    for (const item of remaining) {
      let best: {
        row: number;
        col: number;
        dir: "across" | "down";
        score: number;
      } | null = null;

      for (const placed of placements) {
        const tryDir: "across" | "down" =
          placed.direction === "across" ? "down" : "across";
        for (let pi = 0; pi < placed.word.length; pi++) {
          const pr = placed.row + (placed.direction === "down" ? pi : 0);
          const pc = placed.col + (placed.direction === "across" ? pi : 0);
          const letter = placed.word[pi];

          for (let wi = 0; wi < item.word.length; wi++) {
            if (item.word[wi] !== letter) continue;
            const startR = tryDir === "down" ? pr - wi : pr;
            const startC = tryDir === "across" ? pc - wi : pc;
            const hits = canPlace(item.word, startR, startC, tryDir);
            if (hits > 0) {
              // Prefer more intersections and compact bounding box
              const spreadPenalty = (Math.abs(startR) + Math.abs(startC)) * 0.02;
              const score = hits * 10 - spreadPenalty;
              if (!best || score > best.score) {
                best = { row: startR, col: startC, dir: tryDir, score };
              }
            }
          }
        }
      }

      if (best) {
        const dr = best.dir === "down" ? 1 : 0;
        const dc = best.dir === "across" ? 1 : 0;
        for (let i = 0; i < item.word.length; i++) {
          board.set(key(best.row + dr * i, best.col + dc * i), item.word[i]);
        }
        placements.push({
          ...item,
          row: best.row,
          col: best.col,
          direction: best.dir,
        });
      } else {
        nextRemaining.push(item);
      }
    }
    remaining = nextRemaining;
  }

  // Compute tight bounding box
  let minR = Infinity;
  let maxR = -Infinity;
  let minC = Infinity;
  let maxC = -Infinity;
  for (const k of board.keys()) {
    const [rStr, cStr] = k.split(",");
    const r = Number(rStr);
    const c = Number(cStr);
    if (r < minR) minR = r;
    if (r > maxR) maxR = r;
    if (c < minC) minC = c;
    if (c > maxC) maxC = c;
  }

  const rows = maxR - minR + 1;
  const cols = maxC - minC + 1;

  const normalizedPlacements = placements.map((p) => ({
    ...p,
    row: p.row - minR,
    col: p.col - minC,
  }));

  const grid: CrosswordCell[][] = Array.from({ length: rows }, (_, r) =>
    Array.from({ length: cols }, (_, c) => ({
      row: r,
      col: c,
      letter: board.get(key(r + minR, c + minC)) || null,
      number: null,
    }))
  );

  // Number cells top-to-bottom, left-to-right
  let nextNum = 1;
  const startNumbers = new Map<string, number>();
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const startsWord = normalizedPlacements.some(
        (p) => p.row === r && p.col === c
      );
      if (startsWord) {
        grid[r][c].number = nextNum;
        startNumbers.set(`${r},${c}`, nextNum);
        nextNum += 1;
      }
    }
  }

  const across: PlacedClue[] = normalizedPlacements
    .filter((p) => p.direction === "across")
    .map((p) => ({
      ...p,
      number: startNumbers.get(`${p.row},${p.col}`) || 0,
    }))
    .sort((a, b) => a.number - b.number);

  const down: PlacedClue[] = normalizedPlacements
    .filter((p) => p.direction === "down")
    .map((p) => ({
      ...p,
      number: startNumbers.get(`${p.row},${p.col}`) || 0,
    }))
    .sort((a, b) => a.number - b.number);

  return { title, rows, cols, grid, across, down };
}
