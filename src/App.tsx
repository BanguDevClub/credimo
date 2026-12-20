import { useEffect, useMemo, useState } from "react";
import {
  ChartsPanel,
  SELIC_TOTAL_ID,
  SELIC_YIELD_MONTHLY_ID,
  SELIC_YIELD_TOTAL_ID,
} from "./components/ChartsPanel.tsx";
import { ComparisonTable } from "./components/ComparisonTable.tsx";
import { Footer } from "./components/Footer.tsx";
import { Header } from "./components/Header.tsx";
import { KpiSummary } from "./components/KpiSummary.tsx";
import { MethodologySection } from "./components/MethodologySection.tsx";
import { SelicPanel } from "./components/SelicPanel.tsx";
import { SimulationForm } from "./components/SimulationForm.tsx";
import { credimoData } from "./lib/data.ts";
import {
  getDefaultSimulationInput,
  resolveSelicDeductModality,
  runAllSimulations,
  simulateSelicInvestment,
} from "./lib/engine.ts";
import type { SimulationInput } from "./types/simulation.ts";

const THEME_STORAGE_KEY = "credimo-theme";

export function App() {
  const [input, setInput] = useState<SimulationInput>(() => getDefaultSimulationInput());
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === "dark") return true;
    if (saved === "light") return false;
    return window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;
  });

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    window.localStorage.setItem(THEME_STORAGE_KEY, darkMode ? "dark" : "light");
  }, [darkMode]);

  const results = useMemo(() => runAllSimulations(input), [input]);
  const deductModality = useMemo(
    () => resolveSelicDeductModality(results, input.selicDeductModalityId),
    [results, input.selicDeductModalityId],
  );
  const selic = useMemo(
    () => simulateSelicInvestment(input, deductModality),
    [input, deductModality],
  );

  const lowestFirst = useMemo(() => {
    const eligible = results.filter((r) => r.eligible);
    if (eligible.length === 0) return undefined;
    return [...eligible].sort((a, b) => a.firstInstallment - b.firstInstallment)[0];
  }, [results]);

  const [hiddenIds, setHiddenIds] = useState<Set<string>>(() => new Set());

  const visibleIds = useMemo(() => {
    const set = new Set<string>();
    for (const r of results) {
      if (r.eligible && !hiddenIds.has(r.id)) {
        set.add(r.id);
      }
    }
    if (input.selicEnabled) {
      for (const sid of [SELIC_TOTAL_ID, SELIC_YIELD_TOTAL_ID, SELIC_YIELD_MONTHLY_ID]) {
        if (!hiddenIds.has(sid)) {
          set.add(sid);
        }
      }
    }
    return set;
  }, [results, hiddenIds, input.selicEnabled]);

  const handleToggleId = (id: string) => {
    setHiddenIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const handleSelectAll = () => {
    setHiddenIds(new Set());
  };

  const handleChange = <K extends keyof SimulationInput>(key: K, value: SimulationInput[K]) => {
    setInput((prev) => ({ ...prev, [key]: value }));
  };

  const handlePatch = (patch: Partial<SimulationInput>) => {
    setInput((prev) => ({ ...prev, ...patch }));
  };

  const handleReset = () => {
    setInput(getDefaultSimulationInput());
    setHiddenIds(new Set());
  };

  return (
    <div className="min-h-screen flex flex-col bg-[var(--surface-canvas)] text-[var(--text-primary)]">
      <a href="#main-content" className="skip-link">
        Pular para o conteúdo principal
      </a>

      <Header
        darkMode={darkMode}
        onToggleDark={() => setDarkMode((d) => !d)}
        onReset={handleReset}
        dataVersion={credimoData.metadata.version}
      />

      <main
        id="main-content"
        className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-5 sm:px-6 sm:py-6"
      >
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[360px_minmax(0,1fr)] xl:grid-cols-[390px_minmax(0,1fr)] items-start">
          <div className="lg:sticky lg:top-[76px] lg:max-h-[calc(100vh-92px)] lg:overflow-y-auto lg:pr-1">
            <SimulationForm
              input={input}
              results={results}
              onChange={handleChange}
              onPatch={handlePatch}
            />
          </div>

          <div className="flex flex-col gap-5 min-w-0">
            <KpiSummary
              results={results}
              selic={selic}
              familyIncome={input.familyIncome}
              propertyValue={input.propertyValue}
              sfhCeiling={credimoData.sfh.propertyCeiling}
              includeDownPayment={input.includeDownPaymentInTotal}
            />

            <ChartsPanel
              results={results}
              selic={selic}
              darkMode={darkMode}
              visibleIds={visibleIds}
              onToggleId={handleToggleId}
              onSelectAll={handleSelectAll}
            />

            {input.selicEnabled && (
              <SelicPanel
                selic={selic}
                darkMode={darkMode}
                lowestFirstInstallment={lowestFirst?.firstInstallment}
                lowestFirstLabel={lowestFirst?.shortLabel}
              />
            )}

            <ComparisonTable
              results={results}
              darkMode={darkMode}
              includeDownPayment={input.includeDownPaymentInTotal}
            />

            <MethodologySection />
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}

export default App;
