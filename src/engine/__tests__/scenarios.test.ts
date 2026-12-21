import { beforeEach, describe, expect, it } from "vitest";
import { getDefaultSimulationConfig } from "../financing";
import {
  buildClonedName,
  buildScenarioFilename,
  cloneSavedScenario,
  createSavedScenario,
  deleteSavedScenario,
  loadSavedScenarios,
  mergeImportedScenarios,
  parseImportedScenarios,
  persistSavedScenarios,
  renameSavedScenario,
  SCENARIOS_EXPORT_FORMAT,
  SCENARIOS_STORAGE_KEY,
  type ScenarioSnapshot,
  serializeScenariosExport,
  updateSavedScenario,
} from "../scenarios";

function makeSnapshot(propertyValue = 400_000): ScenarioSnapshot {
  const config = getDefaultSimulationConfig();
  config.propertyValue = propertyValue;
  return {
    config,
    viewMode: "total",
    filters: {
      showSelic: true,
      showSelicGross: false,
      showTotalWealthOverlay: false,
      showDownPaymentInTotal: false,
      showAmortizationBreakdown: false,
      highlightCrossover: true,
      groupByYear: true,
      selectedCompositionId: "banco-itau",
      selectedTableModalityId: "banco-itau",
      activeGroups: { mcmv: true, fgts: true, bank: true, consortium: true },
    },
    timeRange: { preset: "all", startMonth: 1, endMonth: config.termMonths },
  };
}

describe("saved scenarios engine", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("creates an isolated deep copy with normalized name", () => {
    const snap = makeSnapshot(450_000);
    const created = createSavedScenario("  Meu Apê  ", snap, "2026-12-21T12:00:00.000Z");

    snap.config.propertyValue = 999_000;
    expect(created.name).toBe("Meu Apê");
    expect(created.config.propertyValue).toBe(450_000);
  });

  it("clones scenarios with unique readable names", () => {
    const original = createSavedScenario("MCMV F3", makeSnapshot(380_000));
    const clone1 = cloneSavedScenario(original, [original]);
    const clone2 = cloneSavedScenario(original, [original, clone1]);

    expect(clone1.name).toBe("Cópia de MCMV F3");
    expect(clone2.name).toBe("Cópia de MCMV F3 (2)");
    expect(clone1.id).not.toBe(original.id);
    expect(buildClonedName("Cópia de MCMV F3", [original, clone1])).toBe("Cópia de MCMV F3 (2)");

    // Mutating clone config does not affect original
    clone1.config.propertyValue = 500_000;
    expect(original.config.propertyValue).toBe(380_000);
  });

  it("renames, updates, and deletes scenarios cleanly", () => {
    const s = createSavedScenario("Original", makeSnapshot(400_000));
    const renamed = renameSavedScenario([s], s.id, "Renomeado");
    expect(renamed[0]?.name).toBe("Renomeado");

    const updated = updateSavedScenario(renamed, s.id, makeSnapshot(620_000));
    expect(updated[0]?.config.propertyValue).toBe(620_000);

    const deleted = deleteSavedScenario(updated, s.id);
    expect(deleted).toHaveLength(0);
  });

  it("persists and recovers safely from corrupted localStorage", () => {
    const s = createSavedScenario("Salvo", makeSnapshot(350_000));
    persistSavedScenarios([s]);
    const loaded = loadSavedScenarios();
    expect(loaded).toHaveLength(1);
    expect(loaded[0]?.name).toBe("Salvo");

    window.localStorage.setItem(SCENARIOS_STORAGE_KEY, "{invalid-json");
    expect(loadSavedScenarios()).toEqual([]);
  });

  it("serializes and parses exported scenario bundles, arrays, single scenarios, and raw configs", () => {
    const s1 = createSavedScenario("Casa Praia", makeSnapshot(550_000), "2026-12-21T10:00:00.000Z");
    const json = serializeScenariosExport([s1], "2026-12-21T10:05:00.000Z");
    const parsedBundle = JSON.parse(json) as { format: string; scenarios: unknown[] };
    expect(parsedBundle.format).toBe(SCENARIOS_EXPORT_FORMAT);
    expect(parsedBundle.scenarios).toHaveLength(1);

    const fromBundle = parseImportedScenarios(json);
    expect(fromBundle.ok).toBe(true);
    if (fromBundle.ok) {
      expect(fromBundle.scenarios[0]?.name).toBe("Casa Praia");
      expect(fromBundle.scenarios[0]?.config.propertyValue).toBe(550_000);
    }

    const fromArray = parseImportedScenarios(JSON.stringify([s1]));
    expect(fromArray.ok).toBe(true);

    const fromSingle = parseImportedScenarios(JSON.stringify(s1));
    expect(fromSingle.ok).toBe(true);

    const fromRawConfig = parseImportedScenarios(JSON.stringify(s1.config));
    expect(fromRawConfig.ok).toBe(true);
    if (fromRawConfig.ok) {
      expect(fromRawConfig.scenarios[0]?.name).toBe("Simulação importada");
      expect(fromRawConfig.scenarios[0]?.config.propertyValue).toBe(550_000);
    }
  });

  it("rejects invalid or incompatible JSON payloads cleanly", () => {
    expect(parseImportedScenarios("{broken").ok).toBe(false);
    expect(parseImportedScenarios('{"foo":"bar"}').ok).toBe(false);
    expect(parseImportedScenarios('{"scenarios":[]}').ok).toBe(false);
  });

  it("merges imported scenarios without losing existing ones and deduplicates ids and names", () => {
    const existing = createSavedScenario("Meu Apê", makeSnapshot(400_000));
    const importedSame = { ...existing, config: makeSnapshot(700_000).config };
    const importedNew = createSavedScenario("Apartamento Novo", makeSnapshot(480_000));

    const { next, addedCount } = mergeImportedScenarios([existing], [importedSame, importedNew]);
    expect(addedCount).toBe(2);
    expect(next).toHaveLength(3);
    expect(next.map((s) => s.name)).toContain("Meu Apê (2)");
    expect(next.map((s) => s.name)).toContain("Apartamento Novo");
    expect(new Set(next.map((s) => s.id)).size).toBe(3);
  });

  it("builds safe filenames for single and batch scenario exports", () => {
    expect(buildScenarioFilename(undefined, "2026-12-21T15:00:00.000Z")).toBe(
      "credimo-cenarios-2026-12-21.json",
    );
    expect(buildScenarioFilename("Apê 400k + FGTS (São Paulo)")).toBe(
      "credimo-cenario-ape-400k-fgts-sao-paulo.json",
    );
  });
});
