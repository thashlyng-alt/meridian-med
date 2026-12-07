export interface ParsedExamOption {
  id: string; // "A", "B", "C", "D", "E"
  text: string;
  isCorrect: boolean;
}

export interface ParsedExamQuestion {
  id: string;
  system: string;
  vignette: string;
  question: string;
  options: ParsedExamOption[];
  correctIndex: number;
  explanation: string;
  educationalObjective: string;
  sourceFile?: string;
}

export interface ParsedBankResult {
  title: string;
  system: string;
  questions: ParsedExamQuestion[];
  totalParsed: number;
}

function cleanHtmlTags(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|tr|h[1-6]|section|article|blockquote)>/gi, "\n")
    .replace(/<\/(td|th)>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/[ \t]+/g, " ")
    .replace(/\n[ \t]+/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function inferSystemFromTitle(fileName: string, text: string): string {
  const combined = `${fileName} ${text.slice(0, 3000)}`.toLowerCase();
  if (/anaemia|anemia|leuk|haem|blood|iron/i.test(combined)) return "Haematology (Sem 5)";
  if (/dm|diabetes|dka|hhs|thyroid|endocrine/i.test(combined)) return "Endocrinology (Sem 5)";
  if (/neuro|cranial|stroke|brain|mening/i.test(combined)) return "Neurology (Sem 5)";
  if (/cardio|heart|stemi|ecg|murmur/i.test(combined)) return "Cardiovascular";
  if (/resp|lung|copd|asthma|tb|pneumonia/i.test(combined)) return "Respiratory";
  if (/renal|kidney|r_t_a|glomerul/i.test(combined)) return "Renal";
  if (/clinical skills|osce|history/i.test(combined)) return "Clinical Skills (Sem 5)";
  return "Clinical Medicine (Sem 5)";
}

export function parseClaudeMcqBank(rawContent: string, fileName: string): ParsedBankResult {
  const isHtml = /<html|<div|<p|<body|<table/i.test(rawContent);
  const textContent = isHtml ? cleanHtmlTags(rawContent) : rawContent;
  const system = inferSystemFromTitle(fileName, textContent);
  const cleanTitle = fileName
    .replace(/\.[^/.]+$/, "")
    .replace(/_/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .trim();

  // JSON format check
  if (rawContent.trim().startsWith("[") || rawContent.trim().startsWith("{")) {
    try {
      const parsedJson = JSON.parse(rawContent.trim());
      const rawList = Array.isArray(parsedJson)
        ? parsedJson
        : Array.isArray(parsedJson.questions)
        ? parsedJson.questions
        : null;
      if (rawList && rawList.length > 0) {
        const questions: ParsedExamQuestion[] = rawList.map((item: any, idx: number) => {
          const rawOpts = item.options || [];
          const correctIdx =
            typeof item.correctIndex === "number"
              ? item.correctIndex
              : typeof item.answer === "string" && /^[A-E]$/i.test(item.answer.trim())
              ? item.answer.trim().toUpperCase().charCodeAt(0) - 65
              : 0;
          const options: ParsedExamOption[] = Array.isArray(rawOpts)
            ? rawOpts.map((opt: any, oIdx: number) => ({
                id: String.fromCharCode(65 + oIdx),
                text:
                  typeof opt === "string"
                    ? opt.replace(/^[A-E][).:\s-]+/i, "").trim()
                    : String(opt.text || ""),
                isCorrect: oIdx === correctIdx,
              }))
            : [];
          return {
            id: `q-claude-${Date.now()}-${idx}`,
            system: item.system || system,
            vignette: item.vignette || item.stem || "",
            question:
              item.question ||
              (item.vignette
                ? "Which of the following is the most likely diagnosis / next step?"
                : item.stem || ""),
            options,
            correctIndex: correctIdx,
            explanation:
              item.explanation ||
              item.rationale ||
              "Review the corresponding UCT clinical guidelines and course notes.",
            educationalObjective:
              item.educationalObjective ||
              item.objective ||
              item.pearl ||
              "High-yield board concept.",
            sourceFile: fileName,
          };
        });
        return {
          title: cleanTitle,
          system,
          questions,
          totalParsed: questions.length,
        };
      }
    } catch {
      // Fall through to text block parser
    }
  }

  // Regex chunker for questions: looks for "Question 1", "1.", "Q1:", or numbered blocks
  const questionBlocks = textContent.split(
    /(?=(?:(?:Question|Q)\s*\d+[\.:\s]|\b\d{1,3}[\.\)]\s+[A-Z]))/i
  );
  const questions: ParsedExamQuestion[] = [];

  for (let bIdx = 0; bIdx < questionBlocks.length; bIdx++) {
    const block = questionBlocks[bIdx].trim();
    if (!block || block.length < 35) continue;

    // Detect Answer key
    const ansMatch =
      block.match(
        /(?:Correct Answer|Answer Key|Answer|Key|Correct Option)[:\s*]+([A-E])\b/i
      ) || block.match(/\b([A-E])\s*(?:is correct|is the correct answer)\b/i);
    const correctLetter = ansMatch ? ansMatch[1].toUpperCase() : null;
    const correctIdx = correctLetter ? correctLetter.charCodeAt(0) - 65 : 0;

    // Detect Explanation
    const explMatch =
      block.match(
        /(?:Explanation|Rationale|Discussion)[:\s*]+([\s\S]*?)(?=(?:Educational Objective|Objective|Key Takeaway|Clinical Pearl|$))/i
      ) ||
      block.match(
        /(?:Answer Key|Answer)[\s\S]*?\n\n([\s\S]*?)(?=(?:Educational Objective|$))/i
      );
    const explanation = explMatch
      ? explMatch[1].trim()
      : "Review the corresponding UCT clinical guidelines and course notes.";

    // Detect Educational Objective
    const objMatch = block.match(
      /(?:Educational Objective|Objective|Key Takeaway|Clinical Pearl)[:\s*]+([\s\S]*?)(?=\n\n|$)/i
    );
    const educationalObjective = objMatch
      ? objMatch[1].trim()
      : explanation.length > 20
      ? explanation.slice(0, 160) + "..."
      : "High-yield clinical exam concept.";

    // Strip header numbering (e.g. "Question 1." or "1.")
    const bodyWithoutHeader = block
      .replace(/^(?:Question|Q)?\s*\d+[\.:\)\s-]+/i, "")
      .trim();

    // Extract options A through E
    const optionMatches: Array<{ id: string; text: string }> = [];
    const optRegex = /(?:^|\n)\s*([A-E])[).:\s-]+([^\n\r]+)/gi;
    let match: RegExpExecArray | null;
    let firstOptIndex = -1;
    while ((match = optRegex.exec(bodyWithoutHeader)) !== null) {
      if (firstOptIndex === -1) firstOptIndex = match.index;
      const optId = match[1].toUpperCase();
      const optText = match[2].trim();
      if (!optionMatches.some((o) => o.id === optId)) {
        optionMatches.push({ id: optId, text: optText });
      }
    }

    // Vignette is everything prior to option A
    let vignette =
      firstOptIndex > 0
        ? bodyWithoutHeader.slice(0, firstOptIndex).trim()
        : bodyWithoutHeader.slice(0, 400).trim();
    vignette = vignette.replace(/(?:Answer|Correct Answer)[\s\S]*$/i, "").trim();

    // Sub-question prompt extraction
    let questionText =
      "Which of the following is the most appropriate next step in management / diagnosis?";
    const questionMarkMatch = vignette.match(/([^.?!;]+\?)\s*$/);
    if (questionMarkMatch) {
      questionText = questionMarkMatch[1].trim();
      vignette = vignette.slice(0, vignette.length - questionText.length).trim();
    }

    if (optionMatches.length >= 2) {
      const options: ParsedExamOption[] = optionMatches.map((opt, i) => ({
        id: opt.id,
        text: opt.text,
        isCorrect: correctLetter ? opt.id === correctLetter : i === 0,
      }));
      questions.push({
        id: `q-parsed-${Date.now()}-${bIdx}`,
        system,
        vignette: vignette || questionText,
        question: questionText,
        options,
        correctIndex: correctIdx < options.length ? correctIdx : 0,
        explanation,
        educationalObjective,
        sourceFile: fileName,
      });
    }
  }

  return {
    title: cleanTitle,
    system,
    questions,
    totalParsed: questions.length,
  };
}
