import type {
  ExamTrack,
  Flashcard,
  FlashcardDeck,
  QuizQuestion,
  SavedQuiz,
  SmartStudyItem,
  SmartStudySet,
} from "../types";

interface ExtractedFact {
  prompt: string;
  answer: string;
  tag: string;
  pearl: string;
}

const MEDICAL_FALLBACK_DISTRACTORS = [
  "Beta-adrenergic blockade with propranolol",
  "Immediate intravenous loop diuretic bolus",
  "Oral broad-spectrum macrolide monotherapy",
  "High-dose systemic corticosteroid pulse",
  "Isotonic crystalloid bolus resuscitation",
  "Emergency pericardiocentesis and drainage",
  "Urgent non-contrast CT brain imaging",
  "Subcutaneous low-molecular-weight heparin",
  "Intravenous calcium gluconate 10% stabilization",
  "Proton pump inhibitor infusion therapy",
  "Transcutaneous cardiac pacing",
  "Urgent hemodialysis initiation",
];

function cleanLine(line: string): string {
  return line
    .replace(/^[\s•*\-–—\d.)]+/, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function extractStructuredFactsFromText(
  rawText: string,
  fallbackTopic = "Clinical Medicine"
): ExtractedFact[] {
  const normalized = rawText.replace(/\r\n/g, "\n").trim();
  if (!normalized) return [];

  const facts: ExtractedFact[] = [];
  const seenPrompts = new Set<string>();

  const pushFact = (prompt: string, answer: string, tag?: string, pearl?: string) => {
    const p = prompt.trim();
    const a = answer.trim();
    if (p.length < 4 || a.length < 2) return;
    const key = p.toLowerCase().slice(0, 80);
    if (seenPrompts.has(key)) return;
    seenPrompts.add(key);
    facts.push({
      prompt: p,
      answer: a,
      tag: (tag || fallbackTopic).slice(0, 48),
      pearl: pearl || `${p}: ${a}`.slice(0, 220),
    });
  };

  // 1. Explicit Q::A or Term -> Definition / Term : Definition / Term — Definition lines
  const lines = normalized.split("\n").map((l) => l.trim()).filter(Boolean);
  for (const rawLine of lines) {
    const line = cleanLine(rawLine);
    if (!line || line.length < 8) continue;

    // Q::A or front | back
    const dblSep = line.match(/^(.{3,160}?)\s*(?:::|\|)\s*(.{2,400})$/);
    if (dblSep) {
      pushFact(dblSep[1], dblSep[2], fallbackTopic);
      continue;
    }

    // Arrow or dash definition: "Term -> Meaning" or "Term — Meaning"
    const arrowSep = line.match(/^(.{3,120}?)\s*(?:->|=>|→|—)\s*(.{3,400})$/);
    if (arrowSep) {
      pushFact(arrowSep[1], arrowSep[2], fallbackTopic);
      continue;
    }

    // Colon definition: "Term: Explanation" (avoid timestamps like 12:30)
    const colonSep = line.match(/^([A-Za-z][A-Za-z0-9\s/()+\-,]{2,90}?):\s+(.{5,420})$/);
    if (colonSep && !/^https?$/i.test(colonSep[1])) {
      pushFact(colonSep[1], colonSep[2], fallbackTopic);
      continue;
    }
  }

  // 2. If few structured pairs found, extract high-yield clinical sentences (e.g., "X causes Y", "First-line for X is Y")
  if (facts.length < 4) {
    const sentences = normalized
      .replace(/\n+/g, " ")
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 28 && s.length <= 280);

    for (const sent of sentences) {
      if (facts.length >= 24) break;
      const relationMatch = sent.match(
        /^(.{4,95}?)\s+\b(is characterized by|is treated with|is first-line for|first-line treatment is|causes|presents with|is caused by|inhibits|activates|indicates|diagnostic test of choice is|mechanism is)\b\s+(.{4,200})$/i
      );
      if (relationMatch) {
        const subject = relationMatch[1].trim();
        const verb = relationMatch[2].trim();
        const object = relationMatch[3].replace(/[.!?]+$/, "").trim();
        pushFact(`${subject} (${verb})`, object, fallbackTopic, sent);
      } else {
        // Fallback: split on " is " or " are "
        const isMatch = sent.match(/^([A-Z][A-Za-z0-9\s\-(),/]{3,75}?)\s+\b(is|are)\b\s+(.{8,220})$/);
        if (isMatch) {
          pushFact(
            `What ${isMatch[2]} ${isMatch[1].trim()}?`,
            isMatch[3].replace(/[.!?]+$/, "").trim(),
            fallbackTopic,
            sent
          );
        }
      }
    }
  }

  return facts.slice(0, 30);
}

export function buildOfflineDeckFromNotes(params: {
  rawText: string;
  deckTitle?: string;
  specialty?: string;
  maxCards?: number;
}): FlashcardDeck {
  const { rawText, deckTitle, specialty = "Offline Study Notes", maxCards = 15 } = params;
  const now = Date.now();
  const titleClean = deckTitle?.trim() || "Offline Notes Recall Deck";
  const facts = extractStructuredFactsFromText(rawText, titleClean).slice(0, maxCards);

  const cards: Flashcard[] = facts.map((f, idx) => ({
    id: `card-off-${now}-${idx}`,
    front: f.prompt,
    back: f.answer,
    clinicalPearl: f.pearl,
    highYieldTag: f.tag,
    intervalDays: 1,
    easeFactor: 2.5,
    reviews: 0,
    nextReviewAt: now,
  }));

  return {
    id: `deck-off-${now}`,
    title: titleClean,
    specialty,
    createdAt: now,
    cards,
  };
}

