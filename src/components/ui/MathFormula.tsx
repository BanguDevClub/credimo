import katex from "katex";
import { useMemo } from "react";

interface MathFormulaProps {
  tex: string;
  displayMode?: boolean;
  className?: string;
}

export function MathFormula({ tex, displayMode = true, className = "" }: MathFormulaProps) {
  const html = useMemo(
    () =>
      katex.renderToString(tex, {
        displayMode,
        throwOnError: false,
        strict: "ignore",
      }),
    [tex, displayMode],
  );

  if (displayMode) {
    return (
      <div
        className={`katex-block-wrapper ${className}`}
        // KaTeX generates safe sanitized HTML from static formula strings
        // biome-ignore lint/security/noDangerouslySetInnerHtml: static KaTeX output
        dangerouslySetInnerHTML={{ __html: html }}
      />
    );
  }

  return (
    <span
      className={className}
      // biome-ignore lint/security/noDangerouslySetInnerHtml: static KaTeX output
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
