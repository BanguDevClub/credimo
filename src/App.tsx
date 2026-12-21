import { BarChart3, Layers, Wallet } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { EquationsPanel } from "./components/EquationsPanel";
import { HeaderBar } from "./components/HeaderBar";
import { KpiStrip } from "./components/KpiStrip";
import { MainChart } from "./components/MainChart";
import { ModalityCards } from "./components/ModalityCards";
import { MonthlyTable } from "./components/MonthlyTable";
import { SettingsSidebar, type SidebarTab } from "./components/SettingsSidebar";
import { SourcesFooter } from "./components/SourcesFooter";
import { SegmentedControl } from "./components/ui/SegmentedControl";
import credimoData from "./data/credimo-data.json";
import {
  getDefaultSimulationConfig,
  resolveRegionalInterest,
  simulateAllModalities,
} from "./engine/financing";
import { formatMonthsAsYears } from "./engine/format";
import {
  cloneSavedScenario,
  createSavedScenario,
  deleteSavedScenario,
  loadSavedScenarios,
  mergeConfigWithDefaults,
  mergeImportedScenarios,
  persistSavedScenarios,
  renameSavedScenario,
  updateSavedScenario,
} from "./engine/scenarios";
import { simulateSelic } from "./engine/selic";
import type {
  ChartDisplayFilters,
  ModalityPreset,
  SavedScenario,
  SimulationConfig,
  ThemeMode,
  TimeRangeFilter,
  ViewMode,
} from "./types/simulation";

const PRESETS = credimoData.presets as ModalityPreset[];
const THEME_STORAGE_KEY = "credimo-theme";

