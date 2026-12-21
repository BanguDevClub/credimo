import type {
  ChartDisplayFilters,
  SavedScenario,
  SimulationConfig,
  TimeRangeFilter,
  ViewMode,
} from "../types/simulation";
import { getDefaultSimulationConfig } from "./financing";

export const SCENARIOS_STORAGE_KEY = "credimo-saved-scenarios-v1";

function cloneValue<T>(value: T): T {
  if (typeof structuredClone === "function") {
    return structuredClone(value);
  }
  return JSON.parse(JSON.stringify(value)) as T;
}

function generateScenarioId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `scenario-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function normalizeScenarioName(name: string): string {
  const trimmed = name.trim();
  return trimmed.length > 0 ? trimmed.slice(0, 60) : "Cenário sem nome";
}

/**
 * Mescla uma configuração salva/importada sobre os defaults atuais,
 * garantindo compatibilidade retroativa caso novos campos sejam adicionados.
 */
export function mergeConfigWithDefaults(partial: Partial<SimulationConfig>): SimulationConfig {
  const defaults = getDefaultSimulationConfig();
  return {
    ...defaults,
    ...partial,
    fgts: { ...defaults.fgts, ...partial.fgts },
    consortium: { ...defaults.consortium, ...partial.consortium },
    selic: { ...defaults.selic, ...partial.selic },
    overrides: { ...defaults.overrides, ...partial.overrides },
  };
}

export interface ScenarioSnapshot {
  config: SimulationConfig;
  viewMode: ViewMode;
  filters: ChartDisplayFilters;
  timeRange: TimeRangeFilter;
}

export function createSavedScenario(
  name: string,
  snapshot: ScenarioSnapshot,
  nowIso: string = new Date().toISOString(),
): SavedScenario {
  return {
    id: generateScenarioId(),
    name: normalizeScenarioName(name),
    createdAt: nowIso,
    updatedAt: nowIso,
    config: cloneValue(snapshot.config),
    viewMode: snapshot.viewMode,
    filters: cloneValue(snapshot.filters),
    timeRange: cloneValue(snapshot.timeRange),
  };
}

export function buildClonedName(baseName: string, existing: readonly SavedScenario[]): string {
  const cleanBase = baseName.replace(/\s+\(\d+\)$/, "").trim();
  const root = cleanBase.startsWith("Cópia de ") ? cleanBase : `Cópia de ${cleanBase}`;
  const used = new Set(existing.map((s) => s.name.toLowerCase()));
  if (!used.has(root.toLowerCase())) {
    return root.slice(0, 60);
  }
  let counter = 2;
  while (counter < 999) {
    const candidate = `${root} (${counter})`.slice(0, 60);
    if (!used.has(candidate.toLowerCase())) {
      return candidate;
    }
    counter += 1;
  }
  return `${root} (${Date.now()})`.slice(0, 60);
}

export function cloneSavedScenario(
  source: SavedScenario,
  existing: readonly SavedScenario[],
  nowIso: string = new Date().toISOString(),
): SavedScenario {
  return {
    id: generateScenarioId(),
    name: buildClonedName(source.name, existing),
    createdAt: nowIso,
    updatedAt: nowIso,
    config: cloneValue(source.config),
    viewMode: source.viewMode,
    filters: cloneValue(source.filters),
    timeRange: cloneValue(source.timeRange),
  };
}

export function renameSavedScenario(
  scenarios: readonly SavedScenario[],
  id: string,
  nextName: string,
  nowIso: string = new Date().toISOString(),
): SavedScenario[] {
  const normalized = normalizeScenarioName(nextName);
  return scenarios.map((item) =>
    item.id === id ? { ...item, name: normalized, updatedAt: nowIso } : item,
  );
}

export function updateSavedScenario(
  scenarios: readonly SavedScenario[],
  id: string,
  snapshot: ScenarioSnapshot,
  nowIso: string = new Date().toISOString(),
): SavedScenario[] {
  return scenarios.map((item) =>
    item.id === id
      ? {
          ...item,
          updatedAt: nowIso,
          config: cloneValue(snapshot.config),
          viewMode: snapshot.viewMode,
          filters: cloneValue(snapshot.filters),
          timeRange: cloneValue(snapshot.timeRange),
        }
      : item,
  );
}

export function deleteSavedScenario(
  scenarios: readonly SavedScenario[],
  id: string,
): SavedScenario[] {
  return scenarios.filter((item) => item.id !== id);
}

export function loadSavedScenarios(): SavedScenario[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(SCENARIOS_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const valid: SavedScenario[] = [];
    for (const item of parsed) {
      if (
        item &&
        typeof item === "object" &&
        "id" in item &&
        typeof item.id === "string" &&
        "name" in item &&
        typeof item.name === "string" &&
        "config" in item &&
        item.config &&
        typeof item.config === "object"
      ) {
        const record = item as Partial<SavedScenario> & {
          id: string;
          name: string;
          config: Partial<SimulationConfig>;
        };
        valid.push({
          id: record.id,
          name: normalizeScenarioName(record.name),
          createdAt:
            typeof record.createdAt === "string" ? record.createdAt : new Date().toISOString(),
          updatedAt:
            typeof record.updatedAt === "string" ? record.updatedAt : new Date().toISOString(),
          config: mergeConfigWithDefaults(record.config),
          viewMode:
            record.viewMode === "installment" || record.viewMode === "composition"
              ? record.viewMode
              : "total",
          filters: record.filters ?? {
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
          timeRange: record.timeRange ?? {
            startMonth: 1,
            endMonth: mergeConfigWithDefaults(record.config).termMonths,
            preset: "all",
          },
        });
      }
    }
    return valid;
  } catch {
    return [];
  }
}

export function persistSavedScenarios(scenarios: readonly SavedScenario[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SCENARIOS_STORAGE_KEY, JSON.stringify(scenarios));
  } catch {
    // Ignora erros de quota/modo privado sem interromper a simulação
  }
}
