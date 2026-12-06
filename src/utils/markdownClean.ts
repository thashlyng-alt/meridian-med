/**
 * Converts stray LaTeX math tokens (like $SpO_2$, $PaCO_2$, $\rightarrow$)
 * into clean Unicode medical notation so Markdown renders cleanly without KaTeX.
 */
export function cleanMedicalMarkdown(text: string): string {
  if (!text) return "";
  return text
    .replace(/\$([A-Za-z0-9_{}^+\-\\.,×÷±≤≥→←↑↓ ]{1,40})\$/g, (_full, inner: string) => {
      return inner
        .replace(/\\rightarrow|\\to/g, "→")
        .replace(/\\leftarrow/g, "←")
        .replace(/\\uparrow/g, "↑")
        .replace(/\\downarrow/g, "↓")
        .replace(/\\geq|\\ge/g, "≥")
        .replace(/\\leq|\\le/g, "≤")
        .replace(/\\pm/g, "±")
        .replace(/\\times/g, "×")
        .replace(/\\approx/g, "≈")
        .replace(/\\Delta/g, "Δ")
        .replace(/\\alpha/g, "α")
        .replace(/\\beta/g, "β")
        .replace(/\\mu/g, "µ")
        .replace(/_\{?0\}?/g, "₀")
        .replace(/_\{?1\}?/g, "₁")
        .replace(/_\{?2\}?/g, "₂")
        .replace(/_\{?3\}?/g, "₃")
        .replace(/_\{?4\}?/g, "₄")
        .replace(/\^\{?2\+\}?/g, "²⁺")
        .replace(/\^\{?3\+\}?/g, "³⁺")
        .replace(/\^\{?\+\}?/g, "⁺")
        .replace(/\^\{?-\}?/g, "⁻")
        .replace(/\\text\{([^}]+)\}/g, "$1")
        .replace(/[{}]/g, "");
    });
}