function getInitialTheme(): ThemeMode {
  if (typeof window === "undefined") return "light";
  const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
  if (stored === "light" || stored === "dark") return stored;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function App() {
  const [config, setConfig] = useState<SimulationConfig>(() => getDefaultSimulationConfig());
  const [viewMode, setViewMode] = useState<ViewMode>("total");
  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme);
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>("property");
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [savedScenarios, setSavedScenarios] = useState<SavedScenario[]>(() => loadSavedScenarios());
  const [activeScenarioId, setActiveScenarioId] = useState<string | null>(null);

  const [timeRange, setTimeRange] = useState<TimeRangeFilter>({
    startMonth: 1,
    endMonth: credimoData.defaults.termMonths,
    preset: "all",
  });

  const [filters, setFilters] = useState<ChartDisplayFilters>({
    showSelic: true,
    showSelicGross: false,
    showTotalWealthOverlay: false,
    showDownPaymentInTotal: false,
    showAmortizationBreakdown: false,
    highlightCrossover: true,
    groupByYear: true,
    selectedCompositionId: "banco-itau",
    selectedTableModalityId: "banco-itau",
    activeGroups: {
      mcmv: true,
      fgts: true,
      bank: true,
      consortium: true,
    },
  });

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  }, [theme]);

  useEffect(() => {
    persistSavedScenarios(savedScenarios);
  }, [savedScenarios]);

  const allModalities = useMemo(() => simulateAllModalities(PRESETS, config), [config]);

  const visibleModalities = useMemo(
    () =>
      allModalities.filter((m) => {
        const override = config.overrides[m.preset.id];
        return Boolean(override?.enabled) && filters.activeGroups[m.preset.group];
      }),
    [allModalities, config.overrides, filters.activeGroups],
  );

  const referenceModality = useMemo(
    () =>
      allModalities.find((m) => m.preset.id === config.referenceModalityId) ??
      visibleModalities[0] ??
      allModalities[0],
    [allModalities, visibleModalities, config.referenceModalityId],
  );

  const maxHorizon = useMemo(() => {
    let max = config.termMonths;
    for (const m of visibleModalities) {
      if (m.effectiveTermMonths > max) max = m.effectiveTermMonths;
    }
    if (visibleModalities.length === 0) {
      return Math.max(12, config.termMonths);
    }
    return Math.max(12, max);
  }, [visibleModalities, config.termMonths]);

  // Keep preset="all" aligned whenever horizon grows or shrinks
  const effectiveTimeRange: TimeRangeFilter = useMemo(() => {
    if (timeRange.preset === "all") {
      return { preset: "all", startMonth: 1, endMonth: maxHorizon };
    }
    return {
      ...timeRange,
      startMonth: Math.max(1, Math.min(timeRange.startMonth, maxHorizon - 1)),
      endMonth: Math.max(2, Math.min(timeRange.endMonth, maxHorizon)),
    };
  }, [timeRange, maxHorizon]);

  const selicResult = useMemo(
    () => simulateSelic(config, referenceModality, maxHorizon),
    [config, referenceModality, maxHorizon],
  );

  const crossoverMonth = useMemo(() => {
    if (!referenceModality) return null;
    for (let i = 0; i < selicResult.rows.length; i += 1) {
      const selicRow = selicResult.rows[i];
      const modRow = referenceModality.rows[i];
      if (!selicRow || !modRow) break;
      if (selicRow.netMonthlyYield >= modRow.installment && modRow.installment > 0) {
        return selicRow.month;
      }
    }
    return null;
  }, [selicResult, referenceModality]);

  const handleResetDefaults = () => {
    const fresh = getDefaultSimulationConfig();
    setConfig(fresh);
    setActiveScenarioId(null);
    setTimeRange({ preset: "all", startMonth: 1, endMonth: fresh.termMonths });
  };

  const handleSaveScenario = (name: string) => {
    const created = createSavedScenario(name, {
      config,
      viewMode,
      filters,
      timeRange: effectiveTimeRange,
    });
    setSavedScenarios((prev) => [created, ...prev]);
    setActiveScenarioId(created.id);
  };

  const handleLoadScenario = (scenario: SavedScenario) => {
    setConfig(mergeConfigWithDefaults(scenario.config));
    setViewMode(scenario.viewMode);
    setFilters(scenario.filters);
    setTimeRange(scenario.timeRange);
    setActiveScenarioId(scenario.id);
  };

  const handleUpdateScenario = (id: string) => {
    setSavedScenarios((prev) =>
      updateSavedScenario(prev, id, {
        config,
        viewMode,
        filters,
        timeRange: effectiveTimeRange,
      }),
    );
  };

  const handleCloneScenario = (scenario: SavedScenario) => {
    setSavedScenarios((prev) => {
      const cloned = cloneSavedScenario(scenario, prev);
      return [cloned, ...prev];
    });
  };

  const handleRenameScenario = (id: string, nextName: string) => {
    setSavedScenarios((prev) => renameSavedScenario(prev, id, nextName));
  };

  const handleDeleteScenario = (id: string) => {
    setSavedScenarios((prev) => deleteSavedScenario(prev, id));
    setActiveScenarioId((prev) => (prev === id ? null : prev));
  };

  const handleImportScenarios = (incoming: SavedScenario[]) => {
    setSavedScenarios((prev) => {
      const { next } = mergeImportedScenarios(prev, incoming);
      return next;
    });
  };

  const handleResetPreset = (presetId: string) => {
    const preset = PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setConfig((prev) => ({
      ...prev,
      overrides: {
        ...prev.overrides,
        [presetId]: {
          enabled: prev.overrides[presetId]?.enabled ?? preset.enabledByDefault,
          annualInterestPercent: resolveRegionalInterest(preset, prev),
          subsidy: preset.defaultSubsidy,
          monthlyAdminFee: preset.monthlyAdminFee,
          upfrontEvaluationFee: preset.upfrontEvaluationFee,
          tacFee: preset.tacFee,
          customTermMonths: undefined,
        },
      },
    }));
  };

  const handleApplyRegionAndCotista = (
    region: SimulationConfig["region"],
    isCotistaFgts: boolean,
  ) => {
    setConfig((prev) => {
      const nextOverrides = { ...prev.overrides };
      for (const preset of PRESETS) {
        if (!preset.annualInterestByRegion) continue;
        const current = nextOverrides[preset.id];
        if (!current) continue;
        const regionRates = preset.annualInterestByRegion[region];
        const nextRate = isCotistaFgts ? regionRates.cotista : regionRates.nao_cotista;
        const maxSub = preset.subsidyMaxByRegion?.[region] ?? current.subsidy;
        nextOverrides[preset.id] = {
          ...current,
          annualInterestPercent: nextRate,
          subsidy: Math.min(current.subsidy, maxSub),
        };
      }
      return {
        ...prev,
        region,
        isCotistaFgts,
        overrides: nextOverrides,
      };
    });
  };

  const handleOpenSettingsTab = (tab: "rates" | "selic" | "sources") => {
    setSidebarTab(tab);
    setIsMobileSidebarOpen(true);
  };

  const handleSelectForTable = (id: string) => {
    setFilters((prev) => ({ ...prev, selectedTableModalityId: id }));
    document.getElementById("tabela-mensal")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div className="app-shell">
      <HeaderBar
        config={config}
        theme={theme}
        savedScenariosCount={savedScenarios.length}
        onToggleTheme={() => setTheme((t) => (t === "light" ? "dark" : "light"))}
        onResetDefaults={handleResetDefaults}
        onOpenSettingsTab={handleOpenSettingsTab}
        onOpenMobileSidebar={() => setIsMobileSidebarOpen(true)}
      />

      <div className="workstation">
        <main className="main-pane">
          {/* Mode Bar */}
          <div className="mode-bar">
            <SegmentedControl
              ariaLabel="Modo de visualização do simulador"
              value={viewMode}
              onChange={setViewMode}
              options={[
                { value: "total", label: "Total", icon: <Wallet size={15} /> },
                { value: "installment", label: "Parcela", icon: <BarChart3 size={15} /> },
                { value: "composition", label: "Composição", icon: <Layers size={15} /> },
              ]}
            />

            <div className="mode-summary-pills">
              <span className="badge badge-neutral">{config.amortizationSystem}</span>
              <span className="badge badge-neutral">
                {config.rateConvention === "nominal" ? "Nominal ÷ 12" : "Efetiva"}
              </span>
              <span className="badge badge-neutral">{formatMonthsAsYears(config.termMonths)}</span>
              <span className="badge badge-accent">
                {visibleModalities.length}{" "}
                {visibleModalities.length === 1 ? "linha ativa" : "linhas ativas"}
              </span>
            </div>
          </div>

          <KpiStrip
            visibleModalities={visibleModalities}
            selicResult={selicResult}
            crossoverMonth={crossoverMonth}
            referenceModality={referenceModality}
            showDownPaymentInTotal={filters.showDownPaymentInTotal}
          />

          <MainChart
            mode={viewMode}
            onChangeMode={setViewMode}
            visibleModalities={visibleModalities}
            selicResult={selicResult}
            maxHorizon={maxHorizon}
            timeRange={effectiveTimeRange}
            onChangeTimeRange={setTimeRange}
            filters={filters}
            onChangeFilters={setFilters}
            crossoverMonth={crossoverMonth}
            referenceModality={referenceModality}
          />

          <ModalityCards
            modalities={visibleModalities}
            showDownPaymentInTotal={filters.showDownPaymentInTotal}
            onSelectForTable={handleSelectForTable}
          />

          <EquationsPanel config={config} />

          <MonthlyTable
            config={config}
            allModalities={allModalities}
            selicResult={selicResult}
            selectedId={filters.selectedTableModalityId}
            onChangeSelectedId={(id) =>
              setFilters((prev) => ({ ...prev, selectedTableModalityId: id }))
            }
            crossoverMonth={crossoverMonth}
          />

          <SourcesFooter />
        </main>

        <SettingsSidebar
          config={config}
          referenceInitialDeposit={
            (referenceModality?.downPaymentAmount ?? 0) + (referenceModality?.upfrontFees ?? 0)
          }
          selicDepletionMonth={selicResult.depletionMonth}
          savedScenarios={savedScenarios}
          activeScenarioId={activeScenarioId}
          onSaveScenario={handleSaveScenario}
          onLoadScenario={handleLoadScenario}
          onUpdateScenario={handleUpdateScenario}
          onCloneScenario={handleCloneScenario}
          onRenameScenario={handleRenameScenario}
          onDeleteScenario={handleDeleteScenario}
          onImportScenarios={handleImportScenarios}
          activeTab={sidebarTab}
          onChangeTab={setSidebarTab}
          onChangeConfig={setConfig}
          onResetDefaults={handleResetDefaults}
          onResetPreset={handleResetPreset}
          onApplyRegionAndCotista={handleApplyRegionAndCotista}
          isOpenMobile={isMobileSidebarOpen}
          onCloseMobile={() => setIsMobileSidebarOpen(false)}
        />
      </div>
    </div>
  );
}

export default App;
