import { beforeEach, describe, expect, it } from "vitest";
import { getDefaultSimulationConfig } from "../financing";
import {
  buildClonedName,
  cloneSavedScenario,
  createSavedScenario,
  deleteSavedScenario,
  loadSavedScenarios,
  persistSavedScenarios,
  renameSavedScenario,
  SCENARIOS_STORAGE_KEY,
  type ScenarioSnapshot,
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
});
