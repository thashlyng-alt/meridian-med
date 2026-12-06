export interface ParsedModelOutput {
  reasoning: string;
  answer: string;
  isReasoningComplete: boolean;
}

/**
 * Splits a streaming or completed response containing <reasoning>...</reasoning>
 * into separate collapsible reasoning text and primary Markdown answer text.
 */
export function parseReasoningAndAnswer(raw: string): ParsedModelOutput {
  const openTag = "<reasoning>";
  const closeTag = "</reasoning>";

  const openIdx = raw.indexOf(openTag);
  if (openIdx === -1) {
    // Handle edge case where model has not emitted <reasoning> yet or skipped it
    const trimmed = raw.trimStart();
    if (trimmed.startsWith("<") && openTag.startsWith(trimmed)) {
      return { reasoning: "", answer: "", isReasoningComplete: false };
    }
    return { reasoning: "", answer: raw, isReasoningComplete: true };
  }

  const afterOpen = raw.slice(openIdx + openTag.length);
  const closeIdx = afterOpen.indexOf(closeTag);

  if (closeIdx === -1) {
    return {
      reasoning: afterOpen.trim(),
      answer: "",
      isReasoningComplete: false,
    };
  }

  const reasoning = afterOpen.slice(0, closeIdx).trim();
  const answer = afterOpen.slice(closeIdx + closeTag.length).trimStart();

  return {
    reasoning,
    answer,
    isReasoningComplete: true,
  };
}
