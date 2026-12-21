import {
  Bookmark,
  Building2,
  GitBranch,
  Moon,
  RotateCcw,
  SlidersHorizontal,
  Sun,
} from "lucide-react";
import credimoData from "../data/credimo-data.json";
import { formatPercent } from "../engine/format";
import type { SimulationConfig, ThemeMode } from "../types/simulation";

interface HeaderBarProps {
  config: SimulationConfig;
  theme: ThemeMode;
  savedScenariosCount: number;
  onToggleTheme: () => void;
  onResetDefaults: () => void;
  onOpenSettingsTab: (tab: "rates" | "selic" | "sources") => void;
  onOpenMobileSidebar: () => void;
}

export function HeaderBar({
  config,
  theme,
  savedScenariosCount,
  onToggleTheme,
  onResetDefaults,
  onOpenSettingsTab,
  onOpenMobileSidebar,
}: HeaderBarProps) {
  return (
    <>
      <header className="app-header">
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">
            <Building2 size={19} strokeWidth={2.2} />
          </div>
          <div className="brand-text">
            <div className="brand-name">Credimo</div>
            <div className="brand-tagline">Simulador Imobiliário &amp; SELIC</div>
          </div>
        </div>

        <nav className="macro-ribbon" aria-label="Indicadores macroeconômicos ativos">
          <button
            type="button"
            className="macro-pill"
            onClick={() => onOpenSettingsTab("selic")}
            title="Editar Taxa Selic na aba SELIC"
          >
            <span>Selic</span>
            <strong>{formatPercent(config.selic.annualRatePercent)}</strong>
            <span>a.a.</span>
          </button>
          <button
            type="button"
            className="macro-pill"
            onClick={() => onOpenSettingsTab("rates")}
            title="Editar TR na aba Taxas"
          >
            <span>TR</span>
            <strong>{formatPercent(config.trAnnualPercent)}</strong>
            <span>a.a.</span>
          </button>
          <button
            type="button"
            className="macro-pill"
            onClick={() => onOpenSettingsTab("rates")}
            title="Editar INCC na aba Taxas"
          >
            <span>INCC</span>
            <strong>{formatPercent(config.inccAnnualPercent)}</strong>
            <span>a.a.</span>
          </button>
          <span
            className="macro-pill"
            style={{ cursor: "default" }}
            title="Data de referência dos presets"
          >
            <span>Base</span>
            <strong>{credimoData.metadata.version}</strong>
          </span>
        </nav>

        <div className="header-actions">
          <button
            type="button"
            className="btn btn-secondary btn-sm header-scenarios-btn"
            onClick={() => onOpenSettingsTab("sources")}
            title="Abrir cenários salvos"
            aria-label="Abrir cenários salvos"
          >
            <Bookmark size={14} />
            <span className="header-btn-label">Cenários</span>
            {savedScenariosCount > 0 ? (
              <span className="badge badge-accent" style={{ height: 17, fontSize: "0.66rem" }}>
                {savedScenariosCount}
              </span>
            ) : null}
          </button>

          <button
            type="button"
            className="btn btn-primary btn-sm mobile-settings-btn"
            onClick={onOpenMobileSidebar}
            aria-label="Abrir ajustes da simulação"
          >
            <SlidersHorizontal size={14} />
            <span>Ajustes</span>
          </button>

          <button
            type="button"
            className="btn btn-ghost btn-icon header-reset-btn"
            onClick={onResetDefaults}
            title="Restaurar valores padrão da pesquisa"
            aria-label="Restaurar valores padrão"
          >
            <RotateCcw size={16} />
          </button>

          <button
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={onToggleTheme}
            title={theme === "light" ? "Ativar modo escuro" : "Ativar modo claro"}
            aria-label={theme === "light" ? "Ativar modo escuro" : "Ativar modo claro"}
          >
            {theme === "light" ? <Moon size={17} /> : <Sun size={17} />}
          </button>

          <a
            href={credimoData.metadata.repositoryUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-secondary btn-sm header-repo-btn"
            style={{ textDecoration: "none" }}
            aria-label="Código fonte no GitHub"
            title="Código fonte no GitHub"
          >
            <GitBranch size={15} />
            <span className="header-btn-label">Código fonte</span>
          </a>
        </div>
      </header>

      <nav className="macro-ribbon-mobile" aria-label="Atalhos de indicadores macroeconômicos">
        <button
          type="button"
          className="macro-pill"
          onClick={() => onOpenSettingsTab("selic")}
          title="Editar Taxa Selic na aba SELIC"
        >
          <span>Selic</span>
          <strong>{formatPercent(config.selic.annualRatePercent)}</strong>
        </button>
        <button
          type="button"
          className="macro-pill"
          onClick={() => onOpenSettingsTab("rates")}
          title="Editar TR na aba Taxas"
        >
          <span>TR</span>
          <strong>{formatPercent(config.trAnnualPercent)}</strong>
        </button>
        <button
          type="button"
          className="macro-pill"
          onClick={() => onOpenSettingsTab("rates")}
          title="Editar INCC na aba Taxas"
        >
          <span>INCC</span>
          <strong>{formatPercent(config.inccAnnualPercent)}</strong>
        </button>
        <span className="macro-pill" style={{ cursor: "default" }}>
          <span>Base</span>
          <strong>{credimoData.metadata.version}</strong>
        </span>
      </nav>
    </>
  );
}
