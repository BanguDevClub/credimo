import { describe, expect, it } from "vitest";
import credimoData from "../../data/credimo-data.json";
import type { ModalityPreset } from "../../types/simulation";
import { buildExportMetadata, buildTablePdfBytes, encodeWinAnsi } from "../exportTable";
import { getDefaultSimulationConfig, simulateAllModalities } from "../financing";
import { simulateSelic } from "../selic";

const PRESETS = credimoData.presets as ModalityPreset[];

describe("table PDF & WinAnsi export", () => {
  it("encodes Portuguese accented characters into WinAnsi bytes and normalizes ≥", () => {
    const encoded = encodeWinAnsi("Amortização SELIC ≥ 1%");
    const decoded = Array.from(encoded);
    expect(decoded).toContain(0xe7); // ç
    expect(decoded).toContain(0xe3); // ã
    expect(new TextDecoder("latin1").decode(encoded)).toContain(">=");
  });

  it("builds a valid single-page PDF 1.4 document with metadata block, header, rows and xref", () => {
    const bytes = buildTablePdfBytes({
      filename: "teste.pdf",
      title: "Credimo — Evolução Mensal",
      subtitle: "Itaú Unibanco · 24 meses",
      headers: ["Mês", "Parcela", "Saldo Devedor"],
      metadata: [
        { label: "Indexador TR", value: "1,95% a.a." },
        { label: "Tarifa adm.", value: "R$ 25,00" },
        { label: "Seguro MIP", value: "0,0210% a.m." },
        { label: "Seguro DFI", value: "0,0080% a.m." },
      ],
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
    expect(text).toContain("PARAMETROS E CONSTANTES DA SIMULACAO");
    expect(text).toContain("Indexador TR");
    expect(text).toContain("Seguro MIP");
    expect(text).toContain("R$ 3.500,00");
  });

  it("paginates automatically across multiple pages and keeps metadata block only on page 1", () => {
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
      metadata: [
        { label: "Taxa", value: "10,26% a.a." },
        { label: "TR", value: "1,95% a.a." },
      ],
      rows,
    });

    const text = new TextDecoder("latin1").decode(bytes);
    expect(text).toMatch(/\/Count [2-9]/);
    expect(text).toContain("2 de");
    const matches = text.match(/PARAMETROS E CONSTANTES DA SIMULACAO/g) ?? [];
    expect(matches).toHaveLength(1);
  });
});

describe("buildExportMetadata", () => {
  it("includes TR, MIP, DFI, admin fee, upfront fees and interest for financing", () => {
    const config = getDefaultSimulationConfig();
    const results = simulateAllModalities(PRESETS, config);
    const bank = results.find((m) => m.preset.kind === "financing");
    const selic = simulateSelic(config, bank, config.termMonths);

    const meta = buildExportMetadata({
      config,
      modality: bank,
      selicResult: selic,
      isSelic: false,
    });
    const labels = meta.map((m) => m.label);
    expect(labels).toContain("Indexador TR");
    expect(labels).toContain("Seguro MIP");
    expect(labels).toContain("Seguro DFI");
    expect(labels).toContain("Tarifa adm. mensal");
    expect(labels).toContain("Tarifas iniciais");
    expect(labels).toContain("CET estimado");
  });

  it("includes INCC, admin fee total, reserve fund, insurance and bid for consortium", () => {
    const config = getDefaultSimulationConfig();
    const results = simulateAllModalities(PRESETS, config);
    const consortium = results.find((m) => m.preset.kind === "consortium");
    const selic = simulateSelic(config, consortium, config.termMonths);

    const meta = buildExportMetadata({
      config,
      modality: consortium,
      selicResult: selic,
      isSelic: false,
    });
    const labels = meta.map((m) => m.label);
    expect(labels).toContain("Indexador INCC");
    expect(labels).toContain("Taxa adm. total");
    expect(labels).toContain("Fundo de reserva");
    expect(labels).toContain("Seguro prestamista");
    expect(labels).toContain("Lance");
    expect(labels).toContain("Contemplação est.");
  });

  it("includes Selic rate, B3 custody, regressive IR and yield summary for SELIC export", () => {
    const config = getDefaultSimulationConfig();
    const results = simulateAllModalities(PRESETS, config);
    const ref = results[0];
    const selic = simulateSelic(config, ref, config.termMonths);

    const meta = buildExportMetadata({ config, modality: ref, selicResult: selic, isSelic: true });
    const labels = meta.map((m) => m.label);
    expect(labels).toContain("Taxa Selic base");
    expect(labels).toContain("Custódia B3");
    expect(labels).toContain("IR regressivo");
    expect(labels).toContain("Rend. líquido final");
    expect(labels).toContain("Saldo líquido final");
  });
});
