import katex from "katex";
import { useMemo } from "react";

interface FormulaProps {
  tex: string;
  displayMode?: boolean;
}

export function Formula({ tex, displayMode = true }: FormulaProps) {
  const html = useMemo(() => {
    try {
      return katex.renderToString(tex, {
        displayMode,
        throwOnError: false,
        strict: "ignore",
      });
    } catch {
      return tex;
    }
  }, [tex, displayMode]);

  return (
    <div
      className={displayMode ? "formula-block" : "formula-inline"}
      // biome-ignore lint/security/noDangerouslySetInnerHtml: Output generated locally by KaTeX with static formulas
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
