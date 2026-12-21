import type {
  ChartDisplayFilters,
  SavedScenario,
  SimulationConfig,
  TimeRangeFilter,
  ViewMode,
} from "../types/simulation";
import { getDefaultSimulationConfig } from "./financing";

export const SCENARIOS_STORAGE_KEY = "credimo-saved-scenarios-v1";
export const SCENARIOS_EXPORT_FORMAT = "credimo-scenarios";
export const SCENARIOS_EXPORT_VERSION = 1;

export interface ScenariosExportBundle {
  format: typeof SCENARIOS_EXPORT_FORMAT;
  version: typeof SCENARIOS_EXPORT_VERSION;
  exportedAt: string;
  scenarios: SavedScenario[];
}

export type ScenariosImportResult =
  { ok: true; scenarios: SavedScenario[] } | { ok: false; error: string };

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

export function sanitizeScenarioRecord(
  item: unknown,
  nowIso: string = new Date().toISOString(),
): SavedScenario | null {
  if (!item || typeof item !== "object") return null;
  const candidate = item as Record<string, unknown>;
  const rawConfig = candidate.config;
  if (!rawConfig || typeof rawConfig !== "object" || Array.isArray(rawConfig)) {
    return null;
  }
  const configObj = rawConfig as Partial<SimulationConfig>;
  if (typeof configObj.propertyValue !== "number" || !Number.isFinite(configObj.propertyValue)) {
    return null;
  }

  const mergedConfig = mergeConfigWithDefaults(configObj);
  const id =
    typeof candidate.id === "string" && candidate.id.trim().length > 0
      ? candidate.id.trim()
      : generateScenarioId();
  const name =
    typeof candidate.name === "string" ? normalizeScenarioName(candidate.name) : "Cenário salvo";
  const createdAt = typeof candidate.createdAt === "string" ? candidate.createdAt : nowIso;
  const updatedAt = typeof candidate.updatedAt === "string" ? candidate.updatedAt : createdAt;
  const viewMode: ViewMode =
    candidate.viewMode === "installment" || candidate.viewMode === "composition"
      ? candidate.viewMode
      : "total";

  const defaultFilters: ChartDisplayFilters = {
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
  };
  const rawFilters =
    candidate.filters && typeof candidate.filters === "object"
      ? (candidate.filters as Partial<ChartDisplayFilters>)
      : undefined;
  const filters: ChartDisplayFilters = rawFilters
    ? {
        ...defaultFilters,
        ...rawFilters,
        activeGroups: {
          ...defaultFilters.activeGroups,
          ...rawFilters.activeGroups,
        },
      }
    : defaultFilters;

  const rawTimeRange =
    candidate.timeRange && typeof candidate.timeRange === "object"
      ? (candidate.timeRange as Partial<TimeRangeFilter>)
      : undefined;
  const timeRange: TimeRangeFilter =
    rawTimeRange &&
    typeof rawTimeRange.startMonth === "number" &&
    typeof rawTimeRange.endMonth === "number"
      ? {
          startMonth: Math.max(1, Math.floor(rawTimeRange.startMonth)),
          endMonth: Math.max(1, Math.floor(rawTimeRange.endMonth)),
          preset:
            rawTimeRange.preset === "1y" ||
            rawTimeRange.preset === "5y" ||
            rawTimeRange.preset === "10y" ||
            rawTimeRange.preset === "20y" ||
            rawTimeRange.preset === "custom"
              ? rawTimeRange.preset
              : "all",
        }
      : {
          startMonth: 1,
          endMonth: mergedConfig.termMonths,
          preset: "all",
        };

  return {
    id,
    name,
    createdAt,
    updatedAt,
    config: mergedConfig,
    viewMode,
    filters,
    timeRange,
  };
}