function pickDistractors(
  correctAnswer: string,
  allAnswers: string[],
  count = 3
): string[] {
  const normCorrect = correctAnswer.toLowerCase().trim();
  const pool = [...allAnswers, ...MEDICAL_FALLBACK_DISTRACTORS].filter((cand) => {
    const norm = cand.toLowerCase().trim();
    return norm && norm !== normCorrect && norm.length >= 2;
  });

  const unique: string[] = [];
  const seen = new Set<string>();
  for (const item of pool) {
    const key = item.toLowerCase().trim();
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(item.length > 140 ? `${item.slice(0, 137)}...` : item);
    if (unique.length >= count) break;
  }
  return unique;
}

export function buildOfflineQuizFromNotesOrDecks(params: {
  topic?: string;
  notes?: string;
  decks?: FlashcardDeck[];
  deckId?: string;
  count?: number;
  track: ExamTrack;
}): SavedQuiz {
  const { topic, notes, decks = [], deckId, count = 6, track } = params;
  const now = Date.now();

  let sourceFacts: ExtractedFact[] = [];
  const resolvedTopic =
    topic?.trim() ||
    (deckId ? decks.find((d) => d.id === deckId)?.title : "") ||
    "Offline Clinical Drill";

  if (notes && notes.trim().length > 0) {
    sourceFacts = extractStructuredFactsFromText(notes, resolvedTopic);
  }

  if (sourceFacts.length === 0 && decks.length > 0) {
    const selectedDecks = deckId
      ? decks.filter((d) => d.id === deckId)
      : decks.slice(0, 3);
    for (const d of selectedDecks) {
      for (const c of d.cards) {
        sourceFacts.push({
          prompt: c.front,
          answer: c.back.split("\n")[0].trim() || c.back,
          tag: c.highYieldTag || d.specialty || d.title,
          pearl: c.clinicalPearl || c.back,
        });
      }
    }
  }

  const chosenFacts = sourceFacts.slice(0, Math.max(1, count));
  const allAnswers = sourceFacts.map((f) => f.answer);

  const questions: QuizQuestion[] = chosenFacts.map((fact, idx) => {
    const distractors = pickDistractors(fact.answer, allAnswers, 3);
    const correctAnswer =
      fact.answer.length > 160 ? `${fact.answer.slice(0, 157)}...` : fact.answer;
    const rawOptions = [correctAnswer, ...distractors];
    // Deterministic rotation so correct index isn't always 0
    const shift = (idx * 3 + fact.prompt.length) % rawOptions.length;
    const options = rawOptions.map(
      (_, i) => rawOptions[(i + rawOptions.length - shift) % rawOptions.length]
    );
    const correctIndex = shift;

    return {
      id: `q-off-${now}-${idx}`,
      stem: fact.prompt.endsWith("?")
        ? fact.prompt
        : `Which statement or answer best corresponds to: ${fact.prompt}?`,
      options,
      correctIndex,
      explanation: `${fact.prompt} → ${fact.answer}`,
      whyDistractorsWrong: distractors.map(
        (d) => `"${d}" applies to a different clinical concept or mechanism.`
      ),
      clinicalPearl: fact.pearl,
      topicTag: fact.tag,
    };
  });

  return {
    id: `quiz-off-${now}`,
    title: `${resolvedTopic} (Offline Drill)`,
    topic: resolvedTopic,
    difficulty: "standard",
    track,
    createdAt: now,
    questions,
  };
}

export function buildOfflineSmartStudySet(params: {
  topic?: string;
  notes?: string;
  decks?: FlashcardDeck[];
  count?: number;
  track: ExamTrack;
}): SmartStudySet {
  const { topic, notes, decks = [], count = 8, track } = params;
  const now = Date.now();
  const titleClean = topic?.trim() || "Offline Smart Memorize Drill";

  let facts: ExtractedFact[] = [];
  if (notes && notes.trim().length > 0) {
    facts = extractStructuredFactsFromText(notes, titleClean);
  }
  if (facts.length === 0 && decks.length > 0) {
    for (const d of decks.slice(0, 3)) {
      for (const c of d.cards) {
        facts.push({
          prompt: c.front,
          answer: c.back.split("\n")[0].trim() || c.back,
          tag: c.highYieldTag || d.title,
          pearl: c.clinicalPearl || c.back,
        });
      }
    }
  }

  const chosen = facts.slice(0, Math.max(1, count));
  const allAnswers = facts.map((f) => f.answer);

  const items: SmartStudyItem[] = chosen.map((fact, idx) => {
    // Keep answer concise enough for typing/cloze
    const shortAns =
      fact.answer.length > 68
        ? fact.answer.split(/[.;,]/)[0].trim().slice(0, 65)
        : fact.answer;

    const promptClean = fact.prompt.replace(/\?+$/, "").trim();
    const promptWithBlank = `${promptClean}: ____.`;

    return {
      id: `ss-off-${now}-${idx}`,
      promptWithBlank,
      answer: shortAns,
      distractors: pickDistractors(shortAns, allAnswers, 3),
      hint: `Tag: ${fact.tag} · Starts with "${shortAns.slice(0, 2)}..."`,
      explanation: fact.pearl || `${fact.prompt} — ${fact.answer}`,
      topicTag: fact.tag,
    };
  });

  return {
    id: `smart-off-${now}`,
    title: `${titleClean} (Offline Cloze)`,
    topic: titleClean,
    track,
    createdAt: now,
    items,
  };
}
