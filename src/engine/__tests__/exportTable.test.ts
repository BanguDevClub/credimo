import { describe, expect, it } from "vitest";
import { buildTablePdfBytes, encodeWinAnsi } from "../exportTable";

describe("table PDF & WinAnsi export", () => {
  it("encodes Portuguese accented characters into WinAnsi bytes and normalizes ≥", () => {
    const encoded = encodeWinAnsi("Amortização SELIC ≥ 1%");
    const decoded = Array.from(encoded);
    expect(decoded).toContain(0xe7); // ç
    expect(decoded).toContain(0xe3); // ã
    // ≥ becomes ">="
    expect(new TextDecoder("latin1").decode(encoded)).toContain(">=");
  });

  it("builds a valid single-page PDF 1.4 document with header, rows and xref", () => {
    const bytes = buildTablePdfBytes({
      filename: "teste.pdf",
      title: "Credimo — Evolução Mensal",
      subtitle: "Itaú Unibanco · 24 meses",
      headers: ["Mês", "Parcela", "Saldo Devedor"],
      rows: [
        ["1", "R$ 3.500,00", "R$ 319.000,00"],
        ["2", "R$ 3.490,00", "R$ 318.000,00"],
      ],
      highlightRowIndexes: new Set([1]),
    });

    const text = new TextDecoder("latin1").decode(bytes);
    expect(text.startsWith("%PDF-1.4\n")).toBe(true);
    expect(text.trimEnd().endsWith("%%EOF")).toBe(true);
    expect(text).toContain("/Count 1");
    expect(text).toContain("xref");
    expect(text).toContain("R$ 3.500,00");
  });

  it("paginates automatically across multiple pages when rows exceed one page", () => {
    const rows = Array.from({ length: 75 }, (_, i) => [
      String(i + 1),
      "R$ 2.500,00",
      "R$ 200.000,00",
    ]);
    const bytes = buildTablePdfBytes({
      filename: "multi.pdf",
      title: "Credimo — Série Longa",
      subtitle: "75 meses",
      headers: ["Mês", "Parcela", "Saldo"],
      rows,
    });

    const text = new TextDecoder("latin1").decode(bytes);
    expect(text).toMatch(/\/Count [2-9]/);
    expect(text).toContain("2 de");
  });
});