export function buildScenarioFilename(
  name?: string,
  nowIso: string = new Date().toISOString(),
): string {
  const datePart = nowIso.slice(0, 10);
  if (!name) {
    return `credimo-cenarios-${datePart}.json`;
  }
  const slug = name
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return `credimo-cenario-${slug || "salvo"}.json`;
}

export function serializeScenariosExport(
  scenarios: readonly SavedScenario[],
  nowIso: string = new Date().toISOString(),
): string {
  const bundle: ScenariosExportBundle = {
    format: SCENARIOS_EXPORT_FORMAT,
    version: SCENARIOS_EXPORT_VERSION,
    exportedAt: nowIso,
    scenarios: cloneValue([...scenarios]),
  };
  return JSON.stringify(bundle, null, 2);
}

export function parseImportedScenarios(
  jsonText: string,
  nowIso: string = new Date().toISOString(),
): ScenariosImportResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return { ok: false, error: "Não foi possível ler o arquivo JSON selecionado." };
  }

  let rawItems: unknown[] = [];
  if (Array.isArray(parsed)) {
    rawItems = parsed;
  } else if (parsed && typeof parsed === "object") {
    const obj = parsed as Record<string, unknown>;
    if (Array.isArray(obj.scenarios)) {
      rawItems = obj.scenarios;
    } else if (obj.config && typeof obj.config === "object") {
      rawItems = [obj];
    } else if (
      typeof obj.propertyValue === "number" &&
      obj.overrides &&
      typeof obj.overrides === "object"
    ) {
      // Compatível com arquivos individuais credimo-simulacao.json exportados da configuração atual
      rawItems = [
        {
          name: "Simulação importada",
          config: obj,
        },
      ];
    } else {
      return {
        ok: false,
        error: "Arquivo inválido: formato não compatível com cenários do Credimo.",
      };
    }
  } else {
    return {
      ok: false,
      error: "Arquivo inválido: formato não compatível com cenários do Credimo.",
    };
  }

  const valid: SavedScenario[] = [];
  for (const item of rawItems) {
    const sanitized = sanitizeScenarioRecord(item, nowIso);
    if (sanitized) {
      valid.push(sanitized);
    }
  }

  if (valid.length === 0) {
    return { ok: false, error: "Nenhum cenário válido encontrado no arquivo." };
  }

  return { ok: true, scenarios: valid };
}

function buildUniqueImportedName(name: string, usedNames: Set<string>): string {
  const normalized = normalizeScenarioName(name);
  if (!usedNames.has(normalized.toLowerCase())) {
    return normalized;
  }
  const cleanBase = normalized.replace(/\s+\(\d+\)$/, "").trim();
  let counter = 2;
  while (counter < 999) {
    const candidate = `${cleanBase} (${counter})`.slice(0, 60);
    if (!usedNames.has(candidate.toLowerCase())) {
      return candidate;
    }
    counter += 1;
  }
  return `${cleanBase} (${Date.now()})`.slice(0, 60);
}

export function mergeImportedScenarios(
  existing: readonly SavedScenario[],
  incoming: readonly SavedScenario[],
  nowIso: string = new Date().toISOString(),
): { next: SavedScenario[]; addedCount: number; firstImportedId: string | null } {
  const usedIds = new Set(existing.map((s) => s.id));
  const usedNames = new Set(existing.map((s) => s.name.toLowerCase()));
  const prepared: SavedScenario[] = [];

  for (const item of incoming) {
    const id = usedIds.has(item.id) ? generateScenarioId() : item.id;
    const name = buildUniqueImportedName(item.name, usedNames);
    usedIds.add(id);
    usedNames.add(name.toLowerCase());
    prepared.push({
      ...cloneValue(item),
      id,
      name,
      updatedAt: item.updatedAt || nowIso,
    });
  }

  return {
    next: [...prepared, ...existing],
    addedCount: prepared.length,
    firstImportedId: prepared[0]?.id ?? null,
  };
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
      const sanitized = sanitizeScenarioRecord(item);
      if (sanitized) {
        valid.push(sanitized);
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
